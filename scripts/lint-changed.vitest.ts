import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { planChangedLint } from './lint-changed.mjs'

const scriptPath = resolve('scripts/lint-changed.mjs')

function createExists(knownFiles: string[]) {
  const fileSet = new Set(knownFiles)
  return (file: string) => fileSet.has(file)
}

describe('planChangedLint', () => {
  it('selects only existing ESLint-managed files and normalizes paths', () => {
    const existing = [
      'src/features/youmai/YoumaiFieldSearch.tsx',
      'scripts/lint-changed.mjs',
      'skills-lock.json',
      'CHANGELOG.MD',
      'docs/前端交互与反馈规范.md',
      '.agents/skills/vitest/SKILL.md',
      '.serena/project.yml',
      'src/services/database.types.ts',
      'supabase/migrations/20261202_demo.sql',
    ]

    const plan = planChangedLint(
      [
        '.\\src\\features\\youmai\\YoumaiFieldSearch.tsx',
        'scripts/lint-changed.mjs',
        'skills-lock.json',
        'src/deleted/Gone.tsx',
        'CHANGELOG.MD',
        'docs/前端交互与反馈规范.md',
        '.agents/skills/vitest/SKILL.md',
        '.serena/project.yml',
        'src/services/database.types.ts',
        'supabase/migrations/20261202_demo.sql',
      ],
      { exists: createExists(existing) },
    )

    expect(plan.mode).toBe('targeted')
    expect(plan.fullLintReasons).toEqual([])
    expect(plan.files).toEqual([
      'scripts/lint-changed.mjs',
      'skills-lock.json',
      'src/features/youmai/YoumaiFieldSearch.tsx',
    ])
    expect(plan.skippedDeleted).toEqual(['src/deleted/Gone.tsx'])
    expect(plan.skippedNonLintable).toContain('.serena/project.yml')
    expect(plan.skippedNonLintable).toContain('CHANGELOG.MD')
    expect(plan.skippedNonLintable).toContain('src/services/database.types.ts')
  })

  it.each([
    'eslint.config.js',
    'src/index.css',
    'package.json',
    'bun.lock',
  ])('escalates to full eslint when %s changes', (file) => {
    const plan = planChangedLint([file, 'src/App.tsx'], {
      exists: createExists([file, 'src/App.tsx']),
    })

    expect(plan.mode).toBe('full')
    expect(plan.fullLintReasons).toEqual([file])
    expect(plan.files).toEqual([])
  })

  it('skips lint when only markdown, ignored directories, or SQL files change', () => {
    const files = [
      'AGENTS.md',
      'CHANGELOG.MD',
      '.github/ai-task-matrix.md',
      '.serena/project.yml',
      'supabase/migrations/20261202_demo.sql',
    ]
    const plan = planChangedLint(files, { exists: createExists(files) })

    expect(plan.mode).toBe('skip')
    expect(plan.files).toEqual([])
  })
})

describe('lint-changed CLI', () => {
  it('prints usage for --help', () => {
    const result = spawnSync('node', [scriptPath, '--help'], { encoding: 'utf8' })

    expect(result.status).toBe(0)
    expect(result.stdout).toContain('bun run lint:changed')
    expect(result.stdout).toContain('--fix')
  })

  it('supports --dry-run for targeted, fix, and full escalation modes', () => {
    const targeted = spawnSync(
      'node',
      [scriptPath, '--dry-run', '--fix', 'src/features/youmai/YoumaiFieldSearch.tsx'],
      { encoding: 'utf8' },
    )
    expect(targeted.status).toBe(0)
    expect(targeted.stdout).toContain('将检查 1 个文件（含 --fix）')

    const escalated = spawnSync(
      'node',
      [scriptPath, '--dry-run', 'eslint.config.js'],
      { encoding: 'utf8' },
    )
    expect(escalated.status).toBe(0)
    expect(escalated.stdout).toContain('命中全量升级条件')
    expect(escalated.stdout).toContain('eslint.config.js')
  })
})
