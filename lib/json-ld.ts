/**
 * Serialises structured data for a <script type="application/ld+json"> tag.
 * Plain JSON.stringify leaves "</script>" intact, so a chef name containing it
 * would close the tag and run as code. Escaping <, > and & as \u sequences keeps
 * the JSON identical for search engines and makes breaking out impossible.
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/ /g, "\\u2028")
    .replace(/ /g, "\\u2029");
}
