/**
 * Fix generation agent.
 * Enhances analysis results with detailed fix steps, shell commands,
 * corrected config snippets, and platform-specific notes.
 */

/**
 * Config fix templates keyed by category and issue patterns.
 */
const CONFIG_TEMPLATES = {
  docker: {
    dockerfile: {
      type: 'Dockerfile',
      description: 'Optimized multi-stage Dockerfile with proper layer caching',
      corrected: [
        '# -- Build stage --',
        'FROM node:20-alpine AS builder',
        'WORKDIR /app',
        'COPY package*.json ./',
        'RUN npm ci --only=production',
        'COPY . .',
        'RUN npm run build',
        '',
        '# -- Production stage --',
        'FROM node:20-alpine',
        'WORKDIR /app',
        'RUN addgroup -S appgroup && adduser -S appuser -G appgroup',
        'COPY --from=builder /app/node_modules ./node_modules',
        'COPY --from=builder /app/dist ./dist',
        'COPY --from=builder /app/package.json ./',
        'USER appuser',
        'EXPOSE 3000',
        'HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1',
        'CMD ["node", "dist/index.js"]',
      ].join('\n'),
    },
    compose: {
      type: 'docker-compose.yml',
      description: 'Docker Compose with health checks, resource limits, and proper networking',
      corrected: [
        'version: "3.8"',
        'services:',
        '  app:',
        '    build: .',
        '    ports:',
        '      - "3000:3000"',
        '    environment:',
        '      - NODE_ENV=production',
        '    deploy:',
        '      resources:',
        '        limits:',
        '          memory: 512M',
        '          cpus: "0.5"',
        '        reservations:',
        '          memory: 256M',
        '    healthcheck:',
        '      test: ["CMD", "wget", "-qO-", "http://localhost:3000/health"]',
        '      interval: 30s',
        '      timeout: 5s',
        '      retries: 3',
        '    restart: unless-stopped',
        '    networks:',
        '      - app-network',
        '    logging:',
        '      driver: json-file',
        '      options:',
        '        max-size: "10m"',
        '        max-file: "3"',
        '',
        'networks:',
        '  app-network:',
        '    driver: bridge',
      ].join('\n'),
    },
  },
  kubernetes: {
    deployment: {
      type: 'Kubernetes Deployment',
      description: 'Deployment with resource limits, probes, and rolling update strategy',
      corrected: [
        'apiVersion: apps/v1',
        'kind: Deployment',
        'metadata:',
        '  name: app',
        'spec:',
        '  replicas: 3',
        '  strategy:',
        '    type: RollingUpdate',
        '    rollingUpdate:',
        '      maxSurge: 1',
        '      maxUnavailable: 0',
        '  selector:',
        '    matchLabels:',
        '      app: myapp',
        '  template:',
        '    metadata:',
        '      labels:',
        '        app: myapp',
        '    spec:',
        '      containers:',
        '        - name: app',
        '          image: myapp:latest',
        '          ports:',
        '            - containerPort: 3000',
        '          resources:',
        '            requests:',
        '              memory: "256Mi"',
        '              cpu: "250m"',
        '            limits:',
        '              memory: "512Mi"',
        '              cpu: "500m"',
        '          readinessProbe:',
        '            httpGet:',
        '              path: /health',
        '              port: 3000',
        '            initialDelaySeconds: 5',
        '            periodSeconds: 10',
        '          livenessProbe:',
        '            httpGet:',
        '              path: /health',
        '              port: 3000',
        '            initialDelaySeconds: 15',
        '            periodSeconds: 20',
        '          env:',
        '            - name: NODE_ENV',
        '              value: "production"',
      ].join('\n'),
    },
  },
  networking: {
    nginx: {
      type: 'nginx.conf',
      description: 'Nginx reverse proxy configuration with upstream, timeouts, and SSL',
      corrected: [
        'upstream app_backend {',
        '    server 127.0.0.1:3000;',
        '    keepalive 32;',
        '}',
        '',
        'server {',
        '    listen 80;',
        '    server_name example.com;',
        '    return 301 https://$host$request_uri;',
        '}',
        '',
        'server {',
        '    listen 443 ssl http2;',
        '    server_name example.com;',
        '',
        '    ssl_certificate /etc/ssl/certs/cert.pem;',
        '    ssl_certificate_key /etc/ssl/private/key.pem;',
        '    ssl_protocols TLSv1.2 TLSv1.3;',
        '    ssl_ciphers HIGH:!aNULL:!MD5;',
        '',
        '    location / {',
        '        proxy_pass http://app_backend;',
        '        proxy_http_version 1.1;',
        '        proxy_set_header Upgrade $http_upgrade;',
        '        proxy_set_header Connection "upgrade";',
        '        proxy_set_header Host $host;',
        '        proxy_set_header X-Real-IP $remote_addr;',
        '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
        '        proxy_set_header X-Forwarded-Proto $scheme;',
        '        proxy_connect_timeout 10s;',
        '        proxy_send_timeout 30s;',
        '        proxy_read_timeout 30s;',
        '    }',
        '}',
      ].join('\n'),
    },
  },
};

