// In dev, Vite proxies /api to the local backend (see vite.config.js).
// In production (e.g. frontend on Vercel, backend on Render), set VITE_API_URL
// to the deployed backend's origin, e.g. https://logiq-backend.onrender.com
const API_ORIGIN = import.meta.env.VITE_API_URL || '';
const BASE = `${API_ORIGIN}/api`;

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg = typeof body.error === 'string' ? body.error : body.error?.message || `Request failed: ${res.status}`;
    throw new Error(msg);
  }

  return res.json();
}

export async function analyzeLog(input, settings = {}) {
  return request('/analyze', {
    method: 'POST',
    body: JSON.stringify({
      logs: input,
      model: settings.aiModel || 'gemini-2.0-flash',
      useRuleEngine: settings.useRuleEngine !== false,
    }),
  });
}

export async function fixConfig(content, type, settings = {}) {
  return request('/fix-config', {
    method: 'POST',
    body: JSON.stringify({
      content,
      type,
      model: settings.aiModel || 'gemini-2.0-flash',
    }),
  });
}

export async function getSettings() {
  return request('/settings');
}

export async function updateSettings(settings) {
  return request('/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

export async function getSamples() {
  return request('/samples/logs');
}

export async function getSampleConfigs() {
  return request('/samples/configs');
}

export async function getHistory() {
  return request('/analyze/history');
}

export async function getHistoryItem(id) {
  return request(`/analyze/history/${id}`);
}

export async function chatWithAI(message, context = {}) {
  return request('/chat', {
    method: 'POST',
    body: JSON.stringify({ message, context }),
  });
}

export default {
  analyzeLog,
  fixConfig,
  getSamples,
  getSampleConfigs,
  getHistory,
  getHistoryItem,
};
