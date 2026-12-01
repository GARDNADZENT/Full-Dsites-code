-- The first site built on the TradersPulse preset.
--
-- Applied live as e66d610c-32c4-4fe0-9a86-af86fad7bfdb on the platform project;
-- this file records it so the site can be recreated. It is deliberately a
-- 'draft': the deployment has not been attached yet, and status='active' is what
-- public-site-config requires before it will serve a hostname.
--
-- Feature set is the honest one. Six of the nine new tabs are on because their
-- panes work today. ai_developer is off because /api/ai-developer is not
-- deployed (no serverless functions in this repo yet), and trade_pulse is off
-- because the TradePulse pane writes Supabase directly and needs a BFF route
-- first. Switching either on shows an empty pane, so they stay off rather than
-- pretending.

insert into public.sites (
  user_id, name, internal_name, status, organisation_id,
  configuration_status, deriv_mode, active_template_id, active_template_version
) values (
  '036d9784-d69b-4e4a-8854-47d7476f6ab9',
  'traderspulse',
  'traderspulse-main',
  'draft',
  '5344a2db-f4c5-4ae1-b082-a7cdad6cc047',
  'draft',
  'platform_managed',
  'traderspulse',
  '1.0.0'
)
on conflict do nothing;

insert into public.site_settings (site_id, site_name, brand_name)
select id, 'TradersPulse', 'TradersPulse' from public.sites where internal_name = 'traderspulse-main'
on conflict (site_id) do nothing;

insert into public.site_features (
  site_id, bot_ideas, print_popups, auto_trades, manual_trading, scanner, chart,
  best_bots, copy_trading, percentage_tool,
  ai_bots, ai_developer, dtrader, tick_pulse, calculator, digits_analysis, hybrid_bots, trade_pulse
)
select
  id, true, false, true, true, true, true,
  true, false, false,
  true, false, true, true, true, true, true, false
from public.sites where internal_name = 'traderspulse-main'
on conflict (site_id) do nothing;

-- Page rows follow TAB_IDS order, which is the runtime's contract: the index is
-- what the URL hash stores. Keep the sort_order values stable.
insert into public.site_pages (site_id, page_key, label, enabled, sort_order)
select s.id, p.page_key, p.label, p.enabled, p.sort_order
from public.sites s
cross join (values
  ('bot_ideas',       'Bot Ideas',       true,  0),
  ('best_bots',       'Best Bots',       true,  1),
  ('dashboard',       'Dashboard',       true,  2),
  ('bot_builder',     'Bot Builder',     true,  3),
  ('auto_trades',     'Auto Trades',     true,  4),
  ('combo',           'Combo',           false, 5),
  ('scanner',         'Scanner',         true,  6),
  ('chart',           'Charts',          true,  7),
  ('analysistool',    'Analysis Tool',   true,  8),
  ('tradingview',     'TradingView',     true,  9),
  ('tutorials',       'Tutorials',       true,  10),
  ('ai_bots',         'AI Bots',         true,  11),
  ('ai_developer',    'AI Developer',    false, 12),
  ('dtrader',         'DTrader',         true,  13),
  ('tick_pulse',      'TickPulse',       true,  14),
  ('copy_trading',    'Copy Trading',    false, 15),
  ('calculator',      'Calculator',      true,  16),
  ('digits_analysis', 'Digits Analysis', true,  17),
  ('hybrid_bots',     'Hybrid Bots',     true,  18),
  ('trade_pulse',     'TradePulse',      false, 19)
) as p(page_key, label, enabled, sort_order)
where s.internal_name = 'traderspulse-main'
on conflict do nothing;
