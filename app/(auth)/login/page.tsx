'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { Button } from '@/components/ui/Button';
import { Lock, Mail } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  
  const [countdown, setCountdown] = React.useState<number | null>(null);
  
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (countdown && countdown > 0) return;

    setLoading(true);
    setError(null);

    try {
      const res = await signIn('credentials', {
        redirect: false,
        email,
        password,
      });

      if (res?.error) {
        throw new Error(res.error);
      }

      if (res?.ok) {
        // Success
        router.refresh();
        router.push('/');
      }
    } catch (err: any) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const startCountdown = (sec: number) => {
    let timeLeft = sec;
    const interval = setInterval(() => {
      timeLeft -= 1;
      setCountdown(timeLeft);
      if (timeLeft <= 0) {
        clearInterval(interval);
        setCountdown(null);
        setError(null);
      }
    }, 1000);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#0E1217] p-4 relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-[#C0392B]/10 rounded-full blur-[100px]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-blue-500/10 rounded-full blur-[100px]" />

      <div className="w-full max-w-md bg-[#151A23] border border-[#2D3748] rounded-2xl shadow-2xl overflow-hidden relative z-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="p-8">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-xl bg-[#C0392B] flex items-center justify-center mb-4 shadow-lg shadow-[#C0392B]/20">
              <span className="text-white font-bold text-3xl">G</span>
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Welcome Back</h1>
            <p className="text-[#A0AEC0] text-sm text-center">
              Sign in to the GTIC Pocket Money Dashboard
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-sm text-red-500 font-medium text-center">
                {error}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#555555]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-4 py-2.5 text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] focus:ring-1 focus:ring-[#C0392B] transition-colors"
                    placeholder="admin@gtic.com"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#A0AEC0] mb-1.5 flex justify-between">
                  Password
                  <a href="#" className="text-[#C0392B] hover:text-[#E53E3E] transition-colors">Forgot?</a>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[#555555]" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-[#0E1217] border border-[#2D3748] rounded-lg pl-10 pr-4 py-2.5 text-white placeholder:text-[#555555] focus:outline-none focus:border-[#C0392B] focus:ring-1 focus:ring-[#C0392B] transition-colors"
                    placeholder="••••••••"
                  />
                </div>
              </div>
            </div>

            <Button type="submit" variant="primary" className="w-full py-2.5 text-base font-semibold mt-6" disabled={loading}>
              {loading ? 'Authenticating...' : 'Sign In'}
            </Button>
          </form>
        </div>
        
        <div className="px-8 py-4 bg-[#0E1217] border-t border-[#2D3748] text-center">
          <p className="text-xs text-[#555555]">
            Secure Access • GTIC Academy Systems
          </p>
        </div>
      </div>
    </div>
  );
}
