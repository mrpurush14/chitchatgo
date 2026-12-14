import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  createSafeId,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  CallSession,
  CallType,
  UserPublic,
  VALIDATION_LIMITS,
} from '../types/chat';

export const RTC_CONFIGURATION: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
  iceCandidatePoolSize: 8,
};

export interface AcquiredMedia {
  stream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  notice: string | null;
}

export async function acquireCallMedia(callType: CallType): Promise<AcquiredMedia> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      audioEnabled: false,
      videoEnabled: false,
      notice: 'Media devices unavailable in this browser — listen-only mode.',
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video:
        callType === 'video'
          ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
          : false,
    });
    return {
      stream,
      audioEnabled: stream.getAudioTracks().length > 0,
      videoEnabled: stream.getVideoTracks().length > 0,
      notice: null,
    };
  } catch {
    if (callType === 'video') {
      try {
        const audioOnly = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: false,
        });
        return {
          stream: audioOnly,
          audioEnabled: audioOnly.getAudioTracks().length > 0,
          videoEnabled: false,
          notice: 'Camera unavailable — joined with voice audio.',
        };
      } catch {
        // Fall through to listen-only
      }
    }
    return {
      stream: null,
      audioEnabled: false,
      videoEnabled: false,
      notice: 'Microphone permission not granted — listen-only mode.',
    };
  }
}

export function subscribeMyCalls(
  uid: string,
  onData: (calls: CallSession[]) => void
): () => void {
  const path = 'calls';
  const q = query(
    collection(db, path),
    where('participantIds', 'array-contains', uid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => ({ ...(d.data() as CallSession), id: d.id }));
      list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
      onData(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeCallSession(
  callId: string,
  onData: (call: CallSession | null) => void
): () => void {
  const path = `calls/${callId}`;
  return onSnapshot(
    doc(db, 'calls', callId),
    (snap) => {
      onData(snap.exists() ? ({ ...(snap.data() as CallSession), id: snap.id }) : null);
    },
    (err) => handleFirestoreError(err, OperationType.GET, path)
  );
}

export function subscribeIceCandidates(
  callId: string,
  bucket: 'callerCandidates' | 'calleeCandidates',
  onCandidate: (candidateInit: RTCIceCandidateInit) => void
): () => void {
  const path = `calls/${callId}/${bucket}`;
  const seen = new Set<string>();
  return onSnapshot(
    collection(db, 'calls', callId, bucket),
    (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === 'added' && !seen.has(change.doc.id)) {
          seen.add(change.doc.id);
          const data = change.doc.data();
          if (typeof data.candidate === 'string' && data.candidate.length > 0) {
            onCandidate({
              candidate: data.candidate,
              sdpMid: typeof data.sdpMid === 'string' && data.sdpMid ? data.sdpMid : null,
              sdpMLineIndex:
                typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : 0,
            });
          }
        }
      });
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export async function createCallSessionDoc(params: {
  chatId: string;
  caller: UserPublic;
  callee: UserPublic;
  callType: CallType;
  offerSdp: string;
}): Promise<string> {
  const callId = createSafeId('call');
  const path = `calls/${callId}`;
  try {
    await setDoc(doc(db, 'calls', callId), {
      id: callId,
      chatId: params.chatId.slice(0, VALIDATION_LIMITS.ID_MAX),
      callerId: params.caller.uid,
      callerName: params.caller.displayName.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      callerAvatar: (params.caller.photoURL || '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX),
      calleeId: params.callee.uid,
      calleeName: params.callee.displayName.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      calleeAvatar: (params.callee.photoURL || '').slice(0, VALIDATION_LIMITS.PHOTO_URL_MAX),
      participantIds: [params.caller.uid, params.callee.uid],
      callType: params.callType,
      status: 'ringing',
      offerSdp: params.offerSdp.slice(0, VALIDATION_LIMITS.SDP_MAX),
      answerSdp: '',
      durationSec: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return callId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function answerCallSessionDoc(
  callId: string,
  answerSdp: string
): Promise<void> {
  const path = `calls/${callId}`;
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status: 'connected',
      answerSdp: answerSdp.slice(0, VALIDATION_LIMITS.SDP_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function declineCallSessionDoc(callId: string): Promise<void> {
  const path = `calls/${callId}`;
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markCallMissedDoc(callId: string): Promise<void> {
  const path = `calls/${callId}`;
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status: 'missed',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function endCallSessionDoc(
  callId: string,
  durationSec: number
): Promise<void> {
  const path = `calls/${callId}`;
  const clamped = Math.min(86400, Math.max(0, Math.round(durationSec)));
  try {
    await updateDoc(doc(db, 'calls', callId), {
      status: 'ended',
      durationSec: clamped,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function pushIceCandidate(
  callId: string,
  bucket: 'callerCandidates' | 'calleeCandidates',
  senderId: string,
  candidate: RTCIceCandidate
): Promise<void> {
  if (!candidate.candidate) return;
  const candidateId = createSafeId('ice');
  const path = `calls/${callId}/${bucket}/${candidateId}`;
  try {
    await setDoc(doc(db, 'calls', callId, bucket, candidateId), {
      senderId,
      candidate: candidate.candidate.slice(0, VALIDATION_LIMITS.CANDIDATE_MAX),
      sdpMid: (candidate.sdpMid || '').slice(0, VALIDATION_LIMITS.SDP_MID_MAX),
      sdpMLineIndex: Math.min(
        32,
        Math.max(0, typeof candidate.sdpMLineIndex === 'number' ? candidate.sdpMLineIndex : 0)
      ),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal if call closed mid-trickle
  }
}

export async function deleteCallRecord(callId: string): Promise<void> {
  const path = `calls/${callId}`;
  try {
    await deleteDoc(doc(db, 'calls', callId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function startRingtone(kind: 'outgoing' | 'incoming'): () => void {
  if (typeof window === 'undefined') return () => {};
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};

  let ctx: AudioContext | null = null;
  let stopped = false;

  const playBurst = () => {
    if (stopped) return;
    try {
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const notes = kind === 'incoming' ? [587.33, 783.99, 987.77] : [440, 480];

      notes.forEach((freq, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const startAt = now + idx * (kind === 'incoming' ? 0.14 : 0);
        const duration = kind === 'incoming' ? 0.22 : 0.65;
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.exponentialRampToValueAtTime(kind === 'incoming' ? 0.08 : 0.04, startAt + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startAt);
        osc.stop(startAt + duration + 0.02);
      });
    } catch {
      // Ignore autoplay restrictions
    }
  };

  playBurst();
  const interval = window.setInterval(playBurst, kind === 'incoming' ? 2200 : 2800);

  return () => {
    stopped = true;
    window.clearInterval(interval);
    if (ctx && ctx.state !== 'closed') {
      ctx.close().catch(() => {});
    }
  };
}
