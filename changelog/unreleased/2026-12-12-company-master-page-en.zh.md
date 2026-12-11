# 公司模式总开关在英文界面下：开关名、内测提示与侧栏的工作模式开关都读英文那一半

- **日期：** 2026-12-12
- **类型：** test
- **范围：** `web`

公司模式页的中文用例（`company-master-page`）钉住了拨动即保存、关闭后侧栏开关消失、拒绝时回到原值
这几条路，但整串读的都是中文那一半。界面文案来自应用自己的两本词典，而这个包的 vitest 没有 DOM：
一个只进了中文词典的名字，或者内测提示仍黏在中文那一半上，都只有在浏览器里才看得见 —— 中文用例
看不到这些。

新增的 `company-master-page-en.spec.mjs` 在英文界面下走同样的两条路：

1. 服务端存**关**：对话页没有工作模式组；设置 › Company mode 那一页里，开关叫 `Enable company mode`、
   开在存下的关上、下面的内测提示是 `Beta: it may be unstable; please report what you hit.`，页面里
   找不到对应的中文句子；拨一下就是一条只带 `{ companyMode: true }` 的 `PUT`；General 页出现的个人
   开关叫 `Company mode`；关闭对话框后侧栏出现 `Work mode` 组并停在 `Development`。
2. 服务端存**开**：侧栏的 `Work mode` 组里，`Company · Beta` 那一个选项在；在英文页面里拨关是一条
   `{ companyMode: false }` 的 `PUT`；关闭后组消失，组织路由回 `404 company_mode_off`，General 页
   不再有个人开关。

## 细节

- `packages/web/e2e/company-master-page-en.spec.mjs` —— 新文件，两条用例。
- 反证两处，各重建一次 web：把 `companyModeServer` 换成中文 → **2 条都红**（找不到那个开关）；
  把 `betaNotice` 换成中文 → 第 1 条红（找不到英文提示）。词典逐字节还原（sha256 `8123d27a…`）
  后复跑 2 passed。
- 真看一眼：真服务端 + mock、英文界面，Company mode 那一页开关在开与在关各截一张；console 0 error、
  `pageerror` 0。

## 兼容性

接口与已存数据都没变；这一笔只加一份浏览器用例。
