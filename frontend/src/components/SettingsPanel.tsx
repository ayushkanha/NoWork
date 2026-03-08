/**
 * Glassmorphism settings modal — floating overlay with transparent backdrop,
 * user preferences, and AI model configuration (local vs API providers).
 */
import React, { useState } from 'react';
import { useAgent } from '../hooks/useAgent';
import { useSettings } from '../hooks/useSettings';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, User, Palette, Globe, Bell,
    Cpu, Cloud, Server, Key,
    Save, RotateCcw, ChevronDown,
    Shield, Monitor, Terminal, Keyboard, AppWindow,
    Eye, EyeOff, Check, AlertTriangle, Loader2,
} from 'lucide-react';
import { cn } from '../lib/utils';

// ── Constants ───────────────────────────────────────────────────

const THEME_OPTIONS = [
    { value: 'dark', label: 'Dark' },
    { value: 'light', label: 'Light' },
    { value: 'system', label: 'System' },
] as const;

const LANGUAGE_OPTIONS = [
    { value: 'en', label: 'English' },
    { value: 'es', label: 'Español' },
    { value: 'fr', label: 'Français' },
    { value: 'de', label: 'Deutsch' },
    { value: 'ja', label: '日本語' },
    { value: 'zh', label: '中文' },
] as const;

const PROVIDER_LABELS: Record<string, string> = {
    openai: 'OpenAI',
    groq: 'Groq',
    anthropic: 'Anthropic',
};

// ── Shared select component ─────────────────────────────────────

const GlassSelect: React.FC<{
    value: string;
    onChange: (value: string) => void;
    options: { value: string; label: string }[];
    id: string;
}> = ({ value, onChange, options, id }) => (
    <div className="relative">
        <select
            id={id}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="w-full appearance-none bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-text-body focus:outline-none focus:border-accent-indigo/40 focus:ring-1 focus:ring-accent-indigo/20 transition-all cursor-pointer"
        >
            {options.map((option) => (
                <option key={option.value} value={option.value} className="bg-[#12131c] text-text-body">
                    {option.label}
                </option>
            ))}
        </select>
        <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none" />
    </div>
);

// ── Toggle switch ───────────────────────────────────────────────

const GlassToggle: React.FC<{
    isEnabled: boolean;
    onToggle: () => void;
    id: string;
}> = ({ isEnabled, onToggle, id }) => (
    <button
        id={id}
        onClick={onToggle}
        className={cn(
            "w-10 h-[22px] rounded-full relative transition-colors duration-200 shrink-0",
            isEnabled ? "bg-accent-indigo" : "bg-white/10"
        )}
    >
        <div
            className={cn(
                "absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-white transition-transform duration-200 shadow-sm",
                isEnabled ? "translate-x-[18px]" : "translate-x-0"
            )}
        />
    </button>
);

// ── Section header ──────────────────────────────────────────────

const SectionHeader: React.FC<{
    icon: React.ReactNode;
    title: string;
}> = ({ icon, title }) => (
    <div className="flex items-center gap-2.5 mb-4">
        <div className="p-1.5 rounded-lg bg-accent-indigo/10 text-accent-indigo">
            {icon}
        </div>
        <h3 className="text-sm font-grotesque font-semibold text-white">{title}</h3>
    </div>
);

// ── Permissions section ─────────────────────────────────────────

const PERMISSION_ICON_MAP: Record<string, React.ReactNode> = {
    fs: <Shield className="w-3.5 h-3.5" />,
    screen: <Monitor className="w-3.5 h-3.5" />,
    web: <Globe className="w-3.5 h-3.5" />,
    terminal: <Terminal className="w-3.5 h-3.5" />,
    input: <Keyboard className="w-3.5 h-3.5" />,
    apps: <AppWindow className="w-3.5 h-3.5" />,
};

// ── Main Component ──────────────────────────────────────────────

