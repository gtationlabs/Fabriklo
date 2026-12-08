-- =============================================================================
-- Admin v2 step 3: fabrics and size guides (Admin → Catalogue).
--
-- * fabrics: fabric types with one level of sub-fabrics (Cotton → Egyptian
--   cotton), each with an optional swatch picture, weight (GSM) and care note.
-- * fabric_options: what a sub-fabric comes in: colours (hex), finishes and
--   extras (e.g. "Hand embroidery", +৳450), each with an optional picture.
-- * product_fabrics: which fabrics a product is made of.
-- * size_guides: a measurement table per category, shown on product pages.
--
-- Same pattern as categories: direct writes guarded by RLS (products.write),
-- public reads limited to active rows, every change audited by row trigger.
-- Pictures live in the public site-media bucket under fabrics/ and are
-- re-encoded by the app (sharp → WebP, metadata stripped) before upload.
-- =============================================================================

create table public.fabrics (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.fabrics(id) on delete restrict,
  slug extensions.citext not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  name text not null check (char_length(name) between 1 and 80 and name !~ '[<>]'),
  description text not null default '' check (char_length(description) <= 1000 and description !~ '[<>]'),
  care text not null default '' check (char_length(care) <= 300 and care !~ '[<>]'),
  gsm int check (gsm is null or gsm between 10 and 2000),
  swatch_path text check (swatch_path is null or swatch_path ~ '^fabrics/[0-9a-f-]{36}\.webp$'),
  position int not null default 0 check (position between 0 and 9999),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index fabrics_parent_idx on public.fabrics (parent_id);
create trigger fabrics_updated_at before update on public.fabrics
  for each row execute function private.set_updated_at();

-- Only two levels: a sub-fabric's parent must itself be a top-level fabric.
create or replace function private.fabrics_depth_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null then
    if exists (select 1 from public.fabrics f where f.id = new.parent_id and f.parent_id is not null) then
      raise exception 'a sub-fabric cannot have its own sub-fabrics' using errcode = '22023';
    end if;
    if exists (select 1 from public.fabrics f where f.parent_id = new.id) then
      raise exception 'a fabric with sub-fabrics cannot become a sub-fabric' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;
create trigger fabrics_depth before insert or update of parent_id on public.fabrics
  for each row execute function private.fabrics_depth_guard();

create table public.fabric_options (
  id uuid primary key default gen_random_uuid(),
  fabric_id uuid not null references public.fabrics(id) on delete cascade,
  kind text not null check (kind in ('colour', 'finish', 'extra')),
  name text not null check (char_length(name) between 1 and 60 and name !~ '[<>]'),
  hex text check (hex is null or hex ~ '^#[0-9a-f]{6}$'),
  image_path text check (image_path is null or image_path ~ '^fabrics/[0-9a-f-]{36}\.webp$'),
  price_delta_minor int not null default 0 check (price_delta_minor between 0 and 10000000),
  position int not null default 0 check (position between 0 and 9999),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (fabric_id, kind, name)
);
create index fabric_options_fabric_idx on public.fabric_options (fabric_id);
create trigger fabric_options_updated_at before update on public.fabric_options
  for each row execute function private.set_updated_at();

create table public.product_fabrics (
  product_id uuid not null references public.products(id) on delete cascade,
  fabric_id uuid not null references public.fabrics(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (product_id, fabric_id)
);
create index product_fabrics_fabric_idx on public.product_fabrics (fabric_id);

create table public.size_guides (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80 and name !~ '[<>]'),
  category_id uuid unique references public.categories(id) on delete set null,
  unit text not null default 'in' check (unit in ('in', 'cm')),
  -- ["Chest", "Length", "Sleeve"]
  columns jsonb not null default '[]'::jsonb,
  -- [{"size": "M", "values": ["40", "29", "24"]}]
  rows jsonb not null default '[]'::jsonb,
  note text not null default '' check (char_length(note) <= 500 and note !~ '[<>]'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger size_guides_updated_at before update on public.size_guides
  for each row execute function private.set_updated_at();

-- Shape check for the measurement table (small, plain text, rectangular).
create or replace function private.size_guide_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_cols int;
  r jsonb;
begin
  if jsonb_typeof(new.columns) <> 'array' or jsonb_array_length(new.columns) not between 1 and 8 then
    raise exception 'a size guide needs 1 to 8 measurements' using errcode = '22023';
  end if;
  if jsonb_typeof(new.rows) <> 'array' or jsonb_array_length(new.rows) not between 1 and 20 then
    raise exception 'a size guide needs 1 to 20 sizes' using errcode = '22023';
  end if;
  if octet_length(new.columns::text) + octet_length(new.rows::text) > 6000 or (new.columns::text || new.rows::text) ~ '[<>]' then
    raise exception 'size guide is too large or has angle brackets' using errcode = '22023';
  end if;
  v_cols := jsonb_array_length(new.columns);
  for r in select * from jsonb_array_elements(new.rows) loop
    if jsonb_typeof(r -> 'size') <> 'string' or char_length(r ->> 'size') not between 1 and 12
       or jsonb_typeof(r -> 'values') <> 'array' or jsonb_array_length(r -> 'values') <> v_cols then
      raise exception 'every size needs a name and one value per measurement' using errcode = '22023';
    end if;
  end loop;
  return new;
end;
$$;
create trigger size_guides_shape before insert or update on public.size_guides
  for each row execute function private.size_guide_guard();

alter table public.fabrics enable row level security;
alter table public.fabric_options enable row level security;
alter table public.product_fabrics enable row level security;
alter table public.size_guides enable row level security;

grant select on public.fabrics, public.fabric_options, public.product_fabrics, public.size_guides to anon, authenticated;
grant insert, update, delete on public.fabrics, public.fabric_options, public.product_fabrics, public.size_guides to authenticated;

create policy "public read active fabrics" on public.fabrics
  for select to anon, authenticated using (is_active);
create policy "public read active fabric options" on public.fabric_options
  for select to anon, authenticated
  using (is_active and exists (select 1 from public.fabrics f where f.id = fabric_id and f.is_active));
create policy "public read product fabrics" on public.product_fabrics
  for select to anon, authenticated using ((select private.product_is_public(product_id)));
create policy "public read active size guides" on public.size_guides
  for select to anon, authenticated using (is_active);

create policy "staff read fabrics" on public.fabrics
  for select to authenticated using ((select private.has_permission('products.read')));
create policy "staff read fabric options" on public.fabric_options
  for select to authenticated using ((select private.has_permission('products.read')));
create policy "staff read product fabrics" on public.product_fabrics
  for select to authenticated using ((select private.has_permission('products.read')));
create policy "staff read size guides" on public.size_guides
  for select to authenticated using ((select private.has_permission('products.read')));

create policy "catalog write fabrics" on public.fabrics
  for all to authenticated
  using ((select private.has_permission('products.write')))
  with check ((select private.has_permission('products.write')));
create policy "catalog write fabric options" on public.fabric_options
  for all to authenticated
  using ((select private.has_permission('products.write')))
  with check ((select private.has_permission('products.write')));
create policy "catalog write product fabrics" on public.product_fabrics
  for all to authenticated
  using ((select private.has_permission('products.write')))
  with check ((select private.has_permission('products.write')));
create policy "catalog write size guides" on public.size_guides
  for all to authenticated
  using ((select private.has_permission('products.write')))
  with check ((select private.has_permission('products.write')));

create trigger fabrics_audit after insert or update or delete on public.fabrics
  for each row execute function private.audit_row_change();
create trigger fabric_options_audit after insert or update or delete on public.fabric_options
  for each row execute function private.audit_row_change();
create trigger product_fabrics_audit after insert or delete on public.product_fabrics
  for each row execute function private.audit_row_change();
create trigger size_guides_audit after insert or update or delete on public.size_guides
  for each row execute function private.audit_row_change();

-- Catalogue staff upload swatch and option pictures under site-media/fabrics/.
create policy "catalog staff manage fabric images" on storage.objects
  for all to authenticated
  using (bucket_id = 'site-media' and (storage.foldername(name))[1] = 'fabrics' and (select private.has_permission('products.write')))
  with check (bucket_id = 'site-media' and (storage.foldername(name))[1] = 'fabrics' and (select private.has_permission('products.write')));

-- Media library (Admin → Catalogue → Media library): pictures in the public
-- buckets that nothing points to any more (left behind by failed saves or old
-- data). Read-only; deleting goes through the storage API under the bucket
-- policies above, so staff can only remove files in folders they manage.
create or replace function public.admin_unused_media()
returns table (bucket text, path text, bytes bigint, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('products.write') or private.has_permission('cms.edit')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select o.bucket_id::text, o.name::text, coalesce((o.metadata->>'size')::bigint, 0), o.created_at
    from storage.objects o
    where (
        (o.bucket_id = 'product-media' and o.name like 'products/%'
          and not exists (select 1 from public.product_media m where m.storage_path = o.name))
        or (o.bucket_id = 'site-media' and o.name like 'slides/%'
          and not exists (select 1 from public.home_slides s where s.image_path = o.name))
        or (o.bucket_id = 'site-media' and o.name like 'fabrics/%'
          and not exists (select 1 from public.fabrics f where f.swatch_path = o.name)
          and not exists (select 1 from public.fabric_options fo where fo.image_path = o.name))
      )
      and o.created_at < now() - interval '10 minutes'
    order by o.created_at desc
    limit 200;
end;
$$;
revoke all on function public.admin_unused_media() from public, anon;
grant execute on function public.admin_unused_media() to authenticated;
