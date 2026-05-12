<!-- purpose: skill-station 跨平台可行性核验 -->
创建时间: 2026-05-12 11:50:00
更新时间: 2026-05-12 11:50:00

# 跨平台可行性核验报告

> 范围：FastAPI + Next.js 本地 GUI 工具，把 SKILL.md 目录投递到多个 AI 客户端的扫描目录。
> 核验日期：2026-05-12。所有判断均附引用，未亲自实测的项已显式标注。

---

## 0. TL;DR

| 维度 | 结论 |
|---|---|
| macOS / Linux | 符号链接投递可用，路径一致（`~/.<client>/skills/`），是 v1 主战场 |
| Windows | **存在硬阻塞**：上游 Claude Code 自身 `/skills` 不解析 symlink（issue #14836 / #25367 未关闭），且 Windows 默认账户无 `SeCreateSymbolicLinkPrivilege`，必须开 Developer Mode 或 admin |
| Windows 回退 | copy 投递可行但破坏"单源编辑"语义 |
| 推荐 v1 范围 | macOS + Linux 一等公民；Windows 标 experimental，仅暴露 CopyBackend，不投入实测 |

---

## 1. 三平台 skill 目录路径表

> `~` 在三平台均由 Python `Path.home()` 正确解析（依据：USERPROFILE on Windows，HOME on POSIX）。

| 客户端 | macOS | Linux | Windows |
|---|---|---|---|
| Claude Code (user) | `~/.claude/skills/<name>/SKILL.md` | 同 macOS | `C:\Users\<user>\.claude\skills\<name>\SKILL.md` |
| Claude Code (project) | `.claude/skills/<name>/SKILL.md` | 同 | `.claude\skills\<name>\SKILL.md` |
| Codex CLI (官方) | `~/.codex/skills/<name>/` 或 `~/.agents/skills/<name>/`（CODEX_HOME 可覆盖） | 同 | `C:\Users\<user>\.codex\skills\<name>\`（CODEX_HOME 可覆盖） |
| Gemini CLI | `~/.gemini/skills/<name>/` | 同 | `C:\Users\<user>\.gemini\skills\<name>\`（GEMINI_CLI_HOME 可覆盖） |
| OpenCode | fallback 链：`~/.claude/skills/`、`~/.agents/skills/`、配置/远程 | 同 | 同（Scoop / Chocolatey 安装，Windows 支持仍在改进） |
| Hermes | `~/.hermes/skills/`（HERMES_HOME 可覆盖） | 同 | **原生 Windows：`%LOCALAPPDATA%\hermes\`**（注意不是 `~/.hermes`，且官方称 experimental，推荐 WSL2） |

要点：
- Claude Code 官方文档明确"All paths use `~/.claude/`"，Windows 即 `%USERPROFILE%\.claude\`。
- Claude Code 官方支持 Windows 原生（npm 包含 `@anthropic-ai/claude-code-win32-x64` 与 `-win32-arm64`），但社区仍推荐 WSL2 以规避 PowerShell / 路径问题。
- Hermes 是唯一 Windows 路径与 POSIX 不一致的（`%LOCALAPPDATA%\hermes\` vs `~/.hermes/`）。**投递器必须对 Hermes 做平台 fork**。
- OneDrive 同步用户的 `%USERPROFILE%` 可能被 OneDrive 接管，`.claude` 可能被云同步，导致文件锁/双写。需要在 UI 显式告警。

---

## 2. symlink 跨平台能力矩阵

| 平台 | 创建 symlink | Claude Code 识别 symlink | 备注 |
|---|---|---|---|
| macOS | OK（无权限要求） | **discovery 阶段不解析**，但 execution 阶段 OK；用户会看到 `Error: Unknown skill: X` 但 skill 仍能跑（issue #25367，Claude Code v2.1.39） | 已被你实测过，是当前的"可用但有警告"状态 |
| Linux | OK | 同 macOS | 同 |
| Windows | 受限：默认账户无 `SeCreateSymbolicLinkPrivilege`，需 admin 或 Developer Mode（Win10 1703+） | 未亲测；多重不确定（discovery bug + 权限 + OneDrive） | 不建议依赖 |

权威依据：
- agentskills.io 规范侧支持 symlink，但**实现侧 Claude Code 当前 discovery 跳过 symlink**，issue #14836 / #25367 均未关闭。
- Codex CLI 已在 issue #8369 实现 symlink follow。
- Python 3.8+ 在 Windows 上 `os.symlink` 不需要 admin **仅当** Developer Mode 已开（Win10 1703+ / Win11）；否则抛 `OSError` (WinError 1314 = "A required privilege is not held by the client")。

抓重点结论：
1. **macOS / Linux 上 symlink 是"半可用"** —— skill 能跑，但首次 `/skills` 列出时会闪一个误报错误。这个产品体验问题用户已经接受，不影响 v1。
2. **Windows 上 symlink 是"三重不确定"** —— 创建可能失败、识别可能失败、OneDrive 可能搅局。v1 不应承诺 SymlinkBackend on Windows。

---

## 3. Python 跨平台关键陷阱

### 3.1 路径
- `pathlib.Path.home()` 三平台均可，无需 platformdirs。Windows 走 USERPROFILE。
- **但** Hermes 的原生 Windows 目录是 `%LOCALAPPDATA%\hermes\`，不是 `~/.hermes`。Hermes 投递器必须读 `os.environ["LOCALAPPDATA"]`。
- 显示给 UI 时建议统一用 `str(path.as_posix())` 或 `str(path)`，后者在 Windows 显示 `\` 是正常预期，前端不要做硬转换（用户看 native 分隔符更不困惑）。

### 3.2 symlink
```python
# 推荐封装
try:
    target.symlink_to(source, target_is_directory=True)
