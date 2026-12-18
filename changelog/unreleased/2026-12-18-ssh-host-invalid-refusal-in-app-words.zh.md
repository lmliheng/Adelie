# ssh 主机表单的拒绝说成应用自己的话

- **Date:** 2026-12-18
- **Type:** fix
- **Scope:** `web`

[English](2026-12-18-ssh-host-invalid-refusal-in-app-words.md)

在「机器管理」页保存 ssh 主机（`POST/PUT /api/projects/:p/machines/ssh-hosts`）时，服务端对
不合格的取值用 400 `ssh_host_invalid` 作答，并在英文原话里逐字写明是哪个字段、哪条规则
（`alias: must be one word without invalid characters; …`）。表单此前把它整个交给
`apiErrorText`，而 `apiErrorText` 有意把 `ssh_host_invalid` 留在服务端原话上 —— 于是中文表单里
不但冒出英文，还一律落在别名字段下面，哪怕服务端点名的是地址、用户、端口或密钥文件。

- 对话框现在把那句拆成「字段」与「规则」，把表单自己对不合格取值用的本地句子放到那个字段下面。
- `ssh_host_exists` 与其他拒绝的落点与句子保持不变；没见过的字段或规则仍保留服务端原话。
- 测试：`ssh-host-refusal.test.ts` 覆盖每个字段与规则的中英句子，以及未知字段 / 规则与其他错误码的兜底。
- 无接口改动、无新依赖。
