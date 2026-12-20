-- Brand colours from the Fabriklo logo: orange #ef3f37 ("bronze", highlights)
-- and teal green #0a624a ("bronze_strong", buttons and titles).
--
-- Only swaps the two accent colours where they still hold the original
-- defaults (#9c6b30 / #7c521f), so a colour an editor picked on purpose is kept.
-- The draft is updated in place; a live (published) theme gets a NEW version
-- (versions are append-only), so Admin → Theme can still roll back to the old one.

update public.themes
set draft_tokens = jsonb_set(jsonb_set(draft_tokens, '{colors,bronze}', '"#ef3f37"'), '{colors,bronze_strong}', '"#0a624a"')
where draft_tokens #>> '{colors,bronze}' = '#9c6b30'
  and draft_tokens #>> '{colors,bronze_strong}' = '#7c521f';

with live as (
  select t.key, v.tokens
  from public.themes t
  join public.theme_versions v on v.id = t.published_version_id
  where v.tokens #>> '{colors,bronze}' = '#9c6b30'
    and v.tokens #>> '{colors,bronze_strong}' = '#7c521f'
),
inserted as (
  insert into public.theme_versions (theme_key, version, tokens, note)
  select l.key,
         (select coalesce(max(version), 0) + 1 from public.theme_versions where theme_key = l.key),
         jsonb_set(jsonb_set(l.tokens, '{colors,bronze}', '"#ef3f37"'), '{colors,bronze_strong}', '"#0a624a"'),
         'Brand colours from the logo (orange #ef3f37, teal green #0a624a)'
  from live l
  returning id, theme_key
)
update public.themes t
set published_version_id = i.id
from inserted i
where t.key = i.theme_key;
