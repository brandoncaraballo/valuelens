export const CONDITION_GRADES = [
  "new_with_tags",
  "new_without_tags",
  "open_box",
  "excellent",
  "very_good",
  "good",
  "fair",
  "poor",
  "parts_or_repair",
] as const;

export type ConditionGrade = (typeof CONDITION_GRADES)[number];

export type ComparableSourceType =
  "sold" | "active_listing" | "retail_price" | "estimated" | "user_supplied";

export type ConfidenceLabel =
  "Very high" | "High" | "Moderate" | "Low" | "Very low";

export type ProductCategory =
  | "electronics"
  | "sneakers"
  | "fashion"
  | "apparel"
  | "furniture"
  | "collectibles"
  | "vintage"
  | "home"
  | "general";

export interface ProductContext {
  category: ProductCategory;
  subcategory?: string | null;
  brand?: string | null;
  productName?: string | null;
  productLine?: string | null;
  model?: string | null;
  styleCode?: string | null;
  sku?: string | null;
  upc?: string | null;
  size?: string | null;
  color?: string | null;
  material?: string | null;
  generation?: string | null;
  releaseYear?: string | null;
  condition: ConditionGrade;
  accessories?: string[];
  identificationConfidence: number;
  conditionConfidence: number;
  authenticityRisk?: "low" | "medium" | "high";
}

export interface NormalizedComparable {
  id: string;
  marketplace: string;
  sourceType: ComparableSourceType;
  sourceUrl?: string | null;
  externalId?: string | null;
  title: string;
  soldPrice: number | null;
  shippingCharged: number;
  totalBuyerPrice: number | null;
  saleDate?: string | null;
  currency: string;
  exchangeRate?: number;
  exchangeRateDate?: string;
  condition?: ConditionGrade | null;
  size?: string | null;
  color?: string | null;
  model?: string | null;
  styleCode?: string | null;
  sku?: string | null;
  upc?: string | null;
  generation?: string | null;
  releaseYear?: string | null;
  material?: string | null;
  accessories?: string[];
  sellerLocation?: string | null;
  listingType?: string | null;
  authenticityProgram?: string | null;
  reliabilityScore: number;
  matchScore: number;
  matchExplanation: string;
  demo: boolean;
  verifiedSale: boolean;
  canceled?: boolean;
  duplicateOf?: string | null;
  bundle?: boolean;
  partsOnly?: boolean;
  counterfeitConcern?: boolean;
  suspiciousPrice?: boolean;
  abnormalListing?: boolean;
  excluded?: boolean;
  exclusionReason?: string | null;
}

export interface ScoredComparable extends NormalizedComparable {
  normalizedBuyerCost: number;
  convertedPrice: number;
  hardExcluded: boolean;
  hardExclusionReason?: string;
  outlier: boolean;
  weight: number;
}

export interface FeeRule {
  marketplace: string;
  category: string;
  percentageFee: number;
  fixedFee: number;
  paymentProcessingPercentage: number;
  paymentProcessingFixed: number;
  promotedListingPercentage?: number;
  sellerPaidShipping?: number;
  authenticationFee?: number;
  effectiveDate: string;
  verifiedAt?: string;
  sourceUrl?: string;
}

export interface FeeEstimate {
  marketplace: string;
  salePrice: number;
  marketplaceFees: number;
  paymentFees: number;
  sellerPaidShipping: number;
  optionalPromotionCost: number;
  authenticationFee: number;
  estimatedNet: number;
  warning: string;
}

export interface ValuationRange {
  low: number;
  high: number;
}

export interface ValuationStats {
  weightedMedian: number;
  weightedMean: number;
  unweightedMedian: number;
  percentile25: number;
  percentile75: number;
  comparableCount: number;
  effectiveSampleSize: number;
  priceDispersion: number;
  dateRange: {
    oldest: string | null;
    newest: string | null;
  };
}

export interface ValuationResult {
  quickSale: ValuationRange;
  fairMarket: ValuationRange;
  recommendedListPrice: number;
  optimisticListPrice: number;
  expectedNet: ValuationRange;
  confidenceScore: number;
  confidenceLabel: ConfidenceLabel;
  comparableCount: number;
  dateRange: ValuationStats["dateRange"];
  recommendedMarketplaces: string[];
  valueDrivers: string[];
  loweringFactors: string[];
  informationNeeded: string[];
  suggestedListingTitle: string;
  suggestedListingDescription: string;
  suggestedPhotoChecklist: string[];
  includedComparables: ScoredComparable[];
  excludedComparables: ScoredComparable[];
  stats: ValuationStats | null;
  feeEstimate: FeeEstimate;
  assumptions: string[];
  warning?: string;
}

export interface ValuationInput {
  product: ProductContext;
  comparables: NormalizedComparable[];
  feeRule: FeeRule;
  targetCurrency?: string;
  exchangeRates?: Record<string, { rate: number; date: string }>;
  now?: Date;
}
