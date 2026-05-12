<!-- purpose: skillhub 项目启动前的多客户端 skill 机制核验报告 -->
创建时间: 2026-05-12 11:30:00
更新时间: 2026-05-12 11:30:00

# Skillhub 兼容性核验报告

> 本机执行面：local Mac（macOS 15.5，darwin 24.5.0）
> 调研方法：本机 `ls/find/sqlite3/md5` 实测 + Anthropic / OpenAI / OpenCode / Gemini / Hermes / agentskills.io 官方文档 WebFetch + WebSearch 交叉验证。

---

## 1. 各客户端 skill 支持矩阵

| 客户端 | 是否官方支持 SKILL.md | 默认 user 级扫描路径 | 默认 project 级扫描路径 | 标准 | 本机是否安装 |
| --- | --- | --- | --- | --- | --- |
| **Claude Code (CLI)** | 是（GA） | `~/.claude/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` | agentskills.io + CC 扩展 | 是（`@anthropic-ai/claude-code@2.1.139`） |
| **Claude Desktop** | 是（共用 Claude Code 引擎） | `~/.claude/skills/<name>/SKILL.md`（与 CLI 同源） | `.claude/skills/<name>/SKILL.md` | 同上 | 是（`/Applications/Claude.app`） |
| **Claude.ai web** | 是（Free/Pro/Max/Team/Ent） | 走云端 Skills Directory，不读本地文件 | — | 仅描述兼容 | n/a（云端） |
| **Codex CLI (OpenAI)** | 是（GA） | **`~/.agents/skills/<name>/SKILL.md`**（官方主路径） + `/etc/codex/skills` (ADMIN) + bundled SYSTEM | `.agents/skills/<name>/SKILL.md` | agentskills.io | 是（`@openai/codex@0.130.0`） |
| **Codex Desktop** | 同 Codex CLI（共享 `~/.codex/` 状态目录） | — | — | — | 是（`/Applications/Codex.app`） |
| **Gemini CLI** | 是（2026 Q1 GA） | `~/.gemini/skills/<name>/SKILL.md` 或 `~/.agents/skills/<name>/SKILL.md` | `.gemini/skills/<name>/SKILL.md` 或 `.agents/skills/<name>/SKILL.md`（`.agents` 优先） | agentskills.io | **否**（未装；`~/.gemini/` 只有 GEMINI.md 和 antigravity） |
| **OpenCode** | 是 | `~/.config/opencode/skills/`、`~/.claude/skills/`、`~/.agents/skills/`（按顺序回退） | `.opencode/skills/`、`.claude/skills/`、`.agents/skills/` | agentskills.io | **否** |
| **Hermes Agent**（NousResearch） | 是 | `~/.hermes/skills/<name>/SKILL.md`（默认，可配置） | `skills/` in project root | agentskills.io 兼容 | **否** |

要点：所有目标端都以 `<dir>/<skill-name>/SKILL.md` 为标准布局，**只有 Claude.ai web 走云端，不参与本地投递**。

---

## 2. Claude Code 详情（官方文档 https://code.claude.com/docs/en/skills）

1. 扫描路径（优先级 enterprise > personal > project，plugin 单独命名空间）：
   - Enterprise: managed settings 指定
   - Personal: `~/.claude/skills/<name>/SKILL.md`
   - Project: `.claude/skills/<name>/SKILL.md`
   - Plugin: `<plugin>/skills/<name>/SKILL.md`
   - 子目录自动发现：在 `packages/frontend/` 工作时也读 `packages/frontend/.claude/skills/`
   - `--add-dir` 例外允许加载额外目录的 `.claude/skills/`

2. SKILL.md frontmatter：YAML，**所有字段都可选**，仅推荐 `description`。Claude Code 在 agentskills.io 标准之上扩展了多个 CC 专有字段：
   - 标准字段：`name`（dir 名 fallback；max 64，小写字母数字 `-`）、`description`（推荐；上限 1536 字符在 listing 里）
   - CC 扩展字段（**其它端可能不识别**）：`when_to_use`、`argument-hint`、`arguments`、`disable-model-invocation`、`user-invocable`、`allowed-tools`、`model`、`effort`、`context: fork`、`agent`、`hooks`、`paths`、`shell`

