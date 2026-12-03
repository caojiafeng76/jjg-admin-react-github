import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

import { describe, expect, it, vi } from 'vitest'

import {
  classifyAntdLintIssues,
  filterAntdLintReport,
  findCommonDirectory,
  isBlockingAntdLintIssue,
  planAntdLint,
  runAntdLint,
} from './antd-lint.mjs'

const scriptPath = resolve('scripts/antd-lint.mjs')

function createExists(knownFiles: string[]) {
  const fileSet = new Set(knownFiles)
  return (file: string) => fileSet.has(file)
}

describe('planAntdLint', () => {
  it('defaults to full src scan when no flags or paths are given', () => {
    const plan = planAntdLint()

    expect(plan.mode).toBe('full')
    expect(plan.scanTarget).toBe('src')
    expect(plan.files).toEqual([])
  })

  it('selects only existing src script files and computes common scan directory', () => {
    const existing = [
      'src/features/youmai/YoumaiFieldSearch.tsx',
      'src/features/youmai/queryKeys.ts',
      'scripts/antd-lint.mjs',
      'CHANGELOG.MD',
      'src/index.css',
    ]

    const plan = planAntdLint({
      changed: true,
      collectChanged: () => [
        '.\\src\\features\\youmai\\YoumaiFieldSearch.tsx',
        'src/features/youmai/queryKeys.ts',
        'src/features/youmai/Deleted.tsx',
        'scripts/antd-lint.mjs',
        'CHANGELOG.MD',
        'src/index.css',
      ],
      exists: createExists(existing),
    })

    expect(plan.mode).toBe('targeted')
    expect(plan.scanTarget).toBe('src/features/youmai')
    expect(plan.files).toEqual([
      'src/features/youmai/YoumaiFieldSearch.tsx',
      'src/features/youmai/queryKeys.ts',
    ])
    expect(plan.skippedDeleted).toEqual(['src/features/youmai/Deleted.tsx'])
    expect(plan.skippedNonTarget).toEqual([
      'CHANGELOG.MD',
      'scripts/antd-lint.mjs',
      'src/index.css',
    ])
  })

  it.each(['package.json', 'bun.lock'])('escalates to full src scan when %s changes', (file) => {
    const plan = planAntdLint({
      changed: true,
      collectChanged: () => [file, 'src/ui/FilterBar.tsx'],
      exists: createExists([file, 'src/ui/FilterBar.tsx']),
    })

    expect(plan.mode).toBe('full')
    expect(plan.scanTarget).toBe('src')
    expect(plan.fullReasons).toEqual([file])
  })

  it('skips when only non-src files change', () => {
    const files = ['AGENTS.md', 'scripts/ai-doctor.mjs', 'CHANGELOG.MD']
    const plan = planAntdLint({
      changed: true,
      collectChanged: () => files,
      exists: createExists(files),
    })

    expect(plan.mode).toBe('skip')
    expect(plan.files).toEqual([])
  })

  it('computes deepest common directory cleanly', () => {
    expect(findCommonDirectory(['src/ui/FilterBar.tsx'])).toBe('src/ui/FilterBar.tsx')
    expect(findCommonDirectory(['src/ui/FilterBar.tsx', 'src/features/youmai/index.tsx'])).toBe('src')
  })
})

