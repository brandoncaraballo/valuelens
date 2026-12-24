import Papa from "papaparse";
import { z } from "zod";
import type {
  NormalizedComparable,
  ProductContext,
} from "@/lib/valuation/types";
import { normalizeManualComparable } from "./manual-adapter";
import type {
  ManualComparableInput,
  MarketplaceAdapter,
  MarketplaceSearchResult,
} from "./types";

const csvRowSchema = z.object({
  marketplace: z.string().min(1),
  listingTitle: z.string().min(1),
  soldPrice: z.coerce.number().positive(),
  shipping: z.coerce.number().min(0).default(0),
  saleDate: z.string().min(1),
  condition: z.string().optional(),
  size: z.string().optional(),
  model: z.string().optional(),
  styleCode: z.string().optional(),
  url: z.string().url().optional().or(z.literal("")),
  notes: z.string().optional(),
});

export interface CsvImportReport {
  preview: Array<Record<string, string>>;
  normalized: NormalizedComparable[];
  duplicates: string[];
  errors: Array<{ row: number; message: string }>;
}

export function sanitizeCsvCell(value: unknown): string {
  const text = String(value ?? "").trim();
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
}

export function parseComparableCsv(
  csv: string,
  context: ProductContext,
): CsvImportReport {
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: true,
    transform: sanitizeCsvCell,
  });
  const seen = new Set<string>();
  const normalized: NormalizedComparable[] = [];
  const duplicates: string[] = [];
  const errors: CsvImportReport["errors"] = [];

  parsed.data.forEach((row, index) => {
    const validation = csvRowSchema.safeParse(row);
    if (!validation.success) {
      errors.push({
        row: index + 2,
        message: validation.error.issues
          .map((issue) => issue.message)
          .join(", "),
      });
      return;
    }
    const comparable = normalizeManualComparable(
      validation.data as ManualComparableInput,
      context,
    );
    const key = `${comparable.marketplace}:${comparable.title}:${comparable.saleDate}:${comparable.totalBuyerPrice}`;
    if (seen.has(key)) {
      duplicates.push(key);
      return;
    }
    seen.add(key);
    normalized.push(comparable);
  });

  return {
    preview: parsed.data.slice(0, 10),
    normalized,
    duplicates,
    errors,
  };
}

export class CsvImportAdapter implements MarketplaceAdapter {
  id = "csv";
  displayName = "CSV import";
  supportsSoldData = true;

  async search(): Promise<MarketplaceSearchResult> {
    return {
      source: this.id,
      displayName: this.displayName,
      records: [],
      warnings: ["Upload a CSV to import user-supplied comparable sales."],
    };
  }

  async normalize(
    record: unknown,
    context: ProductContext,
  ): Promise<NormalizedComparable> {
    const row = csvRowSchema.parse(record);
    return normalizeManualComparable(row as ManualComparableInput, context);
  }
}

export const csvImportAdapter = new CsvImportAdapter();