3. skill 目录除 `SKILL.md` 外可放：`scripts/`、`references/`、`examples/`、任意子目录。引用方式：在 `SKILL.md` 用相对路径写 `[ref](references/REFERENCE.md)` 或在 bash 注入用 `${CLAUDE_SKILL_DIR}/scripts/x.py`。Claude 按需进 progressive disclosure 模式加载。

4. **嵌套层级**：CC 只识别 `skills/<name>/SKILL.md`，**不**会进 `skills/anthropics-skills/pdf/SKILL.md` 二级。如果想"按 owner 分组"必须改命名（如 `skills/anthropics-pdf/SKILL.md`）或用 plugin 包。本机现状证实：`~/.claude/skills/` 下直接挂 `ui-ux-pro-max/` 和 `ai-model-client/`。

5. **symlink**：官方文档没有显式承诺，但 CC 用 fs.watch 监控目录，**实测可用**——测试机的 `~/.claude/skills` 本身就是一个 symlink 指向 dotfiles 仓库内的目录，CC 正常加载。Live change detection 对 symlinked 目录有效（只要顶层 skills 目录在 session 启动时已存在；新建顶层目录需重启）。

---

## 3. Claude Desktop 详情

- "Desktop runs the same engine as the CLI with a graphical interface and can share configuration including CLAUDE.md, MCP servers, hooks, skills, and settings."（官方原文）
- **跟 CLI 共用同一份 `~/.claude/skills/`**，不需要重复投递。本机验证：`~/Library/Application Support/Claude/` 只有 Electron 缓存，**没有独立 skills 目录**。
- frontmatter 解释与 CLI 一致（同引擎）。

---

## 4. Codex (CLI + Desktop) 详情

### 4.1 官方路径与本机实际的关键矛盾

**官方文档（developers.openai.com/codex/skills）明确**：
- USER tier: **`$HOME/.agents/skills/`**（不是 `~/.codex/skills/`）
- REPO tier: cwd 向上找 `.agents/skills/`
- ADMIN tier: `/etc/codex/skills`
- SYSTEM tier: bundled with Codex

**本机实际**：`~/.agents/` **不存在**，但 `~/.codex/skills/` 有内容：
```
~/.codex/skills/
├── .system/                 # 含 marker 文件 .codex-system-skills.marker
│   ├── imagegen/
│   ├── openai-docs/
│   ├── plugin-creator/
│   ├── skill-creator/
│   └── skill-installer/
├── codex-primary-runtime/   # 空目录
└── ui-ux-pro-max/           # 含 SKILL.md + scripts/ + data/
```

推测：`~/.codex/skills/.system/` 是 **Codex CLI 自带的 SYSTEM tier skills** 在本地的展开缓存（marker 文件 + skill-installer/skill-creator 等 OpenAI 一手 skill 强烈指向这是 codex 自己写的）；而 `~/.codex/skills/ui-ux-pro-max/` 是**用户/CC Switch 投递的**，Codex CLI 是否真读这个路径**有歧义**——需要在 `codex` 启动时 strace/打印 listing 才能 100% 确认；官方文档主张读 `~/.agents/skills/`。

**结论建议**：skillhub 同时往 `~/.codex/skills/` 和 `~/.agents/skills/` 投，或仅投 `~/.agents/skills/` 并依官方文档；**不依赖 `~/.codex/skills/` 作为 Codex 用户级路径**。

### 4.2 SKILL.md 格式

- 必需：`name`、`description`
- Codex 专有：`agents/openai.yaml`（interface / policy / dependencies）
- 不兼容 CC 的扩展字段（`when_to_use`、`disable-model-invocation`、`hooks` 等）—— Codex 会忽略未知字段，但功能丢失

