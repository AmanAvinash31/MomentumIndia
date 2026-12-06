// Types for the per-icon lucide imports used by lucide-icons.ts.
// lucide-react ships no .d.ts for its per-icon files, so without this
// `tsc` reports TS7016 for every icon. Each per-icon module's default
// export is the icon component, typed as LucideIcon.
declare module "lucide-react/dist/esm/icons/*.js" {
  import type { LucideIcon } from "lucide-react";
  const Icon: LucideIcon;
  export default Icon;
}
