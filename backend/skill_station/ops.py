from __future__ import annotations
import shutil
from datetime import datetime
from pathlib import Path

from .config import Config
from . import manifest as mf
from .scanner import parse_skill_md
from .ide_targets import get_ide_targets, resolve_canonical
from .deliver import SymlinkBackend, CopyBackend, DeliveryBackend, ConflictInfo


VAULT_GITIGNORE_LINES = ["enabled/", "ARCHIVED/", ".DS_Store", "__pycache__/"]


def init_vault(cfg: Config) -> dict:
    v = cfg.vault_path
    created: list[str] = []
    for sub in ("own", "community", "enabled", "ARCHIVED"):
        d = v / sub
        if not d.exists():
            d.mkdir(parents=True)
            created.append(sub + "/")

    gi = v / ".gitignore"
    if not gi.exists():
        gi.write_text("\n".join(VAULT_GITIGNORE_LINES) + "\n")
        created.append(".gitignore")

    ej = v / "enabled.json"
    if not ej.exists():
        mf.save(v, mf.empty_manifest())
        created.append("enabled.json")

    return {"vault": str(v), "created": created}


def _find_source(vault: Path, name: str) -> tuple[Path, str] | None:
    own = vault / "own" / name
    if (own / "SKILL.md").exists():
        return (own, "own")
    cdir = vault / "community"
    if cdir.is_dir():
        for repo in sorted(cdir.iterdir()):
            if not repo.is_dir() or repo.name.startswith("."):
                continue
            direct = repo / name
            if (direct / "SKILL.md").exists():
                return (direct, f"community/{repo.name}")
            for sub in repo.iterdir():
                if sub.is_dir() and not sub.name.startswith("."):
                    p = sub / name
                    if (p / "SKILL.md").exists():
                        return (p, f"community/{repo.name}/{sub.name}")
    return None


def _rebuild_enabled(vault: Path, name: str, src: Path) -> Path:
    enabled = vault / "enabled" / name
    if enabled.exists() or enabled.is_symlink():
        if enabled.is_symlink():
            enabled.unlink()
        else:
            shutil.rmtree(enabled)
    enabled.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(src, enabled, symlinks=True)
    return enabled


def _pick_backend(mode: str) -> DeliveryBackend:
    return SymlinkBackend() if mode == "symlink" else CopyBackend()


def _now_iso() -> str:
    return datetime.now().astimezone().isoformat(timespec="seconds")


def _backup_target(cfg: Config, dst: Path) -> Path | None:
    if not (dst.exists() or dst.is_symlink()):
        return None
    ts = datetime.now().strftime("%m%d-%H%M%S")
    backup_root = cfg.vault_path / "ARCHIVED" / f"{ts}-deliver-backup"
    rel = str(dst).lstrip("/")
    bdst = backup_root / rel
    bdst.parent.mkdir(parents=True, exist_ok=True)
    try:
        if dst.is_symlink():
            (bdst.parent / (bdst.name + ".symlink.txt")).write_text(
                f"{dst} -> {Path.readlink(dst) if hasattr(Path, 'readlink') else __import__('os').readlink(dst)}\n"
            )
        elif dst.is_dir():
            shutil.copytree(dst, bdst, symlinks=True)
        else:
            shutil.copy2(dst, bdst, follow_symlinks=False)
    except OSError as e:
        return None
    return bdst


