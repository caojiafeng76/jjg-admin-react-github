---
name: supabase-rls-patterns
description: 设计、审查或排查员工、角色、查看员、公开扫码入口的 Supabase 行级权限、对象授权、RPC、视图和身份绑定。覆盖授权与拒绝场景。
---

# 数据权限与 RLS

执行遵守[根规则](../../../AGENTS.md)和[数据库脚本说明](../../../docs/Supabase数据库脚本执行说明.md)。仅评审或给方案时保持只读。权限设计稿可说明背景，当前行为要从有效迁移、服务调用和获准环境核实。

## 沿身份和数据流排查

1. 从 [权限注册](../../../src/config/permissionRegistry.ts)、[访问控制](../../../src/config/access.ts)、页面和真实服务入口追到表、视图或 RPC。核对公开匿名、登录用户与服务端特权调用。逐项区分 schema 暴露、对象授权、RLS 和函数内部的业务鉴权。
2. 找出归属链。例如生产工单通过 `employees.auth_user_id` 绑定 `auth.uid()`，再由 `employees.id` 匹配 `production_orders.employee_id`。其他模块可能采用操作人、多人、父表或页面权限，不能照搬工单条件。
3. 查[活动迁移](../../../supabase/migrations/)中 `current_employee_id()`、`is_admin()`、`current_user_is_viewer()`、`current_user_has_permission(...)` 的最新定义和目标表已有策略。核实角色覆盖、停用、未绑定、空归属、父子记录和多条策略合并后的效果。禁止普通用户自行变更身份、绑定或权限字段。

## 按操作验证

| 操作 | 需要验证 |
| --- | --- |
| SELECT / DELETE | `USING` 限制可见或可删的旧行。没有删除需求不新增删除权限 |
| INSERT | `WITH CHECK` 限制新行，测试伪造员工、父单或越权字段 |
| UPDATE | `USING` 检查旧行，`WITH CHECK` 检查新行。建议显式写出两者。仅写 `USING` 时 PostgreSQL 会将条件也用于检查新行。核对读取列时所需的 SELECT 权限和策略 |
| RPC / 视图 | 核对实际执行身份、底层对象权限和行范围。调用成功但影响 0 行时也要确认业务结果 |

优先使用调用者权限。`SECURITY DEFINER` 按函数所有者权限执行，检查所有者能否绕过 RLS、固定安全的 `search_path`、限定对象 schema、核实调用者与业务权限。内部 helper 放在未暴露 schema，收紧默认授权，并保留执行策略需要的权限。已有公开 RPC 核对函数签名、授权和拒绝路径。

新增表、策略及授权应避免中途出现越权窗口。按实际涉及角色验证允许和拒绝、跨员工读取与改归属、查看员写入、停用和未绑定账号。记录哪些是代码或只读核对，哪些由真实身份实测。参见 [PostgreSQL 策略语义](https://www.postgresql.org/docs/current/sql-createpolicy.html)、[函数权限](https://www.postgresql.org/docs/current/sql-createfunction.html)和 [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)。
