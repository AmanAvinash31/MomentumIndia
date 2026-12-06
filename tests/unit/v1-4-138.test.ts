/**
 * v1.4.138 — the event card's top pill becomes the EVENT STATUS (not
 * registration), and the duplicate registration pill in the pills row
 * is removed. Aman photographed four Pune cards showing "NOT PUBLISHED"
 * twice on the same card (top pill + pills row, both the registration
 * state) and asked why two places show it for the same event.
 *
 * Pill mapping: Completed → "COMPLETED" grey, Live → "ONGOING" green
 * (Aman's word), Upcoming → "UPCOMING" gold, dateless → "DATES TBA"
 * muted. "Not published" never appears on a card pill after this
 * patch. The pills row keeps just the level pill. Registration stays
 * in the event detail view. The Event Status filter chips are
 * untouched (still "Live" / "Not published").
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  hubCardFields,
  type HubEvent,
} from "@/components/events/events-hub-model";

const ROOT = path.resolve(__dirname, "../..");
const read = (rel: string) => fs.readFileSync(path.resolve(ROOT, rel), "utf8");

function hubEvent(partial: Partial<HubEvent> & { name: string }): HubEvent {
  return {
    id: partial.id ?? partial.name,
    name: partial.name,
    sport: partial.sport ?? "Cricket",
    city: partial.city ?? "Mumbai",
    state: partial.state ?? "Maharashtra",
    gender: partial.gender ?? "Men",
    status: partial.status ?? "Upcoming",
    registration: partial.registration ?? "Not published",
    month: partial.month ?? "November",
    date: partial.date ?? "26 November 2026",
    start: partial.start ?? null,
    end: partial.end ?? null,
    type: partial.type ?? "National championship",
    deadline: partial.deadline ?? null,
    competition_level: partial.competition_level ?? null,
    age_category: partial.age_category ?? null,
    organizer: partial.organizer ?? null,
    latitude: partial.latitude ?? null,
    longitude: partial.longitude ?? null,
    country: partial.country ?? null,
    fee: partial.fee ?? null,
  };
}

describe("v1.4.138 — PATCH_NOTES stays cumulative", () => {
  const notes = fs.readFileSync(path.join(ROOT, "PATCH_NOTES.md"), "utf8");

  it("holds the v1.4.138 header in history (v1.4.139 is now on top)", () => {
    expect(notes).toContain("# PATCH NOTES — v1.4.138 (on v1.4.137)");
    expect(notes).toContain("# PATCH NOTES — v1.4.137 (on v1.4.136)");
    expect(notes).toContain("# PATCH NOTES — v1.4.136 (on v1.4.135)");
    expect(notes).toContain("# PATCH NOTES — v1.4.135 (on v1.4.133)");
    expect(notes).toContain("# PATCH NOTES — v1.4.133 (on v1.4.132)");
    expect(notes).toContain("v1.4.134");
    expect(notes.split("\n").length).toBeGreaterThan(9000);
    expect(notes).toContain("046fdbe4cb30f8a083d4da69593ece47");
  });
});

describe("v1.4.138 — top pill is the event status", () => {
  it("maps every status to its pill label and tone", () => {
    const cases: Array<{
      status: HubEvent["status"];
      pill: string;
      tone: string;
    }> = [
      { status: "Completed", pill: "COMPLETED", tone: "completed" },
      { status: "Live", pill: "ONGOING", tone: "live" },
      { status: "Upcoming", pill: "UPCOMING", tone: "upcoming" },
      { status: "Not published", pill: "DATES TBA", tone: "none" },
    ];
    for (const c of cases) {
      const fields = hubCardFields(hubEvent({ name: "E", status: c.status }));
      expect(fields.statusPill).toBe(c.pill);
      expect(fields.statusTone).toBe(c.tone);
    }
  });

  it("never renders a 'Not published' pill for any status", () => {
    const statuses: Array<HubEvent["status"]> = [
      "Live",
      "Upcoming",
      "Completed",
      "Not published",
    ];
    for (const status of statuses) {
      const fields = hubCardFields(hubEvent({ name: "E", status }));
      expect(fields.statusPill).not.toMatch(/not published/i);
    }
  });

  it("the card renders the status pill and no registration pill", () => {
    const page = read("client/src/pages/events.tsx");
    // Top pill: the NEUTRAL plain-text status (v1.4.159 — the old
    // statusPill/statusTone filled pill reused gold for Upcoming and
    // green for Ongoing, the same two colours as the lanes, so the
    // card renders fields.statusPlain in .eh-status-neutral now).
    expect(page).toContain("fields.statusPlain");
    expect(page).toContain("eh-status-pill");
    expect(page).toContain("eh-status-neutral");
    expect(page).not.toContain("fields.statusPill");
    expect(page).not.toContain("eh-tone-live");
    expect(page).not.toContain("eh-tone-upcoming");
    expect(page).not.toContain("eh-tone-completed");
    expect(page).not.toContain("eh-tone-none");
    // The registration pill is gone from the card entirely.
    expect(page).not.toContain("hubRegistrationStateLabel");
    expect(page).not.toContain("fields.registrationPill");
    expect(page).not.toContain("fields.registrationTone");
    expect(page).not.toContain("eh-pill-reg-");
    // The pills row keeps just the level pill.
    expect(page).toContain("fields.levelPill");
    // The old registration tone classes are gone from the card code.
    expect(page).not.toContain("eh-tone-open");
    expect(page).not.toContain("eh-tone-closing");
    expect(page).not.toContain("eh-tone-closed");
  });

  it("the status pill is neutral in v1.4.159 (gold/green belong to the lane alone)", () => {
    const css = read("client/src/pages/events-hub.css");
    expect(css).toContain(".eh-status-pill.eh-status-neutral");
    // Plain text, no fill — the pill must not reuse the lane colours.
    expect(css).toContain("background: transparent");
    // The old tone rules stay in the CSS for reference (the model still
    // computes statusTone for back-compat) but the card no longer uses
    // them — gold/green now mean Follow/Participate only.
    expect(css).toContain(".eh-status-pill.eh-tone-live");
    expect(css).toContain(".eh-status-pill.eh-tone-upcoming");
    expect(css).toContain(".eh-status-pill.eh-tone-completed");
    expect(css).toContain(".eh-status-pill.eh-tone-none");
    // No registration pill classes left in the CSS.
    expect(css).not.toContain(".eh-reg-pill");
    expect(css).not.toContain(".eh-pill-reg-");
  });

  it("registration stays in the event detail view", () => {
    const modal = read("client/src/components/events/events-modal.tsx");
    expect(modal).toContain("Registration &amp; entry");
    expect(modal).toContain("Entry fee");
    expect(modal).toContain("Registration deadline");
  });

  it("the Event Status filter chip reads Ongoing, not Live (v1.4.139, Aman's call)", () => {
    const page = read("client/src/pages/events.tsx");
    expect(page).toContain("HUB_STATUS_OPTIONS");
    // v1.4.138 left the filter chips reading "Live" while the card
    // pill read "ONGOING". Aman (27 Nov 2026, "Which is correct —
    // Live or Ongoing?") chose Ongoing, so v1.4.139 relabels the
    // chip (display mapping only — the internal value stays "Live").
    expect(page).toContain("hubStatusChipLabel(v)");
    const model = read("client/src/components/events/events-hub-model.ts");
    expect(model).toContain('export const HUB_STATUS_OPTIONS');
    expect(model).toContain('export function hubStatusChipLabel');
    expect(model).toContain('"Live"');
    expect(model).toContain('"Not published"');
  });
});
