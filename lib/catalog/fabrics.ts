import { z } from "zod";

/**
 * Fabrics (types → sub-fabrics → options) and size guides, shared by the
 * admin forms, the product page and the tests. The database repeats the key
 * limits (see migration 20261208000200).
 */
const noAngle = (s: string) => !/[<>]/.test(s);
const plain = (max: number, min = 0) => z.string().trim().min(min).max(max).refine(noAngle, "No angle brackets");

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);

export const fabricSchema = z.object({
  name: plain(80, 1),
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug: lower-case words joined by hyphens").max(80),
  parent_id: z.union([z.uuid(), z.literal("")]),
  description: plain(1000),
  care: plain(300),
  gsm: z.union([z.literal(""), z.coerce.number().int("GSM is a whole number").min(10, "GSM is 10 to 2000").max(2000, "GSM is 10 to 2000")]),
  position: z.coerce.number().int().min(0).max(9999),
});

export const FABRIC_OPTION_KINDS = ["colour", "finish", "extra"] as const;
export type FabricOptionKind = (typeof FABRIC_OPTION_KINDS)[number];
export const FABRIC_OPTION_LABELS: Record<FabricOptionKind, string> = { colour: "Colour", finish: "Finish", extra: "Extra" };

export const fabricOptionSchema = z.object({
  kind: z.enum(FABRIC_OPTION_KINDS),
  name: plain(60, 1),
  hex: z.union([z.literal(""), z.string().regex(/^#[0-9a-fA-F]{6}$/, "Colour must look like #1a2b3c").transform((s) => s.toLowerCase())]),
  price_delta_taka: z.coerce.number().min(0, "Extra price can't be negative").max(100000, "Extra price is too high"),
  position: z.coerce.number().int().min(0).max(9999),
});

export const SIZE_UNITS = ["in", "cm"] as const;

export const sizeGuideSchema = z.object({
  name: plain(80, 1),
  category_id: z.union([z.uuid(), z.literal("")]),
  unit: z.enum(SIZE_UNITS),
  columns: z.array(plain(24, 1)).min(1, "Add at least one measurement").max(8, "At most 8 measurements"),
  rows: z
    .array(z.object({ size: plain(12, 1), values: z.array(plain(16)) }))
    .min(1, "Add at least one size")
    .max(20, "At most 20 sizes"),
  note: plain(500),
}).refine((g) => g.rows.every((r) => r.values.length === g.columns.length), "Every size needs one value per measurement");
export type SizeGuideInput = z.infer<typeof sizeGuideSchema>;

export type SizeGuideTable = { name: string; unit: "in" | "cm"; columns: string[]; rows: { size: string; values: string[] }[]; note: string };

/** Reads a stored guide defensively (bad rows are skipped, never rendered as HTML). */
export function readSizeGuide(row: { name: string; unit: string; columns: unknown; rows: unknown; note: string }): SizeGuideTable | null {
  const columns = Array.isArray(row.columns) ? row.columns.filter((c): c is string => typeof c === "string") : [];
  if (!columns.length) return null;
  const rows = (Array.isArray(row.rows) ? row.rows : [])
    .map((r) => r as { size?: unknown; values?: unknown })
    .filter((r) => typeof r.size === "string" && Array.isArray(r.values) && r.values.length === columns.length)
    .map((r) => ({ size: r.size as string, values: (r.values as unknown[]).map((v) => (typeof v === "string" ? v : "")) }));
  if (!rows.length) return null;
  return { name: row.name, unit: row.unit === "cm" ? "cm" : "in", columns, rows, note: row.note };
}
