# 机器页的远端安装：下载镜像与它的主来源一起给出

- **日期：** 2026-12-12
- **类型：** fix
- **范围：** `server`

机器页在远端机器上装 Adelie 的办法，是把发行版自带的安装脚本送进那台机器自己的 shell。中国云主机上
github.com 常常不通而别的都没坏，于是安装器需要一个回退来源 —— 仓库里此前躺着这个想法的一半：
`runInstallScriptCommand` 只给了 `PENGUIN_DOWNLOAD_FALLBACK_BASE_URL`。

只给回退来源等于什么都没给。`install.sh` 在 `DOWNLOAD_BASE_URL` 为空时会把
`DOWNLOAD_FALLBACK_BASE_URL` 清掉（install.ps1 同一条：`if (-not $DownloadBaseUrl) {
$DownloadFallbackBaseUrl = "" }`）—— 主来源为空的意思是「你自己按 tag 算出 GitHub 的目录」，而这条
路安装器不会配回退。那份半成品因此发出一条命令：它点名了一个镜像，安装器转手就把它丢掉了。

现在两个变量一起给出。主来源就是安装器本来会自己算出来的那个目录
（`https://github.com/lmliheng/Adelie/releases/download/<tag>`），所以点名它并不改变先取谁、也不改变
取的是谁；镜像（`https://gh-proxy.com/<同一个目录>`）只在主来源失败之后才试，两条路的下载都按发布的
`.sha256` 校验。能连 GitHub 的机器永远碰不到镜像。

## 细节

- `packages/server/src/machines/commands.ts` —— 新增 `githubReleaseBase()`；POSIX 与 cmd.exe 两种
  安装命令都同时设置两个变量，主来源在前。文档块记下「回退不能单独出现」的缘由，以及这件事当初是
  怎么只到一半的。
- `packages/server/test/machines.test.ts` —— 三条精确命令断言跟上；新增一条
  （`names the mirror together with the primary — a fallback alone is dropped`）把两种形态都钉住：
  主来源是 GitHub 自己的 tag 目录、镜像是它前面加一层转发前缀、主来源排在前面。
- `packages/server/test/machines-push.test.ts` —— 对送入 stdin 的安装命令的断言不再要求版本号与
  `sh -s` 紧挨着；改为分别检查版本钉住、下载来源与 stdin 形态。
- 反证：换回改动前的那一半（只给兜底）→ 新用例在 `PENGUIN_DOWNLOAD_BASE_URL=…` 处红；把改后版本
  逐字节放回 → 该文件 57 passed。
- 镜像在本机探过：`https://gh-proxy.com/<raw github 地址>` 回 200。没有真跑整条安装 —— 这个转发站
  对本机只有约 9 KB/s，114 MB 的发行包要下好几个小时。

## 兼容性

接口与已存数据都没变。远端命令多一个环境变量、并把安装器本来就隐含的主来源写了出来；连旧版安装器
（不认回退的那一版）也照旧从主来源装出同样的东西。
