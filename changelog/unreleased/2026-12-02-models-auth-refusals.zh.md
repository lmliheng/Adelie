# 模型页的授权失败说读者那门话

- **Date:** 2026-12-02
- **Type:** fix
- **Scope:** `web`

[English](2026-12-02-models-auth-refusals.md)

模型页的授权是「把浏览器交给对方、再轮询服务端那条授权流」：Penguin Go 走自己的中转站，魔搭走
harness 的授权中转层，PKCE 那几家走各自的授权页。这三条链里任何一次失败，都要经 `apiErrorText`
进对话框（key 过期时还会进对话页），而它是按错误**码**取句子的。这批码一条都不在表里，于是中文
对话框里落着服务端那句英文：服务器连不上中转站时，对话框写的是「Penguin Go could not be reached.」。

现在这些拒绝各自有中英两句话，说清出了什么事、下一步做什么 —— 网络不通、平台拒绝、这个版本读不懂
它的答复、结果已经写不进去、授权流过期或已经用过。

## 细节

- `packages/web/src/lib/strings.ts`、`packages/web/src/lib/strings-en.ts`——`errors.byCode` 补上
  三条授权链会答的八个码（`platform_unreachable`、`platform_start_failed`、`platform_sync_failed`、
  `platform_reauthorization_required`、`platform_auth_not_retryable`、`platform_auth_flow_used`、
  `platform_auth_flow_not_found`、`modelscope_auth_flow_not_found`）与 PKCE 对话框的两个
  （`model_oauth_flow_not_found`、`model_oauth_flow_used`）。`bad_request` 仍保留服务端原话，与设备、
  机器两族同一口径：这些路由的 400 会点明是哪个字段不合格。
- `packages/web/test/api-error-text.test.ts`——新增一条用例，钉住这批码在两本词典里都是一句自己的话
  （十条互不相同；中文词典里含汉字），以后哪条链加码却没补句子，会在这里红，而不是在用户的对话框里。

## 兼容性

只改了文案，路由、答复形状、组件都没变。仍未入表的码照旧落到服务端原话。
