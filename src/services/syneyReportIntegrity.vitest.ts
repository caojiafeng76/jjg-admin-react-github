import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { deleteSyneyStoreReport, deleteSyneyStoreReportItems, updateSyneyStoreReport } from './apiSyneyStoreReports'

const rpc = vi.hoisted(() => vi.fn())
vi.mock('./supabase', () => ({ default: { rpc } }))

describe('西尼对账单写入边界', () => {
  it('修改规格只传单号、ID 和新规格，禁止回传金额', async () => {
    rpc.mockResolvedValueOnce({ error: null })
    const input = { reportNo: 'K1', id: 8, paramSpec: ' 1525*610 ', TaxUnitPrice: null, TaxTotalPrice: null, Qty: 1 }
    await updateSyneyStoreReport(input)
    expect(rpc).toHaveBeenLastCalledWith('update_syney_report_item_spec', { p_no: 'K1', p_id: 8, p_param_spec: '1525*610' })
  })
  it('同单批删与跨页整单删除各只发一次事务请求', async () => {
    rpc.mockClear().mockResolvedValue({ error: null })
    await deleteSyneyStoreReportItems({ reportNo: 'K1', ids: [1, 3] })
    expect(rpc).toHaveBeenLastCalledWith('delete_syney_report_items', { p_no: 'K1', p_ids: [1, 3] })
    const nos = Array.from({ length: 201 }, (_, i) => `K${i}`)
    await deleteSyneyStoreReport([...nos, 'K1'])
    expect(rpc).toHaveBeenLastCalledWith('delete_syney_reports', { p_nos: nos })
    expect(rpc).toHaveBeenCalledTimes(2)
  })
  const sql = readFileSync(resolve('supabase/migrations/20261215070000_syney_report_integrity.sql'), 'utf8')
  it('迁移保留页面与只读用户校验，禁止直接修改明细及覆盖已有规格', () => {
    expect(sql).toContain('revoke update, delete on public."syney-store-report-items"')
    expect(sql.match(/current_user_is_viewer\(\)/g)).toHaveLength(2)
    expect(sql.match(/page:syney-store-report-list/g)).toHaveLength(2)
    expect(sql).toContain('on conflict ("PartNo") do nothing')
    expect(sql).toContain('where id = p_id and "No" = p_no')
  })
  it('删除前锁单，异常金额和删空必须回滚，整单级联另设状态保护', () => {
    const body = sql.split('create function public.delete_syney_report_items')[1].split('$$;')[0]
    expect(body.indexOf('for update;')).toBeGreaterThan(0)
    expect(body.indexOf('for update;')).toBeLessThan(body.indexOf('delete from'))
    expect(body).toContain('v_count <> cardinality(p_ids)')
    expect(body).toContain('if v_count = 0 then raise')
    expect(body).toContain('if v_missing then raise')
    expect(body).toContain('sum(round("TaxTotalPrice"::text::numeric, 2))')
    expect(body).toContain('set "TotalAmount" = v_amount')
    expect(sql).toContain('before delete on public."syney-store-reports"')
    expect(sql.match(/not in \('unconfirmed','未校对'\)/g)).toHaveLength(3)
  })
})
