-- =============================================================================
-- Admin v2 step 5: team alerts (Settings → Notifications).
--
-- The team picks who hears about what: a new order, an order held for risk
-- review, a return request or a contact message, by WhatsApp or email. Each
-- event queues one row per active recipient in notification_outbox; the
-- existing outbox worker sends it with the staff_alert email template or the
-- team_alert WhatsApp template (which must be approved in Meta Business
-- Manager under the same name).
--
-- Queuing never blocks the business event: any error is downgraded to a
-- warning so checkout, returns and the contact form keep working.
-- =============================================================================

create table public.team_alerts (
  id uuid primary key default gen_random_uuid(),
  event text not null check (event in ('new_order', 'order_needs_review', 'return_request', 'contact_message')),
  channel text not null check (channel in ('whatsapp', 'email')),
  recipient text not null check (
    (channel = 'whatsapp' and recipient ~ '^\+8801[3-9][0-9]{8}$')
    or (channel = 'email' and char_length(recipient) <= 200 and recipient ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event, channel, recipient)
);
create trigger team_alerts_updated_at before update on public.team_alerts
  for each row execute function private.set_updated_at();
create trigger team_alerts_audit after insert or update or delete on public.team_alerts
  for each row execute function private.audit_row_change();

alter table public.team_alerts enable row level security;
create policy "settings staff read team alerts" on public.team_alerts
  for select to authenticated using ((select private.has_permission('settings.manage')));
create policy "settings staff write team alerts" on public.team_alerts
  for all to authenticated
  using ((select private.has_permission('settings.manage')))
  with check ((select private.has_permission('settings.manage')));
grant select, insert, update, delete on public.team_alerts to authenticated;

create or replace function private.team_alerts_cap()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.team_alerts) >= 40 then
    raise exception 'at most 40 team alerts' using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger team_alerts_cap before insert on public.team_alerts
  for each row execute function private.team_alerts_cap();

insert into public.whatsapp_templates (key, name, provider_template_name, language_code, variables, message_class)
values ('team_alert_wa', 'Team alert', 'team_alert', 'en', array['title', 'note'], 'transactional')
on conflict (key) do nothing;

create or replace function private.queue_team_alert(p_event text, p_ref text, p_title text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notification_outbox (channel, message_class, recipient, template_key, payload, dedupe_key)
  select a.channel, 'transactional', a.recipient,
         case a.channel when 'email' then 'staff_alert' else 'team_alert_wa' end,
         jsonb_build_object('event_type', p_event, 'title', left(p_title, 120), 'note', left(coalesce(p_note, ''), 400)),
         left('team:' || p_event || ':' || p_ref || ':' || a.channel || ':' || a.recipient, 200)
  from public.team_alerts a
  where a.event = p_event and a.is_active
  on conflict (dedupe_key) do nothing;
exception when others then
  raise warning 'team alert % for % not queued: %', p_event, p_ref, sqlerrm;
end;
$$;

create or replace function private.team_alert_on_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform private.queue_team_alert('new_order', new.order_number,
      'New order ' || new.order_number,
      new.customer_name || ', ৳' || to_char(new.total_minor / 100.0, 'FM999,999,990') || ', ' ||
        case new.payment_method when 'cod' then 'cash on delivery' else 'online payment' end ||
        coalesce(', ' || (new.shipping_address->>'district'), ''));
  end if;
  if new.risk_review_status = 'needs_review' and (tg_op = 'INSERT' or old.risk_review_status is distinct from 'needs_review') then
    perform private.queue_team_alert('order_needs_review', new.order_number,
      'Order ' || new.order_number || ' needs a risk check',
      'Held before packing. Open Admin → Sales and delivery → Risk review.');
  end if;
  return null;
end;
$$;
create trigger orders_team_alerts after insert or update of risk_review_status on public.orders
  for each row execute function private.team_alert_on_order();

create or replace function private.team_alert_on_return()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order text;
begin
  select order_number into v_order from public.orders where id = new.order_id;
  perform private.queue_team_alert('return_request', new.number,
    case new.kind when 'exchange' then 'Size exchange ' else 'Return ' end || new.number || ' for ' || coalesce(v_order, 'an order'),
    'Open Admin → Sales and delivery → Returns and exchanges.');
  return null;
end;
$$;
create trigger return_requests_team_alerts after insert on public.return_requests
  for each row execute function private.team_alert_on_return();

create or replace function private.team_alert_on_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.queue_team_alert('contact_message', new.id::text,
    'New message: ' || new.subject,
    'From ' || new.name || '. Open Admin → Customers → Messages.');
  return null;
end;
$$;
create trigger contact_messages_team_alerts after insert on public.contact_messages
  for each row execute function private.team_alert_on_message();
