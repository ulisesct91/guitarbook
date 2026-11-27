/**
 * GuitarBook mark: an open songbook whose gutter is a guitar's six strings,
 * with the sound hole as an amber ring. Decorative; the name sits beside it.
 */
export default function BrandMark({ size = 36 }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <rect width="36" height="36" rx="10" fill="#2d5d45" />
      {/* Two pages */}
      <path d="M8 10.5c3.2-.9 6.3-.5 9.2 1.2v15c-2.9-1.6-6-2-9.2-1.2z" fill="#f6f3ea" opacity="0.94" />
      <path d="M28 10.5c-3.2-.9-6.3-.5-9.2 1.2v15c2.9-1.6 6-2 9.2-1.2z" fill="#f6f3ea" opacity="0.8" />
      {/* Strings running down the gutter */}
      <g stroke="#193629" strokeWidth="0.55" opacity="0.55">
        <path d="M10.5 13.2v10.4M12.5 12.9v10.4M14.5 13v10.4" />
        <path d="M21.5 13v10.4M23.5 12.9v10.4M25.5 13.2v10.4" />
      </g>
      {/* Sound hole */}
      <circle cx="18" cy="18.6" r="3.3" fill="none" stroke="#d9b273" strokeWidth="1.6" />
    </svg>
  );
}
