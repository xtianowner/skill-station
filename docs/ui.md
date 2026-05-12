<!-- purpose: frontend Phase 1 实现说明 + Phase 2 美化待办点 -->

创建时间 2026-05-12 12:09:58
更新时间 2026-05-12 13:27:53

# UI — Phase 1 & Phase 2

> Status: **Phase 1 闭环 + Phase 2（视觉打磨 + i18n）已完成**。
> Phase 2 决策依据见 `docs/design-decisions/0512-minimalism.md`（由 `ui-ux-pro-max` skill 输出 + 项目口味取舍）。

## 技术栈

| 层 | 选择 | 备注 |
|---|---|---|
| 框架 | Next.js 15 (App Router) | 实测 15.5.18，client components 为主 |
| 语言 | TypeScript | 严格模式，`tsc --noEmit` 通过 |
| 样式 | Tailwind 4 (`@tailwindcss/postcss`) | 不调主题 token |
| 组件库 | shadcn/ui (Radix 预设, new-york style) | 已加入：Button / Card / Switch / Dialog / Table / Alert / Badge / Tabs / Checkbox / Sonner toast |
| 图标 | lucide-react | 默认尺寸 |
| Markdown | react-markdown | 渲染 SKILL.md body |
| 包管理 | npm | 不使用 pnpm/yarn |

后端 base URL：`process.env.NEXT_PUBLIC_API_BASE`，默认 `http://127.0.0.1:7321`，在 `.env.local` 中占位。

## 目录结构

```
frontend/
├── .env.local                              # NEXT_PUBLIC_API_BASE 占位
├── components.json                         # shadcn 配置
├── package.json
├── src/
│   ├── app/
│   │   ├── globals.css                     # shadcn neutral 主题 token
│   │   ├── layout.tsx                      # 全局 TopNav + Toaster
│   │   ├── page.tsx                        # / — skills 列表
│   │   ├── skill/[name]/page.tsx           # /skill/[name] — 详情 + enable/disable/resync
│   │   ├── clients/page.tsx                # /clients
│   │   ├── manifest/page.tsx               # /manifest — JSON pretty print
│   │   └── settings/page.tsx               # /settings — read-only
│   ├── components/
│   │   ├── top-nav.tsx                     # 顶部 nav（Phase 1 最简）
│   │   ├── error-banner.tsx
│   │   └── ui/                             # shadcn 标准组件
│   └── lib/
│       ├── api.ts                          # 后端 API 客户端（async wrapper）
│       └── utils.ts                        # cn() helper
```

## 组件分层（为 Phase 2 美化预留结构）

- **业务逻辑层**：`src/lib/api.ts` 只做 HTTP 调用 + 类型。无视觉代码。
- **页面层**（`src/app/**/page.tsx`）：负责数据获取 / 状态管理 / 行为。
  视觉部分大多拆成同文件内 sub-component（`SkillRow`、`SkillSection`、
  `ValidationBlock`、`FrontmatterTable`、`DeliveryTable`、`SymlinkAlerts`、
  `ClientCard`）。Phase 2 可整体提取为 `src/components/<feature>/` 而不动业务逻辑。
- **UI 原语**（`src/components/ui/*`）：shadcn 生成的标准组件，目前未自定义。
- 顶部导航 `<TopNav>` 独立成文件，便于 Phase 2 加 active 高亮 / 面包屑等。

## API 端点对应（已联调结构，无 mock）

| 页面 | 调用 |
|---|---|
| `/` | `GET /api/runtime`, `GET /api/skills`, `POST /api/skills/{name}/disable`（行 toggle off） |
| `/skill/[name]` | `GET /api/skills/{name}`, `GET /api/clients`, `POST .../enable`, `POST .../disable`, `POST .../resync` |
| `/clients` | `GET /api/clients` |
| `/manifest` | `GET /api/manifest` |
| `/settings` | `GET /api/runtime` |

