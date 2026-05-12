<!-- purpose: skill-station 架构 plan v0.2 (吸收 review v0.1) -->
创建时间: 2026-05-12 13:00:00
更新时间: 2026-05-12 13:00:00

# skill-station 架构 plan v0.2

> 基于 v0.1 + reviewer 修订。变更速览见 §11。
> 上游：
> - v0.1: `docs/plan/0512-1200-architecture.md`
> - review: `docs/plan/0512-1230-architecture-review.md`
> - audit: `docs/audit/0512-1130-skill-mechanism-validation.md`
> - cross-platform: `docs/research/0512-1150-cross-platform.md`

---

## 0. 项目目标

本地单机 GUI 工具：
1. 自建 skill（own/）+ 社区 skill（community/ git submodule）统一管理
2. 一键投递到多个 AI 客户端的 skill 扫描目录
3. skill 元数据浏览（SKILL.md frontmatter / 正文）
4. 启停 / 安装 / 卸载 / git 同步
5. 跨机同步靠 git，不做服务端

## 1. v1 范围

### In Scope
- skill list / detail / enable / disable / resync
- 多端投递（SymlinkBackend 主路径；CopyBackend 留代码做 Windows 兜底但 **v1 UI 不暴露切换**）
- 客户端探测（双信号：`shutil.which(cli)` + `Applications/<App>.app` / `%LOCALAPPDATA%`）
- git submodule 安装第三方 skill
- 首启状态收敛向导
- 重名检测 / frontmatter 校验
- macOS + Linux 一等公民；Windows experimental（不实测）

### Out of Scope（v2 及以后）
- skill 在 UI 内编辑
- 自动从 GitHub 拉 skill
- Claude Code plugin 体系
- 云盘 SSOT
- 多人协作 / 服务端
- 自动客户端重启

---

## 2. 数据组织（**重大改动 vs v0.1**）

### 2.1 SSOT 仓库 skills-vault

**默认路径**：`~/skills-vault/`（用户可改；环境变量 / config.json 覆盖）

```
skills-vault/                          # 独立 git repo
├── .gitignore                         # 必含: enabled/  ARCHIVED/
├── enabled.json                       # manifest（纳入 git，跨机同步状态）
├── own/                               # 自建 skill（手写，纳入 git）
│   ├── ai-model-client/SKILL.md
│   └── ui-ux-pro-max/{SKILL.md, scripts/, data/}
├── community/                         # git submodule
│   ├── anthropics-skills/
│   └── ...
├── enabled/                           # 本机产物，不入 git
│   ├── ai-model-client/               # 真目录，由 backend 按 manifest 重建
│   └── ...
└── ARCHIVED/                          # 本地备份，不入 git
    └── 0512-1300-pre-reconcile/...
```

**关键变更**：
- `enabled/` 不入 git（写进 `.gitignore`）
- 状态用 `enabled.json` manifest 纳入 git
- `ARCHIVED/` 不入 git，永远本地保留

### 2.2 enabled.json schema

```json
{
  "version": 1,
  "updated_at": "2026-05-12T13:00:00+08:00",
  "skills": {
    "ai-model-client": {
      "source": "own/ai-model-client",
      "target_clients": ["claude", "codex"],
      "backend_mode": "symlink",
      "last_delivery": {
        "claude": { "status": "ok", "ts": "2026-05-12T13:05:00+08:00", "canonical_target": "~/.claude/skills/ai-model-client" },
        "codex":  { "status": "ok", "ts": "2026-05-12T13:05:01+08:00", "canonical_target": "~/.codex/skills/ai-model-client" }
      },
      "enabled_at": "2026-05-12T12:00:00+08:00"
    }
  },
  "settings": {
    "default_backend": "symlink",
    "ide_overrides": {}
  }
}
```

### 2.3 manifest ↔ enabled/ 同步规则

- **启动时**：backend 启动 → 读 manifest → 对每个 skill，若 `enabled/<name>/` 不存在或与 source 不一致 → 重建（cp own 或 community 的内容）
- **enable 时**：写 manifest → 重建 `enabled/<name>/` → 投递
- **own/ 修改后**：`enabled/` 不自动同步；UI skill 详情页显示"own 与 enabled 已差异"提示 + 提供 `POST /api/skills/{name}/resync`
- **跨机 git pull 后**：用户在新机启动 backend → 自动按 manifest 重建 enabled/ + 投递（首次需用户确认）

### 2.4 投递目标（IDE 路径，含 platform fork）

