from __future__ import annotations
import os
import sys
from dataclasses import dataclass, field
from pathlib import Path


@dataclass
class IdeTarget:
    name: str
    skill_dirs: list[Path]
    cli_binary: str | None = None
    app_bundle: str | None = None
    notes: str = ""


MOCK_ENV_VAR = "SKS_MOCK_TARGETS_DIR"
CLIENT_NAMES = ["claude", "codex", "gemini", "hermes", "opencode"]


def get_ide_targets() -> dict[str, IdeTarget]:
    mock = os.environ.get(MOCK_ENV_VAR)
    if mock:
        root = Path(mock).expanduser()
        return {
            n: IdeTarget(
                name=n,
                skill_dirs=[root / n / "skills"],
                cli_binary=None,
                app_bundle=None,
                notes=f"MOCK target under {root}",
            )
            for n in CLIENT_NAMES
        }

    home = Path.home()
    is_win = sys.platform == "win32"
    is_mac = sys.platform == "darwin"

    if is_win:
        local_app = home / "AppData" / "Local"
        return {
            "claude": IdeTarget("claude", [home / ".claude" / "skills"], "claude"),
            "codex": IdeTarget(
                "codex",
                [home / ".codex" / "skills", home / ".agents" / "skills"],
                "codex",
                notes="dual-write: cc-switch legacy + official",
            ),
            "gemini": IdeTarget("gemini", [home / ".gemini" / "skills"], "gemini"),
            "hermes": IdeTarget("hermes", [local_app / "hermes" / "skills"], "hermes"),
            "opencode": IdeTarget(
                "opencode",
                [home / ".claude" / "skills"],
                "opencode",
                notes="shares Claude Code dir (fallback read)",
            ),
        }

    return {
        "claude": IdeTarget(
            "claude",
            [home / ".claude" / "skills"],
            "claude",
            "/Applications/Claude.app" if is_mac else None,
            "Claude Code CLI + Claude Desktop share this dir",
        ),
        "codex": IdeTarget(
            "codex",
            [home / ".codex" / "skills", home / ".agents" / "skills"],
            "codex",
            "/Applications/Codex.app" if is_mac else None,
            "dual-write: cc-switch legacy + official agentskills path",
        ),
        "gemini": IdeTarget(
            "gemini",
            [home / ".gemini" / "skills"],
            "gemini",
        ),
        "hermes": IdeTarget(
            "hermes",
            [home / ".hermes" / "skills"],
            "hermes",
        ),
        "opencode": IdeTarget(
            "opencode",
            [home / ".claude" / "skills"],
            "opencode",
            notes="shares Claude Code dir (fallback read)",
        ),
    }


def resolve_canonical(p: Path) -> Path:
    """Resolve a path through any symlinks in its ancestors, even if the leaf
    itself does not yet exist."""
    if p.exists():
        return p.resolve()
    parent = p.parent.resolve() if p.parent.exists() else p.parent
    return parent / p.name
