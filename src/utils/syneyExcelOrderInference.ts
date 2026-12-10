import type { ExcelRow } from './excelUtilsTypes'
import {
  extractBrandFromRemark,
  inferSyneySpecTypeFromPartNo,
  isSyneyMiddlePlatePartNo,
  isValidStandardSyneySpec,
  normalizeSyneyPartNo,
  SYNEY_MODEL_REGEX,
} from './syneyOrderDefaults'

const CLAUSE_NEGATION_PATTERN = /不带|没有|无需|不要|无|不/
const CLAUSE_NEGATION_WITHOUT_SINGLE_BU_PATTERN = /不带|没有|无需|不要|(?<![\u4E00-\u9FA5])无|(?<!不)不/

function getClausePrefixBeforeMatch(text: string, matchIndex: number): string {
  const before = text.slice(0, matchIndex)
  const sepIndex = Math.max(
    before.lastIndexOf('，'),
    before.lastIndexOf(','),
    before.lastIndexOf('；'),
    before.lastIndexOf(';'),
    before.lastIndexOf('。'),
    before.lastIndexOf('/'),
    before.lastIndexOf('\n'),
    before.lastIndexOf('\r'),
  )
  return sepIndex >= 0 ? before.slice(sepIndex + 1) : before
}

function isFrontPlateRow(row: ExcelRow): boolean {
  const partName = String(row.物料名称 || '')
  const partNo = normalizeSyneyPartNo(String(row.物料件号 || ''))
  return (
    partName.includes('前沿板')
    || partNo.startsWith('XN2808EB')
    || partNo.startsWith('XN3024BR')
  )
}

function isBackPlateRow(row: ExcelRow): boolean {
  const partName = String(row.物料名称 || '')
  return partName.includes('后板')
}

function isMiddlePlateRow(row: ExcelRow): boolean {
  const partName = String(row.物料名称 || '')
  return partName.includes('中板') || isSyneyMiddlePlatePartNo(String(row.物料件号 || ''))
}

interface SpecInferenceResult {
  spec: string | null
  hasMixedSpecs: boolean
}

export function inferConsistentSpecFromRows(
  rows: ExcelRow[],
): SpecInferenceResult {
  const rowsBySONo = new Map<string, ExcelRow[]>()

  for (const row of rows) {
    const soNo = String(row.生产编号 || '').trim()
    if (!soNo)
      continue

    const groupRows = rowsBySONo.get(soNo) || []
    groupRows.push(row)
    rowsBySONo.set(soNo, groupRows)
  }

  if (rowsBySONo.size <= 1) {
    return {
      spec: extractSpecFromRows(rows),
      hasMixedSpecs: false,
    }
  }

  const inferredSpecs = Array.from(rowsBySONo.values())
    .map(groupRows => extractSpecFromRows(groupRows))
    .filter((spec): spec is string => !!spec)
  const distinctSpecs = new Set(inferredSpecs)

  if (distinctSpecs.size > 1) {
    return {
      spec: null,
      hasMixedSpecs: true,
    }
  }

  return {
    spec: inferredSpecs[0] || extractSpecFromRows(rows),
    hasMixedSpecs: false,
  }
}

/**
 * 从后板备注中提取商标（遍历全部后板行，避免首行后板无备注时提前返回）
 * @param rows Excel行数据
 * @returns 提取到的商标或null
 */
export function extractBrandFromBackPlate(rows: ExcelRow[]): string | null {
  for (const row of rows) {
    if (!isBackPlateRow(row) || !row.备注) {
      continue
    }

    const brand = extractBrandFromRemark(String(row.备注))
    if (brand) {
      return brand
    }
  }

  return null
}

/**
 * 从订单明细中提取工艺要求（单遍扫描前/后/中板所有行，并按子句边界校验否定词）
 * @param rows Excel行数据
 * @returns 工艺要求字符串（用逗号分割，用于分解单；用空格分割用于订单列表）
 */
