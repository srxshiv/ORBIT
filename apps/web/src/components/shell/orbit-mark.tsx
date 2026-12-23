/** ORBIT's mark: a body and the path around it. */
export function OrbitMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <ellipse
        cx="12"
        cy="12"
        rx="10"
        ry="5.2"
        transform="rotate(-28 12 12)"
        stroke="currentColor"
        strokeWidth="1.4"
        opacity="0.55"
      />
      <circle cx="12" cy="12" r="3.1" fill="currentColor" />
      <circle cx="20.4" cy="7.4" r="1.5" className="fill-brand" />
    </svg>
  );
}
