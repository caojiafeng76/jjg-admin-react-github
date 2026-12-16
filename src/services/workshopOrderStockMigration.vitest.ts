import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const sql = readFileSync('supabase/migrations/20261216090000_order_stock_conversion.sql', 'utf8')
  .replace(/--.*$/gm, '')
  .replace(/\s+/g, ' ')
const convert = sql.split('create function private.convert_workshop_order_stock')[1].split('$$;')[0]

describe('订单现状转库存料迁移契约', () => {
  it('只提供受保护的转换入口，普通入库和改备注不能伪造来源', () => {
    expect(sql).toContain('as restrictive for insert to authenticated, anon with check (source_order_id is null)')
    expect(sql).toContain('before update of source_order_id, source_project_no, converted_by')
    expect(sql).toContain('revoke all on function public.convert_workshop_order_stock(uuid, jsonb) from public, anon, authenticated')
    expect(sql).toContain('grant execute on function public.convert_workshop_order_stock(uuid, jsonb) to authenticated')
    expect(convert).toContain('security definer set search_path = \'\'')
    expect(convert).toContain('auth.uid() is null or public.current_user_is_viewer()')
    expect(convert).toContain('public.current_user_has_permission(\'page:production-scheduling\') and public.current_user_has_permission(\'page:workshop-misc-materials-stock-in\')')
  })

  it('先锁定订单再重算快照，只能全额转入且必须有正长度', () => {
    const lock = convert.indexOf('where id = p_order_id for update')
    const balance = convert.indexOf('t.net_transfer + private.workshop_order_production_balance(v_order) - t.converted')
    const check = convert.indexOf('p_expected is distinct from jsonb_build_object')
    expect(lock).toBeGreaterThan(0)
    expect(balance).toBeGreaterThan(lock)
    expect(check).toBeGreaterThan(balance)
    expect(convert.indexOf('insert into public.workshop_misc_materials_data')).toBeGreaterThan(check)
    expect(convert).toContain('v_order.length_mm is null or v_order.length_mm <= 0')
    expect(convert).toContain('v_qty is null or v_qty <= 0')
    expect(convert).toContain('\'quantity\', v_qty, \'converted\', v_converted')
  })

  it('四项精确复用资料，单笔成品入库，撤回后按剩余流水扣减', () => {
    expect(convert).toContain('values (v_model, v_customer_model, v_spec, \'成品\') on conflict (model, customer_model, specification, category) do nothing')
    expect(convert).toContain('v_customer_model := coalesce(btrim(v_order.customer_model), \'\')')
    expect(convert).toContain('v_spec := trim_scale(v_order.length_mm)::text')
    expect(convert.match(/insert into public\.workshop_misc_materials_stock_in/g)).toHaveLength(1)
    expect(convert).toContain('v_inventory_id, v_qty::integer, v_order.id, v_order.project_no, auth.uid()')
    expect(convert).not.toMatch(/update public\.|insert into public\.material_transfers/)
    expect(sql).toContain('sum(s.finished_quantity) from public.workshop_misc_materials_stock_in s where s.source_project_no = so.project_no')
  })
})