except (OSError, NotImplementedError) as e:
    # Windows WinError 1314 / 5 / Linux EPERM 都走这条
    if backend_allow_copy_fallback:
        shutil.copytree(source, target, symlinks=False, dirs_exist_ok=True)
    else:
        raise
```
- `target_is_directory=True` 在 Windows 必须显式给（POSIX 忽略）。
- 不要用 `os.symlink` 不传 `target_is_directory`，Windows 会创建 file symlink 而非 directory symlink。
- 检测 Developer Mode 不存在干净 API，最稳是"试一次，失败就 fallback"。
- `shutil.copytree` 在 Windows 上踩过 junction 会无限递归（CPython #142155），目录里若已存在 junction 要先用 `os.path.islink` / `Path.is_symlink` 筛掉。

### 3.3 平台检测
```python
import sys
PLATFORM = sys.platform  # "darwin" | "linux" | "win32"
```
不要用 `platform.system()`（在某些 conda 环境会返回 `'Linux'` 而 case 不一致）。

---

## 4. 启动 / 打包跨平台方案

### 4.1 推荐：单 Python 启动脚本（一份代码三平台跑）
```
skill-station/
  run.py        # python run.py 一条命令
```
内部用 `uvicorn.run("app:app", host="127.0.0.1", port=PORT)` + `webbrowser.open()` 自动打开浏览器。

优点：
- 一份代码三平台跑，无需 `.sh`/`.ps1`/`.bat` 三份维护。
- 端口冲突时用 `socket.socket().bind` 探测，从 8765 起逐个 +1，最多试 10 个。
- Windows 不需要 `Set-ExecutionPolicy`，绕开 PowerShell 签名问题。

兜底脚本（只是入口便利）：
- macOS / Linux：`run.sh`，内容 `#!/usr/bin/env bash` + `exec python run.py`。
- Windows：`run.bat`，内容 `@python run.py %*`。
- 不写 `.ps1`，避免执行策略坑。

### 4.2 Next.js 前端
- `next build && next start` 在三平台行为一致。
- 开发期 dev server 端口同样要做冲突探测，建议固定走 3001（避开 React 默认 3000）。
- 生产模式建议 FastAPI 直接 serve Next.js 的 `out/` 静态产物（`output: 'export'`），消除"两个进程"的复杂度。

### 4.3 打包（v1 不做）
- 三平台都倾向 `uv tool install skill-station` 或 PyPI wheel，**不要碰 PyInstaller / Tauri**。
- 真要桌面化用 Tauri（Rust）+ Web UI，但是 Phase 2 议题。

---

## 5. 实测策略建议

### 5.1 Linux 实测（Docker）
- **base image**：`python:3.12-slim`，再 `apt-get install -y nodejs npm`。比 `ubuntu:22.04` 省 50% 体积，依赖管理也更直接。
- 验证步骤（够证明 symlink 链路工作）：
  1. `docker run -it --rm -v $PWD:/work python:3.12-slim bash`
  2. `apt-get update && apt-get install -y curl nodejs npm`
  3. `npm i -g @anthropic-ai/claude-code`
  4. 跑 `claude -p "/skills"`，看是否能列出投递的 skill
- Codex CLI 同样 `npm i -g @openai/codex`，但 Codex 需要 OPENAI_API_KEY 才能完整跑。**只为了验 symlink 识别**，可以只看 `~/.codex/skills/` 是否被 ls 出来 + `codex` 启动时不报错即可，不必真触发 LLM 调用。
- 不要在 docker 里测 Hermes（依赖 portable Git Bash、PTY，容器场景不代表桌面行为）。

### 5.2 Windows 实测
**推荐：放弃 v1 实测，文档标 untested**。理由：
1. 你没 Windows 机器，VM 起步成本高。
2. GitHub Actions `windows-latest` runner **默认 Developer Mode 未开**，且 runner 进程权限不等于普通桌面用户，不能代表真实用户体验。可以跑 CI 单元测试（Python 逻辑、路径解析），但不能代表"用户双击 GUI 跑得通"。
3. BrowserStack / LambdaTest 等远程 Windows 服务都按分钟付费（约 0.05–0.15 USD/min），起码 30 USD 才能跑出有意义的回归。不值得在 v1 投入。

