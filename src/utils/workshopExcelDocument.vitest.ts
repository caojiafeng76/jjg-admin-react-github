import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import { parseWorkshopOrderExcel, TEMPLATE_HEADERS } from './workshopExcelDocument'

function buildExcelFile(rows: Array<Array<string | number | null>>, name = 'test.xlsx') {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet(rows)
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1')
  const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  return new File([buffer], name, {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
}

describe('workshopExcelDocument', () => {
  it('模板解析将空数字单元格规整为 null、兼容纯数字项目号与 Excel 日期序列号', async () => {
    const file = buildExcelFile([
      TEMPLATE_HEADERS,
      [
        46123,
        26051501,
        'M-800',
        null,
        '',
        '客户A',
        '',
        null,
        null,
        '银色',
        '',
        '',
        '',
        '01.EB-800',
        '切割',
        '正常备注',
      ],
    ])

    const parsed = await parseWorkshopOrderExcel(file)
    expect(parsed).toHaveLength(1)
    expect(parsed[0]).toMatchObject({
      project_no: '26051501',
      product_model: 'M-800',
      length_mm: null,
      order_quantity: null,
      weight_per_meter_kg: null,
      product_delivery_date: '2026-04-11',
      row_remark: '正常备注',
    })
  })

  it('ERP 解析不会因行备注包含「备注」而误删有效订单，仍过滤表尾噪声行', async () => {
    const file = buildExcelFile([
      ['湖州银都铝业科技有限公司'],
      ['购货单位：测试客户'],
      ['项目号', '产品型号', '支数', '行备注'],
      ['26051501', 'M-800', 10, '备注：急单优先'],
      ['备注：以上单据请核对', '', '', ''],
      ['合计', '', 10, ''],
    ])

    const parsed = await parseWorkshopOrderExcel(file)
    expect(parsed).toHaveLength(1)
    expect(parsed[0]).toMatchObject({
      project_no: '26051501',
      product_model: 'M-800',
      order_quantity: 10,
      row_remark: '备注：急单优先',
      customer: '测试客户',
    })
  })
})
