#!/usr/bin/env bun

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import {
  collectGitChangedFiles,
  expandInputPaths,
  isDirectExecution,
  normalizeRepoPath,
  parseChangedCliArgs,
} from './changed-files.mjs'

export const FULL_ANTD_LINT_TRIGGER_FILES = new Set([
  'package.json',
  'bun.lock',
])

const ANTD_LINT_ROOT_PREFIX = 'src/'
const ANTD_LINT_SUPPORTED_EXT_RE = /\.[cm]?[jt]sx?$/i
const STATIC_FEEDBACK_API_RE = /Static antd feedback API/i

function toComparablePath(filePath) {
  return process.platform === 'win32' ? filePath.toLowerCase() : filePath
}

export function findCommonDirectory(files) {
  if (files.length === 0)
    return 'src'

  if (files.length === 1)
    return files[0]

  const dirSegments = files.map(file => file.split('/').slice(0, -1))
  const first = dirSegments[0]
  const common = []

  for (let i = 0; i < first.length; i += 1) {
    const segment = first[i]
    if (dirSegments.every(segments => segments[i] === segment)) {
      common.push(segment)
    }
    else {
      break
    }
  }

  return common.length > 0 ? common.join('/') : 'src'
}

export function planAntdLint({
  changed = false,
  baseRef,
  positionals = [],
  rootDir = process.cwd(),
  exists = file => existsSync(resolve(rootDir, file)),
  collectChanged = () => collectGitChangedFiles({ rootDir, baseRef }),
  expandPaths = paths => expandInputPaths(paths, rootDir),
} = {}) {
  const isFullDefault = !changed && baseRef === undefined && positionals.length === 0
  if (isFullDefault) {
    return {
      mode: 'full',
      scanTarget: 'src',
      files: [],
      changedFiles: [],
      fullReasons: ['默认全量检查'],
      skippedDeleted: [],
      skippedNonTarget: [],
    }
  }

  const rawPaths = positionals.length > 0
    ? expandPaths(positionals)
    : collectChanged()

  const normalized = Array.from(
    new Set(rawPaths.map(file => normalizeRepoPath(file, rootDir)).filter(Boolean)),
  ).sort()

  const fullReasons = normalized.filter(file => FULL_ANTD_LINT_TRIGGER_FILES.has(file))
  if (fullReasons.length > 0) {
    return {
      mode: 'full',
      scanTarget: 'src',
      files: [],
      changedFiles: normalized,
      fullReasons,
      skippedDeleted: [],
      skippedNonTarget: [],
    }
  }

  const files = []
  const skippedDeleted = []
  const skippedNonTarget = []

  for (const file of normalized) {
    if (!exists(file)) {
      skippedDeleted.push(file)
      continue
    }

    if (!file.startsWith(ANTD_LINT_ROOT_PREFIX) || !ANTD_LINT_SUPPORTED_EXT_RE.test(file)) {
      skippedNonTarget.push(file)
      continue
    }

    files.push(file)
  }

  if (files.length === 0) {
    return {
      mode: 'skip',
      scanTarget: '',
      files: [],
      changedFiles: normalized,
      fullReasons: [],
      skippedDeleted,
      skippedNonTarget,
    }
  }

  return {
    mode: 'targeted',
    scanTarget: findCommonDirectory(files),
    files,
    changedFiles: normalized,
    fullReasons: [],
    skippedDeleted,
    skippedNonTarget,
  }
}

export function isBlockingAntdLintIssue(issue) {
  if (!issue)
    return false

  if (issue.severity === 'error')
    return true

  if (issue.rule === 'deprecated')
    return true

  return STATIC_FEEDBACK_API_RE.test(String(issue.message ?? ''))
}

export function filterAntdLintReport(report, targetFiles = [], rootDir = process.cwd()) {
  const targetSet = targetFiles.length > 0
    ? new Set(targetFiles.map(file => toComparablePath(normalizeRepoPath(file, rootDir))))
    : null

  const normalizeAndMatch = (rawFile) => {
    const normalized = normalizeRepoPath(String(rawFile ?? ''), rootDir)
    if (!targetSet)
      return normalized
    return targetSet.has(toComparablePath(normalized)) ? normalized : null
  }

  const issues = []
  for (const issue of report?.issues ?? []) {
    const file = normalizeAndMatch(issue.file)
    if (file !== null)
      issues.push({ ...issue, file })
  }

  const skippedFiles = []
  for (const skipped of report?.skippedFiles ?? []) {
    const file = normalizeAndMatch(skipped.file)
    if (file !== null)
      skippedFiles.push({ ...skipped, file })
  }

  return { issues, skippedFiles }
}

export function classifyAntdLintIssues(report) {
  const blocking = []
  const warnings = []

  for (const issue of report?.issues ?? []) {
    if (isBlockingAntdLintIssue(issue))
      blocking.push(issue)
    else
      warnings.push(issue)
  }

  const skippedFiles = report?.skippedFiles ?? []

  return {
    blocking,
    warnings,
    skippedFiles,
    hasBlocking: blocking.length > 0 || skippedFiles.length > 0,
  }
}

