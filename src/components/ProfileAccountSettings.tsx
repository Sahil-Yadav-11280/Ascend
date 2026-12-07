'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  UserCog,
  KeyRound,
  Camera,
  ZoomIn,
  Move,
  Check,
  Loader2,
  Trash2,
  Mail,
  Lock,
  AlertTriangle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Avatar from '@/components/Avatar';

const VIEWPORT_SIZE = 240;
const OUTPUT_SIZE = 400;

export default function ProfileAccountSettings() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'profile' | 'account'>('profile');
  const [loading, setLoading] = useState(true);

  // User & Profile state
  const [userId, setUserId] = useState<string | null>(null);
  const [currentEmail, setCurrentEmail] = useState<string>('');
  const [avatarSeed, setAvatarSeed] = useState<string>('');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [originalUsername, setOriginalUsername] = useState<string>('');

  // Profile save state
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Interactive Image Cropper state
  const [cropImageEl, setCropImageEl] = useState<HTMLImageElement | null>(null);
  const [cropPreviewSrc, setCropPreviewSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number }>({
    x: 0,
    y: 0,
    origX: 0,
    origY: 0,
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Account: Change Email + OTP state
  const [newEmail, setNewEmail] = useState<string>('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtp, setEmailOtp] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailMsg, setEmailMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Account: Change Password + OTP state
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [passwordOtpSent, setPasswordOtpSent] = useState(false);
  const [passwordOtp, setPasswordOtp] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  // Account: Delete Account state
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    const loadData = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setUserId(user.id);
      setCurrentEmail(user.email ?? '');
      setNewEmail(user.email ?? '');

      const { data: profile } = await supabase
        .from('profiles')
        .select('username, display_name, avatar_seed, avatar_url')
        .eq('id', user.id)
        .single();

      if (profile) {
        const uname = String(profile.username ?? '');
        setUsername(uname);
        setOriginalUsername(uname);
        setDisplayName(String(profile.display_name ?? ''));
        setAvatarSeed(String(profile.avatar_seed ?? uname));
        setAvatarUrl(profile.avatar_url ? String(profile.avatar_url) : null);
      }

      setLoading(false);
    };

    loadData();
  }, []);

  // --- Cropper Geometry Helpers ---
  const baseScale = cropImageEl
    ? Math.max(
        VIEWPORT_SIZE / cropImageEl.naturalWidth,
        VIEWPORT_SIZE / cropImageEl.naturalHeight
      )
    : 1;

  const renderWidth = cropImageEl ? cropImageEl.naturalWidth * baseScale * zoom : VIEWPORT_SIZE;
  const renderHeight = cropImageEl ? cropImageEl.naturalHeight * baseScale * zoom : VIEWPORT_SIZE;

  const clampOffset = (x: number, y: number, w: number, h: number) => {
    const maxX = Math.max(0, (w - VIEWPORT_SIZE) / 2);
    const maxY = Math.max(0, (h - VIEWPORT_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, x)),
      y: Math.min(maxY, Math.max(-maxY, y)),
    };
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setCropImageEl(img);
      setCropPreviewSrc(objectUrl);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setProfileMsg(null);
    };
    img.src = objectUrl;
    e.target.value = '';
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(
      clampOffset(
        dragStartRef.current.origX + dx,
        dragStartRef.current.origY + dy,
        renderWidth,
        renderHeight
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDragging(false);
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    setZoom(nextZoom);
    if (cropImageEl) {
      const nextW = cropImageEl.naturalWidth * baseScale * nextZoom;
      const nextH = cropImageEl.naturalHeight * baseScale * nextZoom;
      setOffset((prev) => clampOffset(prev.x, prev.y, nextW, nextH));
    }
  };

  const handleApplyCroppedAvatar = async () => {
    if (!cropImageEl || !userId) return;
    setUploadingPhoto(true);
    setProfileMsg(null);

    try {
      const canvas = document.createElement('canvas');
      canvas.width = OUTPUT_SIZE;
      canvas.height = OUTPUT_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not initialize image canvas');

      const totalScale = baseScale * zoom;
      const imgLeft = VIEWPORT_SIZE / 2 + offset.x - renderWidth / 2;
      const imgTop = VIEWPORT_SIZE / 2 + offset.y - renderHeight / 2;

      const sx = -imgLeft / totalScale;
      const sy = -imgTop / totalScale;
      const sSize = VIEWPORT_SIZE / totalScale;

      ctx.drawImage(
        cropImageEl,
        sx,
        sy,
        sSize,
        sSize,
        0,
        0,
        OUTPUT_SIZE,
        OUTPUT_SIZE
      );

      const blob: Blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode image'))),
          'image/jpeg',
          0.9
        );
      });

      const supabase = createClient();
      const filePath = `${userId}/avatar-${Date.now()}.jpg`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, blob, {
          contentType: 'image/jpeg',
          upsert: true,
        });

      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from('avatars').getPublicUrl(filePath);

      const { error: rpcError } = await supabase.rpc('update_profile_details', {
        p_display_name: displayName,
        p_username: username || originalUsername,
        p_avatar_url: publicUrl,
      });

      if (rpcError) throw rpcError;

      setAvatarUrl(publicUrl);
      setCropImageEl(null);
      setCropPreviewSrc(null);
      setProfileMsg({ type: 'ok', text: 'Profile picture updated!' });
      router.refresh();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to upload photo';
      setProfileMsg({ type: 'err', text: message });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!userId) return;
    setUploadingPhoto(true);
    setProfileMsg(null);

    const supabase = createClient();
    const { error } = await supabase.rpc('update_profile_details', {
      p_display_name: displayName,
      p_username: username || originalUsername,
      p_avatar_url: '',
    });

    setUploadingPhoto(false);
    if (error) {
      setProfileMsg({ type: 'err', text: error.message });
      return;
    }

    setAvatarUrl(null);
    setProfileMsg({ type: 'ok', text: 'Reverted to default avatar.' });
    router.refresh();
  };

  const handleSaveProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    setSavingProfile(true);
    setProfileMsg(null);

    const supabase = createClient();
    const { data: savedUsername, error } = await supabase.rpc('update_profile_details', {
      p_display_name: displayName,
      p_username: username,
      p_avatar_url: null,
    });

    setSavingProfile(false);
    if (error) {
      setProfileMsg({ type: 'err', text: error.message });
      return;
    }

    const updatedHandle = String(savedUsername || username);
    setUsername(updatedHandle);
    setProfileMsg({ type: 'ok', text: 'Profile details saved!' });

    if (updatedHandle !== originalUsername) {
      setOriginalUsername(updatedHandle);
      router.push(`/player/${updatedHandle}`);
    }
    router.refresh();
  };

  // --- Email Change Step 1: Request OTP to New Email ---
  const handleSendEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    const trimmed = newEmail.trim().toLowerCase();
    if (!trimmed || trimmed === currentEmail.toLowerCase()) {
      setEmailMsg({ type: 'err', text: 'Enter a different email address.' });
      return;
    }

    setSavingEmail(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ email: trimmed });
    setSavingEmail(false);

    if (error) {
      setEmailMsg({ type: 'err', text: error.message });
      return;
    }

    setEmailOtpSent(true);
    setEmailOtp('');
    setEmailMsg({
      type: 'ok',
      text: `6-digit OTP sent to ${trimmed}. Enter it below to confirm.`,
    });
  };

  // --- Email Change Step 2: Verify OTP ---
  const handleVerifyEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailMsg(null);
    const trimmed = newEmail.trim().toLowerCase();

    setSavingEmail(true);
    const supabase = createClient();
    const { error } = await supabase.auth.verifyOtp({
      email: trimmed,
      token: emailOtp.trim(),
      type: 'email_change',
    });
    setSavingEmail(false);

    if (error) {
      setEmailMsg({ type: 'err', text: error.message });
      return;
    }

    setCurrentEmail(trimmed);
    setEmailOtpSent(false);
    setEmailOtp('');
    setEmailMsg({ type: 'ok', text: 'Email address verified and updated!' });
    router.refresh();
  };

  // --- Password Change Step 1: Send OTP to Current Email ---
  const handleSendPasswordOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    if (newPassword.length < 6) {
      setPasswordMsg({
        type: 'err',
        text: 'Password must be at least 6 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: 'err', text: 'Passwords do not match.' });
      return;
    }
    if (!currentEmail) {
      setPasswordMsg({ type: 'err', text: 'No email found on your account.' });
      return;
    }

    setSavingPassword(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email: currentEmail,
      options: { shouldCreateUser: false },
    });
    setSavingPassword(false);

    if (error) {
      setPasswordMsg({ type: 'err', text: error.message });
      return;
    }

    setPasswordOtpSent(true);
    setPasswordOtp('');
    setPasswordMsg({
      type: 'ok',
      text: `6-digit verification code sent to ${currentEmail}.`,
    });
  };

  // --- Password Change Step 2: Verify OTP & Apply New Password ---
  const handleVerifyPasswordOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);

    setSavingPassword(true);
    const supabase = createClient();

    const { error: verifyErr } = await supabase.auth.verifyOtp({
      email: currentEmail,
      token: passwordOtp.trim(),
      type: 'email',
    });

    if (verifyErr) {
      setSavingPassword(false);
      setPasswordMsg({ type: 'err', text: verifyErr.message });
      return;
    }

    const { error: updateErr } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setSavingPassword(false);

    if (updateErr) {
      setPasswordMsg({ type: 'err', text: updateErr.message });
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setPasswordOtp('');
    setPasswordOtpSent(false);
    setPasswordMsg({ type: 'ok', text: 'OTP verified — password updated!' });
  };

  // --- Delete Account ---
  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim() !== 'DELETE') return;

    setDeletingAccount(true);
    setDeleteError(null);

    try {
      const res = await fetch('/api/account/delete', { method: 'POST' });
      const body = await res.json().catch(() => ({}));

      if (!res.ok) {
        setDeleteError(body.error || 'Failed to delete account');
        setDeletingAccount(false);
        return;
      }

      window.location.href = '/login';
    } catch {
      setDeleteError('Network error while deleting account');
      setDeletingAccount(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center gap-2 text-sm text-zinc-400">
        <Loader2 size={16} className="animate-spin" />
        Loading profile settings...
      </div>
    );
  }

  return (
    <section className="p-3 sm:p-4 space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight">
            Profile & Account Settings
          </h2>
          <p className="text-xs text-zinc-400">
            Customize your profile identity, avatar framing, email, and password
          </p>
        </div>

        <div className="flex gap-1 rounded-xl bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'profile'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <UserCog size={14} />
            Edit Profile
          </button>
          <button
            type="button"
            onClick={() => setTab('account')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === 'account'
                ? 'bg-indigo-500/20 text-indigo-200'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <KeyRound size={14} />
            Account & Security
          </button>
        </div>
      </div>

      {/* TAB 1: EDIT PROFILE */}
      {tab === 'profile' && (
        <div className="space-y-6">
          {/* Avatar Section */}
          <div className="rounded-xl border border-white/5 bg-zinc-900/50 p-4">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar
                seed={avatarSeed}
                name={username}
                size={68}
                avatarUrl={avatarUrl}
              />

              <div className="space-y-2">
                <div>
                  <p className="text-sm font-medium text-zinc-100">Profile Picture</p>
                  <p className="text-xs text-zinc-400">
                    Upload any photo and frame the exact square crop without stretching
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingPhoto}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25"
                  >
                    <Camera size={13} />
                    Choose Photo
                  </button>

                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      disabled={uploadingPhoto}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-400 transition hover:text-rose-300"
                    >
                      <Trash2 size={13} />
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive 1:1 Drag & Zoom Cropper */}
            {cropPreviewSrc && cropImageEl && (
              <div className="mt-4 border-t border-white/5 pt-4 flex flex-col items-center gap-3">
                <p className="flex items-center gap-1.5 text-xs text-zinc-300">
                  <Move size={13} className="text-indigo-400" />
                  Drag photo to reposition • Use slider to zoom
                </p>

                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
                  className="relative overflow-hidden rounded-2xl border-2 border-indigo-400/70 bg-zinc-950 cursor-grab active:cursor-grabbing touch-none select-none shadow-lg"
                >
                  <img
                    src={cropPreviewSrc}
                    alt="Crop preview"
                    draggable={false}
                    style={{
                      width: renderWidth,
                      height: renderHeight,
                      maxWidth: 'none',
                      left: '50%',
                      top: '50%',
                      transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                    }}
                    className="absolute pointer-events-none"
                  />
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    <div className="border-r border-b border-white/15" />
                    <div className="border-r border-b border-white/15" />
                    <div className="border-b border-white/15" />
                    <div className="border-r border-b border-white/15" />
                    <div className="border-r border-b border-white/15" />
                    <div className="border-b border-white/15" />
                    <div className="border-r border-white/15" />
                    <div className="border-r border-white/15" />
                    <div />
                  </div>
                </div>

                <div className="flex w-full max-w-xs items-center gap-2.5">
                  <ZoomIn size={15} className="text-zinc-400 shrink-0" />
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => handleZoomChange(Number(e.target.value))}
                    className="w-full accent-indigo-400 cursor-pointer"
                  />
                  <span className="w-10 text-right text-xs tabular-nums text-zinc-400">
                    {zoom.toFixed(1)}x
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCropImageEl(null);
                      setCropPreviewSrc(null);
                    }}
                    disabled={uploadingPhoto}
                    className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyCroppedAvatar}
                    disabled={uploadingPhoto}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                  >
                    {uploadingPhoto && <Loader2 size={13} className="animate-spin" />}
                    Save Cropped Photo
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Name & Profile Username Form */}
          <form onSubmit={handleSaveProfileDetails} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Display Name (Full Name / Nickname)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  placeholder="e.g. Sahil Yadav"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Profile Username (Unique Arena Handle)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  pattern="[a-zA-Z0-9_]+"
                  title="3–24 characters: letters, numbers, and underscores only"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {profileMsg && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium ${
                    profileMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {profileMsg.type === 'ok' && <Check size={14} />}
                  {profileMsg.text}
                </span>
              )}
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
              >
                {savingProfile && <Loader2 size={14} className="animate-spin" />}
                Save Profile Details
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: ACCOUNT & SECURITY */}
      {tab === 'account' && (
        <div className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Change Email with OTP */}
            <form
              onSubmit={emailOtpSent ? handleVerifyEmailOtp : handleSendEmailOtp}
              className="rounded-xl border border-white/5 bg-zinc-900/50 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                <Mail size={15} className="text-indigo-400" />
                Change Email Address
              </div>
              <p className="text-xs text-zinc-400">
                Current email: <span className="text-zinc-200">{currentEmail}</span>
              </p>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">New Email</label>
                <input
                  type="email"
                  required
                  disabled={emailOtpSent}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 disabled:opacity-60 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {emailOtpSent && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    6-Digit OTP (Sent to New Email)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={emailOtp}
                    onChange={(e) => setEmailOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-xl border border-indigo-400/40 bg-zinc-900 px-3 py-2 text-center font-display text-base tracking-[0.3em] text-zinc-100 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              )}

              {emailMsg && (
                <p
                  className={`text-xs ${
                    emailMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {emailMsg.text}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingEmail || (emailOtpSent && emailOtp.length !== 6)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
                >
                  {savingEmail && <Loader2 size={13} className="animate-spin" />}
                  {emailOtpSent ? 'Verify OTP & Update Email' : 'Send Email OTP'}
                </button>

                {emailOtpSent && (
                  <button
                    type="button"
                    onClick={() => {
                      setEmailOtpSent(false);
                      setEmailOtp('');
                      setEmailMsg(null);
                    }}
                    className="text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            {/* Change Password with OTP */}
            <form
              onSubmit={passwordOtpSent ? handleVerifyPasswordOtp : handleSendPasswordOtp}
              className="rounded-xl border border-white/5 bg-zinc-900/50 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                <Lock size={15} className="text-indigo-400" />
                Change Password
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  disabled={passwordOtpSent}
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 disabled:opacity-60 focus:border-indigo-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  disabled={passwordOtpSent}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 disabled:opacity-60 focus:border-indigo-400 focus:outline-none"
                />
              </div>

              {passwordOtpSent && (
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">
                    6-Digit OTP (Sent to {currentEmail})
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={passwordOtp}
                    onChange={(e) => setPasswordOtp(e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-xl border border-indigo-400/40 bg-zinc-900 px-3 py-2 text-center font-display text-base tracking-[0.3em] text-zinc-100 focus:border-indigo-400 focus:outline-none"
                  />
                </div>
              )}

              {passwordMsg && (
                <p
                  className={`text-xs ${
                    passwordMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {passwordMsg.text}
                </p>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={savingPassword || (passwordOtpSent && passwordOtp.length !== 6)}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
                >
                  {savingPassword && <Loader2 size={13} className="animate-spin" />}
                  {passwordOtpSent ? 'Verify OTP & Update Password' : 'Send Verification OTP'}
                </button>

                {passwordOtpSent && (
                  <button
                    type="button"
                    onClick={() => {
                      setPasswordOtpSent(false);
                      setPasswordOtp('');
                      setPasswordMsg(null);
                    }}
                    className="text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>

          {/* Danger Zone: Permanent Account Deletion */}
          <form
            onSubmit={handleDeleteAccount}
            className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-rose-300">
              <AlertTriangle size={16} className="text-rose-400" />
              Delete Account
            </div>
            <p className="text-xs text-zinc-400">
              Permanently deletes your account, profile picture, EXP, streaks, and all study logs. This action cannot be undone.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <input
                type="text"
                placeholder='Type "DELETE" to confirm'
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="w-52 rounded-xl border border-rose-500/30 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none"
              />

              <button
                type="submit"
                disabled={deleteConfirmText.trim() !== 'DELETE' || deletingAccount}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {deletingAccount ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Trash2 size={13} />
                )}
                Permanently Delete Account
              </button>
            </div>

            {deleteError && (
              <p className="text-xs text-rose-400">{deleteError}</p>
            )}
          </form>
        </div>
      )}
    </section>
  );
}