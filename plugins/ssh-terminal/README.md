# SSH 终端（`@adelie/ssh-terminal`）

一句话：**在应用中心开一个网页交互式 SSH 会话，连服务器或任意主机。**

装上插件后，Agent 的应用页会出现「SSH 终端」磁贴（工作流标签页 `ssh`）。服务端的
OpenSSH 发起连接（`ssh -tt`），输出经 SSE 送进页面的 xterm.js 终端，输入 POST 回服务端。

认证三种：

- `default`：用服务器自己的 ssh 配置（Agent 与 `~/.ssh` 密钥）；
- `key`：填一个私钥文件路径；
- `password`：只需当次输入，不保存到磁盘。Linux / macOS 走 `sshpass -e`；Windows 上改用
  OpenSSH 的 `SSH_ASKPASS`，驱动 Adelie 自带的 MSYS `ssh.exe`（MinGit，不需要 `sshpass`），
  密码只放在子进程环境变量里。

## 用

1. 在「插件市场」找到「SSH 终端」并安装到目标 Agent（或从插件库安装）。
2. 打开应用页的「SSH 终端」磁贴，填主机 / 端口 / 用户名与认证方式，点「连接」。
3. 表单会把主机、端口、用户名、认证方式与私钥路径记在浏览器 localStorage，密码从不保存。
4. 切到别的标签再回来，页面会自动重连仍在运行的会话并回放终端输出；只有点「断开」或
   「新建连接」才会真的挂断。无人观看的会话 30 分钟后回收。

## 文件

| 路径 | 是什么 |
| --- | --- |
| `workflows/ssh-terminal/index.ts` | 服务端：会话管理、SSE 输出流、输入、断开、回放 |
| `workflows/ssh-terminal/ui/` | 页面：`index.html`、`app.js`、`vendor/xterm.js`（@xterm/xterm 5.5.0） |
| `workflows/ssh-terminal/package.json` | 工作流模块清单：`Workflow` 模块、`ssh` 标签页与应用中心磁贴 |
| `plugin.json` / `package.json` / `icon.svg` / `LICENSE` | 插件清单、包信息、图标、Apache-2.0 |

## 限制

- 终端固定 80×24，不做窗口 resize。
- 会话存在工作流模块闭包里：工作流重载或服务重启会断开。
