# 桌宠动画素材（pet-anim）

Adelie 桌面应用里那只走路、睡觉、被拎起来丢出去的小家伙，用的是 dsh-pet 的动画素材。

- 来源：[dsh-pet 0.4.9](https://github.com/PC2005-cloud/dsh-pet)（`assets/webm/`，640×360、VP9 带透明通道）
- 作者：PC2005-cloud
- 许可：代码 MIT；**素材禁止商用**；二创在公开渠道须署名（作者给出的条款，见上方链接）

Ardelie 本身是免费发布的，这些素材只随桌面安装包（`web-dist/pet-anim/`）分发，不进
npm 上的 `@adelie/server`。若日后要在商业场景使用，请先取得作者授权，或换成自有的动画。

`manifest.json` 是 Adelie 自己加的：把 114 段素材按行为分成待机、睡觉、点击回应、悬空、
落地、走路、工作状态和可点播动作（见 `packages/web/src/features/pet/anim/manifest.ts`）。
