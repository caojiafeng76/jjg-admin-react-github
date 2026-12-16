---
name: ant-design
description: 选用或修改 JJG 的 Ant Design 6 组件、属性和主题时核对本地 API。
---

# Ant Design 6

- 复用 [ConfigProvider 与 AntdApp](../../../src/App.tsx) 及[共享组件](../../../src/ui/)。改用法前仅查相关组件，按[本地 CLI 指南](references/antd-cli.md)运行 `bunx --no-install antd info <Component> --format json`。CLI 缺失或结果存疑时核对本地声明、用例与对应版本官方文档，说明依据。
- 优先主题 token、语义化 `classNames` / `styles` 和现有 Tailwind 约定，避免依赖内部 DOM 或全局覆盖 `.ant-*`。检查深浅色。
- 按场景核对稳定 `rowKey`、排序筛选与分页、远程搜索和本地过滤、表单重置、弹窗焦点、图标按钮可访问名称。按[矩阵](../../../.github/ai-task-matrix.md)执行 antd 检查。
