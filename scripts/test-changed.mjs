#!/usr/bin/env bun

import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync } from 'node:fs'
import { basename, posix, resolve } from 'node:path'

import {
  isDirectExecution,
  normalizeRepoPath,
  parseChangedCliArgs,
  resolveChangedFiles,
} from './changed-files.mjs'

export const ALL_NODE_TEST_FILES = [
  'scripts/supabase-pooler.test.mjs',
  'scripts/db-sql-guard.test.mjs',
  'aliyun-fc/supabase_proxy/server.test.js',
  'aliyun-fc/syney-store-report/proxy-security.test.js',
]

export const FULL_SUITE_EXACT_FILES = new Set([
  'package.json',
  'bun.lock',
  'vitest.config.ts',
  'vite.config.ts',
  'tsconfig.json',
  'tsconfig.app.json',
  'tsconfig.node.json',
  'src/test/setup.ts',
  'src/test/vitest.d.ts',
  'src/config/queryClient.ts',
  'src/services/supabase.ts',
  'src/services/supabaseFetch.ts',
  'src/utils/errorHandler.ts',
  'src/utils/env.ts',
  'src/store/index.ts',
  'src/App.tsx',
  'src/main.tsx',
])

export const UI_STYLE_GUARD_DOCS = new Set([
  'docs/前端页面风格规范与设计指南.md',
  'docs/前端交互与反馈规范.md',
  'docs/UI设计调研与改版指南.md',
  'docs/UI改版-逐页问题分析与改进方案.md',
  'todolist.md',
])

export const ANTD_SEMANTIC_TABLE_FILES = new Set([
  'src/features/attendance/AttendanceStats/index.tsx',
  'src/features/attendance/AttendanceDetail/AttendanceDetailTable.tsx',
  'src/features/material-transfer/MaterialTransferTable.tsx',
  'src/features/production-report/ProductionDailyReportTable.tsx',
  'src/features/workshop/ProductionScheduling/index.tsx',
])

export const ENGINEERING_GUARD_EXACT_FILES = new Set([
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  'opencode.jsonc',
  '.codex/config.toml',
  '.mcp.json',
  '.claude/settings.local.json',
  '.claude/DEVELOPMENT_WORKFLOW.md',
  '.github/copilot-instructions.md',
  '.github/ai-task-matrix.md',
  'docs/MCP最小接入方案.md',
  'docs/ai-notes/README.md',
  'src/services/CLAUDE.md',
  'src/ui/CLAUDE.md',
  '.github/workflows/ci.yml',
  '.github/hooks/db-destructive-guard.json',
  'eslint.config.js',
  'scripts/sync-skills.mjs',
  'scripts/check-skills.mjs',
  'scripts/db-destructive-guard.mjs',
  'src/services/database.types.ts',
  'src/types/database.types.ts',
  'src/features/extrusion-production/ExtrusionProductionForm.test.tsx',
])

export const ENGINEERING_GUARD_PREFIXES = [
  '.cursor/rules/',
  '.agents/skills/',
  '.claude/skills/',
  '.github/skills/',
  '.opencode/ponytail/',
]

const VITEST_TEST_FILE_RE = /\.(?:test|spec|vitest)\.[cm]?[jt]sx?$/i
const CODE_FILE_RE = /\.[cm]?[jt]sx?$/i
const TS_FILE_RE = /\.tsx?$/i

function isTestFile(filePath) {
  return VITEST_TEST_FILE_RE.test(filePath)
}

function isProductionSrcTsFile(filePath) {
  return (
    filePath.startsWith('src/')
    && TS_FILE_RE.test(filePath)
    && !filePath.endsWith('.d.ts')
    && !isTestFile(filePath)
  )
}

function isFullSuiteTrigger(filePath) {
  if (FULL_SUITE_EXACT_FILES.has(filePath))
    return true

  if (filePath.startsWith('src/contexts/') && isProductionSrcTsFile(filePath))
    return true

  return false
}