describe('classifyAntdLintIssues', () => {
  it('blocks error, deprecated, static feedback API, and skipped files', () => {
    const errorIssue = {
      file: 'src/a.tsx',
      line: 1,
      rule: 'performance',
      severity: 'error',
      message: 'Avoid wildcard import from antd.',
    }
    const deprecatedIssue = {
      file: 'src/b.tsx',
      line: 10,
      rule: 'deprecated',
      severity: 'warning',
      message: 'Modal `destroyOnClose` is deprecated, use `destroyOnHidden` instead.',
    }
    const staticFeedbackIssue = {
      file: 'src/c.tsx',
      line: 20,
      rule: 'usage',
      severity: 'warning',
      message: 'Static antd feedback API `message.success` cannot consume ConfigProvider context. Use App.useApp() instead.',
    }
    const uploadWarning = {
      file: 'src/ui/ExcelImportModal.tsx',
      line: 182,
      rule: 'usage',
      severity: 'warning',
      message: 'Upload with controlled `fileList` should provide `onChange`',
    }

    expect(isBlockingAntdLintIssue(errorIssue)).toBe(true)
    expect(isBlockingAntdLintIssue(deprecatedIssue)).toBe(true)
    expect(isBlockingAntdLintIssue(staticFeedbackIssue)).toBe(true)
    expect(isBlockingAntdLintIssue(uploadWarning)).toBe(false)

    const result = classifyAntdLintIssues({
      issues: [errorIssue, deprecatedIssue, staticFeedbackIssue, uploadWarning],
      skippedFiles: [],
    })
    expect(result.blocking).toHaveLength(3)
    expect(result.warnings).toEqual([uploadWarning])
    expect(result.hasBlocking).toBe(true)

    const warningsOnly = classifyAntdLintIssues({
      issues: [uploadWarning],
      skippedFiles: [],
    })
    expect(warningsOnly.hasBlocking).toBe(false)

    const withSkipped = classifyAntdLintIssues({
      issues: [],
      skippedFiles: [{ file: 'src/broken.tsx', reason: 'parse-error', message: 'Unexpected token' }],
    })
    expect(withSkipped.hasBlocking).toBe(true)
  })

  it('filters report items to target files with normalized relative paths', () => {
    const rootDir = process.cwd()
    const filtered = filterAntdLintReport(
      {
        issues: [
          {
            file: resolve(rootDir, 'src/ui/ExcelImportModal.tsx').replaceAll('\\', '/'),
            line: 182,
            rule: 'usage',
            severity: 'warning',
            message: 'Upload warning',
          },
          {
            file: resolve(rootDir, 'src/ui/FilterBar.tsx').replaceAll('\\', '/'),
            line: 10,
            rule: 'deprecated',
            severity: 'warning',
            message: 'Deprecated prop',
          },
        ],
        skippedFiles: [],
      },
      ['src/ui/FilterBar.tsx'],
      rootDir,
    )

    expect(filtered.issues).toEqual([
      {
        file: 'src/ui/FilterBar.tsx',
        line: 10,
        rule: 'deprecated',
        severity: 'warning',
        message: 'Deprecated prop',
      },
    ])
  })
})

describe('antd-lint CLI', () => {
  it('prints usage for --help', () => {
    const result = spawnSync(process.execPath, [scriptPath, '--help'], { encoding: 'utf8' })

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('bun run antd:lint')
    expect(result.stdout).toContain('--changed')
  })

  it('supports --dry-run for default full, targeted, and escalation modes', () => {
    const full = spawnSync(process.execPath, [scriptPath, '--dry-run'], { encoding: 'utf8' })
    expect(full.status).toBe(0)
    expect(full.stdout).toContain('全量扫描 src')

    const targeted = spawnSync(
      process.execPath,
      [scriptPath, '--dry-run', '--changed', 'src/ui/FilterBar.tsx'],
      { encoding: 'utf8' },
    )
    expect(targeted.status).toBe(0)
    expect(targeted.stdout).toContain('将检查 1 个文件')
    expect(targeted.stdout).toContain('src/ui/FilterBar.tsx')

    const escalated = spawnSync(
      process.execPath,
      [scriptPath, '--dry-run', '--changed', 'package.json'],
      { encoding: 'utf8' },
    )
    expect(escalated.status).toBe(0)
    expect(escalated.stdout).toContain('全量扫描 src')
    expect(escalated.stdout).toContain('package.json')
  })

  it('returns exit code 1 for blocking issues and 0 for warnings only', () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

    try {
      const blockingCode = runAntdLint(['--json', 'src/ui/FilterBar.tsx'], {
        execCli: () => ({
          issues: [
            {
              file: resolve(process.cwd(), 'src/ui/FilterBar.tsx').replaceAll('\\', '/'),
              line: 12,
              rule: 'deprecated',
              severity: 'warning',
              message: 'Modal `destroyOnClose` is deprecated',
            },
          ],
          skippedFiles: [],
        }),
      })
      expect(blockingCode).toBe(1)
      const blockingPayload = JSON.parse(String(logSpy.mock.calls.at(-1)?.[0] ?? '{}'))
      expect(blockingPayload.hasBlocking).toBe(true)
      expect(blockingPayload.blocking).toHaveLength(1)

      const warningOnlyCode = runAntdLint(['--json', 'src/ui/ExcelImportModal.tsx'], {
        execCli: () => ({
          issues: [
            {
              file: resolve(process.cwd(), 'src/ui/ExcelImportModal.tsx').replaceAll('\\', '/'),
              line: 182,
              rule: 'usage',
              severity: 'warning',
              message: 'Upload with controlled `fileList` should provide `onChange`',
            },
          ],
          skippedFiles: [],
        }),
      })
      expect(warningOnlyCode).toBe(0)
      const warningPayload = JSON.parse(String(logSpy.mock.calls.at(-1)?.[0] ?? '{}'))
      expect(warningPayload.hasBlocking).toBe(false)
      expect(warningPayload.warnings).toHaveLength(1)
    }
    finally {
      logSpy.mockRestore()
      errorSpy.mockRestore()
    }
  })
})
