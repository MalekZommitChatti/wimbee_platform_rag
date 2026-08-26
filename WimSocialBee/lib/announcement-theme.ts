/**
 * Announcement Theme — Priority styling system
 *
 * Provides a modern, visually distinct color system for announcement
 * priority levels. Each priority maps to a semantic color that is
 * applied consistently across the priority rail, badges, and picker.
 *
 * Colors are chosen from Tailwind's palette and include dark-mode
 * variants for seamless light/dark theme switching.
 *
 * @module announcement-theme
 */

/* =========================================================
 *   TYPES
 *   ========================================================= */

/**
 * A priority level for an announcement.
 *
 * - `"normal"`   — General information (slate/gray)
 * - `"important"` — Notable items (amber/orange)
 * - `"urgent"`    — Time-sensitive / critical (red)
 */
export type PriorityKey = "normal" | "important" | "urgent";

/**
 * Returns the visual style bundle for a given priority.
 *
 * All properties are Tailwind class strings (not raw CSS values)
 * so they can be spread directly into `className` attributes.
 */
export interface PriorityStyle {
  /**
   * Solid background class for the priority rail / indicator dot.
   *
   * Examples: `"bg-amber-500"`, `"bg-red-500"`
   */
  bar: string;

  /**
   * Tinted background class for priority badges (low-opacity fill).
   *
   * Examples: `"bg-amber-500/10"`, `"bg-red-500/10"`
   */
  badgeBg: string;

  /**
   * Text color class for priority badge labels.
   * Includes a `dark:` variant for dark mode.
   *
   * Examples: `"text-amber-600 dark:text-amber-400"`
   */
  badgeText: string;

  /**
   * Human-readable label displayed on badges and picker buttons.
   *
   * Examples: `"Important"`, `"Urgent"`
   */
  label: string;
}

/**
 * A single option shown in the priority picker.
 */
export interface PriorityOption {
  value: PriorityKey;
  label: string;
}

/* =========================================================
 *   PRIORITY STYLE DEFINITIONS
 *   ========================================================= */

/**
 * Internal registry of all priority-to-style mappings.
 *
 * Color semantics:
 *  - normal    → slate (neutral, informational)
 *  - important → amber (warm, attention-grabbing)
 *  - urgent    → red   (critical, requires immediate action)
 *
 * Each entry includes dark-mode text variants that increase
 * luminance for readability on dark backgrounds.
 */
const PRIORITY_STYLES: Record<PriorityKey, PriorityStyle> = {
  normal: {
    bar: "bg-slate-400",
    badgeBg: "bg-slate-400/10",
    badgeText: "text-slate-600 dark:text-slate-300",
    label: "General",
  },

  important: {
    bar: "bg-amber-500",
    badgeBg: "bg-amber-500/10",
    badgeText: "text-amber-600 dark:text-amber-400",
    label: "Important",
  },

  urgent: {
    bar: "bg-red-500",
    badgeBg: "bg-red-500/10",
    badgeText: "text-red-600 dark:text-red-400",
    label: "Urgent",
  },
};

/* =========================================================
 *   PUBLIC EXPORTS
 *   ========================================================= */

/**
 * Ordered list of priority options for the picker UI.
 *
 * @example
 * ```tsx
 * {PRIORITY_OPTIONS.map((option) => (
 *   <option key={option.value} value={option.value}>
 *     {option.label}
 *   </option>
 * ))}
 * ```
 */
export const PRIORITY_OPTIONS: PriorityOption[] = [
  { value: "normal", label: PRIORITY_STYLES.normal.label },
  { value: "important", label: PRIORITY_STYLES.important.label },
  { value: "urgent", label: PRIORITY_STYLES.urgent.label },
];

/**
 * Resolve the full `PriorityStyle` for a given priority key.
 *
 * This is a **safe** lookup — any value that is not `"important"`
 * or `"urgent"` falls back to `"normal"` so the UI never breaks
 * on malformed data.
 *
 * @param priority - The priority string to resolve. Accepts
 *   `"normal"`, `"important"`, `"urgent"`, or any other value
 *   (which defaults to `"normal"`).
 *
 * @returns The matching {@link PriorityStyle} bundle.
 *
 * @example
 * ```tsx
 * const style = getPriorityStyle(announcement.priority);
 * // → { bar: "bg-amber-500", badgeBg: "bg-amber-500/10", … }
 * ```
 */
export function getPriorityStyle(
  priority?: string | null
): PriorityStyle {
  if (priority === "important") {
    return PRIORITY_STYLES.important;
  }

  if (priority === "urgent") {
    return PRIORITY_STYLES.urgent;
  }

  return PRIORITY_STYLES.normal;
}

/**
 * Resolve just the badge label for a given priority.
 *
 * Convenience wrapper around {@link getPriorityStyle} for cases
 * where only the display text is needed.
 *
 * @param priority - The priority string to resolve.
 * @returns The display label (e.g. `"Important"`).
 */
export function getPriorityLabel(
  priority?: string | null
): string {
  return getPriorityStyle(priority).label;
}

/**
 * Resolve just the priority rail / indicator color class.
 *
 * Convenience wrapper around {@link getPriorityStyle} for cases
 * where only the solid color class is needed.
 *
 * @param priority - The priority string to resolve.
 * @returns The Tailwind background class (e.g. `"bg-amber-500"`).
 */
export function getPriorityColor(
  priority?: string | null
): string {
  return getPriorityStyle(priority).bar;
}