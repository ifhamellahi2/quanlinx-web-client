export interface CsvParseResult {
  headers: string[];
  rows: string[][];
  errors: string[];
}

export function parseCsv(input: string, maxRows = 500): CsvParseResult {
  const rows: string[][] = [];
  const errors: string[] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === "\"") {
        if (input[index + 1] === "\"") { cell += "\""; index += 1; }
        else quoted = false;
      } else cell += character;
      continue;
    }
    if (character === "\"") {
      if (cell.length === 0) quoted = true;
      else cell += character;
      continue;
    }
    if (character === ",") { row.push(cell); cell = ""; continue; }
    if (character === "\n" || character === "\r") {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
      if (rows.length > maxRows) { errors.push(`Only the first ${maxRows} rows are previewed.`); break; }
      continue;
    }
    cell += character;
  }
  if (quoted) errors.push("A quoted field is not closed.");
  if (cell.length > 0 || row.length > 0) { row.push(cell); rows.push(row); }

  const nonEmpty = rows.filter((entry) => entry.some((value) => value.trim().length > 0));
  if (!nonEmpty.length) return { headers: [], rows: [], errors: [...errors, "The file has no readable rows."] };
  const headers = nonEmpty[0].map((header, index) => header.trim() || `column_${index + 1}`);
  const width = headers.length;
  const dataRows = nonEmpty.slice(1).map((entry, rowIndex) => {
    if (entry.length !== width) errors.push(`Row ${rowIndex + 2} has ${entry.length} columns; expected ${width}.`);
    return Array.from({ length: width }, (_, index) => entry[index] ?? "");
  });
  return { headers, rows: dataRows, errors };
}

export function sanitizeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  const numeric = /^-?\d+(?:\.\d+)?$/.test(text.trim());
  const dangerous = /^[\s]*[=+\-@\t\r]/.test(text);
  return dangerous && !numeric ? `'${text}` : text;
}

export function toSafeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers, ...rows].map((row) => row.map((value) => {
    const safe = sanitizeCsvCell(value);
    return `"${safe.replace(/"/g, "\"\"")}"`;
  }).join(","));
  return `${lines.join("\r\n")}\r\n`;
}
