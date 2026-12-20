-- =============================================================================
-- Admin v2 step 4: returns and size exchanges, contact messages, saved
-- wishlists, and the role permission grid.
--
-- * return_requests (+ items): a signed-in shopper asks to return or exchange
--   pieces of a delivered order within 7 days; staff move it through
--   requested → approved → received → refunded / exchanged → closed.
--   "Refunded" records the money decision; the gateway refund itself is still
--   done by hand (see IMPLEMENTATION_STATUS.md).
-- * contact_messages: the shop's contact form, read and answered by staff.
-- * wishlist_items: hearts saved to the account for signed-in shoppers (guests
--   keep using the browser-only list); staff see the most-wished products.
-- * admin_set_role_permission: owners (super_admin) tick permissions per role.
--   The owner role itself can't be changed here, so nobody can lock owners out.
--
-- No direct writes from the app: every change goes through a SECURITY DEFINER
-- function that checks the caller and writes an audit event.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Returns and exchanges
-- -----------------------------------------------------------------------------
create sequence private.return_request_seq;

create table public.return_requests (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  order_id uuid not null references public.orders(id) on delete restrict,
  user_id uuid references auth.users(id) on delete set null,
  kind text not null check (kind in ('return', 'exchange')),
  reason text not null check (reason in ('too_small', 'too_big', 'not_as_pictured', 'damaged', 'wrong_item', 'changed_mind', 'other')),
  customer_note text not null default '' check (char_length(customer_note) <= 500),
  status text not null default 'requested' check (status in ('requested', 'approved', 'rejected', 'received', 'refunded', 'exchanged', 'closed')),
  staff_note text not null default '' check (char_length(staff_note) <= 500),
  refund_minor bigint check (refund_minor is null or refund_minor >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index return_requests_order_idx on public.return_requests (order_id);
create index return_requests_user_idx on public.return_requests (user_id);
create index return_requests_status_idx on public.return_requests (status, created_at desc);
create trigger return_requests_updated_at before update on public.return_requests
  for each row execute function private.set_updated_at();

create table public.return_request_items (
  return_id uuid not null references public.return_requests(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete restrict,
  quantity int not null check (quantity between 1 and 100),
  exchange_size text check (exchange_size is null or (char_length(exchange_size) between 1 and 12 and exchange_size !~ '[<>]')),
  primary key (return_id, order_item_id)
);

alter table public.return_requests enable row level security;
alter table public.return_request_items enable row level security;

create policy "shoppers read own returns" on public.return_requests
  for select to authenticated using (user_id = (select auth.uid()));
create policy "staff read returns" on public.return_requests
  for select to authenticated using ((select private.has_permission('orders.read')));
create policy "shoppers read own return items" on public.return_request_items
  for select to authenticated using (exists (select 1 from public.return_requests r where r.id = return_id and r.user_id = (select auth.uid())));
create policy "staff read return items" on public.return_request_items
  for select to authenticated using ((select private.has_permission('orders.read')));

grant select on public.return_requests, public.return_request_items to authenticated;

create or replace function public.request_return(p_order_id uuid, p_kind text, p_reason text, p_note text, p_items jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_order public.orders;
  v_delivered timestamptz;
  v_id uuid;
  v_number text;
  v_item jsonb;
  v_line public.order_items;
  v_qty int;
  v_size text;
  v_taken int;
begin
  if v_uid is null then
    raise exception 'sign in to request a return' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id and user_id = v_uid;
  if not found then
    raise exception 'order not found' using errcode = '42501';
  end if;
  if v_order.shipment_status <> 'delivered' then
    raise exception 'only delivered orders can be returned' using errcode = '22023';
  end if;
  select max(occurred_at) into v_delivered from public.order_status_events
    where order_id = p_order_id and field = 'shipment_status' and to_value = 'delivered';
  if coalesce(v_delivered, v_order.updated_at) < now() - interval '7 days' then
    raise exception 'the 7-day return window has passed' using errcode = '22023';
  end if;
  if p_kind not in ('return', 'exchange') then
    raise exception 'kind must be return or exchange' using errcode = '22023';
  end if;
  if char_length(coalesce(p_note, '')) > 500 then
    raise exception 'note is too long' using errcode = '22023';
  end if;
  if exists (select 1 from public.return_requests where order_id = p_order_id and status in ('requested', 'approved', 'received')) then
    raise exception 'this order already has an open return' using errcode = '23505';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 20 then
    raise exception 'choose 1 to 20 items' using errcode = '22023';
  end if;

  v_number := 'RR-' || lpad(nextval('private.return_request_seq')::text, 6, '0');
  insert into public.return_requests (number, order_id, user_id, kind, reason, customer_note)
    values (v_number, p_order_id, v_uid, p_kind, p_reason, coalesce(p_note, ''))
    returning id into v_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    select * into v_line from public.order_items
      where id = (v_item->>'order_item_id')::uuid and order_id = p_order_id;
    if not found then
      raise exception 'item is not part of this order' using errcode = '22023';
    end if;
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    select coalesce(sum(ri.quantity), 0) into v_taken
      from public.return_request_items ri join public.return_requests r on r.id = ri.return_id
      where ri.order_item_id = v_line.id and r.status <> 'rejected' and r.id <> v_id;
    if v_qty < 1 or v_qty > v_line.quantity - v_taken then
      raise exception 'quantity is more than you can return' using errcode = '22023';
    end if;
    v_size := nullif(btrim(coalesce(v_item->>'exchange_size', '')), '');
    if p_kind = 'exchange' and v_size is null then
      raise exception 'pick the size you want instead' using errcode = '22023';
    end if;
    insert into public.return_request_items (return_id, order_item_id, quantity, exchange_size)
      values (v_id, v_line.id, v_qty, case when p_kind = 'exchange' then v_size end);
  end loop;

  return jsonb_build_object('id', v_id, 'number', v_number);
end;
$$;
revoke all on function public.request_return(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.request_return(uuid, text, text, text, jsonb) to authenticated;

create or replace function public.admin_update_return(p_id uuid, p_status text, p_staff_note text, p_refund_minor bigint default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.return_requests;
  v_total bigint;
  v_allowed text[];
begin
  if not private.has_permission('orders.fulfill') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status = 'refunded' and not private.has_permission('orders.refund') then
    raise exception 'recording a refund needs refund permission' using errcode = '42501';
  end if;
  select * into v_row from public.return_requests where id = p_id for update;
  if not found then
    raise exception 'return not found' using errcode = 'P0002';
  end if;
  v_allowed := case v_row.status
    when 'requested' then array['approved', 'rejected']
    when 'approved' then array['received', 'rejected']
    when 'received' then case v_row.kind when 'return' then array['refunded'] else array['exchanged'] end
    when 'refunded' then array['closed']
    when 'exchanged' then array['closed']
    when 'rejected' then array['closed']
    else array[]::text[] end;
  if p_status <> v_row.status and not (p_status = any (v_allowed)) then
    raise exception 'a % return cannot move to %', v_row.status, p_status using errcode = '22023';
  end if;
  if char_length(coalesce(p_staff_note, '')) > 500 then
    raise exception 'note is too long' using errcode = '22023';
  end if;
  if p_status = 'refunded' then
    select total_minor into v_total from public.orders where id = v_row.order_id;
    if p_refund_minor is null or p_refund_minor < 0 or p_refund_minor > v_total then
      raise exception 'refund must be between 0 and the order total' using errcode = '22023';
    end if;
  end if;
  update public.return_requests
    set status = p_status,
        staff_note = coalesce(p_staff_note, ''),
        refund_minor = case when p_status = 'refunded' then p_refund_minor else refund_minor end
    where id = p_id;
  perform private.write_audit('return.update', 'return_requests', p_id::text,
    jsonb_build_object('status', v_row.status), jsonb_build_object('status', p_status, 'refund_minor', p_refund_minor), null);
end;
$$;
revoke all on function public.admin_update_return(uuid, text, text, bigint) from public, anon;
grant execute on function public.admin_update_return(uuid, text, text, bigint) to authenticated;

-- -----------------------------------------------------------------------------
-- Contact messages
-- -----------------------------------------------------------------------------
create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 80),
  email extensions.citext not null check (char_length(email) <= 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (phone is null or phone ~ '^\+?[0-9 -]{6,20}$'),
  subject text not null check (char_length(subject) between 1 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  order_number text check (order_number is null or order_number ~ '^[A-Z]{2,4}-[0-9]{1,10}$'),
  status text not null default 'new' check (status in ('new', 'open', 'closed')),
  staff_note text not null default '' check (char_length(staff_note) <= 1000),
  handled_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index contact_messages_status_idx on public.contact_messages (status, created_at desc);
create trigger contact_messages_updated_at before update on public.contact_messages
  for each row execute function private.set_updated_at();
alter table public.contact_messages enable row level security;
create policy "staff read messages" on public.contact_messages
  for select to authenticated using ((select private.has_permission('customers.read')));
grant select on public.contact_messages to authenticated;

-- Called by the contact form's server action after rate limiting and Turnstile.
create or replace function public.submit_contact_message(p_name text, p_email text, p_phone text, p_subject text, p_body text, p_order_number text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into public.contact_messages (user_id, name, email, phone, subject, body, order_number)
    values ((select auth.uid()), btrim(p_name), btrim(p_email), nullif(btrim(coalesce(p_phone, '')), ''),
            btrim(p_subject), btrim(p_body), nullif(upper(btrim(coalesce(p_order_number, ''))), ''))
    returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_contact_message(text, text, text, text, text, text) from public;
grant execute on function public.submit_contact_message(text, text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_update_message(p_id uuid, p_status text, p_staff_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission('customers.manage') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status not in ('new', 'open', 'closed') or char_length(coalesce(p_staff_note, '')) > 1000 then
    raise exception 'bad status or note' using errcode = '22023';
  end if;
  update public.contact_messages
    set status = p_status, staff_note = coalesce(p_staff_note, ''), handled_by = (select auth.uid())
    where id = p_id;
  if not found then
    raise exception 'message not found' using errcode = 'P0002';
  end if;
  perform private.write_audit('message.update', 'contact_messages', p_id::text, null, jsonb_build_object('status', p_status), null);
end;
$$;
revoke all on function public.admin_update_message(uuid, text, text) from public, anon;
grant execute on function public.admin_update_message(uuid, text, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Saved wishlists
-- -----------------------------------------------------------------------------
create table public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlist_items_product_idx on public.wishlist_items (product_id);
alter table public.wishlist_items enable row level security;
create policy "shoppers read own wishlist" on public.wishlist_items
  for select to authenticated using (user_id = (select auth.uid()));
create policy "shoppers add to own wishlist" on public.wishlist_items
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "shoppers remove from own wishlist" on public.wishlist_items
  for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.wishlist_items to authenticated;

create or replace function private.wishlist_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.wishlist_items where user_id = new.user_id) >= 200 then
    raise exception 'a wishlist holds up to 200 pieces' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger wishlist_items_cap before insert on public.wishlist_items
  for each row execute function private.wishlist_cap();

-- Most-wished products, without exposing who saved them.
create or replace function public.admin_wishlist_stats()
returns table (product_id uuid, title text, slug text, status text, saves bigint, last_saved timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('products.read') or private.has_permission('marketing.read')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select p.id, p.title, p.slug::text, p.status, count(*)::bigint, max(w.created_at)
    from public.wishlist_items w join public.products p on p.id = w.product_id
    group by p.id
    order by count(*) desc, max(w.created_at) desc
    limit 100;
end;
$$;
revoke all on function public.admin_wishlist_stats() from public, anon;
grant execute on function public.admin_wishlist_stats() to authenticated;

-- -----------------------------------------------------------------------------
-- Role permission grid (owners only)
-- -----------------------------------------------------------------------------
create or replace function public.admin_set_role_permission(p_role text, p_permission text, p_granted boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (private.has_permission('staff.manage') and exists (
    select 1 from public.staff_members where user_id = (select auth.uid()) and status = 'active' and role_code = 'super_admin'
  )) then
    raise exception 'only owners can change role permissions' using errcode = '42501';
  end if;
  if p_role = 'super_admin' then
    raise exception 'the owner role always has every permission' using errcode = '22023';
  end if;
  if not exists (select 1 from public.staff_roles where code = p_role) or not exists (select 1 from public.permissions where code = p_permission) then
    raise exception 'unknown role or permission' using errcode = '22023';
  end if;
  if p_granted then
    insert into public.role_permissions (role_code, permission_code) values (p_role, p_permission) on conflict do nothing;
  else
    delete from public.role_permissions where role_code = p_role and permission_code = p_permission;
  end if;
  perform private.write_audit(case when p_granted then 'role.grant' else 'role.revoke' end, 'staff_roles', p_role, null,
    jsonb_build_object('permission', p_permission), null);
end;
$$;
revoke all on function public.admin_set_role_permission(text, text, boolean) from public, anon;
grant execute on function public.admin_set_role_permission(text, text, boolean) to authenticated;

-- -----------------------------------------------------------------------------
-- Reports: sales figures for a date range (Dhaka days), no customer details.
-- Cancelled orders are left out, as on the dashboard.
-- -----------------------------------------------------------------------------
create or replace function public.admin_sales_report(p_from date, p_to date)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz constant text := 'Asia/Dhaka';
  v_from timestamptz;
  v_to timestamptz;
begin
  if not private.has_permission('analytics.read') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then
    raise exception 'choose a range of up to one year' using errcode = '22023';
  end if;
  v_from := (p_from::timestamp at time zone v_tz);
  v_to := ((p_to + 1)::timestamp at time zone v_tz);
  return (
    with o as (
      select id, total_minor, discount_minor, shipping_minor, payment_method, is_demo,
             (placed_at at time zone v_tz)::date as d,
             coalesce(shipping_address->>'district', '') as district
      from public.orders
      where placed_at >= v_from and placed_at < v_to and fulfillment_status <> 'cancelled'
    ),
    days as (select generate_series(p_from, p_to, interval '1 day')::date as d)
    select jsonb_build_object(
      'from', p_from, 'to', p_to,
      'summary', jsonb_build_object(
        'orders', (select count(*) from o),
        'revenue_minor', (select coalesce(sum(total_minor), 0) from o),
        'discount_minor', (select coalesce(sum(discount_minor), 0) from o),
        'shipping_minor', (select coalesce(sum(shipping_minor), 0) from o),
        'units', (select coalesce(sum(i.quantity), 0) from public.order_items i join o on o.id = i.order_id),
        'demo_orders', (select count(*) from o where is_demo),
        'returns', (select count(*) from public.return_requests r where r.created_at >= v_from and r.created_at < v_to),
        'refunded_minor', (select coalesce(sum(refund_minor), 0) from public.return_requests r where r.status in ('refunded', 'closed') and r.updated_at >= v_from and r.updated_at < v_to)
      ),
      'by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', days.d, 'orders', coalesce(x.n, 0), 'revenue_minor', coalesce(x.rev, 0)) order by days.d), '[]'::jsonb)
                 from days left join (select d, count(*) as n, sum(total_minor) as rev from o group by d) x on x.d = days.d),
      'best_sellers', (select coalesce(jsonb_agg(t order by t.revenue_minor desc, t.title), '[]'::jsonb) from (
                        select i.product_title as title, sum(i.quantity)::int as units, sum(i.line_total_minor)::bigint as revenue_minor
                        from public.order_items i join o on o.id = i.order_id group by i.product_title order by 3 desc limit 50) t),
      'by_payment', (select coalesce(jsonb_agg(t order by t.revenue_minor desc), '[]'::jsonb) from (
                      select payment_method as method, count(*)::int as orders, sum(total_minor)::bigint as revenue_minor from o group by 1) t),
      'by_district', (select coalesce(jsonb_agg(t order by t.orders desc, t.district), '[]'::jsonb) from (
                       select nullif(district, '') as district, count(*)::int as orders, sum(total_minor)::bigint as revenue_minor from o group by 1 order by 2 desc limit 64) t)
    )
  );
end;
$$;
revoke all on function public.admin_sales_report(date, date) from public, anon;
grant execute on function public.admin_sales_report(date, date) to authenticated;
