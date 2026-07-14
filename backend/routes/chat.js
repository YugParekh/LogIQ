'use strict';

const express = require('express');
const router = express.Router();

/**
 * POST /api/chat
 * Send a follow-up question about an analysis result.
 * Body: { message: string, context?: { logs, result } }
 */
router.post('/', async (req, res) => {
  const { message, context } = req.body;

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: { message: 'A non-empty "message" is required.', status: 400 } });
  }

  const contextBlock = context
    ? [
        context.result?.issue ? `Current issue: ${context.result.issue}` : '',
        context.result?.rootCause ? `Root cause: ${context.result.rootCause}` : '',
        context.result?.severity ? `Severity: ${typeof context.result.severity === 'object' ? context.result.severity.level : context.result.severity}` : '',
        context.logs ? `Log excerpt:\n${context.logs.slice(0, 1500)}` : '',
      ].filter(Boolean).join('\n')
    : 'No analysis context provided.';

  const prompt = [
    'You are LogIQ, an expert DevOps assistant. The user is asking a follow-up question about a log analysis or config audit.',
    'Be concise, actionable, and specific. Use terminal commands when relevant. Keep answers under 200 words.',
    '',
    '## Analysis Context:',
    contextBlock,
    '',
    '## User Question:',
    message,
  ].join('\n');

  // Try Gemini
  if (process.env.GEMINI_API_KEY) {
    try {
      const apiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 512 },
          }),
        }
      );
      const data = await apiRes.json();
      const reply = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      if (reply) {
        return res.json({ reply, model: 'gemini-2.0-flash' });
      }
    } catch (err) {
      console.warn('Gemini chat failed:', err.message);
    }
  }

  // Try OpenAI
  if (process.env.OPENAI_API_KEY) {
    try {
      const OpenAI = require('openai');
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const response = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        temperature: 0.3,
        max_tokens: 512,
        messages: [
          { role: 'system', content: 'You are LogIQ, an expert DevOps assistant. Be concise and actionable.' },
          { role: 'user', content: prompt },
        ],
      });
      const reply = response.choices[0].message.content.trim();
      return res.json({ reply, model: 'gpt-4o-mini' });
    } catch (err) {
      console.warn('OpenAI chat failed:', err.message);
    }
  }

  // Heuristic fallback — generate a helpful static response
  const lowerMsg = message.toLowerCase();
  let reply = '';

  if (lowerMsg.includes('how') && lowerMsg.includes('fix')) {
    reply = context?.result?.fixSteps
      ? `Based on the analysis, here are the recommended steps:\n${(context.result.fixSteps || []).map((s, i) => `${i + 1}. ${typeof s === 'string' ? s : s.description}`).join('\n')}`
      : 'Run the analysis pipeline first to get fix recommendations.';
  } else if (lowerMsg.includes('command') || lowerMsg.includes('run')) {
    reply = context?.result?.commands
      ? `Suggested commands:\n${(context.result.commands || []).map(c => `$ ${typeof c === 'string' ? c : c.command}`).join('\n')}`
      : 'No commands available yet. Run an analysis first.';
  } else if (lowerMsg.includes('severity') || lowerMsg.includes('critical')) {
    const sev = context?.result?.severity;
    const level = typeof sev === 'object' ? sev.level : sev;
    reply = level ? `Current severity is **${level}**. ${level === 'critical' || level === 'high' ? 'Immediate action recommended.' : 'Monitor and address when convenient.'}` : 'No severity data. Run analysis first.';
  } else {
    reply = context?.result?.issue
      ? `The current analysis identified: "${context.result.issue}". ${context.result.rootCause ? `Root cause: ${context.result.rootCause}` : ''}\n\nTry asking "how to fix this?" or "what commands should I run?"`
      : 'No analysis loaded. Open a log file and run the pipeline, then ask me questions about the results.';
  }

  res.json({ reply, model: 'heuristic' });
});

module.exports = router;
