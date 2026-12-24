import type { ProductContext, ValuationResult } from "@/lib/valuation/types";

export interface ListingDraft {
  title: string;
  description: string;
  keywords: string[];
  category: string;
  price: number;
  negotiationFloor: number;
  shippingNotes: string;
  warnings: string[];
}

export function generateListingDraft(
  product: ProductContext,
  valuation: ValuationResult,
): ListingDraft {
  const title =
    valuation.suggestedListingTitle ||
    [product.brand, product.model, product.color].filter(Boolean).join(" ");
  const condition = product.condition.replaceAll("_", " ");
  const accessories = product.accessories?.length
    ? product.accessories.join(", ")
    : "Only accessories shown or confirmed are included.";
  return {
    title,
    description: [
      title,
      "",
      `Condition: ${condition}.`,
      product.material ? `Material: ${product.material}.` : null,
      product.size ? `Size/specification: ${product.size}.` : null,
      `Included accessories: ${accessories}.`,
      "Please review photos for visible wear and ask questions before purchase.",
      "No authenticity claim is made from photographs alone.",
    ]
      .filter(Boolean)
      .join("\n"),
    keywords: [
      product.brand,
      product.productLine,
      product.model,
      product.styleCode,
      product.color,
      product.material,
    ]
      .filter((item): item is string => Boolean(item))
      .slice(0, 10),
    category: product.subcategory ?? product.category,
    price: valuation.recommendedListPrice,
    negotiationFloor: Math.max(0, valuation.quickSale.low),
    shippingNotes:
      "Pack securely, photograph packaging, and verify marketplace authentication/shipping rules before listing.",
    warnings: [
      "Review before copying.",
      "Do not include private serial numbers.",
      "Do not hide defects or unsupported authenticity claims.",
    ],
  };
}
