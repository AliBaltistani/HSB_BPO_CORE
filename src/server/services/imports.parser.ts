import crypto from "node:crypto";
import Papa from "papaparse";
import type ExcelJS from "exceljs";

export type CanonicalImportField =
  | "companyName"
  | "contactName"
  | "contactRole"
  | "phone"
  | "email"
  | "city"
  | "postalCode"
  | "country"
  | "notes"
  | "campaignCode";

export type ImportColumnMapping = Partial<Record<CanonicalImportField, string | null>>;

export interface ParsedTabularResult {
  format: "csv" | "xlsx";
  headers: string[];
  rows: Array<Record<string, string>>;
}

export class ImportParseError extends Error {
  constructor(
    public readonly code:
      | "UNSUPPORTED_FILE_TYPE"
      | "FILE_TOO_LARGE"
      | "EMPTY_FILE"
      | "TOO_MANY_ROWS"
      | "MALFORMED_FILE",
    message: string
  ) {
    super(message);
    this.name = "ImportParseError";
  }
}

export function computeBufferSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function normalizeHeaderToken(header: string): string {
  return header
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

const FIELD_HEADER_SYNONYMS: Record<CanonicalImportField, readonly string[]> = {
  companyName: [
    "societe",
    "entreprise",
    "nomentreprise",
    "nomdelentreprise",
    "raisonsociale",
    "company",
    "companyname",
    "organization",
    "org",
  ],
  contactName: [
    "contact",
    "nomcontact",
    "nomducontact",
    "nomcomplet",
    "interlocuteur",
    "dirigeant",
    "contactname",
    "fullname",
    "name",
  ],
  contactRole: [
    "poste",
    "fonction",
    "role",
    "titre",
    "contactrole",
    "jobtitle",
    "title",
  ],
  phone: [
    "telephone",
    "tel",
    "numeroprofessionnel",
    "numerotel",
    "numerotelephone",
    "numpro",
    "mobile",
    "portable",
    "phone",
    "phonenumber",
    "gsm",
  ],
  email: ["email", "mail", "courriel", "adresseemail", "adressemail", "emailaddress"],
  city: ["ville", "commune", "localite", "city", "town"],
  postalCode: ["codepostal", "cp", "postalcode", "zip", "zipcode"],
  country: ["pays", "country", "countrycode", "codepays"],
  notes: ["notes", "note", "commentaire", "commentaires", "observation", "observations", "comments"],
  campaignCode: ["campagne", "codecampagne", "campaign", "campaigncode"],
};

export function suggestColumnMapping(headers: string[]): ImportColumnMapping {
  const mapping: ImportColumnMapping = {};
  const usedHeaders = new Set<string>();
  const normalizedPairs = headers.map((h) => ({
    raw: h,
    norm: normalizeHeaderToken(h),
  }));

  for (const field of Object.keys(FIELD_HEADER_SYNONYMS) as CanonicalImportField[]) {
    const synonyms = FIELD_HEADER_SYNONYMS[field];
    const exactMatch = normalizedPairs.find(
      (p) => !usedHeaders.has(p.raw) && synonyms.includes(p.norm)
    );
    if (exactMatch) {
      mapping[field] = exactMatch.raw;
      usedHeaders.add(exactMatch.raw);
      continue;
    }

    const partialMatch = normalizedPairs.find(
      (p) =>
        !usedHeaders.has(p.raw) &&
        p.norm.length >= 3 &&
        synonyms.some((syn) => p.norm.includes(syn) || syn.includes(p.norm))
    );
    if (partialMatch) {
      mapping[field] = partialMatch.raw;
      usedHeaders.add(partialMatch.raw);
    }
  }

  return mapping;
}

function stringifyExcelCellValue(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText
        .map((chunk) => (typeof chunk?.text === "string" ? chunk.text : ""))
        .join("")
        .trim();
    }
    if ("result" in value && value.result !== undefined && value.result !== null) {
      return stringifyExcelCellValue(value.result as ExcelJS.CellValue);
    }
  }
  return "";
}

