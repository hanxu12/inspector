# Pixel 皮肤：设计文档

2026-12-09 · 状态：已确认，PR 1 已实现

视觉规格来源：UI 参考手册的“Pixel 浅色版”页
（https://claude.ai/artifact/Rcyo7xG3CMkFV7ydcUxqq7#px），下文简称“手册”。
颜色、字体、组件形状以手册为准，本文只写怎么落到代码里。

**两者冲突时怎么办**（*我的决定*）：视觉上以手册为准。手册里需要改布局或 DOM 结构的项
不做，除非本文明确列出。目前不做的有：面板头把模型名和“1 server”并成一行、8px 方块光标。

## 1. 为什么做

MCPJam 研究 fork（hanxu12/inspector）要给 COLING 2027 system demo 出论文截图和
演示视频，截止 2026-12-18。团队 12/6 定的方向是“保留现有主题，在 Settings 里加主题”。
Pixel 是手册里五套控制台方案中的 E，这次先做它。

## 2. 目标、非目标、反目标

**目标**

- Settings 里多一个“皮肤”选项，可以在 Default 和 Pixel 之间切换，选择保存在本机。
- 选了 Pixel 后，整个应用都是 Pixel 风格：Playground、Evaluate、Evals、Swarms、
  Home、Settings 及侧栏、顶栏、弹窗、下拉菜单、toast，没有哪个页面还留着默认主题的样子。
  唯一例外是模拟 host 的聊天内容，它保持 host 的样子（5.6）。
- 悬停、按下、键盘焦点、选中这些状态也按手册做成 Pixel 风格。

**非目标**

- 不改功能和布局，不加新页面。
- 不做 Pixel 暗色版（手册只设计了浅色）。
- 不改默认 Jam 主题的样子。
- Dark mode、Ledger 两套方案这次不做；这套机制做完以后加它们只需各写一个文件。

**反目标**（技术上能跑，但这样就算失败）

- 没选 Pixel 的用户看到任何变化（第 7 节的“组件行为改进”除外，那部分是有意为所有皮肤做的）。
- 组件代码里出现 `preset === "pixel"` 这类判断。
- 选了 Pixel 后某个页面一半是 Pixel、一半是默认主题，截图一眼能看出拼接。
- 正文或小字对比度低于 4.5:1。

## 3. 约束

- AGENTS.md：颜色走 role token；组件不写死颜色（chat-ui 的 trace 配色除外）；
  单文件不超过 800 行；不新增根目录文件；只格式化改动的行。
- 改 `tokens.css` 必须跑 `design:sync` / `design:check` / `design:lint`。
  本方案**不改** `tokens.css`，Pixel 的值全部写在 preset 里，默认 token 不动。
- 每个 PR 手写代码少于 800 行（`npm run slop:size`）。
- PR 只提到 `hanxu12/inspector`，分支只推 `origin`（FangzhiLi/inspector）。
- UI 改动要按 frontend-design skill 做，并用 run-inspector 截图验证。

## 4. 考虑过的方案

| 方案 | 做法 | 结论 |
|---|---|---|
| **A. preset token + Pixel 专属样式表** | `index.css` 加一组 `pixel` token；另写 `themes/pixel.css`，只在 `[data-theme-preset="pixel"]` 下生效，按 `data-slot` / `data-state` 等标记给共用组件加 Pixel 形状和状态样式 | **选这个** |
| B. 组件内按皮肤分支 | 每个组件读当前皮肤，写 `preset === "pixel" ? … : …` | 改几十个文件，每加一套皮肤都要再改一遍，还违反“组件只用 role token” |
| C. 只换颜色 | 只加 preset token | 最快，但没有像素字、硬投影这些 Pixel 的辨识度 |

选 A 的理由：所有页面用的都是 design-system 里的共用组件，样式写在一处，选了 Pixel
就全局生效，不选时一个像素都不变。A 只能改样式，不能改结构，所以下面两类改动另外处理：

