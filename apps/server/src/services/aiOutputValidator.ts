import type { AiOutputSchema, KnowledgeCard } from "@fund-explainer/shared";
import { z } from "zod";

export const knowledgeCardSchema = z.object({
  conceptName: z.string().min(2).max(20),
  definition: z.string().min(20).max(200),
  whyToday: z.string().min(10).max(150),
  withExample: z.string().min(20).max(200),
  relatedConcepts: z.array(z.string()).min(1).max(5),
  source: z.enum(["BUILTIN", "AI_GENERATED"]),
  matchedConceptKey: z.string().nullable().optional(),
});

export const aiOutputSchema = z.object({
  summary: z.string().min(5).max(200),
  evidence: z.array(z.string()).min(1).max(5),
  professionalExplanation: z.string().min(10).max(2000),
  limitations: z.array(z.string()).min(1).max(8),
  sources: z.array(z.string()).min(1).max(5),
  estimateConfidenceText: z.string().optional(),
  explanationConfidenceText: z.string().optional(),
  knowledgeCard: knowledgeCardSchema.optional(),
  perFundAnalysis: z.record(z.string()).optional(),
});

export function validateAiOutput(raw: unknown): { success: true; data: AiOutputSchema } | { success: false; error: string } {
  const result = aiOutputSchema.safeParse(raw);
  if (!result.success) {
    return {
      success: false,
      error: `AI输出校验失败: ${result.error.errors.map(e => `${e.path.join(".")}: ${e.message}`).join("; ")}`,
    };
  }
  return { success: true, data: result.data };
}
