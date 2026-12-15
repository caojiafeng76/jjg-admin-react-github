import { expect, it, vi } from 'vitest'
import { exportWorkshopOrdersAsExcel } from './workshopOrdersExcelDocument'

const { download, qr, embed } = vi.hoisted(() => ({ download: vi.fn(), qr: vi.fn(), embed: vi.fn() }))
vi.mock('@/services/apiWorkshopOrders', () => ({ downloadWorkshopOrderSketchFile: download }))
vi.mock('./workshopOrderQrImage', () => ({ getWorkshopOrderQrPngData: qr }))
vi.mock('@/utils/workshopOrderSketchXlsx', () => ({ embedSketchFilesIntoFirstWorksheet: embed }))
it('相同简图和二维码只读取一次，图片保持原行列，失败不下载', async () => {
  const orders = Array.from({ length: 20 }, (_, i) => ({ id: String(i % 15), sketch_file_path: `${String(i % 10)}.png` })) as Parameters<typeof exportWorkshopOrdersAsExcel>[0]
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  vi.stubGlobal('URL', { createObjectURL: () => '', revokeObjectURL: vi.fn() })
  try {
    download.mockImplementation(async (path: string) => new TextEncoder().encode(path).buffer)
    qr.mockResolvedValue(new ArrayBuffer(2))
    embed.mockResolvedValue(new ArrayBuffer(8))
    await exportWorkshopOrdersAsExcel(orders)
    expect(download).toHaveBeenCalledTimes(10)
    expect(qr).toHaveBeenCalledTimes(15)
    const images = embed.mock.calls[0][1]
    expect(images).toHaveLength(40)
    expect(images[0]).toMatchObject({ rowNumber: 3, columnNumber: 1 })
    expect(images[39]).toMatchObject({ rowNumber: 22, columnNumber: 2, fileName: '9.png' })
    expect(images[39].data).toBe(images[29].data)
    download.mockRejectedValueOnce(new Error('下载失败'))
    await expect(exportWorkshopOrdersAsExcel(orders)).rejects.toThrow('下载失败')
    expect(click).toHaveBeenCalledTimes(1)
  }
  finally {
    click.mockRestore()
    vi.unstubAllGlobals()
  }
})
