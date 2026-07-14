/**
 * AI-powered log analysis agent.
 * Uses OpenAI gpt-4o-mini when available, falls back to keyword-based heuristics.
 */

/**
 * Heuristic keyword groups with associated analysis data.
 */
const HEURISTIC_MAP = [
  {
    keywords: ['connection refused', 'econnrefused', 'connect econnrefused'],
    issue: 'Service connection failure',
    rootCause: 'A downstream service or database is unreachable. The target may not be running, the port may be wrong, or a firewall is blocking the connection.',
    fixSteps: [
      'Verify the target service is running and healthy',
      'Check the hostname and port configuration in your environment variables or config files',
      'Ensure the service is bound to 0.0.0.0 inside containers, not 127.0.0.1',
      'Check firewall rules and network security groups',
      'If using Docker Compose, ensure both services are on the same network',
    ],
    commands: [
      'docker ps -a',
      'netstat -tlnp',
      'curl -v http://localhost:<port>/health',
    ],
    severity: 'high',
    category: 'networking',
  },
  {
    keywords: ['timeout', 'timed out', 'deadline exceeded', 'context deadline'],
    issue: 'Request or operation timeout',
    rootCause: 'A network request, database query, or RPC call took longer than the configured timeout. The target service may be overloaded or a network issue is causing latency.',
    fixSteps: [
      'Increase the timeout value if the operation legitimately takes longer',
      'Check the health and response time of the target service',
      'Look for resource contention (CPU, memory, disk I/O) on the target',
      'Check for network latency issues between services',
      'Consider adding retry logic with exponential backoff',
    ],
    commands: [
      'curl -w "\\n%{time_total}s\\n" http://target-service/health',
      'ping -c 5 target-host',
      'docker stats',
    ],
    severity: 'high',
    category: 'networking',
  },
  {
    keywords: ['out of memory', 'oomkilled', 'cannot allocate memory', 'heap out of memory', 'javascript heap'],
    issue: 'Memory exhaustion',
    rootCause: 'The application or container ran out of available memory. This may be caused by a memory leak, loading too much data into memory, or insufficient memory limits.',
    fixSteps: [
      'Increase the memory limit for the container or process',
      'Profile the application for memory leaks using appropriate tools',
      'For Node.js, increase the heap size with --max-old-space-size',
      'Implement pagination or streaming for large data processing',
      'Check for unbounded caches or growing data structures',
    ],
    commands: [
      'docker stats',
      'free -h',
      'node --max-old-space-size=4096 app.js',
    ],
    severity: 'critical',
    category: 'resources',
  },
  {
    keywords: ['no space left', 'enospc', 'disk full', 'disk quota'],
    issue: 'Disk space exhausted',
    rootCause: 'The filesystem has run out of available space. Common culprits are log files, Docker images/layers, temporary files, or application data growth.',
    fixSteps: [
      'Identify the largest directories consuming space',
      'Clean up unused Docker images, containers, and volumes',
      'Rotate and compress log files',
      'Set up log rotation with logrotate or Docker log drivers',
      'Consider expanding the volume or adding storage',
    ],
    commands: [
      'df -h',
      'du -sh /* 2>/dev/null | sort -rh | head -20',
      'docker system prune -af --volumes',
    ],
    severity: 'critical',
    category: 'resources',
  },
  {
    keywords: ['permission denied', 'eacces', 'access denied', 'operation not permitted'],
    issue: 'File or resource permission error',
    rootCause: 'The process lacks the necessary permissions to access a file, directory, or system resource. This often happens when running as a non-root user in Docker or when file ownership is incorrect.',
    fixSteps: [
      'Check file ownership and permissions with ls -la',
      'Ensure the Dockerfile sets the correct USER and file ownership',
      'Use chown in the Dockerfile to set proper ownership before switching users',
      'Check if the volume mount preserves the correct permissions',
      'Avoid running containers as root in production',
    ],
    commands: [
      'ls -la /path/to/file',
      'id',
      'chmod 755 /path/to/dir',
      'chown -R appuser:appuser /app',
    ],
    severity: 'medium',
    category: 'system',
  },
  {
    keywords: ['docker', 'container', 'dockerfile', 'image'],
    issue: 'Docker container issue',
    rootCause: 'A Docker-related error occurred during build, run, or orchestration. This could be a Dockerfile syntax issue, missing base image, incorrect entrypoint, or container runtime problem.',
    fixSteps: [
      'Check the Dockerfile for syntax errors and best practices',
      'Verify the base image exists and is accessible',
      'Ensure the entrypoint and command are correct',
      'Check container logs for the actual error',
      'Rebuild the image without cache to rule out stale layers',
    ],
    commands: [
      'docker logs <container>',
      'docker build --no-cache -t myapp .',
      'docker inspect <container>',
    ],
    severity: 'high',
    category: 'docker',
  },
  {
    keywords: ['kubernetes', 'k8s', 'kubectl', 'pod', 'deployment', 'crashloopbackoff', 'imagepullbackoff'],
    issue: 'Kubernetes workload issue',
    rootCause: 'A Kubernetes pod or deployment is experiencing issues. The pod may be crashing, unable to pull its image, or failing health checks.',
    fixSteps: [
      'Check pod status and events with kubectl describe',
      'View pod logs, including previous container logs',
      'Verify ConfigMaps, Secrets, and environment variables',
      'Check resource requests and limits',
      'Ensure readiness and liveness probes are correctly configured',
    ],
    commands: [
      'kubectl get pods',
      'kubectl describe pod <pod-name>',
      'kubectl logs <pod-name> --previous',
      'kubectl get events --sort-by=.metadata.creationTimestamp',
    ],
    severity: 'high',
    category: 'kubernetes',
  },
  {
    keywords: ['npm err', 'npm warn', 'eresolve', 'peer dep', 'node_modules', 'package.json'],
    issue: 'npm dependency issue',
    rootCause: 'npm encountered an error during package installation. This is commonly caused by peer dependency conflicts, corrupt cache, missing lock file, or incompatible Node.js version.',
    fixSteps: [
      'Clear npm cache and reinstall dependencies',
      'Delete node_modules and package-lock.json, then run npm install',
      'If peer dependency conflicts exist, try --legacy-peer-deps',
      'Verify your Node.js version matches the project requirements',
      'Check if private registry credentials are configured',
    ],
    commands: [
      'npm cache clean --force',
      'rm -rf node_modules package-lock.json && npm install',
      'npm install --legacy-peer-deps',
      'node -v && npm -v',
    ],
    severity: 'medium',
    category: 'ci-cd',
  },
  {
    keywords: ['pip', 'python', 'modulenotfounderror', 'importerror', 'requirements.txt'],
    issue: 'Python dependency issue',
    rootCause: 'A Python package is missing or cannot be installed. This may be due to an incompatible Python version, missing system libraries for native extensions, or incorrect package name.',
    fixSteps: [
      'Ensure the correct Python version is being used',
      'Use a virtual environment to isolate dependencies',
      'Install system-level build dependencies for native packages',
      'Upgrade pip before installing packages',
      'Check if the package name and version exist on PyPI',
    ],
    commands: [
      'python --version',
      'pip install --upgrade pip',
      'pip install -r requirements.txt --no-cache-dir',
      'python -m venv venv && source venv/bin/activate',
    ],
    severity: 'medium',
    category: 'ci-cd',
  },
  {
    keywords: ['ssl', 'tls', 'certificate', 'cert', 'x509', 'handshake'],
    issue: 'SSL/TLS certificate problem',
    rootCause: 'An SSL/TLS certificate validation failed. The certificate may be expired, self-signed, issued for a different domain, or the CA is not in the trust store.',
    fixSteps: [
      'Check the certificate expiration date',
      'Verify the certificate is issued for the correct domain',
      'Ensure the full certificate chain is provided',
      'Update the system CA certificates bundle',
      'For self-signed certificates, add the CA to the trust store',
    ],
    commands: [
      'openssl s_client -connect host:443 -servername host',
      'openssl x509 -in cert.pem -noout -text',
      'update-ca-certificates',
    ],
    severity: 'high',
    category: 'networking',
  },
  {
    keywords: ['nginx', '502', '503', '504', 'bad gateway', 'upstream', 'proxy'],
    issue: 'Reverse proxy or upstream error',
    rootCause: 'The reverse proxy (Nginx/HAProxy) cannot reach the upstream application server. The upstream may be down, overloaded, or misconfigured.',
    fixSteps: [
      'Verify the upstream application is running and healthy',
      'Check the proxy configuration for correct upstream address and port',
      'Increase proxy timeout values if the upstream is slow',
      'Check proxy and upstream logs for detailed errors',
      'Verify network connectivity between proxy and upstream',
    ],
    commands: [
      'nginx -t',
      'systemctl status nginx',
      'tail -50 /var/log/nginx/error.log',
      'curl -v http://upstream:port/health',
    ],
    severity: 'high',
    category: 'networking',
  },
  {
    keywords: ['port', 'eaddrinuse', 'address already in use', 'bind'],
    issue: 'Port binding conflict',
    rootCause: 'The application cannot bind to its configured port because another process is already using it. This often happens after a crash when the previous process did not release the port.',
    fixSteps: [
      'Identify the process using the port',
      'Stop the conflicting process',
      'Use a different port if the conflict is intentional',
      'Add SO_REUSEADDR to the socket options if appropriate',
    ],
    commands: [
      'lsof -i :<port>',
      'kill -9 $(lsof -t -i :<port>)',
      'fuser -k <port>/tcp',
    ],
    severity: 'medium',
    category: 'networking',
  },
];

