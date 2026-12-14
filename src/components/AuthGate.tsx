import { useState } from 'react';
import { Camera, CheckCheck, Clock, Heart, Lock, Moon, PhoneCall, Sun, Zap } from 'lucide-react';
import { COLOR_SHADE_LIST, ColorShadeId, ColorShadeTheme } from '../lib/colorShades';
import { GENERATED_SHOWCASE_ASSETS } from '../services/messagingService';
import { BrandLogo } from './BrandLogo';

interface AuthGateProps {
  onSignIn: () => Promise<void>;
  authError: string | null;
  darkMode: boolean;
  onToggleDark: () => void;
  shade: ColorShadeTheme;
  shadeId: ColorShadeId;
  onSelectShade: (id: ColorShadeId) => void;
}

export function AuthGate({
  onSignIn,
  authError,
  darkMode,
  onToggleDark,
  shade,
  shadeId,
  onSelectShade,
}: AuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);

  const handleLogin = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } catch {
      // handled by context authError
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className={`min-h-screen text-slate-900 dark:text-slate-100 flex flex-col relative overflow-hidden ${shade.appCanvas}`}>
      {/* Soft Color-Shade Ambient Depth */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-32 -left-24 w-96 h-96 rounded-full blur-3xl ${shade.orbTop}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/3 -right-28 w-[420px] h-[420px] rounded-full blur-3xl ${shade.orbBottom}`}
      />

      {/* Clean 3-zone top bar */}
      <header className="relative z-10 max-w-6xl w-full mx-auto px-6 py-5 flex items-center justify-between gap-4">
        <BrandLogo />
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-200">
          <a href="#features" className="hover:opacity-80 whitespace-nowrap shrink-0 transition-opacity">
            Quick Chat
          </a>
          <a href="#features" className="hover:opacity-80 whitespace-nowrap shrink-0 transition-opacity">
            Online Calls
          </a>
          <a href="#features" className="hover:opacity-80 whitespace-nowrap shrink-0 transition-opacity">
            Snaps &amp; Stories
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {/* Quick Color Shade Switcher */}
          <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-2xl border ${shade.cardBg}`}>
            {COLOR_SHADE_LIST.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSelectShade(s.id)}
                title={`${s.label} Shade`}
                aria-label={`Use ${s.label} color shade`}
                className={`w-5 h-5 rounded-full bg-gradient-to-br ${s.swatch} transition-transform cursor-pointer ${
                  shadeId === s.id
                    ? 'scale-115 ring-2 ring-slate-900/60 dark:ring-white/80 ring-offset-1'
                    : 'opacity-75 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            aria-label={darkMode ? 'Switch to light shades' : 'Switch to deeper shades'}
            className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-2xl border text-slate-700 dark:text-slate-100 transition-colors cursor-pointer shrink-0 ${shade.cardBg}`}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-6 py-8 lg:py-12 grid lg:grid-cols-12 gap-10 items-center">
        {/* Left column */}
        <section className="lg:col-span-6 space-y-6">
          <p className={`text-xs font-bold tracking-wide ${shade.accentText}`}>
            Quick Chats · Online Calls · Snaps &amp; 24h Stories
          </p>
          <h1
            className="font-display font-extrabold text-slate-900 dark:text-white leading-[1.05] tracking-tight"
            style={{ fontSize: 'clamp(2.35rem, 4.5vw, 3.75rem)', textWrap: 'balance' }}
          >
            Connect, call, and{' '}
            <span className={`bg-gradient-to-r ${shade.primaryGradient} bg-clip-text text-transparent`}>
              ChitChat Go
            </span>{' '}
            in vivid shades.
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-200 leading-relaxed max-w-xl">
            Fast 1:1 messaging, live voice &amp; video calling, disappearing camera snaps, and 24-hour temporary stories styled in bright, customizable color shades.
          </p>

          <div className="pt-2 space-y-3 max-w-sm">
            <button
              type="button"
              onClick={handleLogin}
              disabled={signingIn}
              className={`w-full min-h-[50px] px-5 py-3 rounded-2xl bg-gradient-to-r ${shade.primaryGradient} hover:brightness-110 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-3 shadow-lg ${shade.primaryShadow} transition-all active:scale-[0.99] cursor-pointer`}
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                />
              </svg>
              <span>{signingIn ? 'Jumping in...' : 'Continue with Google'}</span>
            </button>

            {authError && (
              <p className="text-xs text-rose-500 dark:text-rose-300 leading-snug">
                {authError}
              </p>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Instant User ID + Gmail friend search · Live HD calls</span>
            </div>
          </div>

          <div id="features" className="pt-6 border-t border-slate-300/60 dark:border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Zap className="w-4 h-4 text-sky-500" />
                <span>Quick Chat</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                One-tap shortcuts &amp; voice notes
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <PhoneCall className="w-4 h-4 text-emerald-500" />
                <span>Online Calls</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Live voice &amp; video calls
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Camera className="w-4 h-4 text-amber-500" />
                <span>Flash Snaps</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Vanish right after viewing
              </p>
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                <Clock className="w-4 h-4 text-violet-500" />
                <span>24h Stories</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-300 mt-1">
                Temporary photo updates
              </p>
            </div>
          </div>
        </section>

        {/* Right column: Vibrant Color-Shaded Preview Card */}
        <section className="lg:col-span-6">
          <div className={`border rounded-3xl p-5 shadow-xl shadow-indigo-950/10 ${shade.cardBg}`}>
            <div className="flex items-center gap-4 pb-4 border-b border-slate-200/70 dark:border-white/10">
              <div className="flex flex-col items-center gap-1.5">
                <div className={`p-[2.5px] rounded-full bg-gradient-to-tr ${shade.ringGradient}`}>
                  <img
                    src={GENERATED_SHOWCASE_ASSETS.avatarMaya}
                    alt="Maya Lin"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-[#1E2944]"
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Maya</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <div className={`p-[2.5px] rounded-full bg-gradient-to-tr ${shade.ringGradient}`}>
                  <img
                    src={GENERATED_SHOWCASE_ASSETS.avatarLeo}
                    alt="Leo Vance"
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-full object-cover border-2 border-white dark:border-[#1E2944]"
                  />
                </div>
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">Leo</span>
              </div>
              <div className="ml-auto text-right">
                <p className="text-xs font-bold text-slate-900 dark:text-white">Live 24h Stories</p>
                <p className={`text-[11px] font-semibold tabular-nums ${shade.accentText}`}>
                  Disappear after 24h
                </p>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-4">
              <div className="relative rounded-2xl overflow-hidden aspect-[9/12] bg-indigo-950">
                <img
                  src={GENERATED_SHOWCASE_ASSETS.storyCafe}
                  alt="Morning matcha story preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30" />
                <div className="absolute top-3 left-3 right-3 flex gap-1">
                  <div className="h-1 flex-1 rounded-full bg-white" />
                  <div className="h-1 flex-1 rounded-full bg-white/40" />
                </div>
                <div className="absolute bottom-3 left-3 right-3 text-white">
                  <p className="text-xs font-semibold text-amber-300">Maya Lin · 2h ago</p>
                  <p className="text-sm font-medium mt-0.5">Matcha run before studio ✨</p>
                </div>
              </div>

              <div className={`flex flex-col justify-between rounded-2xl p-4 border ${shade.subtleCardBg}`}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-300">
                    <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                      Maya Lin
                    </span>
                    <span className="font-mono tabular-nums text-amber-600 dark:text-amber-300">
                      14d streak
                    </span>
                  </div>

                  <div className={`border rounded-2xl rounded-tl-sm px-3.5 py-2.5 text-xs text-slate-800 dark:text-slate-100 shadow-2xs ${shade.cardBg}`}>
                    Rooftop sunset at 6? 🌅✨
                  </div>

                  <div className={`ml-auto max-w-[85%] bg-gradient-to-r ${shade.primaryGradient} text-white rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs shadow-sm`}>
                    <p>Omw! Calling you in 2 mins</p>
                    <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-white/85 tabular-nums">
                      <span>10:32</span>
                      <CheckCheck className="w-3 h-3" />
                    </div>
                  </div>

                  <div className="bg-amber-500/15 border border-amber-400/40 rounded-2xl px-3.5 py-2.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-sm bg-gradient-to-tr from-amber-400 to-orange-500" />
                      <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                        New Snap · 6s
                      </span>
                    </div>
                    <span className={`text-[11px] font-semibold ${shade.accentText}`}>
                      Tap to open
                    </span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center gap-2">
                  <span className="text-[11px] text-slate-500 dark:text-slate-300 truncate">
                    Color shade: {shade.label} · HD Voice &amp; Video
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