- 组件缺少可以挂样式的标记，比如 Button 没有把 variant 写到 DOM 上：在组件上补标记，不写样式。
- 需要新的 DOM 或行为，比如侧栏里跟着鼠标滑动的悬停底、Sessions 列表的骨架加载：
  直接改组件，颜色用 role token，所有皮肤一起受益（第 7 节）。

## 5. 已定的设计

### 5.1 切换机制（沿用现有）

- 皮肤值存在 `localStorage.themePreset`，`updateThemePreset()` 把它写到
  `<html data-theme-preset="…">`。Pixel 只挂在 `:root` 上，不写
  `.app-theme-scope[data-theme-preset="pixel"]`，原因见 5.6。
- `THEME_PRESET_OPTIONS`（`client/src/types/preferences/theme.ts`）加一项
  `{ label: "Pixel", value: "pixel" }`。不写 `primary`：代码里没有地方读它，
  而且 client 的 TS 里不允许出现颜色字面量（pre-commit 的 slop 检查会拦）。
- 原来改了皮肤要刷新页面才生效（`updateThemePreset` 只在启动时调用）。现在
  `PreferencesStoreProvider` 订阅 `themePreset`，一变就写到 `<html>` 上。

### 5.2 Settings 里的选择器

- Appearance 页、Theme 组下面加一组“Skin”单选卡片，样式和现有 Light / Dark / System
  卡片一致，调用已有的 `setThemePreset`（现在没有任何界面调用它）。
- 选择器只列 Default 和 Pixel（*我的决定*）：Brutalist / Soft Pop / Tangerine 没有在
  各页面验证过，demo 期间不放出来，但已经存了这些值的用户不受影响。
  列表是 `theme.ts` 里的 `SETTINGS_THEME_PRESETS`。
- 每张卡片用和 Light / Dark 卡片一样的小骨架图预览。Pixel 卡片靠 `.theme-preview-pixel`
  这个类拿到 Pixel 的 token，它和 Pixel token 写在同一个选择器里。

### 5.3 暗色模式下选了 Pixel（*我的决定*）

Pixel 只有浅色。所有 Pixel 选择器都带 `:not(.dark)`，所以暗色模式下自动回到 Default 暗色。
Pixel 卡片下加一行说明：“Light mode only. Dark mode uses Default.”
注意：preset 选择器 `:root[data-theme-preset]` 比 `.dark` 优先级高，
不加 `:not(.dark)` 的话暗色模式会显示成 Pixel 浅色，必须加。

### 5.4 Token（写在 `design-system/src/themes/pixel.css`，由 `index.css` 引入）

| token | Pixel 值 | 用途 |
|---|---|---|
| `--background` | `#fbfbf8` | 主区、页头 |
| `--card` / `--popover` | `#ffffff` | 面板、输入框、选择器、弹层 |
| `--sidebar` / `--secondary` | `#f4f2ea` | 侧栏、表头、面板头 |
| `--muted` | `#f4f2ea` | 分段控件底、Trace 表头 |
| `--accent` / `--sidebar-accent` | `#fff1d6` | 选中（侧栏激活、选中行、选中 chip） |
| `--chrome-hover` / `--chrome-control-hover` / `--chrome-button-hover` | `#ebe7da` | 悬停 |
| `--chrome-control` / `--chrome-button` | `#ffffff` | 顶栏和侧栏里的控件底 |
| `--border` / `--divider` / `--sidebar-border` | `#e6e2d5` | 所有分隔线 |
| `--input` / `--chrome-control-border` | `#dcd7c7` | 输入框、选择器描边 |
| `--foreground` 及各 `*-foreground` | `#1a1a17` | 标题、正文、值 |
| `--muted-foreground` | `#69675e` | 说明、表头、占位符。比手册的 `#6e6c63` 深一级：后者在悬停底 `#ebe7da` 上只有 4.26:1 |
| `--primary` / `--primary-foreground` | `#ff5229` / `#1a1a17` | 主按钮、发送 |
| `--primary-strong` / `--primary-strong-foreground` | `#c4301a` / `#ffffff` | 链接和白底上的橙色字。手册的 `#e5391b` 当字色只有 4.26:1，`#c4301a` 是 5.35:1 |
| `--ring` | `#ff5229` | 焦点 |
| `--radius` | `2px` | 全局圆角基准。Tailwind 由它派生 `rounded-sm` / `rounded-md` = 0、`rounded-lg` = 2px、`rounded-xl` = 6px（`index.css` 的 `@theme inline`），所以 PR 1 之后圆角是“收紧”而不是“全部 2px”；统一成 2px 的形状规则在 PR 2（5.5） |
| `--shadow-*` | 全部为 `none` | Pixel 没有柔和阴影，只有硬投影（5.5） |

