import type { ConditionGrade, ProductCategory } from "./types";

export interface MatchWeights {
  identifier: number;
  brand: number;
  productLine: number;
  variant: number;
  size: number;
  colorMaterial: number;
  condition: number;
  accessories: number;
  recency: number;
  reliability: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  identifier: 30,
  brand: 10,
  productLine: 10,
  variant: 10,
  size: 8,
  colorMaterial: 5,
  condition: 12,
  accessories: 5,
  recency: 5,
  reliability: 5,
};

export const CATEGORY_HALF_LIFE_DAYS: Record<ProductCategory, number> = {
  electronics: 90,
  sneakers: 180,
  fashion: 180,
  apparel: 270,
  furniture: 365,
  home: 365,
  collectibles: 540,
  vintage: 730,
  general: 270,
};

export const CONDITION_MULTIPLIERS: Record<ConditionGrade, number> = {
  new_with_tags: 1.2,
  new_without_tags: 1.12,
  open_box: 1.1,
  excellent: 1.07,
  very_good: 1,
  good: 0.86,
  fair: 0.67,
  poor: 0.42,
  parts_or_repair: 0.25,
};

export const CONDITION_ORDER: Record<ConditionGrade, number> = {
  new_with_tags: 8,
  new_without_tags: 7,
  open_box: 6,
  excellent: 5,
  very_good: 4,
  good: 3,
  fair: 2,
  poor: 1,
  parts_or_repair: 0,
};

export const DEFAULT_FEE_RULE = {
  marketplace: "eBay",
  category: "default",
  percentageFee: 0.1325,
  fixedFee: 0.3,
  paymentProcessingPercentage: 0,
  paymentProcessingFixed: 0,
  promotedListingPercentage: 0.02,
  sellerPaidShipping: 14,
  authenticationFee: 0,
  effectiveDate: "2026-07-22",
  verifiedAt: "2026-07-22",
  sourceUrl: "Configurable demo rule. Verify fees before production use.",
};

export const HIGH_RISK_AUTH_CATEGORIES = new Set<ProductCategory>([
  "sneakers",
  "fashion",
  "collectibles",
  "vintage",
]);
