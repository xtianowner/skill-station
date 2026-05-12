<!-- purpose: 首启用户引导 + 持续 banner 整体设计 -->
创建时间: 2026-05-12 15:00:00
更新时间: 2026-05-12 15:00:00

# Onboarding & banner 设计（v1）

承接 reconcile Stage 1，针对"新用户从 0 到顺利投递第一个 skill"路径上的全部卡壳点提出系统化引导方案。

## 0. 设计目标

零卡壳：默认配置 + 引导覆盖到 95% 新用户场景；高级用户可逐 step skip；所有破坏性操作前自动备份；后续启动只以被动 banner 提醒。

## 1. 卡壳点全维度盘点

| 级 | # | 场景 | 影响 |
|---|---|---|---|
| **P0** | 1 | Vault 不存在（默认 `~/skills-vault/` 没建） | 起步即报错 |
| **P0** | 2 | 零客户端 → 失去投递意义 | 不解释，UI 空白 |
| **P0** | 3 | 多机/多端 skill 冲突，权威副本不明 | Stage 1 只 banner 数字，无决议 |
| **P1** | 4 | `~/.claude/skills` 是 symlink，真实落点在 dotfiles repo | 投递实际写到 dotfiles，用户不知情 |
| **P1** | 5 | Vault 没 `git init`（想跨机同步但不知道） | 静默单机 |
| **P1** | 6 | 客户端 binary 装了但 config 目录没生成（首次用户） | 探测 "已装但目录无"，UI 不说怎么办 |
| **P1** | 7 | Instance lock 残留（backend 异常退出） | 第二次启动失败 |
| **P1** | 8 | 新建 `~/.claude/skills/<X>/` 后 Claude Code 当前 session 不识别 | 投递成功但用户以为没生效 |
| **P1** | 9 | OneDrive 双写（Windows） | 客户端目录被云双写 |
| **P2** | 10 | Vault 路径自定义（iCloud / Dropbox / NAS） | 当前需手改 config.json |
| **P2** | 11 | community/ submodule 未拉（`git clone` 漏 `--recurse-submodules`） | 列表缺 community |
| **P2** | 12 | Disable 是否会删 client 文件 | 用户没安全感 |
| **P2** | 13 | own/ 改了之后要 resync — 概念新 | 投递不同步 |
| **P2** | 14 | OpenCode 与 Claude Code 共用 `~/.claude/skills/` | 联动效应不直观 |
| **P3** | — | i18n / dark mode / frontmatter 编辑等 | 已用 banner / 详情页覆盖 |

## 2. 双层结构

- **层一：首启 Wizard（5-step modal，阻塞主界面）** — 仅在 `~/.skill-station/config.json.onboarding_completed != true` 时触发。
- **层二：常驻 Banner 扩容** — 每次启动 preflight 探测，按需出 banner（layer-1 跳过的 step 由 banner 持续提醒）。

## 3. Wizard 设计

### 3.1 触发与跳过策略（已定）

- 触发：onboarding_completed 字段为 false 或不存在。
- **不允许 Skip All**：拒绝单一逃逸入口（避免一键跳过后用户彻底迷路）。
- **每 step 可 Skip**：Skip 后 step 标记进 `onboarding_skipped_steps`，启动 banner 持续提醒该 step 对应卡壳点。
- Step 完成不可回退（避免决策抖动）；但每个 step 决议前可 Cancel 回上一步。

### 3.2 Step 内容

#### Step 0 · Welcome
- 简介 skill-station 作用 + 接下来 5 步要做什么
- 行动：`[Start →]`

#### Step 1 · Vault [覆盖 P0 #1, P1 #5, P2 #10]
- 探测默认 `~/skills-vault/`：
  - 不存在 → `[Create at default]` / `[Change Path]`（folder picker / 路径输入）
  - 存在但非 git repo → `[git init (跨机同步推荐)]` / `[单机使用，不 init]`
  - 存在且 git repo → 自动识别 ✓
- 高级：自定义路径输入框 + 路径合法性校验（不能在客户端目录内、不能在系统目录）
- 行动：`[Next]` / `[Skip → 用默认路径 + 自动建 + git init]`

#### Step 2 · Clients [覆盖 P0 #2, P1 #4, #6]
- 显示探测结果表：
  - 每行：客户端名 / 安装状态 / binary 路径 / skill 目录 + 真实落点（symlink 警告）/ 已有 skill 数量
  - 缺 skill 目录的客户端：提示"请先用一次该客户端让其创建目录，或在 settings 手动指定"
- 0 客户端时：显示安装文档链接 + 提示"可先管理 vault，装了客户端再投递"
- 行动：`[Next]`（探测信息仅展示，不需要决策）

