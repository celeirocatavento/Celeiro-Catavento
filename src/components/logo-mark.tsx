const blades = Array.from({ length: 16 }, (_, index) => index * 22.5);
const siding = [
  [94, 80],
  [108, 66],
  [122, 56],
  [136, 48],
  [156, 48],
  [170, 58],
  [184, 68],
];

export function LogoMark() {
  return (
    <svg className="logo-mark" viewBox="0 0 320 176" aria-hidden>
      <rect width="320" height="176" rx="18" fill="#82552B" />
      <path d="M22 154 H298" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M38 150 C 24 74, 70 22, 156 30" fill="none" stroke="#fff" strokeWidth="5.2" strokeLinecap="round" />
      <path fill="#fff" d="M70 104 L104 68 L146 40 L188 68 L222 104 L208 104 L208 154 L84 154 L84 104 Z" />
      <g stroke="#82552B" strokeWidth="2.3" strokeLinecap="round">
        {siding.map(([x, y]) => (
          <line key={x} x1={x} y1={y} x2={x} y2="154" />
        ))}
      </g>
      <rect x="98" y="112" width="38" height="42" fill="#82552B" />
      <rect x="146" y="112" width="38" height="42" fill="#82552B" />
      <g fill="none" stroke="#fff" strokeWidth="2.3" strokeLinejoin="round">
        <rect x="100" y="114" width="34" height="38" />
        <rect x="148" y="114" width="34" height="38" />
        <path d="M100 114 L134 152 M134 114 L100 152 M148 114 L182 152 M182 114 L148 152" />
      </g>
      <rect x="134" y="70" width="24" height="20" fill="#82552B" />
      <g fill="none" stroke="#fff" strokeWidth="2.1">
        <rect x="134" y="70" width="24" height="20" />
        <path d="M134 70 L158 90 M158 70 L134 90" />
      </g>
      <g fill="none" stroke="#fff" strokeWidth="2.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M252 80 L232 154 M272 80 L292 154" />
        <path d="M238 106 H286 M234 128 H290" />
        <path d="M238 106 L290 128 M286 106 L234 128" />
      </g>
      <path d="M248 66 L220 58 L218 76 L248 72 Z" fill="#fff" />
      <g transform="translate(262 62)">
        <g className="mill">
          {blades.map((angle) => (
            <line
              key={angle}
              x1="0"
              y1="8"
              x2="0"
              y2="27"
              stroke="#fff"
              strokeWidth="2.8"
              strokeLinecap="round"
              transform={`rotate(${angle})`}
            />
          ))}
          <circle r="8.5" fill="none" stroke="#fff" strokeWidth="2" />
        </g>
        <circle r="4.4" fill="#82552B" stroke="#fff" strokeWidth="2.1" />
      </g>
    </svg>
  );
}
