import { resolveMx } from "node:dns/promises";

export type EmailPatternCandidate = {
  email: string;
  pattern: string;
  confidence: "LOW";
  verified: false;
};

export type EmailFinderResult = {
  domain: string | null;
  mxStatus: "present" | "missing" | "unknown" | "not_checked";
  confidenceLabel: "unverified";
  sourceNote: string;
  candidates: EmailPatternCandidate[];
};

function normalizePart(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]/g, "");
}

function getNameParts(name: string) {
  const parts = name
    .trim()
    .split(/\s+/)
    .map(normalizePart)
    .filter(Boolean);

  if (parts.length < 2) {
    return null;
  }

  return { first: parts[0], last: parts[parts.length - 1] };
}

export function createEmailPatternCandidates(name: string, domain: string) {
  const parts = getNameParts(name);
  if (!parts) {
    return [];
  }

  const localParts = [
    { value: `${parts.first}.${parts.last}`, pattern: "first.last" },
    { value: `${parts.first}${parts.last}`, pattern: "firstlast" },
    { value: `${parts.first[0]}${parts.last}`, pattern: "first initial + last" }
  ];

  return localParts.map(({ value, pattern }) => ({
    email: `${value}@${domain}`,
    pattern,
    confidence: "LOW" as const,
    verified: false as const
  }));
}

async function checkMx(domain: string) {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const records = await Promise.race([
      resolveMx(domain),
      new Promise<never>((_, reject) =>
        {
          timeout = setTimeout(() => reject(new Error("MX lookup timed out.")), 3000);
        }
      )
    ]);
    return records.length > 0 ? "present" as const : "missing" as const;
  } catch {
    return "unknown" as const;
  } finally {
    if (timeout) {
      clearTimeout(timeout);
    }
  }
}

export async function findEmailPatterns(
  name: string,
  website: string | null,
  existingEmail: string | null
): Promise<EmailFinderResult> {
  if (existingEmail) {
    const domain = existingEmail.split("@")[1]?.toLocaleLowerCase("en-US") ?? null;
    const mxStatus = domain ? await checkMx(domain) : "not_checked";
    return {
      domain,
      mxStatus,
      confidenceLabel: "unverified",
      sourceNote:
        mxStatus === "present"
          ? "Address appears in the supplied CSV and its domain publishes MX records; the mailbox itself is still unverified."
          : "Address appears in the supplied CSV, but MX lookup did not confirm delivery. The mailbox remains unverified.",
      candidates: [{
        email: existingEmail,
        pattern: "provided in source CSV",
        confidence: "LOW",
        verified: false
      }]
    };
  }

  let domain: string | null = null;
  if (website) {
    try {
      const url = new URL(website);
      if (url.protocol === "https:" || url.protocol === "http:") {
        domain = url.hostname.toLocaleLowerCase("en-US").replace(/^www\./, "");
      }
    } catch {
      domain = null;
    }
  }

  if (!domain) {
    return {
      domain: null,
      mxStatus: "not_checked",
      confidenceLabel: "unverified",
      sourceNote: "No safe company website domain is available in the source data.",
      candidates: []
    };
  }

  const candidates = createEmailPatternCandidates(name, domain);
  if (candidates.length === 0) {
    return {
      domain,
      mxStatus: "not_checked",
      confidenceLabel: "unverified",
      sourceNote: "A first and last name are required to make pattern guesses.",
      candidates: []
    };
  }

  const mxStatus = await checkMx(domain);
  return {
    domain,
    mxStatus,
    confidenceLabel: "unverified",
    sourceNote:
      mxStatus === "present"
        ? "The company domain publishes MX records, but these guessed addresses are not verified mailboxes."
        : mxStatus === "missing"
          ? "No MX records were returned for the company domain; guessed addresses are not deliverable evidence."
          : "MX lookup did not confirm mail routing. Guessed addresses remain unverified.",
    candidates
  };
}
