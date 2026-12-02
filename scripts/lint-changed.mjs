#!/usr/bin/env bun

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'

import {
  isDirectExecution,
  normalizeRepoPath,
  parseChangedCliArgs,
  resolveChangedFiles,
} from './changed-files.mjs'

export const FULL_LINT_TRIGGER_FILES = new Set([
  'eslint.config.js',
  'src/index.css',
  'package.json',
  'bun.lock',
])

export const ESLINT_IGNORED_PREFIXES = [
  'dist/',
  'docs/',
  '.agents/',
  '.claude/',
  '.codegraph/',
  '.codex/',
  '.cursor/',
  '.github/skills/',
  '.opencode/',
  '.serena/',
  '.superpowers/',
  'openspec/',
]

export const ESLINT_IGNORED_EXACT = new Set([
  'supabase/config.toml',
  'src/services/database.types.ts',
])

const ESLINT_SUPPORTED_EXT_RE = /\.(?:[cm]?[jt]sx?|json[c5]?|ya?ml|toml)$/i

function isIgnoredByEslint(filePath) {
  if (ESLINT_IGNORED_EXACT.has(filePath))
    return true

  return ESLINT_IGNORED_PREFIXES.some(prefix => filePath.startsWith(prefix))
}

export function planChangedLint(
  changedFiles,
  { rootDir = process.cwd(), exists = file => existsSync(resolve(rootDir, file)) } = {},
) {
  const normalized = Array.from(
    new Set(changedFiles.map(file => normalizeRepoPath(file, rootDir)).filter(Boolean)),
  ).sort()

  const fullLintReasons = normalized.filter(file => FULL_LINT_TRIGGER_FILES.has(file))
  if (fullLintReasons.length > 0) {
    return {
      mode: 'full',
      changedFiles: normalized,
      fullLintReasons,
      files: [],
      skippedDeleted: [],
      skippedNonLintable: [],
    }
  }

  const files = []
  const skippedDeleted = []
  const skippedNonLintable = []

  for (const file of normalized) {
    if (!exists(file)) {
      skippedDeleted.push(file)
      continue
    }

    if (isIgnoredByEslint(file) || !ESLINT_SUPPORTED_EXT_RE.test(file)) {
      skippedNonLintable.push(file)
      continue
    }

    files.push(file)
  }

  return {
    mode: files.length > 0 ? 'targeted' : 'skip',
    changedFiles: normalized,
    fullLintReasons: [],
    files,
    skippedDeleted,
    skippedNonLintable,
  }
}

function printHelp() {
  console.log([
    '用法：bun run lint:changed [-- --fix] [-- --base <ref>] [-- --dry-run] [-- <paths...>]',
    '',
    '说明：',
    '  - 默认检测相对 HEAD 的已暂存、未暂存与未跟踪改动文件，仅对受 ESLint 管理的文件运行检查。',
    '  - 改动 eslint.config.js、src/index.css、package.json 或 bun.lock 时自动升级为全量 eslint .。',
    '  - 支持 --fix 自动修复（等价于 bun run lint:changed:fix）。',
    '  - 支持 --dry-run 仅打印规划结果，不实际执行 ESLint。',
  ].join('\n'))
}

function printPlan(plan, { fix }) {
  console.log(`[lint:changed] 检测到 ${plan.changedFiles.length} 个改动文件`)

  if (plan.mode === 'full') {
    console.log(
      `[lint:changed] 命中全量升级条件（${plan.fullLintReasons.join('、')}），升级执行全量 eslint .${fix ? ' --fix' : ''}`,
    )
    return
  }

  if (plan.mode === 'skip') {
    console.log('[lint:changed] 未检测到需要 ESLint 检查的改动文件，本次跳过 lint。')
    return
  }

  console.log(
    `[lint:changed] 将检查 ${plan.files.length} 个文件${fix ? '（含 --fix）' : ''}：${plan.files.join(', ')}`,
  )
  if (plan.skippedDeleted.length > 0)
    console.log(`[lint:changed] 已跳过 ${plan.skippedDeleted.length} 个已删除文件`)
  if (plan.skippedNonLintable.length > 0)
    console.log(`[lint:changed] 已跳过 ${plan.skippedNonLintable.length} 个非 ESLint 管理或忽略路径文件`)
}

export function runChangedLint(argv = process.argv.slice(2), { rootDir = process.cwd() } = {}) {
  const { values, positionals } = parseChangedCliArgs(argv, {
    fix: { type: 'boolean', default: false },
  })

  if (values.help) {
    printHelp()
    return 0
  }

  const changedFiles = resolveChangedFiles({
    rootDir,
    baseRef: values.base,
    positionals,
  })
  const plan = planChangedLint(changedFiles, { rootDir })
  printPlan(plan, { fix: values.fix })

  if (values['dry-run'] || plan.mode === 'skip')
    return 0

  const eslintBin = resolve(rootDir, 'node_modules/eslint/bin/eslint.js')
  const args = plan.mode === 'full'
    ? ['.', ...(values.fix ? ['--fix'] : [])]
    : ['--no-warn-ignored', ...(values.fix ? ['--fix'] : []), ...plan.files]

  const result = spawnSync('node', [eslintBin, ...args], {
    cwd: rootDir,
    stdio: 'inherit',
  })

  if (result.error)
    throw result.error

  return result.status ?? 1
}

if (isDirectExecution(import.meta.url)) {
  try {
    process.exitCode = runChangedLint()
  }
  catch (error) {
    console.error(`[lint:changed] ${error.message}`)
    process.exitCode = 1
  }
}
