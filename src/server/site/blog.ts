/** Pure parser for blog post bodies stored as plain text (no DB access, unit tested). */

export type BlogBlock =
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] };

/**
 * Blank lines separate blocks. A block starting with "## " is a heading ("### " a sub-heading),
 * lines starting with "- " or "* " form a bullet list, and everything else is a paragraph
 * (single newlines inside a paragraph are joined with a space).
 */
export function parseBlogContent(content: string): BlogBlock[] {
  const blocks: BlogBlock[] = [];
  const chunks = content.replace(/\r\n?/g, "\n").split(/\n\s*\n/);

  for (const chunk of chunks) {
    const rows = chunk.split("\n").map((l) => l.trim()).filter(Boolean);
    let para: string[] = [];
    let list: string[] = [];
    const flushPara = () => {
      if (para.length) blocks.push({ type: "p", text: para.join(" ") });
      para = [];
    };
    const flushList = () => {
      if (list.length) blocks.push({ type: "ul", items: list });
      list = [];
    };

    for (const row of rows) {
      if (row.startsWith("### ")) {
        flushPara();
        flushList();
        blocks.push({ type: "h3", text: row.slice(4).trim() });
      } else if (row.startsWith("## ")) {
        flushPara();
        flushList();
        blocks.push({ type: "h2", text: row.slice(3).trim() });
      } else if (/^[-*]\s+/.test(row)) {
        flushPara();
        list.push(row.replace(/^[-*]\s+/, ""));
      } else {
        flushList();
        para.push(row);
      }
    }
    flushPara();
    flushList();
  }
  return blocks;
}

/** Minutes to read at ~200 words per minute (minimum 1). */
export function readingMinutes(content: string, wpm = 200) {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / wpm));
}
