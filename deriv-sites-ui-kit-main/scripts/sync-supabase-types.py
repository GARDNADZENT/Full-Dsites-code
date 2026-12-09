#!/usr/bin/env python3
"""
Adds the three missing shapes to src/integrations/supabase/types.ts.

The file is hand-maintained and had drifted from the live database, which is
what the three standing typecheck errors were: sites was missing sixteen
columns, site_deriv_apps three, and site_commission_ledger was absent entirely,
so every query against the commission ledger was untyped.

Regenerating the whole file from the database is the right long-term answer, but
it also reformats every other table, which buries the change. This patches only
what is missing and leaves the rest byte-identical. Run it once; it is a
migration helper, not part of the app.
"""

import re
import sys
from pathlib import Path

TYPES = Path("src/integrations/supabase/types.ts")

# (column, ts type, nullable) — pulled from information_schema on the live
# project fanrhtqyjajhacrmrbfv.
MISSING = {
    "sites": [
        ("active_configuration_version", "number", True),
        ("active_template_id", "string", True),
        ("active_template_version", "string", True),
        ("configuration_status", "string", False),
        ("created_by_admin_id", "string", True),
        ("default_language", "string", False),
        ("deployment_disabled", "boolean", False),
        ("deriv_mode", "string", False),
        ("description", "string", True),
        ("internal_name", "string", True),
        ("organisation_id", "string", False),
        ("owner_deriv_loginid", "string", True),
        ("platform_deriv_app_id", "string", True),
        ("platform_fee_rate", "number", False),
        ("requested_markup_rate", "number", False),
        ("target_region", "string", True),
    ],
    "site_deriv_apps": [
        ("deriv_mode", "string", False),
        ("markup_percentage", "number", False),
        ("platform_deriv_app_id", "string", True),
    ],
}

LEDGER_COLUMNS = [
    ("id", "string", False),
    ("external_transaction_id", "string", False),
    ("deriv_app_id", "string", False),
    ("platform_deriv_app_id", "string", True),
    ("site_id", "string", True),
    ("organisation_id", "string", True),
    ("client_loginid", "string", True),
    ("contract_id", "string", True),
    ("currency", "string", False),
    ("gross_markup_amount", "number", False),
    ("applied_markup_rate", "number", True),
    ("platform_fee_rate", "number", False),
    ("superuser_fee_amount", "number", False),
    ("owner_net_amount", "number", False),
    ("attribution_status", "string", False),
    ("payout_status", "string", False),
    ("payout_reference", "string", True),
    ("paid_at", "string", True),
    ("traded_at", "string", False),
    ("raw_payload", "Json", False),
    ("synchronized_at", "string", False),
    ("is_simulated", "boolean", False),
    ("account_type", "string", False),
    ("markup_basis", "string", False),
]


def row_line(name, t, nullable):
    return f"          {name}: {t}{' | null' if nullable else ''}"


def insert_line(name, t, nullable):
    return f"          {name}?: {t}{' | null' if nullable else ''}"


def patch_table(src, table, columns):
    """
    Add missing columns to a table's Row/Insert/Update blocks.

    Line-based rather than one big regex: the blocks close differently depending
    on whether Relationships follows (Update ends with `}` before
    `Relationships:`) while Row/Insert end with `}`, and a single pattern that
    tried to span all three was too brittle to read.
    """
    lines = src.split("\n")
    try:
        table_at = next(i for i, ln in enumerate(lines) if ln == f"      {table}: {{")
    except StopIteration:
        raise SystemExit(f"table {table} not found")
    depth = 0
    table_end = len(lines)
    for i in range(table_at, len(lines)):
        depth += lines[i].count("{") - lines[i].count("}")
        if depth == 0 and i > table_at:
            table_end = i
            break

    # Work backwards so earlier insertions keep their line numbers valid.
    for block in ("Update", "Insert", "Row"):
        try:
            at = next(
                i for i in range(table_at, table_end) if lines[i].strip() == f"{block}: {{"
            )
        except StopIteration:
            raise SystemExit(f"{table}.{block} not found")
        close = next(i for i in range(at + 1, table_end) if lines[i].strip() == "}")
        existing = {
            lines[i].strip().split(":")[0].rstrip("?")
            for i in range(at + 1, close)
            if lines[i].strip()
        }
        maker = row_line if block == "Row" else insert_line
        added = [maker(n, t, nl) for n, t, nl in columns if n not in existing]
        if not added:
            continue
        merged = sorted(
            [ln for ln in lines[at + 1:close] if ln.strip()] + added,
            key=lambda ln: ln.strip().split(":")[0].rstrip("?"),
        )
        lines[at + 1:close] = merged

    return "\n".join(lines)


def main():
    src = TYPES.read_text()
    for table, columns in MISSING.items():
        src = patch_table(src, table, columns)

    if "\n      site_commission_ledger: {" not in src:
        rows = "\n".join(row_line(*c) for c in sorted(LEDGER_COLUMNS, key=lambda c: c[0]))
        inserts = "\n".join(insert_line(*c) for c in sorted(LEDGER_COLUMNS, key=lambda c: c[0]))
        block = f"""      site_commission_ledger: {{
        Row: {{
{rows}
        }}
        Insert: {{
{inserts}
        }}
        Update: {{
{inserts}
        }}
        Relationships: [
          {{
            foreignKeyName: "site_commission_ledger_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          }},
        ]
      }}
"""
        anchor = "\n      site_domains: {"
        if anchor not in src:
            raise SystemExit("could not find an insertion point")
        src = src.replace(anchor, "\n" + block + anchor, 1)

    TYPES.write_text(src)
    print("patched sites, site_deriv_apps and added site_commission_ledger")


if __name__ == "__main__":
    sys.exit(main())
