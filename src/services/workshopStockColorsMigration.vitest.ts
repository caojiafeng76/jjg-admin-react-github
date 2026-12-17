import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const sql = readFileSync('supabase/migrations/20261217140000_workshop_stock_colors.sql', 'utf8')
  .replace(/--.*$/gm, '')
  .replace(/\s+/g, ' ')
const convert = sql.split('function private.convert_workshop_order_stock')[1].split('$$;')[0]

describe('车间杂项颜色及三类转入迁移', () => {
  it('五列同值复用资料，空颜色独立，资料和库存颜色不能分离', () => {
    expect(sql.match(/add column color_name text not null default ''/g)).toHaveLength(5)
    const identity = '(model, customer_model, specification, category, color_name)'
    expect(sql).toContain(`unique ${identity}`)
    expect(sql).toContain('foreign key (material_data_id, color_name) references public.workshop_misc_materials_data(id, color_name) on update cascade on delete cascade')
    expect(convert).toContain(`on conflict ${identity} do nothing`)
    expect(convert).toContain(`${identity} = (v_model, v_customer_model, v_spec, v_stage, v_color) for update`)
  })

  it('保留权限和订单锁，先核对原色与余量，再使用独立的入库颜色', () => {
    expect(convert).toContain('auth.uid() is null or public.current_user_is_viewer()')
    expect(convert).toContain('public.current_user_has_permission(\'page:production-scheduling\') and public.current_user_has_permission(\'page:workshop-misc-materials-stock-in\')')
    expect(convert).toContain('v_color text := btrim(p_expected ->> \'color\')')
    expect(convert).toContain('jsonb_typeof(p_expected -> \'color\') is distinct from \'string\'')
    expect(convert).toContain('if (p_expected - \'stage\' - \'color\') is distinct from jsonb_build_object')
    const lock = convert.indexOf('where id = p_order_id for update')
    const check = convert.indexOf('\'orderColor\', v_order.color_name, \'quantity\', v_qty, \'converted\', v_converted')
    expect(lock).toBeGreaterThan(0)
    expect(check).toBeGreaterThan(lock)
    expect(convert.indexOf('insert into public.workshop_misc_materials_data')).toBeGreaterThan(check)
    expect(convert).not.toContain('update public.sales_orders')
  })

  it('一笔转入只能写入所选阶段，项目按所有阶段扣减，调回仍只看成品', () => {
    expect(convert).toContain('v_stage not in (\'原材料\', \'半成品\', \'成品\')')
    expect(convert.match(/insert into public\.workshop_misc_materials_stock_in/g)).toHaveLength(1)
    expect(convert).toContain('inventory_id, raw_material_quantity, semi_finished_quantity, finished_quantity, source_order_id')
    const stages = ['原材料', '半成品', '成品']
    const columns = ['raw_material_quantity', 'semi_finished_quantity', 'finished_quantity']
    for (const [index, stage] of stages.entries()) {
      const checks = columns.map((column, i) => `${column} ${index === i ? '>' : '='} 0`)
      expect(sql).toContain(`category = '${stage}' and ${checks.join(' and ')}`)
    }
    expect(convert).toContain(stages.map(stage => `case when v_stage = '${stage}' then v_qty::integer else 0 end`).join(', '))
    expect(sql).toContain('sum(s.total_quantity) from public.workshop_misc_materials_stock_in s where s.source_order_id = so.id')
    expect(sql).toContain('sum(s.finished_quantity) from public.workshop_misc_materials_stock_out s where s.target_order_id = so.id')
  })

  it('出入库单防篡改颜色快照，月报保留权限校验及分库存汇总', () => {
    expect(sql.match(/old\.category, old\.color_name/g)).toHaveLength(2)
    expect(sql.match(/into new\.model, new\.customer_model, new\.specification, new\.category, new\.color_name/g)).toHaveLength(2)
    expect(sql).toContain('new.category, new.color_name, old.raw_material_quantity')
    expect(sql).toContain('public.current_user_has_permission(\'page:workshop-misc-materials-monthly-report\')')
    expect(sql).toContain('i.id as inventory_id, i.model, i.customer_model, i.specification, i.category, i.color_name')
    expect(sql).toContain('revoke all on function public.get_workshop_misc_materials_monthly_report(date, text) from public, anon')
  })
})