| 客户端 | macOS / Linux | Windows | 备注 |
| --- | --- | --- | --- |
| Claude Code CLI / Desktop | `~/.claude/skills/<name>/` | `%USERPROFILE%\.claude\skills\<name>\` | Desktop 共用，OpenCode 也共用 |
| Codex CLI / Desktop | **同时**投 `~/.codex/skills/<name>/` 和 `~/.agents/skills/<name>/` | `%USERPROFILE%\.codex\...` 和 `%USERPROFILE%\.agents\...` | 兼容 CC Switch 历史 + 官方 |
| Gemini CLI | `~/.gemini/skills/<name>/` | 同 macOS pattern 在 USERPROFILE 下 | 探测后启用 |
| OpenCode | **不单独投**（fallback 读 `~/.claude/skills/`） | 同 | UI 显示"共用 Claude Code 目录" |
| Hermes | `~/.hermes/skills/<name>/` | **`%LOCALAPPDATA%\hermes\skills\<name>\`** | Windows 必须 platform fork |

**所有 target 顶层目录使用前 `Path.resolve()` 拿 canonical path**（修 P0-4）。canonical path 写入 manifest `last_delivery.<client>.canonical_target`。UI 在 settings/clients 页面显示给用户看实际落点。

---

## 3. 模块契约

### 3.1 backend (Python / FastAPI)

```
backend/skill_station/
├── config.py           # 配置：vault 路径、IDE 清单、端口策略
├── manifest.py         # enabled.json 读写 + schema 校验
├── scanner.py          # SKILL.md frontmatter 解析；name vs dirname 校验；重名检测
├── ops.py              # enable/disable/install/uninstall/resync
├── deliver/
│   ├── base.py         # DeliveryBackend ABC + precheck
│   ├── symlink.py      # SymlinkBackend
│   └── copy.py         # CopyBackend
├── detect.py           # 客户端探测：CLI binary + Application bundle 双信号
├── git_ops.py          # submodule add/update/push/pull + 失败回滚
├── reconcile.py        # 现状收敛（含 .system/ marker 跳过）
├── ide_targets.py      # IDE 路径表（platform fork）+ canonical resolve
├── runtime.py          # port-probe 选端口 + ~/.skill-station/runtime.json + instance lock
├── api.py              # FastAPI 路由
├── cli.py              # python -m skill_station <cmd>  内测用
└── main.py             # uvicorn entry
```

### 3.2 frontend (Next.js)

页面与 v0.1 一致：`/` / `/skill/[name]` / `/clients` / `/onboarding` / `/settings`。

**v1 不暴露**：backend 模式切换按钮（settings 默认 SymlinkBackend，CopyBackend 仅 Windows fallback 自动启用）。

**Phase 1 兜底**：若 Next.js 接入拖累进度，前端降级为 FastAPI + Jinja 静态 HTML + vanilla TS（fetch 调 API）。Phase 2 再上 Next.js + shadcn。

### 3.3 CLI 入口

```
python -m skill_station <cmd>        # 或 sks
  sks list
  sks enable <name>
  sks disable <name>
  sks install <git-url>
  sks deliver <name> [--client claude|codex|...]
  sks doctor
  sks reconcile
  sks ui                              # 起 backend + 开浏览器
```

backend 模块（ops/deliver/scanner/...）都是 pure Python lib，`api.py` 和 `cli.py` 都是薄壳。

---

## 4. HTTP API（v1）

```
GET    /api/skills                       列表 + enabled 状态 + 投递状态 + 校验问题
GET    /api/skills/{name}                单个详情（含 SKILL.md 正文 + 重名 occurrence 列表）
POST   /api/skills/{name}/enable         启用。返回 { ok, conflicts?, propagated }
POST   /api/skills/{name}/disable        禁用。query: clients=<list> 支持部分撤
POST   /api/skills/{name}/resync         own/ → enabled/ 重新拷贝 + 投递
POST   /api/skills/{name}/deliver        手动投递 body={clients, conflict_resolution}

POST   /api/install                      body={git_url}。失败自动回滚 .gitmodules
POST   /api/uninstall                    body={repo_name}。先列依赖 + 用户确认连带 disable

GET    /api/clients                      探测本机已装客户端（双信号）+ canonical paths
POST   /api/clients/{client}/bind        启用对该端的投递
DELETE /api/clients/{client}/bind        关闭

