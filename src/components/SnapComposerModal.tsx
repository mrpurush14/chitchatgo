import { ChangeEvent, useEffect, useRef, useState } from 'react';
import { Camera, Clock, Image as ImageIcon, RefreshCw, Send, Sparkles, X } from 'lucide-react';
import { compressImageFileToDataUrl } from '../lib/firebase';
import { createTemporaryStory, sendChatMessage } from '../services/messagingService';
import { ChatThread, UserPublic, VALIDATION_LIMITS } from '../types/chat';

interface SnapComposerModalProps {
  currentUser: UserPublic;
  chats: ChatThread[];
  initialMode: 'snap' | 'story';
  initialTargetChatId?: string | null;
  onClose: () => void;
  onCreated?: (mode: 'snap' | 'story', chatId?: string) => void;
}

const FILTERS = [
  { id: 'none', label: 'Natural', css: '' },
  { id: 'warm', label: 'Peach Glow', css: 'sepia(0.24) saturate(1.3) brightness(1.05)' },
  { id: 'vivid', label: 'Pop Star', css: 'contrast(1.12) saturate(1.4)' },
  { id: 'noir', label: 'B&W Chic', css: 'grayscale(1) contrast(1.18)' },
  { id: 'berry', label: 'Berry Tint', css: 'hue-rotate(-14deg) saturate(1.25)' },
] as const;

const STUDIO_BACKDROPS = [
  { id: 'from-blue-600 via-indigo-600 to-teal-500', label: 'Deep Cobalt' },
  { id: 'from-teal-500 via-cyan-500 to-blue-600', label: 'Aurora Wave' },
  { id: 'from-amber-500 via-orange-500 to-rose-600', label: 'Solar Amber' },
  { id: 'from-slate-800 via-slate-900 to-black', label: 'Obsidian' },
  { id: 'from-emerald-500 via-teal-600 to-cyan-700', label: 'Night Mint' },
];

