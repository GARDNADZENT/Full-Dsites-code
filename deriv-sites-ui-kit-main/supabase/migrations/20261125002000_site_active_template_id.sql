-- A site records which template it is built from.
--
-- Until now the public site-config edge function hardcoded template.id to
-- "deriv-bot" and only read active_template_version from the site row, so a site
-- could not say it was anything else. The TradersPulse preset is the first
-- template that needs to be distinguishable, because it changes which tabs the
-- runtime offers.
--
-- Nullable on purpose. Every existing row predates this column, and the edge
-- function reads null as "deriv-bot" -- the only template that existed -- so no
-- site changes identity when this is applied.

alter table public.sites
    add column if not exists active_template_id text;

comment on column public.sites.active_template_id is
    'Template preset this site is built from (e.g. deriv-bot, traderspulse). NULL is read as deriv-bot for rows that predate the column.';

-- Backfill is deliberately a no-op: NULL already means deriv-bot. Writing
-- 'deriv-bot' into every row would destroy the "never explicitly chosen"
-- signal and make a future template migration unable to tell them apart.
