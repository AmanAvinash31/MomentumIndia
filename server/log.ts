/**
 * Structured logger (v1.4.185 §2.9 / B5).
 *
 * One JSON line per event: timestamp, level, message, plus any
 * fields the caller passes (notably `requestId`, which ties a log
 * line to the public reference a visitor sees in an error body —
 * see server/errors.ts). Levels: debug < info < warn < error.
 * LOG_LEVEL env (default "info" in production, "debug" otherwise)
 * gates output; nothing below the level is printed.
 *
 * Secrets rule: never log a token, a password, or a full request
 * body. Callers pass only the fields the log line needs.
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_ORDER: Record<LogLevel, number> = { debug: 0, info: 1, warn: 2, error: 3 };

function configuredLevel(): LogLevel {
  const raw = (process.env.LOG_LEVEL ?? "").toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") return raw;
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

export interface LogFields {
  requestId?: string;
  source?: string;
  [key: string]: unknown;
}

export function logStructured(level: LogLevel, message: string, fields: LogFields = {}): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[configuredLevel()]) return;
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    message,
    ...fields,
  });
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

export const logger = {
  debug: (message: string, fields: LogFields = {}) => logStructured("debug", message, fields),
  info: (message: string, fields: LogFields = {}) => logStructured("info", message, fields),
  warn: (message: string, fields: LogFields = {}) => logStructured("warn", message, fields),
  error: (message: string, fields: LogFields = {}) => logStructured("error", message, fields),
};
