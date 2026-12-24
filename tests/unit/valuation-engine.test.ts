import { describe, expect, it } from "vitest";
import { parseComparableCsv } from "@/lib/marketplace";
import { normalizeManualComparable } from "@/lib/marketplace/manual-adapter";
import {
  DEFAULT_FEE_RULE,
  calculateFeeEstimate,
  calculateValuation,
  convertCurrency,
  hardExclusionReason,
  normalizeBuyerCost,
} from "@/lib/valuation/engine";
import { weightedMedian } from "@/lib/valuation/math";
import {
  conditionSimilarity,
  recencyScore,
  scoreComparable,
} from "@/lib/valuation/match-score";
import type {
  NormalizedComparable,
  ProductContext,
} from "@/lib/valuation/types";

const product: ProductContext = {
  category: "fashion",
  subcategory: "handbags",
  brand: "Louis Vuitton",
  productLine: "Monogram Canvas",
  model: "Speedy 30",
  styleCode: "SP3199",
  size: "30",
  color: "Brown",
  material: "Monogram canvas with leather trim",
  condition: "very_good",
  accessories: ["bag"],
  identificationConfidence: 0.9,
  conditionConfidence: 0.85,
  authenticityRisk: "medium",
};

function comp(
  id: string,
  price: number,
  overrides: Partial<NormalizedComparable> = {},
): NormalizedComparable {
  return {
    id,
    marketplace: "Demo",
    sourceType: "sold",
    title: "Louis Vuitton Speedy 30 Monogram Canvas SP3199",
    soldPrice: price,
    shippingCharged: 10,
    totalBuyerPrice: price + 10,
    saleDate: "2026-05-01",
    currency: "USD",
    condition: "very_good",
    size: "30",
    color: "Brown",
    model: "Speedy 30",
    styleCode: "SP3199",
    material: "Monogram canvas with leather trim",
    accessories: ["bag"],
    reliabilityScore: 90,
    matchScore: 0,
    matchExplanation: "",
    demo: true,
    verifiedSale: true,
    ...overrides,
  };
}

