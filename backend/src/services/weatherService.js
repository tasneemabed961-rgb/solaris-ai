// ============================================================================
// SOLARIS AI - Weather & Solar Forecast Service (Open-Meteo - No API Key)
// ============================================================================

const CITY_COORDS = {
  beirut: { lat: 33.8938, lon: 35.5018, label: 'Beirut' },
  sidon: { lat: 33.5606, lon: 35.3758, label: 'Sidon' },
  saida: { lat: 33.5606, lon: 35.3758, label: 'Sidon' },
  tripoli: { lat: 34.4367, lon: 35.8497, label: 'Tripoli' },
  zahle: { lat: 33.8463, lon: 35.902, label: 'Zahle' },
};

function resolveCoords(locationName = '') {
  const lower = String(locationName).toLowerCase();
  for (const [key, coords] of Object.entries(CITY_COORDS)) {
    if (lower.includes(key)) return coords;
  }
  return CITY_COORDS.beirut; // default
}

async function getSolarWeatherForecast(locationName = 'beirut') {
  const { lat, lon, label } = resolveCoords(locationName);
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${lat}&longitude=${lon}` +
    `&daily=shortwave_radiation_sum,sunshine_duration,cloud_cover_mean,temperature_2m_max` +
    `&timezone=auto&forecast_days=2`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Weather API error: ${response.status}`);
  }

  const data = await response.json();
  const daily = data?.daily || {};

  const tomorrowRadiation = Number(daily.shortwave_radiation_sum?.[1] ?? 0); // MJ/m²
  const tomorrowCloud = Number(daily.cloud_cover_mean?.[1] ?? 0); // %
  const tomorrowSunHours = Number(((daily.sunshine_duration?.[1] ?? 0) / 3600).toFixed(1));
  const tomorrowTempMax = Number(daily.temperature_2m_max?.[1] ?? 0);

  let solarOutlook = 'High solar generation expected';
  if (tomorrowCloud >= 60) {
    solarOutlook = 'Low solar generation expected (cloudy) — reduce heavy loads';
  } else if (tomorrowCloud >= 30) {
    solarOutlook = 'Moderate solar generation expected (partly cloudy)';
  }

  return {
    city: label,
    tomorrow: {
      date: daily.time?.[1] || '',
      radiationMjM2: tomorrowRadiation,
      cloudCoverPct: tomorrowCloud,
      sunshineHours: tomorrowSunHours,
      tempMaxC: tomorrowTempMax,
      outlook: solarOutlook,
    },
  };
}

module.exports = { getSolarWeatherForecast };