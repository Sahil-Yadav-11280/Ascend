'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Mail, Lock, KeyRound, ArrowRight, Loader2, ShieldCheck } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

type AuthMode = 'otp_login' | 'register' | 'password_login';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('otp_login');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [awaitingOtp, setAwaitingOtp] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setAwaitingOtp(false);
    setOtp('');
    setErrorMsg(null);
    setInfoMsg(null);
  };

  // Step 1: Send OTP or perform password sign-in
  const handlePrimarySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();

    if (mode === 'password_login') {
      const { error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      setLoading(false);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      router.push('/');
      router.refresh();
      return;
    }

    if (mode === 'register') {
      const { error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
      });
      setLoading(false);
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setAwaitingOtp(true);
      setInfoMsg(`We sent a 6-digit verification code to ${cleanEmail}.`);
      return;
    }

    // mode === 'otp_login'
    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: false,
      },
    });
    setLoading(false);
    if (error) {
      setErrorMsg(
        error.message.toLowerCase().includes('signups not allowed')
          ? 'No account found with this email. Switch to Register first.'
          : error.message
      );
      return;
    }

    setAwaitingOtp(true);
    setInfoMsg(`We sent a 6-digit login code to ${cleanEmail}.`);
  };

  // Step 2: Verify the 6-digit OTP sent to email
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);

    const supabase = createClient();
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = otp.trim();

    const { error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: mode === 'register' ? 'signup' : 'email',
    });

    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    router.push('/');
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-[80vh] max-w-md flex-col justify-center px-4">
      <div className="panel p-6 sm:p-8 space-y-6">
        <div className="text-center">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white">
            StudyQuest Arena
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Verify your email with a 6-digit OTP to enter the leaderboard
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900 p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => switchMode('otp_login')}
            className={`rounded-lg py-2 transition-colors ${
              mode === 'otp_login'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            OTP Login
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-lg py-2 transition-colors ${
              mode === 'register'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Register
          </button>
          <button
            type="button"
            onClick={() => switchMode('password_login')}
            className={`rounded-lg py-2 transition-colors ${
              mode === 'password_login'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Password
          </button>
        </div>

        {!awaitingOtp ? (
          <form onSubmit={handlePrimarySubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 pl-9 pr-3 py-2.5 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            </div>

            {(mode === 'register' || mode === 'password_login') && (
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    placeholder="Min 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-xl border border-white/10 bg-zinc-900 pl-9 pr-3 py-2.5 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              </div>
            )}

            {errorMsg && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
            >
              {loading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <>
                  <span>
                    {mode === 'password_login' ? 'Sign In' : 'Send 6-Digit OTP'}
                  </span>
                  <ArrowRight size={15} />
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            {infoMsg && (
              <div className="flex items-start gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-3 py-2.5 text-xs text-indigo-200">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-indigo-300" />
                <span>{infoMsg}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Enter 6-Digit Email OTP
              </label>
              <div className="relative">
                <KeyRound
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  placeholder="123456"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 pl-9 pr-3 py-2.5 text-center font-display text-lg tracking-[0.35em] text-zinc-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-500 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
            >
              {loading && <Loader2 size={16} className="animate-spin" />}
              Verify Code & Continue
            </button>

            <button
              type="button"
              onClick={() => {
                setAwaitingOtp(false);
                setOtp('');
                setErrorMsg(null);
              }}
              className="w-full text-center text-xs text-zinc-400 hover:text-zinc-200"
            >
              Change email or resend OTP
            </button>
          </form>
        )}
      </div>
    </div>
  );
}