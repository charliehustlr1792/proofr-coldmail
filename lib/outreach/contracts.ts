import { z } from "zod";

export const outreachStatusSchema = z.enum([
  "DRAFTED",
  "SENT",
  "REPLIED",
  "FOLLOW_UP_DUE",
  "CLOSED"
]);

export const outreachUpdateSchema = z.object({
  status: outreachStatusSchema.optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  sentAt: z.string().datetime({ offset: true }).nullable().optional(),
  followUpAt: z.string().datetime({ offset: true }).nullable().optional()
}).refine((value) => Object.keys(value).length > 0);

export const outreachIdSchema = z.object({
  id: z.string().min(1).max(64)
});

export const founderIdSchema = z.object({
  founderId: z.string().min(1).max(64)
});

export type OutreachStatusValue = z.infer<typeof outreachStatusSchema>;
