/**
 * 十进制精确舍入与缩放累加工具。
 * 解决 IEEE 754 二进制浮点在半数边界（1.005 / 0.145 / 35.855）与 -0 上的偏差，
 * 并避免 0.1 + 0.2 > 0.3 或正负抵消残留 -5.55e-17 引起的误判。
 */

function shiftDecimal(numStr: string, delta: number): number {
  const [mantissa, expStr] = numStr.split(/e/i)
  const baseExp = expStr ? Number(expStr) : 0
  return Number(`${mantissa}e${baseExp + delta}`)
}

function parseDecimalBigInt(value: number): { coeff: bigint, scale: number } {
  const [mantissa, expStr] = value.toString().split(/e/i)
  const exp = expStr ? Number(expStr) : 0
  const dotIndex = mantissa.indexOf('.')
  const fracLen = dotIndex === -1 ? 0 : mantissa.length - dotIndex - 1
  const digitsStr
    = dotIndex === -1
      ? mantissa
      : `${mantissa.slice(0, dotIndex)}${mantissa.slice(dotIndex + 1)}`
  const scale = fracLen - exp

  if (scale >= 0) {
    return { coeff: BigInt(digitsStr), scale }
  }

  return {
    coeff: BigInt(digitsStr) * (10n ** BigInt(-scale)),
    scale: 0,
  }
}

/** 与 PostgreSQL NUMERIC ROUND(x, digits) 一致的远离零四舍五入，消除 -0 */
export function roundDecimal(value: number, digits = 2): number {
  if (!Number.isFinite(value))
    return 0

  const normalizedDigits = Number.isInteger(digits) && digits >= 0 ? digits : 0
  const sign = value < 0 ? -1 : 1
  const abs = Math.abs(value)

  if (abs === 0)
    return 0

  const shifted = shiftDecimal(abs.toString(), normalizedDigits)
  const rounded = Number.isFinite(shifted)
    ? shiftDecimal(Math.round(shifted).toString(), -normalizedDigits)
    : Math.round(abs * (10 ** normalizedDigits)) / (10 ** normalizedDigits)

  const result = sign * rounded
  return Object.is(result, -0) ? 0 : result
}

/**
 * 整数缩放累加（默认 scale=100 表示分；3 位小数可用 scale=1000 表示毫），
 * 消除二进制浮点累加漂移。
 */
export function sumScaled(
  values: Iterable<number | null | undefined>,
  scale = 100,
): number {
  let total = 0

  for (const raw of values) {
    if (raw === null || raw === undefined)
      continue
    const num = Number(raw)
    if (!Number.isFinite(num))
      continue
    total += Math.round(num * scale)
  }

  const result = total / scale
  return Object.is(result, -0) ? 0 : result
}

/** 将单个数值缩放为整数单位，便于做无浮点误差比较（如库存扣减校验） */
export function toScaledInt(value: number | null | undefined, scale = 1000): number {
  const num = Number(value ?? 0)
  if (!Number.isFinite(num))
    return 0
  const scaled = Math.round(num * scale)
  return Object.is(scaled, -0) ? 0 : scaled
}

/**
 * 精确非负百分比计算：round(numerator * 100 / denominator, digits)，
 * 使用 BigInt 实现与 PostgreSQL numeric(p, digits) 一致的 half-up 舍入。
 */
export function calculateExactPercentage(
  numerator: number,
  denominator: number,
  digits = 2,
): number {
  if (
    !Number.isFinite(numerator)
    || !Number.isFinite(denominator)
    || numerator <= 0
    || denominator <= 0
  ) {
    return 0
  }

  const normalizedDigits = Number.isInteger(digits) && digits >= 0 ? digits : 0
  const scaleFactor = 10 ** normalizedDigits

  let numBig: bigint
  let denBig: bigint

  if (Number.isSafeInteger(numerator) && Number.isSafeInteger(denominator)) {
    numBig = BigInt(numerator) * BigInt(100 * scaleFactor)
    denBig = BigInt(denominator)
  }
  else {
    const parsedNum = parseDecimalBigInt(numerator)
    const parsedDen = parseDecimalBigInt(denominator)
    const scaleDelta = parsedDen.scale - parsedNum.scale

    numBig = parsedNum.coeff * BigInt(100 * scaleFactor)
    denBig = parsedDen.coeff

    if (scaleDelta >= 0) {
      numBig *= 10n ** BigInt(scaleDelta)
    }
    else {
      denBig *= 10n ** BigInt(-scaleDelta)
    }
  }

  const scaled = (2n * numBig + denBig) / (2n * denBig)
  return Number(scaled) / scaleFactor
}
