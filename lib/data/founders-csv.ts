import { createHash } from "node:crypto";
import { z } from "zod";

const expectedHeaders = [
  "Founder Name",
  "Email",
  "Company",
  "Title",
  "YC Batch",
  "Company Status",
  "LinkedIn",
  "Twitter",
  "Company Website",
  "Email Domain"
] as const;

const optionalText = z.string().trim().transform((value) => value || undefined);

const founderRowSchema = z.object({
  "Founder Name": z.string().trim().min(1),
  Email: optionalText.pipe(z.string().email().optional()),
  Company: z.string().trim().min(1),
  Title: optionalText,
  "YC Batch": optionalText,
  "Company Status": optionalText,
  LinkedIn: optionalText,
  Twitter: optionalText,
  "Company Website": optionalText,
  "Email Domain": optionalText
});

export type FounderRow = {
  name: string;
  email: string | null;
  company: string;
  role: string | null;
  batch: string | null;
  companyStatus: string | null;
  linkedinUrl: string | null;
  twitterUrl: string | null;
  website: string | null;
  emailDomain: string | null;
  sourceId: string;
  companySlug: string;
};

export type FoundersCsvReport = {
  scannedRows: number;
  importedFounders: number;
  importedStartups: number;
  duplicateFounderRows: number;
  duplicateEmailRows: number;
  invalidRows: number;
  invalidEmails: number;
  invalidUrls: number;
  missingFields: Record<string, number>;
};

export type FoundersCsvResult = {
  founders: FounderRow[];
  report: FoundersCsvReport;
};

function parseCsv(input: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;
  const source = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];

    if (inQuotes) {
      if (character === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        inQuotes = false;
        afterQuote = true;
      } else {
        field += character;
      }
      continue;
    }

    if (afterQuote && character !== "," && character !== "\r" && character !== "\n") {
      throw new Error("CSV contains unexpected characters after a quoted field.");
    }

    if (character === '"' && field.length === 0 && !afterQuote) {
      inQuotes = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
      afterQuote = false;
    } else if (character === "\n" || character === "\r") {
      row.push(field);
      field = "";
      afterQuote = false;
      if (row.some((value) => value.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
      if (character === "\r" && source[index + 1] === "\n") {
        index += 1;
      }
    } else {
      field += character;
    }
  }

  if (inQuotes) {
    throw new Error("CSV contains an unterminated quoted field.");
  }

  row.push(field);
  if (row.some((value) => value.trim().length > 0)) {
    rows.push(row);
  }

  return rows;
}

function normalizeKey(value: string) {
  return value.trim().toLocaleLowerCase("en-US");
}

function stableHash(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 12);
}

function companySlug(company: string) {
  const readable = normalizeKey(company)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  return `${readable || "startup"}-${stableHash(normalizeKey(company))}`;
}

function normalizeUrl(value: string | undefined) {
  if (!value) {
    return { value: null, invalid: false };
  }

  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return { value: null, invalid: true };
    }
    return { value: url.toString(), invalid: false };
  } catch {
    return { value: null, invalid: true };
  }
}

export function parseFoundersCsv(input: string): FoundersCsvResult {
  const records = parseCsv(input);

  if (records.length === 0) {
    throw new Error("CSV is empty.");
  }

  const headers = records[0].map((header) => header.trim());
  const missingHeaders = expectedHeaders.filter((header) => !headers.includes(header));

  if (missingHeaders.length > 0) {
    throw new Error(`CSV is missing required columns: ${missingHeaders.join(", ")}.`);
  }

  const missingFields = Object.fromEntries(expectedHeaders.map((header) => [header, 0]));
  const seenEmails = new Set<string>();
  const seenFounders = new Set<string>();
  const founders: FounderRow[] = [];
  let duplicateFounderRows = 0;
  let duplicateEmailRows = 0;
  let invalidRows = 0;
  let invalidEmails = 0;
  let invalidUrls = 0;

  for (const cells of records.slice(1)) {
    const raw = Object.fromEntries(headers.map((header, index) => [header, cells[index] ?? ""]));
    for (const header of expectedHeaders) {
      if (!raw[header]?.trim()) {
        missingFields[header] += 1;
      }
    }

    const parsed = founderRowSchema.safeParse(raw);
    if (!parsed.success) {
      invalidRows += 1;
      if (parsed.error.issues.some((issue) => issue.path[0] === "Email")) {
        invalidEmails += 1;
      }
      continue;
    }

    const email = parsed.data.Email?.toLowerCase() ?? null;
    const founderKey = email
      ? `email:${email}`
      : `name-company:${normalizeKey(parsed.data["Founder Name"])}:${normalizeKey(parsed.data.Company)}`;

    if (seenFounders.has(founderKey)) {
      duplicateFounderRows += 1;
      if (email && seenEmails.has(email)) {
        duplicateEmailRows += 1;
      }
      continue;
    }

    if (email) {
      seenEmails.add(email);
    }
    seenFounders.add(founderKey);

    const linkedin = normalizeUrl(parsed.data.LinkedIn);
    const twitter = normalizeUrl(parsed.data.Twitter);
    const website = normalizeUrl(parsed.data["Company Website"]);
    invalidUrls += Number(linkedin.invalid) + Number(twitter.invalid) + Number(website.invalid);

    founders.push({
      name: parsed.data["Founder Name"],
      email,
      company: parsed.data.Company,
      role: parsed.data.Title ?? null,
      batch: parsed.data["YC Batch"] ?? null,
      companyStatus: parsed.data["Company Status"] ?? null,
      linkedinUrl: linkedin.value,
      twitterUrl: twitter.value,
      website: website.value,
      emailDomain: parsed.data["Email Domain"] ?? null,
      sourceId: stableHash(founderKey),
      companySlug: companySlug(parsed.data.Company)
    });
  }

  const selectedFounders = founders.slice(0, 1250);
  const uniqueStartups = new Set(selectedFounders.map((founder) => founder.companySlug));

  return {
    founders: selectedFounders,
    report: {
      scannedRows: records.length - 1,
      importedFounders: selectedFounders.length,
      importedStartups: uniqueStartups.size,
      duplicateFounderRows,
      duplicateEmailRows,
      invalidRows,
      invalidEmails,
      invalidUrls,
      missingFields
    }
  };
}

export function getFoundersCsvHeaders() {
  return expectedHeaders;
}
