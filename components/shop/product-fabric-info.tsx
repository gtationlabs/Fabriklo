import { FABRIC_OPTION_LABELS, type FabricOptionKind, type SizeGuideTable } from "@/lib/catalog/fabrics";
import type { ProductFabric } from "@/lib/catalog/fabric-queries";
import { siteMediaUrl } from "@/lib/media/url";

const taka = (minor: number) => `৳${Math.round(minor / 100).toLocaleString("en-BD")}`;

/** "Fabric" accordion on the product page: weight, care and what the fabric comes in. */
export function FabricDetails({ fabrics }: { fabrics: ProductFabric[] }) {
  if (!fabrics.length) return null;
  return (
    <details className="py-4" data-testid="product-fabric">
      <summary className="cursor-pointer font-medium text-ink">Fabric</summary>
      <div className="mt-3 space-y-4">
        {fabrics.map((f) => {
          const kinds = [...new Set(f.options.map((o) => o.kind))] as FabricOptionKind[];
          return (
            <div key={f.name} className="flex gap-3">
              {f.swatch_path ? (
                // eslint-disable-next-line @next/next/no-img-element -- small swatch from the public bucket
                <img src={siteMediaUrl(f.swatch_path)} alt={`${f.name} swatch`} width={48} height={48} className="h-12 w-12 shrink-0 rounded-[4px] border border-neutral-200 object-cover" />
              ) : null}
              <div className="min-w-0 text-neutral-700">
                <p className="font-medium text-ink">
                  {f.parent ? `${f.parent}: ` : ""}{f.name}
                  {f.gsm ? <span className="ml-2 text-[12px] font-normal text-neutral-600">{f.gsm} GSM</span> : null}
                </p>
                {f.care ? <p className="mt-1">{f.care}</p> : null}
                {kinds.map((k) => (
                  <p key={k} className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="text-[12px] uppercase tracking-wider text-neutral-600">{FABRIC_OPTION_LABELS[k] ?? k}:</span>
                    {f.options.filter((o) => o.kind === k).map((o) => (
                      <span key={o.name} className="inline-flex items-center gap-1">
                        {o.hex ? <span aria-hidden className="inline-block h-3 w-3 rounded-full border border-neutral-300" style={{ background: o.hex }} /> : null}
                        {o.name}
                        {o.price_delta_minor > 0 ? <span className="text-neutral-600">(+{taka(o.price_delta_minor)})</span> : null}
                      </span>
                    ))}
                  </p>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </details>
  );
}

/** "Size guide" accordion with the category's measurement table. */
export function SizeGuideDetails({ guide }: { guide: SizeGuideTable | null }) {
  if (!guide) return null;
  return (
    <details className="py-4" data-testid="product-size-guide">
      <summary className="cursor-pointer font-medium text-ink">Size guide</summary>
      <div className="mt-3 overflow-x-auto rounded-[6px] border border-neutral-200 bg-white">
        <table className="w-full text-left text-[13px]">
          <caption className="sr-only">{guide.name}, in {guide.unit === "cm" ? "centimetres" : "inches"}</caption>
          <thead className="bg-bronze-strong text-white">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">Size</th>
              {guide.columns.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-medium">{c} ({guide.unit})</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-200">
            {guide.rows.map((r) => (
              <tr key={r.size} className="even:bg-mist">
                <th scope="row" className="px-3 py-2 font-semibold">{r.size}</th>
                {r.values.map((v, i) => (
                  <td key={i} className="px-3 py-2">{v || "–"}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {guide.note ? <p className="mt-2 text-[12px] text-neutral-600">{guide.note}</p> : null}
    </details>
  );
}
