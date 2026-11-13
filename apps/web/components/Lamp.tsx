/** The oil lamp (agal vilakku) used as Amara's mark and for "light a lamp". */
export function Lamp({ className = 'h-8 w-8', lit = true, flicker = false }: { className?: string; lit?: boolean; flicker?: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="amara-flame" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#e0912f" />
          <stop offset="0.6" stopColor="#f4b545" />
          <stop offset="1" stopColor="#ffd98a" />
        </linearGradient>
        <radialGradient id="amara-glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f4b545" stopOpacity="0.45" />
          <stop offset="1" stopColor="#f4b545" stopOpacity="0" />
        </radialGradient>
      </defs>
      {lit && (
        <>
          <circle cx="32" cy="22" r="20" fill="url(#amara-glow)" />
          <g className={flicker ? 'animate-flicker' : undefined} style={{ transformBox: 'fill-box', transformOrigin: '50% 100%' }}>
            <path d="M32 5c6 9 9.5 16.5 5.4 23.6-2.2 3.9-8.6 3.9-10.8 0C22.5 21.5 26 14 32 5z" fill="url(#amara-flame)" />
            <path d="M32 15.5c3 4.6 4.1 8.6 2.3 11.6-1 1.7-3.6 1.7-4.6 0-1.8-3-.7-7 2.3-11.6z" fill="#fff4d8" />
          </g>
        </>
      )}
      <path d="M31 31h2v6h-2z" fill="#5e1520" />
      <path d="M7 36c6.5.3 15 2.2 25 2.2S50.5 36.3 57 36c-1.6 10-11.6 16.4-25 16.4S8.6 46 7 36z" fill="#7a1f2b" />
      <path d="M7 36c6.5.3 15 2.2 25 2.2S50.5 36.3 57 36" fill="none" stroke="#b8862b" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M25.5 52.2h13l-2 4.3h-9z" fill="#5e1520" />
    </svg>
  );
}

export function Flower({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx="12" cy="6.6" rx="3.3" ry="5" fill="#f4b545" stroke="#e0912f" strokeWidth="0.8" transform={`rotate(${a} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.6" fill="#b8862b" />
    </svg>
  );
}
