import {
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import { deleteCallRecord } from '../services/callService';
import { CallSession, CallType, UserPublic } from '../types/chat';
import { Avatar } from './Avatar';

interface CallsViewProps {
  currentUser: UserPublic;
  calls: CallSession[];
  contacts: UserPublic[];
  contactsMap: Record<string, UserPublic>;
  shade: ColorShadeTheme;
  onStartCall: (peer: UserPublic, callType: CallType) => void;
  onOpenContacts: () => void;
}

function formatCallTime(ts?: { toDate?: () => Date } | null): string {
  if (!ts?.toDate) return 'Just now';
  const d = ts.toDate();
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatDuration(sec: number): string {
  if (!sec || sec <= 0) return '';
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
}

export function CallsView({
  currentUser,
  calls,
  contacts,
  contactsMap,
  shade,
  onStartCall,
  onOpenContacts,
}: CallsViewProps) {
  const callableContacts = contacts.filter((c) => c.uid !== currentUser.uid);

  const resolvePeer = (call: CallSession): UserPublic => {
    const isCaller = call.callerId === currentUser.uid;
    const peerUid = isCaller ? call.calleeId : call.callerId;
    const known = contactsMap[peerUid];
    if (known) return known;
    return {
      uid: peerUid,
      displayName: isCaller ? call.calleeName : call.callerName,
      handle: 'friend',
      photoURL: isCaller ? call.calleeAvatar : call.callerAvatar,
      bio: '',
      isDiscoverable: true,
      isOnline: false,
      lastSeenAt: call.updatedAt,
      createdAt: call.createdAt,
      updatedAt: call.updatedAt,
    };
  };

  return (
    <div className={`h-full overflow-y-auto velo-scrollbar p-5 sm:p-8 ${shade.appCanvas}`}>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Online Voice &amp; Video Calls
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Live peer-to-peer HD calls with ChitChat Go friends
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenContacts}
            className={`min-h-[42px] px-4 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 text-white text-xs font-semibold flex items-center gap-2 shadow-sm ${shade.primaryShadow} cursor-pointer whitespace-nowrap`}
          >
            <Users className="w-4 h-4" />
            <span>Find Friends</span>
          </button>
        </div>

        {/* Quick Dial Contacts */}
        {callableContacts.length > 0 && (
          <section className={`rounded-3xl border p-4 space-y-3 shadow-xs ${shade.cardBg}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold tracking-wide text-slate-600 dark:text-slate-300">
                Quick Call Friends
              </h3>
              <span className={`text-xs font-semibold tabular-nums ${shade.accentText}`}>
                {callableContacts.filter((c) => c.isOnline).length} online
              </span>
            </div>
            <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
              {callableContacts.slice(0, 10).map((friend) => (
                <div
                  key={friend.uid}
                  className={`shrink-0 w-40 rounded-2xl border p-3 flex flex-col items-center text-center gap-2 ${shade.subtleCardBg}`}
                >
                  <Avatar
                    src={friend.photoURL}
                    name={friend.displayName}
                    size="md"
                    isOnline={friend.isOnline}
                  />
                  <div className="min-w-0 w-full">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {friend.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {friend.isOnline ? 'Online now' : `@${friend.handle}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onStartCall(friend, 'audio')}
                      aria-label={`Voice call ${friend.displayName}`}
                      title="Voice Call"
                      className="w-9 h-9 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(friend, 'video')}
                      aria-label={`Video call ${friend.displayName}`}
                      title="Video Call"
                      className={`w-9 h-9 rounded-xl bg-gradient-to-r ${shade.primaryGradient} text-white hover:brightness-110 flex items-center justify-center transition-all cursor-pointer`}
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recent Calls Log */}
        <section className={`rounded-3xl border divide-y divide-slate-200/60 dark:divide-white/10 shadow-xs ${shade.cardBg}`}>
          {calls.length === 0 ? (
            <div className="p-10 text-center space-y-2.5">
              <div
                className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${shade.primaryGradient} text-white flex items-center justify-center mx-auto shadow-md ${shade.primaryShadow}`}
              >
                <PhoneCall className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                No recent calls yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Tap the voice or video call icon inside any friend chat or People card to start an online call.
              </p>
            </div>
          ) : (
            calls.map((call) => {
              const peer = resolvePeer(call);
              const isOutgoing = call.callerId === currentUser.uid;
              const isMissedOrDeclined =
                call.status === 'missed' || call.status === 'declined';
              const isTerminal =
                call.status === 'ended' ||
                call.status === 'declined' ||
                call.status === 'missed';

              return (
                <div
                  key={call.id}
                  className="p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Avatar
                      src={peer.photoURL}
                      name={peer.displayName}
                      size="md"
                      isOnline={peer.isOnline}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {peer.displayName}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs mt-0.5">
                        {isMissedOrDeclined ? (
                          <PhoneMissed className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                        ) : isOutgoing ? (
                          <PhoneOutgoing className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <PhoneIncoming className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        )}
                        <span
                          className={
                            isMissedOrDeclined
                              ? 'text-rose-600 dark:text-rose-400 font-medium'
                              : 'text-slate-600 dark:text-slate-300'
                          }
                        >
                          {call.callType === 'video' ? 'Video' : 'Voice'} ·{' '}
                          {call.status === 'missed'
                            ? 'Missed'
                            : call.status === 'declined'
                            ? 'Declined'
                            : isOutgoing
                            ? 'Outgoing'
                            : 'Incoming'}
                          {call.durationSec > 0
                            ? ` · ${formatDuration(call.durationSec)}`
                            : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-400 mr-1 hidden sm:inline">
                      {formatCallTime(call.createdAt)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onStartCall(peer, 'audio')}
                      aria-label={`Voice call ${peer.displayName}`}
                      title="Voice Call"
                      className="w-10 h-10 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500 hover:text-white text-emerald-600 dark:text-emerald-300 flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(peer, 'video')}
                      aria-label={`Video call ${peer.displayName}`}
                      title="Video Call"
                      className={`w-10 h-10 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} text-white hover:brightness-110 flex items-center justify-center transition-all cursor-pointer`}
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    {isTerminal && (
                      <button
                        type="button"
                        onClick={() => deleteCallRecord(call.id)}
                        aria-label="Remove call log"
                        className="w-9 h-9 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
