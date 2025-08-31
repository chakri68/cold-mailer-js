import { z } from "zod";

export const ResumeSummarySchema = z.object({
  headline: z.string().max(120),
  coreSkills: z.array(z.string()).max(20),
  highlights: z.array(z.string()).max(10),
  recentCompanies: z
    .array(
      z.object({
        name: z.string(),
        role: z.string(),
        from: z.string(),
        to: z.string(),
      })
    )
    .max(10)
    .optional(),
  proofPoints: z
    .array(
      z.object({
        metric: z.string(),
        value: z.string(),
      })
    )
    .max(20)
    .optional(),
  links: z
    .array(
      z.object({
        type: z.string(),
        url: z.string(),
      })
    )
    .max(10)
    .optional(),
});

export type ResumeSummary = z.infer<typeof ResumeSummarySchema>;

export const EmailGenerationSchema = z.object({
  subject: z.string(),
  bodyHtml: z.string(),
  bodyText: z.string(),
});

export type EmailGeneration = z.infer<typeof EmailGenerationSchema>;
