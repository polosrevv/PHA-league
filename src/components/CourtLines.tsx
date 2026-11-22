// A full NBA court drawn to scale (10 units = 1 foot; the court is 94 ft x 50 ft).
// Each line has pathLength=1 so CSS can "draw" it with one stroke-dasharray value.
// `vertical` turns the court on its side so it fits tall phone screens.

type Props = { className?: string; vertical?: boolean };

// One half of the court, measured from the left baseline. The other half is this mirrored.
function HalfCourt() {
  return (
    <>
      {/* The paint: 16 ft wide, 19 ft from the baseline to the free-throw line */}
      <rect x="0" y="170" width="190" height="160" pathLength={1} />
      {/* Free-throw circle (6 ft radius): solid half facing the court, dashed half inside the paint */}
      <path d="M190 190 A60 60 0 0 1 190 310" pathLength={1} />
      <path d="M190 190 A60 60 0 0 0 190 310" className="dashed" />
      {/* Three-point line: straight in the corners (3 ft from the sideline), then a 23.75 ft arc */}
      <path d="M0 30 H142 A237.5 237.5 0 0 1 142 470 H0" pathLength={1} />
      {/* Backboard, rim and the restricted-area arc (4 ft) */}
      <path d="M40 220 V280" pathLength={1} />
      <circle cx="52.5" cy="250" r="7.5" pathLength={1} />
      <path d="M40 210 H52.5 A40 40 0 0 1 52.5 290 H40" pathLength={1} />
      {/* Lane hash marks */}
      <path d="M70 170 v-6 M80 170 v-6 M110 170 v-6 M140 170 v-6 M70 330 v6 M80 330 v6 M110 330 v6 M140 330 v6" pathLength={1} />
    </>
  );
}

function Court() {
  return (
    <>
      {/* Boundary and half-court line */}
      <rect x="0" y="0" width="940" height="500" pathLength={1} />
      <path d="M470 0 V500" pathLength={1} />
      {/* Center circles (6 ft and 2 ft) */}
      <circle cx="470" cy="250" r="60" pathLength={1} />
      <circle cx="470" cy="250" r="20" pathLength={1} />
      <g>
        <HalfCourt />
      </g>
      <g transform="translate(940 0) scale(-1 1)">
        <HalfCourt />
      </g>
    </>
  );
}

export default function CourtLines({ className, vertical }: Props) {
  return vertical ? (
    <svg className={className} viewBox="-30 -30 560 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {/* Turn the court 90 degrees so the baskets are at the top and bottom. */}
      <g transform="translate(500 0) rotate(90)">
        <Court />
      </g>
    </svg>
  ) : (
    <svg className={className} viewBox="-30 -30 1000 560" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <Court />
    </svg>
  );
}
