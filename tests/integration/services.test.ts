import { describe, expect, it } from "vitest";
import { buildDemoAnalysis } from "@/lib/analysis/mock";
import { parseModelText, analyzeProductImages } from "@/lib/analysis/service";
import { getMarketplaceAdapter } from "@/lib/marketplace";
import { primaryDemoProduct } from "@/lib/demo/data";
import { DEFAULT_FEE_RULE, calculateValuation } from "@/lib/valuation/engine";

describe("service integration behavior", () => {
  it("validates image-analysis output and masks serial-like fields", () => {
    const analysis = buildDemoAnalysis(["img-1"]);
    const parsed = parseModelText(JSON.stringify(analysis));
    expect(parsed.identification.serialNumber?.value).not.toBe("SP3199");
  });

  it("throws on invalid model output", () => {
    expect(() => parseModelText(JSON.stringify({ category: "bad" }))).toThrow(
      /schema/i,
    );
  });

  it("falls back to mock product analysis when requested", async () => {
    const analysis = await analyzeProductImages({
      images: [{ id: "img-1" }],
      useMock: true,
    });
    expect(analysis.identification.brand.value).toBe("Louis Vuitton");
  });

  it("returns provider warnings when official marketplace credentials are missing", async () => {
    const adapter = getMarketplaceAdapter("official-placeholder");
    const result = await adapter.search({
      query: "test",
      product: primaryDemoProduct.product,
    });
    expect(result.records).toHaveLength(0);
    expect(result.warnings[0]).toMatch(/credential/i);
  });

  it("reports insufficient evidence when sold comparables are missing", () => {
    const result = calculateValuation({
      product: primaryDemoProduct.product,
      comparables: [],
      feeRule: DEFAULT_FEE_RULE,
    });
    expect(result.warning).toMatch(/Insufficient market evidence/);
    expect(result.confidenceScore).toBeLessThan(30);
  });

  it("recalculates valuation when a comparable is excluded", () => {
    const baseline = calculateValuation({
      product: primaryDemoProduct.product,
      comparables: primaryDemoProduct.comparables,
      feeRule: DEFAULT_FEE_RULE,
      now: new Date("2026-07-22"),
    });
    const recalculated = calculateValuation({
      product: primaryDemoProduct.product,
      comparables: primaryDemoProduct.comparables.map((item) =>
        item.id === "speedy-4"
          ? { ...item, excluded: true, exclusionReason: "User excluded." }
          : item,
      ),
      feeRule: DEFAULT_FEE_RULE,
      now: new Date("2026-07-22"),
    });
    expect(recalculated.comparableCount).toBe(baseline.comparableCount - 1);
    expect(recalculated.fairMarket.high).toBeLessThanOrEqual(
      baseline.fairMarket.high,
    );
  });

  it("keeps demo request ownership scoped to a non-secret demo user", async () => {
    const { getRequestUserId } = await import("@/lib/supabase/server");
    await expect(getRequestUserId()).resolves.toBe("demo-user");
  });
});
