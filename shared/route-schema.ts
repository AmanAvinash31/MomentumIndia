import { ORG_ID, organizationEntity, SITE_ORIGIN } from "./brand";

type JsonLd = Record<string, unknown>;
type Page = {
  path: string;
  h1: string;
  crumbs?: [string, string][];
  jsonld?: JsonLd[];
  status: number;
};

// Keep structured data identical in the initial HTML and after SPA navigation.
export function pageSchema(page: Page): JsonLd[] {
  if (page.status !== 200) return [];
  const nodes = [...(page.jsonld ?? [])];
  if (!nodes.some(n => n["@type"] === "Organization" && n["@id"] === ORG_ID)) {
    nodes.unshift(organizationEntity());
  }
  if (page.path !== "/" && !nodes.some(n => n["@type"] === "BreadcrumbList")) {
    const trail = [["Home", "/"], ...(page.crumbs ?? []), [page.h1, page.path]];
    nodes.push({
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: trail.map(([name, item], i) => ({
        "@type": "ListItem", position: i + 1, name, item,
      })),
    });
  }
  return JSON.parse(JSON.stringify(nodes, (k, v) =>
    typeof v === "string" && /^\/(?!\/)/.test(v) &&
      (/^(url|item|image|logo|@id|mainEntityOfPage|contentUrl)$/.test(k) || /^\d+$/.test(k))
      ? SITE_ORIGIN + v : v));
}
