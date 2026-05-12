"""Stage 1 reconcile: scan and classify (vault × client × manifest) state.

No side effects: this module ONLY reads filesystem and manifest. It does not
write any file or mutate manifest. All mutations live in ops.py and require
explicit user-triggered actions (Stage 2+).
"""
from __future__ import annotations
from dataclasses import asdict, dataclass, field
from pathlib import Path

from .config import Config
from .deliver.base import hash_dir
from .detect import detect_all
from .ide_targets import get_ide_targets, resolve_canonical
from .manifest import load as load_manifest
from .scanner import SkillMeta, scan_dir, scan_vault


@dataclass
class ClientPresence:
    client: str
    dir: str
    path: str
    hash: str
    matches_vault_hash: bool


@dataclass
class ReconcileItem:
    name: str
    case: int
    summary: str
    in_vault: bool
    vault_source: str | None
    vault_hash: str | None
    in_manifest: bool
    manifest_target_clients: list[str] = field(default_factory=list)
    presences: list[ClientPresence] = field(default_factory=list)


def _shared_clients_map() -> dict[str, set[str]]:
    """For each client, set of *other* clients that share any of its canonical
    skill dirs. Used to suppress case 11 false positives when e.g. opencode
    fallback-reads claude's dir."""
    targets = get_ide_targets()
    canon_sets: dict[str, set[str]] = {
        n: {str(resolve_canonical(d)) for d in t.skill_dirs}
        for n, t in targets.items()
    }
    out: dict[str, set[str]] = {n: set() for n in targets}
    for a in canon_sets:
        for b in canon_sets:
            if a != b and canon_sets[a] & canon_sets[b]:
                out[a].add(b)
    return out


def _classify(
    name: str,
    in_v: bool,
    in_c: bool,
    in_m: bool,
    presences: list[ClientPresence],
    manifest_targets: list[str],
    is_dup: bool,
    shared_map: dict[str, set[str]],
) -> tuple[int, str]:
    if is_dup:
        return 12, "vault 中出现多个同名源（own / community 双源）"

    if not in_v and not in_c and not in_m:
        return 1, "无"
    if not in_v and in_c and not in_m:
        clients = sorted({p.client for p in presences})
        return 2, f"客户端独有（{', '.join(clients)}）"
    if in_v and in_c and not in_m:
        if all(p.matches_vault_hash for p in presences):
            return 3, "vault 与客户端同源，未在 manifest 登记"
        return 4, "vault 与客户端版本不同，待决议"
    if in_v and not in_c and in_m:
        return 5, "manifest 已登记但客户端目录未投递"
    if in_v and in_c and in_m:
        if all(p.matches_vault_hash for p in presences):
            present_clients = {p.client for p in presences}
            declared = set(manifest_targets)
            expanded = set(declared)
            for d in declared:
                expanded |= shared_map.get(d, set())
            extra = present_clients - expanded
            if extra:
                return 11, (
                    f"额外客户端存在同源副本（{', '.join(sorted(extra))}），"
                    "manifest 未声明"
                )
            return 6, "稳态"
        return 7, "manifest 已登记但与 vault 内容漂移"
    if not in_v and in_c and in_m:
        return 8, "manifest 登记的 vault 源已不存在"
    if not in_v and not in_c and in_m:
        return 9, "孤儿 manifest 条目"
    return 0, "未分类"


def scan(cfg: Config) -> dict:
    """Build reconcile plan. Returns dict with items, by_case, groups, counts."""
    vault_by_name: dict[str, SkillMeta] = {}
    vault_dups: set[str] = set()
    if cfg.vault_path.exists():
        v = scan_vault(cfg.vault_path)
        for s in v["own"] + v["community"]:
            if s.name in vault_by_name:
                vault_dups.add(s.name)
            else:
                vault_by_name[s.name] = s

    manifest = (
        load_manifest(cfg.vault_path)
        if cfg.vault_path.exists()
        else {"skills": {}}
    )
    enabled = manifest.get("skills", {})

    vault_hash_cache: dict[str, str] = {}

    def vault_hash(name: str) -> str | None:
        if name not in vault_by_name:
            return None
        if name not in vault_hash_cache:
            vault_hash_cache[name] = hash_dir(vault_by_name[name].path)
        return vault_hash_cache[name]

    client_presences: dict[str, list[ClientPresence]] = {}
    seen_canonical: set[str] = set()
    for cs in detect_all():
        for canonical in cs.skill_dirs_canonical:
            key = f"{cs.name}:{canonical}"
            if key in seen_canonical:
                continue
            seen_canonical.add(key)
            if not canonical.exists():
                continue
            for child in scan_dir(canonical, source_tag=cs.name):
                p = canonical / child.dir_name
                h = hash_dir(p)
                vh = vault_hash(child.name)
                client_presences.setdefault(child.name, []).append(
                    ClientPresence(
                        client=cs.name,
                        dir=str(canonical),
                        path=str(p),
                        hash=h,
                        matches_vault_hash=(vh is not None and h == vh),
                    )
                )

    all_names = (
        set(vault_by_name.keys())
        | set(client_presences.keys())
        | set(enabled.keys())
    )

    shared_map = _shared_clients_map()

    items: list[ReconcileItem] = []
    for name in sorted(all_names):
        in_v = name in vault_by_name
        in_c = name in client_presences
        in_m = name in enabled
        presences = client_presences.get(name, [])
        manifest_targets = (
            list(enabled[name].get("target_clients", [])) if in_m else []
        )
        case, summary = _classify(
            name, in_v, in_c, in_m, presences, manifest_targets,
            is_dup=(name in vault_dups),
            shared_map=shared_map,
        )
        items.append(
            ReconcileItem(
                name=name,
                case=case,
                summary=summary,
                in_vault=in_v,
                vault_source=vault_by_name[name].source if in_v else None,
                vault_hash=vault_hash(name),
                in_manifest=in_m,
                manifest_target_clients=manifest_targets,
                presences=presences,
            )
        )

    by_case: dict[int, list[dict]] = {}
    for it in items:
        by_case.setdefault(it.case, []).append(asdict(it))

    groups = {
        "stable": sum(1 for it in items if it.case == 6),
        "to_adopt": sum(1 for it in items if it.case == 3),
        "to_import": sum(1 for it in items if it.case == 2),
        "conflicts": sum(1 for it in items if it.case == 4),
        "pending_delivery": sum(1 for it in items if it.case == 5),
        "drifts": sum(1 for it in items if it.case == 7),
        "zombie_manifest": sum(1 for it in items if it.case == 8),
        "orphan_manifest": sum(1 for it in items if it.case == 9),
        "extra_client": sum(1 for it in items if it.case == 11),
        "double_source": sum(1 for it in items if it.case == 12),
    }
    needs_attention = sum(v for k, v in groups.items() if k != "stable")

    return {
        "items": [asdict(it) for it in items],
        "by_case": {str(k): v for k, v in by_case.items()},
        "groups": groups,
        "needs_attention": needs_attention,
        "total": len(items),
    }
