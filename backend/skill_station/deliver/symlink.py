from __future__ import annotations
import os
from pathlib import Path
from .base import ConflictInfo, hash_dir


class SymlinkBackend:
    name = "symlink"

    def precheck(self, src: Path, dst: Path) -> ConflictInfo | None:
        if not dst.exists() and not dst.is_symlink():
            return None
        if dst.is_symlink():
            try:
                link_target = Path(os.readlink(dst))
                if not link_target.is_absolute():
                    link_target = dst.parent / link_target
                if link_target.resolve() == src.resolve():
                    return ConflictInfo("equivalent", dst, None, "already symlinked to src")
                return ConflictInfo("symlink", dst, None, f"symlink → {link_target}")
            except OSError as e:
                return ConflictInfo("symlink", dst, None, f"broken symlink: {e}")
        if dst.is_dir():
            return ConflictInfo("directory", dst, hash_dir(dst), "existing directory at target")
        return ConflictInfo("file", dst, hash_dir(dst), "existing file at target")

    def deliver(self, src: Path, dst: Path) -> None:
        dst.parent.mkdir(parents=True, exist_ok=True)
        os.symlink(src, dst)

    def remove(self, dst: Path) -> None:
        import shutil
        if dst.is_symlink():
            dst.unlink()
        elif dst.is_dir():
            shutil.rmtree(dst)
        elif dst.exists():
            dst.unlink()
