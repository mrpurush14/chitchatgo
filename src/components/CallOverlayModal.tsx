import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Phone,
  PhoneCall,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { ColorShadeTheme } from '../lib/colorShades';
import {
  acquireCallMedia,
  answerCallSessionDoc,
  createCallSessionDoc,
  declineCallSessionDoc,
  endCallSessionDoc,
  markCallMissedDoc,
  pushIceCandidate,
  RTC_CONFIGURATION,
  startRingtone,
  subscribeCallSession,
  subscribeIceCandidates,
} from '../services/callService';
import { CallSession, CallStatus, CallType, UserPublic } from '../types/chat';
import { Avatar } from './Avatar';

export type ActiveCallRequest =
  | {
      mode: 'outgoing';
      peer: UserPublic;
      callType: CallType;
      chatId: string;
    }
  | {
      mode: 'incoming';
      call: CallSession;
    };

interface CallOverlayModalProps {
  currentUser: UserPublic;
  request: ActiveCallRequest;
  shade: ColorShadeTheme;
  onClose: () => void;
  onLogCallInChat?: (chatId: string, summary: string) => Promise<void>;
}

function formatCallDuration(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function CallOverlayModal({
  currentUser,
  request,
  shade,
  onClose,
  onLogCallInChat,
}: CallOverlayModalProps) {
  const isOutgoing = request.mode === 'outgoing';
  const callType: CallType = isOutgoing ? request.callType : request.call.callType;
  const peerName = isOutgoing ? request.peer.displayName : request.call.callerName;
  const peerAvatar = isOutgoing ? request.peer.photoURL : request.call.callerAvatar;
  const chatId = isOutgoing ? request.chatId : request.call.chatId;

  const [phase, setPhase] = useState<'setup' | 'ringing' | 'connected' | 'ended'>(
    isOutgoing ? 'setup' : 'ringing'
  );
  const [statusNote, setStatusNote] = useState<string>(
    isOutgoing ? 'Preparing call...' : `Incoming ${callType === 'video' ? 'video' : 'voice'} call`
  );
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(callType !== 'video');
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const callIdRef = useRef<string | null>(isOutgoing ? null : request.call.id);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);
  const stopRingtoneRef = useRef<(() => void) | null>(null);
  const unsubCallRef = useRef<(() => void) | null>(null);
  const unsubIceRef = useRef<(() => void) | null>(null);
  const closedRef = useRef(false);
  const connectedAtRef = useRef<number | null>(null);
  const loggedRef = useRef(false);

  const stopRing = useCallback(() => {
    if (stopRingtoneRef.current) {
      stopRingtoneRef.current();
      stopRingtoneRef.current = null;
    }
  }, []);

  const cleanupMediaAndRtc = useCallback(() => {
    stopRing();
    unsubCallRef.current?.();
    unsubCallRef.current = null;
    unsubIceRef.current?.();
    unsubIceRef.current = null;

    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
  }, [stopRing]);

  const attachLocalStream = (stream: MediaStream | null) => {
    localStreamRef.current = stream;
    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
    }
    const videoTracks = stream?.getVideoTracks() || [];
    setCamOff(videoTracks.length === 0);
  };

  const setupPeerConnection = useCallback(
    (localStream: MediaStream | null) => {
      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      pcRef.current = pc;

      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      if (localStream) {
        localStream.getTracks().forEach((track) => {
          pc.addTrack(track, localStream);
        });
      }

      pc.ontrack = (event) => {
        const streams = event.streams;
        if (streams && streams[0]) {
          streams[0].getTracks().forEach((track) => {
            if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
              remoteStream.addTrack(track);
            }
          });
        } else if (event.track) {
          remoteStream.addTrack(event.track);
        }

        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        if (remoteAudioRef.current) {
          remoteAudioRef.current.srcObject = remoteStream;
          remoteAudioRef.current.play().catch(() => {});
        }
        if (remoteStream.getVideoTracks().length > 0) {
          setHasRemoteVideo(true);
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          setStatusNote('Connected · HD Audio');
        } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          setStatusNote('Reconnecting...');
        }
      };

      return pc;
    },
    []
  );

  const flushPendingIce = async (pc: RTCPeerConnection) => {
    const queue = pendingIceRef.current;
    pendingIceRef.current = [];
    for (const candidateInit of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidateInit));
      } catch {
        // ignore stale ICE candidate
      }
    }
  };

  const logSummaryOnce = useCallback(
    async (finalStatus: CallStatus, duration: number) => {
      if (loggedRef.current || !chatId || !onLogCallInChat) return;
      loggedRef.current = true;
      const label = callType === 'video' ? 'Video call' : 'Voice call';
      const summary =
        finalStatus === 'ended' && duration > 0
          ? `${label} · ${formatCallDuration(duration)}`
          : finalStatus === 'declined'
          ? `${label} declined`
          : finalStatus === 'missed'
          ? `Missed ${label.toLowerCase()}`
          : `${label} ended`;
      await onLogCallInChat(chatId, summary).catch(() => {});
    },
    [callType, chatId, onLogCallInChat]
  );

  const finishAndClose = useCallback(
    (note: string, delayMs = 700) => {
      if (closedRef.current) return;
      closedRef.current = true;
      setPhase('ended');
      setStatusNote(note);
      cleanupMediaAndRtc();
      window.setTimeout(() => {
        onClose();
      }, delayMs);
    },
    [cleanupMediaAndRtc, onClose]
  );

  // Re-attach video streams when toggling camera or restoring from minimized banner
  useEffect(() => {
    if (!minimized && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (!minimized && remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
  }, [camOff, minimized, hasRemoteVideo]);

  // Elapsed timer when connected
  useEffect(() => {
    if (phase !== 'connected') return;
    if (!connectedAtRef.current) connectedAtRef.current = Date.now();
    const interval = window.setInterval(() => {
      if (connectedAtRef.current) {
        setElapsedSec(Math.floor((Date.now() - connectedAtRef.current) / 1000));
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [phase]);

  // Outgoing call startup flow
  useEffect(() => {
    if (request.mode !== 'outgoing') {
      stopRingtoneRef.current = startRingtone('incoming');
      const unsub = subscribeCallSession(request.call.id, (session) => {
        if (!session || closedRef.current) return;
        if (session.status === 'missed' || session.status === 'ended' || session.status === 'declined') {
          if (phase !== 'connected') {
            finishAndClose(
              session.status === 'missed' ? 'Missed call' : 'Call ended',
              500
            );
          } else {
            finishAndClose('Call ended', 600);
          }
        }
      });
      unsubCallRef.current = unsub;
      return () => {
        cleanupMediaAndRtc();
      };
    }

    let cancelled = false;
    let autoMissTimer: number | null = null;

    const startOutgoing = async () => {
      const media = await acquireCallMedia(request.callType);
      if (cancelled) {
        media.stream?.getTracks().forEach((t) => t.stop());
        return;
      }
      if (media.notice) setMediaNotice(media.notice);
      attachLocalStream(media.stream);

      const pc = setupPeerConnection(media.stream);
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: request.callType === 'video',
      });
      await pc.setLocalDescription(offer);

      const newCallId = await createCallSessionDoc({
        chatId: request.chatId,
        caller: currentUser,
        callee: request.peer,
        callType: request.callType,
        offerSdp: offer.sdp || '',
      });

      if (cancelled) {
        markCallMissedDoc(newCallId).catch(() => {});
        cleanupMediaAndRtc();
        return;
      }

      callIdRef.current = newCallId;
      setPhase('ringing');
      setStatusNote('Ringing...');
      stopRingtoneRef.current = startRingtone('outgoing');

      pc.onicecandidate = (event) => {
        if (event.candidate && callIdRef.current) {
          pushIceCandidate(newCallId, 'callerCandidates', currentUser.uid, event.candidate);
        }
      };

      unsubIceRef.current = subscribeIceCandidates(
        newCallId,
        'calleeCandidates',
        async (candInit) => {
          if (!pcRef.current) return;
          if (pcRef.current.remoteDescription) {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(candInit)).catch(() => {});
          } else {
            pendingIceRef.current.push(candInit);
          }
        }
      );

      unsubCallRef.current = subscribeCallSession(newCallId, async (session) => {
        if (!session || closedRef.current) return;

        if (session.status === 'connected' && session.answerSdp && pcRef.current) {
          if (!pcRef.current.remoteDescription) {
            stopRing();
            await pcRef.current
              .setRemoteDescription({ type: 'answer', sdp: session.answerSdp })
              .catch(() => {});
            await flushPendingIce(pcRef.current);
            connectedAtRef.current = Date.now();
            setPhase('connected');
            setStatusNote('Connected');
            if (autoMissTimer) {
              window.clearTimeout(autoMissTimer);
              autoMissTimer = null;
            }
          }
        } else if (session.status === 'declined') {
          await logSummaryOnce('declined', 0);
          finishAndClose(`${peerName.split(' ')[0]} declined`, 900);
        } else if (session.status === 'ended') {
          finishAndClose('Call ended', 700);
        } else if (session.status === 'missed') {
          finishAndClose('No answer', 900);
        }
      });

      autoMissTimer = window.setTimeout(async () => {
        if (closedRef.current || connectedAtRef.current || !callIdRef.current) return;
        await markCallMissedDoc(callIdRef.current).catch(() => {});
        await logSummaryOnce('missed', 0);
        finishAndClose('No answer', 900);
      }, 45_000);
    };

    startOutgoing().catch(() => {
      finishAndClose('Unable to start call', 1100);
    });

    return () => {
      cancelled = true;
      if (autoMissTimer) window.clearTimeout(autoMissTimer);
      cleanupMediaAndRtc();
    };
  }, [request, currentUser, peerName, cleanupMediaAndRtc, finishAndClose, logSummaryOnce, setupPeerConnection, stopRing]);

  const handleAcceptIncoming = async () => {
    if (request.mode !== 'incoming' || phase !== 'ringing') return;
    stopRing();
    setPhase('setup');
    setStatusNote('Connecting...');

    const callId = request.call.id;
    const media = await acquireCallMedia(request.call.callType);
    if (media.notice) setMediaNotice(media.notice);
    attachLocalStream(media.stream);

    const pc = setupPeerConnection(media.stream);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        pushIceCandidate(callId, 'calleeCandidates', currentUser.uid, event.candidate);
      }
    };

    unsubIceRef.current = subscribeIceCandidates(callId, 'callerCandidates', async (candInit) => {
      if (!pcRef.current) return;
      if (pcRef.current.remoteDescription) {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candInit)).catch(() => {});
      } else {
        pendingIceRef.current.push(candInit);
      }
    });

    await pc.setRemoteDescription({ type: 'offer', sdp: request.call.offerSdp });
    await flushPendingIce(pc);

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await answerCallSessionDoc(callId, answer.sdp || '');

    connectedAtRef.current = Date.now();
    setPhase('connected');
    setStatusNote('Connected');
  };

  const handleDeclineIncoming = async () => {
    if (request.mode !== 'incoming') return;
    stopRing();
    await declineCallSessionDoc(request.call.id).catch(() => {});
    finishAndClose('Declined', 350);
  };

  const handleHangup = async () => {
    stopRing();
    const id = callIdRef.current;
    const duration = connectedAtRef.current
      ? Math.max(1, Math.round((Date.now() - connectedAtRef.current) / 1000))
      : 0;

    if (id) {
      if (phase === 'connected') {
        await endCallSessionDoc(id, duration).catch(() => {});
        await logSummaryOnce('ended', duration);
      } else if (isOutgoing) {
        await markCallMissedDoc(id).catch(() => {});
        await logSummaryOnce('missed', 0);
      } else {
        await declineCallSessionDoc(id).catch(() => {});
      }
    }
    finishAndClose(phase === 'connected' ? `Ended · ${formatCallDuration(duration)}` : 'Call ended', 450);
  };

  const toggleMic = () => {
    const tracks = localStreamRef.current?.getAudioTracks() || [];
    const nextMuted = !micMuted;
    tracks.forEach((t) => {
      t.enabled = !nextMuted;
    });
    setMicMuted(nextMuted);
  };

  const toggleCamera = () => {
    const tracks = localStreamRef.current?.getVideoTracks() || [];
    if (tracks.length === 0) return;
    const nextOff = !camOff;
    tracks.forEach((t) => {
      t.enabled = !nextOff;
    });
    setCamOff(nextOff);
  };

  // Compact floating banner when minimized during an active call
  if (minimized) {
    return (
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50">
        <audio ref={remoteAudioRef} autoPlay playsInline />
        <div
          className={`flex items-center gap-3 px-4 py-3 rounded-3xl border shadow-2xl ${shade.cardBg}`}
        >
          <Avatar src={peerAvatar} name={peerName} size="sm" isOnline />
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white truncate max-w-[120px]">
              {peerName}
            </p>
            <p className={`text-[11px] font-mono tabular-nums ${shade.accentText}`}>
              {phase === 'connected' ? formatCallDuration(elapsedSec) : statusNote}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Expand call"
            className="w-9 h-9 rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleHangup}
            aria-label="Hang up"
            className="w-9 h-9 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-md flex items-center justify-center p-0 sm:p-4">
      <audio ref={remoteAudioRef} autoPlay playsInline />

      <div
        className={`relative w-full h-full sm:h-auto sm:max-w-lg sm:min-h-[540px] sm:rounded-3xl overflow-hidden border shadow-2xl flex flex-col justify-between ${shade.appCanvas} border-white/50 dark:border-white/15`}
      >
        {/* Remote video canvas when video stream is active */}
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`absolute inset-0 w-full h-full object-cover transition-opacity ${
            hasRemoteVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
        {hasRemoteVideo && (
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/65 pointer-events-none" />
        )}

        {/* Top bar */}
        <div className="relative z-10 p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className={`w-8 h-8 rounded-xl bg-gradient-to-br ${shade.primaryGradient} text-white flex items-center justify-center shadow-sm`}
            >
              {callType === 'video' ? (
                <Video className="w-4 h-4" />
              ) : (
                <PhoneCall className="w-4 h-4" />
              )}
            </span>
            <div>
              <p
                className={`text-xs font-bold ${
                  hasRemoteVideo ? 'text-white' : 'text-slate-900 dark:text-white'
                }`}
              >
                {callType === 'video' ? 'Online Video Call' : 'Online Voice Call'}
              </p>
              <p
                className={`text-[11px] font-mono tabular-nums ${
                  hasRemoteVideo ? 'text-white/80' : 'text-slate-500 dark:text-slate-300'
                }`}
              >
                {phase === 'connected' ? formatCallDuration(elapsedSec) : statusNote}
              </p>
            </div>
          </div>

          {phase !== 'ended' && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize call"
              className="min-h-[40px] min-w-[40px] rounded-2xl bg-white/75 dark:bg-white/15 backdrop-blur-md text-slate-700 dark:text-white flex items-center justify-center cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center Identity / PiP Self Video */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
          {!hasRemoteVideo && (
            <div className="space-y-4 flex flex-col items-center">
              <div className={`p-1.5 rounded-full bg-gradient-to-tr ${shade.ringGradient} shadow-xl`}>
                <Avatar src={peerAvatar} name={peerName} size="xl" isOnline={phase === 'connected'} />
              </div>
              <div>
                <h3 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
                  {peerName}
                </h3>
                <p className={`text-sm font-semibold mt-1 font-mono tabular-nums ${shade.accentText}`}>
                  {phase === 'connected' ? formatCallDuration(elapsedSec) : statusNote}
                </p>
              </div>
              {mediaNotice && (
                <p className="text-xs px-3.5 py-2 rounded-2xl bg-white/75 dark:bg-black/30 text-slate-700 dark:text-slate-200 max-w-xs">
                  {mediaNotice}
                </p>
              )}
            </div>
          )}

          {/* Local PiP Camera Preview */}
          {callType === 'video' && !camOff && (
            <div className="absolute bottom-4 right-4 w-28 sm:w-32 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-white shadow-xl bg-slate-900">
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover scale-x-[-1]"
              />
            </div>
          )}
        </div>

        {/* Bottom Controls */}
        <div className="relative z-10 p-6">
          {request.mode === 'incoming' && phase === 'ringing' ? (
            <div className="flex items-center justify-center gap-6">
              <button
                type="button"
                onClick={handleDeclineIncoming}
                className="min-h-[56px] px-6 rounded-3xl bg-rose-500 hover:bg-rose-600 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-rose-500/30 transition-transform active:scale-95 cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
                <span>Decline</span>
              </button>
              <button
                type="button"
                onClick={handleAcceptIncoming}
                className="min-h-[56px] px-7 rounded-3xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/30 transition-transform active:scale-95 cursor-pointer"
              >
                <Phone className="w-5 h-5" />
                <span>Accept</span>
              </button>
            </div>
          ) : (
            <div
              className={`flex items-center justify-center gap-4 p-3 rounded-3xl border shadow-lg ${shade.cardBg}`}
            >
              <button
                type="button"
                onClick={toggleMic}
                aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
                  micMuted
                    ? 'bg-amber-500 text-white'
                    : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20'
                }`}
              >
                {micMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>

              {callType === 'video' && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  aria-label={camOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors cursor-pointer ${
                    camOff
                      ? 'bg-amber-500 text-white'
                      : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white hover:bg-slate-200 dark:hover:bg-white/20'
                  }`}
                >
                  {camOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </button>
              )}

              <button
                type="button"
                aria-label="Audio output active"
                className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-white flex items-center justify-center"
                title="Speaker active"
              >
                <Volume2 className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={handleHangup}
                aria-label="End call"
                className="min-h-[48px] px-6 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white font-semibold text-sm flex items-center gap-2 shadow-md shadow-rose-500/30 transition-transform active:scale-95 cursor-pointer"
              >
                <PhoneOff className="w-5 h-5" />
                <span>End</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
