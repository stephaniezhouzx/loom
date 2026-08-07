# 部署

前端部署在 Cloudflare Workers（Static Assets）上。构建产物分两部分：静态资源在
`frontend/dist/client`，worker 脚本在 `frontend/dist/server/index.js`，由
`npm run build` 一次生成。

## 当前状态

已经做完的：

- `frontend/wrangler.toml`：部署配置，两条关键设置见下文。
- `frontend/migrations/0001_initial_schema.sql`：D1 第一阶段建表语句，已用 sqlite3
  验证过约束和查询计划，但**还没有在任何 Cloudflare 账号上真正建库**。

还没做的，都列在文末的「待办」一节。

有一个临时部署跑在 `loom.huaiyuanyao.workers.dev` 上，是手动 `wrangler deploy` 上去的，
不接 GitHub、也没有数据库。正式部署跑起来之后应该把它删掉（`npx wrangler delete`），
避免线上同时存在两份不同步的代码。

## 首次配置

需要一个 Cloudflare 账号（免费版足够）。

1. 注册并登录 <https://dash.cloudflare.com>。
2. Workers & Pages → Create → **Import a repository**，授权 GitHub 后选择本仓库。
   因为 Cloudflare 通过 GitHub App 读取代码，**发起授权的人必须是仓库所有者**，
   协作者（哪怕有 write 权限）装不了这个 App。
3. 按下表填写构建设置：

   | 项 | 值 |
   | --- | --- |
   | Production branch | `master` |
   | Root directory | `frontend` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |

4. 首次部署时 Cloudflare 会让你注册一个 workers.dev 子域名。这个子域名是**账号级**
   的、注册后基本改不了，建议用个人或团队标识而不是 `loom`。最终地址是
   `loom.<子域名>.workers.dev`（`loom` 来自 `wrangler.toml` 里的 `name`）。

配置完成后，任何人 push 到 `master` 都会自动构建部署，协作者不需要 Cloudflare 账号。

## 本地手动部署

平时不需要，排查问题时用：

```bash
cd frontend
npx wrangler login     # 浏览器授权，一次即可
npm run build
npx wrangler deploy
```

注意：自动部署接通后不要再用手动部署，两条路径并存容易出现线上代码和 `master`
不一致。

## wrangler.toml 里两个不能删的设置

这两条都是踩过坑之后加的，看起来多余但都是必需的：

- `not_found_handling = "single-page-application"`
  前端用 `BrowserRouter`，`/creator/:id` 这类深链接必须回退到 `index.html`。
  不能指望 `worker/index.js` 里那段手写回退——通过 assets binding 请求
  `/index.html` 会被默认的 `html_handling` 规范化成重定向，worker 拿不到 HTML，
  结果是深链接直接 404。

- `run_worker_first = true`
  默认情况下能命中静态资源的请求会跳过 worker，那样 `worker/index.js` 里把
  `og:image` 改成绝对地址的逻辑在首页就不会执行，社交分享预览会挂。

## 部署后的验证

改完部署配置后，至少确认这几条（新部署可能有边缘缓存，带上 `?cb=1` 之类的参数绕开）：

```bash
U=https://loom.<子域名>.workers.dev
curl -s -o /dev/null -w '%{http_code}\n' "$U/creator/mia-chen?cb=1"   # 深链接，应为 200
curl -s "$U/?cb=1" | grep -o 'og:image" content="[^"]*"'              # 应为绝对地址
curl -s -o /dev/null -w '%{http_code}\n' "$U/og.png"                  # 应为 200
```

## 数据库

用 Cloudflare D1（托管 SQLite），通过 binding 注入 worker，没有连接串也没有密码。

第一阶段的建表语句在 `frontend/migrations/0001_initial_schema.sql`，覆盖设计文档里的
`users` / `creators` / `collaborations` / `tasks` / `relationship_events` 五张表。

**`database_id` 是账号内唯一的**，所以数据库必须由实际部署账号的持有者创建：

```bash
cd frontend
npx wrangler d1 create loom          # 输出 database_id
```

把输出的 id 填进 `wrangler.toml` 里那段被注释掉的 `[[d1_databases]]`，取消注释，然后：

```bash
npx wrangler d1 migrations apply loom --local    # 先在本地库验证
npx wrangler d1 migrations apply loom --remote   # 再应用到线上
```

漏掉 `--remote` 是最常见的失误：本地建好了、线上还是空的，部署后报 `no such table`。

worker 里这样查（**一定要用 prepare + bind，不要拼字符串**，否则就是 SQL 注入）：

```js
const { results } = await env.DB
  .prepare('SELECT * FROM creators WHERE owner_user_id = ? AND archived_at IS NULL')
  .bind(userId)
  .all()
```

## 常见问题

