from __future__ import annotations
import json
from datetime import datetime
from pathlib import Path


def _now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def empty_manifest() -> dict:
    return {
        "version": 1,
        "updated_at": _now_iso(),
        "skills": {},
        "settings": {"default_backend": "symlink", "ide_overrides": {}},
    }


def load(vault_path: Path) -> dict:
    p = vault_path / "enabled.json"
    if not p.exists():
        return empty_manifest()
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return empty_manifest()


def save(vault_path: Path, manifest: dict) -> None:
    manifest["updated_at"] = _now_iso()
    p = vault_path / "enabled.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )
