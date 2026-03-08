"""
File-based settings persistence for the NoWork agent. Stores user preferences
and AI model configuration in a local JSON file.
"""

import json
import os

SETTINGS_PATH = os.path.join(os.path.dirname(__file__), "settings.json")

DEFAULT_SETTINGS = {
    "profile_name": "User",
    "theme": "dark",
    "language": "en",
    "notifications_enabled": True,
    "model_mode": "local",
    "local_model": "qwen2.5-0.5b-instruct-q4_k_m.gguf",
    "api_provider": "openai",
    "api_model": "gpt-4o-mini",
    "api_key": "",
}


def load() -> dict:
    """
    Load settings from disk, falling back to defaults for any missing keys.

    Returns:
        A complete settings dict with all keys guaranteed to exist.
    """
    if os.path.exists(SETTINGS_PATH):
        with open(SETTINGS_PATH, encoding="utf-8") as file:
            stored = json.load(file)
            # Merge with defaults so newly added keys are always present
            merged = {**DEFAULT_SETTINGS, **stored}
            return merged

    return DEFAULT_SETTINGS.copy()


def save(data: dict) -> None:
    """
    Write settings to disk. Only recognised keys are persisted to avoid
    storing stale or malicious data.

    Args:
        data: A dict containing any subset of valid settings keys.
    """
    current = load()
    for key in DEFAULT_SETTINGS:
        if key in data:
            current[key] = data[key]

    with open(SETTINGS_PATH, "w", encoding="utf-8") as file:
        json.dump(current, file, indent=2)


def reset() -> dict:
    """
    Restore all settings to their factory defaults and return them.

    Returns:
        The default settings dict.
    """
    with open(SETTINGS_PATH, "w", encoding="utf-8") as file:
        json.dump(DEFAULT_SETTINGS, file, indent=2)

    return DEFAULT_SETTINGS.copy()
