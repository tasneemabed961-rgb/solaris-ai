// ============================================================================
// SOLARIS AI - Intelligence, Anomaly Detection, Scheduling & Advisor Service
// Produces explainable, DB-grounded outputs with deterministic fallbacks.
// ============================================================================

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

  // 1. Sudden load spike relative to historical average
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

  // 2. Low battery SOC approaching or below configured minimum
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

  // 3. Daytime solar drop check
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
 * Grounded AI Advisor answer using real DB metrics.
 * Uses OpenAI-compatible API if OPENAI_API_KEY is set on backend; otherwise rule-based fallback.
 */
async function answerAdvisorQuestion({ question, context }) {
  const q = String(question || '').trim();
  const { systemName, latest, totals, appliancesCount, schedulesCount, anomaliesCount } = context;

  const fallbackAnswer = [
    `System: ${systemName} (source: ${latest?.data_source || 'none'}).`,
    latest
      ? `Latest reading at ${new Date(latest.recorded_at).toLocaleString()}: Solar ${latest.solar_kw} kW, Load ${latest.load_kw} kW, Battery SOC ${latest.battery_soc_pct ?? 'N/A'}%.`
      : 'No telemetry logs exist yet; run a 24h simulation first.',
    `24h totals: Solar ${totals.solarKwh} kWh, Load ${totals.loadKwh} kWh, Grid import ${totals.gridKwh} kWh.`,
    `Active context: ${appliancesCount} appliances, ${schedulesCount} flexible schedules, ${anomaliesCount} detected anomalies.`,
    'Recommendation: run flexible high-wattage appliances during midday solar peaks to reduce battery depletion.',
  ].join(' ');

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return {
      answer: fallbackAnswer,
      source: 'rule_engine_fallback',
      grounded_metrics: { latest, totals },
    };
  }

  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          {
            role: 'system',
            content:
              'You are SOLARIS AI Energy Advisor. Answer strictly using the provided database telemetry. Never invent readings or claim confirmed hardware faults.',
          },
          {
            role: 'user',
            content: `Context: ${JSON.stringify(context)}\nQuestion: ${q}`,
          },
        ],
      }),
    });

    if (!response.ok) {
      return {
        answer: fallbackAnswer,
        source: 'rule_engine_fallback',
        grounded_metrics: { latest, totals },
      };
    }

    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    return {
      answer: text || fallbackAnswer,
      source: text ? 'llm_grounded' : 'rule_engine_fallback',
      grounded_metrics: { latest, totals },
    };
  } catch (_err) {
    return {
      answer: fallbackAnswer,
      source: 'rule_engine_fallback',
      grounded_metrics: { latest, totals },
    };
  }
}

module.exports = {
  detectAnomalies,
  buildSchedules,
  answerAdvisorQuestion,
};