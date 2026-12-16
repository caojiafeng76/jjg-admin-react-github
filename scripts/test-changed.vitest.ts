import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ALL_NODE_TEST_FILES, planChangedTests } from './test-changed.mjs'

const scriptPath = resolve('scripts/test-changed.mjs')

function createExists(knownFiles: string[]) {
  const fileSet = new Set(knownFiles)
  return (file: string) => fileSet.has(file)
}

const DEFAULT_GUARDS = [
  'src/ui/uiStyleConventions.vitest.ts',
  'src/ui/iconButtonAccessibility.vitest.ts',
  'src/store/useAppStoreSelectors.vitest.ts',
  'src/ui/antdSemanticStyles.vitest.ts',
  'src/features/lazyDocumentModules.vitest.ts',
  'src/features/syney/PoList/lazyDocumentModules.vitest.ts',
  'src/utils/keyboardTableIntegration.vitest.ts',
  'src/services/proxyDiagnosticSanitization.vitest.ts',
  'src/services/syneyStoreReportFields.vitest.ts',
  'scripts/engineering-guards.vitest.ts',
  'scripts/check-changelog.vitest.ts',
  'scripts/test-changed.vitest.ts',
  'scripts/lint-changed.vitest.ts',
  ...ALL_NODE_TEST_FILES,
]

