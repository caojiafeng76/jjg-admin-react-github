import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

function migration(name: string) {
  return readFileSync(`supabase/migrations/${name}.sql`, 'utf8').replaceAll('\r', '')
}

const sql = migration('20261217130000_split_order_status_model_filters')
const [base, stock] = sql.split('create function public.get_order_status_dashboard_with_stock(')

describe('订单现状型号筛选迁移', () => {
  it('两组独立的关键词做包含匹配，通配符按字面转义，两组条件取交集', () => {
    for (const [name, column, parameter] of [
      ['model', 'product_model', '$7'],
      ['customer_model', 'customer_model', '$10'],
    ]) {
      const normalize = base.split(`v_${name}_keywords text[] :=`)[1].split(';')[0]
      expect(normalize).toContain(`unnest(coalesce(p_${name}_keywords, array[]::text[]))`)
      expect(normalize).toContain(String.raw`replace(replace(replace(btrim(keyword), '\', '\\'), '%', '\%'), '_', '\_')`)
      const condition = base.split(`if cardinality(v_${name}_keywords) > 0 then`)[1].split('end if;')[0]
      expect(condition).toContain(`unnest(${parameter}) as keyword where so.${column} ilike ''%'' || keyword || ''%''`)
      expect(condition).not.toMatch(/\bor\b/i)
    }
    expect(base).toContain('array_to_string(v_where_clauses, \' and \')')
    expect(base.replace(/\s+/g, ' ')).toContain('v_material_code, v_model_keywords, v_order_date, v_customer, v_customer_model_keywords;')
  })

  it('筛选在分页、汇总前完成，保留原聚合和库存计算', () => {
    const previous = migration('20261211090000_optimize_dashboard_and_attendance_algorithms')
    const previousStock = migration('20261216150000_workshop_stock_to_project').split('function public.get_order_status_dashboard_with_stock(')[1]
    expect(base.split('$q$')[1]).toBe(previous.split('$q$')[1])
    expect(stock).toContain('p_material_code, p_model_keywords, p_order_date, p_customer, p_customer_model_keywords')
    expect(stock.split('$$')[1].replace(', p_customer_model_keywords', '')).toBe(previousStock.split('$$')[1])
  })

  it('两个入口均替换旧签名且保持调用者权限，不给匿名访问', () => {
    const signature = 'integer, integer, text, text, text, text, text[], text, text'
    for (const name of ['get_order_status_dashboard_v2', 'get_order_status_dashboard_with_stock']) {
      expect(sql).toContain(`drop function public.${name}(${signature});`)
      expect(sql.split(`create function public.${name}(`)[1].split('returns jsonb')[0]).toContain('p_customer_model_keywords text[] default null')
      expect(sql).toContain(`revoke all on function public.${name}(${signature}, text[]) from public, anon;`)
      expect(sql).toContain(`grant execute on function public.${name}(${signature}, text[]) to authenticated, service_role;`)
    }
    expect(sql).not.toMatch(/security definer/i)
    expect(stock).toContain('public.current_user_has_permission(\'page:production-scheduling\')')
  })
})
