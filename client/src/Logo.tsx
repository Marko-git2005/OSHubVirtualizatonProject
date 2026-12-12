export function OSHubLogo({ className = '' }: { className?: string }) {
  return (
    <svg className={`oshub-logo ${className}`} viewBox="0 0 44 44" role="img" aria-label="OSHub">
      <defs>
        <linearGradient id="oshub-logo-gradient" x1="5" y1="4" x2="39" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#35d9ff" />
          <stop offset="0.52" stopColor="#7b61ff" />
          <stop offset="1" stopColor="#ff48c7" />
        </linearGradient>
      </defs>
      <path className="logo-shell" d="M22 2.8 38.6 12.4v19.2L22 41.2 5.4 31.6V12.4L22 2.8Z" />
      <path className="logo-circuit" d="M13 14.2h6.1l3 3.1h8.8M13 29.8h6.1l3-3.1h8.8" />
      <path className="logo-prompt" d="m13.2 19 4.2 3-4.2 3M20.3 25h6.4" />
      <circle cx="32.2" cy="17.3" r="1.7" />
      <circle cx="32.2" cy="26.7" r="1.7" />
    </svg>
  );
}
