/**
 * Design system barrel (v1.4.189 §E2–E4).
 *
 * The ten shared components from the CTO/designer review, plus the
 * Follow India panel. Later page workers import from here:
 *
 *   import { StatusTag, StatCard, EmptyState } from "@/components/design-system";
 *
 * SectionHeader wraps the live SectionHead in ./site.tsx (not a
 * duplicate). Follow India storage lives in @/lib/follow-india.
 */
export { StatusTag, type StatusTagStatus } from "./status-tag";
export { SourceBadge, type SourceConfidence } from "./source-badge";
export { StatCard, type StatCardProps, type StatFact } from "./stat-card";
export { SectionHeader, SectionHead } from "./section-header";
export { DirectoryCard, type DirectoryFact } from "./directory-card";
export { FixtureCard, type FixtureCardProps } from "./fixture-card";
export { MedalBar, type MedalBarProps, type MedalSplit } from "./medal-bar";
export { MethodologyDrawer } from "./methodology-drawer";
export { CorrectionCTA } from "./correction-cta";
export { EmptyState, type EmptyStateKind } from "./empty-state";
export { FollowIndiaPanel } from "./follow-india-panel";
