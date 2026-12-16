import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ExcelImportModal from '@/ui/ExcelImportModal'
import { JintanPreview } from './JintanTable'

vi.mock('@/hooks/usePermission', () => ({
  usePermission: () => true,
}))

vi.mock('@/hooks/useViewerOperationGuard', () => ({
  useViewerOperationGuard: () => ({
    viewerDenied: false,
    viewerOperationTip: '',
  }),
}))

afterEach(cleanup)

interface DemoRow {
  code: string
}

const COLUMNS = [{ title: '编码', dataIndex: 'code' }]

describe('ExcelImportModal', () => {
  it('预览支持三态排序，筛选只影响展示，提交保留原始顺序和完整记录', async () => {
    const parseFile = vi.fn().mockResolvedValue({
      rows: [{ code: 'A-001' }, { code: 'A-002' }],
      errors: [],
    })
    const onImport = vi.fn().mockResolvedValue(undefined)
    const onDownloadTemplate = vi.fn()

    render(
      <ExcelImportModal<DemoRow>
        title="批量导入演示"
        tip="请按模板填写"
        columns={COLUMNS}
        renderPreview={JintanPreview}
        parseFile={parseFile}
        onImport={onImport}
        onDownloadTemplate={onDownloadTemplate}
        isImporting={false}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: /下载模板/ }))
    expect(onDownloadTemplate).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /导入 Excel/ }))
    expect(await screen.findByText('批量导入演示')).toBeTruthy()
    expect(screen.getByText('请按模板填写')).toBeTruthy()

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['dummy'], 'demo.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    fireEvent.change(fileInput, { target: { files: [file] } })

    const header = await screen.findByRole('columnheader', { name: '编码' })
    for (const order of ['ascending', 'descending', null]) {
      fireEvent.click(header)
      expect(header.getAttribute('aria-sort')).toBe(order)
    }
    fireEvent.click(screen.getByRole('button', { name: 'filter' }))
    fireEvent.change(await screen.findByPlaceholderText('输入关键词'), { target: { value: '002' } })
    fireEvent.click(screen.getByRole('button', { name: /确\s*定/ }))
    expect(await screen.findByText(/当前显示 1 \/ 共 2 条/)).toBeTruthy()
    expect(screen.queryByText('A-001')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /确认导入（2 条）/ }))
    await waitFor(() => {
      expect(onImport).toHaveBeenCalledWith([{ code: 'A-001' }, { code: 'A-002' }])
    })
  })
})
