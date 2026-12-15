import type { JintanPartsInventoryOption } from '@/services/apiJintanPartsInventory'
import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import { applyBomChoices, prepareBomPreview, previewBom, sourceKey } from '@/features/jintan/PartsStockOut/bomPreview'

import {
  classifyFastenerCategory,
  parseBomWorkbookObject,
} from './jintanPartsBomStockOutExcel'

const MOCK_INVENTORY: JintanPartsInventoryOption[] = [
  {
    id: 'inv-st42-countersunk',
    part_category: '220U',
    item_type: 'A',
    part_name: '十字沉头自攻螺钉',
    specification: 'ST4.2*20',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 700,
  },
  {
    id: 'inv-st42-round',
    part_category: '220U',
    item_type: 'A',
    part_name: '十字圆头自攻螺钉',
    specification: 'ST4.2*20',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 2850,
  },
  {
    id: 'inv-hex-m10',
    part_category: '220U',
    item_type: 'A',
    part_name: '外六角螺钉',
    specification: 'M10*55',
    color: '',
    material: 'SUS304',
    supplier: '',
    quantity: 0,
  },
  {
    id: 'inv-countersunk-m8',
    part_category: '220U',
    item_type: 'A',
    part_name: '内六角沉头螺钉',
    specification: 'M8*25',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 214,
  },
  {
    id: 'inv-countersunk-m6-16',
    part_category: '220U',
    item_type: 'A',
    part_name: '内六角沉头螺钉',
    specification: 'M6*16',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 1857,
  },
  {
    id: 'inv-round-m8-25',
    part_category: '220U',
    item_type: 'A',
    part_name: '内六角圆头螺钉',
    specification: 'M8*25',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 700,
  },
  {
    id: 'inv-drill-hex-white',
    part_category: '220U',
    item_type: 'A',
    part_name: '外六角自钻螺钉',
    specification: 'M5.5*25',
    color: '',
    material: 'SUS410',
    supplier: '南浔螺丝店',
    quantity: 400,
  },
  {
    id: 'inv-drill-hex-black',
    part_category: '220U',
    item_type: 'A',
    part_name: '外六角自钻螺钉',
    specification: 'M5.5*25',
    color: '黑色',
    material: 'SUS410',
    supplier: '南浔螺丝店',
    quantity: 1080,
  },
  {
    id: 'inv-drill-pan-white',
    part_category: '220U',
    item_type: 'A',
    part_name: '十字盘头自钻螺钉',
    specification: 'M4.8*15',
    color: '',
    material: 'SUS410',
    supplier: '南浔螺丝店',
    quantity: 940,
  },
  {
    id: 'inv-drill-pan-black',
    part_category: '220U',
    item_type: 'A',
    part_name: '十字盘头自钻螺钉',
    specification: 'M4.8*15',
    color: '黑色',
    material: 'SUS410',
    supplier: '南浔螺丝店',
    quantity: 1620,
  },
  {
    id: 'inv-nut-m8',
    part_category: '220U',
    item_type: 'A',
    part_name: '防松螺母',
    specification: 'M8',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 2993,
  },
  {
    id: 'inv-rivet-4-white',
    part_category: '220U',
    item_type: 'A',
    part_name: '拉铆钉',
    specification: 'M4*8mm',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 750,
  },
  {
    id: 'inv-rivet-4-black',
    part_category: '220U',
    item_type: 'A',
    part_name: '拉铆钉',
    specification: 'M4*8mm',
    color: '黑色',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 790,
  },
  {
    id: 'inv-rivet-5',
    part_category: '220U',
    item_type: 'A',
    part_name: '拉铆钉',
    specification: 'M5*13mm',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 740,
  },
  {
    id: 'inv-common-screw',
    part_category: '通用',
    item_type: 'A',
    part_name: '十字平头螺钉',
    specification: 'M6*16',
    color: '',
    material: 'SUS304',
    supplier: '南浔螺丝店',
    quantity: 802,
  },
]

