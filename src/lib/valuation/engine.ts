import {
  CONDITION_MULTIPLIERS,
  DEFAULT_FEE_RULE,
  HIGH_RISK_AUTH_CATEGORIES,
} from "./config";
import {
  clamp,
  effectiveSampleSize,
  iqrBounds,
  median,
  medianAbsoluteDeviation,
  percentile,
  roundToNearest,
  weightedMean,
  weightedMedian,
} from "./math";
import {
  conditionSimilarity,
  recencyScore,
  scoreComparable,
} from "./match-score";
import type {
  ConfidenceLabel,
  FeeEstimate,
  FeeRule,
  NormalizedComparable,
  ScoredComparable,
  ValuationInput,
  ValuationResult,
} from "./types";

export const VALUATION_ALGORITHM_VERSION = "valuelens-2026.07.22";

export function normalizeBuyerCost(
  comparable: NormalizedComparable,
): number | null {
  if (comparable.totalBuyerPrice != null) return comparable.totalBuyerPrice;
  if (comparable.soldPrice == null) return null;
  return comparable.soldPrice + comparable.shippingCharged;
}

export function convertCurrency(
  amount: number,
  sourceCurrency: string,
  targetCurrency: string,
  exchangeRates: ValuationInput["exchangeRates"] = {},
): { value: number; rate: number; date?: string } | null {
  if (sourceCurrency === targetCurrency) return { value: amount, rate: 1 };
  const entry = exchangeRates[sourceCurrency];
  if (!entry || !Number.isFinite(entry.rate) || entry.rate <= 0) return null;
  return { value: amount * entry.rate, rate: entry.rate, date: entry.date };
}

export function hardExclusionReason(
  comparable: NormalizedComparable,
  product: ValuationInput["product"],
): string | null {
  if (comparable.excluded)
    return comparable.exclusionReason ?? "User excluded this comparable.";
  if (
    comparable.sourceType !== "sold" &&
    comparable.sourceType !== "user_supplied"
  ) {
    return "Not a completed sold comparable.";
  }
  if (comparable.sourceType === "user_supplied" && !comparable.verifiedSale) {
    return "User supplied sale is not verified.";
  }
  if (comparable.canceled) return "Canceled transaction.";
  if (comparable.duplicateOf) return "Duplicate sale record.";
  if (comparable.bundle) return "Bundle containing multiple products.";
  if (comparable.partsOnly && product.condition !== "parts_or_repair")
    return "Parts-only listing for a functional item.";
  if (comparable.counterfeitConcern) return "Counterfeit or replica concern.";
  if (comparable.soldPrice == null) return "Missing sold price.";
  if (
    product.model &&
    comparable.model &&
    product.model.toLowerCase() !== comparable.model.toLowerCase()
  ) {
    return "Different model.";
  }
  if (
    product.generation &&
    comparable.generation &&
    product.generation !== comparable.generation
  ) {
    return "Different generation.";
  }
  if (
    product.size &&
    comparable.size &&
    product.size.toLowerCase() !== comparable.size.toLowerCase()
  ) {
    return "Different size.";
  }
  if (
    product.material &&
    comparable.material &&
    product.material.toLowerCase() !== comparable.material.toLowerCase()
  ) {
    return "Different material.";
  }
  return null;
}

export function recencyWeight(
  category: ValuationInput["product"]["category"],
  saleDate?: string | null,
  now = new Date(),
): number {
  return clamp(recencyScore(category, saleDate, now), 0.08, 1);
}

export function calculateFeeEstimate(
  rule: FeeRule = DEFAULT_FEE_RULE,
  salePrice: number,
): FeeEstimate {
  const marketplaceFees = salePrice * rule.percentageFee + rule.fixedFee;
  const paymentFees =
    salePrice * rule.paymentProcessingPercentage + rule.paymentProcessingFixed;
  const sellerPaidShipping = rule.sellerPaidShipping ?? 0;
  const optionalPromotionCost =
    salePrice * (rule.promotedListingPercentage ?? 0);
  const authenticationFee = rule.authenticationFee ?? 0;
  return {
    marketplace: rule.marketplace,
    salePrice,
    marketplaceFees,
    paymentFees,
    sellerPaidShipping,
    optionalPromotionCost,
    authenticationFee,
    estimatedNet:
      salePrice -
      marketplaceFees -
      paymentFees -
      sellerPaidShipping -
      optionalPromotionCost -
      authenticationFee,
    warning:
      "Actual marketplace fees, shipping, promotions, and taxes may differ.",
  };
}

