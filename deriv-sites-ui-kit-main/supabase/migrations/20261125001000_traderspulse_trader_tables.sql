-- Tables the TradersPulse tabs need that this platform does not have yet.
--
-- The ported tabs read and write five tables TradersPulse created for its own
-- Supabase project (zvbeggqktvkwvpupjgfk): journeys, journey_days, statuses,
-- contract_snapshots and app_sessions. Only the first three have live
-- consumers:
--
--   journeys / journey_days  -> TradersPulse tab (the cycle planner)
--   statuses                 -> trader connection heartbeat (login/logout)
--   contract_snapshots       -> declared in the client types, never queried
--   app_sessions             -> session store for their Express BFF, unused
--                               by the static build
--
-- Deliberately NOT copied from their migration: they enable RLS and grant
-- `using (true)` to anon, keyed by a bare Deriv loginid. In this platform a
-- loginid is not a unique trader -- the same Deriv account can be signed in at
-- two tenants, and a loginid-only table would let either tenant read the
-- other's data. Every table here is therefore scoped by site_id and readable
-- only through membership, matching site_trader_attributions and
-- site_commission_ledger.
--
-- Writes are server-side only. Our tenant runtime has no Supabase client at all
-- (it talks to the deriv-* BFF), so nothing in the browser needs INSERT/UPDATE
-- here. The BFF uses the service role, which bypasses RLS, and stamps site_id
-- from the trader session cookie rather than from anything the client sends.

-- ---------------------------------------------------------------------------
-- journeys: one planning cycle per trader, per site
-- ---------------------------------------------------------------------------
create table if not exists public.trader_journeys (
    id uuid primary key default gen_random_uuid(),
    site_id uuid not null references public.sites (id) on delete cascade,
    organisation_id uuid not null references public.organisations (id) on delete cascade,
    loginid text not null,
    account_type text not null default 'demo',
    initial_balance numeric not null default 0,
    daily_target_pct numeric not null default 5,
    cycle_length_days integer not null default 30,
    start_date date not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    -- A trader has one live cycle per site; the same loginid at another tenant
    -- is a different row and cannot collide.
    constraint trader_journeys_site_loginid_key unique (site_id, loginid),
    constraint trader_journeys_cycle_days_check check (cycle_length_days between 1 and 365),
    constraint trader_journeys_target_check check (daily_target_pct >= 0 and daily_target_pct <= 100)
);

comment on table public.trader_journeys is
    'Per-trader planning cycle shown by the TradersPulse tab. Scoped by site so the same Deriv loginid at two tenants stays separate.';

-- ---------------------------------------------------------------------------
-- journey_days: the expected balance band for each day of a cycle
-- ---------------------------------------------------------------------------
create table if not exists public.trader_journey_days (
    id uuid primary key default gen_random_uuid(),
    journey_id uuid not null references public.trader_journeys (id) on delete cascade,
    day_number integer not null,
    day_date date not null,
    expected_start numeric not null,
    expected_end numeric not null,
    actual_balance numeric,
    status text not null default 'pending',
    created_at timestamptz not null default now(),
    constraint trader_journey_days_unique unique (journey_id, day_number),
    constraint trader_journey_days_day_check check (day_number > 0),
    -- TradersPulse shipped both 'completed' and 'complete', and its own later
    -- migration widened this constraint to allow all five. Accept the union so
    -- rows written by either code path stay valid.
    constraint trader_journey_days_status_check check (
        status = any (array['pending', 'completed', 'complete', 'missed', 'behind'])
    )
);

comment on table public.trader_journey_days is
    'Daily expected-balance band for a trader_journeys cycle.';

-- ---------------------------------------------------------------------------
-- trader_statuses: connection heartbeat, replacing their `statuses` table
-- ---------------------------------------------------------------------------
create table if not exists public.trader_statuses (
    id uuid primary key default gen_random_uuid(),
    site_id uuid not null references public.sites (id) on delete cascade,
    organisation_id uuid not null references public.organisations (id) on delete cascade,
    loginid text not null,
    status text not null,
    details jsonb not null default '{}'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint trader_statuses_status_check check (
        status = any (array['connected', 'disconnected', 'error'])
    )
);

comment on table public.trader_statuses is
    'Trader connection heartbeat written on Deriv login/logout. One row per site and loginid.';

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index if not exists trader_journeys_org_idx on public.trader_journeys (organisation_id);
create index if not exists trader_journeys_site_idx on public.trader_journeys (site_id);
create index if not exists trader_journey_days_journey_idx on public.trader_journey_days (journey_id, day_number);
create index if not exists trader_statuses_site_idx on public.trader_statuses (site_id);
create index if not exists trader_statuses_updated_idx on public.trader_statuses (updated_at desc);
-- Heartbeats are upserted by (site, loginid); a unique index makes that a single
-- statement instead of a read-then-write race between two browser tabs.
create unique index if not exists trader_statuses_site_loginid_key
    on public.trader_statuses (site_id, loginid);

-- ---------------------------------------------------------------------------
-- Row level security: read through membership, write through the BFF only
-- ---------------------------------------------------------------------------
alter table public.trader_journeys enable row level security;
alter table public.trader_journey_days enable row level security;
alter table public.trader_statuses enable row level security;

drop policy if exists "Members view trader journeys" on public.trader_journeys;
create policy "Members view trader journeys" on public.trader_journeys
    for select to authenticated
    using (
        is_organisation_member(organisation_id, auth.uid())
        or has_platform_permission(auth.uid(), 'finance.read')
    );

drop policy if exists "Members view trader journey days" on public.trader_journey_days;
create policy "Members view trader journey days" on public.trader_journey_days
    for select to authenticated
    using (
        exists (
            select 1 from public.trader_journeys j
            where j.id = trader_journey_days.journey_id
              and (
                  is_organisation_member(j.organisation_id, auth.uid())
                  or has_platform_permission(auth.uid(), 'finance.read')
              )
        )
    );

drop policy if exists "Members view trader statuses" on public.trader_statuses;
create policy "Members view trader statuses" on public.trader_statuses
    for select to authenticated
    using (
        is_organisation_member(organisation_id, auth.uid())
        or has_platform_permission(auth.uid(), 'finance.read')
    );

-- No INSERT/UPDATE/DELETE policies on purpose: browser clients cannot write,
-- and the service-role BFF bypasses RLS. If a later feature needs a trader to
-- write its own journey, add a policy that proves site ownership through
-- trader_sessions rather than trusting a client-supplied site_id.

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.trader_journeys_touch()
returns trigger
language plpgsql
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

create or replace function public.trader_statuses_touch()
returns trigger
language plpgsql
as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

drop trigger if exists trader_journeys_touch on public.trader_journeys;
create trigger trader_journeys_touch
    before update on public.trader_journeys
    for each row execute function public.trader_journeys_touch();

drop trigger if exists trader_statuses_touch on public.trader_statuses;
create trigger trader_statuses_touch
    before update on public.trader_statuses
    for each row execute function public.trader_statuses_touch();
