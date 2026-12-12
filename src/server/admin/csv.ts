/** Pure CSV helpers (RFC 4180). */

export type CsvCell = string | number | boolean | Date | null | undefined;

/**
 * Escapes one cell. Quotes when the value has a comma, quote, CR or LF, and doubles inner quotes.
 * Cells that start with = + - @ (or tab/CR) are prefixed with an apostrophe so spreadsheet apps
 * don't evaluate them as formulas (CSV injection). Plain negative numbers are left alone.
 */
export function csvEscape(value: CsvCell): string {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "true" : "false";
  let s = value;
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvRow(cells: CsvCell[]): string {
  return cells.map(csvEscape).join(",");
}

/** Builds a CSV document with CRLF line endings. */
export function toCsv(header: string[], rows: CsvCell[][]): string {
  return [csvRow(header), ...rows.map(csvRow)].join("\r\n") + "\r\n";
}

/** Paise → "1500.00" for spreadsheets (no currency symbol, no grouping). */
export const paiseToDecimal = (paise: number) => (paise / 100).toFixed(2);
