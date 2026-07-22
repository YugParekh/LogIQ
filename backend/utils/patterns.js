/**
 * Shared regex patterns and rule definitions for log analysis.
 */

// ANSI escape code regex
const ANSI_REGEX = /\x1B(?:[@-Z\\-_]|\[[0-?]*[ -/]*[@-~])/g;

// Timestamp patterns for normalization
const TIMESTAMP_PATTERNS = [
  { regex: /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})?/g, format: 'iso8601' },
  { regex: /\d{2}\/[A-Za-z]{3}\/\d{4}:\d{2}:\d{2}:\d{2}\s[+-]\d{4}/g, format: 'clf' },
  { regex: /[A-Za-z]{3}\s+\d{1,2}\s\d{2}:\d{2}:\d{2}/g, format: 'syslog' },
  { regex: /\d{2}\/\d{2}\/\d{4}\s\d{2}:\d{2}:\d{2}/g, format: 'us' },
  { regex: /(?<!\d)\d{10}(?:\d{3})?(?!\d)/g, format: 'epoch' },
  { regex: /\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}:\d{2}(?:\.\d+)?\s[+-]\d{4}\s\w+/g, format: 'go' },
];

// Patterns for categorizing log lines
const ERROR_PATTERNS = [
  /\berror\b/i,
  /\bfatal\b/i,
  /\bpanic\b/i,
  /\bcritical\b/i,
  /\bexception\b/i,
  /\bfailed\b/i,
  /\bfailure\b/i,
  /\bcrash(?:ed)?\b/i,
  /\bsegfault\b/i,
  /\bsegmentation fault\b/i,
  /\bOOMKilled\b/i,
  /\bkilled\b/i,
  /exit\s+code\s+[1-9]/i,
  /\bnon-zero\b/i,
  /\bunhandled\b/i,
  /\bERR!\b/,
  /\bERROR\b/,
  /\bFATAL\b/,
  /\bE\s\d{4}/,
];

const WARNING_PATTERNS = [
  /\bwarn(?:ing)?\b/i,
  /\bdeprecated\b/i,
  /\bdeprecation\b/i,
  /\bretry(?:ing)?\b/i,
  /\btimeout\b/i,
  /\bslow\b/i,
  /\bhigh\s+(?:cpu|memory|load|usage)\b/i,
  /\bWARN\b/,
  /\bW\s\d{4}/,
];

