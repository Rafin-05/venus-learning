export default function VenusLoading({label = 'Loading…'}: {label?: string}) {
  return (
    <div className="venus-loading" role="status" aria-live="polite" aria-label={label}>
      <div className="venus-loading-card">
        <div className="venus-loading-brand" aria-hidden="true">
          <span className="venus-loading-mark">V</span>
          <span>VENUS LEARNING</span>
        </div>
        <div className="venus-loading-spinner" aria-hidden="true" />
        <p aria-hidden="true">Loading...</p>
        <span className="venus-loading-sr-only">{label}</span>
      </div>
    </div>
  );
}
