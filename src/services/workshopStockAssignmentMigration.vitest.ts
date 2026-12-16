import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const sql = readFileSync('supabase/migrations/20261216150000_workshop_stock_to_project.sql', 'utf8')
  .replace(/--.*$/gm, '')
  .replace(/\s+/g, ' ')

function definition(name: string) {
  return sql.split(`function ${name}(`)[1].split('$$;')[0]
}

describe('成品调至项目迁移契约', () => {
  it('限制普通出库伪造项目，保护目标和操作员，写入、查询和删除共用三项权限', () => {
    const access = definition('private.can_assign_workshop_stock')
    expect(access).toContain('auth.uid() is not null and not public.current_user_is_viewer()')
    expect(access).toContain('public.is_admin() or')
    for (const key of ['workshop-misc-materials-inventory', 'workshop-misc-materials-stock-out', 'production-scheduling']) {
      expect(access).toContain(`public.current_user_has_permission('page:${key}')`)
    }
    for (const name of ['public.get_workshop_stock_targets', 'private.assign_workshop_stock_to_order', 'private.protect_workshop_stock_target']) {
      expect(definition(name)).toContain('if private.can_assign_workshop_stock() is not true')
    }
    expect(sql).toContain('as restrictive for insert to authenticated, anon with check (target_order_id is null)')
    expect(sql).toContain('before update of target_order_id, target_project_no, assigned_by or delete')
    expect(sql).toContain('assigned_by is not null and finished_quantity > 0 and raw_material_quantity = 0 and semi_finished_quantity = 0')
    expect(definition('public.assign_workshop_stock_to_order')).toContain('security invoker')
    expect(sql).toContain('revoke all on function public.assign_workshop_stock_to_order(uuid, timestamptz, uuid, text, numeric) from public, anon, authenticated')
    expect(sql).toContain('grant execute on function public.assign_workshop_stock_to_order(uuid, timestamptz, uuid, text, numeric) to authenticated')
  })

  it('列表与提交共用三项匹配，锁定后核对库存版本，单张出库凭证驱动原触发器', () => {
    const match = definition('private.workshop_stock_matches_order')
    expect(match).toContain('p_order.status = \'生产中\'')
    expect(match).toContain('btrim(p_order.product_model) = btrim(p_inventory.model)')
    expect(match).toContain('coalesce(btrim(p_order.customer_model), \'\') = btrim(p_inventory.customer_model)')
    expect(match).toContain('btrim(p_inventory.specification)::numeric = p_order.length_mm')
    expect(definition('public.get_workshop_stock_targets')).toContain('private.workshop_stock_matches_order(v_inventory, so)')
    const assign = definition('private.assign_workshop_stock_to_order')
    const steps = [
      'p_quantity <> trunc(p_quantity)',
      'where id = p_order_id for update',
      'v_order.project_no is distinct from p_project_no',
      'where id = p_inventory_id for update',
      'v_inventory.updated_at is distinct from p_inventory_updated_at',
      'private.workshop_stock_matches_order(v_inventory, v_order) is not true',
      'v_inventory.finished_quantity < p_quantity',
      'insert into public.workshop_misc_materials_stock_out',
    ].map(step => assign.indexOf(step))
    expect(steps.every((index, i) => index >= 0 && (!i || index > steps[i - 1]))).toBe(true)
    expect(assign.match(/insert into /g)).toHaveLength(1)
    expect(assign).not.toMatch(/update public\.|insert into public\.material_transfers/)
    expect(assign).toContain('v_inventory.id, p_quantity::integer, v_order.id, v_order.project_no, auth.uid()')
  })

  it('看板独立返回累计量；转回、撤销共用含结余的净转入并检查可退库存', () => {
    const movements = definition('private.workshop_order_stock_movements')
    expect(movements).toContain('s.source_order_id = so.id')
    expect(movements).toContain('s.target_order_id = so.id')
    expect(definition('public.get_order_status_dashboard_with_stock')).toContain('\'converted\', t.converted, \'surplus\', t.surplus')
    expect(definition('private.workshop_order_stock_totals')).toContain('m.net_transfer + m.surplus, m.converted')
    const cancel = definition('private.protect_workshop_stock_target')
    expect(cancel).toContain('if old.target_order_id is null then return old')
    expect(cancel).toContain('where id = old.target_order_id for update')
    expect(cancel).toContain('t.net_transfer + private.workshop_order_production_balance(v_order) - t.converted')
    expect(cancel).toContain('if v_balance is null or v_balance < old.finished_quantity')
  })
})