/**
 * Map of dangerous commands that can cause data loss or downtime.
 */
const DANGEROUS_COMMANDS = [
  /rm\s+-rf/,
  /docker\s+system\s+prune/,
  /kill\s+-9/,
  /fuser\s+-k/,
  /kubectl\s+delete/,
  /drop\s+database/i,
  /truncate\s+table/i,
  /systemctl\s+stop/,
  /systemctl\s+restart/,
  /reboot/,
  /shutdown/,
  /mkfs/,
  /dd\s+if=/,
  /iptables\s+-F/,
];

/**
 * Determine if a shell command is potentially dangerous.
 */
function isDangerous(cmd) {
  return DANGEROUS_COMMANDS.some((pat) => pat.test(cmd));
}

/**
 * Generate enhanced command entries with descriptions and danger flags.
 */
function enhanceCommands(commands, category) {
  const descriptions = {
    'docker ps -a': 'List all containers including stopped ones',
    'docker stats': 'Show live resource usage for running containers',
    'docker logs': 'View container logs',
    'docker build --no-cache': 'Rebuild image without using cached layers',
    'docker system prune': 'Remove unused Docker resources (images, containers, volumes)',
    'docker inspect': 'View detailed container or image metadata',
    'docker network inspect bridge': 'Inspect the default Docker bridge network',
    'kubectl get pods': 'List all pods in the current namespace',
    'kubectl describe pod': 'Show detailed pod information and events',
    'kubectl logs': 'View pod container logs',
    'kubectl top nodes': 'Show node resource usage',
    'kubectl top pods': 'Show pod resource usage',
    'kubectl get events': 'List cluster events sorted by time',
    'nginx -t': 'Test Nginx configuration for syntax errors',
    'npm cache clean --force': 'Clear the npm cache completely',
    'pip install --upgrade pip': 'Upgrade pip to the latest version',
    'df -h': 'Show disk usage in human-readable format',
    'free -h': 'Show memory usage in human-readable format',
    'netstat -tlnp': 'List all listening TCP ports with process info',
    'lsof -i': 'List processes using network ports',
    'curl -v': 'Make an HTTP request with verbose output',
    'openssl s_client': 'Test SSL/TLS connection and view certificate',
  };

  return commands.map((cmd) => {
    // Find a description by matching the start of the command
    let description = 'Execute this command to help diagnose or fix the issue';
    for (const [prefix, desc] of Object.entries(descriptions)) {
      if (cmd.startsWith(prefix) || cmd.includes(prefix)) {
        description = desc;
        break;
      }
    }

    return {
      command: cmd,
      description,
      dangerous: isDangerous(cmd),
    };
  });
}

