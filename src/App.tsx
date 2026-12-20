import { useEffect, useState } from 'react';
import type { Session, Subscription } from '@supabase/supabase-js';
import { StudioEditor } from '@/components/StudioEditor';
import { AuthScreen } from '@/components/AuthScreen';
import { VerifyEmployee } from '@/pages/VerifyEmployee';
import { GlassCard, GlassButton } from '@/components/ui/GlassComponents';
import { Smartphone, Monitor, Download } from 'lucide-react';
import { getSupabaseClient } from '@/lib/supabase';

function App() {
  const verifyMatch = typeof window !== 'undefined' ? window.location.pathname.match(/^\/verify\/([^/]+)\/?$/) : null;
  if (verifyMatch?.[1]) {
    return <VerifyEmployee employeeId={decodeURIComponent(verifyMatch[1])} />;
  }

  const [isPWAInstallable, setIsPWAInstallable] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let subscription: Subscription | undefined;
    let mounted = true;
    try {
      const supabase = getSupabaseClient();
      const authState = supabase.auth.onAuthStateChange((_event, currentSession) => {
        if (mounted) {
          setSession(currentSession);
          setAuthLoading(false);
          setAuthError('');
        }
      });
      subscription = authState.data.subscription;

      void supabase.auth.getSession()
        .then(({ data, error }) => {
          if (error) throw error;
          if (mounted) setSession(data.session);
        })
        .catch((error: unknown) => {
          if (mounted) setAuthError(error instanceof Error ? error.message : 'Gagal memeriksa sesi login.');
        })
        .finally(() => {
          if (mounted) setAuthLoading(false);
        });
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Konfigurasi Supabase tidak valid.');
      setAuthLoading(false);
    }

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, []);

  // PWA install handling
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: BeforeInstallPromptEvent) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsPWAInstallable(true);
    };
    const handleAppInstalled = () => {
      setIsPWAInstallable(false);
      setDeferredPrompt(null);
    };
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setIsOnline(navigator.onLine);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt as EventListener);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handlePWAInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsPWAInstallable(false);
      setDeferredPrompt(null);
    }
  };

  if (authLoading) {
    return <main className="app-ambient flex min-h-screen items-center justify-center text-sm font-medium text-navy-deep">Memeriksa sesi Supabase...</main>;
  }

  if (authError) {
    return (
      <main className="app-ambient flex min-h-screen items-center justify-center px-4">
        <GlassCard strong className="max-w-lg p-6 text-center">
          <h1 className="text-lg font-bold text-navy-deep">Supabase belum siap</h1>
          <p role="alert" className="mt-2 text-sm text-red-700">{authError}</p>
        </GlassCard>
      </main>
    );
  }

  return (
    <>
      {/* PWA Install Banner */}
      {(isPWAInstallable || !isOnline) && (
        <div className="fixed top-20 left-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
          {isPWAInstallable && (
            <GlassCard
              strong
              className="pointer-events-auto max-w-md mx-auto animate-in slide-in-from-top-4 duration-300 shadow-liquid-elevated"
            >
              <div className="p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-champagne/20 flex items-center justify-center">
                    <Smartphone className="h-5 w-5 text-champagne-dark" />
                    <Monitor className="h-5 w-5 text-champagne-dark ml-1" />
                  </div>
                  <div>
                    <p className="font-semibold text-navy-deep">Instal Bilafiah ID Studio</p>
                    <p className="text-xs text-navy-slate/60">Akses offline & layar penuh seperti aplikasi native</p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <GlassButton variant="ghost" size="sm" onClick={() => setIsPWAInstallable(false)}>
                    <span className="hidden sm:inline">Nanti</span>
                  </GlassButton>
                  <GlassButton variant="primary" size="sm" onClick={handlePWAInstall}>
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:inline">Instal</span>
                  </GlassButton>
                </div>
              </div>
            </GlassCard>
          )}
          {!isOnline && (
            <GlassCard
              strong
              className="pointer-events-auto max-w-md mx-auto animate-in slide-in-from-top-4 duration-300 shadow-liquid-elevated border-red-200/50"
            >
              <div className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center">
                  <svg className="h-5 w-5 text-red-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 1l22 22M18.7 5.3a10 10 0 0 1 0 14M9.3 18.7a10 10 0 0 1 0-14" /></svg>
                </div>
                <p className="font-medium text-navy-deep">Mode Offline</p>
                <p className="text-xs text-navy-slate/60">Beberapa fitur mungkin terbatas</p>
              </div>
            </GlassCard>
          )}
        </div>
      )}

      {session ? (
        <StudioEditor
          sessionEmail={session.user.email ?? ''}
          onSignOut={async () => {
            const { error } = await getSupabaseClient().auth.signOut();
            if (error) throw error;
          }}
        />
      ) : <AuthScreen />}
    </>
  );
}

// Type for beforeinstallprompt event
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default App;