POST   /api/sync                         git pull + submodule update
POST   /api/push                         git add/commit/push（无 remote 时返回 disabled）

GET    /api/doctor                       一致性检查：broken link / frontmatter / 重名 / 孤儿 enabled
POST   /api/reconcile/scan               扫描各 IDE 现状（跳过 .system/）
POST   /api/reconcile/apply              执行收敛 body={chosen_authority, archive_existing}

GET    /api/runtime                      backend 实际端口、vault 路径、版本
```

### 4.1 deliver 冲突协议（修 P0-2）

`POST /api/skills/{name}/enable` 返回示例：

```json
{
  "ok": false,
  "conflicts": [{
    "client": "claude",
    "target_path": "~/.claude/skills/ui-ux-pro-max",
    "existing_kind": "directory|symlink|file",
    "existing_hash": "...",
    "vault_hash": "...",
    "diff_summary": "missing scripts/, data/ in target"
  }],
  "options": ["backup_and_overwrite", "skip", "abort"]
}
```

UI 弹冲突对话框；用户选择后调 `POST /api/skills/{name}/deliver` 带 `conflict_resolution`。**绝不默认覆盖**。

---

## 5. 关键流程

### 5.1 首启收敛向导

```
0. 检查 vault：未 init → 引导 git init 或选已有 repo
1. 探测客户端（双信号：CLI binary OR Application bundle）
2. 扫各 IDE skill 目录（自动跳过 ~/.codex/skills/.system/ —— 含 marker 文件）
3. 对比同名 skill 跨端 md5；列冲突
4. UI 让用户每个冲突选权威副本
5. 选定副本导入 own/<name>（新 skill）或合并到现有 own/<name>
6. 各 IDE 目录原文件备份到 <vault>/ARCHIVED/0512-1300-pre-reconcile/  ← 明确位置（修 P0-3）
7. 重建 enabled/<name> + 写入 manifest
8. 按 manifest 投递（带 precheck，因为是首次所以目标已被备份清空，不会冲突）
9. UI 显示"备份位置完整路径"+ 提示客户端可能需重启 session
```

### 5.2 启用一个 skill（含 precheck，修 P0-2）

```
POST /api/skills/<name>/enable
   ↓
ops.enable_skill(name):
  1. 找 source：own/<name> 或 community/<repo>/<name>
  2. 写 manifest（skills.<name> 加条目）
  3. 重建 enabled/<name>：cp source → enabled (shutil.copytree, symlinks=True, dirs_exist_ok=False)
  4. fanout 投递：
     for client in target_clients:
       target = resolve_canonical(ide_targets[client] / name)
       if target.exists():
         hash_existing = sha256_dir(target)
         hash_enabled  = sha256_dir(enabled/<name>)
         if hash_existing == hash_enabled and target.is_symlink_to(enabled/<name>):
            continue  # 已是本工具投递的等价物
         else:
            conflicts.append({client, target, ...})
            continue  # 不投，等用户决议
       backend.deliver(enabled/<name>, target)  # 实际投递
   5. 若 conflicts 非空 → 返回 { ok: false, conflicts }
      否则 → 返回 { ok: true, propagated }
```

### 5.3 安装社区 skill repo（含失败回滚）

```
POST /api/install body={url}
   ↓
git_ops.add_submodule(url, community/<auto-name>):
  try:
    git submodule add <url> community/<auto-name>
  except:
    git rm community/<auto-name>  # 清半挂目录
    git config --remove-section submodule.community/<auto-name>  # 清 .gitmodules
    raise StructuredError("submodule_add_failed", reason=...)
   ↓
scanner.scan_repo(community/<auto-name>) → SKILL.md 列表
   ↓
UI 展示，用户挑要 enable 的（含重名警告）
   ↓
重名命名空间：community 入 enabled 时统一改名 <repo>-<name>（修 P2 重名冲突）
   ↓
每个挑中 → enable
```

### 5.4 卸载 community repo（含依赖检查）

```
POST /api/uninstall body={repo_name}
   ↓
找所有 manifest 中 source = community/<repo_name>/... 的 skill
   ↓
若有 → UI 列依赖 + 让用户确认连带 disable
   ↓
disable 这些 skill (撤投递 + 删 enabled/) 
   ↓
git submodule deinit + git rm community/<repo_name>
```

### 5.5 own/ 改动后 resync

```
UI 详情页显示 "own/<name> 与 enabled/<name> 已差异 N 字节" + Resync 按钮
   ↓
POST /api/skills/<name>/resync
   ↓
