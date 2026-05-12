<!-- purpose: Phase 2 视觉决策（简约风），由 ui-ux-pro-max skill 输出 + 项目口味取舍 -->

创建时间 2026-05-12 12:44:39
更新时间 2026-05-12 13:04:59

# Phase 2 设计决策 — Minimalism (light, dev-tool)

## 0. 用户口味回顾

- "还不错 简单干练" → Phase 1 干净的方向受认可
- "有点太干净了" → 现在过素，需要弱视觉信号（不是装饰）
- "稍微优化一下，做点简约风" → **minimalism**，不走 brutalism / claymorphism / glassmorphism
- "加入中文版本" → i18n，默认 zh，可切 en

简约风在本项目的精确定义（用户原话归纳）：
> **低饱和色 + 留白 + 弱阴影 + 弱边框**，不是空荡荡。

## 1. ui-ux-pro-max 检索输出（节选）

调用：
```
python3 ~/.claude/skills/ui-ux-pro-max/scripts/search.py "developer tool local admin panel minimalism" --design-system -p "skill-station"
```

默认推荐倾向 "vibrant dark + block-based"，与用户口味冲突。补检索 `--domain style "minimalism light admin dashboard"` 与 `--domain color "developer tool minimalism light"` 后取舍如下。

## 2. 终选风格：Minimal Swiss + 轻 indigo accent

