from __future__ import annotations
import shutil
import sys
from dataclasses import dataclass
from pathlib import Path

from .ide_targets import get_ide_targets, resolve_canonical


@dataclass
class ClientStatus:
    name: str
    cli_installed: bool
    cli_path: str | None
    app_installed: bool
    skill_dirs: list[Path]
    skill_dirs_canonical: list[Path]
    notes: str


def detect_all() -> list[ClientStatus]:
    results: list[ClientStatus] = []
    for name, target in get_ide_targets().items():
        cli_path = (
            shutil.which(target.cli_binary) if target.cli_binary else None
        )
        app_installed = False
        if target.app_bundle and sys.platform == "darwin":
            app_installed = Path(target.app_bundle).exists()
        results.append(
            ClientStatus(
                name=name,
                cli_installed=bool(cli_path),
                cli_path=cli_path,
                app_installed=app_installed,
                skill_dirs=list(target.skill_dirs),
                skill_dirs_canonical=[resolve_canonical(d) for d in target.skill_dirs],
                notes=target.notes,
            )
        )
    return results


def installed(status: ClientStatus) -> bool:
    return status.cli_installed or status.app_installed
