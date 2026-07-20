const {
  ANSI_REGEX,
  TIMESTAMP_PATTERNS,
  ERROR_PATTERNS,
  WARNING_PATTERNS,
  NOISE_PATTERNS,
  DEVOPS_RULES,
} = require('../utils/patterns');

/**
 * Month name abbreviation map for timestamp parsing.
 */
const MONTH_MAP = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04',
  May: '05', Jun: '06', Jul: '07', Aug: '08',
  Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

/**
 * Detect which timestamp format is dominant in the log text.
 */
function detectTimestampFormat(text) {
  for (const tp of TIMESTAMP_PATTERNS) {
    const re = new RegExp(tp.regex.source, tp.regex.flags);
    const matches = text.match(re);
    if (matches && matches.length > 0) {
      return tp.format;
    }
  }
  return 'unknown';
}

/**
 * Convert a single timestamp string to ISO 8601 based on its detected format.
 */
function toISO(raw, format) {
  try {
    switch (format) {
      case 'iso8601':
        // Already ISO — just ensure it parses
        return new Date(raw).toISOString();

      case 'clf': {
        // 15/Jan/2024:10:30:00 +0000
        const m = raw.match(/(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):(\d{2})\s([+-]\d{4})/);
        if (!m) return raw;
        const month = MONTH_MAP[m[2]] || '01';
        const iso = `${m[3]}-${month}-${m[1]}T${m[4]}:${m[5]}:${m[6]}${m[7].slice(0, 3)}:${m[7].slice(3)}`;
        return new Date(iso).toISOString();
      }

      case 'syslog': {
        // Jan 15 10:30:00 — no year, assume current year
        const m = raw.match(/([A-Za-z]{3})\s+(\d{1,2})\s(\d{2}):(\d{2}):(\d{2})/);
        if (!m) return raw;
        const year = new Date().getFullYear();
        const month = MONTH_MAP[m[1]] || '01';
        const day = m[2].padStart(2, '0');
        return new Date(`${year}-${month}-${day}T${m[3]}:${m[4]}:${m[5]}Z`).toISOString();
      }

      case 'us': {
        // 01/15/2024 10:30:00
        const m = raw.match(/(\d{2})\/(\d{2})\/(\d{4})\s(\d{2}):(\d{2}):(\d{2})/);
        if (!m) return raw;
        return new Date(`${m[3]}-${m[1]}-${m[2]}T${m[4]}:${m[5]}:${m[6]}Z`).toISOString();
      }

      case 'epoch': {
        const num = parseInt(raw, 10);
        // 13-digit = milliseconds, 10-digit = seconds
        const ms = raw.length >= 13 ? num : num * 1000;
        return new Date(ms).toISOString();
      }

      case 'go': {
        // 2024-01-15 10:30:00.000000000 +0000 UTC
        const m = raw.match(/(\d{4}-\d{2}-\d{2})\s(\d{2}:\d{2}:\d{2})(?:\.\d+)?\s([+-]\d{4})/);
        if (!m) return raw;
        const tz = `${m[3].slice(0, 3)}:${m[3].slice(3)}`;
        return new Date(`${m[1]}T${m[2]}${tz}`).toISOString();
      }

      default:
        return raw;
    }
  } catch {
    return raw;
  }
}

/**
 * Normalize all timestamps in a text block to ISO 8601.
 */
function normalizeTimestamps(text, format) {
  if (format === 'unknown') return text;

  const tp = TIMESTAMP_PATTERNS.find((p) => p.format === format);
  if (!tp) return text;

  const re = new RegExp(tp.regex.source, tp.regex.flags);
  return text.replace(re, (match) => toISO(match, format));
}

/**
 * Determine whether a line is an error, warning, or other.
 */
function categorizeLine(line) {
  for (const pat of ERROR_PATTERNS) {
    if (pat.test(line)) return 'error';
  }
  for (const pat of WARNING_PATTERNS) {
    if (pat.test(line)) return 'warning';
  }
  // A line can carry a strong, specific DevOps signal (ECONNREFUSED,
  // OOMKilled, CrashLoopBackOff, EADDRINUSE, etc.) without containing a
  // generic word like "error" or "failed". Without this check those lines
  // are dropped as noise before the rule engine ever gets to see them.
  for (const rule of DEVOPS_RULES) {
    const re = new RegExp(rule.pattern.source, rule.pattern.flags);
    if (re.test(line)) return 'error';
  }
  return 'other';
}

/**
 * Check if a line is noise (blank, separator, debug/trace).
 */
function isNoise(line) {
  for (const pat of NOISE_PATTERNS) {
    if (pat.test(line)) return true;
  }
  return false;
}

/**
 * Parse raw log input: strip ANSI codes, normalize timestamps, categorize lines,
 * filter noise, and return structured result.
 *
 * @param {string} rawInput - Raw log text
 * @returns {{ cleanedLogs: string, errorLines: string[], warningLines: string[], metadata: object }}
 */
function parseLog(rawInput) {
  if (!rawInput || typeof rawInput !== 'string') {
    return {
      cleanedLogs: '',
      errorLines: [],
      warningLines: [],
      metadata: {
        totalLines: 0,
        filteredLines: 0,
        errorCount: 0,
        warningCount: 0,
        timestampFormat: 'unknown',
      },
    };
  }

  // Step 1: Remove ANSI escape codes
  let cleaned = rawInput.replace(ANSI_REGEX, '');

  // Step 2: Detect and normalize timestamps
  const timestampFormat = detectTimestampFormat(cleaned);
  cleaned = normalizeTimestamps(cleaned, timestampFormat);

  // Step 3: Split into lines
  const allLines = cleaned.split(/\r?\n/);
  const totalLines = allLines.length;

  // Step 4: Filter noise and categorize
  const errorLines = [];
  const warningLines = [];
  const keptLines = [];

  for (const line of allLines) {
    if (isNoise(line)) continue;

    keptLines.push(line);
    const category = categorizeLine(line);
    if (category === 'error') {
      errorLines.push(line);
    } else if (category === 'warning') {
      warningLines.push(line);
    }
  }

  const filteredLines = totalLines - keptLines.length;

  return {
    cleanedLogs: keptLines.join('\n'),
    errorLines,
    warningLines,
    metadata: {
      totalLines,
      filteredLines,
      errorCount: errorLines.length,
      warningCount: warningLines.length,
      timestampFormat,
    },
  };
}

module.exports = { parseLog };
