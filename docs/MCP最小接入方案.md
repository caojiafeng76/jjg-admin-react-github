# 项目工具与 MCP

本地代码、类型与测试足够时直接使用。查依赖文档时可选 Context7 或官方文档。页面验证首选内置浏览器，需外部调试时再用 Chrome DevTools。外部设计稿优先官方 Figma MCP。

## 项目默认值

| 客户端 | 配置与恢复方式 |
| --- | --- |
| Codex | [项目配置](../.codex/config.toml)只停用本地市场中的文档、演示和模板创作插件。需要时移除对应表即可恢复继承。保留浏览器、表格和 PDF 的个人设置。项目不会安装或卸载插件，也不添加 MCP。 |
| Claude Code | [.mcp.json](../.mcp.json) 保留 Context7 与 Chrome DevTools 的启动命令。[项目本地设置](../.claude/settings.local.json)不再预先批准，按需在客户端确认单个服务。已有的个人授权仍可能生效。 |
| OpenCode | [现有配置](../opencode.jsonc)沿用仓库的 v1 格式，两个服务默认关闭。需要时将相应的 `enabled` 改为 `true`。[Ponytail](../.opencode/ponytail/skills/ponytail-help/SKILL.md) 保留六个命令，无已保存模式或个人默认值时不注入指令。`/ponytail full` 开启，`/ponytail off` 关闭。 |

Codex 的[项目配置](https://learn.chatgpt.com/docs/config-file/config-basic)仅在受信任的仓库生效，[插件开关](https://learn.chatgpt.com/docs/config-file/config-reference)不能覆盖工作区托管状态。改动后开新会话核对，必要时重启客户端。`/mcp` 可查看当前连接。`bun run ai:doctor` 检查仓库配置和本机工具链，不能证明服务已连接。

## 数据库

仅用[数据库脚本](Supabase数据库脚本执行说明.md)，禁止通过数据库 MCP、裸命令或直接 API 绕过确认。凭据保留在本机环境或受信存储中。`bun run db:doctor` 会真实连接数据库并预演迁移，检查工具配置时无需执行。