1. 重建 enabled/<name>（rm + cp）
2. 重新投递到所有 target_clients（带 precheck）
3. 更新 manifest.last_delivery
```

### 5.6 vault 路径迁移（修 P2）

```
Settings UI 改 vault 路径前：
1. 若已有 enabled skill → 强制先做 disable-all（撤所有投递）
2. 改路径
3. 启动收敛向导（或导入旧 vault 的 manifest）
```

---

## 6. 跨平台策略

### 6.1 平台分类

- Tier 1（实测）：macOS、Linux（Linux 用 docker python:3.12-slim 容器跑一次）
- Tier 2（写代码兼容但未实测）：Windows
- 不支持：BSD / Cygwin / WSL1（WSL2 当 Linux）

### 6.2 投递 backend 默认

```python
def default_backend() -> DeliveryBackend:
    if sys.platform in ("darwin", "linux"):
        return SymlinkBackend()
    elif sys.platform == "win32":
        return CopyBackend()  # Windows symlink 需 admin/dev mode
    return CopyBackend()
```

**v1 UI 不暴露切换按钮**；CopyBackend 仅作为 Windows fallback 自动启用。

### 6.3 路径规则（修 P0-4）

- 全用 `pathlib.Path`
- 所有 IDE target 顶层 **使用前 `Path.resolve()` 拿 canonical**
- canonical 写入 manifest `last_delivery.<client>.canonical_target`
- UI 显示 canonical（不显示用户输入的符号路径）
- 例：当 `~/.claude/skills` 是 symlink 指向 `~/<dotfiles-repo>/claude-config/skills` 时，投递实际落到 dotfiles 仓库里——UI 必须显示真实落点让用户知道

### 6.4 启动器与端口

- `python -m skill_station ui` 单脚本入口（三平台通用）
- 端口策略：从 7321 起 probe，依次 +1 最多试 10 次。成功后写 `~/.skill-station/runtime.json`（含 port、pid、vault path）
- Instance lock：启动时 `flock` 写 `~/.skill-station/instance.lock`；已锁则启动失败并提示用户

### 6.5 OneDrive 警告（Windows）

- Windows 启动时检测 `Path.home()` 是否含 `OneDrive` 段
- 若含 → 弹警告：".claude / .codex 等可能被云同步双写，建议把这些目录排除出 OneDrive 同步"

### 6.6 Linux 实测计划

Phase 1 闭环后跑一次：

```
docker run --rm -it -v $(pwd):/app -w /app python:3.12-slim bash
# apt-get update && apt-get install -y nodejs npm git curl
# npm i -g @anthropic-ai/claude-code
# pip install -e backend
# python -m skill_station ui --no-browser
# 在容器内用 curl 调 API 验证：投递 + claude code 识别 + symlink discovery
```

---

## 7. 已知风险与缓解

### 7.1 Claude Code symlink discovery 上游 bug
issue [#14836](https://github.com/anthropics/claude-code/issues/14836) / [#25367](https://github.com/anthropics/claude-code/issues/25367) 未关闭：`/skills` 命令首次列 skill 时不解析 symlink，闪 "Unknown skill" 错误但实际能执行。
- 缓解：v1 默认 SymlinkBackend；settings 页面在"已知问题"区显示该 issue；提供"切换到 CopyBackend"按钮 v2 再加。

### 7.2 Codex skill 目录歧义
`~/.agents/skills/` (官方) vs `~/.codex/skills/` (CC Switch 历史)。
- 缓解：v1 同时投到两个路径。

### 7.3 客户端投递后不自动识别
新建顶层目录后 client 不监控。
- 缓解：UI 提示"该客户端可能需重启 session"。

### 7.4 OpenCode 与 Claude Code 共用陷阱
关 Claude Code 投递但开 OpenCode → 两端都没投递。
- 缓解：UI 显示"OpenCode 共用 Claude Code 目录"，关 Claude Code toggle 时联动提示。

### 7.5 reconcile 数据丢失
- 缓解：永远先备份到 `<vault>/ARCHIVED/<timestamp>-pre-reconcile/`，diff 显式确认后才执行。

### 7.6 OneDrive 双写（Windows）
见 §6.5。

### 7.7 vault 未 init / 无 remote
- 缓解：onboarding 第 0 步检测 + 引导；`/api/push` 无 remote 时返回 `disabled` 状态，UI 禁用 push 按钮。

### 7.8 Codex .system/ 自带 skill 误伤
~/.codex/skills/.system/ 含 `.codex-system-skills.marker`，是 Codex 自带。
- 缓解：scanner 探测 marker 文件，跳过整个子树。

### 7.9 frontmatter `name` ≠ dirname
agentskills.io 强制 name == dirname，否则各端可能拒载。
- 缓解：scanner 标 `validation: { valid: false, errors: ["name_mismatch"] }`；UI 列表显示警告，不允许 enable。

### 7.10 重名冲突
own/<foo> 和 community/<repo>/<foo>。
- 缓解：community 进 enabled 时统一改名 `<repo>-<foo>`；scanner 在所有 SKILL.md 间检测同名 occurrence，详情页显示给用户。

---

## 8. 命名约定

- 项目名：**skill-station**
- vault repo 名：**skills-vault**
- CLI 入口：**sks**（绑定到 `python -m skill_station`）
- manifest 文件名：**enabled.json**

---

## 9. 与 CC Switch 残留的关系

- CC Switch app 用户已删
- `~/.cc-switch/` 7.3 MB 残留保留不影响（不读不写）
- v2 可加"清理 ~/.cc-switch 残留"按钮

---

## 10. 开发节奏

1. **本 v0.2 plan 通过**（用户 review 后定稿）
2. **Phase 1 实现**：
   - 第一波：`config / manifest / scanner / detect / ide_targets / runtime / git_ops` 这些纯逻辑 + CLI 入口
   - 第二波：`deliver / ops / reconcile` + API
   - 第三波：前端列表 + 详情 + clients + onboarding + settings（**默认样式，不调 style**）
   - 若前端拖进度 → 降级 FastAPI + Jinja + vanilla TS
3. **Linux 实测**：docker 容器跑一次端到端
4. **收敛执行**：跑 onboarding，把 ui-ux-pro-max 两份合并到 own/
5. **日常使用一段时间**：累反馈
6. **Phase 2 美化**：走 ui-ux-pro-max skill 决策（仅在 Phase 1 闭环用户确认后启动）

---

## 11. v0.1 → v0.2 changelog

| 章节 | 变更 |
| --- | --- |
| §2.1 | **enabled/ 不入 git**，改 manifest 模式（修 P0-1） |
| §2.2 | 新增 enabled.json schema |
| §2.3 | 新增 manifest ↔ enabled/ 同步规则（含跨机 git pull 流程） |
| §2.4 | 投递目标加 "canonical path 写 manifest" 规则；Hermes Windows 路径修正 |
| §3.1 | 新增模块 manifest.py / runtime.py / cli.py；deliver/base.py 含 precheck |
| §3.2 | v1 不暴露 backend 切换 UI；前端降级备份方案明确 |
| §3.3 | 新增 CLI 入口 sks |
| §4 | API 加 /resync /runtime；enable 返回类型加 conflicts；uninstall 含依赖检查 |
| §4.1 | 新增 deliver 冲突协议（修 P0-2） |
| §5.1 | reconcile 第 0 步加 vault init 检查；第 2 步跳过 .system/；第 6 步 ARCHIVED 明确为 `<vault>/ARCHIVED/`（修 P0-3） |
| §5.2 | enable 流程加 precheck + 冲突结构化返回（修 P0-2） |
| §5.3 | install 加失败回滚 .gitmodules；community 进 enabled 统一改名 `<repo>-<name>` |
| §5.4 | 新增 uninstall 依赖检查 |
| §5.5 | 新增 own → enabled resync 流程 |
| §5.6 | 新增 vault 路径迁移流程 |
| §6.3 | **所有 IDE target 顶层 Path.resolve() 拿 canonical**（修 P0-4） |
| §6.4 | port-probe（7321 起 +1）+ instance lock + runtime.json |
| §6.5 | OneDrive 警告 |
| §7 | 新增 7.6/7.7/7.8/7.9/7.10 |

## 12. v0.2 仍 open（不阻塞 Phase 1，但要在实现中验证）

- 投递部分失败的回滚策略：plan 给了 manifest 字段记录 last_delivery 状态，但 UI "用户在 3/5 成功后 abort 撤已成功的 3 个" 的具体交互留 Phase 1 实现时定
- backend 启动时按 manifest 自动重建 enabled/ 的"用户首次确认"具体 UX：是 modal 拦截还是 banner 提示
- Phase 1 内测用 CLI 验证投递链路时，是否做一个最小的 mock IDE 目录而非动真 ~/.claude/
