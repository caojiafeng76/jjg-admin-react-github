---
name: supabase-postgres-best-practices
description: JJG 的 PostgreSQL 表结构、SQL、迁移、索引、RLS、函数、锁、并发与查询性能分析。按问题选择相关规则，涉及执行时配合仓库 Supabase 入口。
license: MIT
metadata:
  author: supabase
  version: "1.1.1"
  organization: Supabase
  date: January 2026
  abstract: Comprehensive Postgres performance optimization guide for developers using Supabase and Postgres. Contains performance rules across 8 categories, prioritized by impact from critical (query performance, connection management) to incremental (advanced features). Each rule includes detailed explanations, incorrect vs. correct SQL examples, query plan analysis, and specific performance metrics to guide automated optimization and code generation.
---

# Supabase Postgres Best Practices

## 在 JJG 使用

- 先按[根规则](../../../AGENTS.md)和 [Supabase skill](../supabase/SKILL.md)区分只读分析、编写迁移、预演和实际执行。示例 SQL 只说明模式，不能当作操作授权或直接在生产执行。迁移、写入及确认均走仓库保护入口。
- 从当前表结构、调用方和错误或计划出发，按下表前缀选择单篇参考。核对已有索引、约束、触发器、[RLS 和函数权限](../../../.github/skills/supabase-rls-patterns/SKILL.md)。示例中的租户变量、角色和性能数字不能直接套用。
- 慢查询先查无执行的 `EXPLAIN`。`EXPLAIN ANALYZE` 会实际运行语句，需核对成本、读写及函数副作用。排查时不重置共享统计或擅自改扩展、运行参数和权限。并发结论区分静态推断与真实多会话测试。

## Rule Categories by Priority

| Priority | Category | Impact | Prefix |
|----------|----------|--------|--------|
| 1 | Query Performance | CRITICAL | `query-` |
| 2 | Connection Management | CRITICAL | `conn-` |
| 3 | Security & RLS | CRITICAL | `security-` |
| 4 | Schema Design | HIGH | `schema-` |
| 5 | Concurrency & Locking | MEDIUM-HIGH | `lock-` |
| 6 | Data Access Patterns | MEDIUM | `data-` |
| 7 | Monitoring & Diagnostics | LOW-MEDIUM | `monitor-` |
| 8 | Advanced Features | LOW | `advanced-` |

## How to Use

Read individual rule files for detailed explanations and SQL examples:

```
references/query-missing-indexes.md
references/query-partial-indexes.md
references/_sections.md
```

Each rule file contains:
- Brief explanation of why it matters
- Incorrect SQL example with explanation
- Correct SQL example with explanation
- Optional EXPLAIN output or metrics
- Additional context and references
- Supabase-specific notes (when applicable)

## References

- https://www.postgresql.org/docs/current/
- https://supabase.com/docs
- https://wiki.postgresql.org/wiki/Performance_Optimization
- https://supabase.com/docs/guides/database/overview
- https://supabase.com/docs/guides/auth/row-level-security
