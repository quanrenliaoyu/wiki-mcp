# wiki-mcp

让支持 MCP 的 AI 助手查阅[全人疗愈百科](https://wiki.chaogeren.com)。只读，只调用网站的公开接口，不需要密钥。

## 工具

| 工具 | 作用 |
|---|---|
| `search_wiki` | 按关键词搜索词条，可限定分类 |
| `get_entry` | 按编号或标题读正文，可只取某一板块 |
| `related_entries` | 查某个词条的相关词条 |

## 安装

需要 Node.js 18 以上。

```bash
git clone https://github.com/quanrenliaoyu/wiki-mcp.git
cd wiki-mcp && npm install
```

在 MCP 客户端的配置里加入：

```json
{
  "mcpServers": {
    "wiki": { "command": "node", "args": ["/绝对路径/wiki-mcp/server.mjs"] }
  }
}
```

环境变量 `WIKI_BASE` 可以指向另一个兼容的站点。

## 测试

`node test.mjs`（会访问线上百科）。

## 许可

代码以 MIT 许可证发布。百科的词条内容不在此许可范围内。内容部分由 AI 起草并经机器质检，属知识整理，不是诊断或医疗建议。
