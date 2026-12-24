import type { SVGProps } from "react";

export type PlatformId =
  | "youtube"
  | "jiohotstar"
  | "jiocinema"
  | "starsports"
  | "sonyliv"
  | "fancode"
  | "ddsports"
  | "prasarbharati"
  | "bwftv"
  | "olympicchannel"
  | "nrai"
  | "aiff"
  | "afi"
  | "chessbase"
  | "sai"
  | "bookmyshow"
  | "district"
  | "townscript"
  | "indiarunning"
  | "official";

type SvgProps = SVGProps<SVGSVGElement>;

export function GoogleCalendarLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2.5" y="3" width="19" height="18.5" rx="3.2" fill="#FFFFFF" />
      <path d="M2.5 6.2A3.2 3.2 0 0 1 5.7 3h12.6a3.2 3.2 0 0 1 3.2 3.2v1.3H2.5V6.2Z" fill="#4285F4" />
      <path d="M18.3 21.5h-12.6a3.2 3.2 0 0 1-3.2-3.2v-1.8h19v1.8a3.2 3.2 0 0 1-3.2 3.2Z" fill="#34A853" />
      <path d="M21.5 7.5h-3v10.8h3V7.5Z" fill="#FBBC05" />
      <path d="M18.5 16.5l3 5-5 0z" fill="#EA4335" />
      <rect x="6" y="8.2" width="12" height="9" rx="1.2" fill="#FFFFFF" />
      <text x="12" y="15.2" textAnchor="middle" fontSize="8" fontWeight="800" fill="#1A73E8" fontFamily="system-ui, sans-serif">
        31
      </text>
    </svg>
  );
}

export function GoogleMapsLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <path
        d="M12 2.2c-4.2 0-7.5 3.3-7.5 7.4 0 5.3 6.2 11.4 7.1 12.2.23.22.58.22.81 0 .9-.8 7.09-6.9 7.09-12.2 0-4.1-3.3-7.4-7.5-7.4Z"
        fill="#EA4335"
      />
      <path d="M12 2.2c-2.6 0-4.9 1.3-6.2 3.3l6.2 5.1V2.2Z" fill="#1A73E8" />
      <path d="M12 2.2v8.4l6.2-5.1A7.44 7.44 0 0 0 12 2.2Z" fill="#4285F4" />
      <path d="M5.8 5.5A7.35 7.35 0 0 0 4.5 9.6c0 2.5 1.3 5 3.1 7.2L12 10.6 5.8 5.5Z" fill="#FBBC04" />
      <path d="M12 10.6l-4.4 6.2c1.8 2.1 3.7 4 4.4 4.7.8-.7 7.5-7.4 7.5-11.9 0-1.5-.4-2.9-1.3-4.1L12 10.6Z" fill="#34A853" />
      <circle cx="12" cy="9.6" r="3" fill="#FFFFFF" />
    </svg>
  );
}

export function WhatsAppLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="10.2" fill="#25D366" />
      <path
        d="M7.5 16.9l.8-2.9a5.2 5.2 0 1 1 2 2l-2.8.9Z"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <path
        d="M10.4 9.7c-.2-.4-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.4-.2.3-.9.9-.9 2.2s.9 2.6 1 2.7c.2.2 1.8 2.8 4.4 3.8 2.1.8 2.5.6 3 .6s1.4-.6 1.6-1.1.2-1 .1-1.1c-.1-.1-.3-.2-.6-.3l-1.4-.7c-.2-.1-.4-.1-.6.2-.2.3-.7.8-.8 1-.1.1-.3.2-.6 0-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.6c.1-.2.2-.3.3-.5s0-.4-.1-.5l-.7-1.6Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function XLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5" fill="#111827" />
      <path
        d="M16.9 6.2h2.1l-4.6 5.3 5.4 6.3h-4.2l-3.3-4.3-3.8 4.3H6.4l4.9-5.7-5.1-5.9h4.3l3 3.9 3.4-3.9Zm-.7 10.4h1.2L9.9 7.3H8.6l7.6 9.3Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function YouTubeLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="1.8" y="4.8" width="20.4" height="14.4" rx="4.4" fill="#FF0000" />
      <polygon points="10,8.7 16.4,12 10,15.3" fill="#FFFFFF" />
    </svg>
  );
}

export function JioHotstarLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="mi-jh-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F4C81" />
          <stop offset="55%" stopColor="#6B21A8" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="url(#mi-jh-g)" />
      <path d="M12 5.2l1.6 4.4 4.6.3-3.5 2.9 1.2 4.5-3.9-2.5-3.9 2.5 1.2-4.5-3.5-2.9 4.6-.3L12 5.2Z" fill="#FDE047" />
    </svg>
  );
}

