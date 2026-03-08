/**
 * Main agent dashboard view — full-screen layout with hero idle state,
 * live log streaming, and result display.
 */
import React, { useEffect, useRef, useState } from 'react';
import { useAgent, type LogItem } from '../hooks/useAgent';
import { useSettings } from '../hooks/useSettings';
import { type EventRecord } from '../lib/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings, Play, Square, X, Shield, Monitor, Globe,
  Terminal, Brain, Keyboard, AppWindow,
  CheckCircle2, AlertCircle, Info, Sparkles,
  Zap, FileText, Search, Send, Clock, Trash2, Folder, FolderOpen, DownloadCloud, HardDrive
} from 'lucide-react';
import { cn } from '../lib/utils';
import { SettingsPanel } from '../components/SettingsPanel';
import { pickFolder } from '../lib/api'; // <--- Added pickFolder import

// ── Footer Model Indicator ──────────────────────────────────────

const PROVIDER_DISPLAY_NAMES: Record<string, string> = {
  openai: 'OpenAI',
  groq: 'Groq',
  anthropic: 'Anthropic',
};

const FooterModelIndicator: React.FC = () => {
  const { settings } = useSettings();
  const isLocal = settings.model_mode === 'local';

  const modelName = isLocal
    ? settings.local_model.replace('.gguf', '')
    : settings.api_model;

  const providerLabel = isLocal
    ? 'local · llama.cpp'
    : PROVIDER_DISPLAY_NAMES[settings.api_provider] || settings.api_provider;

  return (
    <div className="flex items-center gap-2 text-[10px] font-mono text-text-muted">
      <span>{modelName || 'no model'}</span>
      <span className="w-1 h-1 rounded-full bg-white/15" />
      <span>{providerLabel}</span>
    </div>
  );
};

// ── Timeline Node ──────────────────────────────────────────────────

