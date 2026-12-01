# 被拒的那批机器里有人缺安装镜像时，「镜像从哪来」与拒绝理由并排给出来

- **Date:** 2026-12-01
- **Type:** fix
- **Scope:** `web`

[English](2026-12-01-machines-image-source.md)

没有可推送的安装镜像时，本服务端页面顶部有一条提示说清「镜像从哪来」（打包或 tarball 安装自带一份，
源码检出在第一次热推之后才有）。一旦有人按「启用这 N 台」被拒，这条提示就让位给逐台的拒绝理由——
而被拒的理由里恰恰有一句是「这台还没有装过程序，而本服务端没有可推送的安装镜像」：读者知道了是哪台、
缺什么，却看不到「那到底怎样才能有镜像」，而那正是这句话把人引到的问题。现在这种情况下，理由仍一台
一行，那句「镜像从哪来」以更小的字号跟在同一个提示块里；被拒的原因与镜像无关时（本服务端自己那台、
ssh 配置里没有的别名）不跟，免得答一个没人问的问题。

## 细节

- `packages/web/src/features/machines/use-refusal.ts`——新增纯函数 `refusalMentionsImage(refused)`：
  这一批里是否有一台是因为缺镜像被拒。
- `packages/web/src/features/machines/machines-page.tsx`——拒绝原本只存句子（`refusedLines`），现在存
  `{ lines, mentionsImage }`（`refusal`），与句子一起记下这批拒绝里有没有缺镜像的那一台，渲染时不再
  重新判定；提示块在逐条理由之后多一行 `S.machines.imageSource`。没有被拒时顶部那条完整提示不变。
- `packages/web/src/lib/strings.ts` / `strings-en.ts`——新增 `machines.imageSource`：`noImage` 的短句
  形态，只留拒绝理由没说到的那半句（镜像从哪来）。
- `packages/web/test/use-refusal.test.ts`——`refusalMentionsImage` 三条：一批里有一台缺镜像 → 是；
  只有别的理由 → 否；没有被拒 → 否。
- `packages/web/e2e/machines-without-image.spec.mjs`——两台的用例补一条断言（提示块里出现「镜像来自
  打包安装或 tarball 安装」）；新增一条用例：整批因「本服务端自己那台」被拒时，提示块只有那句话，
  不出现镜像来源。

## 兼容性

只改了这一处的呈现，接口、请求形状与已存数据都没变。
