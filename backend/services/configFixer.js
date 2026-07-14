'use strict';

// ── Dockerfile Fixer ──────────────────────────────────────────────────────────

function fixDockerfile(content) {
  const lines = content.split(/\r?\n/);
  const issues = [];
  const suggestions = [];
  const correctedLines = [...lines];

  let hasFrom = false;
  let hasWorkdir = false;
  let hasCopyBeforeDeps = false;
  let firstCopyIndex = -1;
  let firstRunNpmIndex = -1;
  let usesLatestTag = false;
  let hasNodeModulesCopy = false;

  lines.forEach((line, idx) => {
    const trimmed = line.trim();

    // Check for FROM
    if (/^FROM\s+/i.test(trimmed)) {
      hasFrom = true;
      // Check for :latest or no tag
      if (/^FROM\s+\S+:latest\s*$/i.test(trimmed)) {
        usesLatestTag = true;
        issues.push({
          line: idx + 1,
          severity: 'warning',
          message: 'Using :latest tag. Pin to a specific version for reproducible builds.',
        });
        suggestions.push(`Line ${idx + 1}: Replace :latest with a specific version (e.g., node:18-alpine).`);
      } else if (/^FROM\s+\S+\s*$/i.test(trimmed) && !/:/.test(trimmed.split(/\s+/)[1])) {
        usesLatestTag = true;
        issues.push({
          line: idx + 1,
          severity: 'warning',
          message: 'No image tag specified; defaults to :latest. Pin to a specific version.',
        });
        suggestions.push(`Line ${idx + 1}: Add a version tag (e.g., node:18-alpine instead of node).`);
      }
    }

    // Check for WORKDIR
    if (/^WORKDIR\s+/i.test(trimmed)) {
      hasWorkdir = true;
    }

    // Track COPY and RUN npm/yarn install order
    if (/^COPY\s+/i.test(trimmed)) {
      if (firstCopyIndex === -1) firstCopyIndex = idx;
      if (/node_modules/i.test(trimmed)) {
        hasNodeModulesCopy = true;
      }
    }

    if (/^RUN\s+.*(npm\s+install|yarn\s+install|npm\s+ci|yarn\s+--frozen-lockfile)/i.test(trimmed)) {
      if (firstRunNpmIndex === -1) firstRunNpmIndex = idx;
    }

    // Check for COPY . . before npm install (bad layer caching)
    if (/^COPY\s+\.\s+\./i.test(trimmed) && firstRunNpmIndex === -1) {
      hasCopyBeforeDeps = true;
      issues.push({
        line: idx + 1,
        severity: 'warning',
        message: 'COPY . . before installing dependencies breaks Docker layer caching. Copy package.json first, install deps, then copy app code.',
      });
    }
  });

  // Missing FROM
  if (!hasFrom) {
    issues.unshift({
      line: 1,
      severity: 'error',
      message: 'Dockerfile is missing a FROM instruction. Every Dockerfile must begin with FROM.',
    });
    correctedLines.unshift('FROM node:18-alpine');
    suggestions.push('Added FROM node:18-alpine as the base image.');
  }

  // Missing WORKDIR
  if (!hasWorkdir) {
    issues.push({
      line: 0,
      severity: 'warning',
      message: 'No WORKDIR set. Commands will run in the root filesystem.',
    });
    // Insert WORKDIR after FROM
    const fromIdx = correctedLines.findIndex((l) => /^FROM\s+/i.test(l.trim()));
    if (fromIdx !== -1) {
      correctedLines.splice(fromIdx + 1, 0, 'WORKDIR /app');
    } else {
      correctedLines.unshift('WORKDIR /app');
    }
    suggestions.push('Added WORKDIR /app for a clean working directory.');
  }

  // Fix COPY order for better caching
  if (hasCopyBeforeDeps) {
    suggestions.push(
      'Recommended order: COPY package*.json ./ -> RUN npm install -> COPY . . (for better layer caching).'
    );
  }

  // Multi-stage build suggestion
  if (hasNodeModulesCopy) {
    suggestions.push(
      'Consider using a multi-stage build to avoid copying node_modules from the host.'
    );
  }

  // Check for RUN with shell form issues (multiple RUN where one would do)
  let runCount = 0;
  lines.forEach((line) => {
    if (/^RUN\s+/i.test(line.trim())) runCount++;
  });
  if (runCount > 3) {
    suggestions.push(
      `Found ${runCount} separate RUN instructions. Combine related commands with && to reduce image layers.`
    );
  }

  return {
    original: content,
    corrected: correctedLines.join('\n'),
    issues,
    suggestions,
  };
}

