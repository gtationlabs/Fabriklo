-- Frontend Editor (Admin → Frontend Editor): header menu, home page sections,
-- product card options and footer text, stored as public site_settings rows.
-- Written only through this audited RPC by staff with cms.edit. The app
-- validates the full shape with zod; the database enforces the key list, the
-- top-level fields, size limits and "no HTML" so a bad client cannot store
-- markup or junk.

create or replace function private.validate_storefront_setting(p_key text, p_value jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_allowed text[];
  v_link jsonb;
begin
  if jsonb_typeof(p_value) <> 'object' then
    raise exception 'setting must be an object' using errcode = '22023';
  end if;
  if octet_length(p_value::text) > 8000 then
    raise exception 'setting is too large' using errcode = '22023';
  end if;
  if (p_value::text) ~ '[<>]' then
    raise exception 'no angle brackets' using errcode = '22023';
  end if;
  v_allowed := case p_key
    when 'storefront.header' then array['links', 'outlets', 'show_search']
    when 'storefront.home' then array['sections', 'featured_title', 'new_title']
    when 'storefront.cards' then array['style_code', 'sale_badge', 'discount', 'colours', 'quick_add', 'wishlist', 'ratio']
    when 'storefront.footer' then array['about', 'bottom_note', 'show_newsletter', 'show_contact']
  end;
  if v_allowed is null then
    raise exception 'unknown storefront setting' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_object_keys(p_value) k where k <> all (v_allowed)) then
    raise exception 'unknown field' using errcode = '22023';
  end if;
  if p_key = 'storefront.header' then
    if jsonb_typeof(p_value -> 'links') <> 'array' or jsonb_array_length(p_value -> 'links') not between 1 and 8 then
      raise exception 'menu needs 1 to 8 links' using errcode = '22023';
    end if;
    for v_link in select * from jsonb_array_elements(p_value -> 'links') loop
      if coalesce(v_link ->> 'href', '') !~ '^/[^/[:space:]]' and coalesce(v_link ->> 'href', '') <> '/' then
        raise exception 'menu links must be pages on this site' using errcode = '22023', hint = 'href';
      end if;
    end loop;
    if coalesce(p_value -> 'outlets' ->> 'href', '/') !~ '^/([^/[:space:]].*)?$' then
      raise exception 'button link must be a page on this site' using errcode = '22023', hint = 'href';
    end if;
  elsif p_key = 'storefront.home' then
    if jsonb_typeof(p_value -> 'sections') <> 'array' or jsonb_array_length(p_value -> 'sections') > 12 then
      raise exception 'sections must be a short list' using errcode = '22023';
    end if;
  elsif p_key = 'storefront.cards' then
    if coalesce(p_value ->> 'ratio', '4/5') not in ('4/5', '3/4', '1/1') then
      raise exception 'unknown picture shape' using errcode = '22023';
    end if;
  elsif p_key = 'storefront.footer' then
    if char_length(coalesce(p_value ->> 'about', '')) > 300 or char_length(coalesce(p_value ->> 'bottom_note', '')) > 160 then
      raise exception 'footer text is too long' using errcode = '22023';
    end if;
  end if;
end;
$$;
revoke all on function private.validate_storefront_setting(text, jsonb) from public;

create or replace function public.admin_update_storefront_setting(p_key text, p_value jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
begin
  if not private.has_permission('cms.edit') then
    raise exception 'not authorized' using errcode = '42501';
  end if;
  perform private.validate_storefront_setting(p_key, p_value);
  select value into v_old from public.site_settings where key = p_key for update;
  insert into public.site_settings (key, value, is_public, updated_by) values (p_key, p_value, true, (select auth.uid()))
  on conflict (key) do update set value = excluded.value, is_public = true, updated_by = excluded.updated_by;
  perform private.write_audit('storefront.update', 'site_settings', p_key, v_old, p_value, null);
  return p_value;
end;
$$;
revoke all on function public.admin_update_storefront_setting(text, jsonb) from public;
grant execute on function public.admin_update_storefront_setting(text, jsonb) to authenticated;
