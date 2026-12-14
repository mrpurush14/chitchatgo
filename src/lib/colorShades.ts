export type ColorShadeId = 'ocean' | 'lavender' | 'emerald' | 'sunset';

export interface ColorShadeTheme {
  id: ColorShadeId;
  label: string;
  swatch: string;
  appCanvas: string;
  railBg: string;
  sidebarBg: string;
  stripBg: string;
  cardBg: string;
  subtleCardBg: string;
  inputBg: string;
  segmentedBg: string;
  primaryGradient: string;
  primaryShadow: string;
  accentText: string;
  selectedRowBg: string;
  hoverRowBg: string;
  ringGradient: string;
  orbTop: string;
  orbBottom: string;
}

export const COLOR_SHADE_THEMES: Record<ColorShadeId, ColorShadeTheme> = {
  ocean: {
    id: 'ocean',
    label: 'Ocean Sky',
    swatch: 'from-sky-400 via-blue-500 to-teal-400',
    appCanvas:
      'bg-gradient-to-br from-[#EAF3FF] via-[#EEF0FF] to-[#E6FAF5] dark:from-[#162038] dark:via-[#1B2242] dark:to-[#132C33]',
    railBg:
      'bg-gradient-to-b from-[#F4F8FF]/95 via-[#F3F4FF]/95 to-[#EEFCF8]/95 dark:from-[#1B2540]/95 dark:to-[#152836]/95 border-indigo-200/70 dark:border-indigo-700/40',
    sidebarBg:
      'bg-gradient-to-b from-[#F5F9FF] via-[#F4F5FF] to-[#EFFCF8] dark:from-[#18223A] dark:via-[#1B223D] dark:to-[#142934] border-indigo-200/70 dark:border-indigo-700/40',
    stripBg:
      'bg-gradient-to-r from-sky-100/70 via-indigo-100/55 to-teal-100/70 dark:from-sky-900/30 dark:via-indigo-900/25 dark:to-teal-900/30 border-indigo-200/60 dark:border-indigo-700/40',
    cardBg:
      'bg-white/88 dark:bg-[#1E2944]/88 backdrop-blur-md border-indigo-200/75 dark:border-indigo-600/35',
    subtleCardBg:
      'bg-sky-50/85 dark:bg-[#172139]/90 border-sky-200/75 dark:border-indigo-700/40',
    inputBg:
      'bg-white/90 dark:bg-[#161F36] border-indigo-200/80 dark:border-indigo-700/50 focus:border-blue-500',
    segmentedBg:
      'bg-indigo-100/70 dark:bg-[#141C30]',
    primaryGradient: 'from-sky-500 via-blue-600 to-indigo-600',
    primaryShadow: 'shadow-blue-500/25',
    accentText: 'text-blue-600 dark:text-sky-300',
    selectedRowBg:
      'bg-gradient-to-r from-sky-500/15 via-indigo-500/12 to-teal-400/10 dark:from-sky-500/25 dark:via-indigo-500/20',
    hoverRowBg: 'hover:bg-sky-100/55 dark:hover:bg-indigo-900/30',
    ringGradient: 'from-sky-500 via-indigo-500 to-teal-400',
    orbTop: 'bg-sky-400/25 dark:bg-sky-500/20',
    orbBottom: 'bg-teal-400/25 dark:bg-teal-500/20',
  },
  lavender: {
    id: 'lavender',
    label: 'Lavender Berry',
    swatch: 'from-violet-500 via-purple-500 to-pink-500',
    appCanvas:
      'bg-gradient-to-br from-[#F3ECFF] via-[#FCEEF8] to-[#EEF2FF] dark:from-[#22183B] dark:via-[#2C1A36] dark:to-[#1B1D3D]',
    railBg:
      'bg-gradient-to-b from-[#F8F3FF]/95 via-[#FDF3FA]/95 to-[#F4F6FF]/95 dark:from-[#261B40]/95 dark:to-[#221A3B]/95 border-violet-200/70 dark:border-violet-700/40',
    sidebarBg:
      'bg-gradient-to-b from-[#F8F4FF] via-[#FCF3F9] to-[#F3F5FF] dark:from-[#23193C] dark:via-[#281A38] dark:to-[#1E1F3D] border-violet-200/70 dark:border-violet-700/40',
    stripBg:
      'bg-gradient-to-r from-violet-100/75 via-fuchsia-100/60 to-indigo-100/75 dark:from-violet-900/30 dark:via-fuchsia-900/25 dark:to-indigo-900/30 border-violet-200/60 dark:border-violet-700/40',
    cardBg:
      'bg-white/88 dark:bg-[#291E45]/88 backdrop-blur-md border-violet-200/75 dark:border-violet-600/35',
    subtleCardBg:
      'bg-violet-50/85 dark:bg-[#211738]/90 border-violet-200/75 dark:border-violet-700/40',
    inputBg:
      'bg-white/90 dark:bg-[#1D1533] border-violet-200/80 dark:border-violet-700/50 focus:border-violet-500',
    segmentedBg:
      'bg-violet-100/70 dark:bg-[#1B1330]',
    primaryGradient: 'from-violet-600 via-purple-600 to-fuchsia-500',
    primaryShadow: 'shadow-violet-500/25',
    accentText: 'text-violet-600 dark:text-violet-300',
    selectedRowBg:
      'bg-gradient-to-r from-violet-500/15 via-fuchsia-500/12 to-indigo-400/10 dark:from-violet-500/25 dark:via-fuchsia-500/20',
    hoverRowBg: 'hover:bg-violet-100/55 dark:hover:bg-violet-900/30',
    ringGradient: 'from-violet-500 via-fuchsia-500 to-amber-400',
    orbTop: 'bg-violet-400/25 dark:bg-violet-500/20',
    orbBottom: 'bg-pink-400/25 dark:bg-fuchsia-500/20',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald Mint',
    swatch: 'from-emerald-400 via-teal-500 to-cyan-500',
    appCanvas:
      'bg-gradient-to-br from-[#E8FCF3] via-[#ECFAFC] to-[#EFF7FF] dark:from-[#122B26] dark:via-[#132930] dark:to-[#152236]',
    railBg:
      'bg-gradient-to-b from-[#F2FDF8]/95 via-[#F0FBFC]/95 to-[#F3F8FF]/95 dark:from-[#15302A]/95 dark:to-[#162833]/95 border-teal-200/70 dark:border-teal-700/40',
    sidebarBg:
      'bg-gradient-to-b from-[#F1FDF7] via-[#EFFBFC] to-[#F2F7FF] dark:from-[#142D28] dark:via-[#152B31] dark:to-[#162436] border-teal-200/70 dark:border-teal-700/40',
    stripBg:
      'bg-gradient-to-r from-emerald-100/75 via-teal-100/65 to-cyan-100/75 dark:from-emerald-900/30 dark:via-teal-900/25 dark:to-cyan-900/30 border-teal-200/60 dark:border-teal-700/40',
    cardBg:
      'bg-white/88 dark:bg-[#193530]/88 backdrop-blur-md border-teal-200/75 dark:border-teal-600/35',
    subtleCardBg:
      'bg-emerald-50/85 dark:bg-[#132925]/90 border-teal-200/75 dark:border-teal-700/40',
    inputBg:
      'bg-white/90 dark:bg-[#122623] border-teal-200/80 dark:border-teal-700/50 focus:border-teal-500',
    segmentedBg:
      'bg-teal-100/70 dark:bg-[#102421]',
    primaryGradient: 'from-emerald-500 via-teal-600 to-cyan-600',
    primaryShadow: 'shadow-teal-500/25',
    accentText: 'text-teal-600 dark:text-teal-300',
    selectedRowBg:
      'bg-gradient-to-r from-emerald-500/15 via-teal-500/12 to-cyan-400/10 dark:from-emerald-500/25 dark:via-teal-500/20',
    hoverRowBg: 'hover:bg-teal-100/55 dark:hover:bg-teal-900/30',
    ringGradient: 'from-emerald-500 via-teal-400 to-sky-500',
    orbTop: 'bg-emerald-400/25 dark:bg-emerald-500/20',
    orbBottom: 'bg-cyan-400/25 dark:bg-cyan-500/20',
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset Coral',
    swatch: 'from-amber-400 via-orange-500 to-rose-500',
    appCanvas:
      'bg-gradient-to-br from-[#FFF4EB] via-[#FFF0F4] to-[#FFF9E8] dark:from-[#331E18] dark:via-[#331A26] dark:to-[#2C2418]',
    railBg:
      'bg-gradient-to-b from-[#FFF8F2]/95 via-[#FFF5F8]/95 to-[#FFFDF2]/95 dark:from-[#36201A]/95 dark:to-[#331D27]/95 border-orange-200/70 dark:border-orange-700/40',
    sidebarBg:
      'bg-gradient-to-b from-[#FFF7F0] via-[#FFF4F7] to-[#FFFBEF] dark:from-[#321E18] dark:via-[#311B25] dark:to-[#2B2217] border-orange-200/70 dark:border-orange-700/40',
    stripBg:
      'bg-gradient-to-r from-amber-100/75 via-orange-100/65 to-rose-100/75 dark:from-amber-900/30 dark:via-orange-900/25 dark:to-rose-900/30 border-orange-200/60 dark:border-orange-700/40',
    cardBg:
      'bg-white/88 dark:bg-[#3A231E]/88 backdrop-blur-md border-orange-200/75 dark:border-orange-600/35',
    subtleCardBg:
      'bg-orange-50/85 dark:bg-[#2E1B16]/90 border-orange-200/75 dark:border-orange-700/40',
    inputBg:
      'bg-white/90 dark:bg-[#2A1914] border-orange-200/80 dark:border-orange-700/50 focus:border-orange-500',
    segmentedBg:
      'bg-orange-100/70 dark:bg-[#261612]',
    primaryGradient: 'from-amber-500 via-orange-500 to-rose-500',
    primaryShadow: 'shadow-orange-500/25',
    accentText: 'text-orange-600 dark:text-amber-300',
    selectedRowBg:
      'bg-gradient-to-r from-amber-500/15 via-orange-500/12 to-rose-400/10 dark:from-amber-500/25 dark:via-orange-500/20',
    hoverRowBg: 'hover:bg-orange-100/55 dark:hover:bg-orange-900/30',
    ringGradient: 'from-amber-400 via-orange-500 to-rose-500',
    orbTop: 'bg-amber-400/25 dark:bg-amber-500/20',
    orbBottom: 'bg-rose-400/25 dark:bg-rose-500/20',
  },
};

export const COLOR_SHADE_LIST = Object.values(COLOR_SHADE_THEMES);
