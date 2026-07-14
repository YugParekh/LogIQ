const { v4: uuidv4 } = require('uuid');

/**
 * Severity badge mapping.
 */
const SEVERITY_MAP = {
  critical: { level: 'critical', label: 'Critical', badge: 'CRITICAL' },
  high:     { level: 'high',     label: 'High',     badge: 'HIGH' },
  medium:   { level: 'medium',   label: 'Medium',   badge: 'MEDIUM' },
  low:      { level: 'low',      label: 'Low',      badge: 'LOW' },
  info:     { level: 'info',     label: 'Info',      badge: 'INFO' },
};

/**
 * Determine the analysis method used in the pipeline.
 *
 * @param {object} pipelineResult
 * @returns {'rule-engine'|'ai'|'heuristic'}
 */
function detectAnalysisMethod(pipelineResult) {
  if (pipelineResult.analysisMethod) {
    return pipelineResult.analysisMethod;
  }
  if (pipelineResult.ruleMatches && pipelineResult.ruleMatches.length > 0) {
    return 'rule-engine';
  }
  if (pipelineResult.aiUsed === true) {
    return 'ai';
  }
  return 'heuristic';
}

/**
 * Format a fix step into the structured output format.
 * Accepts either a string or an already-structured object from fixAgent.
 */
function formatFixStep(step, index) {
  if (typeof step === 'string') {
    return { step: index + 1, description: step };
  }
  // Already structured by fixAgent
  return {
    step: step.step || index + 1,
    description: step.description || String(step),
    ...(step.command ? { command: step.command } : {}),
  };
}

/**
 * Format a command entry. Accepts string or structured object from fixAgent.
 */
function formatCommand(cmd) {
  if (typeof cmd === 'string') {
    return { command: cmd, description: 'Run this command to diagnose or fix the issue', dangerous: false };
  }
  return {
    command: cmd.command || String(cmd),
    description: cmd.description || 'Run this command to diagnose or fix the issue',
    dangerous: Boolean(cmd.dangerous),
  };
}

/**
 * Format a config fix entry.
 */
function formatConfigFix(fix) {
  return {
    type: fix.type || 'config',
    ...(fix.original ? { original: fix.original } : {}),
    corrected: fix.corrected || '',
    description: fix.description || 'Corrected configuration',
  };
}

/**
 * Format the full pipeline result into the final API response.
 *
 * @param {object} pipelineResult - Combined result from all agents in the pipeline.
 *   Expected shape:
 *   {
 *     parsedResult: object,        // from parserAgent
 *     ruleMatches: Array|null,     // from ruleAgent
 *     analysis: object,            // from aiAgent or ruleAgent (issue, rootCause, fixSteps, commands, severity, category)
 *     fixResult: object,           // from fixAgent (enhancedFixSteps, commands, configFixes, platformNotes)
 *     analysisMethod: string,      // optional override
 *     aiUsed: boolean,             // optional flag
 *     startTime: number,           // optional performance.now() start
 *   }
 * @returns {object} Structured final response
 */
function formatOutput(pipelineResult) {
  const {
    parsedResult = {},
    ruleMatches,
    analysis = {},
    fixResult = {},
    startTime,
  } = pipelineResult;

  const id = uuidv4();
  const timestamp = new Date().toISOString();

  // Severity
  const severityLevel = fixResult.severity || analysis.severity || 'medium';
  const severity = SEVERITY_MAP[severityLevel] || SEVERITY_MAP.medium;

  // Issue and root cause
  const issue = fixResult.issue || analysis.issue || 'Unknown issue';
  const rootCause = fixResult.rootCause || analysis.rootCause || 'Unable to determine root cause.';

  // Fix steps — prefer fixAgent enhanced steps, fall back to analysis steps
  const rawFixSteps = fixResult.enhancedFixSteps || analysis.fixSteps || [];
  const fixSteps = rawFixSteps.map((s, i) => formatFixStep(s, i));

  // Commands — prefer fixAgent enhanced commands, fall back to analysis commands
  const rawCommands = fixResult.commands || analysis.commands || [];
  const commands = rawCommands.map(formatCommand);

  // Config fixes
  const rawConfigFixes = fixResult.configFixes || [];
  const configFixes = rawConfigFixes.map(formatConfigFix);

  // Platform notes
  const platformNotes = fixResult.platformNotes || {
    linux: 'No platform-specific notes available.',
    mac: 'No platform-specific notes available.',
    windows: 'No platform-specific notes available.',
  };

  // Metadata
  const analysisMethod = detectAnalysisMethod(pipelineResult);
  const processingTime = startTime ? `${(Date.now() - startTime)}ms` : 'unknown';
  const logStats = parsedResult.metadata || {
    totalLines: 0,
    filteredLines: 0,
    errorCount: 0,
    warningCount: 0,
    timestampFormat: 'unknown',
  };

  return {
    id,
    timestamp,
    severity,
    issue,
    rootCause,
    fixSteps,
    commands,
    configFixes,
    platformNotes,
    metadata: {
      analysisMethod,
      processingTime,
      logStats,
    },
  };
}

module.exports = { formatOutput };
