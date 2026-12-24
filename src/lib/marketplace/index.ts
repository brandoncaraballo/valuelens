import { csvImportAdapter } from "./csv-adapter";
import { manualComparableAdapter } from "./manual-adapter";
import { mockMarketplaceAdapter } from "./mock-adapter";
import type { MarketplaceAdapter } from "./types";

class OfficialMarketplacePlaceholderAdapter implements MarketplaceAdapter {
  id = "official-placeholder";
  displayName = "Future official marketplace integration";
  supportsSoldData = false;

  async search() {
    return {
      source: this.id,
      displayName: this.displayName,
      records: [],
      warnings: [
        "No official marketplace credential is configured. Demo mode remains available without scraping prohibited sites.",
      ],
    };
  }

  async normalize(): Promise<never> {
    throw new Error("Official marketplace adapter is not configured.");
  }
}

export const marketplaceAdapters = [
  mockMarketplaceAdapter,
  manualComparableAdapter,
  csvImportAdapter,
  new OfficialMarketplacePlaceholderAdapter(),
];

export function getMarketplaceAdapter(
  id = process.env.MARKETPLACE_PROVIDER || "demo",
): MarketplaceAdapter {
  return (
    marketplaceAdapters.find((adapter) => adapter.id === id) ??
    mockMarketplaceAdapter
  );
}

export * from "./types";
export * from "./csv-adapter";
export * from "./manual-adapter";