function labelConfidence(score: number): ConfidenceLabel {
  if (score >= 85) return "Very high";
  if (score >= 70) return "High";
  if (score >= 50) return "Moderate";
  if (score >= 30) return "Low";
  return "Very low";
}

function scoreConfidence(input: {
  product: ValuationInput["product"];
  included: ScoredComparable[];
  now: Date;
  stats: NonNullable<ValuationResult["stats"]> | null;
}): number {
  const { product, included, stats } = input;
  const exactIdentifier =
    product.styleCode || product.sku || product.upc || product.model;
  const averageMatch =
    included.length === 0
      ? 0
      : included.reduce((sum, comparable) => sum + comparable.matchScore, 0) /
        included.length;
  const averageRecency =
    included.length === 0
      ? 0
      : included.reduce(
          (sum, comparable) =>
            sum +
            recencyWeight(product.category, comparable.saleDate, input.now),
          0,
        ) / included.length;
  const averageReliability =
    included.length === 0
      ? 0
      : included.reduce(
          (sum, comparable) => sum + comparable.reliabilityScore,
          0,
        ) / included.length;
  const countScore = clamp(included.length / 8, 0, 1);
  const dispersionScore = stats ? clamp(1 - stats.priceDispersion, 0, 1) : 0;
  let score =
    product.identificationConfidence * 20 +
    (exactIdentifier ? 15 : 0) +
    countScore * 20 +
    (averageMatch / 100) * 20 +
    dispersionScore * 10 +
    averageRecency * 5 +
    product.conditionConfidence * 5 +
    (averageReliability / 100) * 5;

  if (included.length === 0) score = Math.min(score, 29);
  if (!exactIdentifier) score = Math.min(score, 74);
  if (product.identificationConfidence < 0.65) score = Math.min(score, 55);
  if (product.conditionConfidence < 0.5) score = Math.min(score, 60);
  if (
    product.authenticityRisk === "high" ||
    HIGH_RISK_AUTH_CATEGORIES.has(product.category)
  ) {
    score = Math.min(score, product.authenticityRisk === "high" ? 58 : 84);
  }
  return Math.round(clamp(score, 0, 100));
}

function dateRange(
  comparables: ScoredComparable[],
): ValuationResult["dateRange"] {
  const dates = comparables
    .map((comparable) => comparable.saleDate)
    .filter((date): date is string => Boolean(date))
    .sort();
  return {
    oldest: dates[0] ?? null,
    newest: dates[dates.length - 1] ?? null,
  };
}

