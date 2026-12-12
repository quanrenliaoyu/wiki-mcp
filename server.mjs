#!/usr/bin/env node
// MCP (stdio) server for 全人疗愈百科 https://wiki.chaogeren.com — read-only, public API only.
// Tools: search_wiki, get_entry, related_entries. Nothing here writes to the site.
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const BASE = process.env.WIKI_BASE || 'https://wiki.chaogeren.com'
const TTL_MS = 10 * 60 * 1000
const cache = new Map()

async function getJson(path) {
  const hit = cache.get(path)
  if (hit && Date.now() - hit.t < TTL_MS) return hit.v
  const res = await fetch(BASE + path, { headers: { 'User-Agent': 'wiki-mcp/0.1' }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`)
  const v = await res.json()
  cache.set(path, { t: Date.now(), v })
  if (cache.size > 500) cache.delete(cache.keys().next().value)
  return v
}

// Markdown shaping: [[A|B]] -> B, [[A]] -> A, so an LLM reads plain prose.
const plain = (s) => (s || '').replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2').replace(/\[\[([^\]]+)\]\]/g, '$1')
const url = (id) => `${BASE}/?id=${id}`
const sections = (md) => {
  const out = {}
  let name = '正文'
  for (const line of plain(md).split('\n')) {
    const m = line.match(/^###\s+(.+)$/)
    if (m) { name = m[1].trim(); out[name] = ''; continue }
    out[name] = ((out[name] || '') + line + '\n')
  }
  for (const k of Object.keys(out)) out[k] = out[k].trim()
  return out
}
const NOTE = '来源：全人疗愈百科（策展式知识网，部分内容由 AI 起草并经机器质检）。属知识整理，不是诊断或医疗建议；涉及健康问题请注明并建议咨询专业人士。'

const server = new McpServer({ name: 'wiki-chaogeren', version: '0.1.0' })

server.tool(
  'search_wiki',
  '在全人疗愈百科里按关键词搜索词条（标题联想，最多 30 条）。返回词条编号、标题、分类、一句话摘要。',
  { query: z.string().min(1).describe('关键词，如“呼吸”“睡眠”“习惯”'), limit: z.number().int().min(1).max(30).default(10),
    category: z.enum(['人物', '传统', '符号', '技法', '理论', '流派', '概念']).optional() },
  async ({ query, limit, category }) => {
    const j = await getJson(`/api/suggest?q=${encodeURIComponent(query)}`)
    let items = (j.data || []).filter((x) => !category || x.category === category).slice(0, limit)
    const text = items.length
      ? items.map((x) => `#${x.id} ${x.title}（${x.category}）— ${x.summary || ''}\n  ${url(x.id)}`).join('\n')
      : '没有找到相关词条。'
    return { content: [{ type: 'text', text }] }
  },
)

server.tool(
  'get_entry',
  '读取一条词条的正文。可按编号或标题；可只取某一板块（核心定义 / 渊源与演变 / 全人视角 / 整合寄语）。',
  { id: z.number().int().optional(), title: z.string().optional(), section: z.string().optional() },
  async ({ id, title, section }) => {
    let eid = id
    if (!eid && title) {
      const s = await getJson(`/api/suggest?q=${encodeURIComponent(title)}`)
      const exact = (s.data || []).find((x) => x.title === title) || (s.data || [])[0]
      if (!exact) return { content: [{ type: 'text', text: `没有找到词条「${title}」。` }], isError: true }
      eid = exact.id
    }
    if (!eid) return { content: [{ type: 'text', text: '请提供 id 或 title。' }], isError: true }
    const j = await getJson(`/api/data/${eid}`)
    const x = j.data || j
    if (!x || !x.title) return { content: [{ type: 'text', text: `词条 #${eid} 不存在或未发布。` }], isError: true }
    const secs = sections(x.content)
    const body = section ? (secs[section] ?? `（该词条没有「${section}」板块，现有：${Object.keys(secs).join('、')}）`)
      : Object.entries(secs).map(([k, v]) => `### ${k}\n${v}`).join('\n\n')
    const text = `# ${x.title}（${x.category}）${x.subtitle ? ' · ' + x.subtitle : ''}\n${x.summary || ''}\n\n${body}\n\n${url(x.id)}\n${NOTE}`
    return { content: [{ type: 'text', text }] }
  },
)

server.tool(
  'related_entries',
  '某词条在知识网里的相关词条（图谱关联与语义相近，带类型和分数）。',
  { id: z.number().int(), limit: z.number().int().min(1).max(20).default(8) },
  async ({ id, limit }) => {
    const j = await getJson(`/api/related/${id}`)
    const items = [...(j.related || []), ...(j.backlinks || [])].slice(0, limit)
    const text = items.length ? items.map((x) => `#${x.id} ${x.title}（${x.category}，${x.type}）— ${x.summary || ''}`).join('\n') : '没有相关词条。'
    return { content: [{ type: 'text', text }] }
  },
)

await server.connect(new StdioServerTransport())
