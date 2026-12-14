import { FormEvent, useState } from 'react';
import { LogOut, Palette, Plus, Trash2, X } from 'lucide-react';
import { COLOR_SHADE_LIST, ColorShadeId } from '../lib/colorShades';
import { UserPrivate, UserPublic, VALIDATION_LIMITS } from '../types/chat';
import { Avatar } from './Avatar';

interface ProfileSettingsModalProps {
  userPublic: UserPublic;
  userPrivate: UserPrivate | null;
  shadeId?: ColorShadeId;
  onSelectShade?: (id: ColorShadeId) => void;
  onSaveProfile: (updates: {
    displayName: string;
    handle: string;
    veloId: string;
    bio: string;
    isDiscoverable: boolean;
  }) => Promise<void>;
  onSaveQuickReplies: (replies: string[]) => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

export function ProfileSettingsModal({
  userPublic,
  userPrivate,
  shadeId,
  onSelectShade,
  onSaveProfile,
  onSaveQuickReplies,
  onSignOut,
  onClose,
}: ProfileSettingsModalProps) {
  const [displayName, setDisplayName] = useState(userPublic.displayName);
  const [veloId, setVeloId] = useState(userPublic.veloId || '');
  const [handle, setHandle] = useState(userPublic.handle);
  const [bio, setBio] = useState(userPublic.bio);
  const [isDiscoverable, setIsDiscoverable] = useState(userPublic.isDiscoverable);
  const [quickReplies, setQuickReplies] = useState<string[]>(
    userPrivate?.quickReplies || ['On my way', 'Sounds good!']
  );
  const [newReply, setNewReply] = useState('');
  const [saving, setSaving] = useState(false);

  const handleAddQuickReply = () => {
    const clean = newReply.trim().slice(0, VALIDATION_LIMITS.QUICK_REPLY_MAX_LEN);
    if (!clean || quickReplies.length >= VALIDATION_LIMITS.QUICK_REPLIES_MAX_ITEMS) return;
    setQuickReplies((prev) => [...prev, clean]);
    setNewReply('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await Promise.all([
        onSaveProfile({ displayName, handle, veloId, bio, isDiscoverable }),
        onSaveQuickReplies(quickReplies),
      ]);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-gradient-to-b from-white via-[#F6F9FF] to-[#EFFBF8] dark:from-[#1B2540] dark:to-[#162836] border border-indigo-200/80 dark:border-indigo-700/50 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-indigo-200/60 dark:border-white/10 flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Profile &amp; Quick Replies
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[40px] min-w-[40px] rounded-2xl text-slate-500 dark:text-slate-300 hover:bg-indigo-100/60 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5 overflow-y-auto velo-scrollbar">
          <div className="flex items-center gap-4">
            <Avatar src={userPublic.photoURL} name={displayName} size="lg" isOnline />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {displayName}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                {userPrivate?.email || 'Verified Google Account'}
              </p>
            </div>
          </div>

          <div className="space-y-3">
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

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-200 mb-1">
                  User ID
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
                  Handle
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.HANDLE_MAX}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                  className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-200 mb-1">
                Status Bio
              </label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.BIO_MAX}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                Allow search by my User ID &amp; Gmail
              </span>
              <input
                type="checkbox"
                checked={isDiscoverable}
                onChange={(e) => setIsDiscoverable(e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
            </label>
          </div>

          {onSelectShade && (
            <div className="pt-4 border-t border-indigo-200/60 dark:border-white/10 space-y-2.5">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-indigo-500 dark:text-sky-300" />
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  App Color Shade
                </h4>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {COLOR_SHADE_LIST.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectShade(item.id)}
                    className={`min-h-[40px] px-3 py-2 rounded-2xl border text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      shadeId === item.id
                        ? 'border-blue-500 bg-blue-50/80 dark:bg-white/10 text-slate-900 dark:text-white shadow-xs'
                        : 'border-indigo-200/70 dark:border-indigo-700/50 bg-white/80 dark:bg-[#141C30] text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded-full bg-gradient-to-br ${item.swatch} shrink-0`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-indigo-200/60 dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200">
                One-Tap Quick Replies ({quickReplies.length}/6)
              </h4>
            </div>

            <div className="space-y-2">
              {quickReplies.map((item, idx) => (
                <div key={`${item}-${idx}`} className="flex items-center gap-2">
                  <span className="flex-1 px-3.5 py-2 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 text-xs text-slate-800 dark:text-slate-100 truncate">
                    {item}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuickReplies((prev) => prev.filter((_, i) => i !== idx))
                    }
                    aria-label="Remove quick reply"
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {quickReplies.length < VALIDATION_LIMITS.QUICK_REPLIES_MAX_ITEMS && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.QUICK_REPLY_MAX_LEN}
                  value={newReply}
                  onChange={(e) => setNewReply(e.target.value)}
                  placeholder="Add a shortcut (e.g. Call you soon)"
                  className="flex-1 min-h-[40px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#141C30] border border-indigo-200/80 dark:border-indigo-700/50 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={handleAddQuickReply}
                  aria-label="Add quick reply"
                  className="min-h-[40px] min-w-[40px] rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:brightness-110 text-white flex items-center justify-center cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="pt-3 flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 hover:brightness-110 disabled:opacity-60 text-white text-sm font-semibold shadow-sm shadow-blue-500/25 transition-all cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] px-4 rounded-2xl border border-rose-200 dark:border-rose-700/50 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-rose-500 dark:text-rose-300 text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