// Noise line patterns (to filter out)
const NOISE_PATTERNS = [
  /^\s*$/,
  /^[-=_*#]{3,}\s*$/,
  /^\s*\|?\s*[-+]+\s*\|?\s*$/,
  /^\s*debug\b/i,
  /^\s*trace\b/i,
  /^\s*\[?TRACE\]?/,
  /^\s*\[?DEBUG\]?/,
  /^\s*---$/,
  /^\s*\.{3,}\s*$/,
];

// DevOps diagnostic rules
const DEVOPS_RULES = [
  {
    id: 'docker-build-fail',
    // Bare "docker build" or "Dockerfile" mentions (e.g. "see Dockerfile for
    // details", "running docker build now") are extremely common in healthy
    // logs and were matching with zero failure signal. Require an actual
    // failure indicator alongside them.
    pattern: /docker\s+build.*(?:error|fail|failed)|Dockerfile.*(?:error|invalid|syntax)|COPY\s+failed|ADD\s+failed|RUN\s+.*returned\s+a\s+non-zero/i,
    issue: 'Docker build failure',
    severity: 'high',
    category: 'docker',
    rootCause: 'Docker image build failed due to a build step error, missing file, or invalid Dockerfile instruction.',
    fixSteps: [
      'Check the Dockerfile for syntax errors',
      'Verify all files referenced by COPY/ADD exist in the build context',
      'Ensure the base image is accessible and correct',
      'Check .dockerignore is not excluding required files',
      'Run docker build with --no-cache to rule out stale cache',
    ],
    commands: [
      'docker build --no-cache -t myapp .',
      'docker build --progress=plain -t myapp .',
    ],
  },
  {
    id: 'docker-oom',
    // "memory limit" on its own matches routine config statements like
    // "memory limit set to 512Mi" with no problem at all — require the limit
    // to actually have been hit.
    pattern: /OOMKilled|out\s+of\s+memory|cannot\s+allocate\s+memory|memory\s+limit\s+(?:exceeded|reached|hit)/i,
    issue: 'Container out of memory (OOMKilled)',
    severity: 'critical',
    category: 'docker',
    rootCause: 'The container exceeded its memory limit and was killed by the kernel OOM killer.',
    fixSteps: [
      'Increase the container memory limit',
      'Profile the application to find memory leaks',
      'Add swap space or adjust swappiness',
      'Check for unbounded caching or large data loading at startup',
    ],
    commands: [
      'docker stats',
      'docker run -m 512m --memory-swap 1g myapp',
      'docker inspect <container_id> | grep -i memory',
    ],
  },
  {
    id: 'k8s-crashloop',
    pattern: /CrashLoopBackOff|BackOff\s+restarting|restartCount.*[3-9]|back-off.*restarting/i,
    issue: 'Kubernetes pod in CrashLoopBackOff',
    severity: 'critical',
    category: 'kubernetes',
    rootCause: 'The pod is repeatedly crashing and Kubernetes is backing off restarts. Common causes: missing config/secrets, unresolvable dependencies, application bug on startup.',
    fixSteps: [
      'Check pod logs for the actual crash reason',
      'Verify all ConfigMaps and Secrets referenced by the pod exist',
      'Check if readiness and liveness probes are correctly configured',
      'Ensure the container entrypoint/command is correct',
      'Check resource limits are not too restrictive',
    ],
    commands: [
      'kubectl logs <pod-name> --previous',
      'kubectl describe pod <pod-name>',
      'kubectl get events --sort-by=.metadata.creationTimestamp',
    ],
  },
  {
    id: 'k8s-imagepull',
    pattern: /ImagePullBackOff|ErrImagePull|image\s+can.*t\s+be\s+pulled|repository\s+does\s+not\s+exist/i,
    issue: 'Kubernetes image pull failure',
    severity: 'high',
    category: 'kubernetes',
    rootCause: 'Kubernetes cannot pull the container image. The image name may be wrong, the registry may be inaccessible, or credentials may be missing.',
    fixSteps: [
      'Verify the image name and tag are correct',
      'Check if the image exists in the registry',
      'Ensure imagePullSecrets are configured for private registries',
      'Test pulling the image manually on the node',
    ],
    commands: [
      'kubectl describe pod <pod-name>',
      'docker pull <image-name>',
      'kubectl get secrets',
    ],
  },
  {
    id: 'k8s-resources',
    // Bare "resource quota" or "LimitRange" match routine object listings
    // ("Created LimitRange my-limits") with no problem at all — require an
    // actual exceeded/denied signal.
    pattern: /Insufficient\s+(?:cpu|memory)|(?:cpu|memory)\s+quota\s+exceeded|resource\s+quota\s+exceeded|LimitRange.*(?:exceeded|denied|error)/i,
    issue: 'Kubernetes insufficient resources',
    severity: 'high',
    category: 'kubernetes',
    rootCause: 'The cluster does not have enough CPU or memory to schedule the pod, or a resource quota/limit range is preventing scheduling.',
    fixSteps: [
      'Check current resource usage across nodes',
      'Review resource requests and limits in the pod spec',
      'Scale up the cluster or free resources',
      'Adjust resource quotas if applicable',
    ],
    commands: [
      'kubectl top nodes',
      'kubectl top pods',
      'kubectl describe resourcequota',
      'kubectl get limitrange',
    ],
  },
  {
    id: 'npm-install-fail',
    // Bare "node_modules" or "node-gyp" appear constantly in perfectly
    // healthy logs (copying node_modules, running node-gyp rebuild, etc.) —
    // require an actual failure indicator nearby.
    pattern: /npm\s+ERR!|ERESOLVE|peer\s+dep|ENOENT.*package\.json|node-gyp.*(?:error|fail)|node_modules.*(?:missing|not\s+found|corrupt)/i,
    issue: 'npm install failure',
    severity: 'medium',
    category: 'ci-cd',
    rootCause: 'npm dependency installation failed. Common causes: peer dependency conflicts, missing native build tools, corrupt cache, or network issues.',
    fixSteps: [
      'Clear the npm cache',
      'Delete node_modules and package-lock.json, then reinstall',
      'Use --legacy-peer-deps if peer conflicts exist',
      'Ensure native build dependencies are installed (python, make, gcc)',
    ],
    commands: [
      'npm cache clean --force',
      'rm -rf node_modules package-lock.json && npm install',
      'npm install --legacy-peer-deps',
    ],
  },
  {
    id: 'pip-install-fail',
    pattern: /pip\s+install.*(?:error|failed)|No\s+matching\s+distribution|Could\s+not\s+find\s+a\s+version|ModuleNotFoundError/i,
    issue: 'Python pip install failure',
    severity: 'medium',
    category: 'ci-cd',
    rootCause: 'pip package installation failed. The package may not exist, the Python version may be incompatible, or a native library dependency is missing.',
    fixSteps: [
      'Check the package name and version are correct',
      'Ensure you are using the correct Python version',
      'Install system-level dependencies for native packages',
      'Use a virtual environment to isolate dependencies',
    ],
    commands: [
      'pip install --upgrade pip',
      'pip install -r requirements.txt --no-cache-dir',
      'python -m venv venv && source venv/bin/activate',
    ],
  },
  {
    id: 'connection-refused',
    pattern: /connection\s+refused|ECONNREFUSED|connect\s+ECONNREFUSED|dial\s+tcp.*connection\s+refused/i,
    issue: 'Connection refused',
    severity: 'high',
    category: 'networking',
    rootCause: 'A service is not listening on the expected host/port. The target service may be down, not started yet, or bound to a different address.',
    fixSteps: [
      'Verify the target service is running',
      'Check the host and port configuration',
      'Ensure the service is bound to 0.0.0.0 (not 127.0.0.1) inside containers',
      'Check firewall rules and security groups',
      'Verify DNS resolution is correct',
    ],
    commands: [
      'curl -v http://localhost:<port>/health',
      'netstat -tlnp | grep <port>',
      'docker network inspect bridge',
    ],
  },
  {
    id: 'dns-failure',
    pattern: /DNS\s+(?:resolution|lookup)\s+failed|ENOTFOUND|could\s+not\s+resolve\s+host|Name\s+or\s+service\s+not\s+known|nslookup.*failed/i,
    issue: 'DNS resolution failure',
    severity: 'high',
    category: 'networking',
    rootCause: 'DNS lookup failed for a hostname. The DNS server may be unreachable, the hostname may not exist, or DNS configuration is incorrect.',
    fixSteps: [
      'Check /etc/resolv.conf for correct DNS servers',
      'Test DNS resolution manually',
      'Check if running inside a container with custom DNS settings',
      'Verify the hostname is correct and the domain exists',
    ],
    commands: [
      'nslookup <hostname>',
      'dig <hostname>',
      'cat /etc/resolv.conf',
    ],
  },
  {
    id: 'tls-ssl-error',
    // Bare "SSL"/"TLS" match constantly in healthy logs (any HTTPS request,
    // "TLS 1.3 negotiated", nginx startup banners, etc.) — require an actual
    // failure indicator next to them.
    pattern: /SSL\s+(?:error|failed)|TLS\s+(?:error|failed)|certificate\s+(?:expired|invalid|verify|error)|CERT_|UNABLE_TO_VERIFY|x509|handshake\s+failure/i,
    issue: 'TLS/SSL certificate error',
    severity: 'high',
    category: 'networking',
    rootCause: 'An SSL/TLS handshake or certificate verification failed. The certificate may be expired, self-signed, or the CA is not trusted.',
    fixSteps: [
      'Check the certificate expiration date',
      'Verify the certificate chain is complete',
      'Ensure the system CA bundle is up to date',
      'For self-signed certs, add the CA to the trust store',
    ],
    commands: [
      'openssl s_client -connect <host>:443 -servername <host>',
      'openssl x509 -in cert.pem -noout -dates',
      'curl -vI https://<host>',
    ],
  },
  {
    id: 'permission-denied',
    // Original pattern parsed as (chmod)|(chown.*failed) — bare "chmod" with
    // no failure context (e.g. "running chmod 755 on startup") matched
    // unconditionally. Both now require an actual failure indicator.
    pattern: /permission\s+denied|EACCES|access\s+denied|Operation\s+not\s+permitted|(?:chmod|chown).*(?:failed|denied|error)/i,
    issue: 'Permission denied',
    severity: 'medium',
    category: 'system',
    rootCause: 'A file or resource access was denied due to insufficient permissions. The process may be running as the wrong user, or file ownership/permissions are incorrect.',
    fixSteps: [
      'Check file ownership and permissions',
      'Ensure the process runs as the correct user',
      'In Docker, avoid running as root or set proper USER in Dockerfile',
      'Check SELinux or AppArmor policies if applicable',
    ],
    commands: [
      'ls -la <path>',
      'chmod 755 <path>',
      'chown <user>:<group> <path>',
      'id',
    ],
  },
  {
    id: 'disk-space',
    pattern: /no\s+space\s+left|disk\s+full|ENOSPC|filesystem.*full|disk\s+quota\s+exceeded/i,
    issue: 'Disk space exhausted',
    severity: 'critical',
    category: 'system',
    rootCause: 'The disk or filesystem has run out of space. Large logs, unused Docker images, or temp files may be consuming space.',
    fixSteps: [
      'Check disk usage by directory',
      'Clean up Docker resources (dangling images, stopped containers, volumes)',
      'Rotate and compress old log files',
      'Remove temporary files',
    ],
    commands: [
      'df -h',
      'du -sh /* 2>/dev/null | sort -rh | head -20',
      'docker system prune -af --volumes',
      'journalctl --vacuum-size=100M',
    ],
  },
  {
    id: 'port-in-use',
    pattern: /address\s+already\s+in\s+use|EADDRINUSE|port.*(?:in\s+use|occupied|taken|busy)/i,
    issue: 'Port already in use',
    severity: 'medium',
    category: 'networking',
    rootCause: 'The port the application is trying to bind to is already occupied by another process.',
    fixSteps: [
      'Find which process is using the port',
      'Stop the conflicting process or use a different port',
      'Check for zombie processes from a previous run',
    ],
    commands: [
      'lsof -i :<port>',
      'netstat -tlnp | grep <port>',
      'kill -9 <pid>',
    ],
  },
  {
    id: 'nginx-config',
    // Bare "proxy_pass"/"worker_connections" are just config directive names
    // that show up in any nginx config dump, healthy or not — dropped, since
    // the remaining alternatives already require real failure signals.
    pattern: /nginx.*(?:error|failed|emerg)|upstream\s+timed?\s+out|502\s+Bad\s+Gateway/i,
    issue: 'Nginx configuration or upstream error',
    severity: 'high',
    category: 'networking',
    rootCause: 'Nginx encountered a configuration error or the upstream (backend) service is not responding. Common causes: incorrect proxy_pass, backend down, or connection pool exhaustion.',
    fixSteps: [
      'Test the Nginx configuration for syntax errors',
      'Check if the upstream service is running and healthy',
      'Review proxy timeout settings',
      'Check Nginx error logs for more detail',
    ],
    commands: [
      'nginx -t',
      'cat /var/log/nginx/error.log | tail -50',
      'curl -v http://upstream-host:port/health',
      'systemctl status nginx',
    ],
  },
  {
    id: 'ci-pipeline-fail',
    // Two bugs here: "CI.*(?:error|fail)" had no word boundary, so it matched
    // the substring "ci" inside completely unrelated words — "specific
    // error", "efficiency failed", "capacity error" all matched. And bare
    // "GitHub Actions"/"GitLab CI" matched even on a successful run mention
    // ("Deployed via GitHub Actions successfully"). Both now require \bCI\b
    // and an actual failure indicator.
    pattern: /pipeline\s+failed|build\s+failed|step.*failed|job.*failed|\bCI\b.*(?:error|fail)|GitHub\s+Actions.*(?:fail|error)|GitLab\s+CI.*(?:fail|error)/i,
    issue: 'CI/CD pipeline failure',
    severity: 'high',
    category: 'ci-cd',
    rootCause: 'A CI/CD pipeline step has failed. This could be a test failure, build error, linting issue, or deployment problem.',
    fixSteps: [
      'Check the specific failed step in the pipeline logs',
      'Reproduce the issue locally',
      'Verify environment variables and secrets are set in CI',
      'Check if dependencies changed or base images updated',
    ],
    commands: [
      'git log --oneline -5',
      'npm test',
      'docker build -t test .',
    ],
  },
];

module.exports = {
  ANSI_REGEX,
  TIMESTAMP_PATTERNS,
  ERROR_PATTERNS,
  WARNING_PATTERNS,
  NOISE_PATTERNS,
  DEVOPS_RULES,
};