function parseCsvBuffer(buffer: Buffer, maxRows: number): ParsedTabularResult {
  const utf8 = buffer.toString("utf8").replace(/^\uFEFF/, "");
  const parsed = Papa.parse<Record<string, unknown>>(utf8, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  if (parsed.errors.length > 0 && parsed.data.length === 0) {
    throw new ImportParseError(
      "MALFORMED_FILE",
      parsed.errors[0]?.message || "CSV parsing error."
    );
  }

  const headers = (parsed.meta.fields ?? []).map((h) => h.trim()).filter(Boolean);
  if (headers.length === 0 || parsed.data.length === 0) {
    throw new ImportParseError("EMPTY_FILE", "The uploaded CSV contains no data rows.");
  }

  if (parsed.data.length > maxRows) {
    throw new ImportParseError(
      "TOO_MANY_ROWS",
      `Row count (${parsed.data.length}) exceeds maximum limit (${maxRows}).`
    );
  }

  const rows: Array<Record<string, string>> = [];
  for (const rawRow of parsed.data) {
    const cleanRow: Record<string, string> = {};
    let hasValue = false;
    for (const h of headers) {
      const rawVal = rawRow[h];
      const str =
        rawVal === null || rawVal === undefined ? "" : String(rawVal).trim();
      cleanRow[h] = str;
      if (str.length > 0) hasValue = true;
    }
    if (hasValue) rows.push(cleanRow);
  }

  if (rows.length === 0) {
    throw new ImportParseError("EMPTY_FILE", "No non-empty rows found in CSV file.");
  }

  return { format: "csv", headers, rows };
}

async function parseXlsxBuffer(buffer: Buffer, maxRows: number): Promise<ParsedTabularResult> {
  const { default: ExcelJSRuntime } = await import("exceljs");
  const workbook = new ExcelJSRuntime.Workbook();
  try {
    await workbook.xlsx.load(
      buffer as unknown as Parameters<typeof workbook.xlsx.load>[0]
    );
  } catch {
    throw new ImportParseError(
      "MALFORMED_FILE",
      "Unable to read Excel workbook. Please ensure a valid .xlsx file."
    );
  }

  const worksheet = workbook.worksheets.find((ws) => ws.rowCount > 0);
  if (!worksheet) {
    throw new ImportParseError("EMPTY_FILE", "Excel workbook has no worksheet with rows.");
  }

  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  const colIndexes: number[] = [];

  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const label = stringifyExcelCellValue(cell.value);
    if (label) {
      headers.push(label);
      colIndexes.push(colNumber);
    }
  });

  if (headers.length === 0) {
    throw new ImportParseError("EMPTY_FILE", "First row of worksheet has no headers.");
  }

  const rows: Array<Record<string, string>> = [];
  const totalSheetRows = worksheet.rowCount;
  for (let r = 2; r <= totalSheetRows; r++) {
    const row = worksheet.getRow(r);
    const cleanRow: Record<string, string> = {};
    let hasValue = false;

    for (let i = 0; i < headers.length; i++) {
      const h = headers[i]!;
      const colIdx = colIndexes[i]!;
      const val = stringifyExcelCellValue(row.getCell(colIdx).value);
      cleanRow[h] = val;
      if (val.length > 0) hasValue = true;
    }

    if (hasValue) {
      rows.push(cleanRow);
      if (rows.length > maxRows) {
        throw new ImportParseError(
          "TOO_MANY_ROWS",
          `Row count exceeds maximum limit (${maxRows}).`
        );
      }
    }
  }

  if (rows.length === 0) {
    throw new ImportParseError("EMPTY_FILE", "Excel worksheet has no non-empty data rows.");
  }

  return { format: "xlsx", headers, rows };
}

export async function parseTabularUploadFile(params: {
  filename: string;
  buffer: Buffer;
  maxFileSizeBytes: number;
  maxRows: number;
}): Promise<ParsedTabularResult> {
  if (params.buffer.byteLength === 0) {
    throw new ImportParseError("EMPTY_FILE", "Uploaded file is empty.");
  }
  if (params.buffer.byteLength > params.maxFileSizeBytes) {
    throw new ImportParseError(
      "FILE_TOO_LARGE",
      `File exceeds maximum size of ${Math.round(params.maxFileSizeBytes / (1024 * 1024))} MB.`
    );
  }

  const lower = params.filename.toLowerCase();
  if (lower.endsWith(".csv")) {
    return parseCsvBuffer(params.buffer, params.maxRows);
  }
  if (lower.endsWith(".xlsx")) {
    return parseXlsxBuffer(params.buffer, params.maxRows);
  }
  if (lower.endsWith(".xls")) {
    // Legacy binary BIFF .xls vs OOXML saved with .xls extension: check ZIP PK signature cleanly
    const isOoxmlZip = params.buffer.length >= 2 && params.buffer[0] === 0x50 && params.buffer[1] === 0x4b;
    if (isOoxmlZip) {
      return parseXlsxBuffer(params.buffer, params.maxRows);
    }
    throw new ImportParseError(
      "UNSUPPORTED_FILE_TYPE",
      "Legacy binary .xls format is not supported directly; please export as .xlsx or .csv."
    );
  }

  throw new ImportParseError(
    "UNSUPPORTED_FILE_TYPE",
    "Supported import formats are .csv and .xlsx."
  );
}
