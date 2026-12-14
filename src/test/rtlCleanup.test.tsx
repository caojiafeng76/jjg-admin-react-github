import { render } from '@testing-library/react'
import { useEffect } from 'react'
import { describe, expect, it } from 'vitest'

// 守卫 src/test/setup.ts 中的全局 cleanup：每个用例结束后必须卸载已渲染的组件，
// 否则组件内未清理的定时器会在 jsdom 销毁后触发，导致 Vitest 报 unhandled error。
// Vitest 5 默认在每个用例开始前清空 mock 调用记录，使用计数器保留上一个用例的卸载结果。
let unmountCount = 0

function onUnmount() {
  unmountCount++
}

function Probe() {
  useEffect(() => onUnmount, [])
  return <div>rtl cleanup probe</div>
}

describe('testing library cleanup', () => {
  it('renders a component', () => {
    render(<Probe />)
    expect(document.body).toHaveTextContent('rtl cleanup probe')
  })

  it('unmounts components rendered by the previous test', () => {
    expect(unmountCount).toBe(1)
    expect(document.body.innerHTML).toBe('')
  })
})
