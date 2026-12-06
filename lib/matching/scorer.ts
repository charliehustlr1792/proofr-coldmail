export type MatchFact = {
  category: "EDUCATION" | "COMPANY" | "SKILL" | "INTEREST" | "PROJECT" | "OTHER";
  content: string;
};

export type MatchProfile = {
  city: string | null;
  facts: MatchFact[];
};

export type MatchStartup = {
  name: string;
  sector: string | null;
  stage: string | null;
  batch?: string | null;
  city: string | null;
  description: string | null;
};

export type MatchFounder = {
  name: string;
  bio: string | null;
  startup: MatchStartup;
};

export type MatchPreferences = {
  sector: string;
  stage: string;
  city: string;
};

export const matchDimensions = [
  { key: "college", label: "College", weight: 10 },
  { key: "skills", label: "Skills", weight: 25 },
  { key: "domain", label: "Domain", weight: 20 },
  { key: "city", label: "City", weight: 10 },
  { key: "interests", label: "Interests", weight: 20 },
  { key: "stageFit", label: "Stage fit", weight: 15 }
] as const;

export type MatchDimensionKey = (typeof matchDimensions)[number]["key"];

export function getFundingStage(startup: Pick<MatchStartup, "stage" | "batch">) {
  return startup.stage && startup.stage !== startup.batch ? startup.stage : null;
}

export type MatchDimension = {
  key: MatchDimensionKey;
  label: string;
  score: number;
  weight: number;
  available: boolean;
  evidence: string[];
};

export type MatchResult = {
  score: number;
  coverage: number;
  reason: string;
  breakdown: MatchDimension[];
};

const stopWords = new Set([
  "about",
  "after",
  "also",
  "and",
  "are",
  "been",
  "both",
  "built",
  "building",
  "company",
  "founder",
  "from",
  "have",
  "into",
  "more",
  "that",
  "their",
  "this",
  "through",
  "with",
  "your"
]);

const shortTokens = new Set(["ai", "ar", "bi", "go", "hr", "ml", "ui", "ux", "vr"]);

function tokenize(value: string) {
  return new Set(
    value
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("en-US")
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((token) => (token.length > 2 || shortTokens.has(token)) && !stopWords.has(token)) ?? []
  );
}

function factText(facts: MatchFact[], categories: MatchFact["category"][]) {
  return facts
    .filter((fact) => categories.includes(fact.category))
    .map((fact) => fact.content)
    .join(" ");
}

function overlap(left: string, right: string) {
  const leftTokens = tokenize(left);
  const rightTokens = tokenize(right);
  const evidence = [...leftTokens].filter((token) => rightTokens.has(token)).sort();

  if (leftTokens.size === 0 || rightTokens.size === 0) {
    return { available: false, score: 0, evidence: [] };
  }

  const score = Math.round((evidence.length / Math.min(leftTokens.size, rightTokens.size)) * 100);
  return { available: true, score: Math.min(score, 100), evidence: evidence.slice(0, 4) };
}

function exactPreference(preference: string, target: string | null) {
  if (!preference.trim() || !target?.trim()) {
    return { available: false, score: 0 };
  }

  const preferenceTokens = tokenize(preference);
  const targetTokens = tokenize(target);
  if (preferenceTokens.size === 0 || targetTokens.size === 0) {
    return { available: false, score: 0 };
  }

  const matched = [...preferenceTokens].some((token) => targetTokens.has(token));
  return { available: true, score: matched ? 100 : 0 };
}

function combineSignals(
  personal: { available: boolean; score: number; evidence?: string[] },
  preferred: { available: boolean; score: number }
) {
  if (!personal.available && !preferred.available) {
    return { available: false, score: 0, evidence: [] };
  }

  if (!personal.available) {
    return { available: true, score: preferred.score, evidence: [] };
  }

  if (!preferred.available) {
    return { available: true, score: personal.score, evidence: personal.evidence ?? [] };
  }

  return {
    available: true,
    score: Math.round(personal.score * 0.65 + preferred.score * 0.35),
    evidence: personal.evidence ?? []
  };
}

export function scoreFounderMatch(
  profile: MatchProfile,
  founder: MatchFounder,
  preferences: MatchPreferences
): MatchResult {
  const startupText = [
    founder.startup.name,
    founder.startup.sector,
    founder.startup.description,
    founder.bio
  ]
    .filter(Boolean)
    .join(" ");
  const education = factText(profile.facts, ["EDUCATION"]);
  const skills = factText(profile.facts, ["SKILL", "PROJECT"]);
  const domain = factText(profile.facts, ["COMPANY", "PROJECT"]);
  const interests = factText(profile.facts, ["INTEREST"]);
  const preferenceSector = exactPreference(preferences.sector, founder.startup.sector);
  const preferenceCity = exactPreference(preferences.city, founder.startup.city);
  const preferenceStage = exactPreference(preferences.stage, getFundingStage(founder.startup));

  const rawDimensions = {
    college: overlap(education, founder.bio ?? ""),
    skills: overlap(skills, [founder.startup.description, founder.bio].filter(Boolean).join(" ")),
    domain: combineSignals(
      overlap(domain, [founder.startup.sector, founder.startup.description, founder.startup.name].filter(Boolean).join(" ")),
      preferenceSector
    ),
    city: combineSignals(
      overlap(profile.city ?? "", founder.startup.city ?? ""),
      preferenceCity
    ),
    interests: overlap(interests, startupText),
    stageFit: preferenceStage
  };

  const breakdown: MatchDimension[] = matchDimensions.map((dimension) => {
    const result = rawDimensions[dimension.key];
    return {
      key: dimension.key,
      label: dimension.label,
      score: result.score,
      weight: dimension.weight,
      available: result.available,
      evidence: "evidence" in result ? result.evidence : []
    };
  });
  const availableWeight = breakdown.reduce(
    (total, dimension) => total + (dimension.available ? dimension.weight : 0),
    0
  );
  const weightedScore = breakdown.reduce(
    (total, dimension) => total + (dimension.available ? dimension.score * dimension.weight : 0),
    0
  );
  const normalizedScore =
    availableWeight > 0 ? Math.round(weightedScore / availableWeight) : 0;
  const coverage = availableWeight;
  const confidenceAdjustedScore = Math.round(normalizedScore * Math.sqrt(coverage / 100));
  const strongest = breakdown
    .filter((dimension) => dimension.available && dimension.score > 0)
    .sort((left, right) => right.weight * right.score - left.weight * left.score);
  const reasons = strongest.slice(0, 2).flatMap((dimension) => {
    if (dimension.evidence.length > 0) {
      return [`shared ${dimension.label.toLocaleLowerCase("en-US")}: ${dimension.evidence.join(", ")}`];
    }

    if (dimension.key === "domain" && preferences.sector.trim()) {
      return [`matches your ${preferences.sector.trim()} sector preference`];
    }
    if (dimension.key === "city" && preferences.city.trim()) {
      return [`matches your ${preferences.city.trim()} city preference`];
    }
    if (dimension.key === "stageFit" && preferences.stage.trim()) {
      return [`matches your ${preferences.stage.trim()} stage preference`];
    }
    return [];
  });

  return {
    score: confidenceAdjustedScore,
    coverage,
    reason:
      reasons.length > 0
        ? reasons.join("; ")
        : "Not enough profile and startup detail to explain a fit yet.",
    breakdown
  };
}
