import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'

import MobileBottomSelectSheet from './MobileBottomSelectSheet'

it('在保留默认本地过滤时可选通知远程搜索关键字', () => {
  const onSearch = vi.fn()

  const { rerender } = render(
    <MobileBottomSelectSheet
      open
      title="选择刀具资料"
      options={[{ value: 'tool-1', label: 'T001 | 铣刀', keywords: '合金' }]}
      onClose={vi.fn()}
      onSelect={vi.fn()}
      onSearch={onSearch}
    />,
  )

  const input = screen.getByPlaceholderText('请输入关键词搜索')
  fireEvent.compositionStart(input)
  fireEvent.change(input, { target: { value: '钻' } })
  expect(onSearch).not.toHaveBeenCalled()

  fireEvent.change(input, { target: { value: '钻头' } })
  fireEvent.compositionEnd(input)
  expect(onSearch).toHaveBeenCalledTimes(1)
  expect(onSearch).toHaveBeenCalledWith('钻头')

  rerender(
    <MobileBottomSelectSheet
      open={false}
      title="选择刀具资料"
      options={[]}
      onClose={vi.fn()}
      onSelect={vi.fn()}
      onSearch={onSearch}
    />,
  )
  expect(onSearch).toHaveBeenLastCalledWith('')
})

it('支持多词交集过滤并按相关度排序展示选项', () => {
  render(
    <MobileBottomSelectSheet
      open
      title="选择刀具资料"
      options={[
        { value: 'tool-2', label: 'T002 | 加长车刀片组合', keywords: 'jccdpzh 合金' },
        { value: 'tool-1', label: 'T001 | 车刀片', keywords: 'cdp 合金' },
        { value: 'tool-3', label: 'T003 | 铣刀', keywords: 'xd 高速钢' },
      ]}
      onClose={vi.fn()}
      onSelect={vi.fn()}
    />,
  )

  const input = screen.getByPlaceholderText('请输入关键词搜索')
  fireEvent.change(input, { target: { value: 'cdp 合金' } })

  const renderedButtons = screen.getAllByRole('button').filter(btn =>
    btn.textContent?.includes('T00'),
  )
  expect(renderedButtons).toHaveLength(2)
  expect(renderedButtons[0].textContent).toContain('T001 | 车刀片')
  expect(renderedButtons[1].textContent).toContain('T002 | 加长车刀片组合')
})
