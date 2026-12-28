const STAR = "M0-20C2-7 7-2 20 0 7 2 2 7 0 20-2 7-7 2-20 0-7-2-2-7 0-20Z";

/** The Nebula logo: a star with two orbits. */
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="22" fill="#373f51" />
      <g fill="none" strokeLinecap="round" strokeWidth="7"><path stroke="#fc6471" d="M74 40a28 28 0 0 0-50-9" /><path stroke="#008dd5" d="M22 56a28 28 0 0 0 50 9" /></g>
      <path fill="#f1edee" d={STAR} transform="translate(48 48)" />
    </svg>
  );
}
