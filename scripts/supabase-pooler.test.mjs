import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describeDatabaseTarget, prepareCliInvocation, resolveTargetArgs } from './supabase-cli-utils.mjs'
import { buildPoolerConnection, resolvePushTarget } from './supabase-pooler.mjs'

const ref = 'mlcptrkvkseyqxxlfcme'
const cached = `postgresql://postgres.${ref}@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres`

test('pooler keeps temporary password out of command arguments', () => {
  const result = buildPoolerConnection(cached, ref, {
    role: 'cli_login_postgres',
    password: 'temporary:/secret@123',
  })
  assert.equal(new URL(result.url).username, `cli_login_postgres.${ref}`)
  assert.equal(new URL(result.url).password, '')
  assert.equal(result.env.PGPASSWORD, 'temporary:/secret@123')
  assert.equal(new URL(result.url).port, '5432')
})

test('pooler rejects another project and unexpected hosts', () => {
  assert.throws(() =>
    buildPoolerConnection(cached, 'otherproject', {
      role: 'cli_login_postgres',
      password: 'secret',
    }),
  )
  assert.throws(() =>
    buildPoolerConnection(
      cached.replace('pooler.supabase.com', 'example.com'),
      ref,
      { role: 'cli_login_postgres', password: 'secret' },
    ),
  )
})

test('missing login password fails before starting CLI', () => {
  assert.throws(() =>
    buildPoolerConnection(cached, ref, { role: 'cli_login_postgres' }),
  )
})

test('explicit targets stay explicit, including equals syntax', () => {
  assert.equal(resolvePushTarget(['--local'], {}).mode, 'native')
  assert.equal(
    resolvePushTarget(['--db-url=postgresql://example/db'], {}).mode,
    'native',
  )
  assert.equal(resolvePushTarget(['--no-fallback'], {}).mode, 'native')
  assert.equal(
    resolvePushTarget([], { SUPABASE_DB_URL: 'postgresql://example/db' }).mode,
    'native',
  )
  assert.equal(resolvePushTarget([], {}).mode, 'pooler')
  assert.equal(resolvePushTarget(['--linked', '--dry-run'], {}).mode, 'pooler')
})

test('conflicting targets fail before choosing a database', () => {
  assert.throws(() => resolvePushTarget(['--local', '--linked'], {}))
})

test('CLI JSON errors with exit zero are treated as failures and passwords are redacted', async () => {
  const { normalizeCliResult } = await import('./supabase-cli-utils.mjs')
  const result = normalizeCliResult(
    {
      status: 0,
      stdout: '{"_tag":"Error","error":{"message":"secret-value"}}',
      stderr: '',
    },
    ['secret-value'],
  )
  assert.equal(result.status, 1)
  assert.ok(!result.stdout.includes('secret-value'))
  assert.ok(result.stdout.includes('[redacted]'))
})

test('restored migration history preserves every archived source and records provenance', async () => {
  const { readFileSync, readdirSync } = await import('node:fs')
  const { createHash } = await import('node:crypto')
  const root = new URL('../supabase/', import.meta.url)
  const manifest = JSON.parse(
    readFileSync(new URL('migration-history-20260916.json', root), 'utf8'),
  )
  const hash = path =>
    createHash('sha256')
      .update(
        readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n'),
      )
      .digest('hex')
  assert.equal(manifest.migrations.length, 240)
  assert.equal(
    manifest.migrations.filter(row => row.source === 'local-reconstruction')
      .length,
    37,
  )
  const archived = new Set()
  for (const row of manifest.migrations) {
    assert.equal(hash(`migrations/${row.file}`), row.sha256, row.file)
    if (row.archivedFile) {
      archived.add(row.archivedFile)
      assert.equal(
        hash(`migrations-archive/20260916/${row.archivedFile}`),
        row.archivedSha256,
      )
    }
    if (row.source === 'local-reconstruction')
      assert.equal(row.sha256, row.archivedSha256)
    else assert.equal(row.sha256, row.remoteSha256)
  }
  assert.equal(archived.size, 190)
  assert.deepEqual(
    new Set(readdirSync(new URL('migrations-archive/20260916/', root))),
    archived,
  )
})

