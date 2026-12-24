/**
 * Event alert decisions (v1.3.44). The only code path that turns an approved
 * alert into a change on a public event record. Every decision:
 *   - re-checks the alert is still pending (first decision wins);
 *   - re-checks the record still matches the alert's old values, and refuses
 *     if a newer manual edit has moved on (never overwrites it);
 *   - applies exactly the values shown in the alert — nothing more;
 *   - updates last_verified_at on the record;
 *   - writes an audit_log entry with the acting admin and stores its id on
 *     the alert.
 * Dismissal changes no event record. It is remembered (dismissed-change
 * memory) so the watcher does not re-raise the same change next week.
 */
import { auditLog } from "./storage";
import { indexNowUrl, notifyIndexNow } from "./indexnow";
import {
  eventsStorage,
  type AlertChange,
  type Event2026Record,
} from "./events-storage";

export class AlertDecisionError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function parseChanges(alert: { changes_json: string }): AlertChange[] {
  try {
    const c = JSON.parse(alert.changes_json || "[]");
    return Array.isArray(c) ? c : [];
  } catch {
    return [];
  }
}

function audit(actor: { username: string; role: string }, action: string, alertId: number, details: string): number {
  return auditLog.record({
    actor: actor.username,
    role: actor.role,
    action,
    target_table: "event_change_alerts",
    target_id: alertId,
    details,
  });
}

