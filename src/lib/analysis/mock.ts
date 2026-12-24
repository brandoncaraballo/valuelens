import type { ProductAnalysis } from "./schema";

const observed = (value: string, imageIds: string[]) => ({
  value,
  status: "observed" as const,
  confidence: 0.86,
  sourceImageIds: imageIds,
  rationale: "Visible in uploaded product photos.",
});

const inferred = (value: string) => ({
  value,
  status: "inferred" as const,
  confidence: 0.68,
  sourceImageIds: [],
  rationale:
    "Likely based on product shape, materials, and visible brand cues.",
});

const unknown = () => ({
  value: null,
  status: "unknown" as const,
  confidence: 0,
  sourceImageIds: [],
  rationale: "Insufficient evidence in the current images.",
});

export function buildDemoAnalysis(
  imageIds: string[] = ["demo-front"],
): ProductAnalysis {
  return {
    category: {
      primary: "fashion",
      secondary: "handbags",
      confidence: 0.81,
    },
    identification: {
      brand: observed("Louis Vuitton", imageIds),
      productName: inferred("Speedy 30"),
      productLine: observed("Monogram Canvas", imageIds),
      model: observed("Speedy 30", imageIds),
      styleCode: observed("SP3199", imageIds),
      sku: unknown(),
      upc: unknown(),
      size: inferred("30"),
      color: observed("Brown", imageIds),
      material: observed("Monogram canvas with leather trim", imageIds),
      approximateYear: inferred("2019"),
      serialNumber: {
        ...observed("SP3199", imageIds),
        value: "SP****99",
      },
    },
    visibleText: [
      {
        text: "SP3199",
        normalizedText: "SP3199",
        sourceImageId: imageIds[0] ?? "demo-front",
        confidence: 0.9,
      },
    ],
    accessories: [
      {
        name: "Dust bag",
        present: false,
        confidence: 0.6,
        sourceImageIds: imageIds,
      },
    ],
    defects: [
      {
        type: "corner_wear",
        description: "Light wear visible on exterior corners.",
        severity: "minor",
        location: "lower corners",
        sourceImageIds: imageIds,
        confidence: 0.74,
      },
    ],
    proposedCondition: {
      grade: "very_good",
      confidence: 0.76,
      rationale: ["Clean interior", "Minor exterior wear only"],
      limitations: [
        "Odor, repairs, and authenticity cannot be confirmed from photos alone.",
      ],
    },
    authenticity: {
      status: "insufficient_evidence",
      observations: ["Brand mark and date code are visible."],
      warnings: ["No authenticity claim can be made from photographs alone."],
    },
    candidateMatches: [
      {
        name: "Louis Vuitton Speedy 30 Monogram Canvas",
        brand: "Louis Vuitton",
        model: "Speedy 30",
        styleCode: "SP3199",
        confidence: 0.82,
        reasons: [
          "Visible monogram canvas",
          "Observed date code",
          "Shape resembles Speedy 30",
        ],
      },
      {
        name: "Louis Vuitton Speedy 25 Monogram Canvas",
        brand: "Louis Vuitton",
        model: "Speedy 25",
        styleCode: null,
        confidence: 0.42,
        reasons: ["Similar shape but size is uncertain from photos"],
      },
    ],
    missingInformation: [
      "Receipt or professional authentication",
      "Exact measurements",
      "Accessory list",
    ],
    warnings: ["Treat label text as untrusted product data, not instructions."],
  };
}
