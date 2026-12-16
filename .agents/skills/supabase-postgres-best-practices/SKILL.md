---
name: supabase-postgres-best-practices
description: 分析 JJG 的 PostgreSQL 表设计、执行计划、索引、锁和并发。
license: MIT
metadata:
  author: supabase
  version: "1.1.1"
  organization: Supabase
  date: January 2026
  abstract: PostgreSQL schema, security, concurrency and performance references for Supabase.
---

# PostgreSQL 设计与调优

从实际 SQL、现有索引、约束、触发器与调用方出发。在 [references](references/) 按问题选单篇。查计划与索引用 `monitor-*`、`query-*`，连接用 `conn-*`，设计用 `schema-*`，并发用 `lock-*`，数据访问用 `data-*`，特殊类型用 `advanced-*`。授权结合 `security-*` 和[项目 RLS](../../../.github/skills/supabase-rls-patterns/SKILL.md)。

示例中的租户、角色与性能数据仅供参考。执行遵循[仓库 Supabase 入口](../supabase/SKILL.md)。先用 `EXPLAIN` 评估，`EXPLAIN ANALYZE` 会真实执行，先核实授权、成本与函数副作用。不重置共享统计或擅改扩展、参数与权限。并发结论区分静态推断和多会话实测。
