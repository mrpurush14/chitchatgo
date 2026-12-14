import { useEffect, useState } from 'react';
import { Copy, Check, Mail, MessageSquarePlus, Phone, Search, UserCheck, Video } from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import { lookupUserByGmail } from '../services/messagingService';
import { CallType, UserPublic } from '../types/chat';
import { Avatar } from './Avatar';

interface ContactsViewProps {
  currentUser: UserPublic;
  contacts: UserPublic[];
  shade: ColorShadeTheme;
  onStartChat: (peer: UserPublic) => Promise<void>;
  onStartCall: (peer: UserPublic, callType: CallType) => Promise<void>;
}

export function ContactsView({
  currentUser,
  contacts,
  shade,
  onStartChat,
  onStartCall,
}: ContactsViewProps) {
  const [search, setSearch] = useState('');
  const [openingUid, setOpeningUid] = useState<string | null>(null);
  const [gmailMatch, setGmailMatch] = useState<UserPublic | null>(null);
  const [searchingGmail, setSearchingGmail] = useState(false);
  const [gmailNotFound, setGmailNotFound] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const trimmed = search.trim();
  const isEmailQuery = trimmed.includes('@') && trimmed.includes('.');

  useEffect(() => {
    if (!isEmailQuery) {
      setGmailMatch(null);
      setGmailNotFound(false);
      setSearchingGmail(false);
      return;
    }

    let cancelled = false;
    setSearchingGmail(true);
    setGmailNotFound(false);

    const timer = window.setTimeout(async () => {
      try {
        const found = await lookupUserByGmail(trimmed);
        if (cancelled) return;
        setGmailMatch(found);
        setGmailNotFound(!found);
      } catch {
        if (!cancelled) setGmailNotFound(true);
      } finally {
        if (!cancelled) setSearchingGmail(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [trimmed, isEmailQuery]);

  const otherUsers = contacts.filter((c) => c.uid !== currentUser.uid);
  const filteredOthers = otherUsers.filter((c) => {
    const q = trimmed.toLowerCase().replace(/^@/, '');
    if (!q) return true;
    return (
      c.displayName.toLowerCase().includes(q) ||
      c.handle.toLowerCase().includes(q) ||
      (c.veloId || '').toLowerCase().includes(q) ||
      c.uid.toLowerCase() === q ||
      c.bio.toLowerCase().includes(q)
    );
  });

  const handleOpen = async (peer: UserPublic) => {
    setOpeningUid(peer.uid);
    try {
      await onStartChat(peer);
    } finally {
      setOpeningUid(null);
    }
  };

  const handleCopyMyId = () => {
    const idToCopy = currentUser.veloId || currentUser.handle;
    navigator.clipboard?.writeText(idToCopy).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1500);
  };

  return (
    <div className={`h-full overflow-y-auto velo-scrollbar p-5 sm:p-8 ${shade.appCanvas}`}>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Find Friends on ChitChat Go
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Search by User ID (<span className="font-mono">VL-...</span> / <span className="font-mono">@handle</span>) or exact Google Gmail address
            </p>
          </div>
          {currentUser.veloId && (
            <button
              type="button"
              onClick={handleCopyMyId}
              className={`min-h-[38px] px-3.5 rounded-2xl border text-xs font-semibold text-slate-700 dark:text-slate-100 flex items-center gap-2 cursor-pointer ${shade.cardBg}`}
            >
              <span className={`font-mono ${shade.accentText}`}>
                {currentUser.veloId}
              </span>
              {copiedId ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Enter User ID (VL-...), @handle, name, or Gmail (e.g. friend@gmail.com)..."
            className={`w-full min-h-[44px] pl-10 pr-4 rounded-2xl border text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none ${shade.inputBg}`}
          />
        </div>

        {isEmailQuery && (
          <div className={`border rounded-3xl p-4 shadow-xs ${shade.cardBg}`}>
            {searchingGmail ? (
              <p className="text-xs text-slate-500 dark:text-slate-300 flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-500" />
                <span>Looking up Google account {trimmed}...</span>
              </p>
            ) : gmailMatch ? (
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar
                    src={gmailMatch.photoURL}
                    name={gmailMatch.displayName}
                    size="md"
                    isOnline={gmailMatch.isOnline}
                  />
                  <div className="min-w-0">
                    <p className={`text-[11px] font-bold ${shade.accentText}`}>
                      Matched by Gmail · {gmailMatch.veloId || `@${gmailMatch.handle}`}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {gmailMatch.displayName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                      @{gmailMatch.handle} · {gmailMatch.bio}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {gmailMatch.uid !== currentUser.uid && (
                    <>
                      <button
                        type="button"
                        onClick={() => onStartCall(gmailMatch, 'audio')}
                        aria-label={`Voice call ${gmailMatch.displayName}`}
                        title="Voice Call"
                        className="w-10 h-10 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartCall(gmailMatch, 'video')}
                        aria-label={`Video call ${gmailMatch.displayName}`}
                        title="Video Call"
                        className="w-10 h-10 rounded-2xl bg-sky-500/15 hover:bg-sky-500 hover:text-white text-sky-600 dark:text-sky-300 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    disabled={openingUid === gmailMatch.uid}
                    onClick={() => handleOpen(gmailMatch)}
                    className={`min-h-[40px] px-4 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer`}
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    <span>{gmailMatch.uid === currentUser.uid ? 'Open Notes' : 'Message'}</span>
                  </button>
                </div>
              </div>
            ) : gmailNotFound ? (
              <p className="text-xs text-slate-500 dark:text-slate-300">
                No ChitChat Go account found for <span className="font-semibold text-slate-900 dark:text-white">{trimmed}</span> yet. Once they sign in with Google once, they will appear here.
              </p>
            ) : null}
          </div>
        )}

        {/* Self / Saved Notes Card */}
        <div className={`border rounded-3xl p-4 flex items-center justify-between gap-4 shadow-xs ${shade.cardBg}`}>
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar src={currentUser.photoURL} name={currentUser.displayName} size="md" isOnline />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {currentUser.displayName} (You)
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                {currentUser.veloId || currentUser.handle} · Saved Notes &amp; Drafts
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={openingUid === currentUser.uid}
            onClick={() => handleOpen(currentUser)}
            className={`min-h-[40px] px-4 rounded-2xl border text-slate-700 dark:text-slate-100 text-xs font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${shade.subtleCardBg} hover:brightness-95`}
          >
            <MessageSquarePlus className="w-4 h-4" />
            <span>Open Notes</span>
          </button>
        </div>

        {/* Discoverable Directory */}
        <div className={`border rounded-3xl divide-y divide-slate-200/60 dark:divide-white/10 shadow-xs ${shade.cardBg}`}>
          {filteredOthers.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <UserCheck className={`w-7 h-7 mx-auto ${shade.accentText}`} />
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {trimmed ? 'No matching User IDs found' : 'No other friends signed in yet'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-300 max-w-sm mx-auto">
                Invite friends to sign in with Google once, then search by their User ID or Gmail above.
              </p>
            </div>
          ) : (
            filteredOthers.map((person) => (
              <div
                key={person.uid}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar
                    src={person.photoURL}
                    name={person.displayName}
                    size="md"
                    isOnline={person.isOnline}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {person.displayName}
                      </p>
                      {person.veloId && (
                        <span className={`text-[11px] font-mono shrink-0 ${shade.accentText}`}>
                          {person.veloId}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-300 truncate">
                      @{person.handle} · {person.bio || 'Available on ChitChat Go'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartCall(person, 'audio')}
                    aria-label={`Voice call ${person.displayName}`}
                    title="Voice Call"
                    className="w-10 h-10 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Phone className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartCall(person, 'video')}
                    aria-label={`Video call ${person.displayName}`}
                    title="Video Call"
                    className="w-10 h-10 rounded-2xl bg-sky-500/15 hover:bg-sky-500 hover:text-white text-sky-600 dark:text-sky-300 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={openingUid === person.uid}
                    onClick={() => handleOpen(person)}
                    className={`min-h-[40px] px-4 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer`}
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    <span>Message</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