#### Step 3 · Reconcile Scan [覆盖 P0 #3 — 只读分析]
- 调用 `GET /api/reconcile/scan`，按 case 分组：
  - 🟦 X 个 client 独有未纳管（case 2）→ `[Import All]` `[Pick]` `[Skip]`
  - 🟦 X 个 vault 有源未投递（case 3）→ `[Adopt All]` `[Pick]` `[Skip]`
  - 🟧 X 个跨端冲突（case 4）→ `[Resolve →]` `[Postpone]`
  - 🟧 X 个孤儿 manifest（case 9）→ `[Clean]` `[Skip]`
- **Phase A 阶段**：仅展示，按钮显示 "Stage B 实装"，用户可 Skip 进入 Step 5；Skip 状态进 banner。
- **Phase B 阶段**：按钮真正触发 Stage 2 mutation API。

#### Step 4 · Conflict Resolution [仅 Step 3 有冲突时显示，Phase B 实装]
- 每个冲突 skill 单独一屏：
  - 头部：skill 名 + 来源 / 各端 hash + size 摘要
  - **diff UI（行级 / frontmatter / body）** 来自 Stage 3 `SkillDiff` 组件（提前到本 phase）
  - 三选项（已定）：
    - `Keep Vault`（覆盖 client）
    - `Keep Client`（import 到 vault，再投回所有 declared client）
    - `Backup + Manual Merge`（备份双方到 `<vault>/ARCHIVED/<ts>-onboarding/`，提供临时打开路径，用户外部 IDE merge 后回到 wizard 点 `Re-scan`）
- 全决定后 → preview 动作清单 → `[Apply]`
- **所有破坏前自动备份到 `<vault>/ARCHIVED/<ts>-onboarding/`**

#### Step 5 · Done [覆盖 P1 #8, P2 #12, #13, #14]
- 最终 manifest 状态摘要 + 跳过项的提醒
- 操作小贴士卡片：
  - "新建 client 目录后需重启对应 client session 才能识别"
  - "OpenCode 自动复用 Claude Code 目录"
  - "Disable 不删 client 文件（只撤投递）"
  - "改了 own/<name>/ 后点 Resync"
- 行动：`[Open Dashboard]` → 写 onboarding_completed=true

### 3.3 关键决策落点

| 决策 | 选定 |
|---|---|
| Skip 策略 | 仅单 step skip，不允许 Skip All |
| 冲突合并选项 | 三选项 + diff UI + 备份后手动合并 |
| Phase 顺序 | A 先发，B/C 后续 |

## 4. 常驻 Banner 扩容

启动时 `GET /api/health/preflight` 探测，按需出 banner。每类可 dismiss（dismiss 状态进 config.json，24h 后重新提示）。

| Banner | 触发条件 | 行动 |
|---|---|---|
| `vault-missing` | vault_path 不存在或非目录 | `[去设置 Vault]` |
| `lock-stale` | `~/.skill-station/instance.lock` 存在但 pid 不在 | `[清理 lock]` |
| `new-client` | 检测到新装客户端（vs 上次启动） | `[查看]` |
| `manifest-drift` | reconcile case 7/8/9 非 0 | `[去 /reconcile]` |
| `conflict-pending` | reconcile case 4 非 0 | `[去 /reconcile]` |
| `reconcile-stable` | 全 case 6（已有，Stage 1） | 无操作 |

## 5. 后端 API 新增

```
GET    /api/onboarding/status         → {onboarding_completed, completed_at, skipped_steps[]}
POST   /api/onboarding/complete       body={skipped_steps[]}
POST   /api/onboarding/reset          → 调试用，清空 onboarding_completed

POST   /api/vault/init                body={path?, git_init?}
                                      → {created, git_initialized, manifest_path}

GET    /api/health/preflight          → {
                                          port_ok,
                                          lock_stale: {present, pid_alive},
                                          vault: {path, exists, is_git_repo},
                                          client_count: int,
                                          new_clients_since_last: [...]
                                        }

POST   /api/reconcile/adopt           ⤳ Stage 2 实装
POST   /api/reconcile/import          ⤳ Stage 2 实装
POST   /api/reconcile/resolve         body={name, choice: keep_vault|keep_client|backup_merge}
                                      → {backup_path, applied: []}
```

## 6. 数据模型扩展

### 6.1 `~/.skill-station/config.json` schema

```json
{
  "vault_path": "~/skills-vault",
  "onboarding": {
    "completed": false,
    "completed_at": null,
    "skipped_steps": [],
    "last_client_signature": null
  },
  "preflight_dismissed": {
    "lock_stale": "2026-05-12T15:00:00+08:00",
    "vault_missing": null,
    "manifest_drift": null
  }
}
```

