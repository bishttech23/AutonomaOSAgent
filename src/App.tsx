import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/layout/AppShell';
import { AgentsModule } from './components/modules/AgentsModule';
import { AnalyticsWorkflowsModule } from './components/modules/AnalyticsWorkflowsModule';
import { CommercialFinanceModule } from './components/modules/CommercialFinanceModule';
import { DeliveryPortalModule } from './components/modules/DeliveryPortalModule';
import { EngagementModule } from './components/modules/EngagementModule';
import { ExecutiveCommandCenter } from './components/modules/ExecutiveCommandCenter';
import { GovernanceAdminModule } from './components/modules/GovernanceAdminModule';
import { RevenueCrmModule } from './components/modules/RevenueCrmModule';
import { AuthPage } from './components/public/AuthPage';
import { DocumentationPage } from './components/public/DocumentationPage';
import { HomePage } from './components/public/HomePage';
import { BusinessOsProvider, useBusinessOs } from './lib/store';

function ActiveModuleRouter() {
  const { activeModule } = useBusinessOs();

  switch (activeModule) {
    case 'overview':
      return <ExecutiveCommandCenter />;
    case 'agents':
      return <AgentsModule />;
    case 'crm':
      return <RevenueCrmModule mode="crm" />;
    case 'leads':
      return <RevenueCrmModule mode="leads" />;
    case 'pipeline':
      return <RevenueCrmModule mode="pipeline" />;
    case 'retention':
      return <RevenueCrmModule mode="retention" />;
    case 'proposals':
      return <CommercialFinanceModule mode="proposals" />;
    case 'agreements':
      return <CommercialFinanceModule mode="agreements" />;
    case 'invoices':
      return <CommercialFinanceModule mode="invoices" />;
    case 'projects':
      return <DeliveryPortalModule mode="projects" />;
    case 'portal':
      return <DeliveryPortalModule mode="portal" />;
    case 'deliverables':
      return <DeliveryPortalModule mode="deliverables" />;
    case 'communications':
      return <EngagementModule mode="communications" />;
    case 'followups':
      return <EngagementModule mode="followups" />;
    case 'knowledge':
      return <EngagementModule mode="knowledge" />;
    case 'analytics':
      return <AnalyticsWorkflowsModule mode="analytics" />;
    case 'workflows':
      return <AnalyticsWorkflowsModule mode="workflows" />;
    case 'integrations':
      return <AnalyticsWorkflowsModule mode="integrations" />;
    case 'team':
      return <GovernanceAdminModule mode="team" />;
    case 'billing':
      return <GovernanceAdminModule mode="billing" />;
    case 'audit':
      return <GovernanceAdminModule mode="audit" />;
    case 'settings':
      return <GovernanceAdminModule mode="settings" />;
    case 'docs':
      return <DocumentationPage />;
    default:
      return <ExecutiveCommandCenter />;
  }
}

type PublicScreen = 'home' | 'auth' | 'docs' | 'app';

function RootRouter() {
  const { user, authReady } = useBusinessOs();
  const [screen, setScreen] = useState<PublicScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'app';
      if (params.get('page') === 'docs') return 'docs';
      if (params.get('page') === 'login' || params.get('page') === 'signup') return 'auth';
    }
    return 'home';
  });
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('page') === 'signup') return 'signup';
    }
    return 'signin';
  });

  // Automatically enter the dashboard once signed in
  useEffect(() => {
    if (authReady && user && screen === 'auth') {
      setScreen('app');
    }
  }, [authReady, user, screen]);

  const openAuth = (mode: 'signin' | 'signup') => {
    setAuthMode(mode);
    setScreen('auth');
  };

  if (screen === 'home') {
    return (
      <HomePage
        isSignedIn={Boolean(user)}
        onNavigateAuth={openAuth}
        onOpenDocs={() => setScreen('docs')}
        onEnterWorkspace={() => setScreen('app')}
      />
    );
  }

  if (screen === 'docs') {
    return (
      <DocumentationPage
        standalone
        onBackHome={() => setScreen('home')}
        onNavigateAuth={openAuth}
      />
    );
  }

  if (screen === 'auth') {
    return (
      <AuthPage
        initialMode={authMode}
        onBackHome={() => setScreen('home')}
        onOpenDocs={() => setScreen('docs')}
        onEnterLocalSession={() => setScreen('app')}
      />
    );
  }

  return (
    <AppShell
      onOpenAuth={() => openAuth('signin')}
      onSignedOut={() => setScreen('home')}
      onGoHome={() => setScreen('home')}
    >
      <ActiveModuleRouter />
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BusinessOsProvider>
        <RootRouter />
      </BusinessOsProvider>
    </ErrorBoundary>
  );
}
