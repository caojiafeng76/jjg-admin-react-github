import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const MIGRATIONS_DIR = resolve(process.cwd(), 'supabase/migrations')

function loadMigrationBySuffix(suffix: string): string {
  const matches = readdirSync(MIGRATIONS_DIR).filter(file =>
    file.endsWith(suffix),
  )
  expect(matches, `Expected 1 migration ending with ${suffix}`).toHaveLength(1)
  return readFileSync(resolve(MIGRATIONS_DIR, matches[0]), 'utf8')
}

function compactSql(sql: string): string {
  return sql.replace(/--.*$/gm, ' ').replace(/\s+/g, ' ').trim()
}

describe('Stage 6 database algorithm & index migrations contracts', () => {
  it('Migration 1 refactors dashboard v2 and attendance RPCs safely', () => {
    const sql = compactSql(
      loadMigrationBySuffix('_optimize_dashboard_and_attendance_algorithms.sql'),
    )

    // Dashboard v2 secondary slimming & wildcard escaping
    expect(sql).toMatch(/paged_project_nos as materialized \(/i)
    expect(sql).not.toMatch(/\bprecision_cutting_summary\b/i)
    expect(sql).not.toMatch(/\bextrusion_summary\b/i)
    expect(sql).toMatch(/os\.transfer_quantity >= os\.order_quantity::numeric/i)
    expect(sql).toMatch(/escape ''\\''/i)
    expect(sql).toMatch(
      /revoke all on function public\.get_order_status_dashboard_v2\(integer, integer, text, text, text, text, text\[\], text, text\) from public, anon;\s*grant execute on function public\.get_order_status_dashboard_v2\(integer, integer, text, text, text, text, text\[\], text, text\) to authenticated, service_role;/i,
    )

    // Attendance 3 RPCs: fixed search_path, InitPlan auth checks, 12:00 split, continuous checkout, work_hours > 0
    expect(sql).toMatch(/b\.work_hours is not null and b\.work_hours > 0/i)
    expect(sql).toMatch(/evening_first_punch/i)
    expect(sql).toMatch(/night_checkout_ts/i)
    for (const sig of [
      'get_attendance_details_page\\(text, date, date, integer, integer\\)',
      'get_attendance_shift_stats\\(date, date, text\\)',
      'get_attendance_late_early_stats\\(date, date, text\\)',
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `revoke all on function public\\.${sig} from public, anon;\\s*grant execute on function public\\.${sig} to authenticated, service_role;`,
          'i',
        ),
      )
    }
  })

  it('Migration 2 adds pushdown/blocker/permission RPCs and optimizes syney & packaging RPCs', () => {
    const sql = compactSql(
      loadMigrationBySuffix('_pushdown_scheduling_blockers_and_distinct_rpcs.sql'),
    )

    expect(sql).toMatch(/so\.project_no ~ ''\^\[0-9\]\{6\}''/i)
    expect(sql).toMatch(/create index if not exists idx_syney_pos_no on public\."syney-pos" \("No"\)/i)
    expect(sql).toMatch(/v_existing_so_nos/i)
    expect(sql).toMatch(/group by grouping sets/i)
    expect(sql).toMatch(/regexp_split_to_array/i)
    expect(sql).toMatch(/inner join public\.production_orders as po/i)
    expect(sql).toMatch(/inner join public\.machine_equipment_maintenances as me/i)
    expect(sql).toMatch(/pg_advisory_xact_lock/i)

    for (const sig of [
      'get_production_scheduling_orders_page\\(integer, integer, text, text, text\\[\\], text\\[\\], text\\[\\], text, numeric\\[\\], date, date, date, date\\)',
      'get_production_scheduling_length_options\\(\\)',
      'get_workshop_order_delete_blockers\\(text\\[\\]\\)',
      'get_material_transfer_filter_options\\(\\)',
      'get_packaging_work_order_batches\\(integer, integer, text, date, date, uuid\\)',
      'get_machine_runtime_items_page\\(date, date, text, text, text, uuid, integer, integer\\)',
      'get_machine_runtime_summary\\(date, date, text, text, text\\)',
      'get_my_permissions\\(\\)',
      'set_role_permissions\\(text, uuid\\[\\]\\)',
      'set_user_permission_overrides\\(uuid, jsonb\\)',
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `revoke all on function public\\.${sig} from public, anon;\\s*grant execute on function public\\.${sig} to authenticated, service_role;`,
          'i',
        ),
      )
    }
  })

  it('Migration 3 adds covering indexes, statement triggers, tooling adjustments, and secure summary RPC', () => {
    const raw = loadMigrationBySuffix(
      '_optimize_inventory_reports_and_pending_triggers.sql',
    )
    const sql = compactSql(raw)

    // 13 covering indexes across jintan / syney_materials / workshop_misc stock & adjustments + tooling partial covering indexes
    expect(sql).toContain('idx_jintan_parts_stock_in_created_cover')
    expect(sql).toContain('idx_jintan_inventory_adjustments_created_cover')
    expect(sql).toContain('idx_syney_materials_stock_in_created_cover')
    expect(sql).toContain('idx_workshop_misc_materials_stock_out_created_cover')
    expect(sql).toContain('idx_tooling_stock_in_audited_created_cover')
    expect(sql).toContain('idx_tooling_stock_out_audited_date_cover')

    // Per-category pre-aggregation (no 7-way movements union)
    expect(sql).not.toMatch(/\bfrom movements\b/i)

    // Statement-level transition triggers for Tooling & Youmai
    expect(sql).toMatch(/referencing new table as new_rows for each statement/i)
    expect(sql).toMatch(/referencing old table as old_rows new table as new_rows for each statement/i)
    expect(sql).toMatch(/referencing old table as old_rows for each statement/i)
    expect(sql).toMatch(/is distinct from \( excluded\.tool_code/i)
    expect(sql).toMatch(/is distinct from \( excluded\.material_code/i)

    // New tooling_inventory_adjustments table with RLS enabled + InitPlan policy
    expect(sql).toMatch(/create table if not exists public\.tooling_inventory_adjustments/i)
    expect(sql).toMatch(/alter table public\.tooling_inventory_adjustments enable row level security/i)
    expect(sql).toMatch(/create policy "Tooling inventory adjustments select"[\s\S]*?\(select public\.is_admin\(\)\)/i)
    expect(sql).toMatch(/create or replace function public\.get_tooling_monthly_summary\(p_month text\)[\s\S]*?security definer[\s\S]*?set search_path = ''[\s\S]*?later_adjust/i)
  })
})
