// ============================================================================
// SOLARIS AI - Gemini Advisor Service (with clean rule_engine_fallback)
// ============================================================================

async function askGeminiAdvisor({ question, systemContext, weather }) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return null; // Signal caller to use rule_engine_fallback
  }

  const prompt = `
You are SOLARIS AI, a smart solar energy advisor.
Answer the user's question concisely, clearly, and practically in the SAME language as the question (Arabic if asked in Arabic, English if asked in English).

System Context:
${JSON.stringify(systemContext, null, 2)}

Tomorrow's Weather & Solar Forecast:
${JSON.stringify(weather, null, 2)}

User Question:
${question}
  `.trim();

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? text.trim() : null;
}

module.exports = { askGeminiAdvisor };