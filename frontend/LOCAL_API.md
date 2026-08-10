# 本地 API 测试

这套 API 只会在配置 `DEV_USER_ID` 后工作。线上环境不要配置这个变量；正式上线时必须配置 Cloudflare Access 的 `POLICY_AUD` 和 `TEAM_DOMAIN`，由 Worker 验证登录令牌。

在 `frontend` 目录执行以下步骤：

1. 复制 `.dev.vars.example` 为 `.dev.vars`。
2. 执行 `npx wrangler d1 migrations apply loom --local`，创建本机的 D1 数据库结构。
3. 执行 `npx wrangler d1 execute loom --local --file=dev-seed.sql`，写入一位本地测试用户。
4. 执行 `npm run dev:worker`，在本机运行包含 API 的 Loom。

这些操作只会写入本机的 Wrangler 开发资料；不会连接、读取或修改线上 D1 数据库。首次测试时达人库为空；新增一位“待合作”达人后，系统会自动生成“首次联系”待办，并可在 Dashboard 完成它。

当前 API：

- `GET` / `POST` `/api/creators`
- `PATCH` / `DELETE` `/api/creators/:id`
- `GET` `/api/tasks/today`
- `POST` `/api/tasks/:id/complete`
