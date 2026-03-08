import json, os

CONFIG_PATH = os.path.join(os.path.dirname(__file__), "permissions.json")

DEFAULTS = {
    "file_system": True,
    "screen":      False,
    "network":     False,
    "terminal":    False,
    "keyboard":    False,
    "launch_apps": False,
}

def load() -> dict:
    if os.path.exists(CONFIG_PATH):
        with open(CONFIG_PATH) as f:
            return json.load(f)
    return DEFAULTS.copy()

def save(perms: dict):
    with open(CONFIG_PATH, "w") as f:
        json.dump(perms, f, indent=2)

def check(key: str) -> bool:
    return load().get(key, False)