export function approveEventAlert(
  alertId: number,
  actor: { username: string; role: string },
  opts: { fields?: string[]; note?: string | null } = {},
) {
  const alert = eventsStorage.getAlert(alertId);
  if (!alert) throw new AlertDecisionError(404, "Alert not found.");
  if (alert.status !== "pending") {
    throw new AlertDecisionError(409, `This alert was already ${alert.status}${alert.reviewed_by ? ` by ${alert.reviewed_by}` : ""}.`);
  }
  const now = new Date().toISOString();
  const changes = parseChanges(alert);
  const wanted = opts.fields?.length
    ? changes.filter((c) => opts.fields!.includes(c.field_name))
    : changes;
  if (opts.fields?.length && !wanted.length) {
    throw new AlertDecisionError(400, "None of the named fields are part of this alert.");
  }
  const remaining = opts.fields?.length ? changes.filter((c) => !opts.fields!.includes(c.field_name)) : [];

  // --- New-event approval: insert the proposed record, never higher than
  // the evidence supports. ---
  if (alert.alert_type === "new_event" || wanted.some((c) => c.field_name === "new_event")) {
    if (!alert.proposed_record) throw new AlertDecisionError(400, "This alert carries no proposed record to insert.");
    let proposed: Event2026Record;
    try { proposed = JSON.parse(alert.proposed_record); } catch {
      throw new AlertDecisionError(400, "The proposed record is not valid JSON.");
    }
    if (eventsStorage.getById(proposed.event_id)) {
      throw new AlertDecisionError(409, "An event with that ID is already in the database.");
    }
    const evidenceStatus = alert.evidence_status === "CROSS-VERIFIED" ? "CROSS-VERIFIED" : "CONFIRMED";
    proposed.verification_status = evidenceStatus;
    proposed.last_verified_at = now;
    proposed.last_updated_at = now;
    eventsStorage.upsert(proposed);
    const auditId = audit(actor, "approve_event_alert_new_event", alert.id,
      `Approved new event ${proposed.event_id} (${proposed.event_name}) from alert #${alert.id}; evidence ${evidenceStatus}; source ${alert.source_url ?? ""}.`);
    eventsStorage.updateAlert(alert.id, {
      status: "approved", reviewed_by: actor.username, reviewed_at: now,
      review_note: opts.note ?? null, audit_log_id: auditId,
    });
    void notifyIndexNow([indexNowUrl(`/events/${proposed.event_id}`), indexNowUrl("/events")]);
    return { alert: eventsStorage.getAlert(alert.id)!, insertedEventId: proposed.event_id, auditId };
  }

  // --- Change / removal approval: the record must still match old values. ---
  if (!alert.event_id) throw new AlertDecisionError(400, "This alert is not attached to an event.");
  const record = eventsStorage.getById(alert.event_id);
  if (!record) throw new AlertDecisionError(404, "The event this alert refers to no longer exists.");
  for (const c of wanted) {
    const current = (record as any)[c.field_name];
    if (String(current ?? "") !== String(c.old_value ?? "")) {
      throw new AlertDecisionError(409,
        `The record has changed since this alert was raised: ${c.field_name} is now "${current ?? ""}", not "${c.old_value ?? ""}". The alert needs a fresh check.`);
    }
  }
  const applied = eventsStorage.applyEventFieldChanges(
    alert.event_id,
    wanted.map((c) => ({ field: c.field_name, value: c.new_value })),
    now,
  );
  if (!applied) throw new AlertDecisionError(400, "None of the alert's fields could be applied.");

  const detail = wanted.map((c) => `${c.field_name}: "${c.old_value ?? ""}" → "${c.new_value ?? ""}"`).join("; ");
  const auditId = audit(actor, "approve_event_alert", alert.id,
    `Approved alert #${alert.id} for ${alert.event_id} (${record.event_name}): ${detail}${remaining.length ? ` | Not applied (dismissed in the same review): ${remaining.map((c) => c.field_name).join(", ")}` : ""}${opts.note ? ` | Note: ${opts.note}` : ""}`);
  eventsStorage.updateAlert(alert.id, {
    status: "approved", reviewed_by: actor.username, reviewed_at: now,
    review_note: opts.note ?? null, audit_log_id: auditId,
  });

  // Partial approval: the fields not applied are recorded as dismissed, so
  // the watcher does not re-raise exactly the same change next week.
  if (remaining.length) {
    const dismissedId = eventsStorage.createAlert({
      event_id: alert.event_id,
      alert_type: alert.alert_type,
      status: "dismissed",
      confidence: alert.confidence,
      evidence_status: alert.evidence_status,
      corroborating_source_url: alert.corroborating_source_url,
      confirmed_on_refetch_at: alert.confirmed_on_refetch_at,
      group_key: alert.group_key,
      field_name: remaining[0]?.field_name ?? null,
      old_value: remaining[0]?.old_value ?? null,
      new_value: remaining[0]?.new_value ?? null,
      changes_json: JSON.stringify(remaining),
      proposed_record: null,
      source_url: alert.source_url,
      evidence: alert.evidence,
      source_checked_at: alert.source_checked_at,
      run_id: alert.run_id,
      run_number: alert.run_number,
      reviewed_by: actor.username,
      reviewed_at: now,
      review_note: `Dismissed as part of partial approval of alert #${alert.id}.`,
      audit_log_id: auditId,
      expires_at: alert.expires_at,
    });
    void dismissedId;
  }

  void notifyIndexNow([indexNowUrl(`/events/${alert.event_id}`), indexNowUrl("/events")]);
  return { alert: eventsStorage.getAlert(alert.id)!, auditId, appliedFields: wanted.map((c) => c.field_name) };
}

export function dismissEventAlert(
  alertId: number,
  actor: { username: string; role: string },
  note?: string | null,
) {
  const alert = eventsStorage.getAlert(alertId);
  if (!alert) throw new AlertDecisionError(404, "Alert not found.");
  if (alert.status !== "pending") {
    throw new AlertDecisionError(409, `This alert was already ${alert.status}${alert.reviewed_by ? ` by ${alert.reviewed_by}` : ""}.`);
  }
  const now = new Date().toISOString();
  const auditId = audit(actor, "dismiss_event_alert", alert.id,
    `Dismissed alert #${alert.id} for ${alert.event_id ?? "new event"} (${alert.alert_type})${note ? `: ${note}` : ""}. No event record was changed.`);
  eventsStorage.updateAlert(alert.id, {
    status: "dismissed", reviewed_by: actor.username, reviewed_at: now,
    review_note: note ?? null, audit_log_id: auditId,
  });
  return { alert: eventsStorage.getAlert(alert.id)!, auditId };
}