/**
 * Run heuristic analysis based on keyword matching in error lines.
 *
 * @param {string[]} errorLines
 * @param {string[]} warningLines
 * @returns {{ issue: string, rootCause: string, fixSteps: string[], commands: string[], severity: string, category: string }}
 */
function heuristicAnalysis(errorLines, warningLines) {
  const allLines = [...errorLines, ...warningLines];
  const combined = allLines.join('\n').toLowerCase();

  // Score each heuristic group
  let bestMatch = null;
  let bestScore = 0;

  for (const group of HEURISTIC_MAP) {
    let score = 0;
    for (const kw of group.keywords) {
      if (combined.includes(kw.toLowerCase())) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = group;
    }
  }

  if (bestMatch) {
    return {
      issue: bestMatch.issue,
      rootCause: bestMatch.rootCause,
      fixSteps: [...bestMatch.fixSteps],
      commands: [...bestMatch.commands],
      severity: bestMatch.severity,
      category: bestMatch.category,
    };
  }

  // Fallback: produce a useful generic analysis from the actual error content
  const firstError = errorLines.length > 0 ? errorLines[0] : (warningLines[0] || 'No specific error found');
  const truncated = firstError.length > 200 ? firstError.slice(0, 200) + '...' : firstError;

  return {
    issue: 'Application error detected',
    rootCause: `An error was found in the logs: "${truncated}". Review the full log context to determine the exact root cause.`,
    fixSteps: [
      'Read the full error message and stack trace carefully',
      'Search for the error message in the project issue tracker or online',
      'Check recent code or configuration changes that may have introduced the error',
      'Reproduce the issue locally in a development environment',
      'Add more detailed logging around the failing component to narrow down the cause',
    ],
    commands: [
      'grep -rn "error\\|Error\\|ERROR" /var/log/',
      'journalctl -u <service-name> --since "1 hour ago"',
      'docker logs <container> --tail 100',
    ],
    severity: 'medium',
    category: 'application',
  };
}