冲突处理：`enable` / `resync` 若返回 `conflicts: [...]`，弹出 Dialog 显示冲突项；
按钮：**Backup & Overwrite** / **Skip** / **Cancel** 分别再次调 API 带
`conflict_resolution`。

Symlink 提示：`/clients` 在 `skill_dirs[i] != skill_dirs_canonical[i]` 时显示
`<Alert>` "Top-level symlink detected"，明确给出真实落点路径。

## 验证

```bash
cd <project-root>/frontend
npm install   # 已完成
npm run dev   # 默认 :3000；本次以 :3142 验证过
```

冒烟结果（2026-05-12 12:08）：
- `npx tsc --noEmit` 无输出（通过）
- dev server `Ready in 2.7s`
- `GET / | /clients | /manifest | /settings | /skill/foo` 全部 200
- 后端未启动时，UI 结构可正常渲染，数据加载会显示 inline error。

## Phase 2 实施记录（已完成）

设计决策：`docs/design-decisions/0512-minimalism.md`（Minimal Swiss + 轻 indigo accent）。

### 已做
- 全局：色板 → 浅色 slate + indigo accent；字体 → Inter + JetBrains Mono；圆角 → 8px；阴影 → `shadow-xs`。
- 顶部 nav：sticky h-14、active link 下划线、右上 i18n 切换（中文/EN）。
- 首页：section 头改 uppercase + count；表格收进圆角 border；hover row；vault 状态用 emerald badge；
  duplicates 用 amber 提示卡片；空态用 `<EmptyState>`。
- 详情页：header 与内容用 `border-b` 分节；frontmatter / actions / delivery / SKILL.md 各成 Card；
  markdown prose 自定义（code/pre/链接）；冲突 Dialog 视觉收敛。
- /clients：grid label/value 排版；symlink 警告用 amber tone。
- /manifest：JSON 容器收进 rounded border；新增 Copy 按钮；空态用 `<EmptyState>`。
- /settings：runtime info 用 `<dl>`；新增 language 切换卡片；已知 issue 警告用 amber tone。
- i18n：自建轻量（`src/lib/i18n.tsx` + `src/messages/{zh,en,types}.ts`），localStorage 持久化，默认 zh。
- Empty state、Skeleton、共享 PageLoading 组件。

### Phase 2 v2 修订（2026-05-12 13:08，clean-fresh polish）

用户反馈 v1 indigo-600 纯色按钮"不好看 / 太冷"，澄清要"白色为主 + 微妙渐变 + 清新感"。
重新调 `ui-ux-pro-max` 后落地（详细决策见 `docs/design-decisions/0512-minimalism.md`
末尾 "v2 修订" 段）。

- **`globals.css`**：`--primary` indigo-600 → sky-600（仅用于 focus ring / 链接 / nav active 下划线）；
  `--ring` 同步软化（sky-500/35）；`--accent` 改成中性 slate-100（去 blue cast）；
  `body` 加极浅整页渐变 `white → white → slate-50/40 fixed`（几乎察觉不到，提供空间感）。
- **`button.tsx`**：default variant 从 `bg-primary` 改成 `bg-gradient-to-b from-white to-slate-50 + border-slate-200/70 + text-slate-700 + shadow-xs`，hover 渐变切到 `from-slate-50 to-slate-100/60`；destructive 从 red-600 实心 → rose-50 软色（border + text-rose-700）；link variant 显式 sky-700。
- **`badge.tsx`**：default 从 `bg-primary` 改成 `bg-slate-100/80 + text-slate-700 + border-slate-200/60`；destructive → rose-50 软色；link → sky-700。
- **`card.tsx`**：背景 `bg-card` → `bg-gradient-to-b from-white to-slate-50/30`；border `border` → `border-slate-200/60`；阴影 `shadow-sm` → `0 1px 2px rgba(15,23,42,0.04)`。
- **`skill/[name]/page.tsx`**：enabled Badge 从 `bg-emerald-600 text-white` 实心 → `bg-emerald-50 text-emerald-700 border-emerald-200/70`。
- 其它实心 emerald/amber/rose-600 块经 grep 验证已无残留；indigo class 已无残留（仅历史注释保留）。