// ── Kubernetes YAML Fixer ─────────────────────────────────────────────────────

function fixKubernetes(content) {
  const issues = [];
  const suggestions = [];
  let corrected = content;

  // Check for apiVersion
  if (!/^apiVersion\s*:/m.test(content)) {
    issues.push({
      line: 1,
      severity: 'error',
      message: 'Missing apiVersion field. Every Kubernetes resource must have an apiVersion.',
    });
    corrected = 'apiVersion: apps/v1\n' + corrected;
    suggestions.push('Added apiVersion: apps/v1.');
  }

  // Check for kind
  if (!/^kind\s*:/m.test(content)) {
    issues.push({
      line: 1,
      severity: 'error',
      message: 'Missing kind field. Every Kubernetes resource must specify its kind.',
    });
    const apiIdx = corrected.indexOf('\n');
    if (apiIdx !== -1) {
      corrected = corrected.slice(0, apiIdx + 1) + 'kind: Deployment\n' + corrected.slice(apiIdx + 1);
    } else {
      corrected += '\nkind: Deployment';
    }
    suggestions.push('Added kind: Deployment.');
  }

  // Check for metadata
  if (!/^metadata\s*:/m.test(content)) {
    issues.push({
      line: 1,
      severity: 'error',
      message: 'Missing metadata section.',
    });
    suggestions.push('Add a metadata section with at least a name field.');
  }

  // Check for metadata.name
  if (/^metadata\s*:/m.test(content) && !/^\s+name\s*:/m.test(content)) {
    issues.push({
      line: 0,
      severity: 'error',
      message: 'Missing metadata.name. Every Kubernetes resource must have a name.',
    });
    corrected = corrected.replace(
      /^(metadata\s*:\s*)$/m,
      'metadata:\n  name: my-app'
    );
    suggestions.push('Added metadata.name: my-app (update to your actual app name).');
  }

  // Check for resource limits
  if (/containers\s*:/m.test(content) && !/resources\s*:/m.test(content)) {
    issues.push({
      line: 0,
      severity: 'warning',
      message: 'No resource limits defined for containers. Without limits, a container can consume unbounded CPU and memory.',
    });
    suggestions.push(
      'Add resources.requests and resources.limits to each container spec. Example:\n' +
        '  resources:\n    requests:\n      memory: "128Mi"\n      cpu: "250m"\n    limits:\n      memory: "256Mi"\n      cpu: "500m"'
    );
  }

  // Check for readiness/liveness probes
  if (/containers\s*:/m.test(content)) {
    if (!/readinessProbe\s*:/m.test(content)) {
      issues.push({
        line: 0,
        severity: 'warning',
        message: 'No readinessProbe defined. Kubernetes cannot determine if the container is ready to serve traffic.',
      });
      suggestions.push('Add a readinessProbe (e.g., httpGet on your health endpoint).');
    }
    if (!/livenessProbe\s*:/m.test(content)) {
      issues.push({
        line: 0,
        severity: 'warning',
        message: 'No livenessProbe defined. Kubernetes cannot detect if the container is in a broken state.',
      });
      suggestions.push('Add a livenessProbe to allow Kubernetes to restart unhealthy containers.');
    }
  }

  // Check for namespace
  if (!/namespace\s*:/m.test(content)) {
    issues.push({
      line: 0,
      severity: 'info',
      message: 'No namespace specified. The resource will be created in the default namespace.',
    });
    suggestions.push('Consider specifying a namespace in metadata to organize resources.');
  }

  return {
    original: content,
    corrected,
    issues,
    suggestions,
  };
}

