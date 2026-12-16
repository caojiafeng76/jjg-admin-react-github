---
name: query-before-page-edit
description: 定位 JJG 页面、字段、表单、路由或菜单改动的影响范围。
---

# 页面改动

按实际改动查对应行，沿调用方确认复用的 `src/ui/` 组件和测试。

| 改动 | 核对范围 |
| --- | --- |
| 局部文案 | 来源、共享标签、显示和相关测试。仅涉及文字时无需追查数据库、路由或整套设计文档 |
| 排版、交互 | 按需查[页面风格](../../../docs/前端页面风格规范与设计指南.md)或[反馈](../../../docs/前端交互与反馈规范.md)，验证深浅色、窄屏及受影响状态 |
| antd 用法 | 查对应[组件 API](../ant-design/SKILL.md)与项目封装 |
| 字段、筛选、操作 | 从服务、类型和[缓存](../tanstack-query/SKILL.md)追到 URL、搜索、表格、表单、详情、导入导出和汇总，核实实际读写入口 |
| 路由、菜单、标题、权限 | 按[功能域地图](../../../.github/instructions/project-feature-map.instructions.md)检查懒加载、路由注册、静态授权映射、默认首页、菜单、页头和服务端鉴权。区分登录操作与公开扫码 |
| 新页面 | 先找同域实现，再参考 `src/features/jintan/` 或 `src/features/youmai/` 的容器、表格、表单、搜索与 hooks |

复杂流程覆盖加载、空数据、失败重试和成功反馈。路由可定向运行 `bunx --no-install vitest run src/routes`。