手册没规定的 token（success、warning、info、chart、json、code、diagram 等）不写，沿用 Default。
Default 也是暖白底，这些颜色在 Pixel 上照样清楚。
`--chrome-*` 必须写：现有 preset 都没写，所以 Brutalist 的侧栏悬停至今还是 Jam 的颜色。
`design-system/src/__tests__/pixel-theme.test.ts` 检查这些值，以及正文、次级字、主按钮的对比度都 ≥ 4.5:1。

### 5.5 形状和状态（写在 `design-system/src/themes/pixel.css`，由 `index.css` 引入）

- **字体**：`@fontsource/silkscreen`（400）在 `client/src/main.tsx` 引入，跟现有字体做法一样，
  不依赖 Google Fonts。只用在 10px 大写短标签上：侧栏分组名、`table-head`、面板头的小标题、
  New 角标。正文和按钮仍用 `--font-sans`。
- **主按钮**（`[data-slot=button][data-variant=default]`，发送按钮同样处理）：
  `#ff5229` 底、`#1a1a17` 字、`box-shadow: 2px 2px 0 #1a1a17`；悬停加深一级；
  按下 `translate(2px,2px)` 并去掉投影。
- **次级、ghost、outline 按钮**：悬停底 `#ebe7da`，没有投影。
- **圆角统一 2px**：`--radius: 2px` 经 Tailwind 派生后 `rounded-sm/md` 是 0、`rounded-xl` 是 6px，
  要在 `pixel.css` 里把 `rounded-sm/md/lg/xl` 统一成 2px（排除 `.app-theme-scope` 内部）。
- **橙色小字**：`text-primary` 在 client 里约 250 处，`#ff5229` 在暖白底上只有 3.12:1。
  Default 也有同样的问题，PR 1 没有让它更差；PR 2 在 Pixel 下把它映射到 `--primary-strong`。
- **焦点**：`:focus-visible` 时描边 `#ff5229`，加 3px 的 16% 橙色光圈。
- **选中**：侧栏 `[data-active=true]`、选中的 chip、Trace 选中行：`#fff1d6` 底；
  侧栏项和 Trace 行再加一条 2px `#ff5229` 左边。
- **分段控件**（Chat / Trace / Raw 这类 `[data-state=active]` 的 Tabs）：按手册，
  选中段是白底加 2px 橙色下划线，不是 `#fff1d6`。工具面板的计数 tab（Tools / Events / Sessions）
  选中时用 `#fff1d6`。
- **手册里其他能用纯 CSS 做到的**，一并做：顶栏和主区同色（`#fbfbf8`）；
  Ask / Star / Sign in 去掉边框变成文字按钮；New 角标是 `#ffaf01` 方块、Silkscreen 字；
  工作区头像 `#ff8204` 底；连接状态点改成方点；Run 在没选工具时显示灰色描边；
  空状态的图标框是 `#fff1d6` 底、`#ffcf8a` 边、橙色图标。
- **顶栏色阶**：顶栏下沿 4px 五格色阶（`#ff5229 #ff8204 #ffaf01 #ffd800 #329c91`），
  用顶栏的 `::after` 画，全页只出现这一次。