const TimelineNode: React.FC<{ item: LogItem; isLast: boolean }> = ({ item, isLast }) => {
  const iconMap: Record<string, React.ReactNode> = {
    tool: <Terminal className="w-[14px] h-[14px] text-accent-indigo" />,
    success: <CheckCircle2 className="w-[14px] h-[14px] text-status-green" />,
    think: <Brain className="w-[14px] h-[14px] text-warning-amber" />,
    error: <AlertCircle className="w-[14px] h-[14px] text-danger-red" />,
    info: <Info className="w-[14px] h-[14px] text-text-muted" />,
  };

  const accentMap: Record<string, string> = {
    tool: "shadow-[0_0_15px_rgba(124,109,250,0.15)] border-accent-indigo/30",
    success: "shadow-[0_0_15px_rgba(16,185,129,0.15)] border-status-green/30",
    think: "shadow-[0_0_15px_rgba(240,152,78,0.15)] border-warning-amber/30",
    error: "shadow-[0_0_15px_rgba(255,94,94,0.15)] border-danger-red/30",
    info: "shadow-none border-white/[0.08]",
  };

  const dotColorMap: Record<string, string> = {
    tool: "bg-accent-indigo shadow-[0_0_10px_rgba(124,109,250,0.8)]",
    success: "bg-status-green shadow-[0_0_10px_rgba(16,185,129,0.8)]",
    think: "bg-warning-amber shadow-[0_0_10px_rgba(240,152,78,0.8)]",
    error: "bg-danger-red shadow-[0_0_10px_rgba(255,94,94,0.8)]",
    info: "bg-white/40",
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="relative pl-10 group"
    >
      {/* Timeline connection line */}
      {!isLast && (
        <div className="absolute left-[11px] top-6 bottom-[-24px] w-[2px] bg-gradient-to-b from-white/10 to-transparent pointer-events-none" />
      )}

      {/* Timeline glowing dot */}
      <div className={cn(
        "absolute left-[9px] top-[14px] w-1.5 h-1.5 rounded-full transition-all duration-300",
        dotColorMap[item.type] || dotColorMap.info
      )} />

      {/* Content box */}
      <div className={cn(
        "node-glass p-4 rounded-2xl flex gap-4 transition-all duration-300 hover:bg-white/[0.03] group-hover:-translate-y-0.5 group-hover:shadow-[0_12px_40px_rgba(0,0,0,0.3)]",
        accentMap[item.type] || accentMap.info
      )}>
        <div className="w-8 h-8 rounded-xl bg-[#080910] flex items-center justify-center shrink-0 border border-white/[0.08] shadow-inner">
          {iconMap[item.type] || iconMap.info}
        </div>

        <div className="flex-1 min-w-0 mt-1">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-mono font-medium tracking-widest uppercase text-text-muted">
              {item.type}
            </span>
            <span className="text-[10px] text-text-muted/60 font-mono opacity-0 group-hover:opacity-100 transition-opacity">
              {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </div>

          <div className="font-mono text-[13px] leading-relaxed text-text-body break-words">
            {item.text}
            {item.type === 'think' && (
              <span className="inline-block w-1.5 h-3.5 bg-warning-amber/80 ml-1.5 animate-cursor-blink align-middle rounded-[1px] shadow-[0_0_8px_rgba(240,152,78,0.5)]" />
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
};

// ── Suggestion Chip ─────────────────────────────────────────────

const SuggestionChip: React.FC<{
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}> = ({ icon, label, onClick }) => (
  <motion.button
    onClick={onClick}
    whileHover={{ scale: 1.03, y: -2 }}
    whileTap={{ scale: 0.97 }}
    className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.07] text-sm text-text-body hover:bg-white/[0.06] hover:border-accent-indigo/20 transition-all duration-200 group"
  >
    <div className="text-text-muted group-hover:text-accent-indigo transition-colors">
      {icon}
    </div>
    <span className="font-grotesque">{label}</span>
  </motion.button>
);

// ── Folder Selection Card ────────────────────────────────────────

const FolderSelectionCard: React.FC<{
  onSelect: (folderPath: string) => void;
  onCancel: () => void;
}> = ({ onSelect, onCancel }) => {
  const [isPicking, setIsPicking] = useState(false);

  const commonFolders = [
    { label: 'Desktop', path: '~/Desktop', icon: <Monitor className="w-4 h-4" /> },
    { label: 'Downloads', path: '~/Downloads', icon: <DownloadCloud className="w-4 h-4" /> },
    { label: 'Documents', path: '~/Documents', icon: <FileText className="w-4 h-4" /> },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      className="absolute bottom-24 left-0 right-0 z-40 flex justify-center px-6 pointer-events-none"
    >
      <div className="w-full max-w-lg dock-glass rounded-3xl p-6 pointer-events-auto border border-accent-indigo/20 shadow-[0_20px_60px_rgba(0,0,0,0.6),0_0_40px_rgba(124,109,250,0.15)] bg-[#0a0b10]/95 relative overflow-hidden">

        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-accent-indigo to-transparent opacity-50" />

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-accent-indigo/10 flex items-center justify-center border border-accent-indigo/20 shadow-inner">
              <FolderOpen className="w-5 h-5 text-accent-indigo" />
            </div>
            <div>
              <h3 className="text-white font-grotesque font-medium text-lg">Organize Workspace</h3>
              <p className="text-text-muted text-sm leading-tight">Which folder should I organize?</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center text-text-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-5">
          {commonFolders.map((f) => (
            <button
              key={f.label}
              onClick={() => onSelect(`Organize the files in my ${f.label} folder into neatly categorized subdirectories`)}
              className="flex flex-col items-center justify-center gap-2 py-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.05] hover:border-accent-indigo/30 transition-all group"
            >
              <div className="text-text-muted group-hover:text-accent-indigo transition-colors">{f.icon}</div>
              <span className="text-xs font-mono text-text-body">{f.label}</span>
            </button>
          ))}
        </div>

        <div className="relative">
          <div className="text-[10px] font-mono text-text-muted uppercase tracking-wider mb-2">Or browse your computer</div>

          <button
            onClick={async () => {
              try {
                setIsPicking(true);
                const result = await pickFolder();
                if (result.path) {
                  onSelect(`Organize the files in this folder: ${result.path} into categorized subdirectories`);
                }
              } catch (err) {
                console.error("Failed to pick folder", err);
              } finally {
                setIsPicking(false);
              }
            }}
            disabled={isPicking}
            className="w-full flex items-center justify-between gap-3 bg-[#05060a] hover:bg-[#0a0b12] border border-white/[0.08] hover:border-accent-indigo/40 rounded-xl px-4 py-3 transition-all group disabled:opacity-50 disabled:cursor-wait"
          >
            <div className="flex items-center gap-3">
              <HardDrive className="w-4 h-4 text-text-muted group-hover:text-accent-indigo transition-colors" />
              <span className="text-sm text-text-body font-grotesque">
                {isPicking ? 'Awaiting folder selection...' : 'Browse for folder...'}
              </span>
            </div>
            <div className="text-[10px] bg-white/5 px-2 py-1 rounded text-text-muted font-mono">
              NATIVE
            </div>
          </button>
        </div>

      </div>
    </motion.div>
  );
};

// ── Event History Panel ───────────────────────────────────────────

const EVENT_TYPE_CONFIG: Record<string, { icon: React.ReactNode; accent: string; label: string }> = {
  task_start: {
    icon: <Play className="w-3 h-3" />,
    accent: 'text-accent-indigo bg-accent-indigo/10',
    label: 'Task Started',
  },
  step: {
    icon: <Terminal className="w-3 h-3" />,
    accent: 'text-warning-amber bg-warning-amber/10',
    label: 'Step',
  },
  task_done: {
    icon: <CheckCircle2 className="w-3 h-3" />,
    accent: 'text-status-green bg-status-green/10',
    label: 'Completed',
  },
  task_error: {
    icon: <AlertCircle className="w-3 h-3" />,
    accent: 'text-danger-red bg-danger-red/10',
    label: 'Error',
  },
};

const EventHistoryPanel: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  events: EventRecord[];
  onClear: () => void;
}> = ({ isOpen, onClose, events, onClear }) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          />

          {/* Panel */}
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-0 left-0 bottom-0 w-[400px] bg-[#0c0d14] border-r border-white/[0.06] z-50 flex flex-col"
          >
            {/* Header */}
            <div className="h-14 border-b border-white/[0.06] flex items-center justify-between px-5">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-text-muted" />
                <span className="font-grotesque font-semibold text-sm text-white">Event History</span>
                <span className="text-[10px] font-mono text-text-muted px-2 py-0.5 rounded-md bg-white/5 border border-white/[0.06]">
                  {events.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {events.length > 0 && (
                  <button
                    onClick={onClear}
                    className="p-2 hover:bg-danger-red/10 rounded-lg text-text-muted hover:text-danger-red transition-colors"
                    title="Clear history"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={onClose}
                  className="p-2 hover:bg-white/5 rounded-lg text-text-muted transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Event list */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar">
              {events.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-text-muted">
                  <Clock className="w-8 h-8 mb-3 opacity-30" />
                  <p className="text-sm font-grotesque">No events yet</p>
                  <p className="text-xs mt-1 opacity-60">Run a task to see events here</p>
                </div>
              ) : (
                events.map((event) => {
                  const config = EVENT_TYPE_CONFIG[event.event_type] || EVENT_TYPE_CONFIG.step;
                  const displayText =
                    event.data.task || event.data.text || event.data.result || event.data.error || event.event_type;

                  return (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="flex items-start gap-3 p-3 rounded-xl bg-white/[0.02] border border-white/[0.05] hover:bg-white/[0.04] transition-colors group"
                    >
                      <div className={cn('p-1.5 rounded-lg shrink-0 mt-0.5', config.accent)}>
                        {config.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-mono text-text-muted uppercase tracking-wider">
                            {config.label}
                          </span>
                        </div>
                        <p className="text-xs font-mono text-text-body leading-relaxed break-words line-clamp-3">
                          {displayText}
                        </p>
                      </div>
                      <span className="text-[9px] text-text-muted font-mono shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        {new Date(event.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}
                      </span>
                    </motion.div>
                  );
                })
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

// ── Main View ────────────────────────────────────────────────────

export const MainAgentView = () => {
  const {
    status, logs, lastResult,
    runTask, stopTask, toggleSettings,
    eventHistory, clearEventHistory,
  } = useAgent();

  const [inputValue, setInputValue] = React.useState('');
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [showFolderSelector, setShowFolderSelector] = useState(false);
  const logsEndRef = useRef<HTMLDivElement>(null);

  const isIdle = status === 'idle' && logs.length === 0;
  const hasLogs = logs.length > 0;

  // Auto-scroll logs
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!inputValue.trim() || status === 'running') return;

    // Quick intercept if they literally type "organize folder" or something very close
    const lowerInput = inputValue.trim().toLowerCase();
    if (lowerInput === 'organize folder' || lowerInput === 'organize my desktop' || lowerInput === 'organize desktop') {
      setShowFolderSelector(true);
      return;
    }

    setShowFolderSelector(false); // Make sure it closs
    runTask(inputValue);
    setInputValue('');
  };

  const handleSuggestion = (prompt: string) => {
    if (prompt === 'OPEN_FOLDER_SELECTOR') {
      setShowFolderSelector(true);
      return;
    }
    setInputValue(prompt);
    setShowFolderSelector(false);
    runTask(prompt);
  };

  return (
    <div className="h-screen w-full bg-[#030408] flex flex-col relative overflow-hidden font-grotesque">

      {/* Deep Space Animated Gradients */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-30%] left-[-20%] w-[80%] h-[80%] bg-accent-indigo/[0.05] rounded-[100%] blur-[120px] mix-blend-screen animate-gradient-xy" />
        <div className="absolute bottom-[-30%] right-[-20%] w-[80%] h-[80%] bg-accent-teal/[0.03] rounded-[100%] blur-[120px] mix-blend-screen animate-gradient-xy" style={{ animationDelay: '-7.5s' }} />
        <div className="absolute top-[20%] right-[10%] w-[40%] h-[40%] bg-status-green/[0.02] rounded-[100%] blur-[100px] mix-blend-screen animate-gradient-xy" style={{ animationDelay: '-3s' }} />
      </div>

      <SettingsPanel />
      <EventHistoryPanel
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        events={eventHistory}
        onClear={clearEventHistory}
      />

      {/* ── Top Bar ─────────────────────────────────────────── */}
      <header className="h-14 border-b border-white/[0.06] flex items-center justify-between px-6 shrink-0 bg-bg-dark/80 backdrop-blur-xl z-20">
        <div className="flex items-center gap-3">
          {/* Status dot */}
          <div className="relative flex items-center justify-center w-4 h-4">
            <div
              className={cn(
                "w-2 h-2 rounded-full transition-colors duration-300",
                status === 'idle' && "bg-status-green animate-dot-idle",
                status === 'running' && "bg-warning-amber animate-dot-running",
                status === 'error' && "bg-danger-red animate-dot-error"
              )}
            />
          </div>
          <span className="font-grotesque font-semibold text-sm text-white">NoWork</span>
          <span className="text-[10px] font-mono text-text-muted px-2 py-0.5 rounded-md bg-white/5 border border-white/[0.06]">
            {status}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsHistoryOpen(true)}
            className="p-2 hover:bg-white/5 rounded-lg text-text-muted hover:text-white transition-colors"
            title="Event History"
          >
            <Clock className="w-4 h-4" />
          </button>
          <button
            onClick={toggleSettings}
            className="p-2 hover:bg-white/5 rounded-lg text-text-muted hover:text-white transition-colors"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ── Main Content ──────────────────────────────────── */}
      <main className="flex-1 flex flex-col items-center overflow-hidden">

        {/* IDLE: Complete Hero State */}
        <AnimatePresence mode="wait">
          {isIdle && (
            <motion.div
              key="hero"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
              className="flex-1 flex flex-col items-center justify-center w-full max-w-2xl mx-auto px-6 z-10"
            >
              {/* Massive ambient orb */}
              <div className="relative mb-12">
                <div className="absolute inset-0 bg-accent-indigo/20 blur-[60px] rounded-full scale-150 animate-pulse" />
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 30, repeat: Infinity, ease: "linear" }}
                  className="w-24 h-24 rounded-[2rem] bg-gradient-to-br from-[#121420] to-[#080910] border border-white/[0.08] flex items-center justify-center relative z-10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.1),0_20px_40px_rgba(0,0,0,0.5)]"
                >
                  <Sparkles className="w-10 h-10 text-accent-indigo drop-shadow-[0_0_15px_rgba(124,109,250,0.5)]" />
                </motion.div>
              </div>

              <h1 className="text-4xl font-grotesque font-bold text-white mb-4 text-center tracking-tight drop-shadow-lg">
                How can I help you today?
              </h1>
              <p className="text-text-muted/60 text-[15px] mb-12 text-center max-w-md leading-relaxed">
                Connect your thoughts to actions. Run commands, search the web, and control your system entirely through natural language.
              </p>

              {/* Suggestions grid */}
              <div className="grid grid-cols-2 gap-4 w-full max-w-xl">
                <SuggestionChip
                  icon={<Terminal className="w-[18px] h-[18px]" />}
                  label="Check system info"
                  onClick={() => handleSuggestion("Run a command to check my system information and memory usage")}
                />
                <SuggestionChip
                  icon={<Search className="w-[18px] h-[18px]" />}
                  label="Search the web"
                  onClick={() => handleSuggestion("Search the web for the latest advancements in AI models")}
                />
                <SuggestionChip
                  icon={<AppWindow className="w-[18px] h-[18px]" />}
                  label="Organize workspace"
                  onClick={() => handleSuggestion("OPEN_FOLDER_SELECTOR")}
                />
                <SuggestionChip
                  icon={<Settings className="w-[18px] h-[18px]" />}
                  label="Configure settings"
                  onClick={toggleSettings}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ACTIVE: Unified Timeline Feed */}
        <AnimatePresence>
          {hasLogs && (
            <motion.div
              key="logs"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex-1 w-full max-w-3xl mx-auto overflow-hidden flex flex-col pt-6 z-10"
            >
              {/* Top gradient mask for smooth scrolling appearance */}
              <div className="h-10 shrink-0 w-full bg-gradient-to-b from-[#030408] to-transparent absolute top-14 left-0 right-0 z-20 pointer-events-none" />

              {/* Scrolling Timeline Area */}
              <div className="flex-1 overflow-y-auto pr-6 pl-6 custom-scrollbar pb-32 pt-4 relative">

                {/* Main continuous trace line behind nodes */}
                <div className="absolute left-[35px] top-6 bottom-8 w-[2px] bg-white/[0.03] rounded-full pointer-events-none" />

                <div className="space-y-6 relative">
                  {logs.map((log, index) => (
                    <TimelineNode
                      key={log.id}
                      item={log}
                      isLast={index === logs.length - 1 && status !== 'running' && !lastResult}
                    />
                  ))}

                  {/* Active running indicator on timeline */}
                  {status === 'running' && (
                    <motion.div
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className="relative pl-10 pt-2"
                    >
                      <div className="absolute left-[8px] top-[14px] w-2 h-2 rounded-full bg-accent-indigo shadow-[0_0_15px_rgba(124,109,250,0.8)] animate-pulse" />
                      <div className="h-6 w-[2px] bg-gradient-to-b from-accent-indigo/50 to-transparent absolute left-[11px] top-6" />

                      <div className="font-mono text-xs text-accent-indigo animate-pulse ml-2">
                        Working...
                      </div>
                    </motion.div>
                  )}

                  {/* Final Result Card attached to timeline */}
                  {lastResult && status === 'idle' && (
                    <motion.div
                      initial={{ opacity: 0, y: 15 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.1 }}
                      className="relative pl-10 mt-8 mb-4 group"
                    >
                      <div className="absolute left-[6px] top-[24px] w-3 h-3 rounded-full bg-status-green shadow-[0_0_20px_rgba(16,185,129,0.5)] border-2 border-[#030408]" />

                      <div className="node-glass relative p-6 rounded-2xl bg-gradient-to-br from-status-green/[0.08] to-transparent border-status-green/20">
                        <div className="flex items-center gap-3 mb-4">
                          <div className="w-8 h-8 rounded-full bg-status-green/10 flex items-center justify-center">
                            <CheckCircle2 className="w-4 h-4 text-status-green" />
                          </div>
                          <span className="text-sm font-mono text-status-green uppercase tracking-widest font-semibold drop-shadow-md">
                            Task Completed
                          </span>
                        </div>
                        <p className="text-[15px] text-white leading-relaxed font-grotesque pl-1 drop-shadow-sm">
                          {lastResult}
                        </p>
                      </div>
                    </motion.div>
                  )}

                  <div ref={logsEndRef} className="h-4" />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* ── Folder Selection Overlay ─────────────────────── */}
      <AnimatePresence>
        {showFolderSelector && (
          <FolderSelectionCard
            onSelect={(fullPrompt) => {
              setShowFolderSelector(false);
              setInputValue(fullPrompt); // Optional: prepopulate input if you want it visible
              runTask(fullPrompt);
            }}
            onCancel={() => setShowFolderSelector(false)}
          />
        )}
      </AnimatePresence>

      {/* ── Floating Command Dock ─────────────────────────── */}
      <div className="absolute bottom-8 left-0 right-0 px-6 z-30 pointer-events-none flex justify-center">
        <div className="w-full max-w-2xl pointer-events-auto">
          <motion.div
            initial={false}
            animate={{
              y: hasLogs && status === 'idle' ? 0 : 0,
              scale: 1
            }}
            className="dock-glass rounded-[2rem] p-2 relative group"
          >
            {/* Dock ambient glow */}
            <div className="absolute -inset-4 bg-gradient-to-r from-accent-indigo/10 via-transparent to-accent-teal/10 rounded-[3rem] blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-700 pointer-events-none" />

            <form onSubmit={handleSubmit} className="relative flex items-center gap-3">

              <div className="pl-5 py-2 flex-1 relative">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(event) => setInputValue(event.target.value)}
                  onFocus={() => { if (isIdle) setShowFolderSelector(false); }}
                  placeholder="Ask me anything..."
                  disabled={status === 'running'}
                  className="w-full bg-transparent text-[16px] text-white placeholder:text-text-muted/40 focus:outline-none font-grotesque disabled:opacity-50"
                  autoFocus
                />
              </div>

              {/* Status & Provider Indicator injected right into the dock */}
              <div className="hidden sm:flex items-center px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/[0.05] mr-1">
                <FooterModelIndicator />
              </div>

              <button
                type="button"
                onClick={status === 'running' ? stopTask : () => inputValue.trim() && runTask(inputValue)}
                disabled={status !== 'running' && !inputValue.trim()}
                className={cn(
                  "w-12 h-12 rounded-[1.25rem] flex items-center justify-center transition-all duration-300 shrink-0",
                  status === 'running'
                    ? "bg-danger-red/10 text-danger-red hover:bg-danger-red/20 shadow-[inset_0_0_10px_rgba(255,94,94,0.2)]"
                    : inputValue.trim()
                      ? "bg-accent-indigo text-white shadow-[0_4px_15px_rgba(124,109,250,0.4),inset_0_1px_1px_rgba(255,255,255,0.4)] hover:scale-105 hover:bg-[#8b7dfa]"
                      : "bg-white/[0.04] text-text-muted cursor-not-allowed"
                )}
              >
                {status === 'running' ? (
                  <Square className="w-4 h-4 fill-current" />
                ) : (
                  <Send className="w-[18px] h-[18px] ml-0.5" />
                )}
              </button>
            </form>
          </motion.div>

          <div className="mt-4 flex justify-center opacity-40 hover:opacity-100 transition-opacity">
            <div className="flex items-center gap-2 text-[10px] text-text-muted font-mono bg-[#030408]/50 backdrop-blur px-3 py-1 rounded-full">
              <span>Toggle input</span>
              <kbd className="bg-white/10 px-1.5 py-0.5 rounded text-white font-mono text-[9px] border border-white/10">
                Ctrl+Space
              </kbd>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