function createSampleBomWorkbook(): XLSX.WorkBook {
  const wb = XLSX.utils.book_new()

  const sheet1Rows: Array<Array<string | number>> = [
    ['', '', '', '', '长', '宽'],
    ['', '', '', '', 3125, 3500],
    [],
    [],
    [],
    ['220U凉亭3.125米*3.5米清单'],
    [],
    ['', '', '', '', '', '', '', '订单号：', '', '295576'],
    ['序号', '', '', '', '型号', '名称', '规格', '材质', '颜色', '数量', '备注'],
    ['1', '1.2.3', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 204, '外购'],
    ['', '1.3.2.5', '', '', '', '十字圆头自攻螺钉', 'ST4.2*20', 'SUS304', '', 136, '外购'],
    ['', '1.4', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 204, '外购'],
    ['2', '', '', '', '', '外六角螺钉', 'M10*55', 'SUS304', '', 2, '外购'],
    ['', '', '', '', '', '内六角平头螺钉', 'M8*25', 'SUS304', '', 4, '外购'],
    ['', '', '', '', '', '防松螺母', 'M8', 'SUS304', '', 4, '外购'],
    ['5', '', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 0, ''],
    ['8', '', '', '', '', '5MM抽芯铆钉', '', 'SUS304', '', 12, ''],
    ['9', '', '', '', '', '外六角自钻螺钉', 'ST5.5*25', 'SUS304白*', '', '72*', '外购'],
    ['', '', '', '', '', '十字盘头自钻螺钉', 'ST4.8*15', 'SUS304白*', '', 32, '外购'],
    ['', '', '', '', '', '4mm抽芯铆钉', '', 'SUS304白*', '', 16, ''],
    ['', '', '', '', '', '内六角圆头螺钉', 'M8*25', '', '', 34, '外购'],
    ['', '', '', '', '', '4mm内六角扳手', '', '', '', 1, '非紧固件应忽略'],
    ['', '', '', '', '', '衬套', 'φ8*16*10', 'SUS304', '', 34, '非紧固件应忽略'],
  ]
  const ws1 = XLSX.utils.aoa_to_sheet(sheet1Rows)
  XLSX.utils.book_append_sheet(wb, ws1, '295576')

  const sheet2Rows: Array<Array<string | number>> = [
    ['220U凉亭4.39米*4.8米清单'],
    ['', '', '', '', '', '', '', '订单号：', '', '295228'],
    ['序号', '', '', '', '型号', '名称', '规格', '材质', '颜色', '数量', '备注'],
    ['', '', '', '', '', '十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 350, '外购'],
    ['', '', '', '', '', '外六角自钻螺钉', 'ST5.5*25', 'SUS304黑*', '', 400, '外购'],
    ['', '', '', '', '', '十字盘头自钻螺钉', 'ST4.8*15', 'SUS304黑*', '', 44, '外购'],
    ['', '', '', '', '', '4mm抽芯铆钉', '', 'SUS304黑*', '', 8, ''],
    ['', '', '', '', '', '内六角平头螺钉', 'M8*25', 'SUS304', '', 6, '外购'],
    ['', '', '', '', '', '十字平头螺丝', 'M6*16', 'SUS304', '', 10, '历史名称+通用类别回退'],
    ['', '', '', '', '', '不存在的异形螺钉', 'M99*99', 'SUS304', '', 5, ''],
  ]
  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Rows)
  XLSX.utils.book_append_sheet(wb, ws2, '295228')

  return wb
}

