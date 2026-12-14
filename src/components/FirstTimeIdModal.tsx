import { FormEvent, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { generateVeloId } from '../lib/firebase';
import { UserPublic, VALIDATION_LIMITS } from '../types/chat';
import { Avatar } from './Avatar';

interface FirstTimeIdModalProps {
  userPublic: UserPublic;
  email: string;
  onSave: (updates: {
    displayName: string;
    handle: string;
    veloId: string;
    bio: string;
    isDiscoverable: boolean;
  }) => Promise<void>;
  onSkip: () => void;
}

export function FirstTimeIdModal({
  userPublic,
  email,
  onSave,
  onSkip,
}: FirstTimeIdModalProps) {
  const [displayName, setDisplayName] = useState(userPublic.displayName);
  const [veloId, setVeloId] = useState(userPublic.veloId || generateVeloId(userPublic.uid));
  const [handle, setHandle] = useState(userPublic.handle);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        displayName,
        handle,
        veloId,
        bio: userPublic.bio,
        isDiscoverable: true,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-gradient-to-b from-white via-[#F6F9FF] to-[#EFFBF8] dark:from-[#1B2540] dark:to-[#162836] border border-indigo-200/80 dark:border-indigo-700/50 rounded-3xl shadow-2xl p-6 space-y-5">
        <div className="flex items-center gap-3.5">
          <Avatar src={userPublic.photoURL} name={displayName} size="lg" isOnline />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-teal-600 dark:text-teal-300 flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Google Account Connected</span>
            </p>
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white truncate">
              Claim Your ChitChat Go ID
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-300 truncate">{email}</p>
          </div>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          Your account is live on ChitChat Go. Friends can message and call you instantly using your unique User ID, @handle, or Gmail address.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-200 mb-1">
              Unique User ID
            </label>
            <input
              type="text"
              required
              minLength={VALIDATION_LIMITS.VELO_ID_MIN}
              maxLength={VALIDATION_LIMITS.VELO_ID_MAX}
              value={veloId}
              onChange={(e) => setVeloId(e.target.value.replace(/[^A-Za-z0-9_-]/g, ''))}
              className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 font-mono text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-200 mb-1">
              Search Handle (@)
            </label>
            <input
              type="text"
              required
              minLength={VALIDATION_LIMITS.HANDLE_MIN}
              maxLength={VALIDATION_LIMITS.HANDLE_MAX}
              value={handle}
              onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-200 mb-1">
              Display Name
            </label>
            <input
              type="text"
              required
              maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:brightness-110 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-blue-500/25 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Saving ID...' : 'Save & Continue'}</span>
            </button>
            <button
              type="button"
              onClick={onSkip}
              className="min-h-[44px] px-4 rounded-2xl border border-indigo-200 dark:border-indigo-700/50 text-slate-600 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-white/10 text-sm font-medium cursor-pointer"
            >
              Keep Default
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
