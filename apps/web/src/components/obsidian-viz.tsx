import type { CSSProperties } from 'react';

interface RouteOrgNode {
  id: string;
  label: string;
  logo: string;
  color: string;
  lat: number;
}

const ROUTE_ORGS: readonly RouteOrgNode[] = [
  { id: 'anthropic', label: 'Claude', logo: '/orgs/anthropic.png', color: '#E3B65C', lat: 138 },
  { id: 'openai', label: 'GPT', logo: '/orgs/openai.png', color: '#3EE39B', lat: 124 },
  { id: 'google', label: 'Gemini', logo: '/orgs/google.png', color: '#5CC8FF', lat: 88 },
  { id: 'deepseek', label: 'DeepSeek', logo: '/orgs/deepseek.png', color: '#7D95FF', lat: 98 },
  { id: 'meta', label: 'Llama', logo: '/orgs/meta.png', color: '#60A5FA', lat: 106 },
  { id: 'xai', label: 'Grok', logo: '/orgs/xai.png', color: '#C4C4CC', lat: 145 },
  { id: 'mistral', label: 'Mistral', logo: '/orgs/mistral.png', color: '#FF8547', lat: 112 },
];

/**
 * Obsidian Signal 2026 signature centerpiece: one Vigas API key (`sk-vg`) fanning
 * live animated fiber traces out to 7 frontier AI labs with real brand marks and sub-120ms routing.
 */
