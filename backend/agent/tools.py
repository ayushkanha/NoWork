import os, shutil, subprocess
from pathlib import Path
from permissions import check

# ── File Tools ──────────────────────────────────────────────

def list_files(path: str) -> list:
    if not check("file_system"):
        return ["⛔ No file system access."]
    expanded_path = os.path.expanduser(path)
    return [os.path.join(expanded_path, f) for f in os.listdir(expanded_path)]

def read_file(path: str) -> str:
    if not check("file_system"):
        return "⛔ No file system access."
    path = os.path.expanduser(path)
    ext = Path(path).suffix.lower()
    try:
        if ext == ".pdf":
            import pdfplumber
            with pdfplumber.open(path) as f:
                return "\n".join(p.extract_text() or "" for p in f.pages)
        elif ext == ".docx":
            import docx
            doc = docx.Document(path)
            return "\n".join(p.text for p in doc.paragraphs)
        else:
            return open(path, encoding="utf-8", errors="ignore").read()
    except Exception as e:
        return f"Error reading file: {e}"

def move_file(src: str, dst: str) -> str:
    if not check("file_system"):
        return "⛔ No file system access."
    try:
        dst_path = os.path.expanduser(dst)
        os.makedirs(os.path.dirname(dst_path), exist_ok=True)
        shutil.move(os.path.expanduser(src), dst_path)
        return f"Moved {src} → {dst}"
    except Exception as e:
        return f"Error: {e}"

def bulk_move_files(mapping: dict) -> str:
    """
    Moves multiple files at once. mapping is a dictionary where keys are source paths
    and values are destination paths.
    """
    if not check("file_system"):
        return "⛔ No file system access."
    
    success_count = 0
    errors = []
    
    for src, dst in mapping.items():
        try:
            dst_path = os.path.expanduser(dst)
            os.makedirs(os.path.dirname(dst_path), exist_ok=True)
            shutil.move(os.path.expanduser(src), dst_path)
            success_count += 1
        except Exception as e:
            errors.append(f"Failed {src}: {e}")
            
    result_msg = f"Successfully moved {success_count} files."
    if errors:
        result_msg += " Errors: " + " | ".join(errors[:3])
        if len(errors) > 3:
            result_msg += f" (and {len(errors) - 3} more)"
            
    return result_msg

def create_folder(path: str) -> str:
    if not check("file_system"):
        return "⛔ No file system access."
    os.makedirs(os.path.expanduser(path), exist_ok=True)
    return f"Created folder: {path}"

def write_file(path: str, content: str) -> str:
    if not check("file_system"):
        return "⛔ No file system access."
    with open(os.path.expanduser(path), "w", encoding="utf-8") as f:
        f.write(content)
    return f"Saved: {path}"

# ── Terminal Tools ───────────────────────────────────────────

def run_command(cmd: str) -> str:
    if not check("terminal"):
        return "⛔ No terminal access."
    result = subprocess.run(
        cmd, shell=True, capture_output=True,
        text=True, timeout=30
    )
    return result.stdout or result.stderr or "(no output)"

# ── Screen Tools ─────────────────────────────────────────────

def take_screenshot(save_path: str = "screenshot.png") -> str:
    if not check("screen"):
        return "⛔ No screen access."
    import pyautogui
    pyautogui.screenshot(save_path)
    return f"Screenshot saved: {save_path}"

# ── Web Tools ────────────────────────────────────────────────

def web_search(query: str) -> list:
    if not check("network"):
        return ["⛔ No network access."]
    from duckduckgo_search import DDGS
    results = []
    with DDGS() as ddgs:
        for r in ddgs.text(query, max_results=5):
            results.append({
                "title": r["title"],
                "url":   r["href"],
                "snippet": r["body"]
            })
    return results

def fetch_page(url: str) -> str:
    if not check("network"):
        return "⛔ No network access."
    import requests
    from bs4 import BeautifulSoup
    try:
        r = requests.get(url, timeout=10)
        soup = BeautifulSoup(r.text, "html.parser")
        return soup.get_text(separator="\n", strip=True)[:4000]
    except Exception as e:
        return f"Error fetching page: {e}"

# ── App Tools ────────────────────────────────────────────────

def launch_app(app_name: str) -> str:
    if not check("launch_apps"):
        return "⛔ No app launch access."
    try:
        os.startfile(app_name)
        return f"Launched: {app_name}"
    except Exception as e:
        return f"Error: {e}"