本机验证 `~/.codex/skills/.system/skill-creator/SKILL.md` frontmatter：
```yaml
---
name: skill-creator
description: ...
metadata:
  short-description: Create or update a skill
---
```
`metadata.short-description` 是 Codex 自定义元数据（在 agentskills.io 标准 `metadata` 字段下）。

### 4.3 Codex 配置格式与 Claude 完全不同

- Codex 用 **TOML** (`~/.codex/config.toml`)：含 `approval_policy`、`sandbox_mode`、`model_*`、`[profiles.X]`、`[projects."path"]`
- Claude Code 用 **JSON** (`~/.claude/settings.json`)：含 `permissions`、`hooks`、`skillOverrides`
- 配置层 skill 控制：
  - Claude：`skillOverrides` JSON map
  - Codex：通过 `agents/openai.yaml` 的 `policy.allow_implicit_invocation`

skillhub 只要不试图"统一配置文件"，**仅做 skill 文件投递**，可以避开 TOML/JSON 鸿沟。

### 4.4 Codex Desktop

`/Applications/Codex.app` 已装；`~/Library/Application Support/Codex/` 只有 Electron 缓存。Desktop 应共用 `~/.codex/` 状态目录（推断，未实测）。

---

## 5. Hermes / OpenCode / Gemini CLI 详情

### 5.1 Hermes Agent（NousResearch）

- 产品：开源 AI agent，主打"持久记忆 + 自主 skill 创建"，由 NousResearch 维护；定位类似 Claude Code 但侧重 procedural memory
- 官网：https://hermes-agent.nousresearch.com  /  https://hermes-agent.org
- repo：https://github.com/NousResearch/hermes-agent
- skill 路径：**`~/.hermes/skills/`**（默认）或 project `skills/`
- 兼容 agentskills.io 标准
- **本机未安装**（`~/.hermes/` 不存在，`which hermes` not found）

### 5.2 OpenCode

- 产品：终端 AI coding agent（Go 实现），TUI 界面，多 model 提供商
- 官网：https://opencode.ai
- skill 路径多重回退（按优先级）：
  - 项目：`.opencode/skills/` > `.claude/skills/` > `.agents/skills/`
  - 全局：`~/.config/opencode/skills/` > `~/.claude/skills/` > `~/.agents/skills/`
- 严格遵循 agentskills.io 标准
- **本机未安装**（`~/.config/opencode/` 不存在）
- **关键利好**：OpenCode 直接读 `~/.claude/skills/`，**根本不需要单独投递**

### 5.3 Gemini CLI

- 官方 GA 2026，配置目录 `~/.gemini/`（本机有 GEMINI.md 但无 skills 目录）
- skill 路径：`~/.gemini/skills/<name>/SKILL.md` 或 `~/.agents/skills/<name>/SKILL.md`（`.agents` 优先）
- 严格遵循 agentskills.io 标准
- 通过 `gemini skills install <repo>` 命令安装
- **本机未安装**（`which gemini` not found；`~/.gemini/` 只有 antigravity 子产品）

---

## 6. CC Switch 实际投递机制

### 6.1 本机现状

- **CC Switch app 已卸载**：`/Applications/` 下无 `CC Switch.app`，binary 不存在
- 残留数据：`~/.cc-switch/cc-switch.db` (7.3 MB)、`settings.json`、`backups/`、`logs/`、`skill-backups/`（空）
- **`~/.cc-switch/skills/` SSOT 目录不存在**——意味着即使 app 装着，当前数据库也没有任何 skill 记录
- `skills` 表 `SELECT count(*) = 0`（空表）
- `settings.json` 有相关键：
  ```json
  "skillSyncMethod": "auto",
  "skillStorageLocation": "cc_switch"
  ```

### 6.2 官方机制（基于 GitHub README）

- **SSOT**：`~/.cc-switch/skills/<skill-name>/` 是真身
- **同步方式**：默认 **symlink**（`skillSyncMethod` 可选 `auto|symlink|copy`）
- **目标路径推断**（README 没明列每端，但与 db 字段 `enabled_claude/codex/gemini/opencode/hermes` 对应）：
  - claude → `~/.claude/skills/<name>`
  - codex → `~/.codex/skills/<name>`（注意：与官方 `~/.agents/skills/` 不一致——CC Switch 选了 `~/.codex/`！）
  - gemini → 推测 `~/.gemini/skills/<name>`
  - opencode → 推测 `~/.config/opencode/skills/<name>` 或 `~/.claude/skills/<name>`
  - hermes → 推测 `~/.hermes/skills/<name>`
