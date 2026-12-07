'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Share2,
  Ban,
  Globe,
  Lock,
  Check,
  Clock,
  XCircle,
  Loader2,
  Shield,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Avatar from '@/components/Avatar';

interface DirectoryPlayer {
  id: string;
  username: string;
  avatar_seed: string;
}

interface PrivacyRequest {
  id: string;
  requested_summary: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export default function PrivacySettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submittedToast, setSubmittedToast] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [userId, setUserId] = useState<string | null>(null);
  const [players, setPlayers] = useState<DirectoryPlayer[]>([]);
  const [visibilityMode, setVisibilityMode] = useState<'everyone' | 'selected'>('everyone');
  const [allowedViewers, setAllowedViewers] = useState<string[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [latestRequest, setLatestRequest] = useState<PrivacyRequest | null>(null);

  const loadPrivacy = useCallback(async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const [{ data: myProfile }, { data: directory }, { data: requests }] =
      await Promise.all([
        supabase
          .from('profiles')
          .select('visibility_mode, allowed_viewers, blocked_users')
          .eq('id', user.id)
          .single(),
        supabase.rpc('get_directory_players'),
        supabase
          .from('privacy_change_requests')
          .select('id, requested_summary, status, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1),
      ]);

    if (myProfile) {
      setVisibilityMode(
        myProfile.visibility_mode === 'selected' ? 'selected' : 'everyone'
      );
      setAllowedViewers(myProfile.allowed_viewers ?? []);
      setBlockedUsers(myProfile.blocked_users ?? []);
    }

    if (directory) {
      setPlayers(
        (directory as DirectoryPlayer[]).map((p) => ({
          id: String(p.id),
          username: String(p.username),
          avatar_seed: String(p.avatar_seed ?? p.username),
        }))
      );
    }

    if (requests && requests.length > 0) {
      setLatestRequest(requests[0] as PrivacyRequest);
    } else {
      setLatestRequest(null);
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    loadPrivacy();
  }, [loadPrivacy]);

  // Helper: is info currently shared with this player?
  const isSharedWith = (targetId: string) => {
    if (blockedUsers.includes(targetId)) return false;
    if (visibilityMode === 'everyone') return true;
    return allowedViewers.includes(targetId);
  };

  // Switch global mode while preserving current per-player ON/OFF states
  const handleModeChange = (nextMode: 'everyone' | 'selected') => {
    if (nextMode === visibilityMode) return;
    const currentlySharedIds = players
      .map((p) => p.id)
      .filter((id) => isSharedWith(id));
    const currentlyUnsharedIds = players
      .map((p) => p.id)
      .filter((id) => !isSharedWith(id));

    if (nextMode === 'selected') {
      setAllowedViewers(currentlySharedIds);
      setBlockedUsers([]);
    } else {
      setBlockedUsers(currentlyUnsharedIds);
      setAllowedViewers([]);
    }
    setVisibilityMode(nextMode);
  };

  // Single mutual toggle per player
  const toggleShareWithPlayer = (targetId: string) => {
    if (visibilityMode === 'everyone') {
      setBlockedUsers((prev) =>
        prev.includes(targetId)
          ? prev.filter((id) => id !== targetId)
          : [...prev, targetId]
      );
    } else {
      setBlockedUsers((prev) => prev.filter((id) => id !== targetId));
      setAllowedViewers((prev) =>
        prev.includes(targetId)
          ? prev.filter((id) => id !== targetId)
          : [...prev, targetId]
      );
    }
  };

  const handleRequestSave = async () => {
    if (!userId) return;
    setSaving(true);
    setSubmittedToast(false);
    setErrorMsg(null);

    const supabase = createClient();
    const { error } = await supabase.rpc('request_privacy_change', {
      p_visibility_mode: visibilityMode,
      p_allowed_viewers: allowedViewers,
      p_blocked_users: blockedUsers,
    });

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setSubmittedToast(true);
    await loadPrivacy();
    setTimeout(() => setSubmittedToast(false), 4000);
  };

  if (loading) {
    return (
      <div className="panel p-6 flex items-center gap-2 text-sm text-zinc-400">
        <Loader2 size={16} className="animate-spin" />
        Loading privacy controls...
      </div>
    );
  }

  return (
    <section id="privacy" className="panel p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-300">
            <Shield size={18} />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold tracking-tight">
              Mutual Info Sharing
            </h2>
            <p className="text-xs text-zinc-400">
              Two-way visibility: if either player turns sharing off, neither can see the other
            </p>
          </div>
        </div>

        {/* Default Mode Switch */}
        <div className="flex gap-1 rounded-xl bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => handleModeChange('everyone')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              visibilityMode === 'everyone'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Globe size={13} />
            Share with Everyone
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('selected')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              visibilityMode === 'selected'
                ? 'bg-amber-500/20 text-amber-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Lock size={13} />
            Selected Only
          </button>
        </div>
      </div>

      {/* Approval Status Banner */}
      {latestRequest?.status === 'pending' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
          <Clock size={15} className="mt-0.5 shrink-0 text-amber-400" />
          <div>
            <p className="font-semibold">Pending Admin Approval in Supabase</p>
            <p className="mt-0.5 text-amber-200/80">
              Requested change: <strong>{latestRequest.requested_summary}</strong>. Your
              current live settings stay active until approved.
            </p>
          </div>
        </div>
      )}

      {latestRequest?.status === 'rejected' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          <XCircle size={15} className="mt-0.5 shrink-0 text-rose-400" />
          <div>
            <p className="font-semibold">Last Privacy Request Rejected</p>
            <p className="mt-0.5 text-rose-200/80">
              Admin declined: <strong>{latestRequest.requested_summary}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Single Toggle Per Player */}
      {players.length === 0 ? (
        <p className="text-xs text-zinc-500">No other players have joined yet.</p>
      ) : (
        <div className="divide-y divide-white/5 rounded-xl border border-white/5 bg-zinc-900/40">
          {players.map((player) => {
            const sharing = isSharedWith(player.id);

            return (
              <div
                key={player.id}
                className="flex items-center justify-between gap-3 p-3.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar
                    seed={player.avatar_seed}
                    name={player.username}
                    size={34}
                  />
                  <span className="truncate text-sm font-medium text-zinc-100">
                    {player.username}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => toggleShareWithPlayer(player.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    sharing
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                  }`}
                >
                  {sharing ? <Share2 size={13} /> : <Ban size={13} />}
                  {sharing ? 'Sharing info' : 'Not sharing (Hidden both ways)'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Submit for Approval Footer */}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {errorMsg && (
          <span className="text-xs font-medium text-rose-400">
            Error: {errorMsg}
          </span>
        )}
        {submittedToast && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
            <Check size={14} />
            Sent for admin approval
          </span>
        )}
        <button
          type="button"
          onClick={handleRequestSave}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
        >
          {saving && <Loader2 size={14} className="animate-spin" />}
          Request Privacy Update
        </button>
      </div>
    </section>
  );
}