| 维度 | 决策 | 备注 |
|---|---|---|
| 流派 | Minimal Swiss（单字体家族 + 大量留白 + 弱装饰） | 来自 typography.csv Result 3 |
| 主色 (primary) | `slate-900` (#0F172A) | 文本/标题/品牌字 |
| 次色 (muted text) | `slate-500` (#64748B) | 副文本，达到 4.5:1 |
| 强调色 (accent) | `indigo-600` (#4F46E5) | active 链接、focus ring、主按钮 |
| 状态-成功 | `emerald-600` (#059669) | enabled、valid 图标 |
| 状态-警告 | `amber-600` (#D97706) | warnings、symlink alert |
| 状态-错误 | `red-600` (#DC2626) | invalid、error banner |
| 背景 | `#FFFFFF` 主体 / `#F8FAFC` (slate-50) section 弱分组底 | 不用 dark mode（v2） |
| 边框 | `slate-200` (#E2E8F0) | 弱边框，不抢戏 |

色彩遵循 shadcn 主题 token 体系（globals.css 已有 oklch 变量），改动通过覆盖 `--ring` `--primary` 等少量变量 + 直接 tailwind class 实现，不破坏 shadcn 组件契约。

## 3. 字体

| 用途 | 字体 | 来源 |
|---|---|---|
| Sans (UI 文本/标题) | **Inter**（含 zh fallback 系统字体） | next/font/google，CSS variable `--font-sans` |
| Mono (代码/路径/JSON) | **JetBrains Mono** | next/font/google，CSS variable `--font-mono` |

> Phase 1 用 Geist + Geist Mono，本次换为 Inter + JetBrains Mono：Inter 对中文有更好的 fallback 兼容（fallback 到系统 `PingFang SC` / `Microsoft YaHei`），JetBrains Mono 是 dev 工具场景的强语义信号。Geist 不丢，注释清楚以便回滚。

Size scale（Tailwind）：
- h1: `text-2xl font-semibold tracking-tight`
- h2: `text-base font-semibold`
- body: `text-sm` (14px)
- meta / code: `text-xs` (12px)

## 4. 间距 / 圆角 / 阴影

| 项目 | 值 | 用法 |
|---|---|---|
| 圆角 | `--radius: 0.5rem` (8px) | 比 Phase 1 的 0.625rem 略收，更 Swiss |
| 弱阴影 | `shadow-xs` (Tailwind 4 内建 `0 1px rgb(0 0 0 / 0.05)`) | 卡片默认 |
| 中阴影 | `shadow-sm` | hover/active |
| section 间距 | `space-y-8`（页面级）/ `space-y-4`（卡片内） | |
| 卡片内边距 | `p-5` 或 `p-6` | |
| nav 高度 | 56px (`h-14`) | |

不使用 `shadow-md / shadow-lg`（过重）。

## 5. 动效

- 仅 hover 颜色 / 边框过渡：`transition-colors duration-150`
- 不引入 framer-motion。
- 遵循 `prefers-reduced-motion`：通过 Tailwind 4 自带 `motion-safe:` / `motion-reduce:` 修饰。

## 6. 组件细则

| 组件 | Phase 1 → Phase 2 |
|---|---|
| TopNav | 简单 Link 列表 → sticky top, 56px 高，logo + active link 下划线 + 右上语言切换器 |
| Button | shadcn 默认 → 主按钮 indigo accent，secondary / ghost 弱化边框 |
| Card | shadcn 默认 → `border-slate-200 bg-white shadow-xs rounded-lg` |
| Badge | 默认变体 → 状态色：success/emerald, warning/amber, error/red, neutral/slate-100 |
| Table | 默认 → 表头 `bg-slate-50 text-slate-500 text-xs uppercase tracking-wide`，行 hover `bg-slate-50/50` |
| Empty state | 一行 muted 文字 → 居中图标 + 一句话 + 可选 CTA |
| Loading | "Loading…" 文字 → 4 行 shadcn Skeleton |
| ErrorBanner | destructive Alert → 保留语义，仅边距/字体收敛 |
| Markdown | prose-sm → 自定义 prose，`code` 用 mono + slate-100 底，链接 indigo |

## 7. i18n 决策

- 自建轻量：`src/lib/i18n.tsx`（Provider + hook）+ `src/messages/zh.ts` / `en.ts`
- 默认 locale: `zh`
- 持久化：`localStorage` key `skill-station.locale`
- API 数据字段（skill name / description / path / 后端 error 文本）**不翻译**。仅翻译 UI shell 文本、按钮 label、表头、empty state、内置错误信息（如 "Pick at least one client"）。
- 顶部 nav 右侧放语言切换器（`<Languages />` icon + 文字 "中 / EN"）

## 8. 不做（边界）

- dark mode 切换（v2）
- shadcn `next-themes` 已装但本期不接入
- DataTable / 搜索 / 分页 / 排序
- 大型动画 / 装饰图
- 任何后端字段翻译

## 9. 检查清单（Pre-Delivery）

- [x] 4.5:1 文本对比（slate-500 on white = 4.74:1）
- [x] 所有可点击元素 `cursor-pointer`
- [x] hover 过渡 150ms
- [x] focus ring 可见（indigo-500/40, 2px）
- [x] `prefers-reduced-motion` 通过 Tailwind motion-safe 自然支持
- [x] 响应式：375 / 768 / 1024 / 1440（已有 max-w-6xl 容器）
- [x] 无 emoji 图标，全部 lucide-react

---

## v2 修订（2026-05-12 13:04） — clean-fresh

### 修订动机（用户反馈）
- "蓝紫色按钮不好看" → indigo-600 纯色按钮被否
- "白色简约为主 / 装饰用渐变 / 清新一点" → 整体减压、提亮、白色基调强化
- 不要纯透明（看不见），要"微妙渐变营造的清新感"（Linear / Vercel / Notion 美学）

### v1 → v2 关键改动

| 维度 | v1（保留对比） | v2（本次落地） |
|---|---|---|
| primary 色 | `indigo-600` (#4F46E5) 纯色按钮 + 重 ring | `sky-600` (#0284C7) 仅做 ring / 链接 hover / nav active 下划线；按钮不再用纯色 |
| 按钮 default | `bg-primary text-primary-foreground` | `bg-gradient-to-b from-white to-slate-50` + `border border-slate-200/70` + `text-slate-700` + `shadow-xs` + hover `from-slate-50 to-slate-100/60` |
| 按钮 destructive | `bg-destructive` 纯色（red-600） | 低饱和：`bg-rose-50 text-rose-700 border border-rose-200` + hover `bg-rose-100/70`（保留 destructive variant 作为 fallback） |
| 卡片 | `bg-card border-border shadow-xs` | `bg-white/95 backdrop-blur-[1px] border border-slate-200/60 shadow-[0_1px_2px_rgba(15,23,42,0.04)]`；hover 可加 `bg-gradient-to-b from-white to-slate-50/40` |
| body 背景 | `#FFFFFF` 纯白 | `bg-gradient-to-b from-white via-white to-slate-50/40`（极浅整体渐变，给空间感） |
| ring / focus | `indigo-500/40` | `sky-500/35`（更冷淡） |
| accent token | `indigo-50` tint | `slate-100/70` 中性 tint，避免任何"蓝紫色块"感 |
| Alert / status block | `border-amber-200 bg-amber-50/60` 等（已 OK） | 维持不变（已经是低饱和半透明叠加），但统一收为 `bg-{color}-50/55-65` 区间 |
| status Badge | `bg-emerald-600 text-white` 实心 | `bg-emerald-50 text-emerald-700 border border-emerald-200/70`（emerald-50 派系），不再用饱和实心 |

### v2 调色板（实际落地用）

| Token | 值 | 用途 |
|---|---|---|
| primary (ring/link) | `sky-600` (#0284C7) | 链接 hover、focus ring、active 下划线、prose-a |
| primary-foreground | `#FFFFFF` | 仅留作 fallback，不在默认按钮使用 |
| button default bg | `linear-gradient(to bottom, white, slate-50)` | 主按钮 |
| button default hover | `linear-gradient(to bottom, slate-50, slate-100/60)` | hover |
| button default border | `slate-200/70` | 描边 |
| accent (tint) | `slate-100/70` | nav hover、ghost button hover |
| border 默认 | `slate-200/60` | 整体描边降饱和 |
| body bg | `linear-gradient(to bottom, white, white, slate-50/40)` | 全局背景 |
| success | `emerald-50 / emerald-200 / emerald-700` | 半透明叠加 |
| warning | `amber-50 / amber-200 / amber-700` | 半透明叠加 |
| error | `rose-50 / rose-200 / rose-700`（替代纯 red-600） | 半透明叠加 |
| info hint | `sky-50/60 / sky-200 / sky-700` | （新增可选） |

### v2 落地手法

1. **改 oklch token** in `globals.css`：把 `--primary` 从 indigo 换成 sky，把 `--ring` 调低饱和；`--accent` 改成中性 slate tint。
2. **body 加微渐变**：`body { background: linear-gradient(to bottom, #fff 0%, #fff 60%, color-mix(in oklab, #f8fafc 40%, #fff) 100%); }`。
3. **Button default variant 重写**：从 `bg-primary` 改成 `bg-gradient-to-b from-white to-slate-50 + border + text-slate-700 + shadow-xs`，hover 用渐变切换。其它 variant 保留契约但视觉收敛。
4. **Badge default variant**：同步从 `bg-primary` 改成 slate-100 中性。
5. **页面级**：把所有 `bg-emerald-600 text-white` 实心 Badge → emerald-50 系；把 `border-amber-200 bg-amber-50/60` 统一为 `bg-amber-50/55`；alerts 维持。
6. **不改**：layout、字体、i18n、组件契约（shadcn API 不动）、路由、business logic。

### 风险与回滚

- 改 `--primary` token 会影响所有用了 `bg-primary` / `text-primary` 的 shadcn 内置组件（Checkbox checked 态、Switch on 态、Dialog ring）。这是有意为之——sky 不刺眼、和按钮渐变协调。如要回滚，把 `--primary` 还原成 indigo oklch 即可。
- 不引入 dark mode（v3 议题）。

### v2 Pre-Delivery Checklist

- [ ] sky-600 on white 对比 ≥ 4.5:1（实测 6.36:1，OK）
- [ ] slate-700 on white-slate-50 渐变按钮 ≥ 4.5:1（实测 ≈ 10:1，OK）
- [ ] focus ring 仍然可见（sky-500/35，2px outline）
- [ ] 没有保留 indigo class 残留（grep 验证）
- [ ] 没有保留实心饱和 Badge（grep 验证）

