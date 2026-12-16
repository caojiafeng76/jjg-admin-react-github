---
name: tanstack-query
description: JJG 的 Query Key、分页、请求取消、写入反馈和跨页面缓存刷新。
---

# TanStack Query 5

## 读取

- 对照 `src/services/api*.ts`、模块 `queryKeys.ts` 和 hook。查询参数与键用同一标准化逻辑，包含决定结果的分页、排序、筛选、视图、ID、日期与权限范围。账号或范围切换不能显示旧数据。
- 用现有 [QueryClient](../../../src/config/queryClient.ts) 和 `queryConfig.list`、`detail`、`realtime` 或 `static`。普通和无限分页分键，预取与读取共用键。保留上页结果时识别 `isPlaceholderData`，防止误操作。全量导出沿服务层逐页读取。
- 取消从 `queryFn` 逐页、逐批传 `AbortSignal` 到 `fetch` 或 `.abortSignal(signal)`，由全局处理 AbortError。表格内重试参考 `throwOnError: false` 和 `TableState`。[网络层](../../../src/services/supabaseFetch.ts)有 GET/HEAD 网络重试，客户端另有分类重试。

## 写入

- 新写入用 [useMutationWithInvalidation](../../../src/hooks/useMutationWithInvalidation.ts)。`invalidateQueries` 接收多个独立的前缀键。参照[金檀配件](../../../src/features/jintan/PartsData/useJintanPartsData.ts)与[键工厂](../../../src/features/jintan/queryKeys.ts)，按实际触发器和依赖覆盖列表、详情、库存、月报与其他标签页，避免全量清缓存。
- [底层 hook](../../../src/hooks/useMutationWithMessage.ts)默认等待失效请求再回调。仅后续操作不依赖最新数据时用 `awaitInvalidation: false`。非活跃查询失效后可能重开才取数。
- 默认静默，由调用处用 `App.useApp()`、[feedbackText](../../../src/utils/feedbackText.ts) 和 `getUserErrorMessage` 反馈一次。处理 `mutateAsync` 拒绝，避免重复提示。
- 写入不自动重试，回执丢失先核实落库。乐观更新须考虑取消、快照、回滚和并发，库存、金额与状态以服务端为准。

参照 [hook 测试](../../../src/hooks/useMutationWithInvalidation.vitest.tsx) 隔离 QueryClient，按场景验证切换、取消、后台失败、写入刷新及重开。