describe("valuation engine", () => {
  it("normalizes buyer cost from sold price and shipping", () => {
    expect(normalizeBuyerCost(comp("a", 100, { totalBuyerPrice: null }))).toBe(
      110,
    );
  });

  it("calculates weighted median", () => {
    expect(
      weightedMedian([
        { value: 100, weight: 1 },
        { value: 200, weight: 5 },
        { value: 300, weight: 1 },
      ]),
    ).toBe(200);
  });

  it("scores strong exact-identifier matches highly", () => {
    const score = scoreComparable(
      comp("a", 700),
      product,
      new Date("2026-07-22"),
    );
    expect(score.score).toBeGreaterThanOrEqual(80);
    expect(score.explanation).toContain("identifier");
  });

  it("applies hard exclusions before valuation", () => {
    expect(
      hardExclusionReason(
        comp("wrong", 1000, { model: "Neverfull MM" }),
        product,
      ),
    ).toBe("Different model.");
    expect(
      hardExclusionReason(
        comp("active", 990, {
          sourceType: "active_listing",
          verifiedSale: false,
        }),
        product,
      ),
    ).toBe("Not a completed sold comparable.");
  });

  it("detects weak abnormal outliers without deleting legitimate strong sales", () => {
    const result = calculateValuation({
      product,
      comparables: [
        comp("1", 650),
        comp("2", 670),
        comp("3", 690),
        comp("4", 710),
        comp("5", 730),
        comp("weak-outlier", 5000, {
          abnormalListing: true,
          model: undefined,
          matchScore: 20,
        }),
      ],
      feeRule: DEFAULT_FEE_RULE,
      now: new Date("2026-07-22"),
    });
    expect(
      result.excludedComparables.some((item) => item.id === "weak-outlier"),
    ).toBe(true);
    expect(result.comparableCount).toBe(5);
  });

  it("uses condition similarity and category recency decay", () => {
    expect(conditionSimilarity("very_good", "very_good")).toBe(1);
    expect(conditionSimilarity("very_good", "poor")).toBeLessThan(0.5);
    expect(
      recencyScore("electronics", "2026-07-01", new Date("2026-07-22")),
    ).toBeGreaterThan(
      recencyScore("electronics", "2025-07-01", new Date("2026-07-22")),
    );
  });

  it("calculates fees, currency conversion, confidence, and rounded ranges", () => {
    const fee = calculateFeeEstimate(DEFAULT_FEE_RULE, 800);
    expect(fee.estimatedNet).toBeLessThan(800);
    expect(
      convertCurrency(100, "EUR", "USD", {
        EUR: { rate: 1.1, date: "2026-07-22" },
      })?.value,
    ).toBeCloseTo(110);
    const result = calculateValuation({
      product,
      comparables: [
        comp("1", 650),
        comp("2", 700),
        comp("3", 720),
        comp("4", 760),
        comp("5", 800),
      ],
      feeRule: DEFAULT_FEE_RULE,
      now: new Date("2026-07-22"),
    });
    expect(result.fairMarket.low % 5).toBe(0);
    expect(result.recommendedListPrice % 10).toBe(0);
    expect(result.confidenceScore).toBeGreaterThanOrEqual(50);
  });

  it("applies condition assumptions when condition-matched data is limited", () => {
    const poorProduct = { ...product, condition: "poor" as const };
    const result = calculateValuation({
      product: poorProduct,
      comparables: [
        comp("1", 800, { condition: "excellent" }),
        comp("2", 760, { condition: "very_good" }),
      ],
      feeRule: DEFAULT_FEE_RULE,
      now: new Date("2026-07-22"),
    });
    expect(
      result.assumptions.some((item) => item.includes("Condition multiplier")),
    ).toBe(true);
    expect(result.fairMarket.high).toBeLessThan(800);
  });

  it("normalizes manual comparables and lowers reliability", () => {
    const manual = normalizeManualComparable(
      {
        marketplace: "Local",
        listingTitle: "Louis Vuitton Speedy 30 Monogram Canvas",
        soldPrice: 700,
        shipping: 0,
        saleDate: "2026-06-01",
        condition: "very_good",
        size: "30",
        model: "Speedy 30",
        styleCode: "SP3199",
      },
      product,
    );
    expect(manual.sourceType).toBe("user_supplied");
    expect(manual.reliabilityScore).toBeLessThan(60);
  });

  it("detects duplicate CSV rows and sanitizes formulas", () => {
    const csv = `marketplace,listingTitle,soldPrice,shipping,saleDate,condition,size,model,styleCode,notes
eBay,Louis Vuitton Speedy 30,700,10,2026-06-01,very_good,30,Speedy 30,SP3199,=IMPORTXML()
eBay,Louis Vuitton Speedy 30,700,10,2026-06-01,very_good,30,Speedy 30,SP3199,duplicate`;
    const report = parseComparableCsv(csv, product);
    expect(report.normalized).toHaveLength(1);
    expect(report.duplicates).toHaveLength(1);
    expect(report.preview[0].notes.startsWith("'=")).toBe(true);
  });
});

describe("unusable market evidence", () => {
  it.each([
    comp("foreign", 100, { currency: "EUR" }),
    comp("negative", -1),
    comp("bad-date", 100, { saleDate: "unknown" }),
    comp("bad-total", 100, { totalBuyerPrice: Number.NaN }),
  ])("explains exclusion of $id without inventing proceeds", (row) => {
    const result = calculateValuation({
      product,
      comparables: [row],
      feeRule: DEFAULT_FEE_RULE,
    });
    expect(result.comparableCount).toBe(0);
    expect(result.excludedComparables[0].hardExclusionReason).toBeTruthy();
    expect(result.expectedNet).toEqual({ low: 0, high: 0 });
  });
});
