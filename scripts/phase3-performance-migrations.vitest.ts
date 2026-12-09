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

describe('Phase 3 performance migrations contracts', () => {
  it('Migration A wraps helper auth calls, rewrites policies to InitPlan, secures views, and exposes batch RPCs', () => {
    const raw = loadMigrationBySuffix('_optimize_rls_initplan.sql')
    const sql = compactSql(raw)

    // Helper functions wrap auth.uid() and keep Aliyun FC p_key parameter compatibility
    expect(sql).toMatch(
      /create or replace function public\.current_user_has_permission\(p_key text\) returns boolean[\s\S]*?e\.auth_user_id = \(select auth\.uid\(\)\)/i,
    )
    for (const fn of [
      'is_admin',
      'current_employee_id',
      'is_team_leader',
      'is_precision_cutting_admin',
      'get_my_permissions',
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `create or replace function public\\.${fn}\\(\\)\\s+returns[\\s\\S]*?auth\\.uid\\(\\)[\\s\\S]*?\\$function\\$;`,
          'i',
        ),
      )
      expect(sql).not.toMatch(
        new RegExp(
          `create or replace function public\\.${fn}\\(\\)\\s+returns[\\s\\S]*?=\\s*auth\\.uid\\(\\)[\\s\\S]*?\\$function\\$;`,
          'i',
        ),
      )
    }

    // All create policy statements must avoid unwrapped auth/helper calls
    const createPolicies = raw.match(/create policy [\s\S]*?;/gi) ?? []
    expect(createPolicies).toHaveLength(152)

    const authCallPattern
      = /\b(?:auth\.(?:uid|role|jwt)\(\)|(?:public\.)?(?:is_admin|current_employee_id|is_team_leader|is_precision_cutting_admin|current_user_has_permission)\()/gi
    for (const policyStmt of createPolicies) {
      for (const match of policyStmt.matchAll(authCallPattern)) {
        const prefix = policyStmt.slice(0, match.index)
        expect(prefix, policyStmt).toMatch(/\(\s*select\s+$/i)
      }
    }

    // Tightened sales_orders role scope
    expect(sql).toMatch(
      /create policy "Sales orders authenticated rw" on public\."sales_orders" as permissive for all to authenticated/i,
    )

    // Summary & option views use security_invoker = true and revoke anon
    for (const viewName of [
      'v_sales_order_project_options',
      'v_production_quantity_by_project',
      'v_material_transfer_summary_by_project',
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `create or replace view public\\.${viewName}\\s+with \\(security_invoker = true\\) as`,
          'i',
        ),
      )
      expect(sql).toMatch(
        new RegExp(
          `revoke all on table public\\.${viewName} from public, anon;\\s*grant select on table public\\.${viewName} to authenticated, service_role;`,
          'i',
        ),
      )
    }

    // Batch summary RPCs have strict gates & grants
    expect(sql).toMatch(
      /create or replace function public\.get_production_quantities_by_projects\([\s\S]*?page:order-scheduling[\s\S]*?page:production-scheduling[\s\S]*?page:production-order/i,
    )
    expect(sql).toMatch(
      /create or replace function public\.get_material_transfer_summaries_by_projects\([\s\S]*?page:order-scheduling[\s\S]*?page:workshop-order-production[\s\S]*?page:workshop-order-closed[\s\S]*?page:material-transfer/i,
    )
    expect(sql).toMatch(
      /revoke all on function public\.get_production_quantities_by_projects\(text\[\]\) from public, anon;/i,
    )
    expect(sql).toMatch(
      /revoke all on function public\.get_material_transfer_summaries_by_projects\(text\[\]\) from public, anon;/i,
    )
  })

  it('Migration B adds parameterized reporting & aggregation RPCs with permission gates and hardened attendance stats', () => {
    const sql = compactSql(
      loadMigrationBySuffix('_optimize_reporting_views_and_attendance_rpc.sql'),
    )

    const requiredFunctions = [
      'get_machine_runtime_items_page\\(date, date, text, text, text, uuid, integer, integer\\)',
      'get_machine_runtime_summary\\(date, date, text, text, text\\)',
      'get_attendance_details_page\\(text, date, date, integer, integer\\)',
      'get_attendance_shift_stats\\(date, date, text\\)',
      'get_attendance_late_early_stats\\(date, date, text\\)',
      'get_jintan_parts_inventory_status_summary\\(text, text, text, text, text, text, text\\)',
      'get_material_transfer_quantity_stats\\(uuid\\[\\], boolean, timestamptz, timestamptz, text\\[\\], text\\[\\], text\\[\\], numeric\\[\\], uuid, text, text, boolean\\)',
      'get_precision_cutting_transfer_quantity_stats\\(uuid\\[\\], boolean, timestamptz, timestamptz, text, text, text, text, text, boolean\\)',
      'get_precision_finishing_cutting_quantity_stats\\(uuid\\[\\], boolean, timestamptz, timestamptz, text, text, uuid, text, text, boolean\\)',
    ]

    for (const sig of requiredFunctions) {
      expect(sql).toMatch(
        new RegExp(
          `revoke all on function public\\.${sig} from public, anon;\\s*grant execute on function public\\.${sig} to authenticated, service_role;`,
          'i',
        ),
      )
    }

    // Attendance late/early stats now enforce permissions and constrain next_morning CTE
    expect(sql).toMatch(
      /create or replace function public\.get_attendance_late_early_stats[\s\S]*?page:attendance-detail[\s\S]*?next_morning as \([\s\S]*?ad\.date >= \(p_start_date \+ 1\)[\s\S]*?ad\.date <= \(p_end_date \+ 1\)[\s\S]*?ad\.name ilike/i,
    )
    expect(sql).toMatch(
      /create or replace function public\.get_attendance_shift_stats[\s\S]*?page:attendance-detail[\s\S]*?page:attendance-summary/i,
    )
    // All Migration B functions pin empty search_path
    expect(sql.match(/security definer set search_path = ''/gi)).toHaveLength(9)
  })

  it('Migration C installs pg_trgm, all 6 FK indexes, GIN trigram indexes, and process_standards.is_zero_standard without invalid tables', () => {
    const sql = compactSql(
      loadMigrationBySuffix('_add_trgm_fk_and_composite_indexes.sql'),
    )

    expect(sql).toMatch(/create extension if not exists pg_trgm schema extensions;/i)
    expect(sql).not.toMatch(/\bpublic\.notifications\b/i)

    for (const fkIndex of [
      'idx_precision_finishing_cuttings_operator_employee_id',
      'idx_production_order_items_machine_equipment_id',
      'idx_role_permissions_permission_id',
      'idx_syney_po_items_po_id',
      'idx_syney_store_report_items_no',
      'idx_user_permission_overrides_permission_id',
    ]) {
      expect(sql).toContain(fkIndex)
    }

    expect(sql).toMatch(
      /alter table public\.process_standards add column if not exists is_zero_standard boolean generated always as/i,
    )
    expect(sql).toContain('extensions.gin_trgm_ops')
  })

  it('Migration D optimizes dashboard & packaging RPCs and replaces full-table distinct/summary loops', () => {
    const sql = compactSql(
      loadMigrationBySuffix('_optimize_dashboard_packaging_and_distinct_rpcs.sql'),
    )

    // Dashboard v2 should no longer materialize the full order_status_dashboard_order_summaries view
    expect(sql).toMatch(
      /create or replace function public\.get_order_status_dashboard_v2\(/i,
    )
    expect(sql).not.toContain('order_status_dashboard_order_summaries')
    expect(sql).toMatch(/base_sales_orders as \(/i)
    expect(sql).toMatch(/'packagingRows',\s*\(select rows from packaging_rows_cte\)/i)

    // Packaging batches pre-filters candidate_batches
    expect(sql).toMatch(/candidate_batches as \(/i)
    expect(sql).toMatch(/scoped_work_orders as \(/i)

    // Summary & distinct RPCs revoke public/anon
    for (const sig of [
      'get_order_status_dashboard_v2\\(integer, integer, text, text, text, text, text\\[\\], text, text\\)',
      'get_packaging_work_order_batches\\(integer, integer, text, date, date, uuid\\)',
      'get_tooling_monthly_summary\\(text\\)',
      'get_material_transfer_filter_options\\(\\)',
      'get_production_daily_report_product_models\\(\\)',
      'get_process_standard_models\\(\\)',
    ]) {
      expect(sql).toMatch(
        new RegExp(
          `revoke all on function public\\.${sig} from public, anon;\\s*grant execute on function public\\.${sig} to authenticated, service_role;`,
          'i',
        ),
      )
    }

    // Tooling monthly summary enforces Asia/Shanghai boundary parity & permission check
    expect(sql).toMatch(/at time zone 'Asia\/Shanghai'/i)
    expect(sql).toMatch(/page:tooling-data/i)
  })

  it('Migration E materializes dashboard CTEs and splits machine runtime count from top-N heapsort', () => {
    const sql = compactSql(
      loadMigrationBySuffix(
        '_materialize_dashboard_and_machine_runtime_cte.sql',
      ),
    )

    expect(sql).toMatch(/base_sales_orders as materialized \(/i)
    expect(sql).toMatch(/filtered_orders as materialized \(/i)
    expect(sql).toMatch(/paged_orders as materialized \(/i)
    expect(sql).toMatch(/select count\(\*\)::bigint into v_total/i)
    expect(sql).toMatch(
      /revoke all on function public\.get_machine_runtime_items_page\(date, date, text, text, text, uuid, integer, integer\) from public, anon;/i,
    )
  })

  it('Migration F uses parameterized EXECUTE ... USING in get_order_status_dashboard_v2 to eliminate nested-loop selectivity underestimates', () => {
    const sql = compactSql(
      loadMigrationBySuffix('_fix_dashboard_nested_loop_plan.sql'),
    )

    expect(sql).toMatch(/language plpgsql stable set search_path = ''/i)
    expect(sql).toMatch(/execute v_sql into v_result using/i)
    expect(sql).toMatch(/base_sales_orders as materialized \(/i)
    expect(sql).toMatch(
      /revoke all on function public\.get_order_status_dashboard_v2\(integer, integer, text, text, text, text, text\[\], text, text\) from public, anon;/i,
    )
  })
})
