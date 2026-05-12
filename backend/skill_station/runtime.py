from __future__ import annotations
import json
import os
import socket
from contextlib import closing
from pathlib import Path


RUNTIME_DIR = Path.home() / ".skill-station"
RUNTIME_FILE = RUNTIME_DIR / "runtime.json"
LOCK_FILE = RUNTIME_DIR / "instance.lock"


def probe_port(start: int = 7321, count: int = 10) -> int:
    for p in range(start, start + count):
        if _port_free(p):
            return p
    raise RuntimeError(f"no free port in [{start}, {start + count - 1}]")


def _port_free(port: int) -> bool:
    with closing(socket.socket(socket.AF_INET, socket.SOCK_STREAM)) as s:
        try:
            s.bind(("127.0.0.1", port))
            return True
        except OSError:
            return False


def write_runtime(port: int, vault_path: Path) -> None:
    RUNTIME_DIR.mkdir(exist_ok=True)
    RUNTIME_FILE.write_text(
        json.dumps(
            {"port": port, "pid": os.getpid(), "vault_path": str(vault_path)},
            indent=2,
        ),
        encoding="utf-8",
    )


def acquire_lock() -> bool:
    RUNTIME_DIR.mkdir(exist_ok=True)
    if LOCK_FILE.exists():
        try:
            pid = int(LOCK_FILE.read_text().strip())
            os.kill(pid, 0)
            return False
        except (ValueError, OSError):
            pass
    LOCK_FILE.write_text(str(os.getpid()))
    return True


def release_lock() -> None:
    if LOCK_FILE.exists():
        try:
            LOCK_FILE.unlink()
        except OSError:
            pass
