---
title: 模型与供应商
description: 为 Project 添加模型，设置 API key 和默认模型，选择思考等级和快速模式。
---

每个 Project 都有一张自己的模型表：里面是它的对话可以使用的模型，按供应商分组，并附有凭证、限制和价格。你在**模型库**页面管理这张表。Agent 不会绑定到任何模型；对话开始时才选定模型。

- 要了解页面布局，见[模型库页面](#模型库页面)。
- 要添加模型，见[新增模型分组](#新增模型分组)、[添加模型](#添加模型)或[用 AI 创建模型分组](#用-ai-创建模型分组)。
- 要为模型提供凭证，见[设置 API key](#设置-api-key)。
- 要选择新对话使用的模型，见[设置默认模型](#设置默认模型)。
- 要调整请求，见[思考等级](#思考等级)和[快速模式](#快速模式)。
- 内置供应商的完整列表和文件格式，见[内置供应商分组](#内置供应商分组)和 [Project 模型表](#project-模型表)。

## 模型库页面

在侧边栏选择**模型库**。模型按分组列出，每个供应商一个分组。

- **分组**：内置分组按[内置供应商分组](#内置供应商分组)里的顺序排列；你创建的分组排在后面，按名称排序。没有模型的内置分组会隐藏；**Custom** 始终显示。
- **展开和收起分组**：点击分组标题即可展开或收起。首次访问时所有分组都是折叠的。浏览器会记住你展开过哪些分组，按 Project 分别记录。
- **调整分组顺序**：拖动分组标题即可移动分组。顺序保存在当前浏览器里，按 Project 分别记录；对话中的模型选择器也用同样的顺序。触摸屏上或搜索时不能拖动。
- **搜索**：在**搜索模型：id / 名称 / 厂商**里输入，就只显示匹配的模型。搜索期间，所有包含匹配模型的分组都会展开。

每张模型卡片显示模型的显示名、标签、上下文窗口、价格、密钥状态，以及模型至今已使用的 Token 量。

| 标签 | 含义 |
| --- | --- |
| **默认** | Project 的默认模型 |
| **视觉** | 模型可以接收图片 |
| **视觉代理** | 模型代替不支持视觉的模型读取图片 |
| **视频** | 模型可以接收视频 |
| **快速** | 已开启快速模式 |
| **免费** | 三项价格都是 0 |
| **省 N%** | 当前有促销价或空闲时段价生效；见[价格与促销](#价格与促销) |

价格按每百万 Token 显示，顺序为缓存命中 / 缓存未命中 / 输出。币种在设置里**币种**下选择：**美元 $** 或 **人民币 ¥**，按固定汇率 7 换算。

点击卡片即可打开**模型配置**。其中的链接分别打开供应商的模型列表（**获取模型 id**）、模型的主页（**模型主页**），以及和**填写密钥**弹窗一样，打开供应商的密钥控制台（**前往密钥管理**）。

分组标题栏左侧是供应商 logo、分组名、模型数，以及随分组展开而转向的箭头。右侧从左到右依次是：

- 分组的余额：TokenDance 和 DeepSeek 分组有 key 之后显示，前面是图钉和刷新图标，后面有一条分隔线，见[账户余额](#账户余额)；
- 连接状态和**连接**：TokenDance、Penguin Go 和 ModelScope，见[连接账户](#连接账户)；
- 密钥状态：**Custom** 和上面三个可以连接的分组之外，每个分组都有一个——绿点**已配置密钥**，灰点**未配置密钥**，说的是这一组现在有没有存着 key，见[设置 API key](#设置-api-key)；
- **填写密钥**：除 **Custom** 以外的每个分组，见[设置 API key](#设置-api-key)；
- 测速，见[测速](#测速)；
- **添加模型**：只在 **Custom**、**vLLM** 和你创建的分组，见[添加模型](#添加模型)。

TokenDance 分组还没有 key 时，所有分组上方会有一条横幅，推荐连接 TokenDance 钱包，这样分组里的模型不用手动配置密钥。横幅上的**连接**与分组标题栏上的是同一个流程。点击 × 可以在当前浏览器里隐藏横幅。

只有 Project owner 能修改模型和凭证。成员可以搜索、展开和收起分组，在自己浏览器里调整顺序，查看余额、连接状态和密钥状态，也能以只读方式打开**模型配置**。

## 新增模型分组

你创建的分组和 **Custom** 分组一样：里面的模型使用某种通用协议，每个模型各带一个 base URL。

1. 在**模型库**页面，点击**手动创建**，或者点击最后一个分组下方的**新增分组**（＋）。**新增分组**弹窗会打开。
2. 在**分组名**里输入名称。名称要求：
   - 以小写字母或数字开头；
   - 只包含小写字母、数字、`-` 和 `_`；
   - 长度最多 32 个字符；
   - 不能与内置分组或已有分组重名。
3. 选择**仅新增分组**或**导入模型**，然后按下面与你选择对应的小节操作。

### 创建空分组

1. 点击**仅新增分组**，再点击**确认**。这时会为新分组打开**添加模型**弹窗。
2. 添加第一个模型，见[添加模型](#添加模型)。

保存第一个模型后，分组才会出现在列表里。

### 从端点导入模型

**导入模型**会把一个 OpenAI 兼容或 Anthropic 兼容端点列出的所有模型填进新分组。

1. 点击**导入模型**。
2. 在 **API key** 里输入该端点的密钥。端点不是厂商自己的地址时，服务端的 `OPENAI_*` / `ANTHROPIC_*` 变量不会被使用（见[设置 API key](#设置-api-key)），不填 key 的导入会被拒绝。
3. 在**自定义 base URL** 里输入端点的 base URL。
4. 点击字段右上角的**检测协议**，或者在字段最右侧的菜单里选择协议。见[检测自定义模型的协议](#检测自定义模型的协议)。
5. 点击**批量导入模型**。Adelie 会向端点请求模型列表，然后按端点返回的顺序把所有模型保存到新分组。

每个导入的模型都会带上你填写的 base URL、协议和密钥。端点只提供模型 id：价格、上下文窗口和显示名都留空，视觉保持关闭，直到你检测或手动开启。这和手动添加的模型起点相同。

有些 id 不会导入，结果里会说明跳过的数量：「已导入 {added} 个模型，跳过 {skipped} 个条目」。跳过的情形包括：id 为空、超过 200 个字符、包含控制字符，或者已被占用。

如果协议无法列出模型（「该协议不支持列出模型，请手动添加」），或者列表为空，什么都不会保存，弹窗保持打开。检测失败只会把协议后缀变成琥珀色；你仍然可以手动选择协议，或者改回**仅新增分组**。

列出模型走的是 `POST /api/projects/:id/models/list`（仅 owner 可用），它会以 20 秒为限，在该协议对应的客户端上调用 AgentHub 的 `listModels()`。

### 删除分组

1. 在你创建的分组标题上，点击**删除分组**。
2. 确认删除。

分组里的所有模型和对应的 API key 都会一并删除。内置分组无法删除。

## 添加模型

**添加模型**只在 **Custom**、**vLLM** 和你创建的分组的标题栏上。其余内置分组（厂商分组与网关分组）只承载内置模型，见[只承载内置模型](#只承载内置模型)。

1. 在分组标题上，点击**添加模型**。
2. 在**模型 ID** 里输入模型 id，必须与供应商 API 要求的完全一致，例如 `qwen3-32b`。**获取模型 id** 会打开供应商的模型列表。
3. 可选：在**模型名称**里输入显示名。显示名为空时直接显示模型 id。
4. 填写凭证和端点：
   - **API key**：必填——这些分组指向的都不是厂商自己的端点，这样的端点不会使用任何环境变量。
   - **自定义 base URL**：必填，填你自己的服务或网关的端点。
5. 可选：填写限制和价格：
   - **上下文窗口**：模型的上下文窗口大小，单位是 Token。模型不在内置模型目录里时，留空会保存为 1000000。
   - **最大输出长度**：每次请求最多输出的 Token 数。留空则使用 Agent 的设置；上下文较小的模型建议调低这个值。
   - **缓存命中价格**、**缓存未命中价格**和**输出价格**：按每百万 Token 填写，用页面上显示的币种；存储时统一换算成美元。三项要么全填，要么全不填。
6. 可选：如果模型能接收图片，打开**支持视觉**，或者点击**检测**；见[检测视觉支持](#检测视觉支持)。在 **Custom** 分组和你创建的分组里，新添加的模型默认关闭视觉；加到 **vLLM** 分组的模型默认开启视觉。
7. 可选：打开**快速模式**；见[快速模式](#快速模式)。
8. 点击**确认**。

新模型使用哪种协议，取决于所在的分组：

- **vLLM** 总是使用 `openai-chat-vllm-adapter`。
- **Custom** 和你创建的分组：在 base URL 字段里选择协议，或者检测协议。见[检测自定义模型的协议](#检测自定义模型的协议)。

### 只承载内置模型

除 **Custom** 和 **vLLM** 以外，每个内置分组只承载 Adelie 内置模型目录里的模型。这些分组的 key 按分组统一管理，组里有哪些模型由目录决定。

- 这些分组没有**添加模型**，**模型配置**的分组下拉里也不提供把模型移进这些分组。
- 服务端会拒绝往这些分组新增不属于该分组内置模型的条目：保存时提示「该分组只承载内置模型」。`penguin config model add` 同样拒绝。删掉的内置模型可以重新加回来，**同步预置**做的就是这件事。
- 这些分组里已有的模型原样保留，包括此前你在网关分组里自行添加的。它们照常可用，可以编辑、在本组内改名或删除。
- 厂商分组（DeepSeek、Google Gemini、OpenAI、Anthropic、Z.AI、Moonshot、MiniMax）只支持厂商自己的 API。如果其中某个模型的 id 无法按这种方式路由，它会带上警示，并提供**移到自定义分组**。OpenAI 兼容的端点请放进 **Custom** 分组。
- 网关分组沿用内置模型固定的协议：OpenRouter 使用 `openai-responses`，其余 OpenAI 兼容网关使用 OpenAI Chat Completions，但聚合分组的预置条目可以逐条固定模型专属协议。

### 编辑或删除模型

点击模型卡片，打开**模型配置**。修改字段，点击**确认**，再确认保存。在同一个弹窗里，你还可以**测试连通性**、**设为默认模型**、**设为视觉代理模型**或**删除模型**。

修改**模型 ID** 或**分组**会重命名这条记录；凭证以及默认模型、视觉代理的角色都会跟着迁移。**删除模型**会删除模型的配置和 API key。

## 用 AI 创建模型分组

**用 AI 创建**用来处理导入读不了的情况：模型列表页面不是 OpenAI 兼容的 `/models` 端点、只有文字描述的服务，或者要把内置模型加回它所在的分组。

> [!TIP]
> 如果 OpenAI 兼容端点能自己列出模型，**新增分组**弹窗里的**导入模型**更快。

1. 在**模型库**页面，点击**用 AI 创建**。**让 AI 添加模型分组**弹窗会打开。
2. 粘贴模型列表页面的地址，或者用文字描述这个服务，也可以在**试试这些示例**里挑一个示例。
3. 点击**在新对话中编辑**。会打开一个新对话，使用 Project 的默认 Agent，并已填好 Prompt。
4. 发送 Prompt。

固定指令会让 Agent 使用 `penguin-config` Skill，并执行以下操作：

- 每个模型运行一次 `penguin config model add --provider <group> --model-id <upstream id> --project-id <project> --root <data root>`；如果是 OpenAI 兼容端点，再加 `--client-type openai --base-url <endpoint>`。之所以要写明 data root，是因为命令的运行环境里不带这个信息；
- 来源是网页时，先抓取网页，然后添加你点名的模型，或者最流行的模型，最多十个左右；
- 缺少 API key 时只询问一次，或者留空，让你稍后在**模型库**页面填写；
- 绝不读取或编辑 `.project_config.toml`；
- 最后运行 `penguin config model list`。

**模型库**页面每次打开都会重新加载模型表，所以从对话回来时，新分组已经在页面上了。

## 检测自定义模型的协议

**Custom** 分组和你自己创建的分组里的模型，使用的都是 AgentHub 的某一种通用协议，弹窗可以检测出一个 base URL 到底支持哪一种。新建的自定义模型一开始没有选择协议：base URL 输入框右端的后缀显示为**选择协议**。

要检测协议，点击 base URL 输入框右上角的**检测协议**。这个按钮始终可用，也不需要 API key。服务端会按下面的顺序向 URL 发出三个轻量请求，并采用端点支持的第一个协议：

1. `openai-responses`：`POST {base}/responses`（OpenAI Responses API）
2. `ant-messages`：`POST {base}/v1/messages`（Anthropic Messages API）
3. `openai-chat`：`POST {base}/chat/completions`

检测到协议时会出现一条消息，例如「检测到 {name} 协议，已应用」。检测结果只体现在后缀里，后缀显示的就是协议路径。

检测能容忍常见的 base URL 错误：

- 多写了一个 `/v1`（`https://host/v1/v1`）；
- 少写了一个 `/v1`（API 实际在 `https://host/v1` 下，却只填了 `https://host`）；
- 直接粘贴了供应商文档里的完整端点 URL（`/chat/completions`、`/responses`、`/messages`）。

检测会先探测清理后的 base，再探测它的相邻形式：URL 末尾有 `/v1` 就去掉，没有就加上。每种形式依次尝试三种协议，最多发出六个短探测。base URL 输入框随后会改写为应答的那个形式，并提示「已检测为 {protocol}，base URL 已整理为 {url}」。

要手动设置协议，点击这个后缀。菜单里列出 **OpenAI Responses**（`/responses`）、**Anthropic Messages**（`/v1/messages`）和 **OpenAI Chat Completions**（`/chat/completions`），每一项都标注了客户端会追加到你 URL 末尾的路径。手动选择的协议优先于检测，已经知道端点协议时，根本不必探测。

如果检测不出结果，后缀会变成琥珀色，并提示「无法检测接口协议，请检查 API Key 与 base URL。」原因可能是端点不可访问、请求超时、返回的内容不是 API，或者三个路径都不支持。端点仍会报告每次探测的结果，方便调试。

检测从不阻塞保存。协议还没确定时就点击**确认**，会先执行检测，按钮显示**检测中…**。检测到协议就直接保存，不再提示。检测不到时模型照样保存，协议定为 OpenAI Chat Completions，并提示「未检测到协议，已按 OpenAI Chat Completions 保存」。

### 探测原理

- 探测请求是请求体为 `{}` 的最小无效请求，不消耗 Token，也不需要有效的模型 id：返回的错误若符合协议自身的格式，就证明路由存在；返回 `404` 或 `405`，说明路径没有提供服务；HTML 或网关杂讯一律不算数。
- 探测用的 URL 和认证头，与保存后 AgentHub 客户端实际使用的完全一致：OpenAI 系协议用 `Authorization: Bearer`，`ant-messages` 用 `x-api-key` 加 `Authorization: Bearer` 和 `anthropic-version`。所以检测出的协议一定真实可用。
- 服务端按三步选取探测凭据：优先用弹窗里填写的 API key，其次用这个条目已保存的 key，最后用探测目标协议对应的环境变量（`ant-messages` 用 `ANTHROPIC_API_KEY`，两个 OpenAI 协议用 `OPENAI_API_KEY`）——但只在被探测的 URL 是该厂商自己的端点时才会使用。每发一次探测都会重新选择，因为此刻要确定的就是协议。这些值不会传到浏览器，也不会出现在响应里。
- 完全没有凭据也能检测，因为协议格式的 `401` 同样能识别路由。因此网关或私有服务器一律匿名探测：你的厂商 key 不会发往你输入的 URL。
- 在这些分组里，不会从模型 id 推断任何东西。在自定义分组里输入 `claude-sonnet-5`，不会因此选用 Anthropic 客户端或它的 `ANTHROPIC_*` key：自定义分组一律回退到 `openai-chat`，API key 提示也照此显示。供应商分组和网关分组不受影响；模型目录认识它们的 id，所以按 id 或按分组的预置来路由。
- 在检测功能出现之前创建的条目，保留 `client_type = "openai"`，它至今仍是 `openai-chat` 的别名。只有手动选择协议、或某次检测生效时，才会改写这个值。旧的非标准协议值以只读方式显示：「协议：{t}（沿用原配置，不可修改）」。
- 检测也可以通过 `POST /api/projects/:id/models/detect` 调用（仅 owner 可用），参见 [Server API](/server-api)。

## 检测视觉支持

**支持视觉**开关可以一直关着，等你需要时再去问模型。点击开关旁的**检测**：Adelie 会向模型发送一张 1x1 的 PNG，配一句只有一个词的提示。

- 模型能回答，开关就打开：提示「该模型接受图片输入，已开启视觉」。
- 模型表示自己不接受图片，开关就关闭。这是真实的回答，不是错误。
- 探测因认证或网络问题失败时，开关保持原样，提示会请你检查 API key 和 base URL。

> [!NOTE]
> 和协议检测不同，这一探测是真实、计费的请求：图片请求无法像协议探测那样做到免费。它只在你点击**检测**时执行，绝不会自动运行，也不会在保存时运行。

凭据来源和连通性测试是同一条链路：先用弹窗里填写的 key，其次用已保存的 key，最后在端点允许的范围内用环境变量（见[设置 API key](#设置-api-key)），全部在服务端解析。**支持视觉**只对不在内置模型目录里的模型显示；目录里的模型本身就声明了是否接受图片。

## 设置 API key

每个模型都可以配自己的 API key，也可以不配。

- **单个模型。** 在**模型配置**里，把 key 填入 **API key**。保存后 key 会打码显示；输入框留空即保留原 key，点击**清除已存 API key** 可删除它。
- **整个分组。** 在分组标题栏上点击**填写密钥**并输入 key，它会写入组内每个模型，覆盖各自原有的 key。写进去了没有，看标题栏上那一条密钥状态：**已配置密钥**是这一组已经存着 key（不论那把 key 是怎么来的），**未配置密钥**是没有。**Custom** 分组没有**填写密钥**：其中的模型各自连接自己的端点。
- **不配 key。** 没配 key 的模型**只在请求确实发往该供应商的官方端点时**使用服务端上供应商的环境变量：条目没有 base URL（此时按 AgentHub 自己的 `*_API_KEY` / `*_BASE_URL` 配对），或 base URL 是厂商自己的端点。自带 base URL 的条目一律不由环境变量覆盖，即使 `OPENAI_BASE_URL` 指向同一台服务器也不例外。网关分组（TokenDance、OpenRouter、Fireworks AI、SiliconFlow、两个 Qwen 网关、ModelScope）、**Custom**、**vLLM** 和你创建的分组指向别的端点，其中的模型必须配自己的 key：在这些分组里对没有 key 的模型发起会话、连通性测试或分组测速，会以「has no API key」失败，而不是借用 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY`。Penguin Go 分组是唯一的例外，它回退到自己的 `PENGUIN_GO_API_KEY`，从不使用厂商变量。key 来自环境变量时，卡片和弹窗都会显示这一点；参见[内置供应商分组](#内置供应商分组)。

你填写的 key 存在 Project 的隐藏配置文件里，文件权限为 0600。Web App 里它始终打码显示。

### 连接账户

内置分组里有三个可以替你取得 key：TokenDance、Penguin Go 和 ModelScope。它们的标题栏上有**连接**按钮，旁边显示状态：**未连接**，或者分组里已存有 key 时显示**连接成功**，不论这把 key 是怎么写进来的。连接成功后按钮变为**重新连接**，用来换一把新 key 或换一个账户。取得的 key 会写入分组里的每个模型，替换它们现在使用的 key。

1. 在分组的标题栏上，点击**连接**。
2. 点击**打开授权页**。供应商的授权页会在新标签页中打开。
3. 在授权页完成授权。弹窗显示「等待在新标签页中完成授权…」，并自动报告结果。

TokenDance 会为你的账号创建一把**新** key，不会读取你已有的 key。供应商会把浏览器带回 Adelie，由 Adelie 用一次性授权码换取并保存 key。如果授权页跳不回来，比如浏览器无法访问重定向给出的服务器地址，点击**授权页跳不回来？改为手动填写授权码**。授权页随后不再重定向，改为直接显示一次性授权码。

1. 把授权码粘贴进**授权码**输入框。
2. 点击**提交授权码**。

Penguin Go 有四处不同：

- 结果由服务端向 Penguin Go 轮询获取，因此这个分组没有手动填写授权码的方式。
- 连接成功后，标题栏上**重新连接**之后会出现**同步**，用它再次读取平台的模型目录，见 [Penguin Go 分组](#penguin-go-分组)。**重新连接**依然保留，可以换成另一个平台账号的 key。
- 平台报告 key 失效或被吊销时，**模型库**页面会重新打开授权。
- 取到的 key 写入本地失败时，服务端会把这一次交付短暂保留，可以直接重试写入，不必再次授权。

ModelScope 有三处不同：

- 授权不经过魔搭自己的页面，而是经过一台**授权中转层**。中转层持有魔搭的 client secret，代 Adelie 走完 OAuth，再把一把可直接调用 api-inference 的 access token 交回来。中转层的地址来自服务端环境变量 `MODELSCOPE_BRIDGE_URL`，见[环境变量](/configuration#环境变量)。
- 授权页的地址由中转层给出，Adelie 原样打开，不像 Penguin Go 那样自己拼。同样没有手动填写授权码的方式。
- 拿到的 access token 是**会过期**的；Adelie 会在服务端保存刷新凭据，并在模型请求前静默续期。刷新凭据失效或缺失时，才需要点一次**重新连接**。

注意事项：

- 只有 Project owner 能发起连接。TokenDance 还要求由他本人已登录的会话完成授权，实际上就是打开着弹窗的那个标签页。重定向本身不要求会话就能接收，因为供应商带回的浏览器未必是你发起授权时用的那个；但它只交回授权码：在弹窗来取结果之前，不会发生任何换取，也不会保存任何 key。
- 整个换取过程都在服务端完成。TokenDance 的 PKCE verifier、Penguin Go 的设备密钥、以及 ModelScope 的授权码和设备密钥都不会进入浏览器；新 key 直接写入模型表，同样不经过浏览器。ModelScope 的 client secret 从头到尾都不在 Adelie 里，只有中转层持有。
- 一次授权流程最多等待十分钟。ModelScope 交付的是一组 access token / refresh token：access token 写入模型表，refresh token 只保存在服务端 DB，不返回给前端，也不写入 Project 配置。
- 交付回来的 key 只交一次。Penguin Go 和 ModelScope 都会在本地保存失败时短暂保留这一次交付，因此可以直接重试写入，不必再次授权。ModelScope 下无需去魔搭控制台清理——它交回的是你自己账号的 token，不是新造的 key。
- TokenDance 的 key 携带[应用归因](#应用归因)表中 Adelie 的应用 URL，所以即使用其他工具发起调用，用量也仍会归到 Adelie 名下。

### 账户余额

TokenDance 和 DeepSeek 可以查询 key 所属账户的余额。这两个分组有 key 之后，标题栏上会显示余额，币种跟随设置里的**币种**，与价格一样按固定汇率 7 换算。DeepSeek 的 key 也可以是服务端的 `DEEPSEEK_API_KEY`，即它的模型本来就会使用的环境变量（见[设置 API key](#设置-api-key)）；TokenDance 是网关，key 必须存到分组上。账户持有多种货币时显示合计：¥110 加 $5 显示为 `¥145`，或 `$20.71`。查询由服务端用已存的 key 发起，key 不会到达浏览器。

- 余额前面有两个图标。刷新图标（同步）用来重新查询；鼠标指向它可以看到服务商给出的原始金额和查询时间。服务端会把查询结果保留一分钟；点击刷新图标时跳过这一分钟的缓存。
- 查询不到余额时显示「—」；鼠标指向刷新图标可以看到原因。
- 图钉（常驻）把余额常驻到侧边栏底部你的名字旁边，币种相同。同一时间只能常驻一个余额，常驻另一个即替换。常驻记在你的账户上，而不是浏览器里。常驻的余额在应用加载时查询一次，此后每五分钟刷新一次。

余额通过 `GET /api/projects/:id/models/balance?provider=<分组>` 查询，Project 的所有成员都可以调用。

## 设置默认模型

新对话使用 Project 的默认模型，除非你选了别的。新建 Project 的默认模型是 `deepseek-flash`（DeepSeek V4.1 Flash），它自己就能读图。

1. 点击模型的卡片，打开**模型配置**。
2. 点击**设为默认模型**并确认。

模型表还没有默认模型时，第一个添加进来的模型会自动成为默认模型。设置默认模型的同时，也会保存弹窗里未保存的修改。

### 设置视觉代理模型

没有视觉的模型看不到图片。它用 `read_file` 读图时，由视觉代理模型替它描述图片。默认没有视觉代理模型。

1. 找一个开启**支持视觉**的模型，打开它的**模型配置**。
2. 点击**设为视觉代理模型**并确认。

删除这个模型或关闭它的视觉后，视觉代理角色随之取消。对于 `vision = false` 的模型，比如 DeepSeek 分组里纯文本的 `deepseek-v4-pro`，对话中的图片会存到 Session 暂存区，并在文本里以文件路径的形式交给模型。`read_file` 读到图片时，会把图片交给视觉代理模型描述，而不是直接返回。参见[工具与审批](/tools)。

## 测试连通性

在**模型配置**里点击**测试连通性**（仅 owner 可用）。测试用的是弹窗里当前的内容，包括你填写的 key、base URL、协议和**快速模式**开关，所以保存之前就能发现问题。结果显示为「连通正常（{ms} ms）」或「连通失败：{msg}」。

### 测速

要比较一个分组里的模型：

1. 在分组标题栏上点击测速图标（**测速**）。
2. 点击**开始测速**。

Adelie 依次向每个模型发送一个真实请求，这会消耗少量 API 配额，然后在每张卡片上显示：

- 首个 Token 的延迟，单位毫秒：低于 1000 显示绿色，1000 到 3000 显示黄色，3000 以上显示红色；
- 输出速率，单位 Token/秒：40 及以上显示绿色，15 及以上显示黄色，15 以下显示红色。

测速进行中，同一个图标用来停止（**停止测速**）：正在测的那个模型测完后停止，不再发起后续请求，已有的结果保留。结果只留在当前页面，刷新后就消失。

## 同步预置模型

Adelie 升级可能改变内置的预置模型目录。一旦发生，Project owner 会看到：

- 侧边栏**模型库**上出现红点；
- 页面上出现通知「检测到变更：{added} 个新增，{updated} 个可升级」，附带**现在升级**和**忽略**按钮；
- 页头出现**同步预置**按钮。

**现在升级**会列出将要改动的模型，再用**同步预置**确认。页头的**同步预置**按钮则立即同步，不显示列表。

同步时会：

- 添加 Project 还没有的目录模型，退役条目除外：Project 已有的退役条目照常更新，没有它的 Project 则不会被补上（见[预置模型](#预置模型)）；
- 把已有目录模型的视觉标记、上下文窗口、协议、价格和 base URL 重置为目录里的值；
- 模型名称为空时自动补全，但绝不覆盖已有名称；
- 绝不动 API key、**最大输出长度**、快速模式，以及你自己添加的模型和分组。唯一的例外是缺少 key 的内置预置条目：同组、同端点下只有一把 key 时（网关分组几乎都如此），它会直接沿用那把，而不是以**未配置密钥**的样子出现；组内有两把不同的 key 时留空不动。你自己添加的模型不在其列。

点击**忽略**后，通知会隐藏，直到目录再次变化才重新出现。

## 思考等级

思考等级决定模型在回答前思考多少。共有六级：`none | low | medium | high | xhigh | max`。每个 Agent 都有默认等级，即 `system_config.yaml` 里的 `model.thinking_level`（参见 [Agent 配置](/configuration#agent-配置)）。新建 Agent 的默认等级是 `medium`。

等级选择器只提供 `low` 及以上。很多模型无法关闭思考，但已保存的 `none` 依然有效，也依然会显示。每个等级都标注它实际发送的值，标签上写的就是请求里发的内容。

- `max` 是最深的档位。各客户端会把它映射到供应商支持的最深推理档位，没有这个档位时静默回退，所以选它不会失败。在 Gemini 和 MiniMax M3 上，它的档位和 `xhigh` 相同。
- 对 MiniMax M3，`none` 直接映射为 `reasoning.effort = "none"`。
- DeepSeek V4 接受 `low`、`high` 和 `max`，`medium` 和 `xhigh` 会在它那边归并为 `high`。要 DeepSeek 最深的推理，请选 `max`。

### 在新对话中

模型选择器旁边的等级选择器，会立即修改所选 Agent 的默认等级，从它的下一个对话开始生效。

### 在对话中

选择器显示当前对话使用的等级，初始值是 Agent 的默认等级。

- 你选的等级会保存在这个对话上，从模型的下一次请求开始生效，从不改动 Agent 的默认等级。
- 对话中途改等级，会让模型的缓存上下文失效，成本随之升高。
- 如果对话已有历史记录，会弹出**切换思考等级**弹窗，提供**压缩后切换**（更便宜）或**仍要切换**两个选项。对话还在运行时，无法先压缩。

要在 Agent 设置里修改默认等级，参见[运行参数标签页](/agents#运行参数标签页)。

## 快速模式

快速模式会把模型的对话请求发往供应商更快速的服务层级，并按溢价计费。默认关闭，已有配置不受影响。

有三种方式可以按模型开关快速模式：

- 模型弹窗里的**快速模式**开关
- `penguin config model add` 的 `--fast-mode` / `--no-fast-mode` 参数
- 条目里的 `fast_mode = true`

开启前会先要求确认，因为这会改变模型的成本。开启快速模式的模型会显示**快速**标签。

开启快速模式后，对话请求会带上 AgentHub 的 `fast_mode` 标志：

- OpenAI 协议客户端发送 `service_tier: "priority"`。
- Anthropic 协议客户端发送 `speed: "fast"`，并附带 fast-mode beta 请求头。

快速层级按供应商的溢价价格计费：MiniMax 收标准费率的 1.5 倍，OpenAI 和 Anthropic 则各自公布单独的溢价费率。

> [!WARNING]
> 记录的每 Token 价格不会随之改变，所以除非你调高条目里的价格，快速模式用量显示的成本会偏低。

### 哪些模型支持快速模式

存不存在快速层级，取决于模型路由到的 AgentHub 客户端，而不是模型条目。只有客户端确实会发送这个参数时，开关才会出现：

| 路由到的客户端 | 快速模式 |
| --- | --- |
| OpenAI 协议（`openai_chat`、`openai_responses`、`gpt6`、`minimax_m3`） | 以 `service_tier: "priority"` 发送 |
| Anthropic 协议（`ant_messages`、`claude5`） | 以 `speed: "fast"` 发送，外加 beta 请求头 |
| Gemini、GLM、Kimi、DeepSeek、OpenAI embeddings | 拒绝，不显示开关 |
| Bedrock 上的 Claude，或 Claude 4.6 id | 拒绝，不显示开关 |

路由跟随条目的 `client_type`；没有设置时，按 `model_id` 判断，所以同一个上游 id 可能落到不同的客户端。添加在网关分组下的 Kimi 模型（`client_type = "openai"`）可以使用快速模式，同一个 id 路由到 Kimi 自己的客户端就不行。你自己 base URL 背后的 custom 模型会保留开关：它走 OpenAI 协议，背后很可能就是 OpenAI，但第三方服务器完全可以接受这个参数，然后照常按标准层级提供服务。

开关无法替你确认两件事：

- Anthropic 的快速模式目前是限量研究预览。在你的组织获得访问权限之前，请求会返回 429 限流错误。对 Anthropic 协议的模型，确认提示里会说明这一点。
- 服务端环境变量里的 `CLIENT_TYPE` 和 `ANTHROPIC_BASE_URL` 会覆盖条目设置，可能把模型路由到开关没有预料到的地方。

> [!NOTE]
> 如果请求仍然落到拒绝 `fast_mode` 的客户端，AgentHub 会在发出任何网络请求之前直接拒绝。这一轮对话会立即结束，并给出供应商的消息和指向设置的提示。必定重复出现的拒绝不会重试。

如果条目在不支持快速模式的模型上保存了 `fast_mode = true`，弹窗里的开关仍然保留，并标记为不支持，你随时可以关掉它。

连通性测试会带上弹窗当前的快速模式状态，所以在保存之前，**测试连通性**就能显示快速模式的拒绝结果。后台请求（例如 Session 标题生成、`read_file` 的视觉代理读取）从不使用快速模式，只有对话本身的请求才会用。

## 连接本地或自托管端点

本地推理服务器可以通过两种方式加入 Project。

### 把模型添加到 vLLM 分组

把模型添加到 **vLLM** 分组。协议固定为 `openai-chat-vllm-adapter`，分组没有预置 base URL，所以要把**自定义 base URL** 设置为你的服务器地址。同时填上 **API key**：服务器的 key，服务器不校验 key 时随便填一个占位值也行。自带 base URL 的条目不会由服务端的 `OPENAI_API_KEY` 覆盖，没有 key 的条目会被拒绝。

分组自带八个预置模型，价格均为 0：

- `Qwen/Qwen3.8-Flash-Next`
- `Qwen/Qwen3.8-27B`
- `Qwen/Qwen3.6-35B-A3B`
- `Qwen/Qwen3.5-0.8B`
- `Qwen/Qwen3.5-9B`
- `deepseek-ai/DeepSeek-V4-Pro`
- `deepseek-ai/DeepSeek-V4-Flash`
- `deepseek-ai/DeepSeek-V4-Flash-Vision-Exp`

上下文窗口均为各模型的原生长度：Qwen 系列为 262,144，DeepSeek V4 系列为 1,000,000。

### 添加 custom 条目

添加一个 `custom` 模型，并设置：

- `client_type = "openai-chat"`
- `base_url` 指向服务器，例如 `http://127.0.0.1:8000/v1`
- `model_id` 填服务器实际提供的模型名称
- `api_key`：服务器的 key，服务器不校验 key 时填任意占位值——环境里的 `OPENAI_API_KEY` 不覆盖你自己的服务器

对这类服务器，协议检测会判定为 `openai-chat`；也可以通过 base URL 字段的后缀菜单手动选定。

### 让本地服务器顺畅运行

无论用哪种方式添加模型，都要检查两项设置：

- **在服务器上启用工具调用。** 对 vLLM，启动服务器时加上 `--enable-auto-tool-choice`，以及你的模型对应的 `--tool-call-parser`，例如 Qwen 用 `hermes`，Llama 3.x 用 `llama3_json`。缺少这些参数时，工具调用会以纯文本形式到达，Agent 循环无法执行任何操作。
- **把条目的 `context_window` 设为服务器的真实窗口。** 对 vLLM 来说就是 `--max-model-len` 的值，例如 `32768`。

单次请求的输出上限和压缩阈值都跟随这个窗口。请求会把 `max_tokens` 限制在窗口剩余空间内，压缩也会在窗口溢出之前运行，所以你不需要手动调整 `max_tokens`。

> [!NOTE]
> 如果这个字段留空，单次请求的输出上限不会生效，压缩会按 128000 的窗口计算，真实窗口更小的服务器会拒绝请求。

## 内置供应商分组

下表列出了各个内置分组，以及条目没有 key 时模型回退使用的环境变量。模型目录的源码位于 `packages/core/src/state/model-catalog.ts`。每个分组还有一个 `_BASE_URL` 变体，例如 `ANTHROPIC_BASE_URL`。**模型库**页面按这个顺序列出分组，你创建的分组排在后面。网关分组的条目带着网关自己的端点，因此**从不回退**：表里的变量是它们的协议客户端读取的那一个，而正因为它存的是你的厂商 key，它不会被发往网关（见[设置 API key](#设置-api-key)）。

| 供应商 | API key 环境变量 | 说明 |
| --- | --- | --- |
| tokendance | `OPENAI_API_KEY` | OpenAI 兼容网关，预置 base URL `https://tokendance.space/gateway/v1`；模型 id 为裸名称，不带供应商前缀（如 `glm-5.3`、`kimi-k3`）；价格采用网关自己的人民币费率，目前有几项在打折 |
| penguin-go | `PENGUIN_GO_API_KEY` | 预置的中转分组，固定 base URL `https://token.penguin.ooo/api`；分组标题栏可以为你连接取得 key，也可以手动填写。见 [Penguin Go 分组](#penguin-go-分组) |
| opencode-go | `OPENAI_API_KEY` | OpenCode Go 订阅网关。每个模型各自固定协议：Chat Completions 或 Responses 走 `https://opencode.ai/zen/go/v1`，Anthropic Messages 走 `https://opencode.ai/zen/go`（该客户端的变量是 `ANTHROPIC_API_KEY`）。见 [OpenCode Go 分组](#opencode-go-分组) |
| deepseek | `DEEPSEEK_API_KEY` | 默认模型所在的分组 |
| openrouter | `OPENAI_API_KEY` | OpenAI 兼容网关，预置 base URL `https://openrouter.ai/api/v1` |
| fireworks | `OPENAI_API_KEY` | Fireworks AI（OpenAI 兼容），预置 base URL `https://api.fireworks.ai/inference/v1`；API 模型 id 形如 `accounts/fireworks/models/<slug>` |
| google | `GEMINI_API_KEY` | |
| openai | `OPENAI_API_KEY` | |
| anthropic | `ANTHROPIC_API_KEY` | |
| siliconflow | `OPENAI_API_KEY` | OpenAI 兼容网关，预置 base URL `https://api.siliconflow.cn/v1` |
| zhipu | `ZAI_API_KEY` | |
| moonshot | `MOONSHOT_API_KEY` | |
| minimax | `MINIMAX_API_KEY` | 直连 MiniMax M3 的 Responses 客户端（`client_type = "minimax-m3"`）：`MiniMax-M3`，上下文窗口 1,000,000 Token，支持视觉；预置 base URL `https://api.minimax.io/v1`；接受 Token Plan 订阅密钥或按量付费 API key |
| qwen-pay-as-you-go | `OPENAI_API_KEY` | Qwen 按量付费（DashScope 的 OpenAI 兼容端点），预置 base URL `https://dashscope.aliyuncs.com/compatible-mode/v1`；转售的第三方模型保留供应商前缀 id（如 `kimi/kimi-k3`） |
| qwen-token-plan | `OPENAI_API_KEY` | Qwen Token Plan 订阅网关，预置 base URL `https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1`；价格取自各模型页面的官方牌价（预览模型只有配额倍率优惠，没有牌价） |
| modelscope | `OPENAI_API_KEY` | 魔搭的 OpenAI 兼容 api-inference 网关，预置 base URL `https://api-inference.modelscope.cn/v1`；id 就是上游仓库名（如 `deepseek-ai/DeepSeek-V4.1-Flash-1017`、`Qwen/Qwen3.8-27B`）；分组标题栏可以经授权中转层为你自动授权一把 token，也可以手动设置。见 [ModelScope 分组](#modelscope-分组) |
| abliteration | `OPENAI_API_KEY` | abliteration.ai 自家那批「abliterated」（去审查微调）模型，OpenAI 兼容，预置 base URL `https://api.abliteration.ai/v1`；key 形如 `ak_…`；四条预置都固定 Chat Completions 客户端。见 [Abliteration 分组](#abliteration-分组) |
| venice | `OPENAI_API_KEY` | Venice AI（venice.ai）的 OpenAI 兼容网关，预置 base URL `https://api.venice.ai/api/v1`；这一组收录的是它的无审查模型 —— 自家产品线加上它转售的 abliterated / 「uncensored」微调，共 9 条预置，全部固定 Chat Completions 客户端。见 [Venice AI 分组](#venice-ai-分组) |
| volcengine | `OPENAI_API_KEY` | 字节跳动的火山方舟（Volcengine Ark），OpenAI 兼容，预置 base URL `https://ark.cn-beijing.volces.com/api/v3`；Doubao Seed 系列，加上方舟转售的 GLM / Kimi / DeepSeek，共 11 条预置，全部固定 Chat Completions 客户端。见 [Volcengine Ark 分组](#volcengine-ark-分组) |
| tokenhub | `OPENAI_API_KEY` | 腾讯云的模型网关 Tencent TokenHub（大模型服务平台），OpenAI 兼容，预置 base URL `https://tokenhub.tencentmaas.com/v1`；收录腾讯自家的 Hy 三条（`hy4-flash` / `hy4` / `hy3`），全部固定 Chat Completions 客户端。它和上面的 `tencent`（混元直连）是两个服务，key 与端点各自独立。见 [Tencent TokenHub 分组](#tencent-tokenhub-分组) |
| vllm | `OPENAI_API_KEY` | 自托管 vLLM 服务器：协议固定为 `openai-chat-vllm-adapter`，无预置 base URL，八个预置模型价格均为 0（见[连接本地或自托管端点](#连接本地或自托管端点)） |
| custom | `OPENAI_API_KEY` | 任意 OpenAI 协议端点；自带一个预置模型 Atria Dawn Preview（Anthropic Messages API，地址 `api.atria-asi.ai`，需要自己的 key，上下文窗口 256K，供应商公布价格之前定价 $0） |

OpenAI 兼容网关分组（openrouter / fireworks / siliconflow / tokendance / qwen-pay-as-you-go / qwen-token-plan / venice）走的是 AgentHub 通用的 OpenAI 协议客户端，对应变量是 `OPENAI_API_KEY`；其中没有 key 的条目会被拒绝，而不是把你的 OpenAI key 发过去。custom、vLLM 和自建分组同样如此，除非条目的 base URL 就是厂商自己的端点。ModelScope 也使用 `OPENAI_*` 凭据变量，因为它的凭据是 api-inference token，预置条目都固定使用通用 Responses 协议；没有 key 的 ModelScope 条目同样会被拒绝。

- OpenRouter 分组的预置模型，以及你添加到该分组的任何模型，都使用 Responses 客户端（`client_type = "openai-responses"`），因为 OpenRouter 在同一个 base URL 上为它转售的每一个模型提供 Responses API。
- 其他网关的预置模型使用 Chat Completions 客户端（`client_type = "openai-chat"`）。
- ModelScope 像 Penguin Go 一样是聚合网关，但预置条目都使用 AgentHub 通用 Responses 客户端（`client_type = "openai-responses"`）。
- 这些网关客户端读取相同的 `OPENAI_*` 变量，所以无论哪种方式，凭据规则完全一致。
- OpenCode Go 分组是例外：它的模型用到三种协议，因此每个模型各自固定协议，见 [OpenCode Go 分组](#opencode-go-分组)。

直连 MiniMax M3 的客户端读取 `MINIMAX_API_KEY`。内置的 MiniMax 预置模型使用 `https://api.minimax.io/v1`。只有条目没有自己的 `base_url` 时，才会读取 `MINIMAX_BASE_URL`。

### Penguin Go 分组

`penguin-go` 和 TokenDance 一样是内置分组：一个中转服务，base URL 固定为 `https://token.penguin.ooo/api`。新建的 Project 立即带上这个分组的目录模型；在该分组之前创建的 Project，用**同步预置**把它们补上。

分组的 key 从标题栏取得，见[连接账户](#连接账户)。连接以及随后的**同步**还会读取平台自己的模型目录：

- 平台提供而 Project 没有的模型会被添加进来，连同协议、端点、显示名、上下文窗口、视觉能力和牌价。纯向量（embedding）模型不收录。
- Project 已有的模型保留自己的端点和你配置过的其他内容。只刷新三项价格和客户端协议，`max_tokens` 保持未设置，沿用 Agent 的设定；任何模型都不会被删除。
- 平台的促销会替换这个分组已存的促销。和其他分组一样，`.project_config.toml` 里存的是牌价，促销存在服务端的数据库里；**同步预置**从不设置促销，每次授权或**同步**都会整体替换它们。这条记录丢失后，用量按牌价计价，直到下一次授权或同步把它写回来。

平台报的是高峰档费率，单位是每百万 Token 多少美元。分组里的 DeepSeek 条目跟随 DeepSeek 当前的模型阵容，只有 `deepseek-flash` 和 `deepseek-v4-pro`，并声明与直连 DeepSeek 分组相同的空闲时段，因此在北京时间工作日 9:00–12:00、14:00–18:00 之外，卡片和成本记录都按半价计算。

### OpenCode Go 分组

`opencode-go` 收录 OpenCode 为 Go 订阅列出的 27 个模型。它们共用一把 key：在分组标题栏用**填写密钥**设置一次即可。

- **协议。** OpenCode 把每个模型放在三个端点之一上，因此每个条目各自固定 `client_type` 与 base URL。Chat Completions（`openai-chat`）和 Responses（`openai-responses`）模型使用 `https://opencode.ai/zen/go/v1`；Anthropic Messages（`ant-messages`）模型使用 `https://opencode.ai/zen/go`，因为客户端会自行加上 `/v1/messages`。与所有网关的条目一样，它们都不会回退到 `OPENAI_API_KEY` 或 `ANTHROPIC_API_KEY`：key 要设在分组上。你自己添加到该分组的模型使用 `openai-chat` 和带 `/v1` 的 base URL。
- **价格。** Go 按月订阅，用量上限是按模型计的美元额度：每月一份额度，每 5 小时最多用掉其中 20%，每周最多 50%。条目记录的是每次请求从额度中扣除的每 Token 价格，因此对这个分组而言，成本中心显示的是你用掉了多少额度，而不是一张账单。`gpt-5.6-luna`、`grok-4.6`、`qwen3.7-plus` 和 `qwen3.6-plus` 记录基础档，分别覆盖 272K、200K、256K 和 256K 输入 Token 以内。四个 DeepSeek 模型遵循 DeepSeek 的空闲时段，见[价格与促销](#价格与促销)。
- **开通与地区。** 在 key 所属的 OpenCode 工作区开通之前，有五个模型会直接报错。`muse-spark-1.3-contributor` 和 `muse-spark-1.2-contributor` 需要同意 Meta 用提示词和回复训练模型。`deepseek-v4.1-flash`、`deepseek-v4-flash` 和 `deepseek-v4-pro` 需要同意由中国境内托管的服务提供。部分模型还会拒绝来自某些地区的请求：从中国大陆访问时，`gpt-5.6-luna` 和两个 Muse Spark 模型都会报错。
- **会话请求头。** 发往该分组的请求会在 `x-opencode-session` 中标明所属对话，见[应用归因](#应用归因)。

### ModelScope 分组

`modelscope` 是聚合网关分组：预置条目共用魔搭 api-inference 端点，预置 base URL 为 `https://api-inference.modelscope.cn/v1`。模型 id 就是上游仓库名，因此保留供应商前缀（`deepseek-ai/DeepSeek-V4.1-Flash-1017`、`Qwen/Qwen3.8-27B`）。每一条都固定使用 AgentHub 通用 Responses 客户端（`client_type = "openai-responses"`），推理请求发往 `{base_url}/responses`。预置只收这个端点**真能回答**的 id：2026-12-01 逐个以账号令牌试过 `/chat/completions` 与 `/responses`，回「has no provider supported」或「does not exist or you do not have access」的（Kimi-K3.1-Pro、Step 系列、ERNIE 系列、MiniMax-M3 等）一律不进来；上下文窗口读各仓库的 `config.json`，视觉标志读模型接口的 `Tasks`。新建的 Project 立即带上这些预置；既有 Project 可通过**同步预置**或下一次 ModelScope 授权更新已存的协议。

分组的 key 从标题栏取得，见[连接账户](#连接账户)。连接走一台授权中转层，由中转层持有魔搭的 client secret 并交回一组 api-inference access token / refresh token，而不是经过魔搭自己的页面。除此之外这个分组没有特别之处：推理请求直接发给 `https://api-inference.modelscope.cn/v1`，从不经过中转层；access token 和其他分组的 key 一样写进 `.project_config.toml`，refresh token 只保存在服务端 DB。access token 会过期，Adelie 会在模型请求前静默续期；refresh token 缺失或失效时，才需要从标题栏重新连接一次。

预置条目不带价格。魔搭的 api-inference 是计费的，但它的模型页面读不到费率，所以这些条目按未定价处理：模型页在它们上面不显示价格徽标，成本中心把它们的用量报为未计价。这是目录记录「没人查过这个价格」的方式，见[价格与促销](#价格与促销)。

### Abliteration 分组

`abliteration` 收录 abliteration.ai 自家那批「abliterated」模型——在开源权重上做去审查微调得到的那条产品线，服务名就来自这个做法。端点是 OpenAI 兼容的：`/chat/completions`、`/responses` 与 `/models` 都挂在 `https://api.abliteration.ai/v1` 上，key 从控制台领取，形如 `ak_…`，在分组标题栏用**填写密钥**设置一次即可。

- **预置模型。** `abliterated-model-large-v2`（官方推荐的默认选择）、`abliterated-model-large`、`abliterated-model-large-flash` 与 `abliterated-model`。前两条是 1,000,000 Token 上下文、只收文本；`flash` 是 1,048,576 并接受图像；`abliterated-model` 是 262,144，也接受图像。
- **协议。** 这些 id 没有一条能被 AgentHub 按名字认出来，所以每个条目都固定 Chat Completions 客户端（`client_type = "openai-chat"`）并把端点写在条目上；同一条端点上也有 `/responses`，要换协议在条目上改即可。和所有网关一样，没有 key 的条目会被拒绝，而不是把你的 OpenAI key 发过去。
- **价格。** 取自服务自己的模型列表，单位是每百万 Token 多少美元：输入 1 或 3，输出 2、3 或 5，缓存命中的读价 0.1 或 0.3。它不额外收缓存写入费，所以 `cache_write` 记的就是输入价。

### Venice AI 分组

`venice` 收录 Venice AI（venice.ai）的**无审查模型** —— 这是这个分组存在的理由：它自家那条产品线（Venice Uncensored 1.2、Venice Role Play Uncensored），加上它转售的 abliterated 与「uncensored」微调（这些模型既不属于 Venice，也不来自原始实验室）。端点是 OpenAI 兼容的 `https://api.venice.ai/api/v1`，key 从设置页领取（<https://venice.ai/settings/api>），在分组标题栏用**填写密钥**设置一次即可。

- **预置模型（9 条）。** DeepSeek 两条：`deepseek-v4-1-flash-uncensored` 与 `deepseek-v4-1-flash-1017-uncensored`；GLM 两条：`glm-5-3-flash-uncensored`、`olafangensan-glm-4.7-flash-heretic`；Venice 自家两条：`venice-uncensored-1-2`、`venice-uncensored-role-play`；另有 `abliteration-abliterated-model-large-flash`、`abliteration-abliterated-model-large-v2` 与 `qwen-3-6-plus`（Qwen 3.6 Plus Uncensored，Venice 自己的微调）。除 `abliteration-abliterated-model-large-v2` 与 `olafangensan-glm-4.7-flash-heretic` 只收文本外，其余都接受图像；`qwen-3-6-plus` 还接受视频。
- **协议。** 每个条目都固定 Chat Completions 客户端（`client_type = "openai-chat"`）并把端点写在条目上。这一步不能省：`deepseek-v4-1-flash-*` 含 `deepseek-v4` 子串、`glm-5-3-flash-uncensored` 含 `glm-5`，交给 AgentHub 按名字自动路由会把它们送进那两家的专属客户端，而那种请求形状是照着厂家自己的服务做的，用在转售端点上不对。和所有网关一样，没有 key 的条目会被拒绝，而不是把你的 OpenAI key 发过去。
- **价格。** 取自 Venice 自己的模型列表（`GET https://api.venice.ai/api/v1/models?type=text`），单位是每百万 Token 多少美元，2026-11-22 核对。九条里只有 `qwen-3-6-plus` 公布了真正的缓存写入价（输入 0.625、写入 0.78），其余各条的 `cache_write` 记的就是输入价。两条只记录基础档：`qwen-3-6-plus` 在输入超过 256K Token 后输入价升到 2.5、输出升到 7.5，目录放不下分档；Venice 的列表里另有一条 `gemma-4-uncensored`，被它自己标成 deprecated，所以没有做成预置。

### Volcengine Ark 分组

`volcengine` 是字节跳动自己的模型平台火山方舟（Volcengine Ark），豆包 / Seed（`doubao-seed-*`）就是从这台端点上服务的。端点是 OpenAI 兼容的 `https://ark.cn-beijing.volces.com/api/v3`，key 从方舟控制台领取，在分组标题栏用**填写密钥**设置一次即可。

- **预置模型（11 条）。** Doubao Seed 七条：`doubao-seed-evolving`、`doubao-seed-2-1-pro-260915`、`doubao-seed-2-1-lite-260915`、`doubao-seed-2-1-turbo-260628`、`doubao-seed-2-0-lite-260428`、`doubao-seed-2-0-mini-260428`、`doubao-seed-character-260628`；方舟转售四条：`glm-5-3-flash-260828`、`kimi-k3-1-pro-261024`、`deepseek-v4-1-flash-261017`、`deepseek-v4-pro-ga-260813`。方舟的模型 id 带版本号（`-260915` 这串就是版本日期），必须照抄；方舟的模型单元、自定义接入点和 Coding Plan 订阅不在收录范围内。
- **协议与凭证。** AgentHub 没有方舟客户端，所以每个条目都固定 Chat Completions 客户端（`client_type = "openai-chat"`）并把端点写在条目上。和其他直连厂商分组一样，没有 key 的条目会被拒绝，而不是把你的 OpenAI key 发过去。GLM、Kimi、DeepSeek 四条卖的是方舟，id 和价格都是方舟那一份。
- **视频输入。** 11 条里有七条接受视频：豆包 Seed 除 `doubao-seed-2-1-lite-260915` 以外的六条，加上方舟转售的 `glm-5-3-flash-260828`，卡片上标**视频**：在对话里点回形针或把视频拖进输入框，这一轮请求就会带上视频本身，模型可以直接描述、总结或提问。其余四条（2.1 Lite、Kimi 与两条 DeepSeek）收到的是一行 `[attached file: …]`，视频落在会话暂存目录里，由 Agent 自己用工具处理。
- **价格。** 取自方舟定价页的「在线推理（常规）」表，人民币每百万 Token（输入非音频 / 缓存命中非音频 / 输出），按固定汇率 7 换算成美元存储。方舟按输入长度分档计价，这里只记录基础档；`deepseek-v4-1-flash-261017` 跟随 DeepSeek 的空闲时段，北京时间工作日 9:00–12:00、14:00–18:00 之外按半价计算。
- **不在这个分组里的。** 方舟的图片生成（Seedream）、视频生成（Seedance）、3D 与向量化模型都不是对话模型，会话无法承载它们，因此不进模型库；需要生成视频时，见[插件库](/skills#内置插件库)里的 `use-seedance`：一句话让 Agent 生成一个 mp4 落到工作区。
- **一次请求最多 4 张图。** 这是服务自己的限制，超过它会直接回 `400 … media_count_exceeded`，而对话里的图会被每一次请求重新带上——所以会话会一直失败。Adelie 因此在每次请求前把**最旧的**那几张换成一行 `[image omitted: …]` 文字占位，只保留最新的四张（新发出的图优先算进这四张；一轮自己就带了五张时，这一次输入里的旧图也一样换成占位）。对话本身和 Trace 里的图一张不少，改的只是这一次请求带过去的量。

### Tencent TokenHub 分组

`tokenhub` 是腾讯云的模型网关 **Tencent TokenHub**（大模型服务平台），端点是 OpenAI 兼容的 `https://tokenhub.tencentmaas.com/v1`，key 在 TokenHub 控制台领取，在分组标题栏用**填写密钥**设置一次即可。

- **不是混元直连。** 这里和 `tencent` 分组（[内置供应商分组](#内置供应商分组)表里的 Tencent Hunyuan）是两个服务：混元直连的端点是 `https://api.hunyuan.cloud.tencent.com/v1`，用混元控制台的密钥；TokenHub 有自己的控制台和自己的 key，拿 TokenHub 的 key 请求混元直连端点会被回 `invalid_api_key`。TokenHub 除腾讯自家的混元（Hy）系列外还转售 Kimi、GLM、DeepSeek、MiniMax，但转售的模型各自已有分组，所以这个分组只收录腾讯自家的 Hy 对话模型（网关自己的图片、视频、向量与重排模型都不是对话模型，会话承载不了）。
- **预置模型（3 条）。** `hy4-flash`（Hy4 flash）、`hy4`（Hy4）与 `hy3`（Hy3）。Hy4 两条的上下文窗口是 983,040 Token——文档里的「最大输入」，它另有一个最大输出 64K，目录的单一窗口放不下；Hy3 是 196,608（最大输出 128K）。Hy4 两条接受图像，Hy3 只收文本，与文档的能力行一致。
- **协议。** 每个条目都固定 Chat Completions 客户端（`client_type = "openai-chat"`）并把端点写在条目上。和所有网关一样，没有 key 的条目会被拒绝，而不是把你的 OpenAI key 发过去。
- **价格。** 三条里只有 `hy4` 有可核实的费率：缓存命中 ¥0.29、输入 ¥5.84、输出 ¥17.5 每百万 Token。腾讯的价格页是前端渲染的，本机读不到，其价格 PDF 也已失效，所以这一份取自 models.dev 生成的 Tencent TokenHub 条目（换算回人民币是整数价，因此可信）。`hy4-flash` 与 `hy3` 没有价格：它们的条目不带 `pricing`，模型页上不显示价格徽标，成本中心把用量报为未计价。写成三个 0 会被当成免费档，见[价格与促销](#价格与促销)。

### 预置模型

预置模型目录包含以下模型：

- `deepseek-flash` / `deepseek-v4-pro` / `deepseek-v4.1-flash-1017`
- `MiniMax-M3`
- `gemini-3.8-flash`
- `gemini-4-carbon` / `gemini-4-argon` / `gemini-4-neon` / `gemini-4-hydrogen`（Google Gemini 直连）
- `claude-opus-5` / `claude-opus-4-8` / `claude-sonnet-5`
- `gpt-6-astra` / `gpt-5.6` / `gpt-5.5`
- `glm-5.3` / `glm-5.3-flash` / `glm-5.3-flashx` / `glm-4.7-flash`（智谱官方免费档）
- `kimi-k3` / `kimi-k3.1-pro`
- `qwen3.8-max` / `qwen3.8-flash`
- `seed-2.1-pro` / `seed-2.1-turbo` / `seed-evolving`
- `dots-3-note-preview`（TokenDance 上免费，512K 上下文）
- ModelScope 的 api-inference 预置条目：`deepseek-ai/DeepSeek-V4-Pro-0813`、`deepseek-ai/DeepSeek-V4.1-Flash-1017`、`mistralai/Mistral-Large-Instruct-2407`、`Qwen/Qwen3.5-122B-A10B`、`Qwen/Qwen3.5-27B`、`Qwen/Qwen3.5-35B-A3B`、`Qwen/Qwen3.5-397B-A17B`、`Qwen/Qwen3.8-27B`、`Qwen/Qwen3.8-Flash-Next`、`Shanghai_AI_Laboratory/Intern-S2-Preview`、`XingChen-AGI/Xing4.1-Preview`、`ZhipuAI/GLM-5.2`（都没有价格）
- `abliterated-model-large-v2` / `abliterated-model-large-flash`（Abliteration 的去审查模型）
- `deepseek-v4-1-flash-uncensored` / `glm-5-3-flash-uncensored` / `venice-uncensored-1-2`（Venice AI 的无审查模型）

列表并未穷尽所有模型。

- **DeepSeek 图像能力。** `deepseek-flash` 就是 V4.1 Flash，支持读图；`deepseek-v4-pro` 是 V4 Pro 0813 版本，仅支持文本。要发送图像，请使用 `deepseek-flash`。
- **退役条目。** DeepSeek 仍然接受 `deepseek-v4-flash` 和 `deepseek-v4-flash-vision-exp`，并都由 V4.1 Flash 承接。它们不再是预置条目，但目录把它们连同 TokenDance 的 `deepseek-v4-flash-vision-exp` 作为退役条目保留：仍带着其中某条的 Project 照旧显示它的名称，**同步预置**也会继续更新它的价格。退役条目不会被补进没有它的 Project，新建的 Project 也不会拿到。
- **OpenAI 出现两次。** OpenAI 全系模型出现了两遍：一次直连（用你自己的 OpenAI key，官方牌价），一次在 OpenRouter 上以 `openai/<id>` 形式（网关费率，随其当前促销活动浮动）。
- **GLM-5.3 Flash 出现六次。** 分别是直连的 `glm-5.3-flash`、TokenDance 与 OpenCode Go 上的同名条目，以及 OpenRouter 的 `z-ai/glm-5.3-flash`、Fireworks AI 的 `accounts/fireworks/models/glm-5p3-flash` 和 Qwen 按量付费的 `ZHIPU/GLM-5.3-Flash`。每一条都接受图像：AgentHub 的 GLM 客户端只对这一个 GLM id 转发图像内容，其他所有 GLM id 都拒收图像；各网关条目走通用的 OpenAI 兼容客户端，对任何 id 都会携带图像。各条不一致的是价格：每条记录的都是自己卖家收取的价格，所以促销期间彼此不同。
- **OpenRouter 免费档。** 目录收录了 `:free` 变体 `nvidia/nemotron-3-ultra-550b-a55b:free`，以及 `openrouter/free` 这个统一的免费模型路由（Free Models Router）。它们不花钱，但 OpenRouter 免费档的限流和数据政策仍然适用。
- **智谱的免费档。** `glm-4.7-flash` 是 Z.AI 分组里唯一的 $0 条目：Z.AI 的价格页四项都写 `Free`，智谱开放平台也把它列在免费模型里。文本输入、文本输出，200K 上下文、128K 输出上限。它的 id 不含 AgentHub 路由 GLM 所需的 `glm-5` 子串，所以这一条像 `deepseek-flash` 与 MiniMax M3 一样固定了 GLM 客户端；端点不固定——两个平台用同一个 id 提供服务，走哪个由 `ZAI_BASE_URL` 决定。它排在 GLM-5 各行之下是因为更早：Z.AI 的发布记录把 GLM-4.7-Flash 记在 2026-01-19，GLM-5 记在 2026-02-12。
- **Gemini 4 四条。** Google 的四个 Gemini 4 id（`gemini-4-carbon`、`gemini-4-argon`、`gemini-4-neon`、`gemini-4-hydrogen`）上下文窗口都是 1,048,576 Token，也都读图。四条都固定同一个 Gemini 客户端（`client_type = "gemini-3.8"`），理由和 `deepseek-flash`、`glm-4.7-flash` 一样：这些 id 不含 AgentHub 路由 Gemini 所需的 `gemini-3` 子串，不固定就按 id 走不通，运行时会直接报「is not supported」。**端点不写在条目上**：直连 Gemini 的地址由客户端自己带，缺省是 Google 官方的 `https://generativelanguage.googleapis.com`，要经代理时用 `GEMINI_BASE_URL` 覆盖；模型弹窗里那个锁住的 base URL 输入框会把这个缺省地址显示出来，不必去猜。Carbon 与 Argon 是旗舰推理档，牌价 $4 / $20 / $0.20 每百万 Token（缓存命中 $0.20），Google 在 2026-11-30 之前一律按半价收；Neon（$3 / $15 / $0.15）与 Hydrogen（$1.5 / $7.5 / $0.075）只有一个公布费率。

### 价格与促销

- **三类价格。** 每个模型都记录 `cache_read`、`cache_write` 和 `output` 三项价格，单位是每百万 Token 多少美元。成本中心按这些价格结算用量。
- **没有价格的条目。** 价格字段可以整体缺席，含义是「没人查过这家的价格」，而不是免费：这类条目在**模型库**页面不显示价格徽标，成本中心把它的用量报为未计价。目录里目前只有 ModelScope 的预置条目是这样——魔搭的 api-inference 是计费的，但它的模型页面是客户端渲染的，读不到费率。写成三个 0 反而更糟：那会被当作免费档，给一个计费网关打上「Free」徽标。
- **仅记录基础档。** 供应商的价格随输入规模上调时，目录只记录基础档。MiniMax M3 记录的是 MiniMax 标准按量付费档在 512K 输入 Token 及以下的价格；超过后每项费率翻倍，priority 档为 1.5 倍，所以长上下文和 priority 用量的成本估算会偏低。OpenAI（272K 以上）和 Gemini 3.1 Pro（200K 以上）遵循同样的约定。
- **DeepSeek 空闲时段。** 直连 DeepSeek 的条目记录官方高峰价格，并声明 DeepSeek 的空闲时段规则：工作日北京时间 9:00–12:00 和 14:00–18:00 以外的时段，三项价格全部减半。**模型库**页面在这些时段显示 `省 50%` 标签，成本中心也按这个费率计费。
  - 十一条转售条目遵循同样的时段，因为各自的卖家沿用了 DeepSeek 的时间窗口：TokenDance 的 `deepseek-v4-flash-0731`、`deepseek-v4-pro-0813`、`deepseek-v4.1-flash` 和 `deepseek-v4.1-flash-1017`，OpenRouter 的 `deepseek/deepseek-v4.1-flash`，Penguin Go 的 `deepseek-flash` 和 `deepseek-v4-pro`，以及 OpenCode Go 的 `deepseek-v4.1-flash`、`deepseek-v4-flash`、`deepseek-v4-flash-vision-exp` 和 `deepseek-v4-pro`。
  - 其中 TokenDance 的 `deepseek-v4-flash-0731` 和 `deepseek-v4-pro-0813` 有一处只能近似：这两条的高峰费率是促销之后的价（牌价省 20%），而空闲时段网关按**牌价**的一半收（省 50%，不再打促销），一条记录只放得下一个费率，所以它们空闲时段的成本估计比卖家实际收的低 20%。`deepseek-v4.1-flash` 与 `deepseek-v4.1-flash-1017` 两个档位都打同一个促销，减半正好吻合。高峰时段一律精确。
  - Qwen 转售的 DeepSeek 模型按它自己的时段计费：北京时间每天 22:00 至次日 8:00 半价。两个 Qwen 分组的 `deepseek-v4.1-flash` 和 Token Plan 的 `deepseek-v4-pro-0813` 声明的是这一套，折扣标签的悬停说明写的也是该条目所遵循时段的窗口。
  - 存储的价格始终是高峰时段实际计费的价，所以磁盘上的数值与 Project 创建或同步的时间无关。
- **固定折扣。** 目前有七个 TokenDance 模型在打折：
  - `glm-5.3`、`glm-5.3-flash`、`qwen3.8-max` 和 `deepseek-v4-pro` 打 9 折
  - 三条 Doubao Seed 条目（`seed-2.1-pro`、`seed-2.1-turbo`、`seed-evolving`）打 5 折

  折扣会结束：`kimi-k3` 的 6 折和 `deepseek-v4-flash-0731`、`deepseek-v4-pro-0813` 的 9 折在 2026-10-27 核查时都已停止，这三条的促销字段随之删掉，价格照旧记录卖家的牌价。

  Gemini 3.8 Flash、3.7 Flash 和 3.6 Flash 也打 5 折，google 分组和 OpenRouter 上（`google/gemini-3.8-flash`、`google/gemini-3.7-flash`、`google/gemini-3.6-flash`）都是如此，因为 Google 在 2026-12-31 之前对它们一律减半。Project 预置的是**牌价**：折扣率由服务端另行保存，存在它自己的数据库里，而不写入 `.project_config.toml`，计算成本时再从牌价中扣除，因此成本中心按卖家实际收取的价格计费。模型卡片用标签标出当前实际计费的费率，模型弹窗则写明**此处为牌价，当前促销在此基础上省 N%；修改价格会取消促销**。Gemini 4 Carbon 与 Argon 也是 5 折，但窗口更短：折到 2026-11-30 为止，12-01 起回到 $4 / $20 / $0.20 的牌价。
- **你自己的价格。** 修改条目的价格会取消它的促销，卡片上的折扣标签也随之消失：此后这个数字由你自己定，不再代表卖家。

## Project 模型表

每个 Project 的模型都记录在隐藏文件 `.project_config.toml` 里。通过**模型库**页面或 CLI（`penguin config model add / default / list`，参见 [CLI 参考](/cli)）维护这个文件。

> [!WARNING]
> 不要手动编辑 `.project_config.toml`。

每个 `ModelEntry` 包含以下字段：

| 字段 | 含义 |
| --- | --- |
| `provider` | 配置分组名；与 `model_id` 一起构成唯一键 |
| `model_id` | 上游请求 id |
| `context_window` | 上下文窗口（Token）。不只是展示，而是实际参与运算：每个请求的有效输出上限和压缩阈值都由它推导，因此请求要求的输出永远不会超过窗口的剩余空间。未设置（或数值小得不合理，低于 4096）时，输出限制关闭，压缩按假定的 128000 计算；窗口较小的模型请填写真实值。在 Web 弹窗中，模型不在模型目录里且这个字段留空时，会写入 1,000,000（手动添加的条目按已知模型处理，而不是当作窗口未知）；如果端点实际支持的窗口更小，就把它调小。`penguin config model add` 省略 `--context-window` 时不写任何默认值 |
| `max_tokens` | 可选的单模型输出上限（每次请求最多输出的 Token 数）。设置后会覆盖 Agent 的 `model.max_tokens`；未设置就继承这个值。这个上限只是封顶值，不是实际发出的数值：每个请求实际发送 `min(max_tokens, context_window − estimated input − safety margin)`，所以小窗口模型不用手动调整也能正常工作。在 Web 端整表保存时省略这个字段会把它清空 |
| `client_type` | 协议提示（`openai-chat` 对应 Chat Completions，`openai-responses` 对应 Responses API，`ant-messages` 对应 Anthropic Messages 等）；省略时由 AgentHub 根据模型 id 推断。自定义端点使用这三种通用协议客户端之一，Web 弹窗可以检测一个 base URL 对应哪一种。`openai` 是 0.4.2 之前的旧写法，已弃用，读取配置时会归一化为 `openai-chat` |
| `display_name` | 展示名称 |
| `vision` | 是否支持图像输入，默认 true |
| `video` | 是否支持视频输入，默认 false（和 `vision` 相反）：只有模型确实收视频时才写 `true`。带 `true` 的模型，对话里加入的视频会作为视频内容部件随请求发出；未标记的模型改走文件路径，见 [Volcengine Ark 分组](#volcengine-ark-分组)。预置时由模型目录的 `supportsVideo` 写入，Web 端暂不提供手动开关 |
| `fast_mode` | 可选的快速模式（默认关闭）：开启后，这个模型的 Session 请求会改走供应商更快的服务层级，价格更高。持久化保存的值只有 `true`；在 Web 端整表保存时省略这个字段会把它清空。没有快速层级的模型会拒绝携带这个设置的请求（参见[快速模式](#快速模式)） |
| `pricing` | 三档价格（单位 `usd_per_mtok`，即每百万 Token 的美元价格）：`cache_read` / `cache_write` / `output` |
| `api_key` / `base_url` | 内联的凭证，两项都可选；留空时 AgentHub 回退到环境变量 |

文件里还保存着 `default_model`，以及可选的 `vision_model`，也就是视觉代理模型。文件结构（示例）：

```toml
default_model = { provider = "deepseek", model_id = "deepseek-flash" }
vision_model = { provider = "google", model_id = "gemini-3.1-pro-preview" }

[[models]]
provider = "deepseek"
model_id = "deepseek-flash"
context_window = 1000000
client_type = "deepseek-v4"
base_url = "https://api.deepseek.com"

[[models]]
provider = "custom"
model_id = "my-model"
client_type = "openai-chat"
base_url = "https://llm.example.com/v1"
api_key = "sk-..."
```

## 应用归因

有些网关会读取一个请求头，把调用记到发起调用的应用名下，用于自己的应用排行、用量报告或路由。

模型目录按**端点主机**决定这些请求头，而不是按条目所属的供应商分组。归在 custom 下的条目，只要 base URL 指向这类网关，就会带上同样的请求头。只看条目自己的 `base_url`：通过 `OPENAI_BASE_URL` 提供的端点在 AgentHub 内部解析，条目这一侧看不到，因此不会归因。

| 端点 | 请求头 | 值 |
| --- | --- | --- |
| `openrouter.ai` | `HTTP-Referer` | `https://penguin.ooo/` |
| `openrouter.ai` | `X-OpenRouter-Title` | `Adelie` |
| `openrouter.ai` | `X-OpenRouter-Categories` | `cli-agent,personal-agent` |
| `tokendance.space` | `X-App-URL` | `https://penguin.ooo/` |
| `opencode.ai` | `x-opencode-session` | Session id；不属于任何 Session 的请求（连通性测试、视觉探测）各自使用一个新生成的 id |

其他端点，包括所有直连厂商和不读取这类请求头的网关，都不会收到额外的请求头。OpenRouter 和 TokenDance 的请求头只表明应用身份。OpenCode 的请求头标明对话，因为那个网关靠它来路由和缓存每段对话，并拒绝没有标明对话的请求；没有任何请求头携带用户或 Agent 的信息。

## 工作原理

### 统一网关

所有模型访问都走同一个网关库：`@prismshadow/agenthub`（AutoLLMClient）。核心只定义了一个轻量的 `LLMInterface`（参见[接口契约](/interfaces)）。按供应商做协议适配的工作放在 AgentHub 内部完成，因此 1000 多个在线和本地模型都能接入，包括任何 OpenAI 兼容端点。协议转换的代码在 `packages/core/src/llm/generative-model.ts`。

### 模型标识

模型的标识永远是 `(provider, model_id)` 这一对。`provider` 是配置分组名，`model_id` 是上游请求 id，原样发给 AgentHub。两者是独立的字段，流水线中的任何环节都禁止把它们拼成一个字符串。

凡是要指定模型的接口，都要求给出完整的一对值：CLI、HTTP API 和 SDK 遇到只写一半的引用会直接拒绝，而不是替你补全。供应商不会从模型 id 推断，也没有默认值，因为网关会按上游 id 转售厂商模型；一旦猜错分组，条目的凭证就可能发给一个没人指定的厂商。

在模型引用可选的地方（`penguin run` / `chat`、创建 Session、定时任务），选择只有两种：给完整的两个字段，或者都不给。两个字段都省略时，使用 Project 的默认模型。

### 模型与 Agent

Agent 从不绑定模型。模型在创建 Session 时确定，所以同一个 Agent 可以用不同模型运行不同的 Session；Session 之后还能换模型：对话工具栏的模型选择器先用当前模型压缩上下文，再在新模型上继续本对话（见 [Session 与 Trace](/sessions-and-traces#会话内切换模型)）。

`/model` 命令则是通过交接在另一个模型上开新会话：

1. 为同一个 Agent 在新模型上新建一个 Session，仍在当前 Workspace 里。
2. 新 Session 的第一条消息会带一个 `[model_switch_from]` 块，包含源 Session 的 id 和它的 Trace 文件路径。

历史不会注入新的上下文。有些模型在重放历史时需要 thinking 载荷和 `fidelity`，而这些内容无法跨模型使用。模型需要时会自己去读 Trace 文件，源 Session 保持不变。
