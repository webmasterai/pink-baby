/**
 * Default contact-strip background (WhatsApp / phone / tagline / email).
 * Soft blue→lilac→blush; stored as HeaderCmsPayload.chromeBackground.
 */
export const DEFAULT_HEADER_CHROME_BACKGROUND =
  "linear-gradient(90deg, #E5F4FC 0%, #F1F5FC 50%, #FCEAF2 100%)";

/** Prior defaults — migrate / normalize away when still stored. */
export const LEGACY_HEADER_CHROME_BACKGROUNDS = [
  "linear-gradient(110deg, #EAF7FF 0%, #F3F8FF 50%, #FFF0F7 100%)",
  "linear-gradient(90deg, #008FD5 0%, #0875BC 50%, #145DA0 100%)",
  "linear-gradient(90deg, #009DDB 0%, #3975D5 45%, #8658C8 75%, #D94C9A 100%)",
] as const;

/** @deprecated Use LEGACY_HEADER_CHROME_BACKGROUNDS */
export const LEGACY_HEADER_CHROME_BACKGROUND =
  LEGACY_HEADER_CHROME_BACKGROUNDS[0];

function isSolidColourOnly(value: string): boolean {
  return /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})\b|rgba?\(|hsla?\(|transparent\b|[a-z]{3,20})$/i.test(
    value,
  );
}

/**
 * Normalize a CMS strip background for safe inline `background` use.
 * Empty, legacy, invalid, or solid-only values fall back to the soft default.
 */
export function normalizeHeaderChromeBackground(raw: unknown): string {
  const s = String(raw ?? "").trim().replace(/\s+/g, " ").slice(0, 420);
  if (!s) return DEFAULT_HEADER_CHROME_BACKGROUND;
  if (
    LEGACY_HEADER_CHROME_BACKGROUNDS.some(
      (legacy) => legacy.replace(/\s+/g, " ") === s,
    )
  ) {
    return DEFAULT_HEADER_CHROME_BACKGROUND;
  }
  if (/[;<>]|expression\s*\(|javascript:/i.test(s)) {
    return DEFAULT_HEADER_CHROME_BACKGROUND;
  }
  if (isSolidColourOnly(s)) {
    return DEFAULT_HEADER_CHROME_BACKGROUND;
  }
  if (
    !/^(linear-gradient|radial-gradient|conic-gradient|repeating-linear-gradient|repeating-radial-gradient)\(/i.test(
      s,
    ) &&
    !/^var\(--/i.test(s)
  ) {
    return DEFAULT_HEADER_CHROME_BACKGROUND;
  }
  return s;
}
