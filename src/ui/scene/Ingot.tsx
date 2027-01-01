// A bar of metal, in the colour of that metal.
export const Ingot = ({ colour, size = 40 }: { colour: string; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <ellipse cx={24} cy={38} rx={20} ry={5} fill="#3a2230" opacity={0.14} />
    <path d="M3 34l6 -14 18 7 -5 14z" fill={colour} /><path d="M3 34l6 -14 18 7 -5 14z" fill="#3a2230" opacity={0.16} />
    <path d="M22 41l5 -14 14 -8 5 11z" fill={colour} /><path d="M22 41l5 -14 14 -8 5 11z" fill="#3a2230" opacity={0.32} />
    <path d="M9 20l15 -8 17 7 -14 8z" fill={colour} /><path d="M9 20l15 -8 17 7 -14 8z" fill="#fff" opacity={0.36} />
    <path d="M14 20l10 -5" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.8} />
  </svg>
);
