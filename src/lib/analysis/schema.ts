import { z } from "zod";

export const evidenceFieldSchema = z.object({
  value: z.string().nullable(),
  status: z.enum(["observed", "inferred", "user_provided", "unknown"]),
  confidence: z.number().min(0).max(1),
  sourceImageIds: z.array(z.string()),
  rationale: z.string().nullable(),
});

export const ProductAnalysisSchema = z.object({
  category: z.object({
    primary: z.string(),
    secondary: z.string().nullable(),
    confidence: z.number().min(0).max(1),
  }),
  identification: z.object({
    brand: evidenceFieldSchema,
    productName: evidenceFieldSchema,
    productLine: evidenceFieldSchema,
    model: evidenceFieldSchema,
    styleCode: evidenceFieldSchema,
    sku: evidenceFieldSchema,
    upc: evidenceFieldSchema,
    size: evidenceFieldSchema,
    color: evidenceFieldSchema,
    material: evidenceFieldSchema,
    approximateYear: evidenceFieldSchema,
    serialNumber: evidenceFieldSchema.optional(),
  }),
  visibleText: z.array(
    z.object({
      text: z.string(),
      normalizedText: z.string(),
      sourceImageId: z.string(),
      confidence: z.number().min(0).max(1),
    }),
  ),
  accessories: z.array(
    z.object({
      name: z.string(),
      present: z.boolean(),
      confidence: z.number().min(0).max(1),
      sourceImageIds: z.array(z.string()),
    }),
  ),
  defects: z.array(
    z.object({
      type: z.string(),
      description: z.string(),
      severity: z.enum(["minor", "moderate", "major"]),
      location: z.string().nullable(),
      sourceImageIds: z.array(z.string()),
      confidence: z.number().min(0).max(1),
    }),
  ),
  proposedCondition: z.object({
    grade: z.enum([
      "new_with_tags",
      "new_without_tags",
      "open_box",
      "excellent",
      "very_good",
      "good",
      "fair",
      "poor",
      "parts_or_repair",
    ]),
    confidence: z.number().min(0).max(1),
    rationale: z.array(z.string()),
    limitations: z.array(z.string()),
  }),
  authenticity: z.object({
    status: z.enum([
      "not_assessed",
      "insufficient_evidence",
      "no_obvious_concerns",
      "potential_concerns",
      "professional_authentication_recommended",
    ]),
    observations: z.array(z.string()),
    warnings: z.array(z.string()),
  }),
  candidateMatches: z.array(
    z.object({
      name: z.string(),
      brand: z.string().nullable(),
      model: z.string().nullable(),
      styleCode: z.string().nullable(),
      confidence: z.number().min(0).max(1),
      reasons: z.array(z.string()),
    }),
  ),
  missingInformation: z.array(z.string()),
  warnings: z.array(z.string()),
});

export type ProductAnalysis = z.infer<typeof ProductAnalysisSchema>;
export type EvidenceField = z.infer<typeof evidenceFieldSchema>;

export function maskSerial(value: string | null | undefined): string | null {
  if (!value) return null;
  const cleaned = value.replace(/\s+/g, "");
  if (cleaned.length <= 4) return "****";
  return `${cleaned.slice(0, 2)}${"*".repeat(Math.max(cleaned.length - 4, 4))}${cleaned.slice(-2)}`;
}

export function sanitizeAnalysisForClient(
  analysis: ProductAnalysis,
): ProductAnalysis {
  const serial = analysis.identification.serialNumber;
  if (!serial?.value) return analysis;
  return {
    ...analysis,
    identification: {
      ...analysis.identification,
      serialNumber: {
        ...serial,
        value: maskSerial(serial.value),
      },
    },
  };
}

export function validateAnalysisResponse(value: unknown): ProductAnalysis {
  const parsed = ProductAnalysisSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error("Product analysis did not match the required schema.");
  }
  return sanitizeAnalysisForClient(parsed.data);
}