### Phase 2 补丁（2026-05-12 12:58，沿用 Minimalism 决策）

- **关闭 Next.js dev indicator**：`next.config.ts` 加 `devIndicators: false`。
  原因：Next 15 默认在 dev mode 左下角渲染开发工具角标，未本地化、对本项目无用；
  生产构建本就不渲染，此项只影响 dev 体验。
- **响应式断点策略**：沿用 Tailwind 默认 `sm` (640px)。重点是"窄屏不崩"，不做手机专属布局。
  - `layout.tsx` main padding `px-4 py-6 sm:px-6 sm:py-8`，加 `min-w-0` 防溢出。
  - `top-nav.tsx`：`flex-wrap` + `order-*` 让窄屏下变两行（logo + switcher / links）；高度由 `h-14` 改 `min-h-14 py-2 sm:py-0`。
  - `/`：vault path 用 `break-all` + `inline-flex flex-wrap`；描述列 `whitespace-normal min-w-[12rem] max-w-md` 减少表格横滚概率（表格容器仍允许 `overflow-x-auto` 作为最后兜底）。
  - `/clients`：grid `grid-cols-[120px_1fr]` → `grid-cols-1 sm:grid-cols-[120px_1fr]`；窄屏 stack。
  - `/settings`：grid `grid-cols-[140px_1fr]` → `grid-cols-1 sm:grid-cols-[140px_1fr]`。
  - `/skill/[name]`：frontmatter key 列 `w-40` → `w-28 sm:w-40`；header 已用 `flex-wrap`；Dialog 已自带 `max-w-[calc(100%-2rem)] sm:max-w-lg`；冲突项 path 已 `break-all`。
  - manifest `<pre>` 已是 `overflow-auto`，原本就 OK。
- **不做**：移动端 hamburger menu、手机专属导航、framer-motion、新组件库。

### Phase 2 spacing polish（2026-05-12 13:27，本轮 final）

用户反馈："部分字体和边框距离过近，比如 skill 名称 'ai-model-client' 就和左边框贴的太近"。
本轮只调 spacing utility（padding / margin / gap），不动色板 / i18n / 响应式 / 布局。

设计原则（沿 ui-ux-pro-max 清新简约风）：容器与文字至少 `px-4`、卡片 inner padding `p-5+`、
table cell `px-4 py-3`、区块 `space-y-6+`、`<pre>` 起步 `p-4`。

落地改动（10 个文件）：
- **`components/ui/table.tsx`**：根因。shadcn 默认 `TableHead h-10 px-2` / `TableCell p-2` →
  `TableHead h-11 px-4` / `TableCell px-4 py-3`。直接解决首列贴左边问题（home 表格 / frontmatter / delivery 三处同时受益）。
- **`components/ui/`** 其它原语：`button.tsx` / `card.tsx` / `badge.tsx` 无改动（v2 已经合规）。
- **`components/error-banner.tsx`** / **`empty-state.tsx`**：标题与正文 `mt-1` → `mt-2`；icon `mb-3` → `mb-4`；body 加 `leading-relaxed`。
- **`components/top-nav.tsx`**：nav 容器 `px-4 sm:px-6` → `px-5 sm:px-8`（对齐 main gutter）；
  links gap `gap-x-4 sm:gap-x-6` → `gap-x-5 sm:gap-x-7`；NavLink `px-1 py-1` → `px-2 py-1.5`
  （active 下划线 `left-0 right-0` 跟随调到 `left-2 right-2`）；LocaleSwitcher `px-2.5 py-1` → `px-3 py-1.5`。
