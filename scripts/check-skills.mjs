import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { JSONC, markdown, TOML, YAML } from 'bun'
import { SKILLS_SOURCE_DIR } from './sync-skills.mjs'

// Claude 镜像的逐文件一致性由工程守卫另行检查。
const roots = [SKILLS_SOURCE_DIR, '.github/skills', '.opencode/ponytail/skills']
const documents = [
  'AGENTS.md',
  'README.md',
  '.github/ai-task-matrix.md',
  '.github/copilot-instructions.md',
  '.claude/DEVELOPMENT_WORKFLOW.md',
  'docs/MCP最小接入方案.md',
  'docs/ai-notes/README.md',
  'src/services/CLAUDE.md',
  'src/ui/CLAUDE.md',
]
let skillCount = 0

// 只解析仓库配置，不启动服务器或读取用户的授权信息。
TOML.parse(readFileSync('.codex/config.toml', 'utf8'))
JSONC.parse(readFileSync('opencode.jsonc', 'utf8'))
const { mcpServers } = JSON.parse(readFileSync('.mcp.json', 'utf8'))
const claude = JSON.parse(readFileSync('.claude/settings.local.json', 'utf8'))
for (const name of claude.enabledMcpjsonServers ?? [])
  assert.ok(Object.hasOwn(mcpServers, name), `Claude 预先批准了未注册的 MCP 服务 ${name}`)

for (const root of roots) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.'))
      continue

    const dir = join(root, entry.name)
    const file = join(dir, 'SKILL.md')
    const header = readFileSync(file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/)
    assert.ok(header, `${file} 缺少 YAML 头`)
    const meta = YAML.parse(header[1])
    assert.equal(meta?.name, entry.name, `${file} 的 name 与目录不一致`)
    assert.ok(typeof meta?.description === 'string' && meta.description.trim(), `${file} 缺少 description`)
    skillCount++
    for (const doc of readdirSync(dir, { withFileTypes: true, recursive: true })) {
      if (doc.isFile() && doc.name.endsWith('.md'))
        documents.push(join(doc.parentPath, doc.name))
    }
  }
}

for (const file of documents) {
  markdown.render(readFileSync(file, 'utf8'), {
    link(text, { href }) {
      if (!/^(?:[a-z][\w+.-]*:|#|\/\/)/i.test(href)) {
        const target = decodeURIComponent(href.split(/[?#]/)[0])
        assert.ok(existsSync(resolve(dirname(file), target)), `${file} 引用不存在的路径 ${target}`)
      }
      return text
    },
  })
}

console.log(`已核对 ${skillCount} 个 skill 的元数据和 ${documents.length} 份文档的本地链接。`)
