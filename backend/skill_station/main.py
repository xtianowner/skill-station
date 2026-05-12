from __future__ import annotations
import signal
import sys
import webbrowser

import uvicorn

from .config import Config
from .runtime import (
    RUNTIME_FILE,
    acquire_lock,
    probe_port,
    release_lock,
    write_runtime,
)


def serve(port: int | None = None, open_browser: bool = True) -> int:
    if not acquire_lock():
        print("Another skill-station instance appears to be running.")
        print(f"  Lock / runtime info: {RUNTIME_FILE}")
        return 1

    cfg = Config.load()
    actual_port = port or probe_port(7321, 10)
    write_runtime(actual_port, cfg.vault_path)

    def _cleanup(*_args: object) -> None:
        release_lock()
        sys.exit(0)

    signal.signal(signal.SIGINT, _cleanup)
    signal.signal(signal.SIGTERM, _cleanup)

    url = f"http://127.0.0.1:{actual_port}"
    print(f"skill-station listening on {url}")
    print(f"  vault: {cfg.vault_path}")

    if open_browser:
        try:
            webbrowser.open(url)
        except Exception:
            pass

    try:
        uvicorn.run(
            "skill_station.api:app",
            host="127.0.0.1",
            port=actual_port,
            log_level="info",
        )
    finally:
        release_lock()

    return 0


if __name__ == "__main__":
    sys.exit(serve())
