import React, { useId } from 'react';
import {
  Droplets,
  Gamepad2,
  HeartPulse,
  Monitor,
  Smartphone,
  Ticket,
  Wallet,
  Wifi,
  Zap,
} from 'lucide-react';

export function PayGoLogo({
  size = 'md',
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const metalGradId = `paygo-metal-${uid}`;
  const swooshGradId = `paygo-swoosh-${uid}`;
  const glowId = `paygo-glow-${uid}`;

  const dims =
    size === 'sm'
      ? { w: 108, h: 26, cls: 'h-[26px] w-[108px]' }
      : size === 'lg'
      ? { w: 165, h: 40, cls: 'h-10 w-[165px]' }
      : { w: 132, h: 32, cls: 'h-8 w-[132px]' };

  return (
    <svg
      width={dims.w}
      height={dims.h}
      viewBox="0 0 248 60"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="PAY-GO"
      className={`${dims.cls} shrink-0 select-none bg-transparent ${className}`}
    >
      <defs>
        <linearGradient id={metalGradId} x1="18" y1="12" x2="236" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#E5E9EF" />
          <stop offset="38%" stopColor="#FFFFFF" />
          <stop offset="68%" stopColor="#CBD5E1" />
          <stop offset="100%" stopColor="#FFFFFF" />
        </linearGradient>
        <linearGradient id={swooshGradId} x1="8" y1="22" x2="178" y2="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#93E2FF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={glowId} x="-15%" y="-25%" width="130%" height="150%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Subtle orbital arc behind wordmark (transparent backdrop) */}
      <path
        d="M52 44C84 55 138 52 174 37"
        stroke={`url(#${swooshGradId})`}
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.45"
      />

      {/* Sweeping light arc cradling the P as in the brand video */}
      <path
        d="M11 24C10 41 25 51 54 49C69 48 82 44 92 39"
        stroke={`url(#${swooshGradId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        filter={`url(#${glowId})`}
      />

      {/* PAY-GO futuristic sliced geometric wordmark */}
      <g fill={`url(#${metalGradId})`}>
        {/* P (clean left stem with futuristic top bowl slice) */}
        <path d="M21 21.5H28.5V46H21V21.5Z" />
        <path d="M21 14H43.5C48.8 14 52 17.1 52 22.2V25.3C52 30.4 48.8 33.5 43.5 33.5H31V27.6H42.2C43.9 27.6 44.8 26.8 44.8 25.1V22.4C44.8 20.7 43.9 19.9 42.2 19.9H21V14Z" />

        {/* A (flat-apex geometric A with crisp crossbar) */}
        <path d="M56 46L69.2 14H79.6L92.8 46H84.8L76.1 23.2H72.7L64 46H56Z" />
        <path d="M66.5 34.2H82.3L84.2 39.6H64.6L66.5 34.2Z" />

        {/* Y (sharp angular Y) */}
        <path d="M94.5 14H103.3L112.5 28.4L121.7 14H130.5L116.4 34.6V46H108.6V34.6L94.5 14Z" />

        {/* Dash */}
        <path d="M133.5 27.2H148.5V33H133.5V27.2Z" />

        {/* G (geometric C-loop + sharp horizontal inward bar) */}
        <path d="M161.5 14H186.5V20.1H163.2C161.5 20.1 160.7 20.9 160.7 22.6V37.4C160.7 39.1 161.5 39.9 163.2 39.9H179.4C180.7 39.9 181.4 39.2 181.4 37.9V33.1H171.6V27.4H188.5V38.6C188.5 43.3 185.6 46 180.8 46H161.2C156.2 46 153.2 43 153.2 38V22C153.2 17 156.2 14 161.5 14Z" />

        {/* O (matching rounded-rect geometric loop) */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M203.5 14H223.5C228.6 14 231.5 16.9 231.5 22V38C231.5 43.1 228.6 46 223.5 46H203.5C198.4 46 195.5 43.1 195.5 38V22C195.5 16.9 198.4 14 203.5 14ZM205.2 20.1C203.7 20.1 203 20.8 203 22.3V37.7C203 39.2 203.7 39.9 205.2 39.9H221.8C223.3 39.9 224 39.2 224 37.7V22.3C224 20.8 223.3 20.1 221.8 20.1H205.2Z"
        />
      </g>
    </svg>
  );
}

export function hexToPastelGradient(hex: string): string {
  // Creates a refined dark-theme pastel-tinted gradient derived from the service accent color
  const clean = hex.startsWith('#') ? hex : '#00B2FF';
  return `linear-gradient(135deg, ${clean}38 0%, ${clean}18 55%, #232A2E 100%)`;
}

export function ServiceIconTile({
  iconKey,
  imageUrl,
  accentColor,
  name,
  size = 'md',
}: {
  iconKey: string;
  imageUrl?: string;
  accentColor: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim =
    size === 'sm'
      ? 'w-11 h-11 rounded-xl text-xs'
      : size === 'lg'
      ? 'w-16 h-16 rounded-2xl text-base'
      : 'w-13 h-13 rounded-xl text-sm';

  if (imageUrl) {
    const darkContainKeys = new Set(['mlbb', 'ff']);
    const lightContainKeys = new Set(['pln', 'pdam', 'bpjs', 'linkaja', 'wifi', 'spotify']);
    const isDarkContain = darkContainKeys.has(iconKey);
    const isLightContain = lightContainKeys.has(iconKey);

    return (
      <div
        className={`${dim} overflow-hidden shrink-0 border border-white/10 shadow-md ${
          isDarkContain
            ? 'bg-black p-1'
            : isLightContain
            ? 'bg-white p-1'
            : 'bg-[#1E2427]'
        }`}
      >
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className={`w-full h-full ${
            isDarkContain || isLightContain ? 'object-contain' : 'object-cover'
          }`}
        />
      </div>
    );
  }

  // Crisp operator & brand SVG/typographic tiles
  const renderMark = () => {
    switch (iconKey) {
      case 'xl':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1.5">
            <svg viewBox="0 0 64 48" className="w-full h-full" aria-hidden="true">
              <path d="M4 12H19L27 23L19 35H4L14 23L4 12Z" fill="#003DA5" />
              <path d="M18 35L26 24L35 37H21L18 35Z" fill="#003DA5" />
              <path d="M37 4C30 9 28 20 35 28L36 37H56C59 37 60 33 57 30H42V8C42 4 39 3 37 4Z" fill="#00B18F" />
            </svg>
          </div>
        );
      case 'telkomsel':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1.5">
            <svg viewBox="0 0 48 56" className="w-full h-full" aria-hidden="true">
              <defs>
                <linearGradient id="tsel-grad" x1="8" y1="50" x2="38" y2="8" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FF9800" />
                  <stop offset="45%" stopColor="#FF0025" />
                  <stop offset="100%" stopColor="#B8001F" />
                </linearGradient>
              </defs>
              <path d="M22 3C26 11 40 16 40 29C40 40 28 48 21 53C19 46 8 39 8 27C8 17 19 11 22 3Z" fill="url(#tsel-grad)" />
              <path d="M15 19H24C25.5 19 26.5 20 26.5 21.5V37H22.5V23H15V19ZM27.5 19H34V23H27.5V19Z" fill="#FFFFFF" />
            </svg>
          </div>
        );
      case 'indosat':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1">
            <div className="w-full h-full rounded-lg bg-[#FFD500] flex flex-col items-center justify-center px-0.5 leading-none shadow-inner">
              <span className="font-display font-extrabold text-[#18181B] text-[9px] tracking-tight">
                indosat
              </span>
              <span className="mt-0.5 px-1 py-0.5 rounded-full bg-[#ED1C24] text-white font-display font-bold text-[7px] tracking-tight">
                ooredoo
              </span>
            </div>
          </div>
        );
      case 'smartfren':
        return (
          <div className="w-full h-full bg-[#EE0064] flex items-center justify-center px-1">
            <span className="font-display font-extrabold text-white tracking-tight text-[8.5px] leading-none">
              smartfren.
            </span>
          </div>
        );
      case 'tri':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1.5">
            <svg viewBox="0 0 48 56" className="w-full h-full" aria-hidden="true">
              <path
                d="M12 16C18 8 34 8 34 18C34 24 27 27 21 28C30 29 38 34 38 42C38 50 22 54 14 48C9 44 10 36 16 36C21 36 22 42 18 44C23 47 31 45 31 40C31 35 23 32 16 32V25C22 25 27 22 27 18C27 14 20 14 16 18L12 16Z"
                fill="none"
                stroke="#111827"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        );
      case 'axis':
        return (
          <div className="w-full h-full bg-[#5B228D] flex items-center justify-center p-1.5">
            <div className="bg-white rounded-full px-1.5 py-1 flex items-center justify-center">
              <span className="font-display font-extrabold text-[#5B228D] tracking-tight text-[9px] leading-none">
                AXIS
              </span>
            </div>
          </div>
        );
      case 'byu':
        return (
          <div className="w-full h-full bg-[#00B2FF] flex items-center justify-center">
            <span className="font-display font-extrabold text-white tracking-tight text-xs">
              by.U
            </span>
          </div>
        );
      case 'dana':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1">
            <div className="flex flex-col items-center justify-center gap-0.5">
              <div className="w-6 h-6 rounded-full bg-[#118EEA] flex items-center justify-center">
                <div className="w-3.5 h-2 rounded-xs bg-white" />
              </div>
              <span className="font-display font-extrabold text-[#118EEA] text-[8px] leading-none tracking-wide">
                DANA
              </span>
            </div>
          </div>
        );
      case 'ovo':
        return (
          <div className="w-full h-full bg-[#5B21B6] flex items-center justify-center">
            <span className="font-display font-extrabold text-white tracking-tight text-xs">
              OVO
            </span>
          </div>
        );
      case 'gopay':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1">
            <div className="flex flex-col items-center justify-center gap-0.5">
              <div className="w-6 h-6 rounded-full bg-[#00AED6] flex items-center justify-center">
                <Wallet className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="font-display font-extrabold text-[#111827] text-[8px] leading-none lowercase">
                gopay
              </span>
            </div>
          </div>
        );
      case 'shopeepay':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-1">
            <div className="flex flex-col items-center justify-center gap-0.5">
              <div className="w-6 h-5 rounded-md bg-[#EE4D2D] flex items-center justify-center text-white font-display font-extrabold text-[10px]">
                S
              </div>
              <span className="font-display font-bold text-[#EE4D2D] text-[7px] leading-none tracking-tight">
                ShopeePay
              </span>
            </div>
          </div>
        );
      case 'capcut':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-2">
            <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
              <path
                d="M10 14C10 11.8 11.8 10 14 10H29C31.2 10 33 11.8 33 14V16L40 12V18L29 24L40 30V36L33 32V34C33 36.2 31.2 38 29 38H14C11.8 38 10 36.2 10 34V29L21 24L10 19V14ZM15 15L25 19.8L29 17.8V15H15ZM15 33H29V30.2L25 28.2L15 33Z"
                fill="#111827"
              />
            </svg>
          </div>
        );
      case 'youtube':
        return (
          <div className="w-full h-full bg-white flex flex-col items-center justify-center p-1 gap-0.5">
            <div className="w-7 h-5 rounded-md bg-[#FF0000] flex items-center justify-center">
              <div className="w-0 h-0 border-t-[4px] border-t-transparent border-b-[4px] border-b-transparent border-l-[7px] border-l-white ml-0.5" />
            </div>
            <span className="font-display font-extrabold text-[#111827] text-[7.5px] leading-none tracking-tight">
              Premium
            </span>
          </div>
        );
      case 'chatgpt':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center p-2">
            <svg viewBox="0 0 48 48" className="w-full h-full" aria-hidden="true">
              <circle cx="24" cy="24" r="16" fill="none" stroke="#111827" strokeWidth="3.2" strokeDasharray="14 4" />
              <polygon points="24,13 33.5,18.5 33.5,29.5 24,35 14.5,29.5 14.5,18.5" fill="none" stroke="#111827" strokeWidth="3" />
              <circle cx="24" cy="24" r="5.5" fill="none" stroke="#111827" strokeWidth="2.8" />
            </svg>
          </div>
        );
      case 'canva':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #00C4CC 0%, #5A32FA 65%, #7D2AE8 100%)' }}
          >
            <span className="font-display italic font-extrabold text-white text-[11px] tracking-tight">
              Canva
            </span>
          </div>
        );
      case 'pln':
        return (
          <div className="w-full h-full bg-[#FEF08A] flex items-center justify-center">
            <Zap className="w-5 h-5 text-[#CA8A04]" />
          </div>
        );
      case 'pdam':
        return (
          <div className="w-full h-full bg-[#0284C7] flex items-center justify-center">
            <Droplets className="w-5 h-5 text-white" />
          </div>
        );
      case 'bpjs':
        return (
          <div className="w-full h-full bg-[#16A34A] flex items-center justify-center">
            <HeartPulse className="w-5 h-5 text-white" />
          </div>
        );
      case 'mlbb':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #1D4ED8, #0284C7)' }}
          >
            <span className="font-display font-extrabold text-white text-[11px]">
              MLBB
            </span>
          </div>
        );
      case 'ff':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #D97706, #991B1B)' }}
          >
            <span className="font-display font-extrabold text-white text-xs">
              FF
            </span>
          </div>
        );
      case 'pubg':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #374151, #111827)' }}
          >
            <span className="font-display font-extrabold text-[#FBBF24] text-[10px]">
              PUBG
            </span>
          </div>
        );
      case 'hok':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #E11D48, #881337)' }}
          >
            <span className="font-display font-extrabold text-[#FDE047] text-[10px]">
              HOK
            </span>
          </div>
        );
      case 'genshin':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #6D28D9, #312E81)' }}
          >
            <span className="font-display font-extrabold text-white text-[10px]">
              GI
            </span>
          </div>
        );
      case 'valorant':
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: 'linear-gradient(135deg, #DC2626, #7F1D1D)' }}
          >
            <span className="font-display font-extrabold text-white text-xs">
              VAL
            </span>
          </div>
        );
      case 'roblox':
        return (
          <div className="w-full h-full bg-[#18181B] flex items-center justify-center border border-white/15">
            <span className="font-display font-extrabold text-white text-[10px]">
              RBX
            </span>
          </div>
        );
      case 'steam':
        return (
          <div className="w-full h-full bg-[#1E293B] flex items-center justify-center">
            <Monitor className="w-5 h-5 text-[#38BDF8]" />
          </div>
        );
      case 'gplay':
        return (
          <div className="w-full h-full bg-white flex items-center justify-center">
            <Ticket className="w-5 h-5 text-[#0D9488]" />
          </div>
        );
      default:
        return (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ backgroundColor: accentColor }}
          >
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
        );
    }
  };

  return (
    <div className={`${dim} overflow-hidden shrink-0 border border-white/10 shadow-md`}>
      {renderMark()}
    </div>
  );
}

export function CategoryIconCircle({
  iconKey,
  color,
}: {
  iconKey: string;
  color: string;
}) {
  const Icon =
    iconKey === 'gamepad'
      ? Gamepad2
      : iconKey === 'smartphone'
      ? Smartphone
      : iconKey === 'monitor'
      ? Monitor
      : iconKey === 'ticket'
      ? Ticket
      : iconKey === 'wallet'
      ? Wallet
      : iconKey === 'signal'
      ? Wifi
      : Zap;

  return (
    <span
      className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
      style={{ backgroundColor: `${color}22`, color }}
    >
      <Icon className="w-3.5 h-3.5" />
    </span>
  );
}
