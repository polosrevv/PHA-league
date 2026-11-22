// The PHA home floor, seen from above: maple planks, purple paint in the lanes and the
// center circle, the league logo as the center-court decal, and the league name painted
// on the sideline. Drawn to NBA scale (10 units = 1 foot; the court is 94 x 50 ft).
// Lines carry pathLength=1 so CSS can paint them on once when the page loads.
import { LEAGUE } from '@/config/league';

type Props = { className?: string };

// One end of the floor, measured from the left baseline. The other end is this mirrored.
function End() {
  return (
    <g className="end">
      {/* Painted lane (16 ft wide, 19 ft deep) and the free-throw circle's top half */}
      <rect className="paint" x="0" y="170" width="190" height="160" />
      <path className="paint" d="M190 190 A60 60 0 0 1 190 310 Z" />
      {/* Lines */}
      <rect className="line" x="0" y="170" width="190" height="160" pathLength={1} />
      <path className="line" d="M190 190 A60 60 0 0 1 190 310" pathLength={1} />
      <path className="line dashed" d="M190 190 A60 60 0 0 0 190 310" />
      <path className="line" d="M0 30 H142 A237.5 237.5 0 0 1 142 470 H0" pathLength={1} />
      <path className="line" d="M40 210 H52.5 A40 40 0 0 1 52.5 290 H40" pathLength={1} />
      <path className="line" d="M70 170 v-6 M80 170 v-6 M110 170 v-6 M140 170 v-6 M70 330 v6 M80 330 v6 M110 330 v6 M140 330 v6" pathLength={1} />
      {/* Backboard and rim */}
      <path className="rimboard" d="M40 220 V280" />
      <circle className="rim" cx="52.5" cy="250" r="7.5" />
    </g>
  );
}

export default function HardwoodCourt({ className }: Props) {
  return (
    <svg className={className} viewBox="-40 -40 1020 580" role="img" aria-label={`The ${LEAGUE.shortName} home court`}>
      <defs>
        {/* Maple boards: strips of slightly different tones with thin seams between them */}
        <pattern id="planks" width="36" height="500" patternUnits="userSpaceOnUse">
          <rect width="36" height="500" fill="#d49a5c" />
          <rect x="0" width="12" height="500" fill="#cf9455" />
          <rect x="24" width="12" height="500" fill="#d9a466" />
          <path d="M12 0 V500 M24 0 V500 M36 0 V500" stroke="#b97d42" strokeWidth="0.8" opacity="0.5" />
          <path d="M0 140 H12 M12 330 H24 M24 60 H36 M24 420 H36" stroke="#b97d42" strokeWidth="0.8" opacity="0.45" />
        </pattern>
        <radialGradient id="sheen" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <clipPath id="decal">
          <circle cx="470" cy="250" r="56" />
        </clipPath>
      </defs>

      {/* Out-of-bounds apron in arena purple, with the league name painted on it */}
      <rect className="apron" x="-40" y="-40" width="1020" height="580" rx="6" />
      <text className="apronText" x="470" y="525" textAnchor="middle">
        {LEAGUE.fullName}
      </text>

      {/* The floor itself */}
      <rect x="0" y="0" width="940" height="500" fill="url(#planks)" />
      <rect x="0" y="0" width="940" height="500" fill="url(#sheen)" />

      {/* Center circle paint and the logo decal */}
      <circle className="paint" cx="470" cy="250" r="60" />
      <image className="decal" href="/logo.png" x="414" y="194" width="112" height="112" clipPath="url(#decal)" />

      {/* Boundary, half-court line, center circle */}
      <rect className="line boundary" x="0" y="0" width="940" height="500" pathLength={1} />
      <path className="line" d="M470 0 V194 M470 306 V500" pathLength={1} />
      <circle className="line" cx="470" cy="250" r="60" pathLength={1} />

      <End />
      <g transform="translate(940 0) scale(-1 1)">
        <End />
      </g>
    </svg>
  );
}
