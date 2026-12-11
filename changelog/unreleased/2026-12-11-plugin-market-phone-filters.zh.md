# 插件市场的筛选在手机宽度下折进一个开关，展开后位于搜索框与列表之间

- **日期：** 2026-12-11
- **类型：** feat
- **范围：** `web`

[English](2026-12-11-plugin-market-phone-filters.md)

手机宽度下，筛选栏原先落在两个列表的下方：要够到它得先滚过每一行，够到之后又把结果推得更远。
现在它是搜索框旁边的一个开关 —— 「筛选」，有选择生效时带着选择的个数 —— 展开后把同一组选项画在
搜索框与列表第一行之间。折回去时已选的条件与收窄后的列表都留着；这个面板是页面自己那一列里的块，
不是盖在列表上的一层浮层。

桌面宽度不变：`md` 以上开关消失，面板就是列表右侧那个常驻的筛选栏，吸附在滚动区顶部。

## 细节

- `packages/web/src/features/plugins/plugins-page.tsx` —— 页面的网格在手机上变成一个纵向排列，
  `md` 以上才是两列的网格（`md:grid`）；筛选面板在开关打开前是 `hidden md:block`，桌面上的位置由
  显式的网格行列给出（第一列是搜索框与列表，第二列是跨两行的筛选栏）。
- `packages/web/src/lib/strings.ts` / `strings-en.ts` —— `filterToggle` 与
  `filterToggleCount(n)`（「筛选」/「筛选（N）」、「Filters」/「Filters (N)」）。
- `packages/web/e2e/plugin-market-narrow.spec.mjs` —— 手机那条用例改为断言：默认折叠、开关的
  `aria-expanded` 与计数、面板展开在列表第一行之上并与搜索框左缘齐平、选一项收窄两列、折回后
  收窄结果仍在。

## 兼容性

接口与已存数据都没变。
