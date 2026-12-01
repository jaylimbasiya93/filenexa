export function BrandLogo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="filenexa-bg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="10" fill="url(#filenexa-bg)" />
      {/* Document body */}
      <path
        d="M12.5 9.5H22.2L27.5 14.8V29C27.5 29.8284 26.8284 30.5 26 30.5H12.5C11.6716 30.5 11 29.8284 11 29V11C11 10.1716 11.6716 9.5 12.5 9.5Z"
        fill="white"
        fillOpacity="0.96"
      />
      {/* Folded corner */}
      <path d="M22 9.5V15H27.5L22 9.5Z" fill="#BFDBFE" />
      {/* Stylized N / nexus conversion glyph */}
      <path
        d="M15.2 25.5V17.8L22.8 25.5V17.8"
        stroke="#2563EB"
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
