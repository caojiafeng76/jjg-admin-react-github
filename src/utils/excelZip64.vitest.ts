import { describe, expect, it } from 'vitest'
import { normalizeZip64ExcelBuffer } from './excelZip64'

function buildStreamingZip64Buffer() {
  const fileName = 'a'
  const payload = new Uint8Array([10, 20, 30])
  const dataDescriptorLength = 16

  const lfhLength = 30 + fileName.length
  const ddOffset = lfhLength + payload.length
  const cdOffset = ddOffset + dataDescriptorLength
  const cdExtraLength = 4 + 16
  const cdLength = 46 + fileName.length + cdExtraLength
  const eocdOffset = cdOffset + cdLength
  const totalLength = eocdOffset + 22

  const buffer = new ArrayBuffer(totalLength)
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)

  // Bit 3 Data Descriptor 局部头（大小置 0）
  view.setUint32(0, 0x04034B50, true)
  view.setUint16(6, 0x0008, true)
  view.setUint32(18, 0, true)
  view.setUint32(22, 0, true)
  view.setUint16(26, fileName.length, true)
  view.setUint16(28, 0, true)
  bytes[30] = fileName.charCodeAt(0)
  bytes.set(payload, lfhLength)

  view.setUint32(ddOffset, 0x08074B50, true)

  // 中央目录带 ZIP64 占位符与 64 位扩展块
  view.setUint32(cdOffset, 0x02014B50, true)
  view.setUint16(cdOffset + 8, 0x0008, true)
  view.setUint32(cdOffset + 20, 0xFFFFFFFF, true)
  view.setUint32(cdOffset + 24, 0xFFFFFFFF, true)
  view.setUint16(cdOffset + 28, fileName.length, true)
  view.setUint16(cdOffset + 30, cdExtraLength, true)
  view.setUint16(cdOffset + 32, 0, true)
  view.setUint32(cdOffset + 42, 0, true)
  bytes[cdOffset + 46] = fileName.charCodeAt(0)
  const cdExtraStart = cdOffset + 46 + fileName.length
  view.setUint16(cdExtraStart, 0x0001, true)
  view.setUint16(cdExtraStart + 2, 16, true)
  view.setBigUint64(cdExtraStart + 4, 12n, true)
  view.setBigUint64(cdExtraStart + 12, BigInt(payload.length), true)

  // EOCD
  view.setUint32(eocdOffset, 0x06054B50, true)
  view.setUint16(eocdOffset + 8, 1, true)
  view.setUint16(eocdOffset + 10, 1, true)
  view.setUint32(eocdOffset + 12, cdLength, true)
  view.setUint32(eocdOffset + 16, cdOffset, true)
  view.setUint16(eocdOffset + 20, 0, true)

  return { buffer, cdOffset }
}

describe('excelZip64', () => {
  it('支持带 Bit 3 Data Descriptor 的流式 ZIP64 并正确回填中央目录真实大小', () => {
    const { buffer, cdOffset } = buildStreamingZip64Buffer()
    const view = new DataView(buffer)

    normalizeZip64ExcelBuffer(buffer)

    expect(view.getUint32(cdOffset + 20, true)).toBe(3)
    expect(view.getUint32(cdOffset + 24, true)).toBe(12)
  })

  it('局部文件头仅 compressedSize 为 0xFFFFFFFF 时按 APPNOTE 4.5.3 跳过前 8 字节读取压缩大小', () => {
    const fileName = 'a'
    const extraLength = 4 + 16
    const buffer = new ArrayBuffer(30 + fileName.length + extraLength + 3)
    const view = new DataView(buffer)

    view.setUint32(0, 0x04034B50, true)
    view.setUint32(18, 0xFFFFFFFF, true)
    view.setUint32(22, 12, true)
    view.setUint16(26, fileName.length, true)
    view.setUint16(28, extraLength, true)
    const extraStart = 30 + fileName.length
    view.setUint16(extraStart, 0x0001, true)
    view.setUint16(extraStart + 2, 16, true)
    view.setBigUint64(extraStart + 4, 12n, true)
    view.setBigUint64(extraStart + 12, 3n, true)

    normalizeZip64ExcelBuffer(buffer)

    expect(view.getUint32(18, true)).toBe(3)
    expect(view.getUint32(22, true)).toBe(12)
  })
})