export const SettingsPanel: React.FC = () => {
    const { isSettingsOpen, toggleSettings, permissions, togglePermission } = useAgent();
    const {
        settings, localModels, providerModels,
        isDirty, isSaving, saveError,
        updateField, saveSettings, resetSettings,
    } = useSettings();

    const [isApiKeyVisible, setIsApiKeyVisible] = useState(false);
    const [showSaveSuccess, setShowSaveSuccess] = useState(false);

    const handleSave = async () => {
        const didSave = await saveSettings();
        if (didSave) {
            setShowSaveSuccess(true);
            setTimeout(() => setShowSaveSuccess(false), 2000);
        }
    };

    const handleReset = async () => {
        await resetSettings();
    };

    // Build provider model options from the backend data
    const currentProviderModels = providerModels[settings.api_provider] || [];

    return (
        <AnimatePresence>
            {isSettingsOpen && (
                <>
                    {/* Backdrop overlay with blur */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        onClick={toggleSettings}
                        className="fixed inset-0 bg-black/50 backdrop-blur-md z-40"
                    />

                    {/* Glassmorphism modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                        className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none"
                    >
                        <div
                            className="settings-glass-panel w-full max-w-[580px] max-h-[85vh] flex flex-col pointer-events-auto"
                            onClick={(event) => event.stopPropagation()}
                        >

                            {/* ── Header ─────────────────────────────────────── */}
                            <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.06]">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded-xl bg-gradient-to-br from-accent-indigo/20 to-accent-teal/10 border border-accent-indigo/20">
                                        <Cpu className="w-4 h-4 text-accent-indigo" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-grotesque font-bold text-white">Settings</h2>
                                        <p className="text-[11px] text-text-muted font-mono">Preferences & Model Configuration</p>
                                    </div>
                                </div>
                                <button
                                    onClick={toggleSettings}
                                    className="p-2 hover:bg-white/5 rounded-xl text-text-muted hover:text-white transition-colors"
                                >
                                    <X className="w-4.5 h-4.5" />
                                </button>
                            </div>

                            {/* ── Scrollable body ────────────────────────────── */}
                            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7 custom-scrollbar">

                                {/* ──── User Preferences ───────────────────────── */}
                                <section>
                                    <SectionHeader icon={<User className="w-4 h-4" />} title="User Preferences" />

                                    <div className="space-y-4">
                                        {/* Profile name */}
                                        <div>
                                            <label htmlFor="settings-profile-name" className="settings-label">Profile Name</label>
                                            <input
                                                id="settings-profile-name"
                                                type="text"
                                                value={settings.profile_name}
                                                onChange={(event) => updateField('profile_name', event.target.value)}
                                                placeholder="Your name"
                                                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-2.5 text-sm text-text-body placeholder:text-text-muted/40 focus:outline-none focus:border-accent-indigo/40 focus:ring-1 focus:ring-accent-indigo/20 transition-all"
                                            />
                                        </div>

                                        {/* Theme */}
                                        <div>
                                            <label htmlFor="settings-theme" className="settings-label">Theme</label>
                                            <div className="flex gap-2">
                                                {THEME_OPTIONS.map((option) => (
                                                    <button
                                                        key={option.value}
                                                        onClick={() => updateField('theme', option.value)}
                                                        className={cn(
                                                            "flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-grotesque transition-all duration-200 border",
                                                            settings.theme === option.value
                                                                ? "bg-accent-indigo/10 border-accent-indigo/30 text-accent-indigo"
                                                                : "bg-white/[0.03] border-white/[0.06] text-text-muted hover:bg-white/[0.05] hover:text-text-body"
                                                        )}
                                                    >
                                                        <Palette className="w-3.5 h-3.5" />
                                                        {option.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Language */}
                                        <div>
                                            <label htmlFor="settings-language" className="settings-label">Language</label>
                                            <GlassSelect
                                                id="settings-language"
                                                value={settings.language}
                                                onChange={(value) => updateField('language', value)}
                                                options={LANGUAGE_OPTIONS.map((option) => ({ value: option.value, label: option.label }))}
                                            />
                                        </div>

                                        {/* Notifications */}
                                        <div className="flex items-center justify-between py-1">
                                            <div className="flex items-center gap-3">
                                                <Bell className="w-4 h-4 text-text-muted" />
                                                <span className="text-sm text-text-body font-grotesque">Notifications</span>
                                            </div>
                                            <GlassToggle
                                                id="settings-notifications"
                                                isEnabled={settings.notifications_enabled}
                                                onToggle={() => updateField('notifications_enabled', !settings.notifications_enabled)}
                                            />
                                        </div>
                                    </div>
                                </section>

                                <div className="border-t border-white/[0.05]" />

                                {/* ──── AI Model Configuration ─────────────────── */}
                                <section>
                                    <SectionHeader icon={<Cpu className="w-4 h-4" />} title="AI Model Configuration" />

                                    {/* Mode switcher tabs */}
                                    <div className="flex gap-2 mb-5">
                                        <button
                                            onClick={() => updateField('model_mode', 'local')}
                                            className={cn(
                                                "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-grotesque transition-all duration-200 border",
                                                settings.model_mode === 'local'
                                                    ? "bg-accent-teal/10 border-accent-teal/30 text-accent-teal shadow-[0_0_20px_rgba(79,196,207,0.06)]"
                                                    : "bg-white/[0.03] border-white/[0.06] text-text-muted hover:bg-white/[0.05] hover:text-text-body"
                                            )}
                                        >
                                            <Server className="w-4 h-4" />
                                            Local Model
                                        </button>
                                        <button
                                            onClick={() => updateField('model_mode', 'api')}
                                            className={cn(
                                                "flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-grotesque transition-all duration-200 border",
                                                settings.model_mode === 'api'
                                                    ? "bg-accent-indigo/10 border-accent-indigo/30 text-accent-indigo shadow-[0_0_20px_rgba(124,109,250,0.06)]"
                                                    : "bg-white/[0.03] border-white/[0.06] text-text-muted hover:bg-white/[0.05] hover:text-text-body"
                                            )}
                                        >
                                            <Cloud className="w-4 h-4" />
                                            API Provider
                                        </button>
                                    </div>

                                    {/* Local model options */}
                                    <AnimatePresence mode="wait">
                                        {settings.model_mode === 'local' ? (
                                            <motion.div
                                                key="local"
                                                initial={{ opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -8 }}
                                                transition={{ duration: 0.2 }}
                                                className="space-y-4"
                                            >
                                                <div>
                                                    <label htmlFor="settings-local-model" className="settings-label">Installed Models</label>
                                                    {localModels.length > 0 ? (
                                                        <GlassSelect
                                                            id="settings-local-model"
                                                            value={settings.local_model}
                                                            onChange={(value) => updateField('local_model', value)}
                                                            options={localModels.map((model) => ({ value: model, label: model.replace('.gguf', '') }))}
                                                        />
                                                    ) : (
                                                        <div className="p-4 rounded-xl bg-warning-amber/[0.06] border border-warning-amber/15 text-sm text-warning-amber flex items-start gap-3">
                                                            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                                            <span>No local models found. Place <code className="font-mono text-xs">.gguf</code> files in the <code className="font-mono text-xs">models/</code> directory.</span>
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] text-xs text-text-muted font-mono">
                                                    <span className="text-accent-teal">TIP:</span> Make sure your llama.cpp server is running locally on port 8080.
                                                </div>
                                            </motion.div>
                                        ) : (
                                            <motion.div
                                                key="api"
                                                initial={{ opacity: 0, y: 8 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -8 }}
                                                transition={{ duration: 0.2 }}
                                                className="space-y-4"
                                            >
                                                {/* Provider selector */}
                                                <div>
                                                    <label htmlFor="settings-api-provider" className="settings-label">Provider</label>
                                                    <GlassSelect
                                                        id="settings-api-provider"
                                                        value={settings.api_provider}
                                                        onChange={(value) => {
                                                            updateField('api_provider', value);
                                                            // Auto-select the first model when switching providers
                                                            const models = providerModels[value] || [];
                                                            if (models.length > 0) {
                                                                updateField('api_model', models[0]);
                                                            }
                                                        }}
                                                        options={Object.keys(providerModels).map((key) => ({
                                                            value: key,
                                                            label: PROVIDER_LABELS[key] || key,
                                                        }))}
                                                    />
                                                </div>

                                                {/* Model selector */}
                                                <div>
                                                    <label htmlFor="settings-api-model" className="settings-label">Model</label>
                                                    <GlassSelect
                                                        id="settings-api-model"
                                                        value={settings.api_model}
                                                        onChange={(value) => updateField('api_model', value)}
                                                        options={currentProviderModels.map((model) => ({ value: model, label: model }))}
                                                    />
                                                </div>

                                                {/* API key */}
                                                <div>
                                                    <label htmlFor="settings-api-key" className="settings-label">
                                                        <Key className="w-3 h-3 inline mr-1.5" />
                                                        API Key
                                                    </label>
                                                    <div className="relative">
                                                        <input
                                                            id="settings-api-key"
                                                            type={isApiKeyVisible ? 'text' : 'password'}
                                                            value={settings.api_key}
                                                            onChange={(event) => updateField('api_key', event.target.value)}
                                                            placeholder="sk-..."
                                                            className="w-full bg-white/[0.04] border border-white/[0.08] rounded-xl px-4 py-2.5 pr-10 text-sm text-text-body placeholder:text-text-muted/40 focus:outline-none focus:border-accent-indigo/40 focus:ring-1 focus:ring-accent-indigo/20 transition-all font-mono"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => setIsApiKeyVisible((previous) => !previous)}
                                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-body transition-colors"
                                                        >
                                                            {isApiKeyVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                        </button>
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </section>

                                <div className="border-t border-white/[0.05]" />

                                {/* ──── Permissions ─────────────────────────────── */}
                                <section>
                                    <SectionHeader icon={<Shield className="w-4 h-4" />} title="Permissions" />

                                    <div className="space-y-2">
                                        {permissions.map((permission) => (
                                            <div
                                                key={permission.id}
                                                className={cn(
                                                    "flex items-center justify-between p-3 rounded-xl border transition-all duration-200",
                                                    permission.enabled
                                                        ? "bg-accent-indigo/[0.05] border-accent-indigo/15"
                                                        : "bg-white/[0.02] border-white/[0.05] hover:bg-white/[0.04]"
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div
                                                        className={cn(
                                                            "p-1.5 rounded-lg transition-colors",
                                                            permission.enabled
                                                                ? "text-accent-indigo bg-accent-indigo/10"
                                                                : "text-text-muted bg-white/5"
                                                        )}
                                                    >
                                                        {PERMISSION_ICON_MAP[permission.id]}
                                                    </div>
                                                    <div>
                                                        <span className="text-sm font-medium text-white">{permission.name}</span>
                                                        {permission.isHighRisk && (
                                                            <span className="ml-2 text-[9px] uppercase tracking-wider font-mono text-warning-amber bg-warning-amber/10 px-1.5 py-0.5 rounded">
                                                                Risk
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <GlassToggle
                                                    id={`permission-${permission.id}`}
                                                    isEnabled={permission.enabled}
                                                    onToggle={() => togglePermission(permission.id)}
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            </div>

                            {/* ── Footer ─────────────────────────────────────── */}
                            <div className="px-6 py-4 border-t border-white/[0.06] flex items-center justify-between gap-3">
                                {/* Error / Success feedback */}
                                <div className="flex-1 min-w-0">
                                    <AnimatePresence mode="wait">
                                        {saveError && (
                                            <motion.p
                                                key="error"
                                                initial={{ opacity: 0, y: 4 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -4 }}
                                                className="text-xs text-danger-red font-mono flex items-center gap-1.5 truncate"
                                            >
                                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                                {saveError}
                                            </motion.p>
                                        )}
                                        {showSaveSuccess && !saveError && (
                                            <motion.p
                                                key="success"
                                                initial={{ opacity: 0, y: 4 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                exit={{ opacity: 0, y: -4 }}
                                                className="text-xs text-status-green font-mono flex items-center gap-1.5"
                                            >
                                                <Check className="w-3 h-3" />
                                                Settings saved successfully
                                            </motion.p>
                                        )}
                                    </AnimatePresence>
                                </div>

                                {/* Action buttons */}
                                <div className="flex items-center gap-2 shrink-0">
                                    <button
                                        onClick={handleReset}
                                        disabled={isSaving}
                                        className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-grotesque text-text-muted hover:text-white bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] transition-all disabled:opacity-50"
                                    >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        Reset
                                    </button>
                                    <button
                                        onClick={handleSave}
                                        disabled={isSaving || !isDirty}
                                        className={cn(
                                            "flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-grotesque font-medium transition-all",
                                            isDirty && !isSaving
                                                ? "bg-accent-indigo text-white shadow-lg shadow-accent-indigo/25 hover:shadow-accent-indigo/40"
                                                : "bg-white/[0.05] text-text-muted cursor-not-allowed"
                                        )}
                                    >
                                        {isSaving ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                            <Save className="w-3.5 h-3.5" />
                                        )}
                                        {isSaving ? 'Saving…' : 'Save'}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
