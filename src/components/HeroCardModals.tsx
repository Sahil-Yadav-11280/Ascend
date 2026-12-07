'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, User, Lock, X } from 'lucide-react';
import GoalPlanner from '@/components/GoalPlanner';
import ProfileAccountSettings from '@/components/ProfileAccountSettings';
import PrivacySettings from '@/components/PrivacySettings';

type ModalType = 'calculator' | 'profile' | 'privacy' | null;

export default function HeroCardModals() {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Close modal on Escape key and lock background page scroll while open
  useEffect(() => {
    if (!activeModal) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeModal]);

  const modalTitle =
    activeModal === 'calculator'
      ? 'Rank & EXP Strategy Calculator'
      : activeModal === 'profile'
      ? 'Profile & Account'
      : 'Privacy & Visibility';

  const modalOverlay =
    activeModal && mounted
      ? createPortal(
          <div
            role="dialog"
            aria-modal="true"
            onClick={() => setActiveModal(null)}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`relative flex max-h-[90vh] w-full ${
                activeModal === 'calculator' ? 'max-w-3xl' : 'max-w-2xl'
              } flex-col overflow-hidden rounded-2xl bg-zinc-950 shadow-2xl ring-1 ring-white/15`}
            >
              {/* Sticky Header */}
              <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-zinc-950 px-5 py-3.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {modalTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  aria-label="Close popup"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Scrollable Modal Body */}
              <div className="overflow-y-auto p-3 sm:p-5">
                {activeModal === 'calculator' && <GoalPlanner />}
                {activeModal === 'profile' && <ProfileAccountSettings />}
                {activeModal === 'privacy' && <PrivacySettings />}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <>
      {/* Top-right action icons on the main card */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setActiveModal('calculator')}
          title="Rank & EXP Calculator"
          aria-label="Open Rank and EXP Calculator"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 text-zinc-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/15 hover:text-emerald-200"
        >
          <Calculator size={16} />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('profile')}
          title="Profile & Account Settings"
          aria-label="Open Profile and Account Settings"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 text-zinc-300 transition hover:border-indigo-400/50 hover:bg-indigo-500/15 hover:text-indigo-200"
        >
          <User size={16} />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('privacy')}
          title="Privacy & Visibility Settings"
          aria-label="Open Privacy Settings"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/80 text-zinc-300 transition hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-200"
        >
          <Lock size={16} />
        </button>
      </div>

      {modalOverlay}
    </>
  );
}