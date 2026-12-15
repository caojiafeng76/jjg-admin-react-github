# Youmai purchase order Aliyun FC Web function

「优迈成品出库」获取单张采购订单和批量获取未打印订单共用此函数。Supabase Edge Function 在新加坡访问优迈 SRM
（`srm.hzoptimax.com`）时出现登录超时，所以和西尼的入库单、送货单一样，由杭州的函数计算代为访问。

HTTP 入口在 `server/`，优迈业务逻辑在 `supabase/functions/_shared/youmai*.ts`，打包时由 `bun build` 生成单文件 `server.js`。

```bash
bun run fc:package:youmai-purchase-order
```

把 `dist/aliyun-fc/youmai-purchase-order` 整个目录作为代码包上传。

建议配置：

- 地域：华东 1（杭州），开通公网访问
- 函数类型：Web 函数
- 运行环境：自定义运行时，Node.js 22（Debian 11）
- 启动命令：`npm run start`，监听端口 `9000`
- 执行超时：60 秒（单次 SRM 请求超时 20 秒，批量同步每批最多 6 张，处理时限 42 秒）
- 最小实例数：`0`（按需调用）
- HTTP 触发器：请求方法只留 `POST`、`OPTIONS`，认证方式选「无需认证」。默认的「签名认证」会让浏览器无法调用；访问控制由函数内部的登录和权限校验负责

环境变量的真实值只配置在函数计算里，不要提交到仓库。`ALLOWED_ORIGIN` 要列出所有生产域名，用英文逗号分隔，漏掉的域名会返回 403：

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
ALLOWED_ORIGIN=https://your-frontend.example.com,https://your-other-frontend.example.com
YOUMAI_SRM_USERNAME=your_youmai_srm_username
YOUMAI_SRM_PASSWORD=your_youmai_srm_password
```

部署后把函数的 HTTP 触发器地址配置到前端构建环境变量 `VITE_YOUMAI_PURCHASE_ORDER_API_URL`，
然后重新构建前端。清空该变量即可回退到 Edge Function。

每个请求都需要 Supabase 用户 access token，且用户拥有 `page:youmai-finished-goods-stock-out` 权限：

```http
Authorization: Bearer <supabase-user-access-token>
Content-Type: application/json
```

请求体（最大 16 KiB）：

```json
{ "purchaseOrderNo": "HFZDCG20261105001573" }
```

成功响应：

```json
{ "purchaseOrderNo": "HFZDCG20261105001573", "total": 1, "items": [] }
```

## 获取未打印订单

先应用 `20261215050000_youmai_unprinted_orders.sql`，再部署函数、发布前端。批量操作还需要 `feature:youmai.manage`，新增明细时需要查看优迈货品资料。使用请求者的登录身份执行数据库操作。

点击按钮发送 `{ "action": "syncUnprinted" }`。函数查询横畈工厂未打印订单，创建日期从优迈默认的北京时间前十天到明天。优先核对本功能已导入但仍待确认打印的订单，这些订单不受日期限制。客户端按返回的 `remaining` 分批传入 `orderNos` 续查，逐批合并 `results`。

每张订单单独提交，已有完整订单跳过，缺行只补新增待审核明细，数据冲突时暂停整单。整单复核后调用优迈打印接口并回查状态，不调起本机打印。提交结果不确定时保留最多 90 秒的占用，避免重复打印。此操作会真实写入出库明细并改变优迈打印状态，请勿用作健康检查。

## 错误响应

请求失败返回 `{ "error": "..." }`。单张订单的失败原因在成功响应的 `results` 中按单返回。

| 状态码 | 说明 |
|---|---|
| `400` / `413` | 请求体或订单号不合法 |
| `401` / `403` | 未登录、无权限或来源不在 `ALLOWED_ORIGIN` 内 |
| `422` | 可直接展示的业务提示：SRM 登录失败、请求超时、无法连接、未找到订单、没有可导入明细、账号未配置 |
| `429` | 触发限流（scope：`youmai-purchase-order`） |
| `502` | 其他上游错误，只返回通用提示 |
