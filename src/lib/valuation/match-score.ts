import {
  CATEGORY_HALF_LIFE_DAYS,
  CONDITION_ORDER,
  DEFAULT_MATCH_WEIGHTS,
  type MatchWeights,
} from "./config";
import { clamp } from "./math";
import type { NormalizedComparable, ProductContext } from "./types";

function sameText(left?: string | null, right?: string | null): boolean {
  if (!left || !right) return false;
  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function includesToken(haystack: string, needle?: string | null): boolean {
  if (!needle) return false;
  return haystack.toLowerCase().includes(needle.trim().toLowerCase());
}

export function daysBetween(left: Date, right: Date): number {
  return Math.abs(left.getTime() - right.getTime()) / 86_400_000;
}

export function recencyScore(
  category: ProductContext["category"],
  saleDate?: string | null,
  now = new Date(),
): number {
  if (!saleDate || !Number.isFinite(Date.parse(saleDate))) return 0.35;
  const days = daysBetween(new Date(saleDate), now);
  const halfLife = CATEGORY_HALF_LIFE_DAYS[category];
  return Math.pow(0.5, days / halfLife);
}

export function conditionSimilarity(
  productCondition: ProductContext["condition"],
  comparableCondition?: ProductContext["condition"] | null,
): number {
  if (!comparableCondition) return 0.65;
  const distance = Math.abs(
    CONDITION_ORDER[productCondition] - CONDITION_ORDER[comparableCondition],
  );
  if (distance === 0) return 1;
  if (distance === 1) return 0.82;
  if (distance === 2) return 0.55;
  return 0.28;
}

export function scoreComparable(
  comparable: NormalizedComparable,
  product: ProductContext,
  now = new Date(),
  weights: MatchWeights = DEFAULT_MATCH_WEIGHTS,
): { score: number; explanation: string; reasons: string[] } {
  const title = comparable.title.toLowerCase();
  const reasons: string[] = [];
  let score = 0;

  const identifierMatched =
    sameText(product.styleCode, comparable.styleCode) ||
    sameText(product.sku, comparable.sku) ||
    sameText(product.upc, comparable.upc) ||
    sameText(product.model, comparable.model);
  if (identifierMatched) {
    score += weights.identifier;
    reasons.push("exact identifier or model matched");
  } else if (
    includesToken(title, product.styleCode) ||
    includesToken(title, product.model)
  ) {
    score += weights.identifier * 0.65;
    reasons.push("identifier appears in the listing title");
  }

  if (
    includesToken(title, product.brand) ||
    sameText(
      product.brand,
      comparable.marketplace === "manual" ? product.brand : null,
    )
  ) {
    score += weights.brand;
    reasons.push("brand matches");
  }

  if (
    includesToken(title, product.productLine) ||
    sameText(product.productLine, comparable.model)
  ) {
    score += weights.productLine;
    reasons.push("product line matches");
  }

  if (
    sameText(product.generation, comparable.generation) ||
    sameText(product.releaseYear, comparable.releaseYear) ||
    includesToken(title, product.model)
  ) {
    score += weights.variant;
    reasons.push("variant or generation is aligned");
  }

  if (sameText(product.size, comparable.size) || !product.size) {
    score += weights.size;
    if (product.size) reasons.push("size matches");
  }

  const colorMaterial =
    sameText(product.color, comparable.color) ||
    sameText(product.material, comparable.material) ||
    includesToken(title, product.color) ||
    includesToken(title, product.material);
  if (colorMaterial) {
    score += weights.colorMaterial;
    reasons.push("color or material matches");
  }

  const condition = conditionSimilarity(
    product.condition,
    comparable.condition,
  );
  score += weights.condition * condition;
  if (condition >= 0.8) reasons.push("condition is similar");

  const productAccessories = product.accessories ?? [];
  if (productAccessories.length === 0) {
    score += weights.accessories * 0.7;
  } else {
    const compAccessories = new Set(
      (comparable.accessories ?? []).map((item) => item.toLowerCase()),
    );
    const matched = productAccessories.filter((item) =>
      compAccessories.has(item.toLowerCase()),
    ).length;
    const accessoryScore = matched / productAccessories.length;
    score += weights.accessories * accessoryScore;
    if (accessoryScore >= 0.75)
      reasons.push("included accessories are comparable");
  }

  const recency = recencyScore(product.category, comparable.saleDate, now);
  score += weights.recency * recency;
  if (recency >= 0.72) reasons.push("sale is recent for this category");

  score += weights.reliability * clamp(comparable.reliabilityScore / 100, 0, 1);
  if (comparable.reliabilityScore >= 80)
    reasons.push("source reliability is high");

  const rounded = Math.round(clamp(score, 0, 100));
  return {
    score: rounded,
    reasons,
    explanation:
      reasons.length > 0
        ? `Included because ${reasons.join(", ")}.`
        : "Weak comparable with limited matching evidence.",
  };
}
