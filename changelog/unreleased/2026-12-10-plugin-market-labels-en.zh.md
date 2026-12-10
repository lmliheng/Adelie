# 插件市场的列表页在英文界面下进了浏览器套件 —— 两个分组头、筛选栏、搜索框、后端插件行，以及每种行的动词

- **日期：** 2026-12-10
- **类型：** test
- **范围：** `web`

[English](2026-12-10-plugin-market-labels-en.md)

插件市场的列表页（`/plugins`）此前只有拒绝路径的浏览器用例，英文那一半一条都没有。这一页的话都来自
应用的字典，而这个包的 vitest 又没有 DOM，所以「某个标签没进英文那一半」「动词还粘着中文」只有浏览器
能抓到。这一页也正好是四种行汇合的地方，每种行各有自己的英文动词：

1. **分组头与筛选栏** —— `Installed plugins (n)` / `Available (n)`、目录那一行，以及
   `Categories` / `Contains` / `Status`。
2. **搜索框** —— 占位词、按英文描述能命中，以及没有结果时页面自己的那句话（`No plugin matches that.`），
   而不是一张安静的空列表。
3. **当前项目要求的一个模块插件**（运行中，带 Remove）**与它没要求的另一个**（未安装，带 Install），
   外加构建不自带、只在市场上的已发布条目（`Add to the library`）。
4. **动词** —— 模块行的 Install 先问一句英文的确认（`Install <spec>?` /
   `Agent runs in progress in every Project will be stopped.`）；插件库卡片的按 Agent 按钮读
   `Install to <agent>`。

两条用例：① 英文界面下，两个分组头、目录行、搜索框占位词、筛选栏、四种行的每一行与它的动词都是英文，
那几句中文一句都不出现；② 查询按英文描述命中（只剩匹配的模块行），查不到时画页面自己那句，清空后
所有行回来；模块的安装动词用英文问，取消不发出任何写请求。

## 细节

- `packages/web/e2e/plugin-market-labels-en.spec.mjs` —— 新增，两条用例。插件库列表、注册表索引、
  目录行与项目的插件表都由 `page.route` 给出（真的那几份取决于跑套件那台机器自带哪些插件），形状照
  服务端的 `PluginLibraryResponse` / `PluginIndexResponse` / `PluginDirectoryResponse` /
  `InstalledPluginsResponse`；页面、登录、Agent、模型与数据根都是真的。
- 反证两处，各重建一次 web、还原后 sha256 与留底逐字节一致：分组头写成中文 → 两条都红（一条红在
  分组头的名字上，一条红在「不许有中文」的检查上）；搜索占位词与安装动词写成中文 → 两条都红
  （一条红在搜索框上，一条红在动词与它的确认框上）。
- 相邻回归：本笔 2 + 插件市场、卡片、对话框与设置页里另外 11 份插件用例共 **25 passed**。

## 兼容性

接口与已存数据都没变；这一笔只加一份浏览器用例。
