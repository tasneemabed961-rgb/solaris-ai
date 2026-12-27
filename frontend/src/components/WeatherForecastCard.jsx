function WeatherForecastCard({ weather }) {
  if (!weather || !weather.tomorrow) {
    return null;
  }

  const { city, tomorrow } = weather;
  const isLow = tomorrow.cloudCoverPct >= 60;
  const isModerate = tomorrow.cloudCoverPct >= 30 && tomorrow.cloudCoverPct < 60;

  const badgeText = isLow
    ? 'Low Solar Expected'
    : isModerate
      ? 'Moderate Solar Expected'
      : 'High Solar Expected';

  const badgeColor = isLow ? '#ef4444' : isModerate ? '#f59e0b' : '#22c55e';

  return (
    <section
      className="panel-card"
      style={{
        marginBottom: 20,
        borderLeft: `4px solid ${badgeColor}`,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          marginBottom: 12,
        }}
      >
        <h3 style={{ margin: 0 }}>
          Tomorrow Weather &amp; Solar Forecast ({city})
        </h3>
        <span
          style={{
            background: `${badgeColor}22`,
            color: badgeColor,
            padding: '4px 12px',
            borderRadius: 999,
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          {badgeText}
        </span>
      </div>

      <div className="systems-grid">
        <div className="system-tile">
          <div className="compare-meta">Sunshine Hours</div>
          <div className="compare-stat">{tomorrow.sunshineHours} h</div>
        </div>

        <div className="system-tile">
          <div className="compare-meta">Cloud Cover</div>
          <div className="compare-stat">{tomorrow.cloudCoverPct}%</div>
        </div>

        <div className="system-tile">
          <div className="compare-meta">Max Temperature</div>
          <div className="compare-stat">{tomorrow.tempMaxC}°C</div>
        </div>

        <div className="system-tile">
          <div className="compare-meta">Date</div>
          <div className="compare-stat" style={{ fontSize: '1.05rem' }}>
            {tomorrow.date}
          </div>
        </div>
      </div>

      <p style={{ marginTop: 12, marginBottom: 0, color: 'var(--text-secondary)' }}>
        {tomorrow.outlook}
      </p>
    </section>
  );
}

export default WeatherForecastCard;