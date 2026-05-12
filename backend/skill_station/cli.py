from __future__ import annotations
import argparse
import json
import sys

from .config import Config
from .scanner import scan_vault, scan_dir, find_duplicates
from .detect import detect_all, installed
from . import manifest as mf


def _print_kv(d: dict, indent: int = 0) -> None:
    pad = "  " * indent
    for k, v in d.items():
        if isinstance(v, dict):
            print(f"{pad}{k}:")
            _print_kv(v, indent + 1)
        elif isinstance(v, list) and v and isinstance(v[0], dict):
            print(f"{pad}{k}:")
            for item in v:
                _print_kv(item, indent + 1)
                print()
        else:
            print(f"{pad}{k}: {v}")


def cmd_init(_args, cfg: Config) -> int:
    from .ops import init_vault
    r = init_vault(cfg)
    print(f"Vault: {r['vault']}")
    if r["created"]:
        for c in r["created"]:
            print(f"  + {c}")
    else:
        print("  (already initialized)")
    return 0


def cmd_list(_args, cfg: Config) -> int:
    print(f"Vault: {cfg.vault_path}")
    if not cfg.vault_path.exists():
        print("  (not initialized — run `sks init`)")
        return 0

    v = scan_vault(cfg.vault_path)
    m = mf.load(cfg.vault_path)
    enabled = m.get("skills", {})

    def _mark(name: str) -> str:
        return "[E]" if name in enabled else "[ ]"

    def _print(label: str, skills):
        print(f"\n{label} ({len(skills)}):")
        for s in skills:
            warn = " ⚠" if not s.validation.valid else ""
            desc = (s.description or "").splitlines()[0][:70] if s.description else ""
            print(f"  {_mark(s.name)} {s.name}{warn}  — {desc}")

    _print("OWN", v["own"])
    _print("COMMUNITY", v["community"])

    dups = find_duplicates(v["own"] + v["community"])
    if dups:
        print("\nDUPLICATES:")
        for name, skills in dups.items():
            print(f"  {name}: {len(skills)} occurrences")
            for s in skills:
                print(f"    - {s.source}: {s.path}")
    return 0


def cmd_detect(_args, _cfg: Config) -> int:
    statuses = detect_all()
    for s in statuses:
        flag = "✓" if installed(s) else "✗"
        bits = []
        if s.cli_installed:
            bits.append(f"CLI={s.cli_path}")
        if s.app_installed:
            bits.append("App=yes")
        if not bits:
            bits.append("not installed")
        line = f"  {flag} {s.name:9}  {' | '.join(bits)}"
        if s.notes:
            line += f"   ({s.notes})"
        print(line)
        for d, c in zip(s.skill_dirs, s.skill_dirs_canonical):
            arrow = "" if d == c else f"  →  {c}"
            print(f"      target: {d}{arrow}")
    return 0


def cmd_scan_clients(_args, _cfg: Config) -> int:
    statuses = detect_all()
    any_shown = False
    for s in statuses:
        if not installed(s):
            continue
        any_shown = True
        print(f"\n{s.name}:")
        for d in s.skill_dirs_canonical:
            skills = scan_dir(d, source_tag=s.name)
            print(f"  {d}")
            print(f"    -> {len(skills)} skill(s)")
            for sk in skills:
                warn = " ⚠" if not sk.validation.valid else ""
                desc = (sk.description or "").splitlines()[0][:60] if sk.description else ""
                print(f"      - {sk.name}{warn}  — {desc}")
    if not any_shown:
        print("(no clients detected)")
    return 0


def cmd_enable(args, cfg: Config) -> int:
    from .ops import enable_skill
    clients = [c.strip() for c in (args.clients or "claude").split(",") if c.strip()]
    r = enable_skill(cfg, args.name, clients, args.conflict)
    if r.get("ok"):
        print(f"✓ enabled '{args.name}'")
        for p in r.get("propagated", []):
            print(f"  → {p['client']}: {p['path']}")
        return 0
    if r.get("conflicts"):
        print(f"⚠ enable blocked by {len(r['conflicts'])} conflict(s):")
        for c in r["conflicts"]:
            print(f"  - {c['client']:8}  {c['target_path']}")
            print(f"      existing {c['existing_kind']}: {c['summary']}")
        print("\nresolve with --conflict backup_and_overwrite | skip")
        return 1
    print(f"✗ {r.get('error', 'unknown error')}")
    return 1


def cmd_disable(args, cfg: Config) -> int:
    from .ops import disable_skill
    clients = (
        [c.strip() for c in args.clients.split(",") if c.strip()]
        if args.clients
        else None
    )
    r = disable_skill(cfg, args.name, clients)
    if not r.get("ok"):
        print(f"✗ {r.get('error')}")
        return 1
    print(f"✓ disabled '{args.name}'" + (f" (clients: {clients})" if clients else ""))
    for p in r.get("removed", []):
        print(f"  - removed: {p}")
    return 0


def cmd_resync(args, cfg: Config) -> int:
    from .ops import resync_skill
    r = resync_skill(cfg, args.name)
    print(json.dumps(r, indent=2, ensure_ascii=False))
    return 0 if r.get("ok") else 1


def cmd_manifest(_args, cfg: Config) -> int:
    m = mf.load(cfg.vault_path)
    print(json.dumps(m, indent=2, ensure_ascii=False))
    return 0


def cmd_ui(args, _cfg: Config) -> int:
    from .main import serve
    return serve(open_browser=not args.no_browser)


def main() -> int:
    p = argparse.ArgumentParser(prog="sks", description="skill-station CLI")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("init", help="initialize vault (creates dirs + .gitignore + enabled.json)")
    sub.add_parser("list", help="list skills in vault (own + community)")
    sub.add_parser("detect", help="detect installed AI clients")
    sub.add_parser("scan-clients", help="scan each installed client's skill dir")
    sub.add_parser("manifest", help="print enabled.json")

    e = sub.add_parser("enable", help="enable a skill and deliver to clients")
    e.add_argument("name")
    e.add_argument("--clients", help="comma-separated; default: claude")
    e.add_argument(
        "--conflict",
        choices=["backup_and_overwrite", "skip"],
        default=None,
        help="how to resolve target conflicts",
    )

    d = sub.add_parser("disable", help="disable a skill (or only some clients)")
    d.add_argument("name")
    d.add_argument("--clients", help="comma-separated; default: all")

    r = sub.add_parser("resync", help="rebuild enabled/<name> from source + re-deliver")
    r.add_argument("name")

    u = sub.add_parser("ui", help="start backend (FastAPI) and open browser")
    u.add_argument("--no-browser", action="store_true", help="don't auto-open browser")

    args = p.parse_args()
    cfg = Config.load()

    handlers = {
        "init": cmd_init,
        "list": cmd_list,
        "detect": cmd_detect,
        "scan-clients": cmd_scan_clients,
        "enable": cmd_enable,
        "disable": cmd_disable,
        "resync": cmd_resync,
        "manifest": cmd_manifest,
        "ui": cmd_ui,
    }
    return handlers[args.cmd](args, cfg)


if __name__ == "__main__":
    sys.exit(main())