- `skillStorageLocation: "cc_switch"` = 使用默认 `~/.cc-switch/skills/`，可改为云盘路径（Dropbox/iCloud/NAS）做跨机同步

### 6.3 本机实测两端 SKILL.md 关系

```
~/.claude/skills/ui-ux-pro-max/SKILL.md  md5=e092c39...  size=14105
~/.codex/skills/ui-ux-pro-max/SKILL.md   md5=717b9ec...  size=19436
```
- **两份内容不同**（不同 md5、不同 size）
- 都是真实文件，**没有 symlink**（`stat` 显示不同 inode + 非软链）
- claude 端缺 `scripts/` 和 `data/` 子目录，codex 端有
- 结论：当前两端是**独立维护**状态（很可能 CC Switch 卸载前是 copy 模式投递，卸载后两边各自演化）

### 6.4 对 skillhub 的关键启示

1. **CC Switch 的 `~/.codex/skills/` 投递路径与 Codex 官方文档不一致**，可能存在 codex 升级后破坏的风险
2. CC Switch symlink 模式会被新版本工具的"复制式安装命令"覆盖（如 `gemini skills install` 直接复制到 `~/.gemini/skills/`），需要 skillhub 检测并处理
3. CC Switch 已不可用（卸载 + 数据库空），用户的 skill 实际处于"两份独立副本漂移"状态——**skillhub 需要做一次首启时的状态收敛/选定 SSOT**

---

## 7. 跨端 SKILL.md 兼容性结论

### 7.1 同源可行性：YES（受限于"最小公倍数")

agentskills.io 标准定义的**公共 frontmatter 字段**所有端都识别：
- `name`、`description`（必需）
- `license`、`compatibility`、`metadata`（可选）
- `allowed-tools`（实验性，各端解释可能不同）

只要 SKILL.md 只用这些字段 + markdown body，**一份源文件可投递所有端**。

### 7.2 不兼容字段（CC 扩展）

下列字段**仅 Claude Code 识别**，其它端会忽略：

`when_to_use`、`argument-hint`、`arguments`、`disable-model-invocation`、`user-invocable`、`model`、`effort`、`context: fork`、`agent`、`hooks`、`paths`、`shell`

→ 用了这些字段，对其它端 skill 不会"坏"，但会**功能降级**（如 `disable-model-invocation: true` 在 Codex 那边失效，skill 会被 Codex 自动调用）。

### 7.3 不兼容字段（Codex 扩展）

`agents/openai.yaml` 是 Codex 专属——Claude 完全不识别。但因为它是**独立文件**而非 frontmatter 字段，**对 Claude 无害**（Claude 不读它）。

### 7.4 投递策略推荐

**用同一份 SKILL.md + 同一份 supporting files，投递到所有端的目标目录。** 不需要按端转换——CC 扩展字段对其它端无害；Codex `openai.yaml` 对其它端无害。**不要尝试维护每端独立副本**（会漂移，参见 §6.3 现状）。

如果未来某个 skill 必须有 CC 专属高级功能（比如 `context: fork` 跑在 Explore 子 agent），那这个 skill 就是**Claude-only**，在 skillhub 数据模型里标记，不投递给其它端。

---

## 8. 风险清单（务必避开的原则性错误）

1. **不要假设 Codex 用户级 skill 目录 = `~/.codex/skills/`**
   官方文档说是 `~/.agents/skills/`。CC Switch 历史投递可能蒙到了一部分行为（可能 Codex 也有 `~/.codex/skills/` 的隐式扫描，但不能确认）。**建议 skillhub 同时投到 `~/.codex/skills/` 和 `~/.agents/skills/`**，或在 UI 让用户选 Codex 模式（official / cc-switch-legacy）。

