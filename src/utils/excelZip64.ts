const ZIP_LOCAL_FILE_HEADER_SIGNATURE = 0x04034B50
const ZIP_CENTRAL_DIRECTORY_HEADER_SIGNATURE = 0x02014B50
const ZIP_EOCD_SIGNATURE = 0x06054B50
const ZIP64_EOCD_LOCATOR_SIGNATURE = 0x07064B50
const ZIP64_EOCD_SIGNATURE = 0x06064B50
const ZIP64_EXTRA_FIELD_ID = 0x0001
const ZIP_UINT32_MAX = 0xFFFFFFFF
const ZIP_UINT16_MAX = 0xFFFF
const ZIP_LOCAL_FILE_HEADER_LENGTH = 30
const ZIP_CENTRAL_DIRECTORY_HEADER_LENGTH = 46
const ZIP_EOCD_MIN_LENGTH = 22
const ZIP64_EOCD_LOCATOR_LENGTH = 20
const ZIP64_EOCD_MIN_LENGTH = 56
const ZIP_MAX_COMMENT_LENGTH = 65535
const ZIP_FLAG_DATA_DESCRIPTOR = 0x0008

interface Zip64ExtraFields {
  uncompressedSize?: number
  compressedSize?: number
  localHeaderOffset?: number
}

function readUint64AsSafeNumber(
  view: DataView,
  offset: number,
): number | undefined {
  if (offset < 0 || offset + 8 > view.byteLength)
    return undefined
  const value = view.getBigUint64(offset, true)
  if (value > BigInt(Number.MAX_SAFE_INTEGER))
    return undefined

  return Number(value)
}

function readZip64ExtraFields(
  view: DataView,
  extraStart: number,
  extraLength: number,
  needs: {
    uncompressedSize: boolean
    compressedSize: boolean
    localHeaderOffset: boolean
  },
  isLocalHeader = false,
): Zip64ExtraFields {
  const fields: Zip64ExtraFields = {}
  if (extraStart < 0 || extraStart + extraLength > view.byteLength)
    return fields

  const extraEnd = extraStart + extraLength
  let cursor = extraStart

  while (cursor + 4 <= extraEnd) {
    const fieldId = view.getUint16(cursor, true)
    const fieldLength = view.getUint16(cursor + 2, true)
    const fieldStart = cursor + 4
    const fieldEnd = fieldStart + fieldLength

    if (fieldEnd > extraEnd)
      break

    if (fieldId === ZIP64_EXTRA_FIELD_ID) {
      let fieldCursor = fieldStart
      // PKWARE APPNOTE 4.5.3: 局部文件头的 ZIP64 扩展块标准实现（>=16 字节）同时携带
      // uncompressedSize 与 compressedSize 两个 8 字节字段；若遇到非标 8 字节写法则仅读占位项。
      const includeBothLocalSizes = isLocalHeader && fieldLength >= 16

      if (
        (includeBothLocalSizes || needs.uncompressedSize)
        && fieldCursor + 8 <= fieldEnd
      ) {
        fields.uncompressedSize = readUint64AsSafeNumber(view, fieldCursor)
        fieldCursor += 8
      }

      if (
        (includeBothLocalSizes || needs.compressedSize)
        && fieldCursor + 8 <= fieldEnd
      ) {
        fields.compressedSize = readUint64AsSafeNumber(view, fieldCursor)
        fieldCursor += 8
      }

      if (needs.localHeaderOffset && fieldCursor + 8 <= fieldEnd) {
        fields.localHeaderOffset = readUint64AsSafeNumber(view, fieldCursor)
      }

      return fields
    }

    cursor = fieldEnd
  }

  return fields
}

function patchUint32IfZip64(
  view: DataView,
  offset: number,
  value: number | undefined,
): boolean {
  if (offset < 0 || offset + 4 > view.byteLength)
    return false
  if (view.getUint32(offset, true) !== ZIP_UINT32_MAX)
    return false
  if (value === undefined || value >= ZIP_UINT32_MAX)
    return false

  view.setUint32(offset, value, true)
  return true
}

