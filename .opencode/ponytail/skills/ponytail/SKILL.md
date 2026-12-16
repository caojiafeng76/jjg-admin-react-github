---
name: ponytail
description: 在 OpenCode 中用 /ponytail 切换精简模式，或按已选强度简化实现。
license: MIT
---

# Ponytail

用 `/ponytail lite|full|ultra|off` 切换。强度只影响等价实现间的取舍。保留用户需求、兼容性、数据一致性、权限、错误处理和无障碍，遵守 `AGENTS.md` 的只读、数据库确认、验证、部署与日志要求。

| 强度 | 实现侧重 |
| --- | --- |
| **lite** | 沿用当前设计，指出有实际收益的简化机会。 |
| **full** | 复用现有入口，避免重复逻辑和无用配置。 |
| **ultra** | 在等价且能验证时，优先消除本次范围内的冗余。 |

确有暂缓处理的限制时，可用 `ponytail:` 注释注明限制和重新评估的条件。
