import type { Product } from '../types/nexora';

interface ProductSchematicProps {
  variant: Product['visualVariant'];
  code: string;
}

export function ProductSchematic({ variant, code }: ProductSchematicProps) {
  return (
    <div className="relative w-full h-full bg-[#0C0D10] overflow-hidden flex items-center justify-center">
      <div className="absolute inset-0 subtle-grid-surface opacity-70" />
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(212, 216, 224, 0.09) 0%, rgba(12, 13, 16, 0) 68%)',
        }}
      />

      <svg
        viewBox="0 0 320 200"
        className="relative w-4/5 h-4/5 text-[#D4D8E0]"
        fill="none"
        aria-hidden="true"
      >
        {variant === 'matrix' && (
          <g stroke="currentColor" strokeWidth="1">
            {[40, 80, 120, 160].map((y) => (
              <line key={y} x1="48" y1={y} x2="272" y2={y} strokeOpacity="0.16" />
            ))}
            {[64, 112, 160, 208, 256].map((x) => (
              <line key={x} x1={x} y1="28" x2={x} y2="172" strokeOpacity="0.16" />
            ))}
            <rect x="88" y="54" width="144" height="92" strokeOpacity="0.45" />
            <rect x="116" y="72" width="88" height="56" strokeOpacity="0.85" fill="#15171C" />
            <path d="M116 72 L160 100 L204 72 M116 128 L160 100 L204 128" strokeOpacity="0.55" />
            <circle cx="160" cy="100" r="4" fill="#F4F5F7" />
          </g>
        )}

        {variant === 'orbit' && (
          <g stroke="currentColor" strokeWidth="1">
            <ellipse cx="160" cy="100" rx="108" ry="42" strokeOpacity="0.28" />
            <ellipse
              cx="160"
              cy="100"
              rx="108"
              ry="42"
              transform="rotate(-24 160 100)"
              strokeOpacity="0.48"
            />
            <ellipse
              cx="160"
              cy="100"
              rx="76"
              ry="28"
              transform="rotate(24 160 100)"
              strokeOpacity="0.32"
            />
            <circle cx="160" cy="100" r="18" fill="#15171C" strokeOpacity="0.9" />
            <circle cx="242" cy="70" r="3.5" fill="#F4F5F7" />
            <circle cx="82" cy="126" r="2.5" fill="#B8BDC7" />
            <circle cx="196" cy="138" r="2" fill="#9196A1" />
          </g>
        )}

        {variant === 'prism' && (
          <g stroke="currentColor" strokeWidth="1">
            <line x1="20" y1="100" x2="128" y2="100" strokeOpacity="0.7" />
            <polygon
              points="160,34 218,144 102,144"
              fill="#15171C"
              strokeOpacity="0.85"
            />
            <polygon points="160,58 196,130 124,130" strokeOpacity="0.28" />
            <line x1="194" y1="98" x2="300" y2="62" strokeOpacity="0.8" />
            <line x1="199" y1="108" x2="300" y2="102" strokeOpacity="0.45" />
            <line x1="204" y1="118" x2="300" y2="142" strokeOpacity="0.25" />
          </g>
        )}

        {variant === 'lattice' && (
          <g stroke="currentColor" strokeWidth="1">
            <polygon points="160,26 244,68 244,132 160,174 76,132 76,68" strokeOpacity="0.3" />
            <polygon points="160,48 220,78 220,122 160,152 100,122 100,78" strokeOpacity="0.58" />
            <line x1="160" y1="26" x2="160" y2="174" strokeOpacity="0.28" />
            <line x1="76" y1="68" x2="244" y2="132" strokeOpacity="0.28" />
            <line x1="244" y1="68" x2="76" y2="132" strokeOpacity="0.28" />
            <rect x="144" y="84" width="32" height="32" fill="#15171C" strokeOpacity="0.92" />
          </g>
        )}

        {variant === 'horizon' && (
          <g stroke="currentColor" strokeWidth="1">
            <line x1="36" y1="126" x2="284" y2="126" strokeOpacity="0.7" />
            <line x1="60" y1="142" x2="260" y2="142" strokeOpacity="0.3" />
            <line x1="88" y1="158" x2="232" y2="158" strokeOpacity="0.18" />
            <rect x="64" y="76" width="52" height="50" fill="#15171C" strokeOpacity="0.55" />
            <rect x="128" y="48" width="64" height="78" fill="#15171C" strokeOpacity="0.9" />
            <rect x="204" y="64" width="52" height="62" fill="#15171C" strokeOpacity="0.55" />
            <line x1="142" y1="70" x2="178" y2="70" strokeOpacity="0.45" />
            <line x1="142" y1="84" x2="170" y2="84" strokeOpacity="0.25" />
          </g>
        )}

        {variant === 'monolith' && (
          <g stroke="currentColor" strokeWidth="1">
            <polygon points="104,158 160,132 216,158 160,180" strokeOpacity="0.28" />
            <polygon points="122,42 160,26 198,42 198,136 160,152 122,136" fill="#15171C" strokeOpacity="0.88" />
            <line x1="160" y1="26" x2="160" y2="152" strokeOpacity="0.65" />
            <line x1="122" y1="42" x2="160" y2="58" strokeOpacity="0.45" />
            <line x1="198" y1="42" x2="160" y2="58" strokeOpacity="0.45" />
            <line x1="56" y1="90" x2="122" y2="90" strokeOpacity="0.18" />
            <line x1="198" y1="90" x2="264" y2="90" strokeOpacity="0.18" />
          </g>
        )}
      </svg>

      <span className="absolute bottom-3.5 left-4 font-mono text-[11px] tracking-[0.08em] text-[#9196A1] tabular-nums">
        {code}
      </span>
    </div>
  );
}