- `last_client_signature`：上次 detect 到的客户端集合的 sorted JSON hash，用于"new-client"判定。
- `preflight_dismissed.<key>` 是 ISO8601 时间戳；24h 后失效重新提示。

### 6.2 onboarding_completed 重置

- Settings 页面加 `[重新引导]` 按钮 → POST `/api/onboarding/reset` → reload。

## 7. 实施分阶段

### Phase A — Wizard 骨架 + 只读引导 [本期，4-6h]

**目标**：交付不含 mutation 的 wizard，覆盖 P0 #1, #2 / P1 #4, #5, #6 / 部分 P2 #10, #12, #13, #14。

**涉及文件**：
- 新建 `backend/skill_station/onboarding.py` — config schema + 状态读写
- 修改 `backend/skill_station/config.py` — 兼容旧 schema 升级
- 修改 `backend/skill_station/api.py` — 新增 `/api/onboarding/*` + `/api/vault/init` + `/api/health/preflight`
- 新建 `frontend/src/components/onboarding/wizard.tsx` — 容器 + 状态机
- 新建 `frontend/src/components/onboarding/{step-welcome,step-vault,step-clients,step-scan,step-done}.tsx`
- 修改 `frontend/src/app/page.tsx` / `layout.tsx` — 启动时 fetch onboarding status，未完成则挂 wizard
- 修改 `frontend/src/lib/api.ts` — 新增 onboarding/vault/health fetcher 类型
- 修改 `frontend/src/messages/{zh,en,types}.ts` — onboarding namespace

**不可逆操作**：仅一次 `POST /api/vault/init`（mkdir + git init + 写空 enabled.json）；非破坏（如果 vault 已存在跳过 mkdir）。

### Phase B — Conflict Resolution + Stage 2 mutation [6-8h]

**依赖**：Phase A 完成。

**目标**：Step 3/4 真正决议，覆盖 P0 #3。

**涉及文件**：
- 修改 `backend/skill_station/ops.py` — `adopt_skill / import_skill / resolve_conflict`
- 修改 `backend/skill_station/manifest.py` — 加 `origin` 字段（`user_enable | adopted | imported`）
- 修改 `backend/skill_station/api.py` — 新增 `/api/reconcile/{adopt,import,resolve}`
- 新建 `frontend/src/components/skill-diff.tsx` — frontmatter + body 行级 diff
- 修改 `frontend/src/components/onboarding/{step-scan,step-conflict}.tsx`
- 新建 `frontend/src/app/reconcile/page.tsx` — 独立 reconcile 工作台（wizard 外的入口）

### Phase C — Banner 扩容 [2-3h]

**依赖**：Phase A 完成。

**目标**：5 类常驻 banner + dismiss 状态管理。

**涉及文件**：
- 修改 `backend/skill_station/api.py` — `/api/health/preflight` 完善（如 Phase A 未完整实现）
- 修改 `frontend/src/components/reconcile-banner.tsx` → 升级为 `<BannerStack>`
- 新建 `frontend/src/components/banners/{vault-missing,lock-stale,new-client,manifest-drift,conflict-pending}.tsx`
- 修改 `frontend/src/messages/{zh,en,types}.ts`

## 8. 验收与边界

- **所有破坏性 mutation 前必须备份**：`<vault>/ARCHIVED/<ts>-onboarding/`（与 reconcile design §4 一致）。
- **wizard 不阻塞只读操作**：用户即使在 wizard 中也可 `GET /api/skills` 等；阻塞仅在主界面 modal 层。
- **frontend hot reload 不重启 wizard**：localStorage 缓存 wizard 当前 step + 决议草稿，刷新继续。
- **跨平台**：Vault 路径校验需识别 Windows 反斜杠 / OneDrive 段（沿 architecture v0.2 §6.5）。
- **i18n 覆盖**：所有 wizard 文案进 zh.ts / en.ts，技术术语保持 skills / SKILL.md / manifest 原文。

## 9. Open Questions（不阻塞 Phase A 但实施时验证）

- "新装客户端"判定：是基于 binary 出现还是 config 目录出现？前者更敏感但 false positive 多。
- Step 3 中"Pick"模式 UX：列表内联展开还是单独子模态？影响 reuse Phase B 的 reconcile 工作台组件。
- onboarding_completed 是 per-vault 还是 per-machine？跨 vault 切换是否重走？Phase A 默认 per-machine，B 可加 per-vault 标记。

## 10. 关键引用

- `docs/plan/0512-1300-architecture-v0.2.md` §5.1 — 上层 onboarding 草案
- `docs/plan/0512-1430-reconcile-design.md` — 12 case 分类 + Stage 拆分
- `backend/skill_station/reconcile.py` — Stage 1 已交付的 scan/classify 实现
- `frontend/src/components/reconcile-banner.tsx` — 已有 banner，Phase C 升级为 stack
