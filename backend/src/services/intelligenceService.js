// ============================================================================
// SOLARIS AI - Intelligence, Anomaly Detection, Scheduling & Advisor Service
// English-only intent-aware fallback + Weather Forecast + Gemini/OpenAI.
// ============================================================================

const { getSolarWeatherForecast } = require('./weatherService');
const { askGeminiAdvisor } = require('./aiAdvisorService');

/**
 * Computes simple statistical anomalies from recent energy logs.
 * Never claims confirmed physical appliance faults from aggregate telemetry.
 */
function detectAnomalies(logs = [], minSocPct = 20) {
  if (!Array.isArray(logs) || logs.length === 0) return [];

  const anomalies = [];
  const loads = logs.map((r) => Number(r.load_kw || 0));
  const avgLoad = loads.reduce((a, b) => a + b, 0) / loads.length;

  const latest = logs[logs.length - 1];
  const latestLoad = Number(latest.load_kw || 0);
  const latestSolar = Number(latest.solar_kw || 0);
  const latestSoc = Number(latest.battery_soc_pct ?? 100);

  if (avgLoad > 0 && latestLoad > avgLoad * 1.65) {
    anomalies.push({
      detected_at: latest.recorded_at,
      severity: 'warning',
      metric_name: 'load_kw',
      observed_value: Number(latestLoad.toFixed(3)),
      expected_value: Number(avgLoad.toFixed(3)),
      message: 'Household load is significantly above the recent average.',
      investigation_hint:
        'Check recently switched-on heavy loads; aggregate telemetry cannot confirm a faulty device.',
    });
  }

  if (latestSoc <= Number(minSocPct) + 5) {
    anomalies.push({
      detected_at: latest.recorded_at,
      severity: latestSoc <= Number(minSocPct) ? 'critical' : 'warning',
      metric_name: 'battery_soc_pct',
      observed_value: Number(latestSoc.toFixed(2)),
      expected_value: Number(minSocPct),
      message: 'Battery state of charge is near or below the minimum reserve limit.',
      investigation_hint:
        'Reduce optional loads or switch to grid/generator backup if available.',
    });
  }

  const hour = new Date(latest.recorded_at).getHours();
  if (hour >= 10 && hour <= 15 && latestSolar < 0.35) {
    anomalies.push({
      detected_at: latest.recorded_at,
      severity: 'info',
      metric_name: 'solar_kw',
      observed_value: Number(latestSolar.toFixed(3)),
      expected_value: 1.5,
      message: 'Solar generation during midday hours is lower than expected.',
      investigation_hint:
        'Verify weather conditions, shading, inverter status, or panel cleanliness.',
    });
  }

  return anomalies;
}

/**
 * Generates explainable scheduling recommendations for flexible appliances.
 */
function buildSchedules(appliances = [], peakSolarHours = '10:30 - 14:30') {
  const flexible = appliances.filter((a) => a.schedule_type === 'flexible');

  return flexible.map((app) => {
    const priorityNote =
      app.priority === 'essential'
        ? 'Essential load: prioritize uninterrupted coverage.'
        : app.priority === 'important'
          ? 'Important load: align with midday solar surplus when possible.'
          : 'Optional load: shift to peak solar window to minimize battery discharge.';

    return {
      appliance_id: app.id,
      appliance_name: app.name,
      priority: app.priority,
      recommended_window: app.preferred_window || peakSolarHours,
      duration_hours: Number(app.duration_hours || app.estimated_daily_hours || 1),
      explanation: `${priorityNote} Rated at ${app.rated_watts} W.`,
    };
  });
}

/**
 * English-only, intent-aware fallback answer grounded in DB telemetry and schedules.
 */
