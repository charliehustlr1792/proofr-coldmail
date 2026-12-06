import { z } from "zod";

export const toneSchema = z.enum(["warm", "balanced", "direct"]);

export const sourceFactSchema = z.object({
  id: z.string().min(1).max(200),
  label: z.string().min(1).max(160),
  content: z.string().min(1).max(2000),
  source: z.string().min(1).max(160)
});

export const emailClaimSchema = z.object({
  id: z.string().min(1).max(100),
  text: z.string().trim().min(1).max(1000),
  originalText: z.string().max(1000),
  sourceIds: z.array(z.string().min(1).max(200)).max(12),
  personalized: z.boolean(),
  confirmed: z.boolean()
});

export const subjectVariantSchema = z.object({
  text: z.string().trim().min(1).max(160),
  originalText: z.string().max(160),
  sourceIds: z.array(z.string().min(1).max(200)).max(12),
  personalized: z.boolean(),
  confirmed: z.boolean()
});

export const generatedEmailSchema = z.object({
  subjectVariants: z.array(subjectVariantSchema).length(3),
  claims: z.array(emailClaimSchema).min(1).max(20)
});

const genericEmailLines = new Set([
  "thanks,",
  "best,",
  "regards,",
  "would you be open to a short conversation about your experience?"
]);

export function isGenericEmailLine(text: string) {
  return genericEmailLines.has(text.trim().toLocaleLowerCase("en-US"));
}

export function isGenericSubjectLine(text: string) {
  return /^(a )?quick question$|^a question$/i.test(text.trim());
}

export function splitEmailSentences(text: string) {
  return text
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"“])/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

export const generateDraftRequestSchema = z.object({
  founderId: z.string().min(1).max(64),
  tone: toneSchema,
  draftId: z.string().min(1).max(64).optional()
});

export const saveDraftPayloadSchema = z.object({
  tone: toneSchema,
  selectedSubjectIndex: z.number().int().min(0).max(2),
  subjectVariants: z.array(subjectVariantSchema).length(3),
  claims: z.array(emailClaimSchema).min(1).max(20)
});

export const saveDraftRequestSchema = saveDraftPayloadSchema.extend({
  draftId: z.string().min(1).max(64)
});

export const sendTestRequestSchema = z.object({
  draftId: z.string().min(1).max(64)
});

export type Tone = z.infer<typeof toneSchema>;
export type SourceFact = z.infer<typeof sourceFactSchema>;
export type EmailClaim = z.infer<typeof emailClaimSchema>;
export type SubjectVariant = z.infer<typeof subjectVariantSchema>;
export type GeneratedEmail = z.infer<typeof generatedEmailSchema>;
