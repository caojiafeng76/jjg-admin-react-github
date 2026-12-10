import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import YoumaiDelayApplicationModal from './YoumaiDelayApplicationModal'

vi.mock('@/ui/FormErrorAlert', () => ({
  default: (props: { error: unknown }) =>
    props.error ? <div>导出出错：{String(props.error)}</div> : null,
}))

describe('YoumaiDelayApplicationModal', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(cleanup)

  it('displays selected count and fixed fields when opened', () => {
    render(
      <YoumaiDelayApplicationModal
        open
        selectedCount={3}
        isExporting={false}
        error={null}
        onCancel={vi.fn()}
        onSubmit={vi.fn()}
      />,
    )

    expect(screen.getByText('生成延期申请表')).toBeInTheDocument()
    expect(screen.getByText('3')).toBeInTheDocument()
    expect(screen.getByText('横畈- 玻璃门装配')).toBeInTheDocument()
    expect(screen.getByText('银都')).toBeInTheDocument()
    expect(screen.getByText('横畈工厂')).toBeInTheDocument()
  })

  it('validates required expectedDeliveryDate and abnormalReason before submitting', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(
      <YoumaiDelayApplicationModal
        open
        selectedCount={2}
        isExporting={false}
        error={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '提交并导出' }))

    await waitFor(() => {
      expect(screen.getByText('请选择供应商反馈预计交期')).toBeInTheDocument()
      expect(screen.getByText('请输入异常原因')).toBeInTheDocument()
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('submits formatted date and trimmed reason, and retains values on error', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    const { rerender } = render(
      <YoumaiDelayApplicationModal
        open
        selectedCount={2}
        isExporting={false}
        error={null}
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    const dateInput = screen.getByPlaceholderText('请选择供应商反馈预计交期')
    fireEvent.mouseDown(dateInput)
    fireEvent.change(dateInput, { target: { value: '2026-12-14' } })
    fireEvent.keyDown(dateInput, { key: 'Enter', code: 'Enter' })

    const reasonInput = screen.getByPlaceholderText(
      '请输入异常原因，如：库存不足，需加工',
    )
    fireEvent.change(reasonInput, { target: { value: '  库存不足，需加工  ' } })

    fireEvent.click(screen.getByRole('button', { name: '提交并导出' }))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        expectedDeliveryDate: '2026-12-14',
        abnormalReason: '库存不足，需加工',
      })
    })

    rerender(
      <YoumaiDelayApplicationModal
        open
        selectedCount={2}
        isExporting={false}
        error="导出生成失败"
        onCancel={vi.fn()}
        onSubmit={onSubmit}
      />,
    )

    expect(screen.getByText('导出出错：导出生成失败')).toBeInTheDocument()
    expect(reasonInput).toHaveValue('  库存不足，需加工  ')
  })
})
