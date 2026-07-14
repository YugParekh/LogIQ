const { DEVOPS_RULES } = require('../utils/patterns');

/**
 * Match parsed log lines against the DevOps rule engine.
 *
 * @param {object} parsedResult - Output from parserAgent.parseLog()
 * @returns {Array|null} Array of matched rules, or null if none matched
 */
function matchRules(parsedResult) {
  if (!parsedResult) return null;

  const { errorLines = [], warningLines = [] } = parsedResult;
  const linesToCheck = [...errorLines, ...warningLines];

  if (linesToCheck.length === 0) return null;

  // Track matched rule IDs to deduplicate
  const matchedIds = new Set();
  const matches = [];

  for (const line of linesToCheck) {
    for (const rule of DEVOPS_RULES) {
      // Skip if we already matched this rule
      if (matchedIds.has(rule.id)) continue;

      // Reset lastIndex for global regexes
      const re = new RegExp(rule.pattern.source, rule.pattern.flags);
      if (re.test(line)) {
        matchedIds.add(rule.id);
        matches.push({
          matched: true,
          ruleId: rule.id,
          issue: rule.issue,
          severity: rule.severity,
          category: rule.category,
          rootCause: rule.rootCause,
          fixSteps: [...rule.fixSteps],
          commands: [...rule.commands],
          matchedLine: line,
        });
      }
    }
  }

  return matches.length > 0 ? matches : null;
}

module.exports = { matchRules };
