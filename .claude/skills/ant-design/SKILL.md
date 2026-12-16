---
name: ant-design
description: JJG 的 Ant Design 6 组件选型、属性查询、主题、可访问性和迁移检查。修改 antd 组件用法前查本地 API，修改后运行项目分级检查。
---

# Ant Design 6

1. 先看 [App.tsx](../../../src/App.tsx) 的 `ConfigProvider` 与 `AntdApp`、[共享组件](../../../src/ui/)和页面现有封装。项目使用 React、Vite 和 antd，通用 Pro、X、SSR 方案不作为默认依赖。
2. 改组件用法前按[本地 CLI 指南](references/antd-cli.md)执行 `bunx --no-install antd info <Component> --format json`，确认属性、事件、类型及弃用项。CLI 缺失或结果有疑问时核对锁定版本的声明文件、项目用例和对应版本的官方文档。说清依据或仍有的疑点，不能猜测 API。
3. 遵循[页面风格](../../../docs/前端页面风格规范与设计指南.md)和[交互反馈](../../../docs/前端交互与反馈规范.md)。优先用主题 token、语义化 `classNames` / `styles` 和现有 Tailwind 约定，检查深浅色。避免依赖内部 DOM 或全局覆盖 `.ant-*`。用 `App.useApp()` 获取反馈实例，同一操作只提示一次。
4. 按实际场景核对表格稳定的 `rowKey`、排序筛选分页联动、远程搜索与本地过滤、表单重置、弹窗焦点或图标按钮的可访问名称。
5. 改动后运行 `bun run antd:lint:changed` 或 `bun run antd:lint -- <path>`，另按[任务矩阵](../../../.github/ai-task-matrix.md)验证。只读咨询和评审不执行修复。