export function JioCinemaLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#D9008D" />
      <polygon points="9.5,8 17,12 9.5,16" fill="#FFFFFF" />
    </svg>
  );
}

export function StarSportsLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0B3B8C" />
      <path d="M12 4.8l1.9 4.7 5 .4-3.8 3.2 1.2 4.9-4.3-2.6L7.7 18l1.2-4.9-3.8-3.2 5-.4L12 4.8Z" fill="#FF6B00" />
    </svg>
  );
}

export function SonyLivLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <defs>
        <linearGradient id="mi-sony-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6D28D9" />
          <stop offset="50%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#F97316" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#18182F" />
      <path d="M5.5 14.5C7 9.5 10.5 7 14 7c2.5 0 4.5 1.5 4.5 4s-2.2 4.2-4.5 4.2-3.5-1.2-2.5-3.2" fill="none" stroke="url(#mi-sony-g)" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="17" cy="16" r="2" fill="#34D399" />
    </svg>
  );
}

export function FanCodeLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#FF5000" />
      <path d="M7.5 7h9v2.6h-6.2v2.1h5v2.4h-5V18H7.5V7Z" fill="#FFFFFF" />
    </svg>
  );
}

export function DdSportsLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#EA580C" />
      <ellipse cx="10.2" cy="12" rx="4.2" ry="5.5" fill="none" stroke="#FFFFFF" strokeWidth="2" />
      <ellipse cx="13.8" cy="12" rx="4.2" ry="5.5" fill="none" stroke="#FDE68A" strokeWidth="1.8" />
    </svg>
  );
}

export function PrasarBhartiLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0F766E" />
      <path d="M6.5 13c2-3.5 4.2-3.5 5.5 0s3.5 3.5 5.5 0" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="12" cy="7.5" r="1.8" fill="#FBBF24" />
    </svg>
  );
}

export function BwfTvLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#B91C1C" />
      <path d="M7 16.5l7.2-7.2m-3.6 9l5.7-5.7m-7.5 1.8l3.5-8.5 5 5-8.5 3.5Z" stroke="#FFFFFF" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function OlympicChannelLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0F172A" />
      <circle cx="7.4" cy="10.4" r="2.2" fill="none" stroke="#0081C8" strokeWidth="1.4" />
      <circle cx="12" cy="10.4" r="2.2" fill="none" stroke="#FFFFFF" strokeWidth="1.4" />
      <circle cx="16.6" cy="10.4" r="2.2" fill="none" stroke="#EE334E" strokeWidth="1.4" />
      <circle cx="9.7" cy="13.2" r="2.2" fill="none" stroke="#FCB131" strokeWidth="1.4" />
      <circle cx="14.3" cy="13.2" r="2.2" fill="none" stroke="#00A651" strokeWidth="1.4" />
    </svg>
  );
}

export function BookMyShowLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#DC2626" />
      <path d="M6.5 8.5h11v2.2a1.4 1.4 0 0 0 0 2.6v2.2h-11v-2.2a1.4 1.4 0 0 0 0-2.6V8.5Z" fill="#FFFFFF" />
      <text x="12" y="13.9" textAnchor="middle" fontSize="5.2" fontWeight="900" fill="#DC2626" fontFamily="system-ui, sans-serif">
        MY
      </text>
    </svg>
  );
}

export function DistrictLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#4C1D95" />
      <rect x="7" y="7" width="10" height="10" rx="2.5" stroke="#C4B5FD" strokeWidth="2.2" fill="none" />
      <circle cx="12" cy="12" r="2" fill="#FDE047" />
    </svg>
  );
}

export function TownscriptLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#EA580C" />
      <path d="M6.5 8h11v2.4h-4.2V17h-2.6v-6.6H6.5V8Z" fill="#FFFFFF" />
    </svg>
  );
}

export function IndiaRunningLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#059669" />
      <circle cx="14.5" cy="7" r="1.7" fill="#FFFFFF" />
      <path d="M8 16l3.2-3.5 2.4-2.2 2.4 1.5M11.2 12.5l1.3 4.5-2.2 1" stroke="#FFFFFF" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function OfficialPortalLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1D4ED8" />
      <circle cx="12" cy="12" r="6" stroke="#FFFFFF" strokeWidth="1.6" fill="none" />
      <ellipse cx="12" cy="12" rx="2.8" ry="6" stroke="#93C5FD" strokeWidth="1.4" fill="none" />
      <path d="M6.5 12h11" stroke="#93C5FD" strokeWidth="1.4" />
    </svg>
  );
}

