# 给机器生成的那把钥匙现在一定 ssh 读得了

- **日期：** 2026-12-11
- **类型：** fix
- **范围：** `server`

[English](2026-12-11-machine-key-retry.md)

「用密码登录一次」接一台机器时，这条流程会生成一对 ed25519 密钥，把公钥那一半装进
`authorized_keys`。ssh2 1.17.0（最新版）拼这把公钥的线格式时，把 DER 里所有前导零字节都剥掉了，
可它想剥的只是 DER 自己的「未用位数」那一个字节；当密钥本身也以 0x00 开头时（约 286 对里有
一对），公钥就少一个字节，ssh2 与 ssh 都拒收（`Malformed OpenSSH public key`）。人看到的是
「钥匙没能装上」，而机器上的 `authorized_keys` 里已经多了一条 ssh 读不了的钥匙。

现在生成后先验证、解析不了就重新生成，装到机器上的那把一定是 ssh 读得了的；测试里原先会被同一
个 bug 打红的主机密钥也改走这条生成路径（2026-12-11 凌晨 macOS CI 那次红就是它）。

## 细节

- `packages/server/src/machines/password-bootstrap.ts` —— 新增 `generateEd25519Pair()`：生成、
  用 `parseKey` 验公钥、坏了就重来（最多 8 次），仍不行则报错而不是交出一把要到后面才失败的钥匙。
  `generateMachineKey()` 改用它。
- `packages/server/test/machines-password-bootstrap.test.ts` —— 三条用例：第一把坏、第二把好时丢掉
  坏的用好的（`make` 这个接缝用来稳定地喂坏钥匙）；每次生成都坏时得到报错而不是坏钥匙；生成出来的
  机器钥匙能被 ssh2 解析且带着注释。本文件自己的主机密钥也改用它。
- `packages/server/test/machines-api.test.ts` —— 那台假机器的主机密钥同样改用这条生成路径。
- 反证：把重试去掉 → 两条新用例红（2 failed / 8 passed）；还原后该文件 10 passed。
- 实测：ssh2 原生生成 3000 对里有 20 把坏公钥；经 `generateMachineKey` 生成 3000 对里 0 把。

## 兼容性

接口与已存数据都没变。ssh 读得了的钥匙正是这条流程一直想装的；重试只是把偶发的那把坏钥匙去掉。
