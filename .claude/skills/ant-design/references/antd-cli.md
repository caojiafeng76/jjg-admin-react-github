# 本地 Ant Design CLI

依赖由仓库的 `bun.lock` 管理。在仓库根目录运行，PowerShell 中可先设置 `$env:NO_UPDATE_CHECK = '1'`，POSIX shell 中用 `export NO_UPDATE_CHECK=1`。使用本地二进制，跳过升级提示。无需全局安装。

| 目的 | 示例 |
| --- | --- |
| 查看组件属性 | `bunx --no-install antd info Button --format json` |
| 查示例和中文文档 | `bunx --no-install antd demo Button basic --format json`、`bunx --no-install antd doc Table --lang zh --format json` |
| 查样式和主题 | `bunx --no-install antd semantic Button --format json`、`bunx --no-install antd token Button --format json` |
| 项目诊断与用法统计 | `bunx --no-install antd doctor --format json`、`bunx --no-install antd usage ./src --filter Form --format json` |
| 确认 CLI 版本 | `bunx --no-install antd --cli-version`。查询参数 `--version <x.y.z>` 选择目标组件库版本，通常让 CLI 自动识别 |

命令缺失时先用 `bun run ai:doctor` 检查依赖是否齐全，必要时对照 `node_modules/antd/es/` 下的类型与[官方组件文档](https://ant.design/components/overview-cn/)。版本差异或 CLI 异常不触发全局升级、自动报错或对外提交。

[项目检查脚本](../../../../scripts/antd-lint.mjs)自带离线配置，执行 `bun run antd:lint:changed`、`bun run antd:lint -- src/ui/FilterBar.tsx` 或全量 `bun run antd:lint`。检查输出区分阻断与提示，解析失败的跳过文件也会阻断。需要机器可读结果时给仓库脚本传 `-- --json`。
