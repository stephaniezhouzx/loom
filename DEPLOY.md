# 部署

前端部署在 Cloudflare Workers（Static Assets）上。构建产物分两部分：静态资源在
`frontend/dist/client`，worker 脚本在 `frontend/dist/server/index.js`，由
`npm run build` 一次生成。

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

### 还没做的部分

D1 只能从 worker 访问，浏览器直连不了。所以还需要：

1. 在 `worker/index.js` 里加 `/api/*` 路由（`run_worker_first = true` 已经保证所有请求
   都会进 worker，配置不用再动）。
2. 把 `frontend/src/lib/creatorStore.ts` 的 localStorage 读写换成调这些 API。
   那个文件已经把持久化收拢在一处，页面调用的接口不用动。
3. 认证。D1 不带用户体系，`users` 表需要自己接。内部工具最省事的做法是
   Cloudflare Access，worker 能直接从请求头拿到已认证身份，不用写登录流程——
   但 Access 需要自定义域名，`workers.dev` 上用不了。

## 常见问题

**构建失败、提示 Node 版本**：Vite 8 需要 Node 20+。在构建设置里加环境变量
`NODE_VERSION=22`。

**接入数据库之后**：Supabase 的 key 是构建期注入的，要在 Cloudflare 的构建环境变量
里填 `VITE_SUPABASE_URL` 和 `VITE_SUPABASE_ANON_KEY`，否则自动构建出来的包连不上
数据库。anon key 本身是设计成公开的，安全性依赖 Supabase 的 RLS 策略——上公网前
必须先把 RLS 配好。
