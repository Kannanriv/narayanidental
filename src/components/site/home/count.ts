/** "12,000+" → { prefix: "", number: 12000, suffix: "+" }. Decimals and wordy values return null and render as plain text. */
export function parseCount(value: string): { prefix: string; number: number; suffix: string } | null {
  const m = /^(\D*?)(\d[\d,]*)(\D*)$/.exec(value.trim());
  if (!m) return null;
  if (/^\./.test(m[3])) return null; // a decimal like "4.8"
  const number = Number(m[2].replace(/,/g, ""));
  if (!Number.isFinite(number)) return null;
  return { prefix: m[1], number, suffix: m[3] };
}