**构建失败、提示 Node 版本**：Vite 8 需要 Node 20+。在构建设置里加环境变量
`NODE_VERSION=22`。

**`no such table`**：迁移只应用到了本地，漏了 `--remote`。

**部署报找不到 D1 数据库**：`wrangler.toml` 里的 `database_id` 属于另一个 Cloudflare
账号。每个账号都要自己 `wrangler d1 create`。

**改完部署后行为还是旧的**：Cloudflare 边缘缓存。加个 `?cb=1` 之类的参数确认，别急着
改代码——之前排查 SPA 回退时就被这个误导过一次。

---

# 待办

按依赖顺序排列。第 1 步之前，其余都做不了。

## 1. 建库并接上 binding

见上面「数据库」一节。做完这步 `env.DB` 才存在。

## 2. 在 worker 里加 `/api/*` 路由

D1 只能从 worker 访问，浏览器直连不了，所以必须有一层 API。
`run_worker_first = true` 已经保证所有请求都会进 worker，配置不用动，
在 `frontend/worker/index.js` 现有逻辑之前拦一下前缀即可：

```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.pathname.startsWith('/api/')) {
      return handleApi(request, env, url)
    }

    // ……以下是现有的静态资源 / og 改写逻辑
  },
}
```

按设计文档第七节，第一阶段需要打通「达人入库 → 合作推进 → 今日待办 → 任务完成」
四条闭环，对应的端点大致是 `creators` 的增改查、`collaborations` 的创建和推进阶段、
`tasks` 的今日列表和完成动作。

写查询时**一律用 `prepare` + `bind`，不要拼字符串**。

## 3. 把前端的三处数据源换成 API

现在有三份互相独立的数据，都要迁到数据库：

| 现状 | 位置 | 迁移目标 |
| --- | --- | --- |
| localStorage + 种子数据 | `src/lib/creatorStore.ts` | `creators` API |
| 静态数组 | `src/data/collaborations.ts` | `collaborations` 表 |
| 静态数组 | `src/data/todoItems.ts` | `tasks` 表 |

`creatorStore.ts` 最好改：它已经把所有读写收拢在一个文件里，页面用的
`useCreators` / `createCreator` / `updateCreator` / `removeCreator` 四个接口可以保持不变，
只把内部实现从 localStorage 换成 fetch。

`todoItems.ts` 改动最大：现在的静态待办没有截止时间和优先级，而 Dashboard 的排序
规则依赖这两个字段（`tasks.due_at` 和 `tasks.priority`）。而且现在「点击完成」是纯前端
状态，刷新就回来了，要改成落库。

种子数据（`src/data/creators.ts` 里那批达人）可以用
`wrangler d1 execute loom --remote --file=...` 一次性导入。注意数据库里存的是英文代码，
比如 `待合作` → `prospect`、`内容质量好` → `content_quality`，映射关系见迁移文件里的
CHECK 约束。

## 4. 认证

D1 不带用户体系，`users` 表现在没有任何东西往里写，而 `creators.owner_user_id`、
`tasks.assigned_to_user_id` 都是 NOT NULL 外键——**没有认证就没法插入任何业务数据**。

最省事的做法是 Cloudflare Access（Zero Trust）：在域名前面加一道登录墙，worker 直接从
请求头拿到已认证的身份，不用自己写登录流程，免费额度 50 人。

但 **Access 需要自定义域名，`workers.dev` 上用不了**。所以如果走这条路，买域名这一步
要提前到这里。域名在 Cloudflare Registrar 按成本价买，`.com` 十几美元一年，注册完就已经
在 Cloudflare 里，DNS 不用另配。绑定时在 `wrangler.toml` 里加：

```toml
routes = [
  { pattern = "loom.你的域名.com", custom_domain = true }
]
```

## 5. 遗留问题

**`relationship_events.event_type` 的取值范围没定死。** 迁移里按设计文档放了五个值
（`sample_sent` / `delivered` / `guide_sent` / `ad_code_requested` / `review_done`），
但文档原文写的是「等」，说明没穷举。现在加新事件类型要走一次迁移。如果事件类型
还会频繁变，可以去掉那个 CHECK 改成应用层校验。

**`worker/index.js` 里有一段死代码。** 那个 `if (response.status === 404 …)` 的 SPA 回退
分支永远进不去——`not_found_handling` 已经在它之前把未命中路径处理掉了。留着不影响
运行，只是会让人误以为回退逻辑靠它。og 改写那部分仍然有效、仍然需要
`run_worker_first`，别一起删掉。

**第二阶段的两张表。** `contents` 和 `creator_snapshots` 还没写迁移。达人详情页的
GMV、播放量、互动率这些指标要等它们落地之后才能真正由数据聚合出来，现在页面上是写死的。
