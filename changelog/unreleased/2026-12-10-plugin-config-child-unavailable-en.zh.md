# 子设置组里「这台机器做不了的那一档」与子组自己的名字在英文界面下也进了浏览器套件 —— 每条原因与标题都读英文那一半，不读中文那一半

- **日期：** 2026-12-10
- **类型：** test
- **范围：** `web`

[English](2026-12-10-plugin-config-child-unavailable-en.md)

子设置组的声明里每个名字都有两半（`title` / `titleZh`），按机器带上的每条标注也有两半原因
（`reason` / `reasonZh`）；页面按界面语言挑一半，外面的句子（`X (not supported: …)`、
`Off is not supported here: …`）来自那一半语言的字典。7.298 只在中文界面下为子组钉住了这条规则；这个包的
vitest 没有 DOM，所以「英文读者拿到的是中文那一半」「子组借用了父组那句英文」都不会变红。

这条用例与 7.298 同形，只是把界面语言存成英文再加载（这个产品在没存过选择时默认中文，所以选择要先写进
存储）。夹具处处给出中英两半，于是「英文那句在」的断言同时也断言了中文那一半没有被挑中：子组的开关下写着
`Off is not supported here: this backend is always detected`；下拉里列着
`Slow (not supported: this backend has no slow mode)`；表格速度列带 `this backend has no slow lane`
且选不动；子组的标题、字段名、表名、列名与声明里的行名都读英文（`Bubblewrap`、`Mode`、`Lanes`、
`shortcut`），中文那一半不出现。父组自己的开关与预设格仍写英文那句与英文原因，两份清单在英文界面下也
互不串用。全程零写入，直到卡片上的「保存」才发出一条只带子组改过的那一个字段的 `PUT`。

## 细节

- `packages/web/e2e/plugin-config-child-unavailable-en.spec.mjs` —— 新增，一条用例。语言存进
  `localStorage` 之后才第一次加载（`state/locale.tsx` 写明：没存过选择时是中文，不是跟随设备）；读取与那
  一次保存由 `page.route` 给出，父组的声明与取值取自真服务端。
- 反证两处，各重建一次 web、还原后 sha256 与留底逐字节一致：字段的标题与原因换成中文那一半
  （`plugin-config-field.tsx`）→ 用例红在「不该出现中文开关名」；表格格子的原因换成中文那一半
  （`plugin-config-field-cell.tsx`）→ 用例红在「该是父组的英文原因」。
- 中文界面的同一条规则由 `plugin-config-child-unavailable.spec.mjs`（7.298）继续覆盖；父组的英文那一半由
  `plugin-config-unavailable-en.spec.mjs`（7.295）覆盖。

## 兼容性

接口与已存数据都没变；这一笔只加一份浏览器用例。