test('push rejects repeated target or workdir options before resolving credentials', () => {
  assert.throws(() =>
    resolvePushTarget(
      ['--db-url=postgresql://one/db', '--db-url=postgresql://two/db'],
      {},
    ),
  )
  assert.throws(() =>
    resolvePushTarget(['--workdir', 'one', '--workdir=two'], {}),
  )
  assert.throws(() => resolvePushTarget(['--linked=false'], {}))
})

test('query and push translate v2 targets and preserve explicit overrides', () => {
  const url = 'postgresql://user@localhost/postgres'
  const env = { SUPABASE_DB_URL: url }
  assert.deepEqual(resolveTargetArgs([], {}).forwardArgs, ['--remote'])
  assert.deepEqual(resolveTargetArgs(['--linked'], env).forwardArgs, ['--remote'])
  assert.deepEqual(resolveTargetArgs(['--remote=preview'], env).forwardArgs, ['--remote=preview'])
  assert.deepEqual(resolveTargetArgs([], env).forwardArgs, [`--remote=${url}`])
  assert.deepEqual(resolvePushTarget(['--db-url', url], {}).args, [`--remote=${url}`])
  assert.deepEqual(resolvePushTarget(['--remote'], env).args, ['--remote'])
  assert.deepEqual(resolvePushTarget(['--linked', '--no-fallback'], env).args, ['--remote'])
  const local = resolvePushTarget(['--local', '--dry-run'], env)
  assert.deepEqual(prepareCliInvocation(['db', 'push', ...local.args], env, false).cliArgs, ['db', 'push', '--dry-run'])
  for (const flags of [['--remote', '--local'], ['--linked', '--remote=preview'], ['--remote='], ['--yes'], ['--db-url', '--dry-run'], ['--remote', '--remote']])
    assert.throws(() => resolvePushTarget(flags, env))
})

test('v3 preserves CLI prompts for writes and rejects unattended approval', () => {
  const env = { SUPABASE_YES: '1', SUPABASE_PROJECT_ID: 'other', SUPABASE_REMOTE: 'other' }
  for (const command of ['query', 'push']) {
    const args = ['db', command, '--remote']
    assert.throws(() => prepareCliInvocation(args, env, false), /交互终端/)
    assert.throws(() => prepareCliInvocation([...args, '--yes'], env, true))
    const result = prepareCliInvocation(args, env, true)
    assert.equal(result.inherit, true)
    assert.deepEqual(result.childEnv, {})
    assert.deepEqual(result.cliArgs, args)
    const flag = command === 'query' ? '--read-only' : '--dry-run'
    assert.deepEqual(prepareCliInvocation([...args, flag], env, false).cliArgs, ['db', command, flag, '--remote'])
  }
})

test('credentials stay out of the CLI arguments and confirmation target', () => {
  const args = ['db', 'query', '--read-only', '--remote=postgresql://user:pw%2Fsecret@localhost/db']
  const result = prepareCliInvocation(args, {}, false)
  assert.equal(result.childEnv.PGPASSWORD, 'pw/secret')
  assert.equal(result.cliArgs.at(-1), '--remote=postgresql://user@localhost/db')
  assert.equal(describeDatabaseTarget(args), 'postgresql://user@localhost/db')
})

test('a changed project binding changes the reviewed database target', async () => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const dir = mkdtempSync(join(tmpdir(), 'jjg-cli-binding-'))
  try {
    const args = ['--workdir', dir, '--remote']
    const file = join(dir, 'supabase/.temp/project-ref')
    mkdirSync(join(dir, 'supabase/.temp'), { recursive: true })
    writeFileSync(file, 'a'.repeat(20))
    const before = describeDatabaseTarget(args)
    writeFileSync(file, 'b'.repeat(20))
    assert.notEqual(describeDatabaseTarget(args), before)
  }
  finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
