import React, { useState, Suspense, lazy } from 'react';
import { AuthProvider } from './context/AuthContext';
import { StudioProvider } from './context/StudioContext';
import { EconomyProvider } from './context/EconomyContext';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { SacredOverlay } from './components/layout/SacredOverlay';
import { NotificationBanner } from './components/common/NotificationBanner';
import { RefreshCw } from 'lucide-react';
import type { UserProfile } from './types';

// Lazy load views for optimized chunk splitting and fast First Contentful Paint (FCP)
const HomeView = lazy(() => import('./components/views/HomeView').then(m => ({ default: m.HomeView })));
const CreatorNetworkView = lazy(() => import('./components/views/CreatorNetworkView').then(m => ({ default: m.CreatorNetworkView })));
const StudiosView = lazy(() => import('./components/views/StudiosView').then(m => ({ default: m.StudiosView })));
const AscensionView = lazy(() => import('./components/views/AscensionView').then(m => ({ default: m.AscensionView })));
const MarketplaceView = lazy(() => import('./components/views/MarketplaceView').then(m => ({ default: m.MarketplaceView })));
const TreasuryEconomyView = lazy(() => import('./components/views/TreasuryEconomyView').then(m => ({ default: m.TreasuryEconomyView })));
const CodexView = lazy(() => import('./components/views/CodexView').then(m => ({ default: m.CodexView })));
const LoginView = lazy(() => import('./components/views/LoginView').then(m => ({ default: m.LoginView })));
const SignupView = lazy(() => import('./components/views/SignupView').then(m => ({ default: m.SignupView })));
const AuthCallbackView = lazy(() => import('./components/views/AuthCallbackView').then(m => ({ default: m.AuthCallbackView })));
const DevSimulatorHub = lazy(() => import('./components/dev/DevSimulatorHub').then(m => ({ default: m.DevSimulatorHub })));

const AuthModal = lazy(() => import('./components/modals/AuthModal').then(m => ({ default: m.AuthModal })));
const CreateStudioModal = lazy(() => import('./components/modals/CreateStudioModal').then(m => ({ default: m.CreateStudioModal })));
const ProfileModal = lazy(() => import('./components/modals/ProfileModal').then(m => ({ default: m.ProfileModal })));

export const AppContent: React.FC = () => {
  const [currentTab, setCurrentTab] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname;
      if (path.startsWith('/auth/callback') || window.location.search.includes('code=') || window.location.hash.includes('access_token=')) {
        return 'auth_callback';
      }
    }
    return 'home';
  });

  const [showSacredGrid, setShowSacredGrid] = useState<boolean>(false);

  // Modal states
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [showCreateStudioModal, setShowCreateStudioModal] = useState<boolean>(false);
  const [inspectedProfile, setInspectedProfile] = useState<{ profile: UserProfile; mode: 'view' | 'collaborate' } | null>(null);

  const fallbackLoader = (
    <div className="w-full flex-1 flex flex-col items-center justify-center py-32 space-y-4 font-mono text-xs text-slate-400">
      <div className="w-12 h-12 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-400 shadow-[0_0_20px_-5px_#38bdf8]">
        <RefreshCw className="w-6 h-6 animate-spin text-sky-400" />
      </div>
      <span>SYNCHRONIZING PRODUCTION NODE...</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-[#f8fafc] flex flex-col justify-between selection:bg-sky-500 selection:text-black relative font-sans">
      
      {/* Universal Async Toast / Status Banner */}
      <NotificationBanner />

      {/* Sacred Geometry Toggleable Grid Overlay */}
      <SacredOverlay show={showSacredGrid} />

      {/* Main Navigation Hub */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onOpenAuthModal={() => setShowAuthModal(true)}
        onOpenCodex={() => setCurrentTab('codex')}
        showSacredGrid={showSacredGrid}
        setShowSacredGrid={setShowSacredGrid}
      />

      {/* Main View Container with Suspense Code-Splitting */}
      <main className="flex-1 w-full relative z-10 flex flex-col">
        <Suspense fallback={fallbackLoader}>
          {currentTab === 'home' && (
            <HomeView
              setCurrentTab={setCurrentTab}
              onOpenCodex={() => setCurrentTab('codex')}
            />
          )}

          {currentTab === 'network' && (
            <CreatorNetworkView
              onInspectProfile={(profile) => setInspectedProfile({ profile, mode: 'view' })}
              onInviteCollaboration={(profile) => setInspectedProfile({ profile, mode: 'collaborate' })}
            />
          )}

          {currentTab === 'studios' && (
            <StudiosView 
              onOpenCreateModal={() => setShowCreateStudioModal(true)} 
              onRequireAuth={() => setCurrentTab('login')} 
            />
          )}

          {currentTab === 'ascension' && <AscensionView />}

          {currentTab === 'nexus' && <MarketplaceView />}

          {currentTab === 'treasury' && <TreasuryEconomyView />}

          {currentTab === 'login' && (
            <LoginView
              onSuccessRedirect={() => setCurrentTab('studios')}
              onNavigateToSignup={() => setCurrentTab('signup')}
            />
          )}

          {currentTab === 'signup' && (
            <SignupView
              onSuccessRedirect={() => setCurrentTab('studios')}
              onNavigateToLogin={() => setCurrentTab('login')}
            />
          )}

          {currentTab === 'auth_callback' && (
            <AuthCallbackView
              onSuccessRedirect={() => {
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, document.title, '/');
                }
                setCurrentTab('studios');
              }}
              onNavigateToLogin={() => {
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, document.title, '/');
                }
                setCurrentTab('login');
              }}
            />
          )}

          {currentTab === 'codex' && (
            <CodexView
              onBackToHome={() => setCurrentTab('home')}
              showSacredGrid={showSacredGrid}
              setShowSacredGrid={setShowSacredGrid}
            />
          )}
        </Suspense>
      </main>

      {/* System Footer */}
      <Footer
        onOpenCodex={() => setCurrentTab('codex')}
        setCurrentTab={setCurrentTab}
      />

      {/* Internal Development Testing Simulator (Development Mode Only) */}
      <Suspense fallback={null}>
        <DevSimulatorHub />
      </Suspense>

      {/* Modals */}
      <Suspense fallback={null}>
        {showAuthModal && <AuthModal onClose={() => setShowAuthModal(false)} />}
        {showCreateStudioModal && <CreateStudioModal onClose={() => setShowCreateStudioModal(false)} />}
        {inspectedProfile && (
          <ProfileModal
            profile={inspectedProfile.profile}
            initialMode={inspectedProfile.mode}
            onClose={() => setInspectedProfile(null)}
          />
        )}
      </Suspense>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <StudioProvider>
        <EconomyProvider>
          <AppContent />
        </EconomyProvider>
      </StudioProvider>
    </AuthProvider>
  );
}
