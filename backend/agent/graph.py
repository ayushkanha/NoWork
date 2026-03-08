from langgraph.graph import StateGraph, END
from typing import TypedDict, Annotated
import operator, json, os, re
import httpx
import model_router
from agent.tools import (
    list_files, read_file, move_file, bulk_move_files, create_folder,
    write_file, run_command, take_screenshot,
    web_search, fetch_page, launch_app
)

# ── State ────────────────────────────────────────────────────

class AgentState(TypedDict):
    task: str
    steps: Annotated[list, operator.add]
    result: str
    tool_calls: list


TOOLS = {
    "list_files":     list_files,
    "read_file":      read_file,
    "move_file":      move_file,
    "bulk_move_files":bulk_move_files,
    "create_folder":  create_folder,
    "write_file":     write_file,
    "run_command":    run_command,
    "take_screenshot":take_screenshot,
    "web_search":     web_search,
    "fetch_page":     fetch_page,
    "launch_app":     launch_app,
}

TOOL_DESCRIPTIONS = """
Available tools (respond with JSON {"tool": "name", "args": {...}}):
- list_files(path) → list files in a directory
- read_file(path) → read content of a file
- move_file(src, dst) → move a single file
- bulk_move_files(mapping) → move multiple files. mapping is a dict: {"src_path": "dst_path"}
- create_folder(path) → create a directory
- write_file(path, content) → write text to file
- run_command(cmd) → run a shell command
- take_screenshot(save_path) → capture the screen
- web_search(query) → search the web
- fetch_page(url) → get text content of a URL
- launch_app(app_name) → open an application
- DONE(result) → finish the task with a final answer
"""

# ── JSON Extraction Helpers ──────────────────────────────────

def extract_first_json_object(raw_text: str) -> dict | None:
    """
    Pull the first valid JSON object from an LLM response that may
    contain markdown fences, repeated objects, or trailing garbage.

    Returns the parsed dict, or None if nothing valid is found.
    """
    cleaned = raw_text.replace("```json", "").replace("```", "").strip()

    # Walk through the string looking for balanced braces
    depth = 0
    start_index = None
    for index, character in enumerate(cleaned):
        if character == "{":
            if depth == 0:
                start_index = index
            depth += 1
        elif character == "}":
            depth -= 1
            if depth == 0 and start_index is not None:
                candidate = cleaned[start_index : index + 1]
                try:
                    return json.loads(candidate)
                except json.JSONDecodeError:
                    # This balanced block wasn't valid JSON, keep scanning
                    start_index = None
                    continue

    return None


# How many times a short fragment must repeat to be flagged
REPETITION_THRESHOLD = 3

def is_repetitive_output(text: str) -> bool:
    """
    Detect when the model has entered a repetition spiral by checking
    whether any 40-char window appears more than REPETITION_THRESHOLD times.
    """
    window_size = 40
    if len(text) < window_size * REPETITION_THRESHOLD:
        return False

    # Sample a chunk from the middle and count its occurrences
    midpoint = len(text) // 2
    sample = text[midpoint : midpoint + window_size]
    return text.count(sample) >= REPETITION_THRESHOLD


# ── Nodes ────────────────────────────────────────────────────

def think(state: AgentState) -> AgentState:
    history = "\n".join(state["steps"][-12:])
    prompt = f"""You are a desktop AI agent. Complete this task step by step using tools.

Task: {state['task']}

{TOOL_DESCRIPTIONS}

Recent steps:
{history}

What is your next action? Reply ONLY with a single JSON object like:
{{"tool": "list_files", "args": {{"path": "~/Downloads"}}}}
Or to finish: {{"tool": "DONE", "args": {{"result": "your summary"}}}}
IMPORTANT: Output exactly ONE JSON object and nothing else."""

    try:
        raw_response = model_router.call_model(prompt)
    except httpx.ConnectError:
        return {
            "steps": ["❌ Cannot reach llama.cpp server — is it running?"],
            "result": "Error: llama.cpp server is not running. Start it with: "
                      "llama-server -m models/qwen2.5-0.5b-instruct-q4_k_m.gguf -c 2048 -ngl 99",
            "tool_calls": [json.dumps({"tool": "DONE", "args": {"result": "Server unreachable."}})],
        }
    except httpx.HTTPStatusError as error:
        return {
            "steps": [f"❌ llama.cpp server error: {error.response.status_code}"],
            "result": f"Error: llama.cpp server returned status {error.response.status_code}",
            "tool_calls": [json.dumps({"tool": "DONE", "args": {"result": "Server error."}})],
        }

    # Detect repetition spiral early — bail out with DONE
    if is_repetitive_output(raw_response):
        return {
            "steps": ["⚠️ Model entered a repetition loop — stopping."],
            "result": "The model could not produce a valid response. Please try rephrasing your request.",
            "tool_calls": [json.dumps({"tool": "DONE", "args": {"result": "Stopped due to repetitive output."}})],
        }

    # Extract the first valid JSON object from potentially messy output
    parsed = extract_first_json_object(raw_response)
    if parsed is None:
        return {
            "steps": [f"❌ Could not parse a valid JSON action from model output."],
            "tool_calls": ["{}"],
        }

    clean_json = json.dumps(parsed)
    return {"steps": [f"🤔 Thinking: {clean_json}"], "tool_calls": [clean_json]}

def execute(state: AgentState) -> AgentState:
    try:
        raw = state["tool_calls"][-1]
        call = json.loads(raw) if isinstance(raw, str) else raw
        tool_name = call.get("tool")
        args = call.get("args", {})

        if not tool_name:
            return {"steps": ["❌ No tool specified in model output — skipping."]}

        if tool_name == "DONE":
            return {
                "result": args.get("result", "Task complete."),
                "steps": [f"✅ Done: {args.get('result', '')}"],
            }

        if tool_name not in TOOLS:
            return {"steps": [f"❌ Unknown tool: {tool_name}"]}

        result = TOOLS[tool_name](**args)
        return {"steps": [f"🔧 {tool_name}({args}) → {str(result)[:200]}"]}

    except json.JSONDecodeError:
        return {"steps": ["❌ Failed to parse tool call JSON — skipping step."]}
    except Exception as error:
        return {"steps": [f"❌ Error: {error}"]}

def should_continue(state: AgentState) -> str:
    if state.get("result"):
        return END
    if len(state["steps"]) > 60:  # safety limit
        return END
    return "think"

# ── Build Graph ──────────────────────────────────────────────

def build_graph():
    g = StateGraph(AgentState)
    g.add_node("think", think)
    g.add_node("execute", execute)
    g.set_entry_point("think")
    g.add_edge("think", "execute")
    g.add_conditional_edges("execute", should_continue, {
        "think": "think",
        END: END
    })
    return g.compile()

agent_graph = build_graph()