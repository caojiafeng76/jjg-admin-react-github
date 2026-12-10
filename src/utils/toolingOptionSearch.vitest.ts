import { beforeAll, describe, expect, it } from 'vitest'

import {
  buildToolingOptionKeywords,
  filterAndRankOptionMatches,
  loadToolingOptionPinyin,
  matchesToolingOptionKeyword,
} from './toolingOptionSearch'

describe('tooling option search', () => {
  beforeAll(async () => {
    await loadToolingOptionPinyin()
  })

  it('matches Chinese tooling fields by pinyin initials', () => {
    const keywords = buildToolingOptionKeywords([
      'T-001',
      '车刀片',
      '合金钻头',
      '硬质合金',
    ])

    expect(matchesToolingOptionKeyword('cdp', keywords)).toBe(true)
    expect(matchesToolingOptionKeyword('hj', keywords)).toBe(true)
    expect(matchesToolingOptionKeyword('yz', keywords)).toBe(true)
  })

  it('supports multi-token matching in arbitrary order', () => {
    const keywords = buildToolingOptionKeywords([
      'T-ABC-001',
      '车刀片',
      'D12*80',
      'HSS',
    ])

    expect(matchesToolingOptionKeyword('cdp hss', keywords)).toBe(true)
    expect(matchesToolingOptionKeyword('hss 12*8 cdp', keywords)).toBe(true)
    expect(matchesToolingOptionKeyword('cdp xiao', keywords)).toBe(false)
  })

  it('keeps existing contains matching for codes and specs', () => {
    const keywords = buildToolingOptionKeywords([
      'T-ABC-001',
      '车刀片',
      'D12*80',
      'HSS',
    ])

    expect(matchesToolingOptionKeyword('abc', keywords)).toBe(true)
    expect(matchesToolingOptionKeyword('12*8', keywords)).toBe(true)
    expect(matchesToolingOptionKeyword('hss', keywords)).toBe(true)
  })

  it('ranks exact and prefix matches above loose substring matches', () => {
    const options = [
      {
        value: '2',
        label: 'T-102 | 加长车刀片组合',
        keywords: buildToolingOptionKeywords(['T-102', '加长车刀片组合', 'D20', '合金']),
      },
      {
        value: '1',
        label: 'T-001 | 车刀片',
        keywords: buildToolingOptionKeywords(['T-001', '车刀片', 'D12', '合金']),
      },
      {
        value: '3',
        label: 'T-201 | 钻头',
        keywords: buildToolingOptionKeywords(['T-201', '钻头', 'D8', 'HSS']),
      },
    ]

    expect(filterAndRankOptionMatches(options, 'cdp').map(item => item.value)).toEqual([
      '1',
      '2',
    ])
    expect(filterAndRankOptionMatches(options, 't-102 hj').map(item => item.value)).toEqual([
      '2',
    ])
  })

  it('keeps working smoothly across more than cache cap entries', () => {
    for (let i = 0; i < 2050; i++) {
      const result = buildToolingOptionKeywords([`刀具${i}`])
      expect(result).toContain('dj')
    }
  })
})
