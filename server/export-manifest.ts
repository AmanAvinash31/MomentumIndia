/**
 * Stable CSV/JSON export manifests (v1.4.189, dataset validation
 * #19). A machine validating the exports needs to know, without
 * downloading and parsing them first, what fields they carry, how
 * many rows they hold, when the manifest was generated and which
 * build it describes. This builder is pure; the HTTP route
 * (GET /api/events/export/manifest, server/routes-events.ts)
 * supplies the live counts from the same listVerified() rows the
 * CSV/ICS builders use. Export contents are unchanged — the
 * manifest only describes them.
 */

export interface ExportManifest {
  version: string;
  generated_at: string;
  dataset: string;
  exports: {
    csv: {
      url: string;
      filename: string;
      format: string;
      fields: string[];
      rows: number;
    };
    ics: {
      url: string;
      filename: string;
      format: string;
      events: number;
    };
  };
}

export function buildExportManifest(input: {
  version: string;
  generatedAt: string;
  csvFields: string[];
  csvRows: number;
  icsEvents: number;
}): ExportManifest {
  return {
    version: input.version,
    generated_at: input.generatedAt,
    dataset: "India Sports Events 2026–27 (verified directory)",
    exports: {
      csv: {
        url: "/api/events/export/csv",
        filename: "India_Sports_Events_2026-27.csv",
        format: "text/csv; charset=utf-8",
        fields: [...input.csvFields],
        rows: input.csvRows,
      },
      ics: {
        url: "/api/events/export/ics",
        filename: "India_Sports_Events_2026-27.ics",
        format: "text/calendar; charset=utf-8",
        events: input.icsEvents,
      },
    },
  };
}
