// Feature flags (v1.4.189, CTO review §3).
// If a feature is off, copy must not imply it is live.
// emailBriefing / whatsappAlerts are OFF: no mailer exists (A8, held).
// cspNonce is OFF by default: the nonce is behind CSP_NONCE=on (185).

export const FEATURE_FLAGS = {
  eventsDirectory: true,
  athleteDirectory: true,
  followIndia: true,
  emailBriefing: false,
  whatsappAlerts: false,
  fanFantasy: true,
  cspNonce: false,
} as const;

export type FeatureFlag = keyof typeof FEATURE_FLAGS;

export function isFeatureEnabled(flag: FeatureFlag): boolean {
  return FEATURE_FLAGS[flag];
}
