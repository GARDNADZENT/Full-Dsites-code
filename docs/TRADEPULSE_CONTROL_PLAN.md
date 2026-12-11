# What dsite managing TradePulse actually means

Written after reading the deployed backend, the trader runtime's config path, and
the live database. This is the understanding to sign off on before more code.

## Correction: what I got wrong

Last time I said editing TradePulse content "needs a new write path through the
BFF". **That was wrong.** There is already a deployed Express backend with
create, update and delete routes for exactly that content:

| | |
|---|---|
| Vercel project | `dsites-backend` (`prj_2uDwIOWASixBI0Tbo9p14nZmcH7Y`) |
| Root directory | `new-user-interface-main/backend` |
| Latest production | `dpl_3BM2WnWQN6UAsGCXW79Wg36ZstHe`, READY, aliased `dsites-backend.vercel.app` |
| Data access | `SUPABASE_SERVICE_ROLE_KEY` present → uses Supabase REST, not `pg` |
| Git deploys | **disabled** (`gitProviderOptions.createDeployments: "disabled"`) — it deploys by hand |

Routes that already exist and work:

```
GET    /api/bot-ideas                 list every submitted idea
POST   /api/bot-ideas                 create
PUT    /api/bot-ideas/:id             edit name / strategy
DELETE /api/bot-ideas/:id             delete
GET    /api/bot-ideas/:id/xml         fetch the attached bot XML
POST   /api/bot-ideas/:id/bot-xml     attach XML + set developed_by
DELETE /api/bot-ideas/:id/bot-xml     detach the XML
GET    /api/best-bot-stats            list stats
POST   /api/best-bot-stats/:botId     write stats
GET    /api/scanner/signal            current scanner signal
POST   /api/scanner/signal            write a signal
```

I was looking at the wrong tables. `trader_journeys` / `trader_statuses` are the
*balance-tracker* feature, not bot content. Bot content lives in `bot_ideas` and
`bot_stats`, which the backend owns.

## How the three pieces connect today

```
                    ┌─────────────────────────┐
   you ──── admin ──►│  dsite (this panel)     │
   (Supabase JWT)   │  reads/writes config    │
                    │  tables directly, RLS   │
                    └───────────┬─────────────┘
                                │ supabase-js
                                ▼
┌──────────────────────────────────────────────────┐
│  Supabase  fanrhtqyjajhacrmrbfv                  │
│  config:  sites, site_settings, site_features,   │
│           site_pages, xml_bots, site_bots_manifest│
│  content: bot_ideas, bot_stats, scanner_signals  │
└──────────────▲───────────────────────▲───────────┘
               │ service-role key      │ anon, RLS, SELECT-only
               │                       │
┌──────────────┴────────┐   ┌──────────┴────────────┐
│  dsites-backend       │   │  trader app           │
│  /api/bot-ideas       │◄──┤  (runtime)            │
│  /api/best-bot-stats  │   │  fetch(API_BASE/…)    │
│  /api/scanner         │   │                       │
└───────────────────────┘   └───────────────────────┘
```

Two doors into the same database, and that is the awkward part: **config goes
through Supabase auth, content goes through an unauthenticated Express app.**

## "Remove bot / add bot" is three different things

Worth separating because they are different tables and different screens:

1. **Bots the trader can run** — `xml_bots` + `site_bots_manifest`. Uploaded XML
   files, listed in Bot Builder and Best Bots. *dsite can already do this; built
   and merged.*
2. **Bot Ideas** — `bot_ideas`. Proposals traders submit through the Bot Ideas
   pane: name, a 120-character-plus strategy description, a star rating derived
   from profits/losses. An idea becomes *runnable* when an operator attaches
   `bot_xml`, which sets `bot_xml_filename` and `developed_by`. **This is the
   screen that is missing**, and it is genuinely a dsite job: review the idea,
   attach the XML, approve it.
3. **Best Bots ranking** — `bot_stats`. Run counts and profit/loss that drive the
   Best Bots list. Currently written by whom? Nothing in the repo writes it, so
   it is probably manual or from a script. Worth asking.

All three are empty right now: `bot_ideas` 0 rows, `bot_stats` 0 rows.

## Layout: what is honest

The trader runtime supports 27 theme values: `sidebarBgColor`,
`sidebarTextColor`, `buttonPrimaryBg/Text`, `buttonSecondaryBg/Text`,
`cardBgColor`, `cardBorderColor`, `textPrimary`, `textSecondary`,
`successColor`, `errorColor`, `warningColor`, `fontFamily`, `borderRadius`,
`showHeaderLogo`, `showHeaderTitle`, `showFooter`, `showDisclaimer`,
`customCssVars`, plus the five I already built.

`public-site-config` emits **five** of them. So the remaining 22 only work if
passed through `customCssVars`, which is why the Branding tab says "escape hatch".

So: **"change the layout" is real, but dsite is currently wired for 5 of 27
knobs.** Wiring the rest is mechanical — extend the function's `theme` object,
extend the panel form — but it is not done, and I should not imply it is.

One thing that is *not* mechanical: **tab order.** The `site_pages` tab in dsite
writes `label`, `sort_order` and `enabled`, and the runtime declares a `pages`
field — but no trader code reads it. Tab order is a hardcoded array in
`new-user-interface-main/src/pages/main/main.tsx`. Today the Pages tab writes
data nobody consumes. Either the runtime learns to read it, or the tab should be
honest about what it does.

## The blocker that actually matters

**The backend has no authentication.** Every route is open. `GET /api/bot-ideas`
works for anyone; `DELETE /api/bot-ideas/:id` works for anyone. It is a
service-role database behind a public URL.

That is already true today and it is not caused by this work. But the moment dsite
starts calling it, it becomes the shape of the whole feature, so it has to be
decided first.

**My recommendation:** do not open the backend to the browser. Add a Supabase edge
function — say `manage-tradepulse-content` — that:

- verifies the caller is an admin (same check the other admin functions use),
- forwards to `dsites-backend` with a `PLATFORM_ADMIN_SECRET` header,
- adds `requireAdmin` middleware to the backend, which nothing in the trader's
  path needs.

Then dsite keeps one credential model — the Supabase session it already has — and
the service-role key never leaves the server side. Same pattern as the existing
`manage-site-deriv-apps` and `manage-platform-deriv` functions.

The alternative is faster: call `dsites-backend` from the panel with a shared
secret in a header. Fewer moving parts, one more secret in the browser bundle.
I do not recommend it, but it is a real option and it is your call.

## What I would build, in order

1. **`bot_ideas` screen** — the actual gap. List submitted ideas with their
   rating, open one, edit the name and description, attach or replace the XML,
   set `developed_by`, or delete. Uses the routes that already exist.
2. **Wire the remaining theme values** — extend `public-site-config`'s `theme`
   object and the Branding form to cover all 27, so layout is not limited to five
   colours. Requires redeploying the function (still on v7, and it predates
   `active_template_id`).
3. **Best Bots** — read and write `bot_stats` so the ranking is manageable rather
   than mysterious.
4. **Make the Pages tab honest** — either teach the runtime to read `site_pages`,
   or fold it into Tabs & Pages and say what it really controls.

## Question I cannot answer from the code

Who is *supposed* to write `bot_stats`, and who attaches XML to a submitted idea
today? The routes exist but nothing in either repo calls the write endpoints. If
that is currently a manual step you do outside the panel, step 1 and step 3 are
pure gain. If a script does it, I need to find it first or I will build a second
writer for the same rows.