function patchLocalHeaderAtOffset(
  view: DataView,
  offset: number,
  fallbackCompressedSize?: number,
  fallbackUncompressedSize?: number,
): number | undefined {
  if (
    offset < 0
    || offset + ZIP_LOCAL_FILE_HEADER_LENGTH > view.byteLength
    || view.getUint32(offset, true) !== ZIP_LOCAL_FILE_HEADER_SIGNATURE
  ) {
    return undefined
  }

  const compressedSize = view.getUint32(offset + 18, true)
  const uncompressedSize = view.getUint32(offset + 22, true)
  const fileNameLength = view.getUint16(offset + 26, true)
  const extraLength = view.getUint16(offset + 28, true)
  const extraStart = offset + ZIP_LOCAL_FILE_HEADER_LENGTH + fileNameLength

  if (extraStart + extraLength > view.byteLength)
    return undefined

  const needsCompressed = compressedSize === ZIP_UINT32_MAX
  const needsUncompressed = uncompressedSize === ZIP_UINT32_MAX
  const zip64Fields = (needsCompressed || needsUncompressed)
    ? readZip64ExtraFields(
        view,
        extraStart,
        extraLength,
        {
          uncompressedSize: needsUncompressed,
          compressedSize: needsCompressed,
          localHeaderOffset: false,
        },
        true,
      )
    : {}

  const resolvedCompressedSize = needsCompressed
    ? (zip64Fields.compressedSize ?? fallbackCompressedSize)
    : compressedSize
  const resolvedUncompressedSize = needsUncompressed
    ? (zip64Fields.uncompressedSize ?? fallbackUncompressedSize)
    : uncompressedSize

  patchUint32IfZip64(view, offset + 18, resolvedCompressedSize)
  patchUint32IfZip64(view, offset + 22, resolvedUncompressedSize)

  if (
    resolvedCompressedSize === undefined
    || extraStart + extraLength + resolvedCompressedSize > view.byteLength
  ) {
    return undefined
  }

  return extraStart + extraLength + resolvedCompressedSize
}

function findEocdOffset(view: DataView): number {
  const length = view.byteLength
  if (length < ZIP_EOCD_MIN_LENGTH)
    return -1

  const minOffset = Math.max(0, length - ZIP_EOCD_MIN_LENGTH - ZIP_MAX_COMMENT_LENGTH)
  for (let offset = length - ZIP_EOCD_MIN_LENGTH; offset >= minOffset; offset--) {
    if (view.getUint32(offset, true) !== ZIP_EOCD_SIGNATURE)
      continue
    const commentLength = view.getUint16(offset + 20, true)
    if (offset + ZIP_EOCD_MIN_LENGTH + commentLength === length) {
      return offset
    }
  }

  return -1
}

function resolveCentralDirectoryBounds(
  view: DataView,
  eocdOffset: number,
): { offset: number, size: number, entryCount: number } | null {
  let entryCount = view.getUint16(eocdOffset + 10, true)
  let cdSize = view.getUint32(eocdOffset + 12, true)
  let cdOffset = view.getUint32(eocdOffset + 16, true)

  const locatorOffset = eocdOffset - ZIP64_EOCD_LOCATOR_LENGTH
  if (
    locatorOffset >= 0
    && view.getUint32(locatorOffset, true) === ZIP64_EOCD_LOCATOR_SIGNATURE
  ) {
    const zip64EocdOffset = readUint64AsSafeNumber(view, locatorOffset + 8)
    if (
      zip64EocdOffset !== undefined
      && zip64EocdOffset + ZIP64_EOCD_MIN_LENGTH <= view.byteLength
      && view.getUint32(zip64EocdOffset, true) === ZIP64_EOCD_SIGNATURE
    ) {
      const z64Entries = readUint64AsSafeNumber(view, zip64EocdOffset + 32)
      const z64Size = readUint64AsSafeNumber(view, zip64EocdOffset + 40)
      const z64Offset = readUint64AsSafeNumber(view, zip64EocdOffset + 48)

      if (entryCount === ZIP_UINT16_MAX && z64Entries !== undefined) {
        entryCount = z64Entries
      }
      if (cdSize === ZIP_UINT32_MAX && z64Size !== undefined) {
        cdSize = z64Size
        patchUint32IfZip64(view, eocdOffset + 12, z64Size)
      }
      if (cdOffset === ZIP_UINT32_MAX && z64Offset !== undefined) {
        cdOffset = z64Offset
        patchUint32IfZip64(view, eocdOffset + 16, z64Offset)
      }
    }
  }

  if (cdOffset < 0 || cdSize < 0 || cdOffset + cdSize > view.byteLength) {
    return null
  }

  return { offset: cdOffset, size: cdSize, entryCount }
}

