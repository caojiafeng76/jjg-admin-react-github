---
name: ponytail-help
description: 解释仓库随附的 OpenCode Ponytail 六个命令、强度和配置优先级。用于 /ponytail-help 或模式使用问题。
---

# Ponytail 帮助

按[本项目插件](../../.opencode/plugins/ponytail.mjs)和[默认配置](../../hooks/ponytail-config.js)说明可用功能。帮助只展示信息，不写配置或切换模式。

| 命令 | 用途 |
| --- | --- |
| [`/ponytail`](../ponytail/SKILL.md) | `lite` 保留现有设计，`full` 主动复用，`ultra` 优先消除可验证的冗余，`off` 关闭注入 |
| [`/ponytail-review`](../ponytail-review/SKILL.md) | 只读评审当前差异中的冗余 |
| [`/ponytail-audit`](../ponytail-audit/SKILL.md) | 只读审查仓库范围的冗余 |
| [`/ponytail-debt`](../ponytail-debt/SKILL.md) | 汇总标有 `ponytail:` 的限制 |
| [`/ponytail-gain`](../ponytail-gain/SKILL.md) | 查看上游基准，区分项目实测 |
| `/ponytail-help` | 查看这份帮助 |

OpenCode 先读 `$XDG_CONFIG_HOME/opencode/.ponytail-active`，未设置 XDG 目录时基于 `~/.config`。有效模式会跨会话保存。切换后从下一条消息起观察效果。用 `/ponytail off` 明确关闭，用 `/ponytail full` 恢复标准强度。

没有有效保存值时依次取环境变量 `PONYTAIL_DEFAULT_MODE`、配置文件的 `defaultMode`。两者均未指定有效值时，普通对话默认不注入，显式执行不带参数的 `/ponytail` 则开启 `full`。配置文件位于 `$XDG_CONFIG_HOME/ponytail/config.json`，无 XDG 设置时 Windows 默认使用 `%APPDATA%\ponytail\config.json`，其他系统使用 `~/.config/ponytail/config.json`。
