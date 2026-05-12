from __future__ import annotations
from typing import Any

from fastapi import Body, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from . import manifest as mf
from . import ops
from . import reconcile as rc
from .config import Config
from .detect import detect_all
from .scanner import (
    SkillMeta,
    find_duplicates,
    parse_skill_md,
    scan_vault,
)


app = FastAPI(title="skill-station", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_cfg = Config.load()


def _skill_dict(s: SkillMeta, enabled_map: dict) -> dict:
    return {
        "name": s.name,
        "dir_name": s.dir_name,
        "path": str(s.path),
        "description": s.description,
        "source": s.source,
        "validation": {
            "valid": s.validation.valid,
            "errors": s.validation.errors,
            "warnings": s.validation.warnings,
        },
        "enabled": s.name in enabled_map,
        "manifest_entry": enabled_map.get(s.name),
    }


@app.get("/api/runtime")
def get_runtime() -> dict[str, Any]:
    return {
        "vault_path": str(_cfg.vault_path),
        "vault_exists": _cfg.vault_path.exists(),
        "version": "0.1.0",
    }


@app.post("/api/init")
def post_init() -> dict[str, Any]:
    return ops.init_vault(_cfg)


@app.get("/api/skills")
def list_skills() -> dict[str, Any]:
    if not _cfg.vault_path.exists():
        return {
            "vault_exists": False,
            "own": [],
            "community": [],
            "duplicates": {},
        }
    v = scan_vault(_cfg.vault_path)
    m = mf.load(_cfg.vault_path)
    enabled = m.get("skills", {})
    own = [_skill_dict(s, enabled) for s in v["own"]]
    community = [_skill_dict(s, enabled) for s in v["community"]]
    dups = find_duplicates(v["own"] + v["community"])
    return {
        "vault_exists": True,
        "own": own,
        "community": community,
        "duplicates": {
            name: [s.source for s in ss] for name, ss in dups.items()
        },
    }


@app.get("/api/skills/{name}")
def get_skill(name: str) -> dict[str, Any]:
    if not _cfg.vault_path.exists():
        raise HTTPException(404, "vault not initialized")
    found = ops._find_source(_cfg.vault_path, name)
    if not found:
        raise HTTPException(404, f"skill '{name}' not found")
    src, source_tag = found
    skill = parse_skill_md(src)
    if skill is None:
        raise HTTPException(404, "SKILL.md missing")
    m = mf.load(_cfg.vault_path)
    return {
        "name": skill.name,
        "dir_name": skill.dir_name,
        "path": str(skill.path),
        "source": source_tag,
        "description": skill.description,
        "frontmatter": skill.frontmatter,
        "body": skill.body,
        "validation": {
            "valid": skill.validation.valid,
            "errors": skill.validation.errors,
            "warnings": skill.validation.warnings,
        },
        "enabled": skill.name in m.get("skills", {}),
        "manifest_entry": m.get("skills", {}).get(skill.name),
    }


class EnableReq(BaseModel):
    clients: list[str] = ["claude"]
    conflict_resolution: str | None = None


@app.post("/api/skills/{name}/enable")
def post_enable(name: str, req: EnableReq) -> dict[str, Any]:
    return ops.enable_skill(_cfg, name, req.clients, req.conflict_resolution)


class DisableReq(BaseModel):
    clients: list[str] | None = None


@app.post("/api/skills/{name}/disable")
def post_disable(
    name: str, req: DisableReq | None = Body(default=None)
) -> dict[str, Any]:
    clients = req.clients if req else None
    return ops.disable_skill(_cfg, name, clients)


@app.post("/api/skills/{name}/resync")
def post_resync(name: str) -> dict[str, Any]:
    return ops.resync_skill(_cfg, name)


@app.get("/api/clients")
def list_clients() -> list[dict[str, Any]]:
    statuses = detect_all()
    return [
        {
            "name": s.name,
            "cli_installed": s.cli_installed,
            "cli_path": s.cli_path,
            "app_installed": s.app_installed,
            "skill_dirs": [str(d) for d in s.skill_dirs],
            "skill_dirs_canonical": [str(d) for d in s.skill_dirs_canonical],
            "notes": s.notes,
            "installed": s.cli_installed or s.app_installed,
        }
        for s in statuses
    ]


@app.get("/api/manifest")
def get_manifest() -> dict[str, Any]:
    if not _cfg.vault_path.exists():
        return mf.empty_manifest()
    return mf.load(_cfg.vault_path)


@app.get("/api/reconcile/scan")
def get_reconcile_scan() -> dict[str, Any]:
    return rc.scan(_cfg)