export function discoverMigrationTests(rootDir = process.cwd()) {
  const results = []
  const servicesDir = resolve(rootDir, 'src/services')
  if (existsSync(servicesDir)) {
    for (const entry of readdirSync(servicesDir, { withFileTypes: true })) {
      if (entry.isFile() && /migrations?\.(?:test|vitest)\.ts$/i.test(entry.name))
        results.push(`src/services/${entry.name}`)
    }
  }

  const p0Test = 'scripts/p0-database-security-migration.vitest.ts'
  if (existsSync(resolve(rootDir, p0Test)))
    results.push(p0Test)

  return results.sort()
}

function matchNodeTests(filePath) {
  const matched = []

  if (
    filePath === 'scripts/supabase-pooler.mjs'
    || filePath === 'scripts/supabase-pooler.test.mjs'
    || filePath === 'scripts/supabase-cli-utils.mjs'
  ) {
    matched.push('scripts/supabase-pooler.test.mjs')
  }

  if (
    /^scripts\/(?:db-|supabase-db-).*\.m?js$/i.test(filePath)
    || filePath === 'scripts/supabase-cli-utils.mjs'
    || filePath === '.github/hooks/db-destructive-guard.json'
  ) {
    matched.push('scripts/db-sql-guard.test.mjs')
  }

  if (
    filePath.startsWith('aliyun-fc/supabase_proxy/')
    || filePath === 'scripts/package-supabase_proxy-fc.mjs'
  ) {
    matched.push('aliyun-fc/supabase_proxy/server.test.js')
  }

  if (
    filePath.startsWith('aliyun-fc/syney-store-report/')
    || filePath === 'scripts/package-syney-store-report-fc.mjs'
  ) {
    matched.push('aliyun-fc/syney-store-report/proxy-security.test.js')
  }

  if (
    (filePath.startsWith('scripts/') && filePath.endsWith('.test.mjs'))
    || (filePath.startsWith('aliyun-fc/') && filePath.endsWith('.test.js'))
  ) {
    matched.push(filePath)
  }

  return matched
}

function isVitestRelatedCandidate(filePath) {
  if (
    (filePath.startsWith('src/') || filePath.startsWith('api/') || filePath.startsWith('server/'))
    && CODE_FILE_RE.test(filePath)
  ) {
    return true
  }

  if (filePath.startsWith('scripts/') && /\.vitest\.tsx?$/i.test(filePath))
    return true

  return false
}

