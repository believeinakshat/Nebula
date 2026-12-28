/** The Sila logo: two people, and two hooks holding on to each other. Together they make an S. */
export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="22" fill="#373f51" />
      <g fill="none" strokeLinecap="round" strokeWidth="8.6"><path stroke="#fc6471" d="M58 22H42.1a15.8 15.8 0 0 0 0 31.6H54" /><path stroke="#008dd5" d="M38 74H53.9a15.8 15.8 0 0 0 0-31.6H42" /></g>
      <g fill="#f1edee"><circle cx="72.5" cy="22" r="5.4" /><circle cx="23.5" cy="74" r="5.4" /></g>
    </svg>
  );
}