2. **不要假设 Claude Desktop 有独立 skill 目录**
   它跟 CLI 共用 `~/.claude/skills/`，**不要重复创建** `~/Library/Application Support/Claude/skills/` 之类——会无效占用磁盘且引起混淆。Codex Desktop 同理（共用 `~/.codex/`）。

3. **不要使用 CC 扩展 frontmatter 字段做"跨端控制"**
   想用 `disable-model-invocation: true` 阻止某 skill 自动触发？只对 Claude 有效，Codex/Gemini/Hermes/OpenCode 都会忽略。如果要"仅 Claude 自动调用、其它端禁用"——需要在投递层控制（不投给其它端），而不是靠 frontmatter。

4. **不要假设嵌套目录可被识别**
   `~/.claude/skills/anthropics-skills/pdf/SKILL.md` **不会被 Claude Code 加载**——必须 `~/.claude/skills/pdf/SKILL.md`。skillhub 的目录组织若想保留 owner 信息，要么用扁平命名（`anthropics-pdf`），要么放进 plugin 结构 `<plugin>/skills/pdf/SKILL.md` 并通过 plugin 体系投递（复杂度更高）。

5. **不要假设 symlink 在所有端都被识别**
   Claude Code 实测可（本机就是用 symlink 顶层 `~/.claude/skills` 指向另一处）。其它端**没有官方明确承诺**。Gemini CLI 的 `gemini skills install` 是 cp 操作，可能不喜欢 symlink。**保守做法：UI 提供 symlink / cp 两种模式**（同 CC Switch 设计），让用户按端选择，并在每次投递前 dry-run 检测目标是否已存在不同来源的文件。

6. **不要忽视 `name` 字段必须等于目录名**
   agentskills.io 标准强制要求 `name` 必须匹配父目录名（lowercase alphanumeric + hyphens，无前后/连续 `-`）。**skillhub 重命名 skill 时必须同步改 frontmatter `name`**，否则 skill 会被多个端拒绝加载。

7. **不要假设 `~/.cc-switch/` 还有效**
   用户的 CC Switch app 已卸载，db 里 skill 表为空。**skillhub 不能依赖从 CC Switch 数据迁移**——必须独立扫描各端实际目录（`~/.claude/skills/`、`~/.codex/skills/`、`~/.codex/skills/.system/` 等），让用户选定 SSOT 后再统一管理。

8. **不要假设 Hermes / OpenCode / Gemini CLI 已装**
   本机三个都没装。CC Switch db 的 `enabled_hermes/opencode/gemini` 字段是**意图**而非现实。skillhub 必须先做"客户端存在性探测"（检查 binary 和 config 目录），再决定 enable 开关是否可用——否则用户开了 enable 但本机根本没装该端，会写出无用目录。

9. **不要把 SKILL.md body 写得对单一端有强假设**
   `${CLAUDE_SKILL_DIR}` 字符串替换是 CC 专属，其它端不会替换，会被字面留在 prompt 里。如果想跨端工作，**用相对路径**（`scripts/x.py`）而非 `${CLAUDE_SKILL_DIR}/scripts/x.py`。

10. **不要忽视 Claude Code "live change detection" 的边界**
    新建顶层 `~/.claude/skills/` 目录需要重启 Claude Code 才能监控；session 内只能监控已存在的目录的内部变化。skillhub 第一次投递时若目标顶层目录不存在，**要提示用户重启对应客户端**。

---

## 9. 对 skillhub 架构的建议调整

### 9.1 SSOT 选择

用户原方案：git 仓库 + own/community/enabled 三层。**这套设计本身没问题**。建议：

- SSOT 物理位置：让用户配置（默认 `~/skillhub/repo/`）
- 三层目录在 git 仓库里就 ok
- `enabled/` 目录里的 skill **是真目录，不是 symlink**——避免 git symlink 跨平台坑

### 9.2 投递层：分端策略

