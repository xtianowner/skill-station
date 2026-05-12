<!-- purpose: 项目简介与导航 -->

# skill-station

Local-first GUI to manage [agentskills.io](https://agentskills.io) skills (the `SKILL.md` directory format) and deliver them to multiple AI clients on one machine — Claude Code, Claude Desktop, Codex, Gemini CLI, OpenCode, Hermes.

> Status: Phase 1 + Phase 2 closed (functional + visual polish + zh/en i18n + responsive) · reconcile **Stage 1** shipped (read-only multi-source scan + home-page banner).

- Backend: FastAPI on `http://127.0.0.1:7321` (port-probe 7321→7330)
- Frontend: Next.js 15 on `http://localhost:3000`
- Default vault path: `~/skills-vault/` (overridable via `~/.skill-station/config.json` or env)

## Install

```bash
# backend (python 3.12+)
cd backend
pip install -e .

# frontend
cd ../frontend
npm install
```

## Quick start

**Terminal 1 — backend (mock mode, writes to `/tmp` instead of real client dirs)**:
```bash
export SKS_MOCK_TARGETS_DIR=/tmp/sks-test-targets
sks ui --no-browser
```

**Terminal 2 — frontend**:
```bash
cd frontend && npm run dev
```

Open `http://localhost:3000`. To switch to **real mode** (deliver to real `~/.claude/skills/` etc.), simply start the backend **without** `SKS_MOCK_TARGETS_DIR`. The `/clients` page will surface any top-level symlink resolutions so you know the actual write target.

## CLI

```
sks init           initialize vault directory
sks list           list all skills under own/ and community/
sks detect         probe installed AI clients on this machine
sks scan-clients   scan each client's existing skill directories
sks enable <name> [--clients claude,codex,...] [--conflict backup_and_overwrite|skip]
sks disable <name> [--clients ...]
sks resync <name>
sks manifest       print enabled.json
sks ui             launch backend + open browser
```

## Repository layout

```
skill-station/
├── backend/skill_station/       # FastAPI + business logic
│   ├── config / scanner / manifest / runtime / detect / ide_targets
│   ├── deliver/ (base / symlink / copy)
│   ├── ops / api / main / cli / reconcile
├── frontend/                    # Next.js 15 + Tailwind 4 + shadcn/ui + self-built i18n
│   └── src/{app, components, lib, messages}
└── docs/                        # design & validation
    ├── env.md / modules.md / ui.md
    ├── plan/0512-1300-architecture-v0.2.md     # top-level architecture
    ├── plan/0512-1430-reconcile-design.md      # reconcile 12-case design
    ├── design-decisions/0512-minimalism.md
    ├── audit/0512-1130-skill-mechanism-validation.md
    └── research/0512-1150-cross-platform.md
```

## Key design points

- **SSOT = manifest model**: `<vault>/enabled.json` records user intent + delivery config; `enabled/` is a per-machine artifact and is `.gitignore`'d in the vault repo.
- **Precheck before delivery**: if the target path already holds non-empty content from another source, the backend never silently overwrites — it returns a structured `conflicts: [...]` payload for the UI to surface `backup_and_overwrite` / `skip` / `abort`.
- **Canonical path resolution**: every IDE target top-level path is `Path.resolve()`-ed before delivery so that, e.g., `~/.claude/skills` being a symlink shows the real target in the UI.
- **Codex dual-write**: delivers to both `~/.codex/skills/` and `~/.agents/skills/` for CC Switch legacy + Codex official compatibility.
- **OpenCode no separate delivery**: reads `~/.claude/skills/` as fallback; the UI marks the directory as shared.
- **Reconcile Stage 1** (current): read-only scan + banner classifies every skill into 12 cases (`V × C × M × same/diff hash`); mutating operations (`adopt`, `import`, drift fix) deferred to Stage 2/3.

## Roadmap

- **Stage 2** — reconcile workbench: `POST /api/reconcile/adopt|import` + `origin` field in manifest (`user_enable` / `adopted` / `imported`) for SSOT traceability
- **Stage 3** — diff UI + drift / path-shift auto-fix
- `git_ops`: install community skill repos via UI
- Linux docker E2E verification
- Dark mode, markdown syntax highlight, manifest JSON tree
- Auto-activation hint after detecting a new client

## Known limitations

- Claude Code `/skills` command has a [symlink discovery race](https://github.com/anthropics/claude-code/issues/14836) ([related #25367](https://github.com/anthropics/claude-code/issues/25367)) that briefly shows "Unknown skill" on first listing when the top-level path is a symlink. Functionality is unaffected; `/settings` page explains this.
- Windows is `experimental` (uses `CopyBackend` fallback, not E2E tested).

## License

MIT — see [LICENSE](./LICENSE).
