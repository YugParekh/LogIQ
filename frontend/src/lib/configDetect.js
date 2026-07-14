/**
 * Auto-detect config type from content.
 * Returns 'dockerfile' | 'kubernetes' | 'docker-compose' | null
 */
export function detectConfigType(content) {
  if (!content || typeof content !== 'string') return null;
  const trimmed = content.trim();
  const lines = trimmed.split('\n').slice(0, 30); // check first 30 lines

  // Dockerfile: starts with FROM, has RUN/CMD/COPY/EXPOSE/ENTRYPOINT
  const dockerfileKeywords = /^(FROM|ARG|RUN|CMD|COPY|ADD|EXPOSE|ENTRYPOINT|WORKDIR|ENV|LABEL|VOLUME|USER|HEALTHCHECK|SHELL|STOPSIGNAL)\s/i;
  const dockerfileHits = lines.filter(l => dockerfileKeywords.test(l.trim())).length;
  if (dockerfileHits >= 2) return 'dockerfile';

  // YAML-based: check for K8s vs Compose markers
  const hasApiVersion = lines.some(l => /^apiVersion:/i.test(l.trim()));
  const hasKind = lines.some(l => /^kind:\s*(Pod|Deployment|Service|Ingress|ConfigMap|StatefulSet|DaemonSet|Job|CronJob|Namespace|PersistentVolume|ReplicaSet|HorizontalPodAutoscaler)/i.test(l.trim()));
  if (hasApiVersion && hasKind) return 'kubernetes';

  const hasServices = lines.some(l => /^services:/i.test(l.trim()));
  const hasVersion = lines.some(l => /^version:/i.test(l.trim()));
  if (hasServices) return 'docker-compose';
  if (hasVersion && content.includes('image:') && content.includes('ports:')) return 'docker-compose';

  return null;
}

/**
 * Detect if content looks like a config file vs raw logs.
 */
export function isConfigContent(content) {
  return detectConfigType(content) !== null;
}
