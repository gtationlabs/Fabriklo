import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, EmptyState, PageHeader, SelectField, TextArea, TextField, Toggle } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/staff";
import { FABRIC_OPTION_KINDS, FABRIC_OPTION_LABELS } from "@/lib/catalog/fabrics";
import { siteMediaUrl } from "@/lib/media/url";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteFabric, deleteFabricOption, saveFabric, saveFabricOption } from "./actions";

export const metadata: Metadata = { title: "Fabrics" };

type Option = { id: string; fabric_id: string; kind: string; name: string; hex: string | null; image_path: string | null; price_delta_minor: number; position: number; is_active: boolean };
type Fabric = { id: string; parent_id: string | null; slug: string; name: string; description: string; care: string; gsm: number | null; swatch_path: string | null; position: number; is_active: boolean };

const taka = (minor: number) => `৳${(minor / 100).toLocaleString("en-BD", { maximumFractionDigits: 2 })}`;

function FabricFields({ f, parents }: { f: Fabric | null; parents: Fabric[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <TextField label="Name" name="name" defaultValue={f?.name} required maxLength={80} />
      <TextField label="Slug" name="slug" defaultValue={f?.slug} maxLength={80} hint={f ? undefined : "Leave empty to build it from the name."} />
      <SelectField label="Fabric type" name="parent_id" defaultValue={f?.parent_id ?? ""} options={[{ value: "", label: "None (this is a fabric type)" }, ...parents.filter((p) => p.id !== f?.id).map((p) => ({ value: p.id, label: p.name }))]} />
      <TextField label="Weight (GSM)" name="gsm" type="number" min={10} max={2000} defaultValue={f?.gsm ?? ""} hint="Grams per square metre. Optional." />
      <TextArea label="Description" name="description" defaultValue={f?.description} maxLength={1000} rows={2} className="sm:col-span-2" />
      <TextArea label="Care" name="care" defaultValue={f?.care} maxLength={300} rows={2} className="sm:col-span-2" hint="E.g. Cold wash, dry in shade." />
      <TextField label="Position" name="position" type="number" min={0} max={9999} defaultValue={f?.position ?? 0} />
      <label className="block text-sm sm:col-span-2">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-charcoal/80">Swatch picture</span>
        <input type="file" name="swatch" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" />
        <span className="mt-1 block text-xs text-muted">JPEG, PNG or WebP. Cropped to a 400 px square.</span>
      </label>
      <div className="space-y-2">
        <Toggle label="Visible in the shop" name="is_active" defaultChecked={f?.is_active ?? true} />
        {f?.swatch_path ? <Toggle label="Remove the swatch" name="remove_swatch" /> : null}
      </div>
    </div>
  );
}

function OptionFields({ o }: { o: Option | null }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
      <SelectField label="Kind" name="kind" defaultValue={o?.kind ?? "colour"} options={FABRIC_OPTION_KINDS.map((k) => ({ value: k, label: FABRIC_OPTION_LABELS[k] }))} />
      <TextField label="Option name" name="name" defaultValue={o?.name} required maxLength={60} />
      <TextField label="Colour code" name="hex" defaultValue={o?.hex ?? ""} placeholder="#0a624a" maxLength={7} hint="For colours." />
      <TextField label="Extra price (৳)" name="price_delta_taka" type="number" min={0} step="0.01" defaultValue={o ? o.price_delta_minor / 100 : 0} />
      <TextField label="Position" name="position" type="number" min={0} max={9999} defaultValue={o?.position ?? 0} />
      <label className="block text-sm">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-charcoal/80">Picture</span>
        <input type="file" name="image" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full text-sm" />
      </label>
      <Toggle label="Available" name="is_active" defaultChecked={o?.is_active ?? true} />
    </div>
  );
}

function Swatch({ path, hex, label }: { path: string | null; hex?: string | null; label: string }) {
  if (path) {
    // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail
    return <img src={siteMediaUrl(path)} alt={label} width={40} height={40} className="h-10 w-10 rounded-md border border-line object-cover" />;
  }
  return <span aria-hidden className="inline-block h-10 w-10 rounded-md border border-line bg-paper" style={hex ? { background: hex } : undefined} />;
}