describe('凉亭清单紧固件解析与配件出库匹配引擎', () => {
  it('能正确分类紧固件并排除扳手、衬套等非紧固件', () => {
    expect(classifyFastenerCategory('十字沉头自攻螺钉')).toBe('screw')
    expect(classifyFastenerCategory('十字平头螺丝')).toBe('screw')
    expect(classifyFastenerCategory('防松螺母')).toBe('nut')
    expect(classifyFastenerCategory('5MM抽芯铆钉')).toBe('rivet')
    expect(classifyFastenerCategory('4mm内六角扳手')).toBeNull()
    expect(classifyFastenerCategory('衬套')).toBeNull()
    expect(classifyFastenerCategory('固定转轴')).toBeNull()
  })

  it('支持多工作表动态表头、订单号、类别识别、0数量跳过及公式缓存缺失警告', () => {
    const wb = createSampleBomWorkbook()
    // 在第 2 张表写入一个无缓存结果的公式单元格
    const ws2 = wb.Sheets['295228']
    XLSX.utils.sheet_add_aoa(ws2, [['', '', '', '', '', '内六角沉头螺钉', 'M6*16', 'SUS304', '', '', '']], { origin: -1 })
    const lastRowIndex = 10
    ws2[`J${lastRowIndex + 1}`] = { t: 'n', f: 'J4*2' } as XLSX.CellObject

    const parsed = parseBomWorkbookObject(wb)

    expect(parsed.detectedCategory).toBe('220U')
    expect(parsed.sheets).toHaveLength(2)
    expect(parsed.sheets[0].orderNo).toBe('295576')
    expect(parsed.skippedZeroCount).toBe(1)
    expect(parsed.warnings).toHaveLength(1)
    expect(parsed.warnings[0]).toContain('工作表「295228」第 11 行')
  })

  it('替换项先确认，库存资料变化时重新核对', () => {
    const parsed = parseBomWorkbookObject(createSampleBomWorkbook())
    const first = previewBom(parsed, { orders: [], rules: {} }, MOCK_INVENTORY)
    expect(first.totals.find(t => t.id === 'inv-st42-countersunk')?.quantity).toBe(758)
    expect(first.groups.find(g => !g.stock)?.item.partName).toBe('不存在的异形螺钉')
    const target = first.lines.find(l => l.inventoryId === 'inv-drill-hex-white')!
    expect(target.remember).toBe(true)
    expect(first.lines.find(l => l.inventoryId === 'inv-countersunk-m8')?.remember).toBe(true)
    expect(first.lines.find(l => l.inventoryId === 'inv-rivet-4-black')?.remember).toBe(true)
    const saved = { orders: [], rules: { [sourceKey(target.item)]: { inventoryId: 'inv-drill-hex-white', target: target.target, version: 'b' } } }
    const again = previewBom(parsed, saved, MOCK_INVENTORY)
    expect(again.groups.find(g => g.key === target.key)?.remember).toBe(false)
    expect(previewBom(parsed, saved, MOCK_INVENTORY.map(i => ({ ...i, material: '变更' }))).groups.find(g => g.key === target.key)?.remember).toBe(true)
  })
  it('同文件去重，跨批次隔离变更，保留子订单，多种来源归并', () => {
    const p = parseBomWorkbookObject(createSampleBomWorkbook())
    const a = { ...p.rawItems[0], orderNo: '1-1' }
    const b = { ...a, orderNo: '1-2', partName: '替换螺钉' }
    p.rawItems = [a, { ...a, sheetName: '副本' }, b]
    const plan = previewBom(p, { orders: [], rules: {} }, MOCK_INVENTORY, { [sourceKey(b)]: 'inv-st42-countersunk' })
    expect(plan.orders).toBe(2)
    expect(plan.totals).toHaveLength(1)
    expect(plan.totals[0].quantity).toBe(408)
    const next = previewBom(p, { orders: [{ id: 'old', orderNo: '1-1', lines: [{ ...a, quantity: 1 }] }], rules: {} }, MOCK_INVENTORY)
    expect(next.notices[0]).toContain('1 → 204')
    expect(next.items).toEqual([b])
    expect(previewBom(p, { orders: [a, b].map(i => ({ id: 'old', orderNo: i.orderNo, lines: [i] })), rules: {} }, MOCK_INVENTORY).lines).toEqual([])
  })
  it('空白、公式错误、负数、小数和缺少订单元数据均阻断', () => {
    const wb = createSampleBomWorkbook()
    const ws = wb.Sheets['295576']
    delete ws.J8
    delete ws.A6
    delete ws.J10
    ws.J11 = { t: 'e', v: 7 }
    ws.J12 = { t: 'n', v: -1 }
    ws.J13 = { t: 'n', v: 0.5 }
    expect(parseBomWorkbookObject(wb).warnings).toHaveLength(5)
  })

  it('外购与紧固件取并集，原始规格和仅统计项仍参与订单防重', () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['220U凉亭'],
      ['订单号：A-1'],
      ['名称', '规格', '材质', '颜色', '数量', '备注'],
      ['十字沉头自攻螺钉', 'ST4.2*20', 'SUS304', '', 4, '外购'],
      ['D字型橡胶条', 2890, '', '', 34, '外购'],
      ['D字型橡胶条', '4055mm', '', '', 23, '外购'],
      ['润滑油', '', '', '', 1, '外购'],
      ['新配件', '', '', '', 3, ' 外购 '],
      ['衬套', 'φ8*16*10', 'SUS304', '', 4, '外购'],
      ['转轴轴套', '', '宇部1013B', '白色', 2, '外购'],
      ['转轴轴套', '', '宇部1013B', '黑色', 6, '外购'],
      ['衬套', '', '', '', 3, '非外购'],
      ['毛巾', '', '', '', 0, '外购'],
    ])
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, sheet, 'A-1')
    const parsed = parseBomWorkbookObject(wb)
    expect(parsed.rawItems).toHaveLength(8)
    expect(parsed.skippedZeroCount).toBe(1)
    const stocks = [...MOCK_INVENTORY, { ...MOCK_INVENTORY[0], id: 'bush', part_name: '衬套', specification: 'φ8*10*16' }, { ...MOCK_INVENTORY[0], id: 'white', part_name: '220U转轴固定轴套', specification: '', material: 'PA6', color: '白' }, { ...MOCK_INVENTORY[0], id: 'grey', part_name: '220U转轴固定轴套', specification: '', material: 'PA6', color: '灰' }]
    const first = previewBom(parsed, { orders: [], rules: {} }, stocks)
    expect(first.statistics[0]).toMatchObject({ quantity: 57, meters: 191.525 })
    expect(first.countedTotal).toBe(58)
    expect(first.stockTotal).toBe(19)
    expect(first.total).toBe(77)
    expect(first.groups.filter(g => !g.stock).map(g => g.item.partName)).toEqual(['新配件', '转轴轴套'])
    expect(first.groups.find(g => g.item.colorText === '白色')?.stock?.id).toBe('white')
    expect(first.groups.find(g => g.item.partName === '衬套')?.stock?.id).toBe('bush')
    expect(first.lines.filter(l => l.inventoryId === null)).toHaveLength(3)
    const old = { id: 'b', orderNo: 'A-1', lines: parsed.rawItems.map(i => i.partName === '润滑油' ? { ...i, quantity: 2 } : i) }
    const changed = previewBom(parsed, { orders: [old], rules: {} }, stocks)
    expect(changed.notices[0]).toContain('润滑油')
    expect(changed.lines).toHaveLength(0)
    sheet.B5 = { t: 's', v: '未知' }
    sheet.E8 = { t: 'n', v: -1 }
    expect(parseBomWorkbookObject(wb).warnings).toHaveLength(2)
  })
})

