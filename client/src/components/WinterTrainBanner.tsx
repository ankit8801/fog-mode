import { useReducedMotion } from 'framer-motion';

/**
 * WinterTrainBanner
 *
 * Reusable pixel-art winter header banner for the Fog Mode hero.
 * Renders a crisp SVG winter scene (sky, drifting snow, mountains, train,
 * rails and snow embankment) with the "Fog Mode" title and subtitle in the
 * foreground. Train is stationary; only the steam puffs rise and the train
 * has a subtle chug bounce — both disabled under prefers-reduced-motion.
 */
export default function WinterTrainBanner() {
  const reducedMotion = useReducedMotion();

  return (
    <section className="relative w-full h-[200px] md:h-[240px] rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
      {/* Background winter scene — fills the banner, text sits on top */}
      <div className="absolute inset-0">
        <svg
          className="w-full h-full block"
          viewBox="0 0 320 110"
          shapeRendering="crispEdges"
          aria-label="Winter train scene"
          role="img"
        >
          <defs>
            <linearGradient id="bannerSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#F1F5F9" />
              <stop offset="100%" stopColor="#E2E8F0" />
            </linearGradient>
          </defs>
          <style>{`
            @keyframes steamRise {
              0%   { transform: translateY(0) scale(1); opacity: 0.7; }
              100% { transform: translateY(-16px) scale(1.5); opacity: 0; }
            }
            @keyframes chug {
              0%, 100% { transform: translateY(0); }
              50%    { transform: translateY(-2px); }
            }
            @media (prefers-reduced-motion: reduce) {
              .steam rect { animation: none !important; }
              .train-group { animation: none !important; }
            }
          `}</style>

          {/* Sky */}
          <rect width="320" height="78" fill="url(#bannerSky)" />

          {/* Distant pixel snowflakes / stars */}
          {[30, 60, 100, 150, 200, 250, 290, 40, 180, 270].map((x, i) => (
            <rect
              key={i}
              x={x}
              y={10 + (i * 7) % 20}
              width="2"
              height="2"
              fill={i % 2 === 0 ? '#BAE6FD' : '#94A3B8'}
              opacity={0.85}
            />
          ))}

          {/* Horizon mountains */}
          <g fill="#1C2541">
            <polygon points="0,78 40,62 80,78 120,58 160,78 210,56 260,78 300,64 320,78" />
            <polygon points="0,78 25,68 55,78 95,64 135,78 175,66 215,78 255,68 295,78 320,78" fill="#16213E" opacity={0.8} />
          </g>

          {/* Snow caps */}
          <g fill="#F8FAFC">
            <polygon points="36,64 42,58 48,64" />
            <polygon points="76,60 82,54 88,60" />
            <polygon points="116,60 122,54 128,60" />
            <polygon points="156,60 162,54 168,60" />
            <polygon points="196,58 202,52 208,58" />
            <polygon points="236,58 242,52 248,58" />
            <polygon points="276,60 282,54 288,60" />
            <polygon points="296,66 302,58 308,66" />
          </g>
          <g fill="#CBD5E1" opacity={0.6}>
            <polygon points="32,66 38,60 44,66" />
            <polygon points="72,62 78,56 84,62" />
            <polygon points="112,62 118,56 124,62" />
            <polygon points="152,62 158,56 164,62" />
            <polygon points="192,60 198,54 204,60" />
            <polygon points="232,60 238,54 244,60" />
            <polygon points="272,62 278,56 284,62" />
            <polygon points="292,68 298,60 304,68" />
          </g>

          {/* Train (stationary anchor on the track; inner group chugs) */}
          <g transform="translate(50, 67)">
            <g
              className="train-group"
              style={{
                animation: reducedMotion ? 'none' : 'chug 1.6s infinite ease-in-out',
              }}
            >
              {/* Snow on cab roof */}
              <rect x="6" y="11" width="22" height="3" rx="1" fill="#F8FAFC" />
              <rect x="10" y="10" width="14" height="2" fill="#F8FAFC" />

              {/* Body */}
              <rect x="2" y="13" width="32" height="14" rx="1" fill="#E63946" stroke="#090D16" strokeWidth="2" />
              <rect x="2" y="13" width="32" height="4" fill="#B5172C" />

              {/* Windows */}
              <rect x="8" y="16" width="8" height="8" rx="1" fill="#7DD3FC" stroke="#090D16" strokeWidth="1" />
              <rect x="24" y="16" width="6" height="8" rx="1" fill="#7DD3FC" stroke="#090D16" strokeWidth="1" />

              {/* Headlight */}
              <circle cx="30" cy="20" r="1.5" fill="#FACC15" stroke="#090D16" strokeWidth="1" />
              <circle cx="30" cy="20" r="0.7" fill="#FBBF24" />

              {/* Wheels + connecting rod */}
              <circle cx="8" cy="30" r="3" fill="none" stroke="#090D16" strokeWidth="2" />
              <circle cx="24" cy="30" r="3" fill="none" stroke="#090D16" strokeWidth="2" />
              <line x1="8" y1="30" x2="24" y2="30" stroke="#090D16" strokeWidth="1.5" />
              <rect x="0" y="23" width="3" height="6" fill="#090D16" />
            </g>
          </g>

          {/* Rising pixel steam */}
          <rect
            x="62" y="68" width="4" height="4" fill="#F8FAFC" opacity={0.6}
            style={{
              animation: reducedMotion ? 'none' : 'steamRise 2.2s infinite ease-in',
              animationDelay: '0s',
            }}
          />
          <rect
            x="68" y="66" width="4" height="4" fill="#F8FAFC" opacity={0.5}
            style={{
              animation: reducedMotion ? 'none' : 'steamRise 2.2s infinite ease-in',
              animationDelay: '0.7s',
            }}
          />
          <rect
            x="74" y="69" width="4" height="4" fill="#F8FAFC" opacity={0.4}
            style={{
              animation: reducedMotion ? 'none' : 'steamRise 2.2s infinite ease-in',
              animationDelay: '1.4s',
            }}
          />

          {/* Rails */}
          <line x1="0" y1="97" x2="320" y2="97" stroke="#64748B" strokeWidth="2" />
          <line x1="0" y1="100" x2="320" y2="100" stroke="#94A3B8" strokeWidth="1" />

          {/* Sleepers */}
          {[0, 28, 56, 84, 112, 140, 168, 196, 224, 252, 280, 308].map((x) => (
            <rect key={x} x={x} y="100" width="14" height="3" fill="#475569" />
          ))}

          {/* Snow embankment */}
          <rect x="0" y="103" width="320" height="7" fill="#F8FAFC" />
          <rect x="0" y="103" width="320" height="2" fill="#CBD5E1" />
        </svg>
      </div>

      {/* Foreground text — strong contrast, above the train/rails */}
      <div className="relative z-10 text-center px-4 pt-5 pb-2">
        <h1 className="text-slate-900">Fog Mode</h1>
        <p className="mt-2 text-slate-600 text-sm">Will you make your bus? Enter your train and connection time.</p>
      </div>
    </section>
  );
}
