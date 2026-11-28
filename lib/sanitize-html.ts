/**
 * Strip tags from imported product HTML/text before rendering.
 * Catalog descriptions are plain text with occasional entities / broken markup.
 */
export function toSafePlainText(input: string, max = 12_000): string {
  let text = String(input || "");

  text = text
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, " ");

  // Decode entities before tag stripping so &lt;img… becomes removable markup.
  text = text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#\d+;/g, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'");

  // Complete or truncated tags (closing > optional — CMS often leaves broken <img …).
  text = text.replace(/<\/?[a-zA-Z][^>]*>?/g, " ");

  // Visible attribute / CSS debris that survives truncated tags.
  text = text
    .replace(
      /\b(?:img|source|video|iframe|picture)\b(?:\s+(?:style|src|width|height|alt|class|id)\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"']+))*/gi,
      " ",
    )
    .replace(/\bstyle\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"']+)/gi, " ")
    .replace(/\bsrc\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"']+)/gi, " ")
    .replace(
      /\b(?:margin(?:-top|-bottom|-left|-right)?|padding(?:-top|-bottom|-left|-right)?|width|height|max-width|max-height)\s*:\s*[^;,"'\s)]+(?:\s*!?\s*important)?/gi,
      " ",
    )
    .replace(/\b!?\s*important\b/gi, " ")
    .replace(/\b(?:https?:\/\/|\/uploads\/|\/images\/)\S+/gi, " ")
    .replace(/\b[\w./-]+\.(?:png|jpe?g|gif|webp|svg)\b/gi, " ");

  return text.replace(/\s+/g, " ").trim().slice(0, max);
}
