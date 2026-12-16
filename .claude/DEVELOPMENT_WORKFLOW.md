# Claude Code 工作流入口

Claude Code 从根目录 `CLAUDE.md` 导入 [AGENTS.md](../AGENTS.md)。通用开发流程、数据库保护、日志及交付规则在该文件。

- 根据[任务矩阵](../.github/ai-task-matrix.md)选用 skill 和验证命令。
- 通用 skill 维护 `.agents/skills`，按根规则同步到 `.claude/skills`。业务 skill 直接读取 [`.github/skills`](../.github/skills/)，不参与镜像同步。
- 新会话可用 `/context all` 检查已加载的项目规则。
