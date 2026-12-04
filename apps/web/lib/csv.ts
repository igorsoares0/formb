/**
 * CSV cell for spreadsheets: quoted, and cells starting with = + - @ (or tab/CR) get a leading
 * apostrophe so respondents cannot inject formulas into the owner's spreadsheet.
 */
export function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function csvRow(values: unknown[]): string {
  return values.map(csvCell).join(",") + "\r\n";
}
