# ssh 配置里一台主机都没有时，「添加机器…」不再是关着的

- **Date:** 2026-12-02
- **Type:** fix
- **Scope:** `web`

[English](2026-12-02-machines-empty-config.md)

机器页的「添加机器…」在「可加的机器」为空时是禁用的。而写一台新主机的表单，恰好在这个面板
底部的 **+** 里 —— 于是从来没有配过 ssh 的服务端（刚装好的 Windows 桌面版最典型）看到的是一个
灰按钮，旁边那句话只让人去手改 `~/.ssh/config`，页面里能写的主机却怎么也进不去。

现在只有「列表还没加载出来」会让按钮变灰。列表为空时面板照样能打开，里面直说没有可添加的主机，
底部的 **+** 打开「新建 ssh 主机」，填别名、地址（可选的用户、端口、密钥）就写进服务端自己的
`~/.ssh/config`，之后这台主机就和别的机器一样出现在列表里。

## 细节

- `packages/web/src/features/machines/machines-page.tsx`——「添加机器…」的禁用条件只看 `state === null`。
- `packages/web/src/lib/strings.ts`、`strings-en.ts`——空态那句话补上「也可以在面板底部用 + 直接写一台」。
- `packages/web/e2e/machines-empty-config.spec.mjs`——新的浏览器用例：空清单下按钮可点、面板说没有主机、
  **+** 能打开新建表单。

## 兼容性

只动页面的一处禁用条件与一句提示，服务端与接口没变；表单写的是 ssh 自己的语法，老配置照常读。