/**
 * Analyze parsed logs using OpenAI (if available) or heuristic fallback.
 *
 * @param {object} parsedResult - Output from parserAgent.parseLog()
 * @param {Array|null} ruleMatches - Output from ruleAgent.matchRules()
 * @returns {Promise<{ issue: string, rootCause: string, fixSteps: string[], commands: string[], severity: string, category: string }>}
 */
async function analyzeWithAI(parsedResult, ruleMatches, model = 'gemini-2.0-flash') {
  const { errorLines = [], warningLines = [] } = parsedResult || {};

  if (errorLines.length === 0 && warningLines.length === 0) {
    return {
      issue: 'No errors detected',
      rootCause: 'The logs do not contain any error or warning lines.',
      fixSteps: ['No action required. The logs appear clean.'],
      commands: [],
      severity: 'info',
      category: 'none',
    };
  }

  const errorSample = errorLines.slice(0, 30).join('\n');
  const warningSample = warningLines.slice(0, 10).join('\n');
  const ruleContext = ruleMatches
    ? ruleMatches.map((m) => `Rule "${m.ruleId}": ${m.issue}`).join('; ')
    : 'No rule-engine matches.';

  const prompt = [
    'You are an expert DevOps engineer. Analyze the following log errors and provide structured troubleshooting advice.',
    '',
    '## Error lines:',
    errorSample,
    '',
    warningSample ? `## Warning lines:\n${warningSample}\n` : '',
    `## Partial rule-engine analysis: ${ruleContext}`,
    '',
    'Respond ONLY with valid JSON (no markdown fences): { "issue": string, "rootCause": string, "fixSteps": string[], "commands": string[], "severity": "critical"|"high"|"medium"|"low"|"info", "category": string }',
  ].join('\n');

  // If heuristic-only mode, skip AI entirely
  if (model === 'heuristic') {
    return heuristicAnalysis(errorLines, warningLines);
  }

  // Determine Gemini model name from selector
  const geminiModelMap = {
    'gemini-2.0-flash': 'gemini-2.0-flash',
    'gemini-1.5-pro': 'gemini-1.5-pro',
  };
  const geminiModel = geminiModelMap[model];

  // Try Gemini API
  if (geminiModel && process.env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
          }),
        }
      );
      const data = await res.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      const jsonStr = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
      const parsed = JSON.parse(jsonStr);

      return {
        issue: parsed.issue || 'Unknown issue',
        rootCause: parsed.rootCause || 'Unable to determine root cause.',
        fixSteps: Array.isArray(parsed.fixSteps) ? parsed.fixSteps : [],
        commands: Array.isArray(parsed.commands) ? parsed.commands : [],
        severity: parsed.severity || 'medium',
        category: parsed.category || 'unknown',
      };
    } catch (err) {
      console.warn('Gemini analysis failed, falling back to heuristic:', err.message);
    }
  }

  // Try OpenAI if selected and API key is configured
  if (model === 'gpt-4o-mini' && process.env.OPENAI_API_KEY) {
    try {
      const OpenAI = require('openai');
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

      const response = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        temperature: 0.2,
        max_tokens: 1024,
        messages: [
          { role: 'system', content: 'You are an expert DevOps engineer. Analyze log errors. Respond ONLY with valid JSON.' },
          { role: 'user', content: prompt },
        ],
      });

      const content = response.choices[0].message.content.trim();
      const jsonStr = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '');
      const parsed = JSON.parse(jsonStr);

      return {
        issue: parsed.issue || 'Unknown issue',
        rootCause: parsed.rootCause || 'Unable to determine root cause.',
        fixSteps: Array.isArray(parsed.fixSteps) ? parsed.fixSteps : [],
        commands: Array.isArray(parsed.commands) ? parsed.commands : [],
        severity: parsed.severity || 'medium',
        category: parsed.category || 'unknown',
      };
    } catch (err) {
      console.warn('OpenAI analysis failed, falling back to heuristic:', err.message);
    }
  }

  // Heuristic fallback
  return heuristicAnalysis(errorLines, warningLines);
}

module.exports = { analyzeWithAI };
