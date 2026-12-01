# 画廊的演示接口补上扫码登录的三条路由，main 的三平台 CI 恢复

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `ui-gallery`

[English](2026-12-01-gallery-qr-signin-routes.md)

把扫码登录做成 Agent 的工具时，Web App 的接口模块多了三个 wrapper —— `startBrowserScan`、
`pollBrowserScan`、`closeBrowserScan` —— 而画廊的演示接口没有对应的三条路由。画廊自己的那条守卫
用例（「每个 wrapper 都要有 mock 路由」）于是把这三个都点成了缺口，`main` 的 CI 三个平台一起红：
`test (rest)` / `test-windows (rest)` / `test-macos (rest)` 卡在同一行。现在演示接口按「一台没有
Chromium 的服务端」来答：没有浏览器开着（`state: "none"`、`available: false`），开始一次登录被
`no_browser` 拒掉，放下浏览器就是普通的 204。这与画廊对内置浏览器早就采用的 `503 browser_unavailable`
同形 —— 画廊的服务端，就是一台缺了这条路由所需要的东西的服务端。

## 细节

- `packages/ui-gallery/src/app/mock/routes.ts`——`/api/sessions/:sessionId/browser/qr` 的三条路由
  （GET / POST / DELETE），放在设备那一组之后、按 `endpoints.ts` 的顺序；「没有浏览器开着」用一个
  `noBrowser()` 助手给出。弹窗本身由工具的状态事件打开，而演示从不发这些事件，所以这三条答的是
  「请求真的到达时」会遇到什么。
- `packages/ui-gallery/test/mock-api.test.ts`——新增一条用例：轮询答 `none` / 不可用，开始被
  503 `no_browser` 拒掉，关闭以空值 resolve。

## 兼容性

只动了开发者工具（画廊的演示接口）—— Web App、服务端与接口都没变，也没有引入新依赖。