export function IrctcLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1E3A8A" />
      <rect x="7" y="6.2" width="10" height="9.2" rx="2" fill="#FFFFFF" />
      <rect x="8.5" y="7.8" width="7" height="3.6" rx="1" fill="#3B82F6" />
      <circle cx="9.2" cy="13.4" r="1" fill="#1E3A8A" />
      <circle cx="14.8" cy="13.4" r="1" fill="#1E3A8A" />
      <path d="M8.5 17.6h7M7.5 19h9" stroke="#F59E0B" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function GoogleFlightsLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0284C7" />
      <path d="M17.8 6.4l-2.3 1.4-5.4-1.6-1.3 1.2 4.1 2.4-2.6 2.5-2.1-.4-.9.9 1.9 1.6 1.6 1.9.9-.9-.4-2.1 2.5-2.6 2.4 4.1 1.2-1.3-1.6-5.4 1.4-2.3-.4-.4Z" fill="#FFFFFF" />
    </svg>
  );
}

export function GoogleHotelsLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#7C3AED" />
      <path d="M5.5 17V9h1.8v4.5h9.4V11a2 2 0 0 1 2 2v4h-1.8v-1.8H7.3V17H5.5Z" fill="#FFFFFF" />
      <circle cx="9.6" cy="11.2" r="1.4" fill="#FDE047" />
    </svg>
  );
}

export function WeatherLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0369A1" />
      <circle cx="15" cy="9" r="3" fill="#FACC15" />
      <path d="M8.5 17h8a2.8 2.8 0 0 0 .3-5.6A4 4 0 0 0 9 11a3 3 0 0 0-.5 6Z" fill="#FFFFFF" />
    </svg>
  );
}

export function NraiLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#991B1B" />
      <circle cx="12" cy="12" r="6" fill="none" stroke="#FCA5A5" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3" fill="none" stroke="#FFFFFF" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="1.2" fill="#FACC15" />
    </svg>
  );
}

export function AiffLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#1E40AF" />
      <circle cx="12" cy="12" r="5.5" fill="none" stroke="#FFFFFF" strokeWidth="1.7" />
      <polygon points="12,8.5 14.8,10.6 13.7,14 10.3,14 9.2,10.6" fill="#F59E0B" />
    </svg>
  );
}

export function AfiLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0F766E" />
      <path d="M6.5 16c2.5-5.5 6-8 11-8" fill="none" stroke="#5EEAD4" strokeWidth="2" strokeLinecap="round" />
      <path d="M8.5 17.5c2.2-4 5-6 9-6" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15" cy="7" r="1.4" fill="#FACC15" />
    </svg>
  );
}

export function ChessBaseLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#7C2D12" />
      <rect x="6" y="6" width="6" height="6" fill="#FDE68A" />
      <rect x="12" y="12" width="6" height="6" fill="#FDE68A" />
      <rect x="12" y="6" width="6" height="6" fill="#9A3412" />
      <rect x="6" y="12" width="6" height="6" fill="#9A3412" />
    </svg>
  );
}

export function SaiPortalLogo(props: SvgProps) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#EA580C" />
      <circle cx="12" cy="12" r="5.8" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
      <path d="M8.5 12h7M12 8.5v7" stroke="#FDE047" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function PlatformBrandLogo({ id, className = "h-7 w-7" }: { id: PlatformId; className?: string }) {
  switch (id) {
    case "youtube": return <YouTubeLogo className={className} />;
    case "jiohotstar": return <JioHotstarLogo className={className} />;
    case "jiocinema": return <JioCinemaLogo className={className} />;
    case "starsports": return <StarSportsLogo className={className} />;
    case "sonyliv": return <SonyLivLogo className={className} />;
    case "fancode": return <FanCodeLogo className={className} />;
    case "ddsports": return <DdSportsLogo className={className} />;
    case "prasarbharati": return <PrasarBhartiLogo className={className} />;
    case "bwftv": return <BwfTvLogo className={className} />;
    case "olympicchannel": return <OlympicChannelLogo className={className} />;
    case "nrai": return <NraiLogo className={className} />;
    case "aiff": return <AiffLogo className={className} />;
    case "afi": return <AfiLogo className={className} />;
    case "chessbase": return <ChessBaseLogo className={className} />;
    case "sai": return <SaiPortalLogo className={className} />;
    case "bookmyshow": return <BookMyShowLogo className={className} />;
    case "district": return <DistrictLogo className={className} />;
    case "townscript": return <TownscriptLogo className={className} />;
    case "indiarunning": return <IndiaRunningLogo className={className} />;
    default: return <OfficialPortalLogo className={className} />;
  }
}