- **`app/layout.tsx`**：main `px-4 py-6 sm:px-6 sm:py-8` → `px-5 py-7 sm:px-8 sm:py-10`。
- **`app/page.tsx`** (home)：page `space-y-8` → `space-y-10`；header `space-y-3` → `space-y-4`；
  runtime row `gap-x-4 gap-y-1.5` → `gap-x-5 gap-y-2`；section header `mb-3` → `mb-4`；
  empty `px-4 py-3` → `px-5 py-4`；duplicates `p-4` → `px-5 py-4`，标题 mb 加大，列表 `space-y-0.5` → `space-y-1`；
  `SkillRow` 去掉了 cell 上的 `py-3`（让新 default 生效），validation 文字 gap 微调。
- **`app/skill/[name]/page.tsx`**：page `space-y-6` → `space-y-8`；header `space-y-3 pb-4` → `space-y-4 pb-6`，
  badge gap `gap-1.5` → `gap-2`；actions Card `space-y-4` → `space-y-5`，
  clients checkbox list `gap-2` → `gap-2.5`，按钮排 `gap-2` → `gap-2.5`；
  ValidationBlock 内 Alert `mt-2` → `mt-3` 等；prose `[&_pre]:p-3` → `[&_pre]:p-4 leading-relaxed`，
  inline code `px-1` → `px-1.5`；conflict dialog 卡片 `p-2.5 mt-1` → `px-3.5 py-3 space-y-1.5`，
  列表间距 `space-y-2` → `space-y-3`。
- **`app/clients/page.tsx`**：page `space-y-6` → `space-y-8`；card list `space-y-4` → `space-y-5`；
  card grid `[120px_1fr] gap-x-3 gap-y-1.5` → `[130px_1fr] gap-x-5 gap-y-2.5`；
  notes 分隔 `pt-1 mt-2` → `pt-4 mt-4`；symlink Alert `mt-3` 改 `mt-4`，里面列表 `mt-2 space-y-0.5` → `mt-3 space-y-1`。
- **`app/manifest/page.tsx`**：page `space-y-6` → `space-y-8`，`<pre> p-4` → `px-5 py-4`，header buttons `gap-2` → `gap-2.5`。
- **`app/settings/page.tsx`**：page `space-y-6` → `space-y-8`；runtime dl `[140px_1fr] gap-x-3 gap-y-1.5` →
  `[150px_1fr] gap-x-5 gap-y-2.5`；LocaleRow `space-y-3` → `space-y-4`，按钮 `gap-2` → `gap-2.5`；
  known-issue Alert `space-y-1.5` → `mt-1 space-y-2`，body 加 `leading-relaxed`。

不动：色板 / 字体 / oklch token / shadcn 组件契约 / i18n / 响应式断点 / 业务逻辑。

#### 验证（2026-05-12 13:27）
- `npx tsc --noEmit`：通过（无输出）
- `npm run build`：成功（route sizes 与上次一致 ± 几百字节）
- `curl /` `/clients` `/manifest` `/settings` `/skill/ai-model-client`：全 200
- dev server 因本轮 `npm run build` 污染 `.next/` chunk layout，已重启一次（pid 69653 → 71243）。

### 未做（沿 Phase 2 边界）
- dark mode 切换（v2 候选）
- 搜索 / 过滤 / 分页 / 排序
- markdown syntax highlight、JSON tree
- 键盘快捷键（cmd+1/2/3）
- 移动端 hamburger 菜单（max-w-6xl 已自适应足够）


## 已知 limitation（Phase 1 容忍）

- 首页 toggle ON 不直接 enable，而是跳转到详情让用户选 clients
  （Phase 1 简化决策；Phase 2 可做 popover 内联选择）。
- 没有客户端鉴权 / 错误重试；网络错误一律 inline message + toast。
- 未做 next/font 之外的字体优化；未做 next/image。
- React markdown 未挂插件（无 syntax highlight / gfm）。
- 未做 e2e 测试 / Storybook。
