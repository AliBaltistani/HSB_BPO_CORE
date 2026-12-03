/**
 * Neutralizes spreadsheet formula injection (CSV/Excel leading =, +, -, @, TAB, CR)
 * and formats an RFC-4180 escaped cell cleanly.
 */
export function formatSafeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '""';
  }
  const raw = String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const formulaPrefix = /^[=+\-@\t\r]/;
  const neutralized = formulaPrefix.test(raw) ? `'${raw}` : raw;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildCsvDocument(headers: string[], rows: unknown[][]): string {
  const lines: string[] = [headers.map((h) => formatSafeCsvCell(h)).join(",")];
  for (const row of rows) {
    lines.push(row.map((cell) => formatSafeCsvCell(cell)).join(","));
  }
  // UTF-8 BOM + CRLF for reliable Excel accented character rendering
  return `\uFEFF${lines.join("\r\n")}`;
}
