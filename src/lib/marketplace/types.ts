import type {
  NormalizedComparable,
  ProductContext,
} from "@/lib/valuation/types";

export interface MarketplaceSearchInput {
  query: string;
  product: ProductContext;
  limit?: number;
  includeActiveListings?: boolean;
}

export interface MarketplaceSearchResult {
  source: string;
  displayName: string;
  records: NormalizedComparable[];
  warnings: string[];
}

export interface MarketplaceAdapter {
  id: string;
  displayName: string;
  supportsSoldData: boolean;
  search(input: MarketplaceSearchInput): Promise<MarketplaceSearchResult>;
  normalize(
    record: unknown,
    context: ProductContext,
  ): Promise<NormalizedComparable>;
}

export interface ManualComparableInput {
  marketplace: string;
  listingTitle: string;
  soldPrice: number;
  shipping: number;
  saleDate: string;
  condition?: NormalizedComparable["condition"];
  size?: string;
  model?: string;
  styleCode?: string;
  url?: string;
  notes?: string;
}