def enable_skill(
    cfg: Config,
    name: str,
    target_clients: list[str],
    conflict_resolution: str | None = None,
) -> dict:
    found = _find_source(cfg.vault_path, name)
    if not found:
        return {"ok": False, "error": f"skill '{name}' not found in own/ or community/"}
    src, source_tag = found

    skill = parse_skill_md(src)
    if not skill or not skill.validation.valid:
        errs = skill.validation.errors if skill else ["SKILL.md missing"]
        return {"ok": False, "error": f"invalid skill: {errs}"}

    enabled_dir = _rebuild_enabled(cfg.vault_path, name, src)

    m = mf.load(cfg.vault_path)
    entry = m["skills"].get(name, {})
    entry.update({
        "source": f"{source_tag}/{name}",
        "target_clients": target_clients,
        "backend_mode": entry.get("backend_mode", m["settings"]["default_backend"]),
        "enabled_at": entry.get("enabled_at", _now_iso()),
    })

    backend = _pick_backend(entry["backend_mode"])
    targets = get_ide_targets()
    conflicts: list[dict] = []
    propagated: list[dict] = []
    last_delivery = entry.get("last_delivery", {})

    for client in target_clients:
        if client == "opencode":
            continue
        if client not in targets:
            continue
        client_results: list[dict] = []
        for parent_dir in targets[client].skill_dirs:
            dst_raw = parent_dir / name
            dst_canonical = resolve_canonical(dst_raw)

            # precheck uses raw path so SymlinkBackend can see symlink state
            conflict = backend.precheck(enabled_dir, dst_raw)

            def _record(status: str, **extra: object) -> dict:
                return {
                    "path": str(dst_raw),
                    "canonical_target": str(dst_canonical),
                    "status": status,
                    "ts": _now_iso(),
                    **extra,
                }

            if conflict and conflict.kind == "equivalent":
                client_results.append(_record("ok", note="already in place"))
                propagated.append({"client": client, "path": str(dst_raw)})
                continue

            if conflict:
                if conflict_resolution == "backup_and_overwrite":
                    _backup_target(cfg, dst_raw)
                    try:
                        backend.remove(dst_raw)
                    except Exception as e:
                        client_results.append(_record("error", error=f"remove failed: {e}"))
                        continue
                elif conflict_resolution == "skip":
                    client_results.append(_record("skipped", reason=conflict.summary))
                    continue
                else:
                    conflicts.append({
                        "client": client,
                        "target_path": str(dst_raw),
                        "canonical_target": str(dst_canonical),
                        "existing_kind": conflict.kind,
                        "summary": conflict.summary,
                    })
                    continue

            try:
                backend.deliver(enabled_dir, dst_raw)
                client_results.append(_record("ok"))
                propagated.append({"client": client, "path": str(dst_raw)})
            except Exception as e:
                client_results.append(_record("error", error=str(e)))

        if client_results:
            last_delivery[client] = client_results

    entry["last_delivery"] = last_delivery
    m["skills"][name] = entry
    mf.save(cfg.vault_path, m)

    return {
        "ok": len(conflicts) == 0,
        "conflicts": conflicts,
        "propagated": propagated,
    }


def disable_skill(
    cfg: Config, name: str, clients: list[str] | None = None
) -> dict:
    m = mf.load(cfg.vault_path)
    if name not in m["skills"]:
        return {"ok": False, "error": f"'{name}' not enabled"}

    entry = m["skills"][name]
    backend = _pick_backend(entry.get("backend_mode", "symlink"))

    removed: list[str] = []
    last = entry.get("last_delivery", {})
    for client in list(last.keys()):
        if clients is not None and client not in clients:
            continue
        for r in last[client]:
            p = Path(r["path"])
            if p.exists() or p.is_symlink():
                try:
                    backend.remove(p)
                    removed.append(str(p))
                except Exception:
                    pass
        if clients is not None:
            last.pop(client, None)

    if clients is None:
        enabled_dir = cfg.vault_path / "enabled" / name
        if enabled_dir.exists() or enabled_dir.is_symlink():
            try:
                if enabled_dir.is_symlink():
                    enabled_dir.unlink()
                else:
                    shutil.rmtree(enabled_dir)
            except OSError:
                pass
        m["skills"].pop(name, None)
    else:
        entry["target_clients"] = [c for c in entry["target_clients"] if c not in clients]
        entry["last_delivery"] = last

    mf.save(cfg.vault_path, m)
    return {"ok": True, "removed": removed}


def resync_skill(cfg: Config, name: str) -> dict:
    m = mf.load(cfg.vault_path)
    if name not in m["skills"]:
        return {"ok": False, "error": f"'{name}' not enabled"}
    target_clients = m["skills"][name]["target_clients"]
    disable_skill(cfg, name, clients=list(target_clients))
    return enable_skill(cfg, name, target_clients)
