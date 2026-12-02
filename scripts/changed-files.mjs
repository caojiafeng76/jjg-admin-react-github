import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

const SKIP_WALK_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage'])

export function isDirectExecution(importMetaUrl) {
  if (!process.argv[1])
    return false

  const current = resolve(fileURLToPath(importMetaUrl))
  const entry = resolve(process.argv[1])
  return process.platform === 'win32'
    ? current.toLowerCase() === entry.toLowerCase()
    : current === entry
}

export function normalizeRepoPath(rawPath, rootDir = process.cwd()) {
  if (!rawPath)
    return ''

  const normalized = isAbsolute(rawPath)
    ? relative(rootDir, rawPath)
    : rawPath

  return normalized
    .replaceAll('\\', '/')
    .replace(/^(?:\.\/)+/, '')
    .replace(/\/+$/, '')
}

function walkDirectory(dirPath, rootDir, results) {
  for (const entry of readdirSync(dirPath, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_WALK_DIRS.has(entry.name))
        continue

      const fullChild = join(dirPath, entry.name)
      const relChild = normalizeRepoPath(fullChild, rootDir)
      if (relChild === '.claude/worktrees')
        continue

      walkDirectory(fullChild, rootDir, results)
    }
    else {
      results.push(normalizeRepoPath(join(dirPath, entry.name), rootDir))
    }
  }
}

export function expandInputPaths(rawPaths, rootDir = process.cwd()) {
  const expanded = new Set()

  for (const rawPath of rawPaths) {
    const normalized = normalizeRepoPath(rawPath, rootDir)
    if (!normalized)
      continue

    const fullPath = resolve(rootDir, normalized)
    if (existsSync(fullPath) && statSync(fullPath).isDirectory()) {
      const files = []
      walkDirectory(fullPath, rootDir, files)
      for (const file of files)
        expanded.add(file)
    }
    else {
      expanded.add(normalized)
    }
  }

  return Array.from(expanded).sort()
}

function runGit(args, rootDir) {
  return execFileSync('git', args, {
    cwd: rootDir,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

export function collectGitChangedFiles({ rootDir = process.cwd(), baseRef } = {}) {
  const ref = baseRef?.trim() || 'HEAD'

  try {
    runGit(['rev-parse', '--verify', '--end-of-options', `${ref}^{commit}`], rootDir)
  }
  catch {
    throw new Error(`无法解析 Git 引用 "${ref}"，请确认提交或分支名存在。`)
  }

  const diffOutput = runGit(['diff', '--name-only', '-z', ref, '--'], rootDir)
  const untrackedOutput = runGit(['ls-files', '--others', '--exclude-standard', '-z'], rootDir)

  const files = new Set()
  for (const raw of [...diffOutput.split('\0'), ...untrackedOutput.split('\0')]) {
    const normalized = normalizeRepoPath(raw, rootDir)
    if (normalized)
      files.add(normalized)
  }

  return Array.from(files).sort()
}

export function parseChangedCliArgs(argv, extraOptions = {}) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      'base': { type: 'string' },
      'dry-run': { type: 'boolean', default: false },
      'help': { type: 'boolean', default: false },
      ...extraOptions,
    },
  })

  if (values.base !== undefined && positionals.length > 0)
    throw new Error('不能同时传入 --base 与显式文件路径，请二选一。')

  return { values, positionals }
}

export function resolveChangedFiles({ rootDir = process.cwd(), baseRef, positionals = [] } = {}) {
  if (positionals.length > 0)
    return expandInputPaths(positionals, rootDir)

  return collectGitChangedFiles({ rootDir, baseRef })
}
