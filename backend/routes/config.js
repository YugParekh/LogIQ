'use strict';

const express = require('express');
const router = express.Router();
const { fixConfig } = require('../services/configFixer');
const history = require('../services/historyStore');

// POST /fix-config — Analyze and fix a configuration file
router.post('/fix-config', async (req, res, next) => {
  try {
    const { content, type } = req.body;

    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({
        error: {
          message: 'Request body must include a non-empty "content" string.',
          status: 400,
        },
      });
    }

    const validTypes = ['dockerfile', 'kubernetes', 'docker-compose'];
    if (!type || !validTypes.includes(type)) {
      return res.status(400).json({
        error: {
          message: `Request body must include a "type" field with one of: ${validTypes.join(', ')}`,
          status: 400,
        },
      });
    }

    const result = await fixConfig(content, type);
    history.addEntry({
      type: 'config-fix',
      configType: type,
      input: content,
      result: result,
      timestamp: new Date().toISOString(),
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// ── Settings ──
let appSettings = {
  aiModel: 'gemini-2.0-flash',
  useRuleEngine: true,
  useCveAudit: true,
  autoExportReports: false,
  maxLogLines: 10000,
};

router.get('/settings', (req, res) => {
  res.json(appSettings);
});

router.put('/settings', (req, res) => {
  appSettings = { ...appSettings, ...req.body };
  console.log('Settings updated:', appSettings);
  res.json(appSettings);
});

module.exports = router;
