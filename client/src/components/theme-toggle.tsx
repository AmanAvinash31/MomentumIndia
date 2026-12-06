import { Sun, Moon } from "lucide-react";
import { usePrefs } from "@/lib/prefs";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = usePrefs();
  const isDark = theme === "dark";
  // M17: strictly two-state — light <-> dark. A stored "system" pref
  // still follows the OS until the first tap, which then pins an
  // explicit light/dark choice; the toggle itself never lands on
  // "system", so its label and icon always agree.
  const label = isDark ? "dark" : "light";

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      data-testid="button-theme-toggle"
      aria-label={`Theme: ${label}. Tap to switch to ${isDark ? "light" : "dark"} theme.`}
      title={`Theme: ${label}. Tap to switch to ${isDark ? "light" : "dark"}.`}
      className={cn(
        "tap-target inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-[var(--mi-line-strong)] bg-[var(--mi-surface-2)] text-[var(--mi-ink)] transition-colors hover:border-[var(--mi-saffron-ui)] hover:text-[var(--mi-saffron-ui)] shadow-sm shrink-0",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-4 w-4 transition-transform hover:rotate-45" strokeWidth={1.75} />
      ) : (
        <Moon className="h-4 w-4 transition-transform hover:-rotate-12" strokeWidth={1.75} />
      )}
    </button>
  );
}

// Backwards compatibility alias — two-state since v1.4.74 (M17); the
// name is kept so existing importers need no change.
export const ThemeToggle3Way = ({ className }: { className?: string; compact?: boolean }) => (
  <ThemeToggle className={className} />
);
