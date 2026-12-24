/**
 * Desk routes (v1.4.185 §2.7 / B3).
 *
 * Split out of server/routes.ts: public article reads, the Desk
 * wire, the draft inbox + publish guard, bulk publish, and the
 * Sports Desk Q&A weekly set.
 */
import type { Express } from "express";
import { articlesStorage, agentStorage, qaSets } from "./storage";
import { requireAdmin } from "./auth";
import { validateQaSet } from "./qa-sets";
import { publicCache } from "./cache";
import { indexNowUrl, notifyIndexNow } from "./indexnow";
import { hasRssPlaceholderText, isPublicArticleRow, validatePublishBody } from "../shared/article-guards";
import { toIso8601Utc } from "../shared/time-ist";
import path from "node:path";
import fs from "node:fs";
import { z } from "zod";
import content from "../client/src/data/content.json";

const C: any = content;

/* ---------- Desk helpers ----------
   shapeDbArticle: the public shape of a DB article — paras as an array
   (stored as JSON text, falling back to splitting the body on blank
   lines), plus the library image when one was chosen.
   normText: the same normalisation the publish guard uses to tell a
   genuinely written body apart from a copied feed summary/headline.
   isLibraryImage: an image is only valid when it is a real file inside
   client/public/img — no uploads, no external URLs, no traversal. */
const shapeDbArticle = (art: any) => {
  let paras: string[] = [];
  try {
    const parsed = typeof art.paras === "string" ? JSON.parse(art.paras || "[]") : art.paras;
    if (Array.isArray(parsed)) paras = parsed.filter((p: any) => typeof p === "string" && p.trim());
  } catch {}
  if (!paras.length && typeof art.body === "string" && art.body.trim()) {
    paras = art.body.split(/\n\s*\n/).map((p: string) => p.trim()).filter(Boolean);
  }
  return {
    slug: art.slug,
    g: art.g ?? "asian",
    title: art.title,
    dek: art.dek ?? "",
    body: art.body ?? "",
    paras,
    author: art.author ?? "Momentum India Desk",
    image: art.image ?? null,
    /* v1.4.189 (#17 / #10): the article schema columns — all
       seven, NULL on rows that predate them — and the stored
       times as ISO 8601 with timezone. */
    standfirst: art.standfirst ?? null,
    sport: art.sport ?? null,
    reporting_mode: art.reporting_mode ?? null,
    sources: art.sources ?? null,
    image_type: art.image_type ?? null,
    image_credit: art.image_credit ?? null,
    correction_state: art.correction_state ?? null,
    published_at: toIso8601Utc(art.published_at ?? null),
    updated_at: toIso8601Utc(art.updated_at ?? null),
    /* v1.4.189: Desk provenance. A Desk story is the site's own
       verified reporting (Momentum India Desk) — the source is the
       Desk itself, never an external URL (3 Nov no-outbound-links
       rule), and verifiedAt is the publication date: the Desk
       verifies before it publishes, and no separate verified_at is
       stored. Omitted when the row carries no publication date. */
    provenance: {
      source: "Momentum India Desk",
      confidence: "verified",
      ...(art.published_at ? { verifiedAt: String(art.published_at).slice(0, 10) } : {}),
    },
  };
};
const normText = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const LIBRARY_IMG_DIR = path.resolve(process.cwd(), "client/public/img");
const isLibraryImage = (value: unknown): value is string => {
  if (typeof value !== "string" || !value.startsWith("/img/")) return false;
  if (value.includes("..") || value.includes("\\") || value.includes("\0")) return false;
  if (!/\.(webp|jpg|jpeg|png)$/i.test(value)) return false;
  const resolved = path.resolve(process.cwd(), "client/public", value.slice(1));
  return resolved.startsWith(LIBRARY_IMG_DIR + path.sep) && fs.existsSync(resolved);
};

