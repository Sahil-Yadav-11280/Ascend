'use client';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Loader2, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useUsernameCheck } from '@/lib/useUsernameCheck';

export default function UsernamePrompt({ userId }: { userId: string }) {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const state = useUsernameCheck(username);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (state !== 'ok') return;
    setSaving(true);
    setError(null);
    const { error: err } = await createClient().from('profiles').update({ username, avatar_seed: username }).eq('id', userId);
    setSaving(false);
    if (err) {
      setError(err.code === '23505' ? 'That username was just taken. Try another.' : 'Could not save your username. Try again.');
      return;
    }
    router.refresh();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-labelledby="name-title">
      <form onSubmit={onSubmit} className="panel w-full max-w-sm space-y-4 p-6">
        <div>
          <h2 id="name-title" className="font-display text-xl font-semibold">Choose your username</h2>
          <p className="mt-1 text-sm text-zinc-400">Friends will see this on the leaderboard and your profile. 3 to 20 letters, numbers or underscores.</p>
        </div>
        <div className="relative">
          <input
            autoFocus
            value={username}
            onChange={(e) => setUsername(e.target.value.trim())}
            maxLength={20}
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="night_owl"
            className="input pr-10"
            aria-label="Username"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2">
            {state === 'checking' && <Loader2 size={16} className="animate-spin text-zinc-400" />}
            {state === 'ok' && <Check size={16} className="text-emerald-400" />}
            {(state === 'taken' || state === 'invalid') && <X size={16} className="text-rose-400" />}
          </span>
        </div>
        {state === 'taken' && <p className="text-sm text-rose-300">That username is taken.</p>}
        {state === 'invalid' && <p className="text-sm text-rose-300">Use 3 to 20 letters, numbers or underscores.</p>}
        {error && <p className="text-sm text-rose-300">{error}</p>}
        <button type="submit" disabled={state !== 'ok' || saving} className="btn-primary w-full">
          {saving ? 'Saving…' : 'Save username'}
        </button>
      </form>
    </div>
  );
}
