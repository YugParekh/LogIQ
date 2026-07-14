'use strict';

const express = require('express');
const router = express.Router();
const { runPipeline } = require('../services/pipeline');
const history = require('../services/historyStore');

// POST / — Analyze logs
router.post('/', async (req, res, next) => {
  try {
    const { logs, model, useRuleEngine } = req.body;

    if (!logs || typeof logs !== 'string' || logs.trim().length === 0) {
      return res.status(400).json({
        error: {
          message: 'Request body must include a non-empty "logs" string.',
          status: 400,
        },
      });
    }

    const options = {
      model: model || 'gemini-2.0-flash',
      useRuleEngine: useRuleEngine !== false,
    };
    const result = await runPipeline(logs, options);
    history.addEntry({
      type: 'analysis',
      input: logs,
      result: result,
      timestamp: new Date().toISOString(),
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /history — Return all history entries
router.get('/history', (req, res) => {
  res.json({
    count: history.getCount(),
    entries: history.getAll(),
  });
});

// GET /history/:id — Return a single history entry
router.get('/history/:id', (req, res) => {
  const entry = history.getById(req.params.id);

  if (!entry) {
    return res.status(404).json({
      error: {
        message: `History entry with id "${req.params.id}" not found.`,
        status: 404,
      },
    });
  }

  res.json(entry);
});

// DELETE /history — Clear all history
router.delete('/history', (req, res) => {
  history.clear();
  res.json({ message: 'History cleared.', count: 0 });
});

module.exports = router;