- **Trace**：在 `[data-theme-preset=pixel] .mcpjam-chat-ui` 上覆盖
  `--trace-waterfall-bar-*`，inspector 自己的 `components/evals/trace-timeline.tsx` 也要同样处理：用户（prompt）`#ffaf01`、agent（llm）`#ff8204`、
  tool `#329c91`；条去掉圆角；`--trace-waterfall-row-selected` 用 `#fff1d6`。
- **输入光标**：`caret-color: #ff5229`。浏览器做不出方块光标，这次不做。

### 5.6 模拟 host 的区域保持 host 的样子（2026-12-09 已定）

Playground 聊天区、多模型对比卡片、eval 用例编辑器里的聊天、`host-styled-shell` 都在模拟某个 host
（Claude、ChatGPT 等）。它们带 `.app-theme-scope`，并通过 `getScenarioShellStyle` 把 host 的
token 写成内联样式。代码里所有用到 `.app-theme-scope` 的地方都是这类区域。

规则：**host 的内容保持 host 的样子；嵌在里面的 MCPJam 自己的界面是 Pixel。**

| 区域里的部分 | 样子 |
|---|---|
| 聊天消息、输入框、发送按钮、里面渲染的 MCP App 小组件 | host 的样子，Pixel 不碰 |
| Chat / Trace / Raw 切换条、Trace 视图、Raw 视图、对比卡片的面板头 | Pixel |

做法：

- Pixel token 块只写 `:root[data-theme-preset="pixel"]:not(.dark)`。`.app-theme-scope`
  已有一个默认 token 块（`design-system/src/index.css` 约 302 行），会在区域内把颜色重置回默认，
  再叠上 host 的内联样式。但这个块不管 `--radius`、`--chrome-*`、`--sidebar-*`、`--divider`、
  `--primary-strong`、`--shadow-*`，它们会从 `:root` 把 Pixel 的值继承进来。所以 `pixel.css`
  里还有一个重置块 `:root[data-theme-preset="pixel"]:not(.dark) .app-theme-scope`，把这些值设回
  Default。测试会检查重置块的变量正好是“Pixel 改了、scope 块没管”的那些，值和 Default 一致。
  不用改 `getScenarioShellStyle`，也不用去掉 `PlaygroundMain.tsx` 里 thread shell 上的 `data-theme-preset`。
- `pixel.css` 里的形状规则都要排除 `.app-theme-scope` 内部的元素（`:not(.app-theme-scope *)`）。
- 嵌在区域里的 MCPJam 界面（上表第二行），在它们的根元素上补一个标记（比如
  `data-mcpjam-chrome`）。`pixel.css` 在这些元素上重新声明 Pixel token，形状规则也对它们生效。
  CSS 变量从最近的祖先继承，所以子元素上重新声明的值会盖过外层 host 的内联值。
- Pixel 下截图时，聊天区显示的是 Settings 里当前选的 host 的样子。论文截图要统一选同一个 host。

### 5.7 需要补的组件标记（只加属性，不加样式，不改 Default 外观）

- `Button`：加 `data-variant={variant ?? "default"}`。
- Trace 行：如果选中状态没有写到 DOM 上，补 `data-selected`。
- 侧栏项已经有 `data-active`，不用改。
- 其他在排查页面时发现缺标记的地方，同样只补属性。

## 6. 逐页排查（让“整个应用都是 Pixel”成立）

5.4 和 5.5 写完后，大部分页面会自动变成 Pixel。剩下的问题来自写死的 Tailwind 颜色
（`bg-blue-500` 这种）。目前统计：evaluate 6 处、evals 27 处、swarms 33 处、
ui-playground 12 处、chat-v2 225 处（大部分是允许单独存在的 trace / 聊天配色）。

处理原则，按顺序：

1. 写死的颜色本身就是语义色（成功绿、失败红），在 Pixel 下也不违和：保留。
2. 有对应的 role token，并且 Default 下的值几乎一样（比如 `--success`、`--info`）：换成 token。
   换之前截 Default 的图对比，确认没有可见差别。
3. 换成 token 会改变 Default 的样子：不动组件，在 `pixel.css` 里覆盖。

