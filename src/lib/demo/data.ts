import { DEFAULT_FEE_RULE } from "@/lib/valuation/engine";
import { calculateValuation } from "@/lib/valuation/engine";
import type {
  NormalizedComparable,
  ProductContext,
} from "@/lib/valuation/types";

export interface DemoProduct {
  id: string;
  label: string;
  thumbnail: string;
  product: ProductContext;
  comparables: NormalizedComparable[];
}

const baseComps: Omit<
  NormalizedComparable,
  "id" | "title" | "soldPrice" | "totalBuyerPrice" | "saleDate" | "condition"
> = {
  marketplace: "Demo market",
  sourceType: "sold",
  sourceUrl: "https://example.com/demo",
  shippingCharged: 10,
  currency: "USD",
  color: "Brown",
  model: "Speedy 30",
  styleCode: "SP3199",
  material: "Monogram canvas with leather trim",
  accessories: ["bag"],
  sellerLocation: "USA",
  listingType: "fixed_price",
  authenticityProgram: "not provided",
  reliabilityScore: 84,
  matchScore: 80,
  matchExplanation: "Demo sold comparable.",
  demo: true,
  verifiedSale: true,
};

function comp(
  id: string,
  title: string,
  soldPrice: number,
  saleDate: string,
  condition: NormalizedComparable["condition"] = "very_good",
): NormalizedComparable {
  return {
    ...baseComps,
    id,
    title,
    soldPrice,
    totalBuyerPrice: soldPrice + 10,
    saleDate,
    condition,
  };
}

export const demoProducts: DemoProduct[] = [
  {
    id: "sneakers",
    label: "Used sneakers",
    thumbnail: "linear-gradient(135deg, #f8fafc, #dbeafe)",
    product: {
      category: "sneakers",
      subcategory: "basketball shoes",
      brand: "Nike",
      productLine: "Air Jordan",
      model: "Jordan 1 Retro High",
      styleCode: "555088-105",
      size: "10.5",
      color: "White/Black",
      material: "Leather",
      condition: "good",
      accessories: ["box"],
      identificationConfidence: 0.89,
      conditionConfidence: 0.72,
      authenticityRisk: "medium",
    },
    comparables: [
      comp(
        "sneaker-1",
        "Nike Air Jordan 1 Retro High 555088-105 Size 10.5",
        212,
        "2026-06-08",
        "good",
      ),
      comp(
        "sneaker-2",
        "Jordan 1 High 555088-105 Used With Box",
        230,
        "2026-05-20",
        "very_good",
      ),
      comp(
        "sneaker-3",
        "Nike Jordan 1 Retro High Size 10.5 Good",
        188,
        "2026-04-12",
        "good",
      ),
    ],
  },
  {
    id: "hoodie",
    label: "Designer hoodie",
    thumbnail: "linear-gradient(135deg, #f8fafc, #ccfbf1)",
    product: {
      category: "fashion",
      subcategory: "hoodies",
      brand: "Fear of God",
      productLine: "Essentials",
      model: "Pullover Hoodie",
      styleCode: "FW23",
      size: "M",
      color: "Heather Oatmeal",
      material: "Cotton blend",
      condition: "very_good",
      accessories: [],
      identificationConfidence: 0.76,
      conditionConfidence: 0.8,
      authenticityRisk: "medium",
    },
    comparables: [
      comp(
        "hoodie-1",
        "Fear of God Essentials Hoodie Medium Oatmeal",
        86,
        "2026-06-02",
        "very_good",
      ),
      comp(
        "hoodie-2",
        "Essentials Pullover Hoodie M Heather",
        72,
        "2026-05-10",
        "good",
      ),
      comp(
        "hoodie-3",
        "FOG Essentials Hoodie Oatmeal Medium",
        98,
        "2026-04-03",
        "excellent",
      ),
    ],
  },
  {
    id: "phone",
    label: "Smartphone",
    thumbnail: "linear-gradient(135deg, #f8fafc, #e0f2fe)",
    product: {
      category: "electronics",
      subcategory: "phones",
      brand: "Apple",
      productLine: "iPhone",
      model: "iPhone 14 Pro",
      size: "256GB",
      color: "Space Black",
      material: "Glass and stainless steel",
      condition: "very_good",
      accessories: ["charging cable"],
      identificationConfidence: 0.94,
      conditionConfidence: 0.66,
      authenticityRisk: "low",
    },
    comparables: [
      comp(
        "phone-1",
        "Apple iPhone 14 Pro 256GB Space Black Unlocked",
        548,
        "2026-07-02",
        "very_good",
      ),
      comp(
        "phone-2",
        "iPhone 14 Pro 256GB Space Black Very Good",
        525,
        "2026-06-22",
        "very_good",
      ),
      comp(
        "phone-3",
        "Apple iPhone 14 Pro 256GB Good Condition",
        490,
        "2026-06-08",
        "good",
      ),
    ],
  },
  {
    id: "collectible",
    label: "Vintage collectible",
    thumbnail: "linear-gradient(135deg, #f8fafc, #fde68a)",
    product: {
      category: "collectibles",
      subcategory: "sealed toys",
      brand: "Kenner",
      productLine: "Star Wars",
      model: "Action figure",
      releaseYear: "1983",
      condition: "fair",
      accessories: ["packaging"],
      identificationConfidence: 0.61,
      conditionConfidence: 0.52,
      authenticityRisk: "high",
    },
    comparables: [
      comp(
        "collectible-1",
        "Vintage Kenner Star Wars Figure Carded",
        150,
        "2026-03-12",
        "fair",
      ),
      comp(
        "collectible-2",
        "Kenner Star Wars Figure 1983 Worn Card",
        120,
        "2025-12-18",
        "fair",
      ),
    ],
  },
  {
    id: "furniture",
    label: "Small furniture item",
    thumbnail: "linear-gradient(135deg, #f8fafc, #dcfce7)",
    product: {
      category: "furniture",
      subcategory: "side tables",
      brand: "West Elm",
      model: "Mid-Century Side Table",
      color: "Acorn",
      material: "Wood",
      condition: "good",
      accessories: [],
      identificationConfidence: 0.7,
      conditionConfidence: 0.84,
      authenticityRisk: "low",
    },
    comparables: [
      comp(
        "furniture-1",
        "West Elm Mid-Century Side Table Acorn",
        145,
        "2026-06-01",
        "good",
      ),
      comp(
        "furniture-2",
        "West Elm Wood Side Table Used",
        115,
        "2026-04-22",
        "fair",
      ),
      comp(
        "furniture-3",
        "Mid Century Side Table West Elm Acorn",
        165,
        "2026-02-14",
        "very_good",
      ),
    ],
  },
];

