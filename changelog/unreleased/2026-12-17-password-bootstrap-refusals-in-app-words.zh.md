# 密码引导的拒绝说成应用自己的话，ssh 原话作为附注

- **Date:** 2026-12-17
- **Type:** fix
- **Scope:** `web`

[English](2026-12-17-password-bootstrap-refusals-in-app-words.md)

用密码连接一台机器的对话框（`POST /ssh-hosts/password/probe` 与 `/password`）会答五个错误码
—— `ssh_target_invalid`、`ssh_login_failed`、`ssh_host_key_changed`、`ssh_key_install_failed` 与
`ssh_host_write_failed` —— 都经 `apiErrorText` 显示；词典里原本一个都没有，中文对话框就印出了
服务端的英文句子。

- 两本词典各补这五个码。其中四个的服务端原句带着具体原因（ssh 的 stderr、known_hosts 的原因、
  文件系统的原话），所以对话框现在画本地化主句，再把服务端原话作为带标签的附注另起一行
  （`bootstrap.detailNote`），与设备桥的 `adbMissingDetail` 同一写法。`ssh_target_invalid` 括号里
  只是内部原因词（`shape` / `port` / `user` 之类），主句已经说清可接受的形式，因此不加附注；
  写 Host 段失败那条固定的英文前缀会被剥掉，附注只留原因本身。
- 新增纯逻辑模块 `features/machines/password-bootstrap-refusal.ts`；对话框的验证与信任两步都走它。
- 测试：`api-error-text.test.ts` 覆盖五个码的中英句子；`password-bootstrap-refusal.test.ts` 钉住
  主句、附注、前缀剥离与无附注的情形；对话框的 e2e 断言本地主句与附注。
- 无接口改动、无新依赖。
