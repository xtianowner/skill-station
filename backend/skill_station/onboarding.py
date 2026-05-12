from __future__ import annotations
import json
from datetime import datetime
from pathlib import Path


ONBOARDING_FILE = Path.home() / ".skill-station" / "onboarding.json"


def _empty() -> dict:
    return {"completed": False, "completed_at": None, "skipped_steps": []}


def load() -> dict:
    if not ONBOARDING_FILE.exists():
        return _empty()
    try:
        data = json.loads(ONBOARDING_FILE.read_text(encoding="utf-8"))
        return {
            "completed": bool(data.get("completed", False)),
            "completed_at": data.get("completed_at"),
            "skipped_steps": list(data.get("skipped_steps", [])),
        }
    except (json.JSONDecodeError, OSError):
        return _empty()


def save(data: dict) -> None:
    ONBOARDING_FILE.parent.mkdir(exist_ok=True)
    ONBOARDING_FILE.write_text(
        json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8"
    )


def complete(skipped_steps: list[str]) -> dict:
    data = {
        "completed": True,
        "completed_at": datetime.now().astimezone().isoformat(timespec="seconds"),
        "skipped_steps": skipped_steps,
    }
    save(data)
    return data


def reset() -> dict:
    data = _empty()
    save(data)
    return data