排查范围和截图矩阵：Home、Playground（Chat / Trace / Raw）、Evaluate（列表、运行结果）、
Evals、Swarms、Settings、侧栏展开和折叠、一个弹窗、一个下拉菜单、一个 toast。
每页截 Default 浅色、Pixel 浅色、Pixel + 暗色模式（应和 Default 暗色一样）三张。

## 7. 组件行为改进（所有皮肤都受益，可以砍）

- **侧栏滑动悬停底**：侧栏里放一块共用的底，跟着鼠标在项之间滑动，约 200ms，颜色用
  `--chrome-hover`；悬停项右侧淡入路由名（需要在项上补 `data-route`）。
  开了“减少动态效果”时退回普通悬停。
- **Sessions 骨架加载**：`ChatHistoryRail.tsx` 第一次加载时，用 5 行和真实行对齐的骨架
  代替居中的 `Loader2`；颜色用 `--muted`，Pixel 下在 `pixel.css` 里改成直角、分 10 步走格的高光。

这两项会改变 Default 的样子，需要团队点头。12/18 前时间不够就整块砍掉，不影响 Pixel 本身。

## 8. PR 拆分

四个 PR 依次合并。**跨 fork 的 PR 不能叠起来提**：hanxu12/inspector 里没有前一个 PR 的分支，
没法当 base。所以本地按顺序叠着开发，前一个合并后，把下一个 rebase 到 `main` 再提：

```bash
git push -u origin feat/pixel-theme-N-xxx
gh pr create --repo hanxu12/inspector --base main --head FangzhiLi:feat/pixel-theme-N-xxx
```

| PR | 分支 | 内容 | 合并后能看到 | 目标日期 |
|---|---|---|---|---|
| 1 | `feat/pixel-theme-1-preset` | 本文档；`themes/pixel.css` 的 token 块和 host 区域重置块（5.4、5.6）；`THEME_PRESET_OPTIONS` 加 Pixel；切换后立即生效；Settings 的 Skin 选择器（5.2、5.3）；对应测试 | 选 Pixel 后全站换成 Pixel 配色，圆角收紧（统一 2px 在 PR 2） | 12/10 |
| 2 | `feat/pixel-theme-2-shapes` | `themes/pixel.css` 的形状规则（5.5）；Silkscreen 字体（`@fontsource/silkscreen`）；host 区域的边界和 `data-mcpjam-chrome` 标记（5.6）；Button 的 `data-variant` 等标记（5.7）和对应测试；Trace 配色覆盖 | 像素字、硬投影、悬停 / 按下 / 焦点 / 选中、顶栏色阶、Trace 三色；聊天内容保持 host 的样子 | 12/11 |
| 3 | `feat/pixel-theme-3-pages` | 逐页排查（第 6 节），按页面分 commit；PR 描述里放截图矩阵 | 所有页面在 Pixel 下没有拼接感 | 12/13 |
| 4 | `feat/pixel-theme-4-motion` | 第 7 节，可以砍 | 滑动悬停底、骨架加载 | 12/16 |

每个 PR 都：

- 跑 `npm run slop:check`、`npm run typecheck:client -w @mcpjam/inspector`、
  相关测试（`npm run test -w @mcpjam/inspector -- <path>`，design-system 的测试另跑），
  再跑 `npm run slop:size`。
- 用 run-inspector 起应用截图，PR 的 Screenshots 段放 Before / After。
- 用 `.github/pull_request_template.md`。`@mcpjam/inspector` 有用户可见改动，需要加 changeset。
- 不改 `docs/`；PR 的 Documentation 段写“Nothing applicable”。

## 9. 留给实现者的

- 手册没规定的 token 具体取值（5.4 最后一段），要保证对比度。
- 每个组件在 `pixel.css` 里的具体选择器，以及补哪些标记。
- 第 6 节里每一处写死的颜色归哪一类。
- `theme.ts` 里 `generated:themePresets` 那段在本仓库找不到生成脚本，先手动改标记之间的内容；
  如果后端仓库有生成脚本，改成用脚本生成。
