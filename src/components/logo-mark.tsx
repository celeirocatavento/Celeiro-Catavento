const blades = Array.from({ length: 16 }, (_, index) => index * 22.5);

export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 220 128" aria-hidden>
      <rect width="220" height="128" rx="18" fill="#82542A" />
      <g fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 102 A 52 52 0 0 1 72 30" />
        <path d="M46 108 V74 H30 L54 48 L72 32 L90 24 L108 32 L126 48 L150 74 H134 V108" />
        <rect x="108" y="50" width="13" height="12" />
        <path d="M108 50 L121 62 M121 50 L108 62" />
        <rect x="68" y="76" width="22" height="32" />
        <rect x="90" y="76" width="22" height="32" />
        <path d="M68 76 L90 108 M90 76 L68 108 M90 76 L112 108 M112 76 L90 108" />
        <path d="M16 110 H204" />
      </g>
      <g fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M158 58 L144 110 M176 58 L190 110" />
        <path d="M150 76 H184 M146 92 H188" />
        <path d="M150 76 L176 92 M184 76 L158 92" />
      </g>
      <g transform="translate(167 46)">
        <path d="M-7 -5 L-24 0 L-7 5 Z" fill="#fff" />
        <g className="mill">
          {blades.map((angle) => (
            <line
              key={angle}
              x1="0"
              y1="7"
              x2="0"
              y2="23"
              stroke="#fff"
              strokeWidth="2.6"
              strokeLinecap="round"
              transform={`rotate(${angle})`}
            />
          ))}
        </g>
        <circle r="5.4" fill="#82542A" stroke="#fff" strokeWidth="2.1" />
      </g>
    </svg>
  );
}