/**
 * Generate platform-specific notes based on issue category.
 */
function getPlatformNotes(category, issue) {
  const notes = {
    docker: {
      linux: 'Docker runs natively on Linux. Ensure the user is in the docker group (sudo usermod -aG docker $USER) to avoid permission issues.',
      mac: 'Docker Desktop for Mac uses a Linux VM. Increase memory/CPU in Docker Desktop > Settings > Resources if containers are OOMKilled.',
      windows: 'Docker Desktop for Windows requires WSL 2 or Hyper-V. Use WSL 2 backend for best performance. Path issues may occur with volume mounts (use //c/ prefix).',
    },
    kubernetes: {
      linux: 'Use kubectl context to ensure you are targeting the correct cluster. Check kubeconfig at ~/.kube/config.',
      mac: 'Docker Desktop includes a single-node K8s cluster. For production, use a remote cluster. Install kubectl via Homebrew: brew install kubectl.',
      windows: 'Use kubectl from WSL 2 or PowerShell. Ensure KUBECONFIG environment variable points to the correct config file.',
    },
    networking: {
      linux: 'Check iptables/nftables rules and SELinux policies. Use ss -tlnp instead of netstat on modern distros.',
      mac: 'macOS uses pfctl for firewall. Ports below 1024 require root. Use lsof -i :<port> to find port conflicts.',
      windows: 'Check Windows Firewall rules. Use netstat -ano to find port usage. PowerShell: Test-NetConnection -ComputerName host -Port port.',
    },
    'ci-cd': {
      linux: 'Most CI runners use Linux. Ensure build dependencies are installed in the CI image. Check CI environment variables are set.',
      mac: 'macOS CI runners (GitHub Actions macos-*) have different pre-installed tools. Use brew to install missing dependencies.',
      windows: 'Windows CI runners require different path separators (backslash). Use cross-platform scripts or PowerShell.',
    },
    system: {
      linux: 'Check systemd service status with systemctl. View system logs with journalctl. Monitor with htop or top.',
      mac: 'Check launchd services with launchctl. View system logs in Console.app or with log command. Monitor with Activity Monitor.',
      windows: 'Check services with services.msc or Get-Service in PowerShell. View Event Viewer for system logs. Use Task Manager for monitoring.',
    },
    resources: {
      linux: 'Use cgroups to limit container resources. Check /proc/meminfo and /proc/cpuinfo for system capacity.',
      mac: 'Docker Desktop memory limits apply to the VM, not individual containers. Adjust in Docker Desktop settings.',
      windows: 'Docker Desktop resource limits are configured via WSL 2 .wslconfig file or Docker Desktop settings.',
    },
    application: {
      linux: 'Check application logs in /var/log/ or via journalctl. Use strace for system call tracing.',
      mac: 'Check application logs in ~/Library/Logs/ or /var/log/. Use dtrace or instruments for profiling.',
      windows: 'Check application logs in Event Viewer or the application log directory. Use Process Monitor for detailed tracing.',
    },
  };

  const cat = notes[category] || notes.application;
  return {
    linux: cat.linux,
    mac: cat.mac,
    windows: cat.windows,
  };
}

/**
 * Select relevant config fix templates based on category and issue keywords.
 */
