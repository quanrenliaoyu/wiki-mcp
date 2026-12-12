import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
const c = new Client({ name: 't', version: '0' })
await c.connect(new StdioClientTransport({ command: 'node', args: ['server.mjs'] }))
console.log((await c.listTools()).tools.map((t) => t.name))
const r = async (name, args) => { const x = await c.callTool({ name, arguments: args }); console.log(`--- ${name}`, JSON.stringify(args), x.isError ? 'ERROR' : ''); console.log(x.content[0].text.slice(0, 700)) }
await r('search_wiki', { query: '呼吸', limit: 4, category: '技法' })
await r('get_entry', { title: '4-7-8呼吸法', section: '核心定义' })
await r('get_entry', { id: 2198 })
await r('related_entries', { id: 2198, limit: 3 })
await r('get_entry', { title: '不存在的词条xyz' })
await c.close()
