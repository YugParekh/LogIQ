/**
 * Generate a Markdown incident report from analysis results.
 */
export function generateMarkdownReport(result, input = '') {
  if (!result) return '';

  const sev = typeof result.severity === 'object'
    ? (result.severity.label || result.severity.level || 'Unknown')
    : (result.severity || 'Unknown');

  const method = result.metadata?.analysisMethod || result.method || 'unknown';
  const category = result.category || result.metadata?.category || 'General';
  const ts = result.timestamp || new Date().toISOString();

  const lines = [
    `# Incident Report`,
    ``,
    `**Generated:** ${new Date(ts).toLocaleString()}  `,
    `**Severity:** ${sev}  `,
    `**Category:** ${category}  `,
    `**Analysis Method:** ${method}  `,
    ``,
    `---`,
    ``,
    `## Issue`,
    ``,
    result.issue || 'No issue identified.',
    ``,
  ];

  if (result.rootCause || result.root_cause) {
    lines.push(`## Root Cause`, ``, result.rootCause || result.root_cause, ``);
  }

  const rawSteps = result.fixSteps || result.fix_steps || [];
  if (rawSteps.length > 0) {
    lines.push(`## Fix Steps`, ``);
    rawSteps.forEach((s, i) => {
      const desc = typeof s === 'string' ? s : (s.description || s.text || JSON.stringify(s));
      lines.push(`${i + 1}. ${desc}`);
    });
    lines.push(``);
  }

  const cmds = result.commands || [];
  if (cmds.length > 0) {
    lines.push(`## Commands`, ``);
    cmds.forEach(c => {
      const cmd = typeof c === 'string' ? c : (c.command || c.cmd || JSON.stringify(c));
      const desc = typeof c === 'object' ? (c.description || '') : '';
      const danger = typeof c === 'object' && c.dangerous ? ' ⚠️ DANGEROUS' : '';
      if (desc) lines.push(`> ${desc}${danger}`);
      lines.push('```bash', cmd, '```', ``);
    });
  }

  const configFixes = result.configFixes || result.config_fixes || [];
  if (configFixes.length > 0) {
    lines.push(`## Config Fixes`, ``);
    configFixes.forEach(fix => {
      if (fix.description) lines.push(`### ${fix.description}`, ``);
      if (fix.corrected) lines.push('```', fix.corrected, '```', ``);
    });
  }

  if (input) {
    lines.push(`---`, ``, `## Original Log Input`, ``, '```', input.slice(0, 2000), '```', ``);
  }

  return lines.join('\n');
}

/**
 * Download a string as a file.
 */
export function downloadFile(content, filename, mimeType = 'text/markdown') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