export function planChangedTests(
  changedFiles,
  {
    rootDir = process.cwd(),
    exists = file => existsSync(resolve(rootDir, file)),
    getMigrationTests = () => discoverMigrationTests(rootDir),
  } = {},
) {
  const normalized = Array.from(
    new Set(changedFiles.map(file => normalizeRepoPath(file, rootDir)).filter(Boolean)),
  ).sort()

  const fullSuiteReasons = normalized.filter(isFullSuiteTrigger)
  if (fullSuiteReasons.length > 0) {
    return {
      mode: 'full',
      changedFiles: normalized,
      fullSuiteReasons,
      nodeTestFiles: [...ALL_NODE_TEST_FILES],
      relatedTargets: [],
      staticGuardTests: [],
      skippedDeletedSources: [],
    }
  }

  const nodeTestSet = new Set()
  const relatedTargetSet = new Set()
  const staticGuardSet = new Set()
  const skippedDeletedSources = []
  let migrationTestsLoaded = false

  for (const file of normalized) {
    // 1. Node 脚本/代理测试
    for (const testFile of matchNodeTests(file)) {
      if (exists(testFile))
        nodeTestSet.add(testFile)
    }

    // 2. Vitest 依赖图追踪目标
    if (isVitestRelatedCandidate(file)) {
      if (exists(file))
        relatedTargetSet.add(file)
      else
        skippedDeletedSources.push(file)
    }

    // 3. 跨模块与非 import 静态扫描守卫
    const isSrcProd = isProductionSrcTsFile(file)
    const isSrcProdTsx = isSrcProd && file.endsWith('.tsx')

    if (
      (isSrcProdTsx && (file.startsWith('src/features/') || file.startsWith('src/pages/') || file.startsWith('src/ui/')))
      || (isSrcProd && file.startsWith('src/utils/'))
      || UI_STYLE_GUARD_DOCS.has(file)
    ) {
      staticGuardSet.add('src/ui/uiStyleConventions.vitest.ts')
    }

    if (isSrcProdTsx)
      staticGuardSet.add('src/ui/iconButtonAccessibility.vitest.ts')

    if (isSrcProd)
      staticGuardSet.add('src/store/useAppStoreSelectors.vitest.ts')

    if (ANTD_SEMANTIC_TABLE_FILES.has(file))
      staticGuardSet.add('src/ui/antdSemanticStyles.vitest.ts')

    if (isSrcProd && (file.startsWith('src/features/') || file.startsWith('src/utils/'))) {
      staticGuardSet.add('src/features/lazyDocumentModules.vitest.ts')

      const siblingLazyTest = posix.join(posix.dirname(file), 'lazyDocumentModules.vitest.ts')
      if (siblingLazyTest !== 'src/features/lazyDocumentModules.vitest.ts' && exists(siblingLazyTest))
        staticGuardSet.add(siblingLazyTest)
    }

    if (
      (isSrcProdTsx && file.startsWith('src/features/') && file.endsWith('Table.tsx'))
      || file === 'src/utils/keyboardTableRow.ts'
    ) {
      staticGuardSet.add('src/utils/keyboardTableIntegration.vitest.ts')
    }

    if (file.startsWith('aliyun-fc/')) {
      staticGuardSet.add('src/services/proxyDiagnosticSanitization.vitest.ts')
      if (file.startsWith('aliyun-fc/syney-store-report/'))
        staticGuardSet.add('src/services/syneyStoreReportFields.vitest.ts')
    }

    if (file === 'scripts/changed-files.mjs') {
      staticGuardSet.add('scripts/test-changed.vitest.ts')
      staticGuardSet.add('scripts/lint-changed.vitest.ts')
    }
    else if (file.startsWith('scripts/') && /\.(?:m?js|ts)$/i.test(file) && !isTestFile(file)) {
      const stem = basename(file).replace(/\.(?:m?js|ts)$/i, '')
      const siblingVitest = `scripts/${stem}.vitest.ts`
      if (exists(siblingVitest))
        staticGuardSet.add(siblingVitest)
    }

    if (file.startsWith('supabase/migrations/') && file.endsWith('.sql') && !migrationTestsLoaded) {
      migrationTestsLoaded = true
      for (const migrationTest of getMigrationTests())
        staticGuardSet.add(migrationTest)
    }

    if (
      ENGINEERING_GUARD_EXACT_FILES.has(file)
      || ENGINEERING_GUARD_PREFIXES.some(prefix => file.startsWith(prefix))
    ) {
      staticGuardSet.add('scripts/engineering-guards.vitest.ts')
    }
  }

  // 避免已在 relatedTargets 中的测试文件重复在静态守卫阶段再跑一次
  const staticGuardTests = Array.from(staticGuardSet)
    .filter(testFile => !relatedTargetSet.has(testFile) && exists(testFile))
    .sort()

  const nodeTestFiles = Array.from(nodeTestSet).sort()
  const relatedTargets = Array.from(relatedTargetSet).sort()
  const hasAnyTest = nodeTestFiles.length > 0 || relatedTargets.length > 0 || staticGuardTests.length > 0

  return {
    mode: hasAnyTest ? 'targeted' : 'skip',
    changedFiles: normalized,
    fullSuiteReasons: [],
    nodeTestFiles,
    relatedTargets,
    staticGuardTests,
    skippedDeletedSources: skippedDeletedSources.sort(),
  }
}

function printHelp() {
  console.log([
    '用法：bun run test:changed [-- --base <ref>] [-- --dry-run] [-- --allow-no-related-tests] [-- <paths...>]',
    '',
    '说明：',
    '  - 默认检测相对 HEAD 的已暂存、未暂存与未跟踪改动文件，按影响范围运行关联测试与静态红线守卫。',
    '  - 改动全局运行时底座或构建/测试配置时自动升级为全量 bun run test。',
    '  - 若源码改动未命中任何关联 Vitest 单测，默认报错退出（防止 0 用例假通过）；',
    '    确认无需新增单测时可加 --allow-no-related-tests 放行并继续运行静态守卫。',
    '  - 支持 --dry-run 仅输出分流计划，不实际运行测试。',
  ].join('\n'))
}