it('稀疏清单保持原行号和备注警告，重复候选按手动选择重新汇总', () => {
  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.aoa_to_sheet([['220U凉亭'], ['订单号：B'], ['名称', '规格', '数量', '备注'], ['十字沉头自攻螺钉', 'ST4.2*20', 2, '']])
  ws.D250000 = { t: 's', v: '外购' }
  ws.A100000 = { t: 's', v: '十字沉头自攻螺钉' }
  ws.B100000 = { t: 's', v: 'ST4.2*20' }
  ws.C100000 = { t: 'n', v: 5 }
  XLSX.utils.book_append_sheet(wb, ws, 'B')
  const parsed = parseBomWorkbookObject(wb)
  expect(parsed.rawItems.map(i => i.rowNumber)).toEqual([4, 100000])
  expect(parsed.warnings[0]).toContain('250000')
  const prepared = prepareBomPreview(parsed, { orders: [], rules: {} }, [MOCK_INVENTORY[0], { ...MOCK_INVENTORY[0], id: 'other' }])
  const initial = applyBomChoices(prepared, {})
  expect(initial.groups[0].reason).toBe('多个候选，请指定')
  expect(initial.totals).toEqual([])
  expect(applyBomChoices(prepared, { [initial.groups[0].key]: 'other' }).totals[0]).toMatchObject({ id: 'other', quantity: 7 })
  expect(applyBomChoices(prepared, {})).toEqual(initial)
})
