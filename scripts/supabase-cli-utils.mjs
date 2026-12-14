import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export function printUsageAndExit(usageText) {
  console.log(usageText)
  process.exit(0)
}

function optionValue(args, name) {
  const equals = args.find(arg => arg.startsWith(`${name}=`))
  if (equals)
    return equals.slice(name.length + 1)
  const index = args.indexOf(name)
  return index < 0 ? undefined : args[index + 1]
}

// Keep the local marker until the CLI boundary. v3 selects local by omission.
export function resolveTargetArgs(args, env = process.env) {
  const forwarded = []
  let target
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    const flag = arg.split('=')[0]
    if (!['--linked', '--local', '--db-url', '--remote'].includes(flag)) {
      forwarded.push(arg)
      continue
    }
    if (target)
      throw new Error('不能同时指定多个数据库目标。')
    if (flag === '--db-url') {
      const url = arg === flag ? args[++i] : arg.slice(flag.length + 1)
      if (!/^postgres(?:ql)?:\/\//i.test(url ?? ''))
        throw new Error('请指定有效的 PostgreSQL 地址。')
      target = `--remote=${url}`
    }
    else if (flag === '--remote') {
      target = arg
    }
    else {
      if (arg !== flag)
        throw new Error('数据库目标开关请使用独立参数。')
      target = flag === '--local' ? flag : '--remote'
    }
  }
  const targetMode = target ? 'explicit' : env.SUPABASE_DB_URL?.trim() ? 'db-url-env' : 'linked'
  target ??= targetMode === 'db-url-env' ? `--remote=${env.SUPABASE_DB_URL.trim()}` : '--remote'
  if (target.startsWith('--remote=')) {
    const value = target.slice('--remote='.length)
    if (/^postgres(?:ql)?:\/\//i.test(value)) {
      if (!URL.canParse(value) || !new URL(value).hostname)
        throw new Error('无效的数据库地址。')
    }
    else if (!/^\w[\w./-]*$/.test(value) || targetMode === 'db-url-env') {
      throw new Error('远程目标应为项目、分支或 PostgreSQL 地址。')
    }
  }
  return { forwardArgs: [...forwarded, target], targetMode }
}

export function describeDatabaseTarget(args) {
  const connection = args.find(arg => arg.startsWith('--remote='))?.slice('--remote='.length)
  if (connection && /^postgres(?:ql)?:\/\//i.test(connection)) {
    const url = new URL(connection)
    url.password = ''
    url.search = ''
    url.hash = ''
    return url.toString()
  }
  const workdir = resolve(optionValue(args, '--workdir') ?? process.env.SUPABASE_WORKDIR ?? process.cwd())
  if (args.includes('--local'))
    return `local:${workdir}`
  if (connection && /^[a-z]{20}$/.test(connection))
    return `remote:${connection}`
  const ref = readFileSync(resolve(workdir, 'supabase/.temp/project-ref'), 'utf8').trim()
  if (!/^[a-z]{20}$/.test(ref))
    throw new Error('项目绑定无效，请重新运行 supabase link。')
  return `linked:${ref} (${workdir})${connection ? ` branch:${connection}` : ''}`
}

export function normalizeCliResult(result, secrets = []) {
  const redact = value =>
    secrets
      .filter(Boolean)
      .reduce(
        (text, secret) =>
          text
            .replaceAll(secret, '[redacted]')
            .replaceAll(encodeURIComponent(secret), '[redacted]'),
        value ?? '',
      )
  const stdout = redact(result.stdout)
  const stderr = redact(result.stderr)
  const reportedError = `${stdout}\n${stderr}`.split('\n').some((line) => {
    try {
      return JSON.parse(line)._tag === 'Error'
    }
    catch {
      return false
    }
  })
  return {
    ...result,
    stdout,
    stderr,
    status: reportedError ? 1 : result.status,
  }
}

