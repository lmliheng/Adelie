# The Email channel's help folds speak about a mailbox, not a bot

- **Date:** 2026-12-02
- **Type:** fix
- **Scope:** `web`

[中文](2026-12-02-messaging-email-help.zh.md)

The three help folds under the Messaging binding form are per-channel prose, picked by an inline
chain that named every channel except email and fell through to Feishu. Choosing 邮箱 therefore
showed "create a self-built Feishu app" and "message the bot in Feishu first" — steps and faults a
mailbox does not have, directly under a form asking for an SMTP authorization code.

The copy now comes from one `Record` keyed by `MessagingChannel`, so a channel added without its
own words is a compile error instead of another silent borrow.

## Details

- `packages/web/src/features/messaging/messaging-help.ts` — new pure module: one entry per
  channel (the setup fold's title and steps, the "what binding does" body, the troubleshooting
  list, and the hint behind "send test message"), read from the live locale binding at call time
  so a language switch re-reads it.
- `packages/web/src/features/messaging/messaging-binding-editor.tsx` — the three folds and the
  test-message hint go through that module; the per-channel `channel === …` chains are gone.
- `packages/web/src/lib/strings{,-en}.ts` — the email block gains its own `setupTitle`, `intro`,
  `setupSteps`, `testMessageNoChat`, `faqWhatBinding`, `troubleAuthCode` and `troubleConn`.
- `packages/web/test/messaging-help.test.ts` — pins each channel to its own dictionary block, and
  specifically that the email setup fold contains no 飞书 and does mention the authorization code.

## Compatibility

Behavior only — no route, answer shape or component contract changed. Channels other than email
keep the copy they already showed.
