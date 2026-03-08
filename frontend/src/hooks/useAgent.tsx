/**
 * Core agent state management hook. Handles WebSocket communication with the
 * backend agent, permissions management via REST API, and all UI state.
 */
import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchPermissions, savePermissions, WS_URL, PERMISSION_KEY_MAP,
  fetchEvents, clearEvents, type EventRecord,
} from '../lib/api';

// ── Types ──────────────────────────────────────────────────────

export type Permission = {
  id: string;
  name: string;
  description: string;
  icon: React.ReactNode;
  isHighRisk: boolean;
  enabled: boolean;
};

export type LogItem = {
  id: string;
  type: 'tool' | 'success' | 'think' | 'error' | 'info';
  text: string;
  timestamp: number;
};

interface AgentContextType {
  permissions: Permission[];
  togglePermission: (id: string) => void;
  hasOnboarded: boolean;
  completeOnboarding: () => Promise<void>;

  // Agent State
  status: 'idle' | 'running' | 'error';
  logs: LogItem[];
  addLog: (item: Omit<LogItem, 'id' | 'timestamp'>) => void;
  lastResult: string;
  runTask: (task: string) => void;
  stopTask: () => void;

  // Event History
  eventHistory: EventRecord[];
  loadEventHistory: () => Promise<void>;
  clearEventHistory: () => Promise<void>;

  // UI State
  isSettingsOpen: boolean;
  toggleSettings: () => void;
}

const AgentContext = createContext<AgentContextType | undefined>(undefined);

export const useAgent = () => {
  const context = useContext(AgentContext);
  if (!context) throw new Error('useAgent must be used within AgentProvider');
  return context;
};

// ── Default permissions ─────────────────────────────────────────

const DEFAULT_PERMISSIONS: Permission[] = [
  { id: 'fs', name: 'File System', description: 'Read and write files', icon: null, isHighRisk: true, enabled: true },
  { id: 'screen', name: 'Screen Access', description: 'View screen content', icon: null, isHighRisk: false, enabled: false },
  { id: 'web', name: 'Web & Network', description: 'Access the internet', icon: null, isHighRisk: false, enabled: true },
  { id: 'terminal', name: 'Terminal', description: 'Execute commands', icon: null, isHighRisk: true, enabled: false },
  { id: 'input', name: 'Keyboard & Mouse', description: 'Control input devices', icon: null, isHighRisk: true, enabled: false },
  { id: 'apps', name: 'Launch Apps', description: 'Open applications', icon: null, isHighRisk: false, enabled: true },
];

// ── Helper: classify a backend log line by its emoji prefix ──────

function classifyLogType(text: string): LogItem['type'] {
  if (text.startsWith('🤔')) return 'think';
  if (text.startsWith('🔧')) return 'tool';
  if (text.startsWith('✅')) return 'success';
  if (text.startsWith('❌')) return 'error';
  return 'info';
}

// ── Provider ─────────────────────────────────────────────────────