function printPlan(plan) {
  console.log(`[test:changed] 检测到 ${plan.changedFiles.length} 个改动文件`)

  if (plan.mode === 'full') {
    console.log(
      `[test:changed] 命中全量升级条件（${plan.fullSuiteReasons.join('、')}），升级执行全量测试（test:node + vitest run）`,
    )
    return
  }

  if (plan.mode === 'skip') {
    console.log('[test:changed] 未检测到需要运行单测的代码或受检文件改动，本次跳过测试。')
    return
  }

  if (plan.nodeTestFiles.length > 0)
    console.log(`[test:changed] Node 脚本测试 (${plan.nodeTestFiles.length})：${plan.nodeTestFiles.join(', ')}`)

  if (plan.relatedTargets.length > 0)
    console.log(`[test:changed] Vitest 依赖链追踪目标 (${plan.relatedTargets.length})：${plan.relatedTargets.join(', ')}`)

  if (plan.staticGuardTests.length > 0)
    console.log(`[test:changed] 关联静态守卫 (${plan.staticGuardTests.length})：${plan.staticGuardTests.join(', ')}`)

  if (plan.skippedDeletedSources.length > 0) {
    console.log(
      `[test:changed] 已跳过 ${plan.skippedDeletedSources.length} 个已删除源码文件的依赖追踪（由 typecheck 与静态守卫兜底）：${plan.skippedDeletedSources.join(', ')}`,
    )
  }
}

function runNodeCommand(args, rootDir) {
  const result = spawnSync('node', args, {
    cwd: rootDir,
    stdio: 'inherit',
  })

  if (result.error)
    throw result.error

  return result.status ?? 1
}

export function runChangedTests(argv = process.argv.slice(2), { rootDir = process.cwd() } = {}) {
  const { values, positionals } = parseChangedCliArgs(argv, {
    'allow-no-related-tests': { type: 'boolean', default: false },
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
  const plan = planChangedTests(changedFiles, { rootDir })
  printPlan(plan)

  if (values['dry-run'] || plan.mode === 'skip')
    return 0

  const vitestBin = resolve(rootDir, 'node_modules/vitest/vitest.mjs')

  if (plan.mode === 'full') {
    const nodeStatus = runNodeCommand(['--test', ...plan.nodeTestFiles], rootDir)
    if (nodeStatus !== 0)
      return nodeStatus

    return runNodeCommand([vitestBin, 'run'], rootDir)
  }

  if (plan.nodeTestFiles.length > 0) {
    const nodeStatus = runNodeCommand(['--test', ...plan.nodeTestFiles], rootDir)
    if (nodeStatus !== 0)
      return nodeStatus
  }

  if (plan.relatedTargets.length > 0) {
    const relatedArgs = [
      vitestBin,
      'related',
      ...plan.relatedTargets,
      '--run',
      ...(values['allow-no-related-tests'] ? ['--passWithNoTests'] : []),
    ]
    const relatedStatus = runNodeCommand(relatedArgs, rootDir)
    if (relatedStatus !== 0) {
      if (!values['allow-no-related-tests']) {
        console.error(
          '[test:changed] 提示：若上方提示 "No test files found"，说明本次改动源码尚无关联 Vitest 单测；请补充单测，或确认无需新增单测后使用 --allow-no-related-tests 仅运行静态守卫。',
        )
      }
      return relatedStatus
    }
  }

  if (plan.staticGuardTests.length > 0) {
    const guardStatus = runNodeCommand([vitestBin, 'run', ...plan.staticGuardTests], rootDir)
    if (guardStatus !== 0)
      return guardStatus
  }

  return 0
}

if (isDirectExecution(import.meta.url)) {
  try {
    process.exitCode = runChangedTests()
  }
  catch (error) {
    console.error(`[test:changed] ${error.message}`)
    process.exitCode = 1
  }
}