function patchCentralDirectoryHeaders(
  view: DataView,
  startOffset: number,
  endOffset: number,
  patchLocalHeaders: boolean,
): number {
  let cursor = startOffset
  let processed = 0

  while (
    cursor + ZIP_CENTRAL_DIRECTORY_HEADER_LENGTH <= endOffset
    && view.getUint32(cursor, true) === ZIP_CENTRAL_DIRECTORY_HEADER_SIGNATURE
  ) {
    const compressedSize = view.getUint32(cursor + 20, true)
    const uncompressedSize = view.getUint32(cursor + 24, true)
    const fileNameLength = view.getUint16(cursor + 28, true)
    const extraLength = view.getUint16(cursor + 30, true)
    const commentLength = view.getUint16(cursor + 32, true)
    const localHeaderOffset = view.getUint32(cursor + 42, true)
    const extraStart = cursor + ZIP_CENTRAL_DIRECTORY_HEADER_LENGTH + fileNameLength

    if (extraStart + extraLength + commentLength > endOffset)
      break

    const zip64Fields = readZip64ExtraFields(view, extraStart, extraLength, {
      uncompressedSize: uncompressedSize === ZIP_UINT32_MAX,
      compressedSize: compressedSize === ZIP_UINT32_MAX,
      localHeaderOffset: localHeaderOffset === ZIP_UINT32_MAX,
    })

    const resolvedCompressedSize = compressedSize === ZIP_UINT32_MAX
      ? zip64Fields.compressedSize
      : compressedSize
    const resolvedUncompressedSize = uncompressedSize === ZIP_UINT32_MAX
      ? zip64Fields.uncompressedSize
      : uncompressedSize
    const resolvedLocalHeaderOffset = localHeaderOffset === ZIP_UINT32_MAX
      ? zip64Fields.localHeaderOffset
      : localHeaderOffset

    patchUint32IfZip64(view, cursor + 20, resolvedCompressedSize)
    patchUint32IfZip64(view, cursor + 24, resolvedUncompressedSize)
    patchUint32IfZip64(view, cursor + 42, resolvedLocalHeaderOffset)

    if (patchLocalHeaders && resolvedLocalHeaderOffset !== undefined) {
      patchLocalHeaderAtOffset(
        view,
        resolvedLocalHeaderOffset,
        resolvedCompressedSize,
        resolvedUncompressedSize,
      )
    }

    cursor = extraStart + extraLength + commentLength
    processed += 1
  }

  return processed
}

function normalizeViaCentralDirectory(view: DataView, eocdOffset: number): boolean {
  const bounds = resolveCentralDirectoryBounds(view, eocdOffset)
  if (!bounds)
    return false

  const processed = patchCentralDirectoryHeaders(
    view,
    bounds.offset,
    bounds.offset + bounds.size,
    true,
  )

  return processed > 0 || bounds.entryCount === 0
}

export function normalizeZip64ExcelBuffer(data: ArrayBuffer): ArrayBuffer {
  const view = new DataView(data)

  // 标准路径：从文件尾 EOCD / ZIP64 EOCD 定位中央目录并按偏移精确回跳修复局部文件头，
  // 完整支持流式导出工具产生的 Bit 3 Data Descriptor 文件。
  const eocdOffset = findEocdOffset(view)
  if (eocdOffset >= 0 && normalizeViaCentralDirectory(view, eocdOffset)) {
    return data
  }

  // 降级路径：兼容无 EOCD 的极简局部头测试缓冲
  let cursor = 0
  while (
    cursor + ZIP_LOCAL_FILE_HEADER_LENGTH <= view.byteLength
    && view.getUint32(cursor, true) === ZIP_LOCAL_FILE_HEADER_SIGNATURE
  ) {
    const flags = view.getUint16(cursor + 6, true)
    const nextCursor = patchLocalHeaderAtOffset(view, cursor)
    if (nextCursor === undefined || (flags & ZIP_FLAG_DATA_DESCRIPTOR) !== 0) {
      return data
    }
    cursor = nextCursor
  }

  patchCentralDirectoryHeaders(view, cursor, view.byteLength, false)

  return data
}
