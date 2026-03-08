/**
 * Settings state management hook. Loads settings from the backend on mount,
 * provides field-level updates, save/reset helpers, and dirty-state tracking.
 */
import React, {
    createContext, useContext, useState, useEffect, useCallback,
} from 'react';
import {
    fetchSettings, saveSettingsToBackend, resetSettingsOnBackend,
    fetchLocalModels, fetchProviderModels,
    type AppSettings,
} from '../lib/api';

// ── Types ──────────────────────────────────────────────────────

interface SettingsContextType {
    settings: AppSettings;
    localModels: string[];
    providerModels: Record<string, string[]>;

    /** True when in-memory settings differ from last-saved state. */
    isDirty: boolean;

    /** True while a save or reset network request is in flight. */
    isSaving: boolean;

    /** Non-empty string when the last save/reset failed. */
    saveError: string;

    /** Update a single settings field. */
    updateField: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;

    /** Persist the current settings to the backend. */
    saveSettings: () => Promise<boolean>;

    /** Reset all settings to factory defaults. */
    resetSettings: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export const useSettings = () => {
    const context = useContext(SettingsContext);
    if (!context) throw new Error('useSettings must be used within SettingsProvider');
    return context;
};

// ── Defaults (used until backend responds) ──────────────────────

const FALLBACK_SETTINGS: AppSettings = {
    profile_name: 'User',
    theme: 'dark',
    language: 'en',
    notifications_enabled: true,
    model_mode: 'local',
    local_model: '',
    api_provider: 'openai',
    api_model: 'gpt-4o-mini',
    api_key: '',
};

// ── Validation ──────────────────────────────────────────────────

const MINIMUM_API_KEY_LENGTH = 8;

/**
 * Validate settings before saving. Returns an error message string
 * or empty string if valid.
 */
function validateSettings(settings: AppSettings): string {
    if (settings.model_mode === 'api' && !settings.api_key.trim()) {
        return 'API key is required when using an API model.';
    }

    if (
        settings.model_mode === 'api' &&
        settings.api_key.trim().length < MINIMUM_API_KEY_LENGTH
    ) {
        return `API key must be at least ${MINIMUM_API_KEY_LENGTH} characters.`;
    }

    return '';
}

// ── Provider ────────────────────────────────────────────────────

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [settings, setSettings] = useState<AppSettings>(FALLBACK_SETTINGS);
    const [savedSnapshot, setSavedSnapshot] = useState<AppSettings>(FALLBACK_SETTINGS);
    const [localModels, setLocalModels] = useState<string[]>([]);
    const [providerModels, setProviderModels] = useState<Record<string, string[]>>({});

    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState('');

    const isDirty = JSON.stringify(settings) !== JSON.stringify(savedSnapshot);

    // ── Load everything on mount ──

    useEffect(() => {
        fetchSettings()
            .then((data) => {
                setSettings(data);
                setSavedSnapshot(data);
            })
            .catch((error) => console.warn('Could not load settings:', error));

        fetchLocalModels()
            .then(setLocalModels)
            .catch((error) => console.warn('Could not load local models:', error));

        fetchProviderModels()
            .then(setProviderModels)
            .catch((error) => console.warn('Could not load provider models:', error));
    }, []);

    // ── Field-level update ──

    const updateField = useCallback(<K extends keyof AppSettings>(
        key: K,
        value: AppSettings[K],
    ) => {
        setSaveError('');
        setSettings((previous) => ({ ...previous, [key]: value }));
    }, []);

    // ── Save ──

    const saveSettings = useCallback(async (): Promise<boolean> => {
        const validationError = validateSettings(settings);
        if (validationError) {
            setSaveError(validationError);
            return false;
        }

        setIsSaving(true);
        setSaveError('');

        try {
            await saveSettingsToBackend(settings);
            setSavedSnapshot({ ...settings });
            return true;
        } catch (error) {
            setSaveError(error instanceof Error ? error.message : 'Failed to save settings.');
            return false;
        } finally {
            setIsSaving(false);
        }
    }, [settings]);

    // ── Reset ──

    const resetSettings = useCallback(async () => {
        setIsSaving(true);
        setSaveError('');

        try {
            const defaults = await resetSettingsOnBackend();
            setSettings(defaults);
            setSavedSnapshot(defaults);
        } catch (error) {
            setSaveError(error instanceof Error ? error.message : 'Failed to reset settings.');
        } finally {
            setIsSaving(false);
        }
    }, []);

    return (
        <SettingsContext.Provider
            value={{
                settings,
                localModels,
                providerModels,
                isDirty,
                isSaving,
                saveError,
                updateField,
                saveSettings,
                resetSettings,
            }}
        >
            {children}
        </SettingsContext.Provider>
    );
};
