interface ProductionDailyReportAbnormalDisplayRow {
  readonly productModel: string
  readonly remark: string
  readonly outsourceDefectReason: string
}

export interface ProductionDailyReportAbnormalDisplays {
  readonly rawMaterialDefect: string
  readonly processingDefect: string
  readonly outsourceDefect: string
}

const RAW_MATERIAL_DEFECT_KEYWORDS = ['原料', '接头印', '有伤', '变形'] as const

const PROCESSING_DEFECT_KEYWORDS = [
  '加工坏',
  '倒角大',
  '铣坏',
  '铣脱',
  '开口小',
  '尺寸不对',
] as const

const REMARK_SEGMENT_SEPARATOR = /[，,、\r\n；;。]+/

function splitRemarkSegments(remark: string): string[] {
  const normalized = remark.includes('<')
    ? remark.replace(/<br\s*\/?>/gi, '\n')
    : remark

  return normalized
    .split(REMARK_SEGMENT_SEPARATOR)
    .map(segment => segment.trim())
    .filter(segment => segment && segment !== '-')
}

function formatAbnormalSegment(
  productModel: string,
  segment: string,
): string {
  const normalizedProductModel = productModel.trim()

  return normalizedProductModel && normalizedProductModel !== '-'
    ? `${normalizedProductModel} ${segment}`
    : segment
}

/** 将单行异常备注并入去重集合（只切分一次 remark） */
export function collectProductionDailyReportRowAbnormalDisplays(
  row: ProductionDailyReportAbnormalDisplayRow,
  targets: {
    rawMaterialDefect: Set<string>
    processingDefect: Set<string>
    outsourceDefect: Set<string>
  },
) {
  const outsourceReason = row.outsourceDefectReason.trim()
  if (outsourceReason && outsourceReason !== '-') {
    targets.outsourceDefect.add(outsourceReason)
  }

  const rawRemark = row.remark.trim()
  if (!rawRemark || rawRemark === '-') {
    return
  }

  for (const segment of splitRemarkSegments(rawRemark)) {
    if (RAW_MATERIAL_DEFECT_KEYWORDS.some(keyword => segment.includes(keyword))) {
      targets.rawMaterialDefect.add(formatAbnormalSegment(row.productModel, segment))
    }
    if (PROCESSING_DEFECT_KEYWORDS.some(keyword => segment.includes(keyword))) {
      targets.processingDefect.add(formatAbnormalSegment(row.productModel, segment))
    }
  }
}

export function buildProductionDailyReportAbnormalDisplays(
  rows: readonly ProductionDailyReportAbnormalDisplayRow[],
): ProductionDailyReportAbnormalDisplays {
  const rawMaterialDefect = new Set<string>()
  const processingDefect = new Set<string>()
  const outsourceDefect = new Set<string>()

  for (const row of rows) {
    collectProductionDailyReportRowAbnormalDisplays(row, {
      rawMaterialDefect,
      processingDefect,
      outsourceDefect,
    })
  }

  return {
    rawMaterialDefect: Array.from(rawMaterialDefect).join('、'),
    processingDefect: Array.from(processingDefect).join('、'),
    outsourceDefect: Array.from(outsourceDefect).join('、'),
  }
}
