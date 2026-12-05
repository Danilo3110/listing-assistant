import {
  LOGO_COLORS,
  LOGO_HOLE,
  LOGO_LINE_WIDTH,
  LOGO_LINES,
  LOGO_RADIUS,
  LOGO_SIZE,
  LOGO_TAG,
  LOGO_TAG_STROKE,
  LOGO_TRANSFORM,
} from '@/lib/logo';

/** The app's logo mark: the same drawing as the favicon and the home-screen icon. */
export default function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox={`0 0 ${LOGO_SIZE} ${LOGO_SIZE}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width={LOGO_SIZE} height={LOGO_SIZE} rx={LOGO_RADIUS} fill={LOGO_COLORS.background} />
      <g transform={LOGO_TRANSFORM}>
        <path
          d={LOGO_TAG}
          fill={LOGO_COLORS.tag}
          stroke={LOGO_COLORS.tag}
          strokeWidth={LOGO_TAG_STROKE}
          strokeLinejoin="round"
        />
        <circle {...LOGO_HOLE} fill={LOGO_COLORS.hole} />
        <path
          d={LOGO_LINES}
          stroke={LOGO_COLORS.background}
          strokeWidth={LOGO_LINE_WIDTH}
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}
