"""
Lightweight file-based event logger. Appends events as JSON lines to
events.jsonl and provides retrieval with pagination for the REST API.
"""

import json
import os
import uuid
from datetime import datetime, timezone

EVENTS_FILE_PATH = os.path.join(os.path.dirname(__file__), "events.jsonl")


def log_event(event_type: str, data: dict) -> dict:
    """
    Append a timestamped event to the JSONL log file.

    Args:
        event_type: Category of event (task_start, step, task_done, task_error).
        data: Arbitrary payload dict (task text, step text, result, etc.).

    Returns:
        The full event record that was persisted.
    """
    event = {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "event_type": event_type,
        "data": data,
    }

    with open(EVENTS_FILE_PATH, "a", encoding="utf-8") as file_handle:
        file_handle.write(json.dumps(event) + "\n")

    return event


def get_events(limit: int = 50, offset: int = 0) -> list[dict]:
    """
    Read events from the log file in reverse-chronological order.

    Args:
        limit: Maximum number of events to return.
        offset: Number of most-recent events to skip (for pagination).

    Returns:
        A list of event dicts, newest first.
    """
    if not os.path.exists(EVENTS_FILE_PATH):
        return []

    with open(EVENTS_FILE_PATH, "r", encoding="utf-8") as file_handle:
        lines = file_handle.readlines()

    events = []
    for line in reversed(lines):
        stripped = line.strip()
        if not stripped:
            continue
        try:
            events.append(json.loads(stripped))
        except json.JSONDecodeError:
            # Skip corrupted lines without crashing
            continue

    # Apply pagination
    return events[offset : offset + limit]


def clear_events() -> None:
    """Remove all persisted events. Useful for testing or user-triggered resets."""
    if os.path.exists(EVENTS_FILE_PATH):
        os.remove(EVENTS_FILE_PATH)
