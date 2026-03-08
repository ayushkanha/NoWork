/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { AgentProvider, useAgent } from './hooks/useAgent';
import { SettingsProvider } from './hooks/useSettings';
import { OnboardingView } from './views/OnboardingView';
import { MainAgentView } from './views/MainAgentView';

const AppContent = () => {
  const { hasOnboarded } = useAgent();
  return hasOnboarded ? <MainAgentView /> : <OnboardingView />;
};

export default function App() {
  return (
    <AgentProvider>
      <SettingsProvider>
        <AppContent />
      </SettingsProvider>
    </AgentProvider>
  );
}