| 端 | 投递目标 | 默认方式 | 备注 |
| --- | --- | --- | --- |
| Claude Code + Claude Desktop | `~/.claude/skills/<name>/` | **symlink**（实测可用） | 一次投递覆盖两个客户端 |
| Codex CLI + Codex Desktop | **同时** `~/.codex/skills/<name>/` 和 `~/.agents/skills/<name>/` | symlink | 兼容官方标准 + CC Switch 历史 |
| Gemini CLI | `~/.gemini/skills/<name>/` | cp（symlink 风险未验证） | 检测 `which gemini`，未装时禁用 |
| OpenCode | 不投递（OpenCode 直接读 `~/.claude/skills/`） | — | 仅在 OpenCode 启用时探测 `~/.config/opencode/` |
| Hermes | `~/.hermes/skills/<name>/` | symlink | 检测 `which hermes`，未装时禁用 |

### 9.3 投递前预检

- 检测各端 binary 是否存在（`which claude / codex / gemini / hermes / opencode`）
- 检测目标目录是否被占用（如 `~/.claude/skills/pdf/` 已存在且来源不明）→ 提示用户：覆盖 / 跳过 / 备份后覆盖
- 检测目标顶层目录是否为 symlink（`~/.claude/skills` 本身可能是 symlink）→ 决定写真实目标还是 link 源

### 9.4 frontmatter 处理

- skillhub 编辑器**只暴露 agentskills.io 标准字段**（name / description / license / compatibility / metadata / allowed-tools）作为"跨端通用"字段
- CC 扩展字段放进一个 collapsed "Claude Code only" 段，明确标注
- Codex `agents/openai.yaml` 放进单独的"Codex extras"标签页（用户编辑时直接写文件，不在 frontmatter 里）

### 9.5 现状收敛（首次运行向导）

进入 skillhub 第一次启动时跑收敛流程：
1. 扫描 `~/.claude/skills/`、`~/.codex/skills/`、`~/.codex/skills/.system/`（只读，不动）、`~/.gemini/skills/`、`~/.hermes/skills/`、`~/.config/opencode/skills/`
2. 列出本机所有 skill 实例（含同名跨端不同副本，如本机的 ui-ux-pro-max claude vs codex 两份）
3. 让用户选每个 skill 的"权威副本"作为 SSOT 起点，导入到 git 仓库
4. 之后通过 skillhub 统一投递 → 各端从此变成"消费者"，不再各自编辑

### 9.6 不阻塞 v1 的"暂不支持"列表

为 v1 控制 scope，建议**暂不支持**：
- plugin-bundled skill 的投递（CC plugin 体系太复杂，单独做 v2）
- Claude 企业 managed settings 路径
- 云盘 SSOT（CC Switch 的 `skillStorageLocation` 高级用法）
- skill 自动从 GitHub 拉取（先做手工导入，v2 再加 `agentskills.io` index 拉取）

---

## 附录：本机现状速查

```
~/.claude/                          → symlink → ~/<dotfiles-repo>/claude-config/
  └─ skills/                        → 2 个 skill（ui-ux-pro-max, ai-model-client，仅 SKILL.md）
~/.codex/
  ├─ config.toml                    （TOML 配置，与 Claude JSON 完全不同）
  ├─ skills/
  │    ├─ .system/                  （Codex 自带 5 个 skill，含 marker）
  │    ├─ codex-primary-runtime/    （空）
  │    └─ ui-ux-pro-max/            （SKILL.md + scripts + data；与 Claude 端不同步）
  └─ prompts/ctf_optimized.md       （Codex 模型指令）
~/.cc-switch/                       （CC Switch 残留，app 已卸载，db skill 表空）
~/Library/Application Support/
  ├─ Claude/                        （Electron 缓存，无 skills）
  └─ Codex/                         （Electron 缓存，无 skills）

未安装：~/.agents/  ~/.gemini/skills/  ~/.hermes/  ~/.config/opencode/
已安装 CLI: claude(2.1.139) codex(0.130.0)
已安装 GUI: Claude.app  Codex.app
未安装：gemini  opencode  hermes  CC Switch app
```

---

执行面：local Mac