折中方案（如果非要给 Windows 用户一个交付物）：
- 代码层 SymlinkBackend 失败时自动降级到 CopyBackend。
- UI 上把 backend 类型显示出来（`symlink` / `copy (Windows fallback)`）。
- README 明确写"Windows 未实测，欢迎社区报告"。
- 收一个 Windows 用户 bug → 再讨论是否值得投入实测资源。

---

## 6. 对 skill-station 架构的硬性约束

为了让代码能跨平台，以下原则不可妥协：

1. **Backend 是接口，不是实现常量**。`SymlinkBackend` / `CopyBackend` / `JunctionBackend`（Windows 备用）必须可以通过配置 / 自动探测切换。Manifest 里记录每个 skill 的投递方式，卸载时按 manifest 走。
2. **所有路径走 `pathlib.Path`，禁止字符串拼接**。FastAPI 返回的 JSON 把路径序列化成 `str(p)`，让前端展示 native 分隔符。
3. **Hermes 投递器必须读环境变量 `LOCALAPPDATA`**，不能假设 `~/.hermes`。其它客户端可以走"`~` + 子路径"模式。
4. **不要假设 symlink 创建会成功**。所有创建链路必须 `try/except OSError`，写入 manifest 时区分 `symlink` / `copy`。
5. **不要假设 Claude Code 会识别 symlink 而不报错**。UI 文案要预先解释"首次 `/skills` 列出可能闪一个错误，但实际可用"（issue #25367 行为）。
6. **OneDrive 检测**。Windows 下 `Path.home()` 若包含 `OneDrive` 段，UI 给警告："建议关闭 `.claude` 目录同步"。
7. **客户端探测**。投递前先检查目标客户端是否真的安装（`shutil.which("claude")` / `shutil.which("codex")`），未安装就不在 UI 显示该投递选项。
8. **不要在 Python 端 hardcode `\` 或 `/`**，让 `pathlib` 决定。

---

## 7. 建议的 v1 跨平台范围

### v1 一等公民
- **macOS**：你已实测，主开发平台。SymlinkBackend 默认。
- **Linux**：predicted OK，通过一次 Docker 实测验证（按 5.1 步骤），即可声明"支持"。SymlinkBackend 默认。

### v1 二等公民
- **Windows**：声明 `experimental`，CopyBackend 默认；SymlinkBackend 在 Developer Mode 检测到时作为可选。**不投实测资源**，README 明示"未实测"。
  - 例外 1：Hermes 投递器在 Windows 走 `%LOCALAPPDATA%\hermes\skills\`，且整段逻辑标 "Windows path untested"。
  - 例外 2：OneDrive 路径检测加告警。

### v1 不做
- 桌面打包（PyInstaller / Tauri / Electron）。
- WSL2 专用安装路径（如果用户在 WSL2 跑 skill-station，让他当成 Linux 走 `~/.claude/skills/` 即可）。
- 自动开 Developer Mode（涉及 admin 权限，超出本工具职责）。
- Windows on ARM 单独适配。

### v2 再考虑
- Windows 实测（社区有需求再投入）。
- 桌面 wrapper（Tauri，Phase 2）。
- 远端同步 backend（mac 编辑 → 远端 VPS Linux 投递）。

---

## 参考来源

- [Claude Code Skills 官方文档](https://code.claude.com/docs/en/skills)
- [Claude Code Skills on Windows 详解](https://www.agensi.io/learn/claude-code-skills-windows-complete-guide)
- [issue #14836 - /skills 不解析 symlink](https://github.com/anthropics/claude-code/issues/14836)
- [issue #25367 - symlinked ~/.claude/skills 验证失败但能执行](https://github.com/anthropics/claude-code/issues/25367)
- [@anthropic-ai/claude-code npm 平台列表](https://www.npmjs.com/package/@anthropic-ai/claude-code)
- [Codex CLI on Windows 官方](https://developers.openai.com/codex/windows)
- [Codex issue #8369 - symlink follow 已支持](https://github.com/openai/codex/issues/8369)
- [Gemini CLI 配置（含 Windows）](https://geminicli.com/docs/reference/configuration/)
- [OpenCode Windows 支持跟踪 issue #631](https://github.com/sst/opencode/issues/631)
- [Hermes Agent 安装文档](https://hermes-agent.nousresearch.com/docs/getting-started/installation)
- [Python issue #31512 - 非管理员 Windows symlink 支持](https://bugs.python.org/issue31512)
- [CPython #142155 - copytree junction 无限递归](https://github.com/python/cpython/issues/142155)
- [agentskills.io 规范](https://agentskills.io/specification)