export const primaryDemoProduct: DemoProduct = {
  id: "speedy",
  label: "Handbag",
  thumbnail: "linear-gradient(135deg, #fff7ed, #fef3c7)",
  product: {
    category: "fashion",
    subcategory: "handbags",
    brand: "Louis Vuitton",
    productLine: "Monogram Canvas",
    productName: "Speedy 30",
    model: "Speedy 30",
    styleCode: "SP3199",
    size: "30",
    color: "Brown",
    material: "Monogram canvas with leather trim",
    condition: "very_good",
    accessories: ["bag"],
    identificationConfidence: 0.86,
    conditionConfidence: 0.76,
    authenticityRisk: "medium",
  },
  comparables: [
    comp(
      "speedy-1",
      "Louis Vuitton Speedy 30 Monogram Canvas SP3199",
      755,
      "2026-05-08",
      "excellent",
    ),
    comp(
      "speedy-2",
      "Louis Vuitton Speedy 30 Monogram Bag Brown",
      680,
      "2026-04-27",
      "very_good",
    ),
    comp(
      "speedy-3",
      "Louis Vuitton Speedy 30 Monogram Canvas Used",
      615,
      "2026-04-16",
      "good",
    ),
    comp(
      "speedy-4",
      "Louis Vuitton Speedy 30 Monogram Canvas Clean Interior",
      810,
      "2026-03-28",
      "excellent",
    ),
    comp(
      "speedy-5",
      "Louis Vuitton Speedy 30 Monogram Canvas Fair Wear",
      520,
      "2026-02-18",
      "fair",
    ),
    {
      ...comp(
        "speedy-wrong",
        "Louis Vuitton Neverfull MM Monogram Tote",
        1050,
        "2026-04-20",
        "very_good",
      ),
      model: "Neverfull MM",
      styleCode: "N51105",
      matchScore: 38,
    },
  ],
};

export function buildPrimaryDemoValuation() {
  return calculateValuation({
    product: primaryDemoProduct.product,
    comparables: primaryDemoProduct.comparables,
    feeRule: DEFAULT_FEE_RULE,
    now: new Date("2026-07-22"),
  });
}
