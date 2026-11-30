# 一批机器被拒时，一台一行

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `web`

[English](2026-12-01-machines-refusal-lines.md)

勾上几台主机按「启用这 N 台」时，服务端按机器 id 逐台答复哪些进不来；页面却把所有理由用空格拼成
一段。两条理由本来是给两台机器看的两个答复——比如本服务端所在的那台，和一台需要安装、而本服务端
没有可推送镜像的主机——连成一段就成了一句关于「这一批」的长话，读者分不清哪句在说哪台。现在一台
一行；只有一条拒绝时仍是一句话。

## 细节

- `packages/web/src/features/machines/use-refusal.ts`——`useRefusalText` 改成 `useRefusalLines`，
  返回「每台一句」的数组（顺序照服务端答复），不再 `join(" ")`。
- `packages/web/src/features/machines/machines-page.tsx`——拒绝另存一处（`refusedLines`），不再借
  错误条：它答的是一次成功读到列表的请求（202）。单条渲染成纯文本，多条渲染成列表；顶部那句「镜像
  从哪来」的通用提示仍只在没有被拒时出现。新请求开始时就清掉上一次的拒绝（新的问题不是上一题的回答），
  新的拒绝在请求返回之后才设——保持第三百七十八轮的那个顺序。
- `packages/web/test/use-refusal.test.ts`——最后一条改成「一批保持逐条、顺序与服务端一致」。
- `packages/web/e2e/machines-without-image.spec.mjs`——夹具多一台未装程序的主机，新增一条用例：
  两台都需安装时，拒绝条是两条各自的列表项，各点自己的名。

## 兼容性

只改了这一处的呈现，接口、请求形状与已存数据都没变。