export default async function FabricsPage() {
  const staff = await requireStaff("products.read");
  const supabase = await createSupabaseServerClient();
  const [{ data, error }, { data: opts }, { data: links }] = await Promise.all([
    supabase.from("fabrics").select("id, parent_id, slug, name, description, care, gsm, swatch_path, position, is_active").order("position").order("name"),
    supabase.from("fabric_options").select("id, fabric_id, kind, name, hex, image_path, price_delta_minor, position, is_active").order("position").order("name"),
    supabase.from("product_fabrics").select("fabric_id"),
  ]);
  const canWrite = staff.permissions.includes("products.write");
  const missing = error && (error.code === "42P01" || error.code === "PGRST205");
  const fabrics = (data ?? []) as Fabric[];
  const options = (opts ?? []) as Option[];
  const used = new Map<string, number>();
  for (const l of (links ?? []) as { fabric_id: string }[]) used.set(l.fabric_id, (used.get(l.fabric_id) ?? 0) + 1);
  const types = fabrics.filter((f) => !f.parent_id);
  const ordered = types.flatMap((t) => [t, ...fabrics.filter((f) => f.parent_id === t.id)]);

  return (
    <div>
      <PageHeader
        title="Fabrics"
        description="Fabric types (Cotton, Linen, Silk) with their sub-fabrics, and what each comes in: colours, finishes and paid extras such as embroidery. Link fabrics to products on each product's page; the shop shows them under “Fabric”."
      />
      {missing ? (
        <p role="alert" className="mb-6 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm">
          The fabrics tables are not in the database yet. Run <code>npx supabase db push --linked</code> once, then reload.
        </p>
      ) : null}
      {canWrite && !missing ? (
        <Card title="Add a fabric" className="mb-6">
          <ActionForm action={saveFabric.bind(null, null)} label="New fabric" submitLabel="Add fabric">
            <FabricFields f={null} parents={types} />
          </ActionForm>
        </Card>
      ) : null}
      {!missing && fabrics.length === 0 ? <EmptyState>No fabrics yet. Start with a fabric type such as Cotton, then add sub-fabrics under it.</EmptyState> : null}
      <ul className="space-y-3" data-testid="fabrics-list">
        {ordered.map((f) => {
          const mine = options.filter((o) => o.fabric_id === f.id);
          return (
            <li key={f.id} className={`rounded-xl border border-line bg-white ${f.parent_id ? "sm:ml-8" : ""}`}>
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-3">
                  <Swatch path={f.swatch_path} label="" />
                  <span className="font-medium text-espresso">{f.parent_id ? "↳ " : ""}{f.name}</span>
                  {f.gsm ? <span className="text-xs text-muted">{f.gsm} GSM</span> : null}
                  <Badge tone={f.is_active ? "good" : "neutral"}>{f.is_active ? "Visible" : "Hidden"}</Badge>
                  {f.parent_id ? null : <Badge tone="info">Fabric type</Badge>}
                  <span className="ml-auto text-xs text-muted">{mine.length} options · {used.get(f.id) ?? 0} products</span>
                </summary>
                <div className="space-y-5 border-t border-line p-5">
                  {canWrite ? (
                    <>
                      <ActionForm action={saveFabric.bind(null, f.id)} label={`Fabric: ${f.name}`} submitLabel="Save fabric">
                        <FabricFields f={f} parents={types} />
                      </ActionForm>
                      <ActionForm action={deleteFabric.bind(null, f.id)} label={`Delete ${f.name}`} submitLabel="Delete fabric" danger compact confirm={`Delete the fabric “${f.name}” and its options?`} />
                    </>
                  ) : (
                    <p className="text-sm text-muted">{f.description || "No description."}</p>
                  )}
                  <section aria-label={`${f.name} options`} className="rounded-lg bg-paper p-4">
                    <h3 className="mb-3 text-sm font-semibold text-espresso">Colours, finishes and extras</h3>
                    {mine.length === 0 ? <p className="mb-3 text-sm text-muted">No options yet.</p> : null}
                    <ul className="space-y-3">
                      {mine.map((o) => (
                        <li key={o.id} className="rounded-lg border border-line bg-white p-3">
                          <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
                            <Swatch path={o.image_path} hex={o.hex} label="" />
                            <span className="font-medium text-espresso">{o.name}</span>
                            <Badge>{FABRIC_OPTION_LABELS[o.kind as keyof typeof FABRIC_OPTION_LABELS] ?? o.kind}</Badge>
                            {o.price_delta_minor > 0 ? <span className="text-xs text-muted">+{taka(o.price_delta_minor)}</span> : null}
                            {o.is_active ? null : <Badge>Unavailable</Badge>}
                          </div>
                          {canWrite ? (
                            <details>
                              <summary className="cursor-pointer text-xs font-medium text-bronze-strong">Edit {o.name}</summary>
                              <div className="mt-3 space-y-3">
                                <ActionForm action={saveFabricOption.bind(null, f.id, o.id)} label={`Option: ${o.name}`} submitLabel="Save option">
                                  <OptionFields o={o} />
                                </ActionForm>
                                <ActionForm action={deleteFabricOption.bind(null, o.id)} label={`Delete option ${o.name}`} submitLabel="Delete option" danger compact confirm={`Delete “${o.name}”?`} />
                              </div>
                            </details>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                    {canWrite ? (
                      <div className="mt-4">
                        <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">Add an option</h4>
                        <ActionForm action={saveFabricOption.bind(null, f.id, null)} label={`New option for ${f.name}`} submitLabel="Add option">
                          <OptionFields o={null} />
                        </ActionForm>
                      </div>
                    ) : null}
                  </section>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