export function SnapComposerModal({
  currentUser,
  chats,
  initialMode,
  initialTargetChatId,
  onClose,
  onCreated,
}: SnapComposerModalProps) {
  const [mode, setMode] = useState<'snap' | 'story'>(initialMode);
  const [targetChatId, setTargetChatId] = useState<string>(
    initialTargetChatId || chats[0]?.id || ''
  );
  const [snapDurationSec, setSnapDurationSec] = useState<number>(6);
  const [caption, setCaption] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<(typeof FILTERS)[number]>(FILTERS[0]);
  const [studioGradient, setStudioGradient] = useState(STUDIO_BACKDROPS[0].id);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedDataUrl, setCapturedDataUrl] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    setCapturedDataUrl('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError('Camera unavailable here. Upload a pic or make a cute studio card!');
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 720 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setCameraError('Camera access blocked. Upload a pic or design a gradient story card!');
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const handleCapturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const vw = video.videoWidth || 480;
    const vh = video.videoHeight || 640;
    const maxSide = 480;
    const scale = Math.min(1, maxSide / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (selectedFilter.css) {
      ctx.filter = selectedFilter.css;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.72).slice(0, VALIDATION_LIMITS.MEDIA_URL_MAX);
    setCapturedDataUrl(dataUrl);
    stopCamera();
  };

  const handleUploadFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    const dataUrl = await compressImageFileToDataUrl(file);
    setCapturedDataUrl(dataUrl);
  };

  const handlePublish = async () => {
    if (submitting) return;
    if (!capturedDataUrl && !caption.trim()) return;

    setSubmitting(true);
    try {
      if (mode === 'story') {
        await createTemporaryStory({
          author: currentUser,
          caption: caption.trim(),
          mediaUrl: capturedDataUrl,
          bgGradient: studioGradient,
        });
        onCreated?.('story');
      } else {
        const targetChat = chats.find((c) => c.id === targetChatId);
        if (!targetChat) return;
        const isEphemeral = snapDurationSec > 0;
        await sendChatMessage({
          chat: targetChat,
          sender: currentUser,
          kind: isEphemeral ? 'snap' : 'image',
          text: caption.trim(),
          mediaUrl: capturedDataUrl,
          snapDurationSec: isEphemeral ? snapDurationSec : 0,
        });
        onCreated?.('snap', targetChat.id);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-0 sm:p-4">
      <div className="w-full h-full sm:h-auto sm:max-w-lg bg-gradient-to-b from-white via-[#F6F9FF] to-[#EFFBF8] dark:from-[#1B2540] dark:to-[#162836] sm:rounded-3xl border border-indigo-200/80 dark:border-indigo-700/50 overflow-hidden flex flex-col max-h-[95vh] shadow-2xl">
        <div className="px-4 py-3 border-b border-indigo-200/60 dark:border-white/10 flex items-center justify-between gap-3">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-indigo-100/70 dark:bg-[#141C30]">
            <button
              type="button"
              onClick={() => setMode('snap')}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                mode === 'snap'
                  ? 'bg-white dark:bg-white/15 text-blue-600 dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Camera className="w-3.5 h-3.5 text-amber-500" />
              <span>Send Snap</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('story')}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                mode === 'story'
                  ? 'bg-white dark:bg-white/15 text-blue-600 dark:text-sky-300 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-teal-500" />
              <span>24h Story</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close composer"
            className="min-h-[40px] min-w-[40px] rounded-2xl text-slate-500 hover:bg-indigo-100/60 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="relative bg-slate-950 aspect-[4/5] max-h-[52vh] w-full overflow-hidden flex items-center justify-center">
          {capturedDataUrl ? (
            <img
              src={capturedDataUrl}
              alt="Captured snap preview"
              style={{ filter: selectedFilter.css || undefined }}
              className="w-full h-full object-cover"
            />
          ) : cameraActive ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ filter: selectedFilter.css || undefined }}
              className="w-full h-full object-cover scale-x-[-1]"
            />
          ) : (
            <div className={`w-full h-full bg-gradient-to-br ${studioGradient} flex flex-col items-center justify-center p-6 text-center text-white`}>
              <Sparkles className="w-8 h-8 mb-3 opacity-90" />
              <p className="text-sm font-semibold max-w-xs opacity-95">
                {cameraError || 'Type a caption below for a cute studio card, or upload a photo.'}
              </p>
            </div>
          )}

          {caption.trim() && (
            <div className="absolute inset-x-4 bottom-16 text-center pointer-events-none">
              <span className="inline-block px-4 py-2 rounded-2xl bg-black/65 backdrop-blur-md text-white text-sm font-semibold">
                {caption}
              </span>
            </div>
          )}

          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[40px] px-3.5 rounded-2xl bg-black/55 hover:bg-black/75 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
            >
              <ImageIcon className="w-4 h-4" />
              <span>Upload Photo</span>
            </button>

            {cameraActive && !capturedDataUrl && (
              <button
                type="button"
                onClick={handleCapturePhoto}
                aria-label="Capture photo"
                className="w-14 h-14 rounded-full bg-white border-4 border-blue-500 shadow-lg hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              />
            )}

            {capturedDataUrl && (
              <button
                type="button"
                onClick={startCamera}
                className="min-h-[40px] px-3.5 rounded-2xl bg-black/55 hover:bg-black/75 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retake</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto">
          {capturedDataUrl || cameraActive ? (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFilter(f)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedFilter.id === f.id
                      ? 'bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 text-white'
                      : 'bg-sky-50 dark:bg-[#162038] text-slate-600 dark:text-slate-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {STUDIO_BACKDROPS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setStudioGradient(bg.id)}
                  className={`min-h-[34px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
                    studioGradient === bg.id
                      ? 'bg-gradient-to-r from-sky-500 via-blue-600 to-indigo-600 text-white'
                      : 'bg-sky-50 dark:bg-[#162038] text-slate-600 dark:text-slate-200'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${bg.id}`} />
                  <span>{bg.label}</span>
                </button>
              ))}
            </div>
          )}

          <input
            type="text"
            value={caption}
            maxLength={VALIDATION_LIMITS.STORY_CAPTION_MAX}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={
              mode === 'story'
                ? 'Add a caption to your 24h story...'
                : 'Add a caption to your snap...'
            }
            className="w-full min-h-[42px] px-3.5 rounded-2xl bg-white/90 dark:bg-[#162038] border border-indigo-200/80 dark:border-indigo-700/50 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
          />

          {mode === 'snap' && (
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={targetChatId}
                onChange={(e) => setTargetChatId(e.target.value)}
                aria-label="Select recipient chat"
                className="min-h-[42px] px-3 rounded-2xl bg-white/90 dark:bg-[#162038] border border-indigo-200/80 dark:border-indigo-700/50 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
              >
                {chats.length === 0 ? (
                  <option value="">No chats yet</option>
                ) : (
                  chats.map((c) => (
                    <option key={c.id} value={c.id}>
                      To: {c.peerTitle}
                    </option>
                  ))
                )}
              </select>

              <select
                value={snapDurationSec}
                onChange={(e) => setSnapDurationSec(Number(e.target.value))}
                aria-label="Snap timer duration"
                className="min-h-[42px] px-3 rounded-2xl bg-white/90 dark:bg-[#162038] border border-indigo-200/80 dark:border-indigo-700/50 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none"
              >
                <option value={5}>View Once · 5s</option>
                <option value={6}>View Once · 6s</option>
                <option value={10}>View Once · 10s</option>
                <option value={0}>Keep in Chat</option>
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={handlePublish}
            disabled={
              submitting ||
              (!capturedDataUrl && !caption.trim()) ||
              (mode === 'snap' && !targetChatId)
            }
            className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500 hover:brightness-110 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm shadow-blue-600/20 transition-all cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting
                ? 'Sending...'
                : mode === 'story'
                ? 'Post 24h Story'
                : snapDurationSec > 0
                ? 'Send Disappearing Snap'
                : 'Send Photo to Chat'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
