'use client';

/**
 * IdleTimerProvider
 *
 * Watches for user activity (mouse, keyboard, touch, scroll).
 * After IDLE_TIMEOUT_MS of no activity, automatically signs the user out
 * and redirects to /login.
 *
 * A warning toast appears 60 seconds before logout.
 */

import * as React from 'react';
import { signOut } from 'next-auth/react';
import { Clock } from 'lucide-react';

// ── Configuration ──
const IDLE_TIMEOUT_MS  = 30 * 60 * 1000;  // 30 minutes of inactivity
const WARN_BEFORE_MS   = 60  * 1000;       // Show warning 60s before logout

interface IdleTimerProviderProps {
  children: React.ReactNode;
}

export function IdleTimerProvider({ children }: IdleTimerProviderProps) {
  const [showWarning, setShowWarning] = React.useState(false);
  const [secondsLeft, setSecondsLeft] = React.useState(60);

  const logoutTimer  = React.useRef<NodeJS.Timeout>();
  const warnTimer    = React.useRef<NodeJS.Timeout>();
  const countdownRef = React.useRef<NodeJS.Timeout>();

  const resetTimers = React.useCallback(() => {
    clearTimeout(logoutTimer.current);
    clearTimeout(warnTimer.current);
    clearInterval(countdownRef.current);
    setShowWarning(false);
    setSecondsLeft(60);

    // Set warning timer
    warnTimer.current = setTimeout(() => {
      setShowWarning(true);
      setSecondsLeft(60);
      // Start 60-second countdown
      countdownRef.current = setInterval(() => {
        setSecondsLeft(prev => {
          if (prev <= 1) { clearInterval(countdownRef.current); return 0; }
          return prev - 1;
        });
      }, 1000);
    }, IDLE_TIMEOUT_MS - WARN_BEFORE_MS);

    // Set logout timer
    logoutTimer.current = setTimeout(async () => {
      clearInterval(countdownRef.current);
      await signOut({ callbackUrl: '/login', redirect: true });
    }, IDLE_TIMEOUT_MS);
  }, []);

  // Attach activity listeners
  React.useEffect(() => {
    const events = ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'];
    const handle = () => resetTimers();

    events.forEach(e => window.addEventListener(e, handle, { passive: true }));
    resetTimers(); // start on mount

    return () => {
      events.forEach(e => window.removeEventListener(e, handle));
      clearTimeout(logoutTimer.current);
      clearTimeout(warnTimer.current);
      clearInterval(countdownRef.current);
    };
  }, [resetTimers]);

  // Manual "Stay Logged In" from warning
  const handleStayLoggedIn = () => {
    resetTimers();
  };

  return (
    <>
      {children}

      {/* ── Idle Warning Toast ── */}
      {showWarning && (
        <div className="fixed bottom-6 right-6 z-[9999] w-80 bg-[#151A23] border border-yellow-500/30 rounded-xl shadow-2xl p-5 animate-in slide-in-from-bottom-4 duration-300">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-yellow-500/10 flex-shrink-0">
              <Clock className="w-5 h-5 text-yellow-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-white font-semibold text-sm">Session Expiring Soon</p>
              <p className="text-[#A0AEC0] text-xs mt-1">
                You will be logged out in{' '}
                <span className="text-yellow-400 font-bold">{secondsLeft}s</span> due to inactivity.
              </p>
              <button
                onClick={handleStayLoggedIn}
                className="mt-3 w-full text-sm font-semibold py-2 px-4 rounded-lg bg-[#C0392B] hover:bg-[#E53E3E] text-white transition-colors"
              >
                Stay Logged In
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
