// Live Editor logo: code brackets with a live dot, LP monochrome theme.
const Logo = ({ size = 32, wordmark = false, subtitle = null }) => (
  <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="Live Editor" style={{ flexShrink: 0, display: "block" }}>
      <rect x="2" y="2" width="60" height="60" rx="14" fill="#000000" stroke="#404040" strokeWidth="2" />
      <path d="M23 21 L13.5 32 L23 43" fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M41 21 L50.5 32 L41 43" fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="3.6" fill="#059669" />
    </svg>
    {wordmark && (
      <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.15, textAlign: "left" }}>
        <span style={{ fontSize: Math.max(14, size * 0.52), fontWeight: 700, letterSpacing: "-0.02em", color: "#ffffff" }}>
          Live Editor
        </span>
        {subtitle && (
          <span style={{ fontSize: "11px", color: "#a3a3a3", fontWeight: 400 }}>{subtitle}</span>
        )}
      </span>
    )}
  </span>
);

export default Logo;
