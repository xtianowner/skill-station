from __future__ import annotations
from dataclasses import dataclass, field
from pathlib import Path
import yaml


CODEX_SYSTEM_MARKER = ".codex-system-skills.marker"


@dataclass
class Validation:
    valid: bool = True
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


@dataclass
class SkillMeta:
    name: str
    dir_name: str
    path: Path
    description: str | None
    frontmatter: dict
    body: str
    validation: Validation
    source: str = ""  # "own" | "community/<repo>" | "<client>"


def parse_skill_md(skill_dir: Path) -> SkillMeta | None:
    md = skill_dir / "SKILL.md"
    if not md.exists():
        return None

    text = md.read_text(encoding="utf-8", errors="replace")
    fm, body = _split_frontmatter(text)
    name = fm.get("name", skill_dir.name)
    description = fm.get("description")

    v = Validation()
    if name != skill_dir.name:
        v.valid = False
        v.errors.append(f"frontmatter.name '{name}' != dirname '{skill_dir.name}'")
    if not description:
        v.warnings.append("missing description (agentskills.io recommends it)")
    if isinstance(name, str) and not _valid_name(name):
        v.warnings.append(f"name '{name}' should be lowercase alphanumeric + hyphens")

    return SkillMeta(
        name=name,
        dir_name=skill_dir.name,
        path=skill_dir,
        description=description if isinstance(description, str) else None,
        frontmatter=fm,
        body=body,
        validation=v,
    )


def _split_frontmatter(text: str) -> tuple[dict, str]:
    if not text.startswith("---"):
        return {}, text
    parts = text.split("---", 2)
    if len(parts) < 3:
        return {}, text
    try:
        fm = yaml.safe_load(parts[1]) or {}
    except yaml.YAMLError:
        fm = {}
    if not isinstance(fm, dict):
        fm = {}
    body = parts[2].lstrip("\n")
    return fm, body


def _valid_name(name: str) -> bool:
    import re
    return bool(re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name))


def scan_dir(root: Path, source_tag: str = "") -> list[SkillMeta]:
    """Scan one level under root for skill dirs (<dir>/SKILL.md).
    Skips hidden dirs (e.g. .system) and dirs containing the Codex system marker."""
    out: list[SkillMeta] = []
    if not root.exists() or not root.is_dir():
        return out
    if (root / CODEX_SYSTEM_MARKER).exists():
        return out
    for child in sorted(root.iterdir()):
        if not child.is_dir() or child.name.startswith("."):
            continue
        skill = parse_skill_md(child)
        if skill:
            skill.source = source_tag
            out.append(skill)
    return out


def scan_vault(vault_path: Path) -> dict[str, list[SkillMeta]]:
    own = scan_dir(vault_path / "own", source_tag="own")
    community: list[SkillMeta] = []
    cdir = vault_path / "community"
    if cdir.exists():
        for repo in sorted(cdir.iterdir()):
            if repo.is_dir() and not repo.name.startswith("."):
                community.extend(scan_dir(repo, source_tag=f"community/{repo.name}"))
    return {"own": own, "community": community}


def find_duplicates(skills: list[SkillMeta]) -> dict[str, list[SkillMeta]]:
    by_name: dict[str, list[SkillMeta]] = {}
    for s in skills:
        by_name.setdefault(s.name, []).append(s)
    return {n: ss for n, ss in by_name.items() if len(ss) > 1}
