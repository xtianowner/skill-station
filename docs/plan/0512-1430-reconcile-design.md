<!-- purpose: 启动状态收敛（reconcile）功能设计，承接 v0.2 plan §5.1 -->
创建时间: 2026-05-12 14:30:00
更新时间: 2026-05-12 14:30:00

# reconcile 设计（v1）

承接 v0.2 plan §5.1。在用户 14:00 提议「每次启动自动同步 + 首启引导冲突解决」后，经 Plan agent 架构 review，确认方向但降级冒进点。

## 1. 设计原则

| 原则 | 含义 |
|---|---|
| **启动只 detect 不 mutate** | 启动流程零写客户端目录、零写 manifest。所有 mutation 走用户主动点按钮。 |
| **manifest 是用户意图 SSOT** | 加 `origin` 字段（`user_enable` / `adopted` / `imported`）保持可追溯。 |
| **不可逆操作单独 flow** | "清理客户端冗余副本"挪到 v2 之后，v1 不做。 |
| **首启引导砍到 4 个核心问题以内** | 决议留到 reconcile 工作台，避免 modal 疲劳。 |

## 2. 12 case 分类表

记号：V=vault 有源；C=客户端目录有实例；M=manifest 有条目。"同源"=`hash_dir` 一致。

| # | V | C | M | 状态 | 启动行为 | UI 展示 |
|---|---|---|---|---|---|---|
| 1 | × | × | × | 无 | no-op | - |
| 2 | × | √ | × | 客户端独有 | detect | banner "X 个未纳管，import" |
| 3 | √ | √ | × | 同源未登记 | detect | banner "X 个就位未纳管，adopt" |
| 4 | √ | √ | × | 异源冲突 | detect | reconcile 工作台冲突区 |
| 5 | √ | × | √ | 待重投递（跨机首启） | detect | banner "X 个待投递" |
| 6 | √ | √ | √ | 同源稳态 | 静默更新 last_delivery.ts | - |
| 7 | √ | √ | √ 异源 | drift（用户手改） | 警告 | 详情页 "vault 覆盖" / "拉回 vault" |
| 8 | × | √ | √ | 僵尸 manifest | 警告 | reconcile 工作台 |
| 9 | × | × | √ | 孤儿 manifest | 警告 | banner "X 个 manifest 无源" |
| 10 | √ | √ | √ 路径漂移 | 自动修元数据 | - |
| 11 | √ | √ 非声明 client | √ | 意外投递 | 提示 | 详情页 |
| 12 | √ 双源同名 | √ | √ | 双源歧义 | 警告 | 详情页 |

**启动流程只允许 case 1/6/10 三种 silent action**，其余进 banner 或工作台。

## 3. manifest schema 扩展

在每个 `skills.<name>` 下加：

```json
{
  "origin": "user_enable | adopted | imported",
  "origin_ts": "ISO8601",
  ...其他现有字段
}
```

- `user_enable`：用户 CLI 或 UI 主动 enable
- `adopted`：reconcile 工作台 adopt（vault+client 同源 → 纳管）
- `imported`：reconcile 工作台 import（client → vault own，再 enable）

## 4. 首启引导（v2 实现，本文件留设计）

只问 4 个问题：
1. **vault 路径**（默认 `~/skills-vault/`，picker）
2. **import 同源 skill**：扫描结果列表，默认"逐个挑"
3. **冲突决议**：默认"全跳过"进工作台
4. **启动 banner 开关**：默认 on

一路 Next 后：vault 和客户端目录都未被动 → 降低尝试门槛。

## 5. 分阶段实施

### Stage 1 — 只读 scan + 首页 banner（**本次实施**）

**目标**：启动时扫描，结构化分类，banner 展示。不动文件不动 manifest。

**涉及文件**：
- 新建 `backend/skill_station/reconcile.py` — scan + classify 逻辑
- 修改 `backend/skill_station/api.py` — `GET /api/reconcile/scan`
- 新建 `frontend/src/components/reconcile-banner.tsx`
- 修改 `frontend/src/app/page.tsx` — 顶部挂载 banner
- 修改 `frontend/src/lib/api.ts` — TS 类型 + fetcher
- 修改 `frontend/src/messages/{zh,en,types}.ts` — banner 文案

**工作量**：3-5 小时；**不可逆操作 0**。

### Stage 2 — 主动 adopt / import（用户点按钮才写 manifest）

- manifest schema 加 `origin` 字段
- `ops.py` 加 `adopt_skill()` + `import_skill()`
- `api.py` 加 `POST /api/reconcile/adopt` + `/import`
- 新建 `/reconcile` 工作台页面

**工作量**：6-8 小时；不可逆操作低（只写 vault）。

### Stage 3 — 冲突合并 + drift

- `SkillDiff` 组件（文件级 + frontmatter/body 行级 diff）
- `ops.py` 加 `reverse_import_skill()`
- case 7 drift / case 10 路径漂移自动修

**工作量**：10-14 小时；不可逆操作中。

### 不在任何 stage：清理客户端冗余副本

挪到 v2 之后。

## 6. Verdict

Plan agent 给的是 **APPROVE-WITH-REVISIONS**（见 14:00 调度日志）。修订全部采纳。

## 7. 关键文件引用

- `backend/skill_station/deliver/base.py:24-39` — `hash_dir` 现成，Stage 1 直接复用
- `backend/skill_station/manifest.py:11-17` — `empty_manifest`，Stage 2 加 `origin`
- `backend/skill_station/scanner.py:80-95` — `scan_dir`，reconcile 直接复用扫客户端
- `backend/skill_station/detect.py:21-41` — `detect_all` 提供每个 client 的 `skill_dirs_canonical`
- `00TEM/NowTodo/todo.md:14-19` — v2 reconcile 4 步草案（与本设计 Stage 1 对标）
- `docs/plan/0512-1300-architecture-v0.2.md` §5.1 — 上层 plan
