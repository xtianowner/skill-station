from __future__ import annotations
import hashlib
from dataclasses import dataclass
from pathlib import Path
from typing import Protocol


@dataclass
class ConflictInfo:
    kind: str  # "directory" | "symlink" | "file" | "equivalent"
    target: Path
    existing_hash: str | None
    summary: str


class DeliveryBackend(Protocol):
    name: str

    def precheck(self, src: Path, dst: Path) -> ConflictInfo | None: ...
    def deliver(self, src: Path, dst: Path) -> None: ...
    def remove(self, dst: Path) -> None: ...


def hash_dir(p: Path) -> str:
    if not p.exists():
        return ""
    if p.is_symlink():
        return f"symlink:{p.resolve()}"
    if p.is_file():
        return hashlib.sha256(p.read_bytes()).hexdigest()[:16]
    h = hashlib.sha256()
    for f in sorted(p.rglob("*")):
        if f.is_file() and not f.is_symlink():
            try:
                h.update(str(f.relative_to(p)).encode())
                h.update(f.read_bytes())
            except OSError:
                continue
    return h.hexdigest()[:16]
