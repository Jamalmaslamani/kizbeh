/* eslint-disable @next/next/no-img-element */
"use client";

type Face = { bg: string; eyes: "dots" | "wink" | "happy" | "shades" | "side"; mouth: "smile" | "smirk" | "grin" | "o"; label: string };

export const FACES: Record<string, Face> = {
  wink: { bg: "#FF6B5B", eyes: "wink", mouth: "smirk", label: "الغمّاز" },
  smile: { bg: "#4FC3F7", eyes: "dots", mouth: "smile", label: "المبتسم" },
  cool: { bg: "#FFC857", eyes: "shades", mouth: "grin", label: "الواثق" },
  laugh: { bg: "#7BE0AD", eyes: "happy", mouth: "grin", label: "الضحوك" },
  doubt: { bg: "#C59BFF", eyes: "side", mouth: "smirk", label: "المشكّك" },
  shock: { bg: "#FF9ECF", eyes: "dots", mouth: "o", label: "المصدوم" },
  happy: { bg: "#FFA62B", eyes: "happy", mouth: "smile", label: "المبسوط" },
};
export const FACE_KEYS = Object.keys(FACES);

const N = "#12213F";
function Eyes({ t }: { t: Face["eyes"] }) {
  switch (t) {
    case "wink":
      return (<><circle cx="38" cy="44" r="5" fill={N} /><path d="M55 45 Q62 38 69 45" stroke={N} strokeWidth="4.5" strokeLinecap="round" fill="none" /></>);
    case "happy":
      return (<><path d="M31 46 Q38 38 45 46" stroke={N} strokeWidth="4.5" strokeLinecap="round" fill="none" /><path d="M55 46 Q62 38 69 46" stroke={N} strokeWidth="4.5" strokeLinecap="round" fill="none" /></>);
    case "shades":
      return (<><rect x="27" y="38" width="20" height="12" rx="5" fill={N} /><rect x="53" y="38" width="20" height="12" rx="5" fill={N} /><path d="M47 42 H53" stroke={N} strokeWidth="3" /></>);
    case "side":
      return (<><circle cx="40" cy="44" r="5" fill={N} /><circle cx="64" cy="44" r="5" fill={N} /><path d="M30 34 L44 37 M56 37 L70 34" stroke={N} strokeWidth="4" strokeLinecap="round" /></>);
    default:
      return (<><circle cx="38" cy="44" r="5" fill={N} /><circle cx="62" cy="44" r="5" fill={N} /></>);
  }
}
function Mouth({ t }: { t: Face["mouth"] }) {
  switch (t) {
    case "smirk": return <path d="M38 64 Q52 70 66 59" stroke={N} strokeWidth="4.5" strokeLinecap="round" fill="none" />;
    case "grin": return <path d="M35 60 H65 Q63 76 50 76 Q37 76 35 60 Z" fill={N} />;
    case "o": return <circle cx="50" cy="66" r="6" fill={N} />;
    default: return <path d="M36 62 Q50 74 64 62" stroke={N} strokeWidth="4.5" strokeLinecap="round" fill="none" />;
  }
}

/** A player's picture: one of the built-in faces, or an uploaded photo URL */
export function Avatar({ avatar, size = 40, name }: { avatar?: string | null; size?: number; name?: string | null }) {
  if (avatar && avatar.startsWith("http"))
    return (
      <img src={avatar} alt={name ?? ""} width={size} height={size}
        className="flex-none rounded-full object-cover" style={{ width: size, height: size }} />
    );
  const f = FACES[avatar ?? ""] ?? FACES.wink;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className="flex-none" role={name ? "img" : undefined}
      aria-label={name ?? undefined} aria-hidden={name ? undefined : true}>
      <circle cx="50" cy="50" r="50" fill={f.bg} />
      <Eyes t={f.eyes} />
      <Mouth t={f.mouth} />
    </svg>
  );
}