export function RouterViz({
  width = 560,
  height = 460,
  compact = false,
  style,
}: {
  width?: number;
  height?: number;
  compact?: boolean;
  style?: CSSProperties;
}) {
  const cx = width / 2;
  const cy = compact ? height * 0.77 : height * 0.76;
  const rx = width * (compact ? 0.415 : 0.41);
  const ry = height * (compact ? 0.54 : 0.56);
  const tileSize = compact ? 38 : 48;
  const hubR = compact ? 31 : 40;

  const nodes = ROUTE_ORGS.map((o, i) => {
    const t = i / (ROUTE_ORGS.length - 1);
    // Smooth architectural 168-degree fan arc (from 186deg to 354deg)
    const angle = Math.PI * (1.03 + t * 0.94);
    return {
      ...o,
      x: cx + Math.cos(angle) * rx,
      y: cy + Math.sin(angle) * ry,
    };
  });

  // Subtle radial tick marks around the inner orbit
  const ticks = Array.from({ length: 25 }, (_, i) => {
    const a = Math.PI * (1 + i / 24);
    const r1 = Math.min(rx, ry) * 0.44;
    const r2 = r1 + (i % 4 === 0 ? 6 : 3);
    return {
      x1: cx + Math.cos(a) * r1,
      y1: cy + Math.sin(a) * r1,
      x2: cx + Math.cos(a) * r2,
      y2: cy + Math.sin(a) * r2,
      major: i % 4 === 0,
    };
  });

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      style={{ width: '100%', height: 'auto', overflow: 'visible', direction: 'ltr', color: 'var(--vg-ink)', ...style }}
    >
      <defs>
        <radialGradient id="vg-rv-core" cx="50%" cy="38%" r="62%">
          <stop offset="0" stopColor="#FF9B54" />
          <stop offset="0.52" stopColor="#FF5A1F" />
          <stop offset="1" stopColor="#D93800" />
        </radialGradient>
        <radialGradient id="vg-rv-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#FF5A1F" stopOpacity="0.34" />
          <stop offset="0.55" stopColor="#FF5A1F" stopOpacity="0.1" />
          <stop offset="1" stopColor="#FF5A1F" stopOpacity="0" />
        </radialGradient>
        {/* userSpaceOnUse guarantees vertical center trace (x1 === x2) renders cleanly */}
        <linearGradient id="vg-rv-trace" gradientUnits="userSpaceOnUse" x1={cx} y1={cy} x2={cx} y2={cy - ry}>
          <stop offset="0" stopColor="#FF6A2B" stopOpacity="0.88" />
          <stop offset="0.65" stopColor="#FF8E52" stopOpacity="0.34" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.16" />
        </linearGradient>
        <linearGradient id="vg-rv-pulse" gradientUnits="userSpaceOnUse" x1={cx} y1={cy} x2={cx} y2={cy - ry}>
          <stop offset="0" stopColor="#FFD29A" />
          <stop offset="0.55" stopColor="#FF7A2E" />
          <stop offset="1" stopColor="#FF5A1F" />
        </linearGradient>
        <filter id="vg-rv-glow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {nodes.map((nd) => {
          const pad = Math.round(tileSize * 0.2);
          return (
            <clipPath key={`clip-${nd.id}`} id={`vg-rv-clip-${nd.id}`}>
              <rect x={pad} y={pad} width={tileSize - pad * 2} height={tileSize - pad * 2} rx={Math.round((tileSize - pad * 2) * 0.22)} />
            </clipPath>
          );
        })}
      </defs>

      {/* Subtle architectural concentric radar arcs */}
      {[0.42, 0.68, 0.96].map((k, idx) => (
        <ellipse
          key={k}
          cx={cx}
          cy={cy}
          rx={rx * k}
          ry={ry * k}
          fill="none"
          stroke="currentColor"
          strokeOpacity={idx === 1 ? 0.08 : 0.055}
          strokeDasharray={idx === 2 ? '2 7' : '3 6'}
        />
      ))}

      {/* Precision compass tick ring */}
      {ticks.map((tk, i) => (
        <line
          key={i}
          x1={tk.x1}
          y1={tk.y1}
          x2={tk.x2}
          y2={tk.y2}
          stroke="currentColor"
          strokeOpacity={tk.major ? 0.2 : 0.09}
          strokeWidth={tk.major ? 1.2 : 0.9}
          strokeLinecap="round"
        />
      ))}

      {/* Ambient hub glow */}
      <circle cx={cx} cy={cy} r={Math.min(rx, ry) * 0.62} fill="url(#vg-rv-halo)" />

      {/* 7 Fiber-optic Bezier traces + animated photon packets */}
      {nodes.map((nd, i) => {
        const dx = nd.x - cx;
        const c1x = cx + dx * 0.22;
        const c1y = cy - ry * 0.34;
        const c2x = cx + dx * 0.78;
        const c2y = nd.y + (cy - nd.y) * 0.26;
        const path = `M ${cx} ${cy} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${nd.x} ${nd.y}`;
        return (
          <g key={nd.id}>
            <path d={path} fill="none" stroke="url(#vg-rv-trace)" strokeWidth="1.5" strokeLinecap="round" />
            <path
              d={path}
              fill="none"
              stroke="url(#vg-rv-pulse)"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeDasharray="10 62"
              className="vg-dash-anim"
              style={{ animationDelay: `${i * -0.32}s` }}
            />
          </g>
        );
      })}

      {/* 7 Real AI Lab Nodes */}
      {nodes.map((nd) => {
        const half = tileSize / 2;
        const rxTile = Math.round(tileSize * 0.29);
        const platePad = Math.round(tileSize * 0.14);
        const plateSize = tileSize - platePad * 2;
        const iconPad = Math.round(tileSize * 0.22);
        const iconSize = tileSize - iconPad * 2;
        return (
          <g key={`${nd.id}-node`} transform={`translate(${nd.x - half} ${nd.y - half})`}>
            {/* Soft colored node aura */}
            <circle cx={half} cy={half} r={half + 5} fill={nd.color} fillOpacity="0.1" />
            {/* Precision outer card */}
            <rect
              width={tileSize}
              height={tileSize}
              rx={rxTile}
              fill="var(--vg-surface)"
              stroke="var(--vg-line2)"
              strokeWidth="1.15"
            />
            {/* Neutral mark backing plate for dark/light monochrome logo contrast */}
            <rect
              x={platePad}
              y={platePad}
              width={plateSize}
              height={plateSize}
              rx={Math.round(plateSize * 0.26)}
              fill="var(--vg-mark-bg)"
            />
            {/* Official AI Lab Brand Logo */}
            <image
              href={nd.logo}
              x={iconPad}
              y={iconPad}
              width={iconSize}
              height={iconSize}
              preserveAspectRatio="xMidYMid meet"
              clipPath={`url(#vg-rv-clip-${nd.id})`}
            />
            {/* Live status corner dot */}
            <circle cx={tileSize - 3} cy={3} r="3.2" fill={nd.color} stroke="var(--vg-surface)" strokeWidth="1.4" />
            {/* Lab name & latency caption */}
            <text
              x={half}
              y={-9}
              textAnchor="middle"
              fontSize={compact ? 9.5 : 10.5}
              fontWeight="600"
              fill="var(--vg-ink2)"
              fontFamily="var(--vg-font-sans)"
            >
              {nd.label}
            </text>
            {!compact && (
              <text
                x={half}
                y={-22}
                textAnchor="middle"
                fontSize="9.5"
                fill="var(--vg-ink3)"
                fontFamily="var(--vg-font-mono)"
              >
                {nd.lat}ms
              </text>
            )}
          </g>
        );
      })}

      {/* Central Vigas Obsidian Signal Hub */}
      <g>
        {/* Outer rotating dashed telemetry orbit */}
        <circle
          cx={cx}
          cy={cy}
          r={hubR + (compact ? 18 : 24)}
          fill="none"
          stroke="#FF5A1F"
          strokeOpacity="0.22"
          strokeWidth="1.1"
          strokeDasharray="3 6"
          className="vg-spin-slow"
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />
        {/* Crisp glass bezel ring */}
        <circle
          cx={cx}
          cy={cy}
          r={hubR + (compact ? 8 : 11)}
          fill="var(--vg-surface)"
          fillOpacity="0.82"
          stroke="#FF5A1F"
          strokeOpacity="0.42"
          strokeWidth="1.2"
        />
        {/* Luminous flame core */}
        <circle cx={cx} cy={cy} r={hubR} fill="url(#vg-rv-core)" filter="url(#vg-rv-glow)" />
        {/* Inner specular highlight ring */}
        <circle cx={cx} cy={cy} r={hubR - 2} fill="none" stroke="#FFFFFF" strokeOpacity="0.26" strokeWidth="1" />

        {/* Original Vigas Dual-Reel Cassette Emblem centered inside hub */}
        <g transform={`translate(${cx - (compact ? 18 : 23)} ${cy - (compact ? 11.5 : 14.5)}) scale(${compact ? 0.9 : 1.15})`}>
          <rect x="2" y="4" width="36" height="22" rx="11" fill="#111114" fillOpacity="0.22" stroke="#FFFFFF" strokeWidth="2.2" />
          <circle cx="13.5" cy="15" r="4.6" fill="#FFFFFF" />
          <circle cx="13.5" cy="15" r="1.9" fill="#FF4D1A" />
          <circle cx="26.5" cy="15" r="4.6" fill="none" stroke="#FFFFFF" strokeWidth="2.1" />
          <circle cx="26.5" cy="15" r="1.4" fill="#FFFFFF" />
        </g>

        {/* Crisp API key pill badge docked under the hub */}
        <g transform={`translate(${cx - (compact ? 48 : 58)} ${cy + hubR + (compact ? 10 : 14)})`}>
          <rect
            width={compact ? 96 : 116}
            height={compact ? 22 : 25}
            rx={999}
            fill="var(--vg-surface)"
            stroke="var(--vg-line2)"
            strokeWidth="1"
          />
          <circle cx={compact ? 13 : 15} cy={compact ? 11 : 12.5} r="3" fill="#3EE39B" />
          <text
            x={compact ? 54 : 64}
            y={compact ? 14.5 : 16.5}
            textAnchor="middle"
            fontSize={compact ? 10 : 11}
            fontWeight="600"
            fill="var(--vg-ink)"
            fontFamily="var(--vg-font-mono)"
          >
            sk-vg · /v1
          </text>
        </g>
      </g>
    </svg>
  );
}

/** Concentric glowing signal rings — signature motif on Wallet Hero, Sign-In, and promo surfaces. */
export function SignalRings({ size = 220, style, className }: { size?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={className} style={{ pointerEvents: 'none', ...style }}>
      <defs>
        <linearGradient id="vg-sr-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFD29A" />
          <stop offset="1" stopColor="#FF4D1A" />
        </linearGradient>
      </defs>
      {[46, 38, 30, 22].map((r, i) => (
        <circle
          key={r}
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#vg-sr-grad)"
          strokeOpacity={0.12 + i * 0.12}
          strokeWidth={i === 3 ? 1.6 : 0.8}
        />
      ))}
      <circle cx="50" cy="50" r="12" fill="url(#vg-sr-grad)" />
    </svg>
  );
}
