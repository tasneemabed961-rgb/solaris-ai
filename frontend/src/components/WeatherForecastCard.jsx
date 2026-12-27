// ============================================================================
// SOLARIS AI - Standalone Weather & Solar Forecast Card
// Displays tomorrow's Open-Meteo forecast cleanly on the Weather page.
// ============================================================================

function WeatherForecastCard({ weather }) {
  if (!weather || !weather.tomorrow) {
    return null;
  }

  const { city, tomorrow } = weather;
  const cloudCover = Number(tomorrow.cloudCoverPct) || 0;
  const isLow = cloudCover >= 60;
  const isModerate = cloudCover >= 30 && cloudCover < 60;

  const badgeText = isLow
    ? 'Low Solar Expected'
    : isModerate
      ? 'Moderate Solar Expected'
      : 'High Solar Expected';

  const tone = isLow
    ? {
        color: 'var(--status-critical)',
        bg: 'rgba(248, 113, 113, 0.14)',
        border: 'rgba(248, 113, 113, 0.35)',
      }
    : isModerate
      ? {
          color: 'var(--accent-solar)',
          bg: 'var(--accent-solar-dim)',
          border: 'rgba(245, 158, 11, 0.35)',
        }
      : {
          color: 'var(--status-good)',
          bg: 'var(--accent-green-dim)',
          border: 'rgba(74, 222, 128, 0.35)',
        };

  const solarKwhM2 = ((Number(tomorrow.radiationMjM2) || 0) * 0.2778).toFixed(1);

  return (
    <section
      className="panel-card"
      style={{
        marginBottom: 22,
        borderLeft: `3px solid ${tone.color}`,
        boxShadow: 'var(--shadow-glow-green), var(--shadow-card)',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, fontSize: '1.12rem', fontWeight: 700, letterSpacing: '-0.015em' }}>
            Tomorrow Weather &amp; Solar Forecast
          </h3>
          <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {city || 'Local Site'}
          </span>
        </div>

        <span
          style={{
            backgroundColor: tone.bg,
            color: tone.color,
            border: `1px solid ${tone.border}`,
            padding: '5px 13px',
            borderRadius: 999,
            fontSize: '0.8rem',
            fontWeight: 600,
            letterSpacing: '0.02em',
          }}
        >
          {badgeText}
        </span>
      </div>

      <div className="systems-grid">
        <div className="system-tile">
          <div className="compare-meta" style={{ marginTop: 0 }}>Sunshine Hours</div>
          <div className="compare-stat" style={{ marginTop: 6 }}>{tomorrow.sunshineHours} h</div>
        </div>

        <div className="system-tile">
          <div className="compare-meta" style={{ marginTop: 0 }}>Solar Radiation</div>
          <div className="compare-stat" style={{ marginTop: 6, color: 'var(--accent-solar)' }}>
            {solarKwhM2} kWh/m²
          </div>
        </div>

        <div className="system-tile">
          <div className="compare-meta" style={{ marginTop: 0 }}>Cloud Cover</div>
          <div className="compare-stat" style={{ marginTop: 6 }}>{cloudCover}%</div>
        </div>

        <div className="system-tile">
          <div className="compare-meta" style={{ marginTop: 0 }}>Max Temperature</div>
          <div className="compare-stat" style={{ marginTop: 6 }}>{tomorrow.tempMaxC}°C</div>
        </div>

        <div className="system-tile">
          <div className="compare-meta" style={{ marginTop: 0 }}>Date</div>
          <div className="compare-stat" style={{ marginTop: 6, fontSize: '1.05rem', color: 'var(--text-secondary)' }}>
            {tomorrow.date}
          </div>
        </div>
      </div>

      {tomorrow.outlook && (
        <p
          style={{
            marginTop: 14,
            marginBottom: 0,
            paddingTop: 12,
            borderTop: '1px solid var(--border-subtle)',
            color: 'var(--text-secondary)',
            fontSize: '0.9rem',
          }}
        >
          {tomorrow.outlook}
        </p>
      )}
    </section>
  );
}

export default WeatherForecastCard;