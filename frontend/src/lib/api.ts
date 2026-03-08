/**
 * Centralized API configuration for communicating with the NoWork backend.
 */

const BACKEND_URL = "http://localhost:8000";
const WS_URL = "ws://localhost:8000/ws/agent";

/**
 * Permission key mapping from frontend IDs to backend JSON keys.
 * The backend uses snake_case keys like "file_system", while the frontend
 * uses shorter IDs like "fs".
 */
const PERMISSION_KEY_MAP: Record<string, string> = {
    fs: "file_system",
    screen: "screen",
    web: "network",
    terminal: "terminal",
    input: "keyboard",
    apps: "launch_apps",
};

interface FrontendPermission {
    id: string;
    enabled: boolean;
}

/**
 * Fetches the current permissions from the backend.
 *
 * @returns A record of backend permission keys to boolean values.
 * @throws If the request fails.
 */
export async function fetchPermissions(): Promise<Record<string, boolean>> {
    const response = await fetch(`${BACKEND_URL}/permissions`);
    if (!response.ok) {
        throw new Error(`Failed to fetch permissions: ${response.statusText}`);
    }
    return response.json();
}

/**
 * Saves the current permissions to the backend.
 * Translates frontend permission IDs to backend-compatible keys.
 *
 * @param frontendPermissions - Array of permission objects with `id` and `enabled` fields.
 * @throws If the request fails.
 */
export async function savePermissions(
    frontendPermissions: FrontendPermission[]
): Promise<void> {
    const backendPayload: Record<string, boolean> = {};

    for (const permission of frontendPermissions) {
        const backendKey = PERMISSION_KEY_MAP[permission.id];
        if (backendKey) {
            backendPayload[backendKey] = permission.enabled;
        }
    }

    const response = await fetch(`${BACKEND_URL}/permissions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissions: backendPayload }),
    });

    if (!response.ok) {
        throw new Error(`Failed to save permissions: ${response.statusText}`);
    }
}

/**
 * Shape of a persisted event from the backend JSONL log.
 */
export interface EventRecord {
    id: string;
    timestamp: string;
    event_type: "task_start" | "step" | "task_done" | "task_error";
    data: Record<string, string>;
}

/**
 * Fetch persisted event history from the backend.
 *
 * @param limit  - Max events to return (default 50).
 * @param offset - Number of recent events to skip.
 * @returns Array of events, newest first.
 * @throws If the request fails.
 */
export async function fetchEvents(
    limit: number = 50,
    offset: number = 0
): Promise<EventRecord[]> {
    const response = await fetch(
        `${BACKEND_URL}/events?limit=${limit}&offset=${offset}`
    );
    if (!response.ok) {
        throw new Error(`Failed to fetch events: ${response.statusText}`);
    }
    return response.json();
}

/**
 * Clear all persisted events on the backend.
 *
 * @throws If the request fails.
 */
export async function clearEvents(): Promise<void> {
    const response = await fetch(`${BACKEND_URL}/events`, { method: "DELETE" });
    if (!response.ok) {
        throw new Error(`Failed to clear events: ${response.statusText}`);
    }
}

// ── Settings ────────────────────────────────────────────────────

/**
 * Shape of the persisted user settings from the backend.
 */
export interface AppSettings {
    profile_name: string;
    theme: "light" | "dark" | "system";
    language: string;
    notifications_enabled: boolean;
    model_mode: "local" | "api";
    local_model: string;
    api_provider: string;
    api_model: string;
    api_key: string;
}

/**
 * Fetch the current settings from the backend.
 *
 * @returns The full settings object.
 * @throws If the request fails.
 */
export async function fetchSettings(): Promise<AppSettings> {
    const response = await fetch(`${BACKEND_URL}/settings`);
    if (!response.ok) {
        throw new Error(`Failed to fetch settings: ${response.statusText}`);
    }
    return response.json();
}

/**
 * Persist a partial or full settings object to the backend.
 *
 * @param settings - The settings fields to save.
 * @throws If the request fails.
 */
export async function saveSettingsToBackend(
    settings: Partial<AppSettings>
): Promise<void> {
    const response = await fetch(`${BACKEND_URL}/settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ settings }),
    });
    if (!response.ok) {
        throw new Error(`Failed to save settings: ${response.statusText}`);
    }
}

/**
 * Reset all settings to factory defaults on the backend.
 *
 * @returns The default settings object.
 * @throws If the request fails.
 */
export async function resetSettingsOnBackend(): Promise<AppSettings> {
    const response = await fetch(`${BACKEND_URL}/settings/reset`, {
        method: "POST",
    });
    if (!response.ok) {
        throw new Error(`Failed to reset settings: ${response.statusText}`);
    }
    return response.json();
}

/**
 * Fetch the list of .gguf model files detected in the local models/ directory.
 *
 * @returns Array of model filenames.
 * @throws If the request fails.
 */
export async function fetchLocalModels(): Promise<string[]> {
    const response = await fetch(`${BACKEND_URL}/models/local`);
    if (!response.ok) {
        throw new Error(`Failed to fetch local models: ${response.statusText}`);
    }
    return response.json();
}

/**
 * Fetch the available model names grouped by API provider.
 *
 * @returns Object mapping provider names to arrays of model names.
 * @throws If the request fails.
 */
/**
 * Fetch the available model names grouped by API provider.
 *
 * @returns Object mapping provider names to arrays of model names.
 * @throws If the request fails.
 */
export async function fetchProviderModels(): Promise<
    Record<string, string[]>
> {
    const response = await fetch(`${BACKEND_URL}/models/providers`);
    if (!response.ok) {
        throw new Error(
            `Failed to fetch provider models: ${response.statusText}`
        );
    }
    return response.json();
}

/**
 * Request the backend to open a native OS folder picker.
 *
 * @returns Object containing the absolute path string. Empty string if user cancelled.
 * @throws If the request fails.
 */
export async function pickFolder(): Promise<{ path: string }> {
    const response = await fetch(`${BACKEND_URL}/folder-picker`);
    if (!response.ok) {
        throw new Error(`Failed to pick folder: ${response.statusText}`);
    }
    return response.json();
}

export { BACKEND_URL, WS_URL, PERMISSION_KEY_MAP };
