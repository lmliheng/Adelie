# 设置对话框左栏的页名完整可读，中英两本词典都是

- **日期：** 2026-12-12
- **类型：** fix
- **范围：** `ui`

设置对话框的左栏把每个页名裁到行宽（`NavRow` 的标签带 `truncate`）。英文那本词典名字长，而行在
标签之前先花掉内边距和一个图标位：左栏宽 176px（`sm:w-44`），留给标签只有 107px，而
「Keyboard shortcuts」需要 129px。于是这一页在 `sm` 以上的**每一个**宽度都显示成尾巴被省略号取代的
样子（左栏宽度是固定的），也没有任何地方给出剩下的字。

左栏现在 208px（`sm:w-52`），标签拿到 139px：最长的英文条目有富余，中文每一条也都放得下。行还把
自己的名字作为提示带着（`data-tooltip`）—— 提示层只在这段字没完整显示时才弹出，所以将来哪个名字
再超出左栏，悬停就能读到全文，而不是悄悄丢掉尾巴。

## 细节

- `packages/ui/src/components/overlays/paged-dialog/paged-dialog.tsx` —— 左栏 `sm:w-44` →
  `sm:w-52`，注释里留了量出来的数；`NavRow` 加上 `tooltip={item.label}`。
- `packages/ui/test/paged-dialog.test.ts` —— 新增一条：每一行都把自己的页名作为提示带着。
- `packages/web/e2e/settings-rail-labels.spec.mjs`（新文件）—— 以预置管理员打开设置，断言左栏没有
  哪一行的标签被裁（`scrollWidth <= clientWidth + 1`）：英文与中文各一遍，1280 一遍、再把对话框挤到
  640 断点一遍；顺带钉住整条 18 行的左栏与构成问题的那两个名字（「Keyboard shortcuts」「Company
  mode」/「快捷键」）。
- 反证：把 `sm:w-44` 放回去（提示保留）→ 英文那条红在唯一一行 —— `Keyboard shortcuts`，
  `client 107 / scroll 129` —— 中文那条仍是绿的；逐字节放回后两条都绿。
- 加宽后的左栏在 1280 与 640 各截图看过：没有标签被裁，旁边的面板照常排布、不溢出，console 无错误。

## 兼容性

接口、已存数据与文案都没变。`sm` 以上左栏宽 32px、面板窄 32px（1280 视口下 510px，640 下 350px）；
`sm` 以下左栏仍是原来那条横向滚动条。