function defaultListingTitle(product: ValuationInput["product"]): string {
  return [
    product.brand,
    product.productLine,
    product.model,
    product.styleCode,
    product.size,
    product.color,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

function defaultListingDescription(
  product: ValuationInput["product"],
  resultWarning?: string,
): string {
  const details = [
    product.brand ? `Brand: ${product.brand}` : null,
    product.model ? `Model: ${product.model}` : null,
    product.size ? `Size/spec: ${product.size}` : null,
    product.color ? `Color: ${product.color}` : null,
    product.material ? `Material: ${product.material}` : null,
    `Condition: ${product.condition.replaceAll("_", " ")}`,
  ]
    .filter(Boolean)
    .join("\n");

  return `${details}\n\nDisclose all visible wear and include photos of labels, codes, accessories, packaging, and defects. ${resultWarning ?? "No authenticity claim is made from photos alone."}`;
}

function buildStats(
  included: ScoredComparable[],
): NonNullable<ValuationResult["stats"]> | null {
  if (included.length === 0) return null;
  const values = included
    .map((comparable) => comparable.convertedPrice)
    .sort((a, b) => a - b);
  const weightedItems = included.map((comparable) => ({
    value: comparable.convertedPrice,
    weight: comparable.weight,
  }));
  const p25 = percentile(values, 0.25);
  const p75 = percentile(values, 0.75);
  const center = weightedMedian(weightedItems);
  const dispersion = center === 0 ? 1 : (p75 - p25) / center;
  return {
    weightedMedian: center,
    weightedMean: weightedMean(weightedItems),
    unweightedMedian: median(values),
    percentile25: p25,
    percentile75: p75,
    comparableCount: included.length,
    effectiveSampleSize: effectiveSampleSize(
      included.map((comparable) => comparable.weight),
    ),
    priceDispersion: clamp(dispersion, 0, 1),
    dateRange: dateRange(included),
  };
}

export function calculateValuation(input: ValuationInput): ValuationResult {
  const now = input.now ?? new Date();
  const targetCurrency = input.targetCurrency ?? "USD";
  const scored = input.comparables.map<ScoredComparable>((comparable) => {
    const normalizedBuyerCost = normalizeBuyerCost(comparable);

    const converted =
      normalizedBuyerCost == null
        ? { value: 0, rate: 1 }
        : convertCurrency(
            normalizedBuyerCost,
            comparable.currency,
            targetCurrency,
            input.exchangeRates,
          );
    const hardReason =
      hardExclusionReason(comparable, input.product) ??
      (!converted
        ? "Missing or invalid exchange rate."
        : !Number.isFinite(converted.value) ||
            converted.value <= 0 ||
            !Number.isFinite(comparable.soldPrice) ||
            (comparable.soldPrice ?? 0) <= 0
          ? "Invalid sale price."
          : comparable.saleDate &&
              !Number.isFinite(Date.parse(comparable.saleDate))
            ? "Invalid sale date."
            : null);
    const score = scoreComparable(comparable, input.product, now);
    const conditionWeight = conditionSimilarity(
      input.product.condition,
      comparable.condition,
    );
    const sourceReliabilityWeight = clamp(
      comparable.reliabilityScore / 100,
      0.1,
      1,
    );
    const saleVerificationWeight = comparable.verifiedSale ? 1 : 0.45;
    return {
      ...comparable,
      matchScore: score.score,
      matchExplanation: score.explanation,
      normalizedBuyerCost: normalizedBuyerCost ?? 0,
      convertedPrice: converted?.value ?? 0,
      hardExcluded: hardReason != null,
      hardExclusionReason: hardReason ?? undefined,
      outlier: false,
      weight:
        clamp(score.score / 100, 0.1, 1) *
        conditionWeight *
        recencyWeight(input.product.category, comparable.saleDate, now) *
        sourceReliabilityWeight *
        saleVerificationWeight,
    };
  });

  const prelimIncluded = scored.filter(
    (comparable) => !comparable.hardExcluded && comparable.convertedPrice > 0,
  );
  const values = prelimIncluded.map((comparable) => comparable.convertedPrice);
  const bounds = values.length >= 5 ? iqrBounds(values) : null;
  const mad = values.length > 0 ? medianAbsoluteDeviation(values) : 0;
  const centerForMad = median(values);

  const withOutliers = scored.map((comparable) => {
    if (comparable.hardExcluded || comparable.convertedPrice <= 0)
      return comparable;
    const iqrOutlier = bounds
      ? comparable.convertedPrice < bounds.low ||
        comparable.convertedPrice > bounds.high
      : false;
    const madOutlier =
      !bounds && mad > 0
        ? Math.abs(comparable.convertedPrice - centerForMad) / mad > 3.5
        : false;
    const outlier =
      iqrOutlier || madOutlier || Boolean(comparable.suspiciousPrice);
    if (outlier && (comparable.matchScore < 65 || comparable.abnormalListing)) {
      return {
        ...comparable,
        outlier: true,
        hardExcluded: true,
        hardExclusionReason:
          "Outlier with weak match or abnormal listing evidence.",
      };
    }
    return { ...comparable, outlier };
  });

  const included = withOutliers.filter(
    (comparable) => !comparable.hardExcluded && comparable.matchScore >= 50,
  );
  const accepted = new Set(included);
  const excluded = withOutliers.filter(
    (comparable) => !accepted.has(comparable),
  );
  const stats = buildStats(included);
  const noSoldEvidence = included.length === 0;
  const conditionMatchedCount = included.filter(
    (comparable) => comparable.condition === input.product.condition,
  ).length;
  const conditionAssumptionUsed =
    conditionMatchedCount < Math.min(3, included.length);
  const conditionMultiplier = CONDITION_MULTIPLIERS[input.product.condition];
  const baseValue = stats?.weightedMedian ?? 0;
  const adjustedValue = conditionAssumptionUsed
    ? baseValue * conditionMultiplier
    : baseValue;
  const uncertainty = stats
    ? clamp(
        0.1 +
          stats.priceDispersion * 0.5 +
          (stats.effectiveSampleSize < 3 ? 0.15 : 0),
        0.12,
        0.42,
      )
    : 0.45;

  const fairLow = roundToNearest(adjustedValue * (1 - uncertainty));
  const fairHigh = roundToNearest(adjustedValue * (1 + uncertainty));
  const quickLow = roundToNearest(
    (stats?.percentile25 ?? adjustedValue * 0.78) * 0.9,
  );
  const quickHigh = roundToNearest(adjustedValue * 0.94);
  const recommendedListPrice = roundToNearest(
    Math.max(fairHigh * 1.06, adjustedValue * 1.12),
    10,
  );
  const optimisticListPrice = roundToNearest(
    Math.max(stats?.percentile75 ?? adjustedValue * 1.18, fairHigh * 1.15),
    10,
  );
  const feeLow = calculateFeeEstimate(
    input.feeRule,
    noSoldEvidence ? 0 : Math.min(quickLow, quickHigh),
  );
  const feeHigh = calculateFeeEstimate(
    input.feeRule,
    noSoldEvidence ? 0 : fairHigh,
  );
  const confidenceScore = scoreConfidence({
    product: input.product,
    included,
    now,
    stats,
  });
  const warning = noSoldEvidence
    ? "Insufficient market evidence for a dependable valuation."
    : undefined;

  return {
    quickSale: {
      low: noSoldEvidence ? 0 : Math.min(quickLow, quickHigh),
      high: noSoldEvidence ? 0 : quickHigh,
    },
    fairMarket: {
      low: noSoldEvidence ? 0 : fairLow,
      high: noSoldEvidence ? 0 : fairHigh,
    },
    recommendedListPrice: noSoldEvidence ? 0 : recommendedListPrice,
    optimisticListPrice: noSoldEvidence ? 0 : optimisticListPrice,
    expectedNet: {
      low: noSoldEvidence ? 0 : roundToNearest(feeLow.estimatedNet),
      high: noSoldEvidence ? 0 : roundToNearest(feeHigh.estimatedNet),
    },
    confidenceScore,
    confidenceLabel: labelConfidence(confidenceScore),
    comparableCount: included.length,
    dateRange: stats?.dateRange ?? { oldest: null, newest: null },
    recommendedMarketplaces: ["eBay", "Poshmark", "Mercari"].slice(
      0,
      input.product.category === "electronics" ? 1 : 3,
    ),
    valueDrivers: [
      input.product.styleCode || input.product.model
        ? "Exact identifier improves comparable quality."
        : "More exact identifiers would improve matching.",
      included.length >= 5
        ? "Multiple completed sold comparables support the range."
        : "Limited comparable count widens the range.",
      conditionMatchedCount > 0
        ? "Condition-matched sales are present."
        : "Condition adjustment uses category assumptions.",
    ],
    loweringFactors: [
      input.product.authenticityRisk === "high"
        ? "Authentication uncertainty limits confidence."
        : null,
      stats && stats.priceDispersion > 0.25
        ? "Comparable prices vary meaningfully."
        : null,
      conditionAssumptionUsed
        ? "Condition multiplier may not capture every defect."
        : null,
    ].filter((item): item is string => Boolean(item)),
    informationNeeded: [
      input.product.styleCode ? null : "Style code, SKU, UPC, or model number.",
      input.product.conditionConfidence >= 0.75
        ? null
        : "Clear photos of wear, labels, damage, and accessories.",
      input.product.authenticityRisk === "high"
        ? "Professional authentication outcome."
        : null,
    ].filter((item): item is string => Boolean(item)),
    suggestedListingTitle: defaultListingTitle(input.product),
    suggestedListingDescription: defaultListingDescription(
      input.product,
      warning,
    ),
    suggestedPhotoChecklist: [
      "Front and back",
      "Brand label",
      "Size or specification label",
      "Serial number or product code, with private digits masked",
      "Any damage or wear",
      "Accessories and packaging",
    ],
    includedComparables: included,
    excludedComparables: excluded,
    stats,
    feeEstimate: calculateFeeEstimate(
      input.feeRule,
      noSoldEvidence ? 0 : recommendedListPrice,
    ),
    assumptions: [
      `${input.feeRule.marketplace} fee rule is configurable and should be reverified.`,
      conditionAssumptionUsed
        ? `Condition multiplier ${conditionMultiplier.toFixed(2)} applied because condition-matched data is limited.`
        : "Condition-matched sales preferred over generic adjustment.",
      "Only verified sold comparables receive full valuation weight.",
      "No authenticity claim is made from photographs.",
    ],
    warning,
  };
}

export { DEFAULT_FEE_RULE };
