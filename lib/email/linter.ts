import type { EmailClaim, SubjectVariant } from "@/lib/email/contracts";

const spamTerms = [
  "act now",
  "amazing opportunity",
  "click here",
  "earn money",
  "free",
  "guaranteed",
  "limited time",
  "no risk",
  "once in a lifetime",
  "urgent"
];

const genericPhrases = [
  "i hope this email finds you well",
  "i came across your profile",
  "i am reaching out to you today",
  "dear sir or madam",
  "pick your brain",
  "synergy"
];

export type EmailLintResult = {
  wordCount: number;
  spamWords: string[];
  genericPhrases: string[];
  hasClearAsk: boolean;
  personalizationScore: number;
  findings: string[];
};

export function lintEmail(
  subject: string,
  claims: EmailClaim[],
  subjectVariants: SubjectVariant[],
  validSourceIds: Set<string>
): EmailLintResult {
  const body = claims.map((claim) => claim.text).join(" ");
  const normalized = `${subject}\n${body}`.toLocaleLowerCase("en-US");
  const wordCount = body.trim().split(/\s+/).filter(Boolean).length;
  const spamMatches = spamTerms.filter((term) => normalized.includes(term));
  const genericMatches = genericPhrases.filter((term) => normalized.includes(term));
  const askPattern = /\b(would you|could we|open to|available for|can we|may i|interested in a)\b/i;
  const hasClearAsk = claims.some((claim) => askPattern.test(claim.text));
  const personalizedClaims = claims.filter((claim) => claim.personalized);
  const supportedClaims = personalizedClaims.filter(
    (claim) =>
      claim.sourceIds.length > 0 &&
      claim.sourceIds.every((sourceId) => validSourceIds.has(sourceId))
  );
  const personalizedSubjects = subjectVariants.filter((variant) => variant.personalized);
  const supportedSubjects = personalizedSubjects.filter(
    (variant) =>
      variant.sourceIds.length > 0 &&
      variant.sourceIds.every((sourceId) => validSourceIds.has(sourceId))
  );
  const personalizedItems = personalizedSubjects.length + personalizedClaims.length;
  const supportedItems = supportedSubjects.length + supportedClaims.length;
  const personalizationScore =
    personalizedItems > 0 ? Math.round((supportedItems / personalizedItems) * 100) : 0;
  const findings = [
    ...(wordCount < 60 ? ["Very short: add context only if you can support it with a source fact."] : []),
    ...(wordCount > 180 ? ["Long email: consider trimming to under 180 words."] : []),
    ...(spamMatches.length ? [`Spam-risk wording: ${spamMatches.join(", ")}.`] : []),
    ...(genericMatches.length ? [`Generic phrasing: ${genericMatches.join(", ")}.`] : []),
    ...(!hasClearAsk ? ["Add one clear, low-pressure ask."] : []),
    ...(personalizationScore < 100
      ? ["Some personalized lines or subject variants have no valid source mapping."]
      : [])
  ];

  return {
    wordCount,
    spamWords: spamMatches,
    genericPhrases: genericMatches,
    hasClearAsk,
    personalizationScore,
    findings
  };
}