function selectConfigFixes(category, issue) {
  const fixes = [];
  const issueLower = (issue || '').toLowerCase();

  // Always include the category-specific templates
  const categoryTemplates = CONFIG_TEMPLATES[category];
  if (categoryTemplates) {
    for (const tmpl of Object.values(categoryTemplates)) {
      fixes.push({
        type: tmpl.type,
        corrected: tmpl.corrected,
        description: tmpl.description,
      });
    }
  }

  // Add cross-category templates based on keywords
  if (issueLower.includes('nginx') || issueLower.includes('proxy') || issueLower.includes('upstream') || issueLower.includes('502')) {
    const nginxTmpl = CONFIG_TEMPLATES.networking && CONFIG_TEMPLATES.networking.nginx;
    if (nginxTmpl && !fixes.some((f) => f.type === 'nginx.conf')) {
      fixes.push({
        type: nginxTmpl.type,
        corrected: nginxTmpl.corrected,
        description: nginxTmpl.description,
      });
    }
  }

  if (issueLower.includes('docker') || issueLower.includes('container')) {
    const dockerTmpls = CONFIG_TEMPLATES.docker;
    if (dockerTmpls) {
      for (const tmpl of Object.values(dockerTmpls)) {
        if (!fixes.some((f) => f.type === tmpl.type)) {
          fixes.push({
            type: tmpl.type,
            corrected: tmpl.corrected,
            description: tmpl.description,
          });
        }
      }
    }
  }

  if (issueLower.includes('kubernetes') || issueLower.includes('k8s') || issueLower.includes('pod') || issueLower.includes('crash')) {
    const k8sTmpls = CONFIG_TEMPLATES.kubernetes;
    if (k8sTmpls) {
      for (const tmpl of Object.values(k8sTmpls)) {
        if (!fixes.some((f) => f.type === tmpl.type)) {
          fixes.push({
            type: tmpl.type,
            corrected: tmpl.corrected,
            description: tmpl.description,
          });
        }
      }
    }
  }

  return fixes;
}

/**
 * Enhance fix steps with more actionable detail.
 */
function enhanceFixSteps(fixSteps) {
  return fixSteps.map((step, i) => {
    // Add contextual detail to generic steps
    let enhanced = step;
    if (/check.*log/i.test(step) && !/how/i.test(step)) {
      enhanced += '. Use the commands below to view relevant logs.';
    }
    if (/verify.*running/i.test(step) && !/how/i.test(step)) {
      enhanced += '. Use process listing or health check endpoints to confirm.';
    }
    return {
      step: i + 1,
      description: enhanced,
    };
  });
}

/**
 * Generate enhanced fixes from analysis results and parsed logs.
 *
 * @param {object} analysisResult - From ruleAgent or aiAgent ({ issue, rootCause, fixSteps, commands, severity, category })
 * @param {object} parsedResult - From parserAgent.parseLog()
 * @returns {{ issue, rootCause, severity, category, enhancedFixSteps, commands, configFixes, platformNotes }}
 */
function generateFixes(analysisResult, parsedResult) {
  // Handle array of rule matches — pick the highest-severity one as primary
  let analysis = analysisResult;
  if (Array.isArray(analysisResult)) {
    const severityOrder = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
    const sorted = [...analysisResult].sort(
      (a, b) => (severityOrder[a.severity] || 4) - (severityOrder[b.severity] || 4)
    );
    analysis = sorted[0] || {};

    // Merge fix steps and commands from all matches
    const allFixSteps = new Set();
    const allCommands = new Set();
    for (const match of analysisResult) {
      (match.fixSteps || []).forEach((s) => allFixSteps.add(s));
      (match.commands || []).forEach((c) => allCommands.add(c));
    }
    analysis = {
      ...analysis,
      fixSteps: [...allFixSteps],
      commands: [...allCommands],
    };
  }

  const {
    issue = 'Unknown issue',
    rootCause = 'Unable to determine root cause.',
    fixSteps = [],
    commands = [],
    severity = 'medium',
    category = 'application',
  } = analysis;

  const enhancedFixSteps = enhanceFixSteps(fixSteps);
  const enhancedCommands = enhanceCommands(commands, category);
  const configFixes = selectConfigFixes(category, issue);
  const platformNotes = getPlatformNotes(category, issue);

  return {
    issue,
    rootCause,
    severity,
    category,
    enhancedFixSteps,
    commands: enhancedCommands,
    configFixes,
    platformNotes,
  };
}

module.exports = { generateFixes };
