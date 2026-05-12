from __future__ import annotations
import shutil
from pathlib import Path
from .base import ConflictInfo, hash_dir


class CopyBackend:
    name = "copy"

    def precheck(self, src: Path, dst: Path) -> ConflictInfo | None:
        if not dst.exists() and not dst.is_symlink():
            return None
        if dst.is_dir() and not dst.is_symlink():
            h_dst = hash_dir(dst)
            h_src = hash_dir(src)
            if h_dst == h_src and h_dst:
                return ConflictInfo("equivalent", dst, h_dst, "identical content")
            return ConflictInfo("directory", dst, h_dst, "existing directory differs from src")
        if dst.is_symlink():
            return ConflictInfo("symlink", dst, None, "existing symlink at target")
        return ConflictInfo("file", dst, hash_dir(dst), "existing file at target")

    def deliver(self, src: Path, dst: Path) -> None:
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(src, dst, symlinks=True)

    def remove(self, dst: Path) -> None:
        if dst.is_symlink():
            dst.unlink()
        elif dst.is_dir():
            shutil.rmtree(dst)
        elif dst.exists():
            dst.unlink()
