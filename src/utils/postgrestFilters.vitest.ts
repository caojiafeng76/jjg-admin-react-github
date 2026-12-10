import { describe, expect, it } from 'vitest'

import {
  buildPostgrestOrIlikeFilter,
  buildPostgrestOrIlikeFilters,
  escapeLikeLiteral,
} from './postgrestFilters'

describe('buildPostgrestOrIlikeFilter', () => {
  it('keeps ordinary Chinese keywords as a quoted contains pattern', () => {
    expect(buildPostgrestOrIlikeFilter(['username', 'name'], '张三')).toBe(
      'username.ilike."%张三%",name.ilike."%张三%"',
    )
  })

  it('quotes PostgREST delimiters and escapes quotes and backslashes', () => {
    expect(
      buildPostgrestOrIlikeFilter(['tool_code', 'tool_name'], 'A,B(")\\C'),
    ).toBe(
      String.raw`tool_code.ilike."%A,B(\")\\\\C%",tool_name.ilike."%A,B(\")\\\\C%"`,
    )
  })

  it('treats percent and underscore as literal LIKE characters', () => {
    expect(buildPostgrestOrIlikeFilter(['model'], '50%_')).toBe(
      String.raw`model.ilike."%50\\%\\_%"`,
    )
    expect(escapeLikeLiteral('50%_a\\b')).toBe('50\\%\\_a\\\\b')
  })

  it('combines multiple keywords with OR while quoting and escaping each token', () => {
    expect(
      buildPostgrestOrIlikeFilters(['customer_model'], ['SC-752', 'A(1),B%']),
    ).toBe(
      String.raw`customer_model.ilike."%SC-752%",customer_model.ilike."%A(1),B\\%%"`,
    )
  })
})
