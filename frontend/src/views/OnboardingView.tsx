import React from 'react';
import { useAgent } from '../hooks/useAgent';
import { motion } from 'framer-motion';
import { Shield, Monitor, Globe, Terminal, Keyboard, AppWindow, AlertTriangle, Check, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';

const PermissionRow = ({ permission, onToggle }: { permission: any, onToggle: (id: string) => void }) => {
    const isHighRisk = permission.id === 'terminal' || permission.id === 'fs' || permission.id === 'input';
    const [isPulsing, setIsPulsing] = React.useState(false);

    const handleToggle = () => {
        if (!permission.enabled && isHighRisk) {
            setIsPulsing(true);
            setTimeout(() => setIsPulsing(false), 600);
        }
        onToggle(permission.id);
    };

    return (
        <motion.div
            className={cn(
                "flex items-center justify-between p-4 rounded-xl border transition-all duration-300",
                permission.enabled
                    ? "bg-surface border-accent-indigo/30 shadow-[0_0_15px_rgba(124,109,250,0.05)]"
                    : "bg-white/5 border-white/5 hover:bg-white/10",
                isPulsing && "bg-danger-red/15 border-danger-red/30"
            )}
            animate={isPulsing ? { scale: [1, 1.02, 1] } : {}}
            transition={{ duration: 0.2 }}
        >
            <div className="flex items-center gap-4">
                <div className={cn(
                    "w-10 h-10 rounded-lg flex items-center justify-center transition-colors duration-300",
                    permission.enabled ? "bg-accent-indigo/10 text-accent-indigo" : "bg-white/5 text-text-muted",
                    isPulsing && "text-danger-red bg-danger-red/10"
                )}>
                    {permission.id === 'fs' && <Shield className="w-5 h-5" />}
                    {permission.id === 'screen' && <Monitor className="w-5 h-5" />}
                    {permission.id === 'web' && <Globe className="w-5 h-5" />}
                    {permission.id === 'terminal' && <Terminal className="w-5 h-5" />}
                    {permission.id === 'input' && <Keyboard className="w-5 h-5" />}
                    {permission.id === 'apps' && <AppWindow className="w-5 h-5" />}
                </div>
                <div>
                    <div className="flex items-center gap-2">
                        <h3 className="font-medium text-sm text-white">{permission.name}</h3>
                        {isHighRisk && (
                            <motion.span
                                animate={isPulsing ? { scale: [1, 1.1, 1] } : {}}
                                className="text-[10px] uppercase tracking-wider font-mono text-warning-amber bg-warning-amber/10 px-1.5 py-0.5 rounded"
                            >
                                Risk
                            </motion.span>
                        )}
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">{permission.description}</p>
                </div>
            </div>
            <button
                onClick={handleToggle}
                className={cn(
                    "w-11 h-6 rounded-full relative transition-colors duration-300 focus:outline-none",
                    permission.enabled ? "bg-accent-indigo" : "bg-white/10",
                    isPulsing && "bg-danger-red"
                )}
            >
                <motion.div
                    className="absolute top-1 left-1 w-4 h-4 rounded-full bg-white shadow-sm"
                    animate={{ x: permission.enabled ? 20 : 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                />
            </button>
        </motion.div>
    );
};

export const OnboardingView = () => {
    const { permissions, togglePermission, completeOnboarding } = useAgent();
    const [isSaving, setIsSaving] = React.useState(false);

    const handleComplete = async () => {
        setIsSaving(true);
        await completeOnboarding();
    };

    return (
        <div className="h-screen w-full bg-bg-dark relative overflow-y-auto">
            {/* Background ambient glow */}
            <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-accent-indigo/5 rounded-full blur-[120px] pointer-events-none" />

            <div className="min-h-full flex items-center justify-center p-6">
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className="w-full max-w-[560px] bg-surface/80 backdrop-blur-xl border border-border-subtle rounded-2xl p-8 shadow-2xl relative z-10 my-8"
                >
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1, duration: 0.4 }}
                        className="text-center mb-8"
                    >
                        <div className="w-12 h-12 bg-accent-indigo/20 rounded-xl flex items-center justify-center mx-auto mb-4 text-accent-indigo">
                            <Shield className="w-6 h-6" />
                        </div>
                        <h1 className="text-2xl font-grotesque font-semibold text-white mb-2">Agent Permissions</h1>
                        <p className="text-text-muted text-sm">Configure what this agent can access on your system.<br />You can change these later in settings.</p>
                    </motion.div>

                    <div className="space-y-3 mb-8">
                        {permissions.map((p, i) => (
                            <motion.div
                                key={p.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 + (i * 0.08), duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                            >
                                <PermissionRow permission={p} onToggle={togglePermission} />
                            </motion.div>
                        ))}
                    </div>

                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.8 }}
                        className="bg-warning-amber/10 border border-warning-amber/20 rounded-lg p-3 mb-8 flex items-start gap-3"
                    >
                        <AlertTriangle className="w-4 h-4 text-warning-amber shrink-0 mt-0.5" />
                        <p className="text-xs text-warning-amber/90 leading-relaxed">
                            Granting <strong>Terminal</strong> or <strong>File System</strong> access allows the agent to modify your computer.
                            Review actions carefully before confirming.
                        </p>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.9, duration: 0.4 }}
                        className="sticky bottom-0 pt-4 bg-surface/80 backdrop-blur-xl -mx-8 px-8 pb-0 border-t border-transparent rounded-b-2xl"
                    >
                        <button
                            onClick={handleComplete}
                            disabled={isSaving}
                            className="w-full py-3 bg-accent-indigo hover:bg-accent-indigo/90 text-white font-medium rounded-xl transition-colors shadow-lg shadow-accent-indigo/20 flex items-center justify-center gap-2"
                        >
                            {isSaving ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <span>Save & Launch Agent</span>
                                    <Check className="w-4 h-4" />
                                </>
                            )}
                        </button>
                    </motion.div>
                </motion.div>
            </div>
        </div>
    );
};
