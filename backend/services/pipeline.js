'use strict';

const { parseLog } = require('../agents/parserAgent');
const { matchRules } = require('../agents/ruleAgent');
const { analyzeWithAI } = require('../agents/aiAgent');
const { generateFixes } = require('../agents/fixAgent');
const { formatOutput } = require('../agents/formatterAgent');

/**
 * Run the full analysis pipeline:
 *   rawLogs → parserAgent → ruleAgent → (if no match) aiAgent → fixAgent → formatterAgent → output
 *
 * Each stage is wrapped in try/catch for graceful degradation.
 *
 * @param {string} rawLogs - Raw log text from the user
 * @returns {Promise<object>} Formatted analysis result
 */
async function runPipeline(rawLogs, options = {}) {
  const { model = 'gemini-2.0-flash', useRuleEngine = true } = options;
  const startTime = Date.now();
  let analysisMethod = 'heuristic';

  // ── Step 1: Parse logs ──────────────────────────────────────────────────────
  let parsedResult;
  try {
    parsedResult = parseLog(rawLogs);
  } catch (err) {
    console.error('Parser agent failed:', err.message);
    parsedResult = {
      cleanedLogs: rawLogs || '',
      errorLines: [],
      warningLines: [],
      metadata: {
        totalLines: rawLogs ? rawLogs.split(/\r?\n/).length : 0,
        filteredLines: 0,
        errorCount: 0,
        warningCount: 0,
        timestampFormat: 'unknown',
      },
    };
  }

  // ── Step 2: Match against rule engine ───────────────────────────────────────
  let ruleMatches = null;
  if (useRuleEngine) {
    try {
      ruleMatches = matchRules(parsedResult);
    } catch (err) {
      console.error('Rule agent failed:', err.message);
      ruleMatches = null;
    }
  }

  // ── Step 3: If no rules matched, try AI / heuristic analysis ────────────────
  let analysis;
  if (useRuleEngine && ruleMatches !== null && ruleMatches.length > 0) {
    analysisMethod = 'rule-engine';
    // Use the highest-severity rule match as primary analysis
    analysis = ruleMatches[0];
  } else {
    try {
      analysis = await analyzeWithAI(parsedResult, ruleMatches, model);
      analysisMethod = model === 'heuristic' ? 'heuristic' : (process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY) ? 'ai' : 'heuristic';
    } catch (err) {
      console.error('AI agent failed:', err.message);
      analysis = {
        issue: 'Analysis failed',
        rootCause: 'Both rule engine and AI analysis failed. Manual investigation recommended.',
        fixSteps: [
          'Review the raw log output manually',
          'Search error messages online for known solutions',
          'Check recent infrastructure or code changes',
        ],
        commands: ['tail -f /var/log/syslog', 'journalctl -xe'],
        severity: 'medium',
        category: 'general',
      };
      analysisMethod = 'heuristic';
    }
  }

  // ── Step 4: Generate enhanced fixes ─────────────────────────────────────────
  let fixResult;
  try {
    // Pass rule matches array or single analysis to fixAgent
    const fixInput = ruleMatches !== null && ruleMatches.length > 0 ? ruleMatches : analysis;
    fixResult = generateFixes(fixInput, parsedResult);
  } catch (err) {
    console.error('Fix agent failed:', err.message);
    fixResult = {
      issue: analysis.issue || 'Unknown issue',
      rootCause: analysis.rootCause || 'Unable to determine root cause.',
      severity: analysis.severity || 'medium',
      category: analysis.category || 'general',
      enhancedFixSteps: (analysis.fixSteps || []).map((s, i) => ({ step: i + 1, description: s })),
      commands: (analysis.commands || []).map((c) => ({ command: c, description: 'Run this command', dangerous: false })),
      configFixes: [],
      platformNotes: { linux: '', mac: '', windows: '' },
    };
  }

  // ── Step 5: Format the final output ─────────────────────────────────────────
  let output;
  try {
    output = formatOutput({
      parsedResult,
      ruleMatches,
      analysis,
      fixResult,
      analysisMethod,
      startTime,
    });
  } catch (err) {
    console.error('Formatter agent failed:', err.message);
    const processingTime = Date.now() - startTime;
    output = {
      id: require('uuid').v4(),
      timestamp: new Date().toISOString(),
      severity: { level: analysis.severity || 'medium', label: 'Medium', badge: 'MEDIUM' },
      issue: analysis.issue || 'Analysis completed with formatting errors',
      rootCause: analysis.rootCause || 'Unknown',
      fixSteps: (analysis.fixSteps || []).map((s, i) => ({ step: i + 1, description: s })),
      commands: (analysis.commands || []).map((c) => ({ command: c, description: '', dangerous: false })),
      configFixes: [],
      platformNotes: { linux: '', mac: '', windows: '' },
      metadata: {
        analysisMethod,
        processingTime: `${processingTime}ms`,
        logStats: parsedResult.metadata || {},
      },
    };
  }

  return output;
}

module.exports = { runPipeline };