describe('planChangedTests', () => {
  it('keeps single business feature edits in targeted mode with static guards', () => {
    const file = 'src/features/youmai/YoumaiFieldSearch.tsx'
    const plan = planChangedTests([file], {
      exists: createExists([file, ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.fullSuiteReasons).toEqual([])
    expect(plan.nodeTestFiles).toEqual([])
    expect(plan.relatedTargets).toEqual([file])
    expect(plan.staticGuardTests).toEqual([
      'src/features/lazyDocumentModules.vitest.ts',
      'src/store/useAppStoreSelectors.vitest.ts',
      'src/ui/iconButtonAccessibility.vitest.ts',
      'src/ui/uiStyleConventions.vitest.ts',
    ])
  })

  it('does not escalate new business module additions (routes, permissionRegistry, MainMenu)', () => {
    const newModuleFiles = [
      'src/features/new-module/index.tsx',
      'src/features/new-module/NewModuleTable.tsx',
      'src/features/new-module/NewModule.vitest.tsx',
      'src/services/apiNewModule.ts',
      'src/routes/lazyPages.ts',
      'src/routes/modules/inventoryRoutes.ts',
      'src/routes/pagePermissionRoutes.ts',
      'src/config/permissionRegistry.ts',
      'src/ui/MainMenu.tsx',
      'src/pages/dashboardChangelog.ts',
    ]

    const plan = planChangedTests(newModuleFiles, {
      exists: createExists([...newModuleFiles, ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.fullSuiteReasons).toEqual([])
    expect(plan.relatedTargets).toEqual([...newModuleFiles].sort())
    expect(plan.staticGuardTests).toContain('src/utils/keyboardTableIntegration.vitest.ts')
    expect(plan.staticGuardTests).toContain('src/ui/uiStyleConventions.vitest.ts')
  })

  it('runs only the edited test file when no production source changed', () => {
    const testFile = 'src/features/youmai/YoumaiFieldSearch.vitest.tsx'
    const plan = planChangedTests([testFile], {
      exists: createExists([testFile, ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.relatedTargets).toEqual([testFile])
    expect(plan.staticGuardTests).toEqual([])
  })

  it('deduplicates static guard tests already present in relatedTargets', () => {
    const files = [
      'src/features/youmai/YoumaiFieldSearch.tsx',
      'src/ui/uiStyleConventions.vitest.ts',
    ]
    const plan = planChangedTests(files, {
      exists: createExists([...files, ...DEFAULT_GUARDS]),
    })

    expect(plan.relatedTargets).toContain('src/ui/uiStyleConventions.vitest.ts')
    expect(plan.staticGuardTests).not.toContain('src/ui/uiStyleConventions.vitest.ts')
  })

  it('includes sibling lazyDocumentModules and antdSemanticStyles guards when relevant files change', () => {
    const files = [
      'src/features/syney/PoList/usePrint.ts',
      'src/features/material-transfer/MaterialTransferTable.tsx',
    ]
    const plan = planChangedTests(files, {
      exists: createExists([...files, ...DEFAULT_GUARDS]),
    })

    expect(plan.staticGuardTests).toContain('src/features/syney/PoList/lazyDocumentModules.vitest.ts')
    expect(plan.staticGuardTests).toContain('src/ui/antdSemanticStyles.vitest.ts')
    expect(plan.staticGuardTests).toContain('src/utils/keyboardTableIntegration.vitest.ts')
  })

  it.each([
    'package.json',
    'vitest.config.ts',
    'tsconfig.app.json',
    'src/test/setup.ts',
    'src/config/queryClient.ts',
    'src/services/supabase.ts',
    'src/utils/errorHandler.ts',
    'src/contexts/AuthContext.tsx',
    'src/store/index.ts',
    'src/App.tsx',
  ])('escalates to full test suite when global foundation file %s changes', (file) => {
    const plan = planChangedTests([file], {
      exists: createExists([file, ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('full')
    expect(plan.fullSuiteReasons).toEqual([file])
    expect(plan.nodeTestFiles).toEqual(ALL_NODE_TEST_FILES)
  })

  it('does not escalate when only a context test file changes', () => {
    const testFile = 'src/contexts/AuthContext.vitest.tsx'
    const plan = planChangedTests([testFile], {
      exists: createExists([testFile, ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.relatedTargets).toEqual([testFile])
  })

  it('routes script and aliyun-fc edits to matching node and static Vitest suites', () => {
    const files = [
      'scripts/db-sql-guard.mjs',
      'scripts/check-changelog.mjs',
      'scripts/changed-files.mjs',
      'aliyun-fc/syney-store-report/proxy-security.js',
    ]
    const plan = planChangedTests(files, {
      exists: createExists([...files, ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.nodeTestFiles).toEqual([
      'aliyun-fc/syney-store-report/proxy-security.test.js',
      'scripts/db-sql-guard.test.mjs',
    ])
    expect(plan.staticGuardTests).toEqual([
      'scripts/check-changelog.vitest.ts',
      'scripts/lint-changed.vitest.ts',
      'scripts/test-changed.vitest.ts',
      'src/services/proxyDiagnosticSanitization.vitest.ts',
      'src/services/syneyStoreReportFields.vitest.ts',
    ])
  })

  it('routes rule, skill, and SQL migration edits to their respective guard suites', () => {
    const migrationTests = [
      'scripts/p0-database-security-migration.vitest.ts',
      'src/services/syneyAtomicMigration.vitest.ts',
    ]
    const plan = planChangedTests(
      ['AGENTS.md', '.agents/skills/vitest/SKILL.md', 'supabase/migrations/20261202_demo.sql'],
      {
        exists: createExists([...DEFAULT_GUARDS, ...migrationTests]),
        getMigrationTests: () => migrationTests,
      },
    )

    expect(plan.mode).toBe('targeted')
    expect(plan.relatedTargets).toEqual([])
    expect(plan.staticGuardTests).toEqual([
      'scripts/engineering-guards.vitest.ts',
      'scripts/p0-database-security-migration.vitest.ts',
      'src/services/syneyAtomicMigration.vitest.ts',
    ])
  })

  it.each([
    '.codex/config.toml',
    '.mcp.json',
    '.claude/settings.local.json',
    'opencode.jsonc',
    'docs/MCP最小接入方案.md',
    'docs/ai-notes/README.md',
    '.github/skills/business-rules-engine/SKILL.md',
    '.opencode/ponytail/skills/ponytail/SKILL.md',
    '.opencode/ponytail/.opencode/command/ponytail.md',
    '.opencode/ponytail/hooks/ponytail-instructions.js',
    'src/services/CLAUDE.md',
  ])('checks the engineering guards for an isolated edit to %s', (file) => {
    const plan = planChangedTests([file], { exists: createExists(DEFAULT_GUARDS) })
    expect(plan.staticGuardTests).toEqual(['scripts/engineering-guards.vitest.ts'])
  })

  it('handles deleted source files without passing missing paths to vitest related', () => {
    const plan = planChangedTests(['src/features/old/RemovedPage.tsx'], {
      exists: createExists(DEFAULT_GUARDS),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.relatedTargets).toEqual([])
    expect(plan.skippedDeletedSources).toEqual(['src/features/old/RemovedPage.tsx'])
    expect(plan.staticGuardTests).toContain('src/ui/uiStyleConventions.vitest.ts')
  })

  it('skips tests when only unguarded docs or tool metadata files change', () => {
    const plan = planChangedTests(['CHANGELOG.MD', 'README.md', '.serena/project.yml'], {
      exists: createExists(['CHANGELOG.MD', 'README.md', '.serena/project.yml', ...DEFAULT_GUARDS]),
    })

    expect(plan.mode).toBe('skip')
    expect(plan.nodeTestFiles).toEqual([])
    expect(plan.relatedTargets).toEqual([])
    expect(plan.staticGuardTests).toEqual([])
  })
})

describe('test-changed CLI', () => {
  it('prints usage for --help', () => {
    const result = spawnSync('node', [scriptPath, '--help'], { encoding: 'utf8' })

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('bun run test:changed')
    expect(result.stdout).toContain('--allow-no-related-tests')
  })

  it('supports --dry-run for targeted and full escalation paths', () => {
    const targeted = spawnSync(
      'node',
      [scriptPath, '--dry-run', 'src/features/youmai/YoumaiFieldSearch.tsx'],
      { encoding: 'utf8' },
    )
    expect(targeted.status).toBe(0)
    expect(targeted.stdout).toContain('Vitest 依赖链追踪目标 (1)')
    expect(targeted.stdout).toContain('src/ui/uiStyleConventions.vitest.ts')

    const escalated = spawnSync(
      'node',
      [scriptPath, '--dry-run', 'vitest.config.ts'],
      { encoding: 'utf8' },
    )
    expect(escalated.status).toBe(0)
    expect(escalated.stdout).toContain('命中全量升级条件')
    expect(escalated.stdout).toContain('vitest.config.ts')
  })
})