export const AgentProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [hasOnboarded, setHasOnboarded] = useState(false);
  const [permissions, setPermissions] = useState<Permission[]>(DEFAULT_PERMISSIONS);

  const [status, setStatus] = useState<'idle' | 'running' | 'error'>('idle');
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [lastResult, setLastResult] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [eventHistory, setEventHistory] = useState<EventRecord[]>([]);

  const websocketRef = useRef<WebSocket | null>(null);

  // ── Load permissions from backend on mount ──

  useEffect(() => {
    fetchPermissions()
      .then((backendPermissions) => {
        // Reverse-map backend keys to frontend IDs
        const reverseMap: Record<string, string> = {};
        for (const [frontendId, backendKey] of Object.entries(PERMISSION_KEY_MAP)) {
          reverseMap[backendKey] = frontendId;
        }

        setPermissions((previous) =>
          previous.map((permission) => {
            const backendKey = PERMISSION_KEY_MAP[permission.id];
            if (backendKey && backendKey in backendPermissions) {
              return { ...permission, enabled: backendPermissions[backendKey] };
            }
            return permission;
          })
        );
      })
      .catch((error) => {
        console.warn('Could not load permissions from backend:', error);
      });
  }, []);

  // ── Event history management ──

  const loadEventHistory = useCallback(async () => {
    try {
      const events = await fetchEvents();
      setEventHistory(events);
    } catch (error) {
      console.warn('Could not load event history:', error);
    }
  }, []);

  const clearEventHistoryAction = useCallback(async () => {
    try {
      await clearEvents();
      setEventHistory([]);
    } catch (error) {
      console.warn('Could not clear event history:', error);
    }
  }, []);

  // Load event history on mount
  useEffect(() => {
    loadEventHistory();
  }, [loadEventHistory]);

  // ── Permission toggling ──

  const togglePermission = useCallback((id: string) => {
    setPermissions((previous) =>
      previous.map((permission) =>
        permission.id === id ? { ...permission, enabled: !permission.enabled } : permission
      )
    );
  }, []);

  // ── Onboarding: save permissions to backend, then proceed ──

  const completeOnboarding = useCallback(async () => {
    try {
      await savePermissions(permissions);
    } catch (error) {
      console.error('Failed to save permissions:', error);
    }
    setHasOnboarded(true);
  }, [permissions]);

  // ── Log management ──

  const addLog = useCallback((item: Omit<LogItem, 'id' | 'timestamp'>) => {
    const newLog: LogItem = {
      ...item,
      id: Math.random().toString(36).substring(2, 11),
      timestamp: Date.now(),
    };
    setLogs((previous) => [...previous, newLog]);
  }, []);

  // ── Run a task via WebSocket ──

  const runTask = useCallback((prompt: string) => {
    if (status === 'running') return;

    setStatus('running');
    setLogs([]);
    setLastResult('');

    const websocket = new WebSocket(WS_URL);
    websocketRef.current = websocket;

    websocket.onopen = () => {
      websocket.send(JSON.stringify({ task: prompt }));
    };

    websocket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);

        if (message.type === 'status') {
          if (message.value === 'running') {
            setStatus('running');
          } else if (message.value === 'idle') {
            setStatus('idle');
          }
        } else if (message.type === 'log') {
          const logType = classifyLogType(message.text);
          const logText = message.text.replace(/^[🤔🔧✅❌]\s*/, '');
          setLogs((previous) => [
            ...previous,
            {
              id: Math.random().toString(36).substring(2, 11),
              type: logType,
              text: logText,
              timestamp: Date.now(),
            },
          ]);
        } else if (message.type === 'done') {
          setLastResult(message.result || 'Task completed.');
          setLogs((previous) => [
            ...previous,
            {
              id: Math.random().toString(36).substring(2, 11),
              type: 'success',
              text: message.result || 'Task completed.',
              timestamp: Date.now(),
            },
          ]);
          // Refresh event history after task finishes
          loadEventHistory();
        }
      } catch (parseError) {
        console.error('Failed to parse WebSocket message:', parseError);
      }
    };

    websocket.onerror = () => {
      setStatus('error');
      setLogs((previous) => [
        ...previous,
        {
          id: Math.random().toString(36).substring(2, 11),
          type: 'error',
          text: 'WebSocket connection error. Is the backend running?',
          timestamp: Date.now(),
        },
      ]);
    };

    websocket.onclose = () => {
      // Only mark idle if we didn't already set an error state
      setStatus((currentStatus) => (currentStatus === 'error' ? 'error' : 'idle'));
    };
  }, [status]);

  // ── Stop a running task ──

  const stopTask = useCallback(() => {
    if (websocketRef.current) {
      websocketRef.current.close();
      websocketRef.current = null;
    }
    setStatus('idle');
    setLogs((previous) => [
      ...previous,
      {
        id: Math.random().toString(36).substring(2, 11),
        type: 'info',
        text: 'Task stopped by user.',
        timestamp: Date.now(),
      },
    ]);
  }, []);

  // ── Cleanup WebSocket on unmount ──

  useEffect(() => {
    return () => {
      if (websocketRef.current) {
        websocketRef.current.close();
      }
    };
  }, []);

  const toggleSettings = useCallback(() => setIsSettingsOpen((previous) => !previous), []);

  return (
    <AgentContext.Provider
      value={{
        permissions,
        togglePermission,
        hasOnboarded,
        completeOnboarding,
        status,
        logs,
        addLog,
        lastResult,
        runTask,
        stopTask,
        eventHistory,
        loadEventHistory,
        clearEventHistory: clearEventHistoryAction,
        isSettingsOpen,
        toggleSettings,
      }}
    >
      {children}
    </AgentContext.Provider>
  );
};
