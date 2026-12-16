---
name: tanstack-query
description: 在 JJG 的 React Query 5 中新增或排查查询、分页、写入反馈、缓存失效、预取、请求取消和重试。用于服务端状态及跨页面刷新问题。
---

# TanStack Query 5

[应用入口](../../../src/App.tsx)已通过 [createQueryClient](../../../src/config/queryClient.ts) 注入客户端。业务组件使用现有 Provider 和 `useQueryClient()`。持久化、路由和 Devtools 沿用已有架构。

## 从请求到缓存

1. 找到实际调用的 `src/services/api*.ts`、模块的 `queryKeys.ts`、读取与写入 hook。复用已有 Key 工厂的层级。将所有影响结果的分页、排序、筛选、视图、ID、日期或权限范围纳入键或已有的缓存隔离方案。请求参数和键使用一致的标准化逻辑。
2. 按用途展开 `queryConfig.list`、`detail`、`realtime` 或 `static`。前置条件用 `enabled` 表达。跨页需保留结果时考虑 `placeholderData: keepPreviousData`，识别 `isPlaceholderData`，避免对上一页的数据执行当前页操作。切换账号或数据范围时防止展示旧数据。
3. 需要取消时从 `queryFn: ({ signal }) => ...` 传到每一页和每个批次的 `fetch` 或 Supabase `.abortSignal(signal)`。保留取消语义，交给全局重试和错误边界策略处理。需要表格内重试时参考现有 `throwOnError: false` 和 `TableState` 用法。
4. [网络层](../../../src/services/supabaseFetch.ts)已对 GET/HEAD 网络异常重试，QueryClient 另有分类重试。默认禁止 mutation 自动重试。写入后网络断开时先核实是否已落库。

## 写入和刷新

新 mutation 用 [useMutationWithInvalidation](../../../src/hooks/useMutationWithInvalidation.ts)。`invalidateQueries` 是 Query Key 数组，每个键按前缀匹配，不能把多个键拼成一个。示例来自[金檀配件资料](../../../src/features/jintan/PartsData/useJintanPartsData.ts)和[对应键工厂](../../../src/features/jintan/queryKeys.ts)。

```ts
return useMutationWithInvalidation({
  mutationFn: createJintanPartsData,
  invalidateQueries: [
    jintanKeys.partsData.all,
    jintanKeys.partsInventory.all,
    jintanKeys.monthlyReport.all,
  ],
})
```

- 追踪写入的直接和间接影响，包括数据库触发器、详情、统计和其他标签页。按实际依赖选键，避免重复失效或清空整个缓存。
- [底层 hook](../../../src/hooks/useMutationWithMessage.ts)在成功后默认等待失效请求，再调用传入的 `onSuccess`。`awaitInvalidation: false` 仅用于后续动作不依赖最新数据的场景。失效不保证非活跃查询已重新取数。
- 封装默认静默。由调用处用 `App.useApp()`、[feedbackText](../../../src/utils/feedbackText.ts) 和 `getUserErrorMessage` 统一反馈一次。使用 `mutateAsync` 时处理拒绝，避免回调与 catch 重复提示。
- 涉及库存、金额或状态冲突时，以服务端写入结果为准。确需乐观更新时先取消相关查询、保存快照，失败回滚并处理重叠写入，最后核对服务端状态。

## 按需选择

- 独立请求可并行，动态列表用 `useQueries`。依赖上一步结果时使用真实返回值构造下一步的 key 和参数。
- 普通分页与 `useInfiniteQuery` 的数据结构不同，键要区分。无限分页定义 `initialPageParam`、下一页判据和终止条件。导出全量数据时沿服务层分页读取。
- 预取与实际读取共用查询键和参数。派生展示可用 `select`。避免在查询函数中弹提示或修改其他状态。

## 验证

参考 [hook 测试](../../../src/hooks/useMutationWithInvalidation.vitest.tsx)，各用例隔离 QueryClient。核对筛选切换、取消、后台刷新失败、成功失效、失败反馈和跨页面重新打开。测试重试策略时保留对应配置。按[任务矩阵](../../../.github/ai-task-matrix.md)运行检查。