function printHelp() {
  console.log([
    '用法：bun run antd:lint [-- --changed] [-- --base <ref>] [-- --dry-run] [-- --json] [-- <paths...>]',
    '',
    '说明：',
    '  - 默认以离线模式（NO_UPDATE_CHECK=1）扫描全量 src/ 目录。',
    '  - 传入 --changed 或 --base <ref> 时仅检查改动涉及的 src/ 脚本与组件文件；改动 package.json / bun.lock 时自动升级全量。',
    '  - 阻断规则（返回退出码 1）：severity=error（如全量导入 antd）、deprecated（废弃组件/属性）、静态反馈 API（绕过 App.useApp()）以及解析失败跳过文件。',
    '  - 其余 usage / a11y / performance warning 仅输出摘要，不阻断退出码。',
    '  - 支持 --dry-run 仅打印规划结果，不实际执行 @ant-design/cli。',
  ].join('\n'))
}

function printPlan(plan) {
  if (plan.mode === 'full') {
    const reasonText = plan.fullReasons.length > 0
      ? `（${plan.fullReasons.join('、')}）`
      : ''
    console.log(`[antd:lint] 全量扫描 ${plan.scanTarget}${reasonText}`)
    return
  }

  if (plan.mode === 'skip') {
    console.log('[antd:lint] 未检测到需要 Ant Design 检查的 src/ 改动文件，本次跳过。')
    return
  }

  console.log(
    `[antd:lint] 将检查 ${plan.files.length} 个文件（扫描入口：${plan.scanTarget}）：${plan.files.join(', ')}`,
  )
  if (plan.skippedDeleted.length > 0)
    console.log(`[antd:lint] 已跳过 ${plan.skippedDeleted.length} 个已删除文件`)
  if (plan.skippedNonTarget.length > 0)
    console.log(`[antd:lint] 已跳过 ${plan.skippedNonTarget.length} 个非 src/ 脚本文件`)
}

function printClassifiedReport(classified) {
  if (classified.blocking.length > 0) {
    console.error(`[antd:lint] 发现 ${classified.blocking.length} 项阻断问题：`)
    for (const issue of classified.blocking) {
      console.error(`  ✗ ${issue.file}:${issue.line} [${issue.rule}/${issue.severity}] ${issue.message}`)
    }
  }

  if (classified.skippedFiles.length > 0) {
    console.error(`[antd:lint] 有 ${classified.skippedFiles.length} 个文件解析失败被跳过：`)
    for (const skipped of classified.skippedFiles) {
      console.error(`  ✗ ${skipped.file} [${skipped.reason}] ${skipped.message}`)
    }
  }

  if (classified.warnings.length > 0) {
    console.log(`[antd:lint] 非阻断提示 ${classified.warnings.length} 项：`)
    for (const warning of classified.warnings) {
      console.log(`  ⚠ ${warning.file}:${warning.line} [${warning.rule}] ${warning.message}`)
    }
  }

  console.log(
    `[antd:lint] 汇总：阻断 ${classified.blocking.length} 项，提示 ${classified.warnings.length} 项，跳过 ${classified.skippedFiles.length} 个文件`,
  )
}

export function runAntdLint(
  argv = process.argv.slice(2),
  { rootDir = process.cwd(), execCli } = {},
) {
  const { values, positionals } = parseChangedCliArgs(argv, {
    changed: { type: 'boolean', default: false },
    json: { type: 'boolean', default: false },
  })

  if (values.help) {
    printHelp()
    return 0
  }

  const plan = planAntdLint({
    changed: values.changed,
    baseRef: values.base,
    positionals,
    rootDir,
  })

  if (!values.json)
    printPlan(plan)

  if (values['dry-run'] || plan.mode === 'skip') {
    if (values.json) {
      console.log(JSON.stringify({
        mode: plan.mode,
        scanTarget: plan.scanTarget,
        files: plan.files,
        blocking: [],
        warnings: [],
        skippedFiles: [],
        hasBlocking: false,
      }, null, 2))
    }
    return 0
  }

  let parsed
  if (execCli) {
    parsed = execCli(plan)
  }
  else {
    const cliEntry = resolve(rootDir, 'node_modules/@ant-design/cli/dist/index.js')
    if (!existsSync(cliEntry)) {
      throw new Error('未找到本地 @ant-design/cli（node_modules/@ant-design/cli/dist/index.js），请先执行 bun install。')
    }

    const result = spawnSync(
      process.execPath,
      [cliEntry, 'lint', plan.scanTarget, '--format', 'json'],
      {
        cwd: rootDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          NO_UPDATE_CHECK: '1',
        },
        maxBuffer: 10 * 1024 * 1024,
      },
    )

    if (result.error)
      throw result.error

    if (result.status !== 0) {
      const detail = result.stderr?.trim() || result.stdout?.trim() || `exit code ${result.status}`
      throw new Error(`@ant-design/cli 执行失败：${detail}`)
    }

    try {
      parsed = JSON.parse(result.stdout)
    }
    catch (error) {
      throw new Error(`无法解析 @ant-design/cli JSON 输出：${error.message}`)
    }
  }

  const filtered = filterAntdLintReport(
    parsed,
    plan.mode === 'targeted' ? plan.files : [],
    rootDir,
  )
  const classified = classifyAntdLintIssues(filtered)

  if (values.json) {
    console.log(JSON.stringify({
      mode: plan.mode,
      scanTarget: plan.scanTarget,
      ...classified,
    }, null, 2))
  }
  else {
    printClassifiedReport(classified)
  }

  return classified.hasBlocking ? 1 : 0
}

if (isDirectExecution(import.meta.url)) {
  try {
    process.exitCode = runAntdLint()
  }
  catch (error) {
    console.error(`[antd:lint] ${error.message}`)
    process.exitCode = 1
  }
}
