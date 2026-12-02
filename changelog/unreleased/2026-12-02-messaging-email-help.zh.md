# 邮箱渠道的帮助折叠讲邮箱，不再讲机器人

- **日期：** 2026-12-02
- **类型：** fix
- **范围：** `web`

[English](2026-12-02-messaging-email-help.md)

「远程控制」面板里，绑定表单下面的三段帮助折叠是按渠道取文案的，而那条内联的三元链点到了每一个渠道、
唯独漏了邮箱，于是邮箱一路落到飞书：选「邮箱」时，设置那一段教人去飞书开发者后台创建企业自建应用、
让机器人先收到一条消息 —— 上面表单要的却是 SMTP 授权码，读者照着做做不下去。

现在文案改由一张按 `MessagingChannel` 索引的 `Record` 给出：以后新增渠道却没补自己的话，是编译错误，
而不是又一次静默借用别的渠道。

## 细节

- `packages/web/src/features/messaging/messaging-help.ts` —— 新增纯模块：每个渠道一项（设置折叠的标题与
  步骤、「绑定后会发生什么」的正文、排障列表、「发送测试消息」按钮的提示），在调用时从当前语言的词典绑定
  读取，切语言会重新读。
- `packages/web/src/features/messaging/messaging-binding-editor.tsx` —— 三段折叠与测试消息提示都走这个模块，
  原来那一串 `channel === …` 的分支删掉。
- `packages/web/src/lib/strings{,-en}.ts` —— 邮箱那一段补上自己的 `setupTitle`、`intro`、`setupSteps`、
  `testMessageNoChat`、`faqWhatBinding`、`troubleAuthCode` 与 `troubleConn`。
- `packages/web/test/messaging-help.test.ts` —— 钉住每个渠道取的是它自己那一段词典，其中专门断言邮箱的设置
  折叠里没有「飞书」、且有「授权码」。

## 兼容性

只有行为变化 —— 没有改路由、答复形状或组件契约。邮箱以外的渠道显示的字与原来一致。
