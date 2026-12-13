# `penguin ls` 中的中文标题与英文标题占同样宽度

- **Date:** 2026-12-13
- **Type:** fix
- **Scope:** `cli`

[English](2026-12-13-cli-ls-zh-column-width.md)

`penguin ls` 把过长的标题截到 40 个字符，`penguin agent ls` 把描述截到 60 个字符。截断按字符数
计算，于是中文标题保留 40 个字 —— 占 80 个终端列 —— 整张表超出 120 列宽的窗口后折行，而英文标题
停在 40 列。

两处都改成按终端列宽截断，与表格本身的度量一致：中文标题保留放得下的 20 个字，英文标题保留 40 个。
CLI 表格也改为把每个 emoji 都按两列计算 —— 此前 `🚀` 算一列、`👨‍💻` 这类 ZWJ 组合算三列，带 emoji
的单元格会把后面的列挤歪 —— 截断也不再拆开 emoji 组合。

## 细节

- `packages/cli/src/table.ts` —— `displayWidth` 改为按字素簇计宽（`Intl.Segmenter`，首次使用时
  才创建）：终端画成一个 emoji 的簇算 2 列，中日韩文字与全角字符仍算 2 列。可打印 ASCII 直接跳过
  分段器，因为绝大多数单元格是纯文本。新增 `cutToWidth(text, columns)`：返回放得下的最长开头，只在
  字素簇之间切开。
- `packages/cli/src/commands/ls.ts` —— `(title ?? "").slice(0, 40)` → `cutToWidth(title ?? "", 40)`。
- `packages/cli/src/commands/agent.ts` —— `(description ?? "").slice(0, 60)` → `cutToWidth(..., 60)`。
- `packages/cli/test/table.test.ts`（新）—— `displayWidth` 覆盖 ASCII、中日韩文字与三种 emoji 构成
  （`🚀`、`🛠️`、`👨‍💻`）；`cutToWidth` 覆盖中文标题与英文标题的 40 列、正好落在边界、以及差一列
  装不下整个 emoji 的情形。
- `packages/cli/test/server-commands.test.ts` —— 两条经 `penguin ls` 的端到端用例：中文标题与 70 个
  字符的英文标题渲染后状态列同处一列；标题里的 emoji 由 2、3、5 个 UTF-16 单位构成时状态列仍然对齐。
- 反证：把 `ls.ts` 换回 `slice(0, 40)`，中文那条红在「保留 40 个字（80 列）而不是放得下的 20 个」；
  拿掉 emoji 计两列的规则，emoji 两条与表格单测都红。两次都逐字节放回。
- 上游同一笔还给 browser-automation 插件的 `browser tabs` 标题改了截断；本树该插件是技能包、不含
  CLI 源码，那里没有可改的地方。

## 兼容性

没有接口、输出形状或存储数据的变化：每个命令的列与 JSON 形式都不变。过长标题 / 描述只在超出其列宽
预算时屏幕上更短，中文标题停在与英文标题相同的列。