// ── Docker Compose Fixer ──────────────────────────────────────────────────────

function fixDockerCompose(content) {
  const issues = [];
  const suggestions = [];
  let corrected = content;

  // Check for deprecated version field
  const versionMatch = content.match(/^version\s*:\s*['"]?([^'"\n]+)['"]?/m);
  if (versionMatch) {
    const ver = versionMatch[1].trim();
    if (ver === '2' || ver === '2.0' || ver === '2.1') {
      issues.push({
        line: 0,
        severity: 'warning',
        message: `Using deprecated Compose version "${ver}". Upgrade to version 3+ or remove the version field (modern Docker Compose ignores it).`,
      });
      suggestions.push('Remove the version field or upgrade to version "3.8".');
    }
  }
  if (!/^version\s*:/m.test(content) && !/^services\s*:/m.test(content)) {
    issues.push({
      line: 1,
      severity: 'warning',
      message: 'File does not appear to have a standard docker-compose structure (missing version and services).',
    });
  }

  // Check for services section
  if (!/^services\s*:/m.test(content)) {
    issues.push({
      line: 1,
      severity: 'error',
      message: 'Missing services section. Docker Compose requires a services definition.',
    });
    suggestions.push('Add a services section with at least one service defined.');
  }

  // Check for restart policy
  if (/^services\s*:/m.test(content) && !/restart\s*:/m.test(content)) {
    issues.push({
      line: 0,
      severity: 'warning',
      message: 'No restart policy defined. Containers will not automatically restart on failure.',
    });
    suggestions.push('Add restart: unless-stopped or restart: always to each service.');
  }

  // Check for hardcoded ports exposed to all interfaces
  const portLines = content.match(/^\s+ports\s*:\s*\n((?:\s+-\s+.+\n?)*)/gm);
  if (portLines) {
    const portEntries = content.match(/^\s+-\s+["']?(\d+:\d+)["']?\s*$/gm);
    if (portEntries) {
      portEntries.forEach((entry) => {
        const portMapping = entry.trim().replace(/^-\s+["']?/, '').replace(/["']?$/, '');
        // If it's just port:port without a bind address, it binds to 0.0.0.0
        if (/^\d+:\d+$/.test(portMapping)) {
          issues.push({
            line: 0,
            severity: 'warning',
            message: `Port mapping "${portMapping}" binds to all interfaces (0.0.0.0). Consider binding to 127.0.0.1 for local-only access.`,
          });
          suggestions.push(
            `Change "${portMapping}" to "127.0.0.1:${portMapping}" if the service should not be publicly accessible.`
          );
        }
      });
    }
  }

  // Check for healthcheck
  if (/^services\s*:/m.test(content) && !/healthcheck\s*:/m.test(content)) {
    issues.push({
      line: 0,
      severity: 'warning',
      message: 'No healthcheck defined. Docker cannot determine if services are healthy.',
    });
    suggestions.push(
      'Add a healthcheck to critical services. Example:\n' +
        '  healthcheck:\n    test: ["CMD", "curl", "-f", "http://localhost:3000/health"]\n' +
        '    interval: 30s\n    timeout: 10s\n    retries: 3'
    );
  }

  return {
    original: content,
    corrected,
    issues,
    suggestions,
  };
}

// ── Main Export ───────────────────────────────────────────────────────────────

async function fixConfig(content, type) {
  if (!content || typeof content !== 'string') {
    throw new Error('Content is required and must be a string.');
  }

  const validTypes = ['dockerfile', 'kubernetes', 'docker-compose'];
  if (!validTypes.includes(type)) {
    throw new Error(`Invalid config type "${type}". Must be one of: ${validTypes.join(', ')}`);
  }

  switch (type) {
    case 'dockerfile':
      return fixDockerfile(content);
    case 'kubernetes':
      return fixKubernetes(content);
    case 'docker-compose':
      return fixDockerCompose(content);
    default:
      throw new Error(`Unsupported config type: ${type}`);
  }
}

module.exports = { fixConfig };