export function prepareCliInvocation(args, env, interactive) {
  const childEnv = { ...env }
  for (const key of Object.keys(childEnv)) {
    if (/^SUPABASE_(?:YES|REMOTE|PROJECT_ID|DB_URL)$/i.test(key))
      delete childEnv[key]
  }
  const [group, command] = args
  const database = group === 'db' && ['query', 'push'].includes(command)
  const targets = args.filter(arg => arg === '--local' || arg === '--remote' || arg.startsWith('--remote='))
  if (database && (targets.length !== 1 || args.some(arg => /^--yes(?:=|$)/.test(arg))))
    throw new Error('数据库命令必须指定唯一目标，不能自动确认。')
  const write = database && (command === 'query' ? !args.includes('--read-only') : !args.includes('--dry-run'))
  const inherit = write && !args.includes('--local')
  if (inherit && !interactive)
    throw new Error('远程写入需要本人在交互终端确认，已停止执行。')
  if (inherit && args.includes('--debug'))
    throw new Error('交互写入不支持调试日志。')
  // Only native interactive prompts can authorize writes. Never forward a shell opt-in.
  const cliArgs = args.filter(arg => !targets.includes(arg))
  if (targets.length && targets[0] !== '--local') {
    let target = targets[0]
    if (/^--remote=postgres(?:ql)?:\/\//i.test(target)) {
      const url = new URL(target.slice('--remote='.length))
      const password = url.password || url.searchParams.get('password')
      if (password) {
        childEnv.PGPASSWORD = url.password ? decodeURIComponent(url.password) : password
        url.password = ''
      }
      url.searchParams.delete('password')
      target = `--remote=${url.toString()}`
    }
    cliArgs.push(target)
  }
  return { cliArgs, childEnv, inherit }
}

export function runSupabaseCli(args, { env = process.env } = {}) {
  const { cliArgs, childEnv, inherit } = prepareCliInvocation(args, env, process.stdin.isTTY && process.stdout.isTTY)
  const result = normalizeCliResult(
    spawnSync(process.execPath, ['x', '--no-install', 'supabase', ...cliArgs], {
      encoding: 'utf8',
      stdio: inherit ? 'inherit' : 'pipe',
      env: childEnv,
      windowsHide: true,
      maxBuffer: 16 * 1024 * 1024,
    }),
    [childEnv.PGPASSWORD, env.PGPASSWORD, env.SUPABASE_DB_PASSWORD, env.SUPABASE_ACCESS_TOKEN],
  )

  if (result.stdout) {
    process.stdout.write(result.stdout)
  }

  if (result.stderr) {
    process.stderr.write(result.stderr)
  }

  return result
}

export function buildCombinedOutput(result) {
  return `${result.stdout ?? ''}\n${result.stderr ?? ''}`
}

export function printFailureDiagnosis({ commandLabel, targetMode, output }) {
  const normalizedOutput = output.toLowerCase()

  if (
    normalizedOutput.includes('docker daemon')
    || normalizedOutput.includes('docker_engine')
    || normalizedOutput.includes('container health')
  ) {
    console.error(
      '\n诊断结果: 当前失败是本地 Docker 容器模式问题，不是 Supabase login 问题。',
    )
    console.error('处理建议:')
    console.error(
      '1. 不要再用 supabase start/status/local 路径执行数据库任务。',
    )
    console.error('2. 远程执行 migration 用 bun run db:push。')
    console.error('3. 只读查询用 bun run db:query -- --file <sql-file>，写入需显式加 --write。')
    console.error('4. 如果确实需要本地容器，再先启动 Docker Desktop。')
    return
  }

  if (
    normalizedOutput.includes('access token not provided')
    || normalizedOutput.includes('failed to load access token')
    || normalizedOutput.includes('you need to be logged in')
    || normalizedOutput.includes('not linked')
    || normalizedOutput.includes('have you run supabase link')
    || normalizedOutput.includes('cannot find project ref')
  ) {
    console.error('\n诊断结果: 当前失败是未登录或未绑定远程项目。')
    console.error('处理建议:')
    console.error('1. 先执行 bunx supabase login。')
    console.error('2. 再执行 bunx supabase link --project-ref <project-ref>。')
    console.error('3. 然后重新运行对应的 db 命令。')
    return
  }

  if (
    normalizedOutput.includes('failed to connect to postgres')
    || normalizedOutput.includes('tls error')
    || normalizedOutput.includes('i/o timeout')
    || normalizedOutput.includes('eof')
  ) {
    console.error(
      `\n诊断结果: ${commandLabel} 在远程数据库连接阶段失败，当前更像网络或直连链路问题，不是 login 问题。`,
    )
    console.error('处理建议:')
    console.error(
      '1. 先执行 bun run db:doctor，确认 login、query、push 分别卡在哪一步。',
    )
    if (targetMode === 'linked') {
      console.error(
        '2. 如果你的网络环境拦截了 linked 直连，改为设置 SUPABASE_DB_URL 后重试。',
      )
    }
    console.error(
      '3. 结构变更使用 bun run db:push:dry-run 检查连接池与迁移历史。',
    )
    console.error(
      '4. 一次性 SQL 使用 bun run db:query；无法连接时先修复 CLI，不绕过保护入口。',
    )
    return
  }

  console.error('\n诊断结果: Supabase CLI 执行失败，但不属于已识别的常见类型。')
  console.error('建议附加 --debug 或先执行 bun run db:doctor 收集诊断信息。')
}
