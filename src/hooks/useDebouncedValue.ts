import { useEffect, useState } from 'react'

/** 输入停顿后再更新值，避免远程检索在连续按键期间频繁发起请求 */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(setDebounced, delay, value)
    return () => clearTimeout(timer)
  }, [delay, value])

  return debounced
}
