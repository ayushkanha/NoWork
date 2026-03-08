"""
Unified model routing layer. Reads the current settings and dispatches
completion requests to either a local llama.cpp server or a cloud API provider.
"""

import os
import httpx
import settings as app_settings

# ── Constants ────────────────────────────────────────────────────

LLAMA_SERVER_URL = os.getenv("LLAMA_SERVER_URL", "http://localhost:8080")
LLAMA_REQUEST_TIMEOUT = 120.0

# OpenAI-compatible providers share the same /chat/completions format
API_PROVIDER_BASE_URLS: dict[str, str] = {
    "openai": "https://api.openai.com/v1",
    "groq": "https://api.groq.com/openai/v1",
}

# Anthropic uses a different message format
ANTHROPIC_BASE_URL = "https://api.anthropic.com/v1"

# Pre-populated model lists per provider (shown in the frontend dropdown)
PROVIDER_MODELS: dict[str, list[str]] = {
    "openai": [
        "gpt-4o",
        "gpt-4o-mini",
        "gpt-4-turbo",
        "gpt-3.5-turbo",
    ],
    "groq": [
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
        "mixtral-8x7b-32768",
        "gemma2-9b-it",
    ],
    "anthropic": [
        "claude-sonnet-4-20250514",
        "claude-haiku-4-20250414",
        "claude-3-5-sonnet-20241022",
    ],
}

API_REQUEST_TIMEOUT = 60.0


# ── Local model call ─────────────────────────────────────────────

def _call_local(prompt: str, model_filename: str) -> str:
    """
    Send a completion request to the running llama.cpp server.

    Args:
        prompt: The full prompt string to send.
        model_filename: Currently loaded model (unused by llama.cpp at request
            time, but logged for traceability).

    Returns:
        The model's generated text.

    Raises:
        httpx.ConnectError: If the llama.cpp server is not reachable.
        httpx.HTTPStatusError: If the server returns a non-2xx status.
    """
    response = httpx.post(
        f"{LLAMA_SERVER_URL}/completion",
        json={
            "prompt": prompt,
            "n_predict": 512,
            "temperature": 0.1,
            "stop": ["\n\n\n"],
        },
        timeout=LLAMA_REQUEST_TIMEOUT,
    )
    response.raise_for_status()
    return response.json()["content"].strip()


# ── OpenAI-compatible API call ───────────────────────────────────

def _call_openai_compatible(prompt: str, provider: str, model: str, api_key: str) -> str:
    """
    Send a chat completion to an OpenAI-compatible endpoint (OpenAI, Groq).

    Args:
        prompt: The user prompt to send.
        provider: Provider name key (e.g. "openai", "groq").
        model: Model identifier (e.g. "gpt-4o-mini").
        api_key: Bearer token for authentication.

    Returns:
        The assistant's response text.

    Raises:
        httpx.HTTPStatusError: On non-2xx responses.
        KeyError: If the provider is not in the known base URLs.
    """
    base_url = API_PROVIDER_BASE_URLS[provider]

    response = httpx.post(
        f"{base_url}/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": model,
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.1,
            "max_tokens": 512,
        },
        timeout=API_REQUEST_TIMEOUT,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"].strip()


# ── Anthropic API call ───────────────────────────────────────────

def _call_anthropic(prompt: str, model: str, api_key: str) -> str:
    """
    Send a message to the Anthropic Messages API, which uses a different
    request schema than the OpenAI-compatible providers.

    Args:
        prompt: The user prompt to send.
        model: Model identifier (e.g. "claude-sonnet-4-20250514").
        api_key: Anthropic API key.

    Returns:
        The assistant's response text.

    Raises:
        httpx.HTTPStatusError: On non-2xx responses.
    """
    response = httpx.post(
        f"{ANTHROPIC_BASE_URL}/messages",
        headers={
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
        },
        json={
            "model": model,
            "max_tokens": 512,
            "messages": [{"role": "user", "content": prompt}],
        },
        timeout=API_REQUEST_TIMEOUT,
    )
    response.raise_for_status()

    # Anthropic returns content as a list of blocks
    content_blocks = response.json().get("content", [])
    return "".join(block["text"] for block in content_blocks if block["type"] == "text").strip()


# ── Public router ────────────────────────────────────────────────

def call_model(prompt: str) -> str:
    """
    Route a prompt to the currently configured model backend. Reads from
    the persisted settings to determine local vs API mode.

    Args:
        prompt: The full prompt string.

    Returns:
        The model's response text.

    Raises:
        ValueError: If settings specify an API model but no API key is set.
        httpx.ConnectError: If a local server is unreachable.
        httpx.HTTPStatusError: On upstream HTTP errors.
    """
    current_settings = app_settings.load()
    model_mode = current_settings.get("model_mode", "local")

    if model_mode == "local":
        local_model = current_settings.get("local_model", "")
        return _call_local(prompt, local_model)

    # API mode
    provider = current_settings.get("api_provider", "openai")
    model = current_settings.get("api_model", "gpt-4o-mini")
    api_key = current_settings.get("api_key", "")

    if not api_key:
        raise ValueError(
            f"API key is required for provider '{provider}'. "
            "Please set it in Settings → AI Model Configuration."
        )

    if provider == "anthropic":
        return _call_anthropic(prompt, model, api_key)

    return _call_openai_compatible(prompt, provider, model, api_key)
