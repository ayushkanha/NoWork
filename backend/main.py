"""
FastAPI backend for the NoWork desktop agent. Serves the WebSocket agent
stream, permission management, settings, and persistent event history.
"""

import asyncio
import glob
import json
import sys
import os
import tkinter as tk
from tkinter import filedialog
from typing import Annotated

sys.path.insert(0, os.path.dirname(__file__))

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import permissions as perms
import settings as app_settings
import model_router
from agent.graph import agent_graph
import event_logger

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Permissions ──────────────────────────────────────────────

@app.get("/permissions")
def get_permissions() -> dict:
    return perms.load()


class PermsBody(BaseModel):
    permissions: dict


@app.post("/permissions")
def set_permissions(body: PermsBody) -> dict:
    perms.save(body.permissions)
    return {"ok": True}

# ── Settings ─────────────────────────────────────────────────


class SettingsBody(BaseModel):
    """Payload for saving user settings."""
    settings: dict


@app.get("/settings")
def get_settings() -> dict:
    """Return the current user settings."""
    return app_settings.load()


@app.post("/settings")
def save_settings(body: SettingsBody) -> dict:
    """Persist user settings to disk."""
    app_settings.save(body.settings)
    return {"ok": True}


@app.post("/settings/reset")
def reset_settings() -> dict:
    """Restore all settings to factory defaults."""
    return app_settings.reset()


# ── Local Models ─────────────────────────────────────────────

MODELS_DIR = os.path.join(os.path.dirname(__file__), "..", "models")


@app.get("/models/local")
def list_local_models() -> list[str]:
    """
    Scan the models/ directory for .gguf files and return their filenames.
    This lets the frontend populate the local model dropdown dynamically.
    """
    if not os.path.isdir(MODELS_DIR):
        return []

    gguf_paths = glob.glob(os.path.join(MODELS_DIR, "*.gguf"))
    return [os.path.basename(path) for path in sorted(gguf_paths)]


# ── Provider Models ──────────────────────────────────────────


@app.get("/models/providers")
def list_provider_models() -> dict[str, list[str]]:
    """Return the available model names for each API provider."""
    return model_router.PROVIDER_MODELS


# ── Health ───────────────────────────────────────────────────

@app.get("/health")
def health() -> dict:
    return {"status": "ok"}

# ── File System ──────────────────────────────────────────────

@app.get("/folder-picker")
async def folder_picker() -> dict:
    """
    Opens a native OS folder selection dialog and returns the absolute path.
    This provides an alternative to browser `<input type="file" />` limitations.
    """
    def _pick_folder():
        root = tk.Tk()
        root.withdraw()
        # Bring to front on Windows
        root.attributes("-topmost", True)
        folder = filedialog.askdirectory(title="Select Folder to Organize")
        root.destroy()
        return folder

    # Run in a thread, as Tkinter's mainloop is blocking
    folder_path = await asyncio.to_thread(_pick_folder)
    return {"path": folder_path}

# ── Event History ────────────────────────────────────────────

@app.get("/events")
def get_events(
    limit: Annotated[int, Query(ge=1, le=500)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[dict]:
    """Return persisted events in reverse-chronological order."""
    return event_logger.get_events(limit=limit, offset=offset)


@app.delete("/events")
def clear_events() -> dict:
    """Wipe event history — useful for user-triggered resets."""
    event_logger.clear_events()
    return {"ok": True}

# ── WebSocket Agent Stream ────────────────────────────────────

@app.websocket("/ws/agent")
async def agent_ws(ws: WebSocket):
    await ws.accept()
    try:
        while True:
            data = await ws.receive_text()
            payload = json.loads(data)
            task = payload.get("task", "")

            # Log the task start event
            event_logger.log_event("task_start", {"task": task})

            await ws.send_json({"type": "status", "value": "running"})

            # Run agent and stream each step back
            state = {"task": task, "steps": [], "result": "", "tool_calls": []}
            for step_state in agent_graph.stream(state):
                for node, output in step_state.items():
                    for step in output.get("steps", []):
                        event_logger.log_event("step", {
                            "task": task,
                            "node": node,
                            "text": step,
                        })
                        await ws.send_json({"type": "log", "text": step})
                        await asyncio.sleep(0.05)

            # Extract the final result from the last step output
            result = ""
            for step_state in [step_state]:
                for node, output in step_state.items():
                    result = output.get("result", "")

            event_logger.log_event("task_done", {
                "task": task,
                "result": result,
            })

            await ws.send_json({"type": "done", "result": result})
            await ws.send_json({"type": "status", "value": "idle"})

    except WebSocketDisconnect:
        pass
    except Exception as error:
        # Log unexpected errors so they appear in the event history
        event_logger.log_event("task_error", {"error": str(error)})