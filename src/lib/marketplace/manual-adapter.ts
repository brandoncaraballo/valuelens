import { scoreComparable } from "@/lib/valuation/match-score";
import type {
  NormalizedComparable,
  ProductContext,
} from "@/lib/valuation/types";
import type {
  ManualComparableInput,
  MarketplaceAdapter,
  MarketplaceSearchResult,
} from "./types";

export function normalizeManualComparable(
  input: ManualComparableInput,
  context: ProductContext,
): NormalizedComparable {
  const base: NormalizedComparable = {
    id: `manual-${crypto.randomUUID()}`,
    marketplace: input.marketplace || "manual",
    sourceType: "user_supplied",
    sourceUrl: input.url || null,
    title: input.listingTitle,
    soldPrice: input.soldPrice,
    shippingCharged: input.shipping,
    totalBuyerPrice: input.soldPrice + input.shipping,
    saleDate: input.saleDate,
    currency: "USD",
    condition: input.condition ?? null,
    size: input.size,
    model: input.model,
    styleCode: input.styleCode,
    accessories: [],
    reliabilityScore: 48,
    matchScore: 0,
    matchExplanation: "Manual record pending scoring.",
    demo: false,
    verifiedSale: false,
    raw: { notes: input.notes },
  } as NormalizedComparable & { raw?: unknown };
  const scored = scoreComparable(base, context);
  return {
    ...base,
    matchScore: scored.score,
    matchExplanation: `${scored.explanation} Manual entries are reduced reliability until verified.`,
  };
}

export class ManualComparableAdapter implements MarketplaceAdapter {
  id = "manual";
  displayName = "Manual comparable entry";
  supportsSoldData = true;

  async search(): Promise<MarketplaceSearchResult> {
    return {
      source: this.id,
      displayName: this.displayName,
      records: [],
      warnings: [
        "Manual comparables are user supplied and receive reduced reliability until verified.",
      ],
    };
  }

  async normalize(
    record: unknown,
    context: ProductContext,
  ): Promise<NormalizedComparable> {
    return normalizeManualComparable(record as ManualComparableInput, context);
  }
}

export const manualComparableAdapter = new ManualComparableAdapter();