function buildSmartFallbackAnswer({ question, context, weather }) {
  const q = String(question || '').trim().toLowerCase();
  const {
    systemName,
    latest,
    totals,
    schedules = [],
    schedulesCount = 0,
    anomaliesCount = 0,
  } = context;

  const soc = latest?.battery_soc_pct ?? null;
  const loadKw = Number(latest?.load_kw ?? 0);
  const solarKw = Number(latest?.solar_kw ?? 0);

  const asksWeather = /(weather|cloud|sun|forecast|rain|tomorrow|temp)/.test(q);
  const asksBattery = /(battery|soc|charge|night|last|enough|backup)/.test(q);
  const asksSolar = /(solar|production|generate|generation|panel|kwh|grid|total)/.test(q);
  const asksAnomaly = /(anomal|fault|issue|problem|error|alert|warning)/.test(q);
  const asksAppliance = /(wash|machine|dishwasher|iron|heater|ac|air|schedule|flexible|best time|run|appliance)/.test(q);

  if (asksWeather) {
    if (!weather?.tomorrow) {
      return 'Weather forecast is unavailable right now. Open the Weather Forecast page to retry.';
    }
    const t = weather.tomorrow;
    return `Tomorrow (${weather.city}, ${t.date}): ${t.sunshineHours}h sunshine, ${t.cloudCoverPct}% cloud cover, max ${t.tempMaxC}°C. ${t.outlook}.`;
  }

  if (asksAppliance) {
    const matched = schedules.find((s) =>
      q
        .split(/\s+/)
        .some(
          (word) =>
            word.length > 3 &&
            String(s.appliance_name || '').toLowerCase().includes(word)
        )
    );
    if (matched) {
      return `For ${matched.appliance_name} (${matched.priority} load), the scheduled window is ${matched.recommended_window}. ${matched.explanation}`;
    }
    const firstWindow = schedules[0]?.recommended_window || '10:30 - 14:30';
    return `Best window for flexible appliances on ${systemName} is ${firstWindow} (${schedulesCount} flexible schedule(s) configured).`;
  }

  if (asksBattery) {
    if (soc === null) {
      return `No battery SOC reading is available for ${systemName}. Run a 24h simulation first.`;
    }
    const note =
      soc >= 70
        ? 'healthy for typical overnight loads'
        : soc >= 40
          ? 'moderate; limit optional loads overnight'
          : 'low; reduce non-essential loads or use backup power';
    return `Battery SOC on ${systemName} is ${soc}% (current load: ${loadKw} kW) — ${note}.`;
  }

  if (asksSolar) {
    return `Last 24h on ${systemName}: Solar ${totals.solarKwh} kWh, Load ${totals.loadKwh} kWh, Grid import ${totals.gridKwh} kWh. Current solar output: ${solarKw} kW.`;
  }

  if (asksAnomaly) {
    return anomaliesCount === 0
      ? `No anomalies are flagged on ${systemName}.`
      : `${anomaliesCount} anomaly flag(s) detected on ${systemName}. Check Anomaly Detection for details.`;
  }

  return `Snapshot for ${systemName}: Solar ${solarKw} kW, Load ${loadKw} kW, Battery SOC ${soc ?? 'N/A'}%. Ask about a specific appliance, battery SOC, 24h totals, anomalies, or weather.`;
}

/**
 * Grounded AI Advisor answer using real DB metrics + Open-Meteo weather forecast.
 * Priority: Gemini API -> OpenAI API -> English-only intent-aware fallback.
 */
async function answerAdvisorQuestion({ question, context }) {
  const q = String(question || '').trim();
  const {
    systemName,
    propertyName,
    location,
    latest,
    totals,
    appliancesCount,
    schedulesCount,
    anomaliesCount,
  } = context;

  // 1) Fetch tomorrow's weather & solar forecast
  let weather = null;
  try {
    weather = await getSolarWeatherForecast(location || propertyName || systemName || 'beirut');
  } catch (_err) {
    weather = null;
  }

  // 2) Try Gemini AI first (only if GEMINI_API_KEY is set in backend/.env)
  try {
    const geminiText = await askGeminiAdvisor({
      question: q,
      systemContext: {
        systemName,
        latestReading: latest,
        totals24h: totals,
        appliancesCount,
        schedulesCount,
        anomaliesCount,
      },
      weather,
    });

    if (geminiText) {
      return {
        answer: geminiText,
        source: 'gemini_ai',
        grounded_metrics: { latest, totals },
        weather,
      };
    }
  } catch (_err) {
    // Fall through
  }

  // 3) Optional OpenAI fallback (only if OPENAI_API_KEY is set in backend/.env)
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'You are SOLARIS AI Energy Advisor. Answer concisely in English strictly using the provided database telemetry and schedules. Never invent readings or claim confirmed hardware faults.',
            },
            {
              role: 'user',
              content: `Context: ${JSON.stringify({ ...context, weather })}\nQuestion: ${q}`,
            },
          ],
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const text = data?.choices?.[0]?.message?.content?.trim();
        if (text) {
          return {
            answer: text,
            source: 'llm_grounded',
            grounded_metrics: { latest, totals },
            weather,
          };
        }
      }
    } catch (_err) {
      // Fall through
    }
  }

  // 4) English-only smart intent-aware fallback
  const smartAnswer = buildSmartFallbackAnswer({
    question: q,
    context,
    weather,
  });

  return {
    answer: smartAnswer,
    source: 'rule_engine_fallback',
    grounded_metrics: { latest, totals },
    weather,
  };
}

module.exports = {
  detectAnomalies,
  buildSchedules,
  answerAdvisorQuestion,
};