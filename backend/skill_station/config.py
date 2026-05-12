from __future__ import annotations
import json
from pathlib import Path
from pydantic import BaseModel, Field


CONFIG_DIR = Path.home() / ".skill-station"
CONFIG_FILE = CONFIG_DIR / "config.json"
DEFAULT_VAULT = Path.home() / "skills-vault"


class Config(BaseModel):
    vault_path: Path = Field(default=DEFAULT_VAULT)

    @classmethod
    def load(cls) -> Config:
        if CONFIG_FILE.exists():
            try:
                data = json.loads(CONFIG_FILE.read_text())
                raw = str(data.get("vault_path", "")).strip()
                if raw:
                    data["vault_path"] = Path(raw).expanduser()
                    return cls(**data)
            except (json.JSONDecodeError, OSError, ValueError):
                pass
        return cls()

    def save(self) -> None:
        CONFIG_DIR.mkdir(exist_ok=True)
        CONFIG_FILE.write_text(
            json.dumps({"vault_path": str(self.vault_path)}, indent=2)
        )
