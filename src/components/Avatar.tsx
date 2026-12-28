/** Initials in a circle. */
export function Avatar({ name }: { name: string }) {
  const parts = name.trim().split(/\s+/).map((part) => [...part]);
  const initials = parts.length > 1 ? (parts[0][0] ?? "") + (parts[1][0] ?? "") : parts[0].slice(0, 2).join("");
  return <span className="avatar" data-tone={[...name].reduce((n, c) => n + c.codePointAt(0)!, 0) % 4} aria-hidden="true">{initials.toUpperCase()}</span>;
}