export function registerDeskRoutes(app: Express): void {
  /* ---------- articles ---------- */

  app.get("/api/articles/:slug", publicCache(10, 30), (req, res) => {
    const slug = String(req.params.slug);
    try {
      const art: any = articlesStorage.get(slug);
      // Only published, non-placeholder articles are publicly readable: a pending or RSS wire draft must
      // never leak through this route, even if its slug is guessed.
      if (isPublicArticleRow(art)) return res.json({ article: shapeDbArticle(art) });
    } catch {}
    // Static fallback: the code-seeded articles in content.json.
    const staticArt = (C.ARTICLES ?? []).find((a: any) => a.slug === slug);
    if (staticArt) return res.json({ article: { ...staticArt, provenance: { source: "Momentum India Desk", confidence: "verified", ...(staticArt.date ? { verifiedAt: String(staticArt.date).slice(0, 10) } : {}) } } });
    res.status(404).json({ message: "Article not found" });
  });

  /* ---------- Momentum India Desk wire (own news only) ----------
     Public: published Desk articles only, internal fields only — no
     external URL, no feed text, no "RSS" wording anywhere. External
     feed material is draft material only and is never published here. */
  app.get("/api/desk-wire", publicCache(10, 30), (_req, res) => {
    try {
      const rows = articlesStorage.list("published", 50);
      res.json({
        articles: rows.map((a: any) => ({
          title: a.title,
          excerpt: a.dek ?? "",
          slug: a.slug,
          g: a.g ?? "asian",
          image: a.image ?? null,
          published_at: toIso8601Utc(a.published_at ?? null),
          /* v1.4.189 (#17): the article schema columns on the
             wire summary too, NULL where the row predates them. */
          standfirst: a.standfirst ?? null,
          sport: a.sport ?? null,
          reporting_mode: a.reporting_mode ?? null,
          sources: a.sources ?? null,
          image_type: a.image_type ?? null,
          image_credit: a.image_credit ?? null,
          correction_state: a.correction_state ?? null,
          byline: "Momentum India Desk",
          /* v1.4.189: Desk provenance, as shapeDbArticle above. */
          provenance: {
            source: "Momentum India Desk",
            confidence: "verified",
            ...(a.published_at ? { verifiedAt: String(a.published_at).slice(0, 10) } : {}),
          },
        })),
      });
    } catch {
      res.json({ articles: [] });
    }
  });

  /* ---------- Desk draft inbox + publish guard (admin only) ----------
     Drafts are recent agent_news feed items, shown to the editor only
     (no URL is returned, so the inbox cannot become an outbound link).
     PUBLISH GUARD: an item publishes only with a written body, a title,
     a slug, and an explicit approval flag; a body that merely copies
     the feed summary or headline is rejected. No auto-publish, no
     automated summarisation. The publisher is credited as plain text
     at the end of the body — never as a link. */
  app.get("/api/admin/desk-drafts", requireAdmin, (_req, res) => {
    try {
      const drafts = agentStorage.listNews(undefined, 30).map((n: any) => ({
        id: n.id,
        sport: n.sport,
        title: n.title,
        summary: n.summary,
        source: n.source,
        published_at: n.published_at,
      }));
      res.json({ drafts });
    } catch {
      res.json({ drafts: [] });
    }
  });

  const optionalSlugField = z
    .string()
    .max(20)
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? v.trim() : undefined))
    .refine((v) => v === undefined || /^[a-z0-9-]+$/.test(v), "Invalid games code");
  const optionalImageField = z
    .string()
    .max(200)
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? v.trim() : undefined));
  const optionalSourceName = z
    .string()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => (v && v.trim() ? v.trim() : undefined));
  const optionalDek = z
    .string()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => v ?? "");

  app.post("/api/admin/desk-publish", requireAdmin, (req, res) => {
    const schema = z.object({
      draftId: z.number().int().positive().optional(),
      title: z.string().min(3).max(200),
      slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/),
      dek: optionalDek,
      body: z.string().min(1),
      image: optionalImageField,
      g: optionalSlugField,
      source_name: optionalSourceName,
      approved: z.literal(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Publishing requires a written body, a title, a slug and an explicit editor approval." });
    }
    const { draftId, title, slug, dek, body, image, g, source_name } = parsed.data;
    if (image !== undefined && !isLibraryImage(image)) {
      return res.status(400).json({ message: "Choose an image from the site library (/img/…). External images and uploads are not accepted." });
    }
    const cleanBody = body.trim();
    if (!cleanBody || hasRssPlaceholderText(cleanBody)) {
      return res.status(400).json({ message: "Publishing requires original written Desk copy (RSS placeholders are rejected)." });
    }
    if (draftId) {
      const draft = agentStorage.listNews(undefined, 500).find((n: any) => n.id === draftId);
      if (!draft) return res.status(404).json({ message: "Draft not found." });
      if (normText(cleanBody) === normText(draft.summary ?? "") || normText(cleanBody) === normText(draft.title)) {
        return res.status(400).json({ message: "Write a genuinely new body — the feed summary or headline cannot be published as the article." });
      }
    }
    if (articlesStorage.get(slug)) {
      return res.status(400).json({ message: "That slug already exists." });
    }
    const finalBody = source_name?.trim() ? `${cleanBody}\n\nSource: ${source_name.trim()}.` : cleanBody;
    const id = articlesStorage.create(
      { slug, title, dek, body: finalBody, author: "Momentum India Desk", status: "published", image: image ?? null, g },
      req.adminActor?.username,
      req.adminActor?.role,
    );
    void notifyIndexNow([indexNowUrl(`/news/${slug}`), indexNowUrl("/news")]);
    res.status(201).json({ id, slug });
  });

  /* ---------- Desk pending drafts + bulk publish (admin only) ----------
     desk-submit pushes a draft in as "pending" — nothing here publishes.
     desk-pending lists the drafts awaiting approval, with their images.
     desk-publish-bulk publishes a list of pending slugs/ids through the
     same guard as desk-publish: a written body, an explicit approval, and
     a body that merely copies a recent feed summary or headline is
     rejected per item instead of failing the whole batch. */
  app.post("/api/admin/desk-submit", requireAdmin, (req, res) => {
    const schema = z.object({
      title: z.string().min(3).max(200),
      slug: z.string().min(3).max(120).regex(/^[a-z0-9-]+$/),
      dek: optionalDek,
      body: z.string().min(1),
      image: optionalImageField,
      g: optionalSlugField,
      source_name: optionalSourceName,
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "A pending draft needs a title, a slug and a written body." });
    }
    const { title, slug, dek, body, image, g, source_name } = parsed.data;
    if (image !== undefined && !isLibraryImage(image)) {
      return res.status(400).json({ message: "Choose an image from the site library (/img/…). External images and uploads are not accepted." });
    }
    const cleanBody = body.trim();
    if (!cleanBody) {
      return res.status(400).json({ message: "A pending draft needs a written body." });
    }
    if (articlesStorage.get(slug)) {
      return res.status(400).json({ message: "That slug already exists." });
    }
    const finalBody = source_name?.trim() ? `${cleanBody}\n\nSource: ${source_name.trim()}.` : cleanBody;
    const id = articlesStorage.create(
      { slug, title, dek, body: finalBody, author: "Momentum India Desk", status: "pending", image: image ?? null, g },
      req.adminActor?.username,
      req.adminActor?.role,
    );
    res.status(201).json({ id, slug, status: "pending" });
  });

  app.get("/api/admin/desk-pending", requireAdmin, (_req, res) => {
    try {
      const rows = articlesStorage.list("pending", 50);
      res.json({
        drafts: rows.map((a: any) => ({
          id: a.id,
          slug: a.slug,
          title: a.title,
          dek: a.dek ?? "",
          image: a.image ?? null,
          /* v1.4.189 (#17 / #10): schema columns + ISO stored time. */
          standfirst: a.standfirst ?? null,
          sport: a.sport ?? null,
          reporting_mode: a.reporting_mode ?? null,
          sources: a.sources ?? null,
          image_type: a.image_type ?? null,
          image_credit: a.image_credit ?? null,
          correction_state: a.correction_state ?? null,
          updated_at: toIso8601Utc(a.updated_at ?? null),
        })),
      });
    } catch {
      res.json({ drafts: [] });
    }
  });

  /* ---------- Sports Desk Q&A weekly set (v1.4.142) ----------
     The FAQ page reads the active set from GET /api/qa-weekly and
     falls back to the code-seeded set in client/src/data/qa-weekly.ts
     when the table is empty (a Render free-tier restart wipes the DB,
     so the page must never go blank). POST /api/admin/qa-submit is
     the panel route: an approved weekly set replaces the active one
     wholesale, exactly like desk-submit pushes a news draft. No admin
     UI form in this patch — sets are pushed from chat with the admin
     token, the same way news is. */
  app.get("/api/qa-weekly", (_req, res) => {
    try {
      const set = qaSets.getActive();
      if (!set) return res.status(404).json({ message: "No Q&A set stored yet." });
      res.json(set);
    } catch {
      res.status(404).json({ message: "No Q&A set stored yet." });
    }
  });

  app.post("/api/admin/qa-submit", requireAdmin, (req, res) => {
    const parsed = validateQaSet(req.body);
    if (!parsed.ok) {
      return res.status(400).json({ message: parsed.error });
    }
    const weekOf = qaSets.replace(parsed.set, req.adminActor?.username, req.adminActor?.role);
    void notifyIndexNow([indexNowUrl("/faq")]);
    res.status(201).json({ weekOf, count: parsed.set.questions.length });
  });

  app.post("/api/admin/desk-publish-bulk", requireAdmin, (req, res) => {
    const schema = z.object({
      slugs: z.array(z.string().min(3).max(120).regex(/^[a-z0-9-]+$/)).min(1).max(50).optional(),
      ids: z.array(z.number().int().positive()).min(1).max(50).optional(),
      approved: z.literal(true),
    }).refine(d => (d.slugs?.length ?? 0) + (d.ids?.length ?? 0) > 0, { message: "Provide slugs or ids to publish." });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: "Bulk publishing needs a list of pending slugs or ids and an explicit editor approval." });
    }
    const { slugs = [], ids = [] } = parsed.data;
    const feedTexts = new Set<string>();
    try {
      for (const n of agentStorage.listNews(undefined, 500)) {
        if (n.summary) feedTexts.add(normText(n.summary));
        if (n.title) feedTexts.add(normText(n.title));
      }
    } catch {}
    const seen = new Set<number>();
    const published: string[] = [];
    const rejected: { slug: string; reason: string }[] = [];
    const publishOne = (art: any, label: string) => {
      if (!art) { rejected.push({ slug: label, reason: "Not found." }); return; }
      if (seen.has(Number(art.id))) return;
      seen.add(Number(art.id));
      if (art.status !== "pending") { rejected.push({ slug: art.slug, reason: `Not pending (status: ${art.status}).` }); return; }
      if (String(art.reporting_mode ?? "") === "rss-draft") { rejected.push({ slug: art.slug, reason: "RSS wire draft requires Desk reporting." }); return; }
      const err = validatePublishBody({ body: String(art.body ?? ""), title: art.title, dek: art.dek, reportingMode: art.reporting_mode, feedTexts });
      if (err) { rejected.push({ slug: art.slug, reason: err }); return; }
      articlesStorage.update(Number(art.id), { status: "published", published_at: new Date().toISOString() }, req.adminActor?.username, req.adminActor?.role);
      published.push(art.slug);
    };
    for (const slug of slugs) publishOne(articlesStorage.get(slug), slug);
    for (const id of ids) publishOne(articlesStorage.getById(id), String(id));
    if (published.length > 0) {
      void notifyIndexNow([...published.map((s) => indexNowUrl(`/news/${s}`)), indexNowUrl("/news")]);
    }
    res.json({ published, rejected });
  });
}