export function extractTechnique(rows: ExcelRow[]): string | null {
  let hasFrontAngleSteel = false
  let hasFrontLogo = false
  let hasMiddleRadarHole = false
  let hasMiddleNoTrimCorner = false

  for (const row of rows) {
    const remark = row.备注 ? String(row.备注) : ''
    if (!remark) {
      continue
    }

    if (!hasFrontAngleSteel && isFrontPlateRow(row)) {
      const angleIndex = remark.indexOf('角钢')
      if (angleIndex !== -1) {
        const clauseBefore = getClausePrefixBeforeMatch(remark, angleIndex)
        if (!CLAUSE_NEGATION_PATTERN.test(clauseBefore)) {
          hasFrontAngleSteel = true
        }
      }
    }

    if (!hasFrontLogo && isBackPlateRow(row)) {
      if (remark.includes('前沿板中间')) {
        hasFrontLogo = true
      }
    }

    if ((!hasMiddleRadarHole || !hasMiddleNoTrimCorner) && isMiddlePlateRow(row)) {
      if (!hasMiddleRadarHole) {
        const radarMatch = /雷达.*?孔/.exec(remark)
        if (radarMatch) {
          const clauseBefore = getClausePrefixBeforeMatch(remark, radarMatch.index)
          if (!CLAUSE_NEGATION_PATTERN.test(clauseBefore)) {
            hasMiddleRadarHole = true
          }
        }
      }

      if (!hasMiddleNoTrimCorner) {
        const noTrimIndex = remark.indexOf('不剪角')
        if (noTrimIndex !== -1) {
          const clauseBefore = getClausePrefixBeforeMatch(remark, noTrimIndex)
          if (!CLAUSE_NEGATION_WITHOUT_SINGLE_BU_PATTERN.test(clauseBefore)) {
            hasMiddleNoTrimCorner = true
          }
        }
      }
    }
  }

  const techniqueList: string[] = []
  if (hasFrontAngleSteel)
    techniqueList.push('前：角钢')
  if (hasFrontLogo)
    techniqueList.push('前：商标')
  if (hasMiddleRadarHole)
    techniqueList.push('中：雷达孔')
  if (hasMiddleNoTrimCorner)
    techniqueList.push('中：不剪角')

  return techniqueList.length > 0 ? techniqueList.join(',') : null
}

/**
 * 从所有行中搜索规格信息（后备逻辑）
 * 在所有条目的spec和remark字段中匹配1000型/800型/600型和室内/室外
 * @param rows Excel行数据
 * @returns 推断的规格,如果无法推断则返回 null
 */
export function extractSpecFromAllRows(rows: ExcelRow[]): string | null {
  let model = ''
  let environment = '室内' // 默认室内
  let type: '扶梯' | '人行道' | null = null

  // 遍历所有行，搜索型号、环境和类型
  for (const row of rows) {
    const spec = String(row.规格 || '')
    const remark = String(row.备注 || '')
    const combinedText = `${spec} ${remark}`

    // 匹配型号（带数字边界，避免误匹配 2800/1600 等长度数字）
    if (!model) {
      const modelMatch = combinedText.match(SYNEY_MODEL_REGEX)
      if (modelMatch) {
        model = `${modelMatch[1]}型`
      }
    }

    if (combinedText.includes('室外')) {
      environment = '室外'
    }
    else if (combinedText.includes('室内')) {
      environment = '室内'
    }

    // 从件号判断类型（扶梯/人行道），兼容 XN2808 / XN2838 / XN3024 系列
    if (!type) {
      type = inferSyneySpecTypeFromPartNo(String(row.物料件号 || ''))
    }
  }

  if (!model || !type) {
    return null
  }

  const spec = `${model}-${environment}-${type}`
  return isValidStandardSyneySpec(spec) ? spec : null
}

/**
 * 从Excel行数据中推断规格信息
 * 按前板件号区分扶梯还是人行道: 包含XN2808EB/XN2838的是扶梯,包含XN3024BR的是人行道
 * 解析中板规格字段确定 1000型/800型/600型 和 室内/室外
 * @param rows Excel行数据
 * @returns 推断的规格,如果无法推断则返回 null
 */
function extractSpecFromRows(rows: ExcelRow[]): string | null {
  let type: '扶梯' | '人行道' | null = null
  let model = ''
  let environment: '室内' | '室外' = '室内'
  let hasMiddleSpec = false

  for (const row of rows) {
    if (!type && isFrontPlateRow(row)) {
      type = inferSyneySpecTypeFromPartNo(String(row.物料件号 || ''))
    }

    if (!hasMiddleSpec && row.规格 && isMiddlePlateRow(row)) {
      const middlePlateSpec = String(row.规格)
      const specMatch = middlePlateSpec.match(SYNEY_MODEL_REGEX)
      if (specMatch) {
        model = `${specMatch[1]}型`
        if (middlePlateSpec.includes('室外')) {
          environment = '室外'
        }
        else if (middlePlateSpec.includes('室内')) {
          environment = '室内'
        }
        hasMiddleSpec = true
      }
    }

    if (type && hasMiddleSpec) {
      break
    }
  }

  if (!type || !model) {
    return null
  }

  const spec = `${model}-${environment}-${type}`

  return isValidStandardSyneySpec(spec) ? spec : null
}
