import { create } from 'zustand';

const INITIAL_PIPELINE = [
  { name: 'Parser Agent', status: 'pending', duration: null },
  { name: 'Rule Engine', status: 'pending', duration: null },
  { name: 'AI Analyzer', status: 'pending', duration: null },
  { name: 'Fix Generator', status: 'pending', duration: null },
  { name: 'Formatter', status: 'pending', duration: null },
];

const DEFAULT_README = `# LogIQ — AI DevOps Copilot

Welcome to your DevOps Command Center. LogIQ uses agentic AI models to analyze system logs, diagnose infrastructure configuration anomalies, and generate step-by-step resolution runbooks.

### Workspace Structure
* 📁 **logs/**: System stdout/stderr logs from staging and production. Open these to run the **Log Analyzer**.
* 📁 **configs/**: Container Dockerfiles and Kubernetes manifest files. Open these to run the **Config Fixer**.
* 📁 **reports/**: Interactive markdown incident diagnostics and generated action runbooks.

### Quick Actions
* 🛠️ **Analyze Logs**: Open a log file (e.g., \`postgres-pool.log\`) and click **Analyze** to start the diagnostic pipeline.
* ⚡ **Fix Config**: Open a configuration file and click **Fix Config** to patch security and performance issues.
* 📊 **Compare Results**: Switch to the **Compare** panel to view side-by-side diagnostics.`;

const DEFAULT_POSTGRES_LOG = `2026-06-25 14:02:11.458 UTC [7] FATAL: remaining connection slots are reserved for non-replication superuser connections
2026-06-25 14:02:11.460 UTC [18] WARNING: database "app_db" connection limit reached for user "api_service"
2026-06-25 14:02:16.812 UTC [12] ERROR: connection pool exhausted at pg.pool.connect (/app/node_modules/pg/lib/pool.js:45:10)
    at Database.init (/app/src/db.js:8:20)
    at run (/app/src/index.js:15:10)
2026-06-25 14:02:16.815 UTC [12] FATAL: Application crashed due to database connection timeout`;

const DEFAULT_NGINX_LOG = `2026-06-25T14:15:22+00:00 [error] 31#31: *1204 connect() failed (111: Connection refused) while connecting to upstream, client: 192.168.1.5, server: api.logiq.internal, request: "POST /v1/analyze HTTP/1.1", upstream: "http://127.0.0.1:8080/v1/analyze", host: "api.logiq.internal"
2026-06-25T14:15:22+00:00 [warn] 31#31: *1204 upstream server temporarily disabled while connecting to upstream, client: 192.168.1.5, server: api.logiq.internal
2026-06-25T14:15:24+00:00 [error] 31#31: *1204 no live upstreams while connecting to upstream, client: 192.168.1.5, server: api.logiq.internal`;

const DEFAULT_DOCKERFILE = `FROM node:18

# Run app as root
WORKDIR /root

# Install dependencies (no caching optimize)
COPY package*.json ./
RUN npm install

# Copy application source
COPY . .

# Expose app port
EXPOSE 3000

# Start app
CMD ["node", "server.js"]`;

const DEFAULT_K8S_YAML = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
  namespace: production
spec:
  replicas: 3
  template:
    spec:
      containers:
      - name: auth-server
        image: auth-server:latest
        ports:
        - containerPort: 8080
        securityContext:
          privileged: true # Security risk
        # Missing cpu/memory resource limits`;

const DEFAULT_POSTGRES_REPORT = `# Incident Diagnosis Report: PostgreSQL Connection Limit Reached

- **Incident ID:** INC-2026-0625
- **Timestamp:** 2026-06-25 14:02:11 UTC
- **Target Service:** \`auth-service\`
- **Severity:** CRITICAL 🔴

## Executive Summary
The \`auth-service\` container crashed after the PostgreSQL database rejected connection requests due to connection slot exhaustion. This caused upstream Nginx 502 Bad Gateway events.

## Root Cause
The database connection pool limit in Node.js was configured to 50 connections, but postgres server's \`max_connections\` was capped at 100, which was shared among 3 replicas (3 * 50 = 150 connection slots needed).

## Resolution Runbook

### Step 1: Scale down replicas temporarily
Scale down the auth-service replicas to relieve pressure on db slots.
\`\`\`bash
kubectl scale deployment auth-service --replicas=1 -n production
\`\`\`

### Step 2: Increase postgres max connections
Connect to the Postgres primary and increase maximum allowed connections.
\`\`\`bash
psql -U postgres -c "ALTER SYSTEM SET max_connections = 200;"
\`\`\`

### Step 3: Restart postgres instance
Restart the database StatefulSet to apply configuration adjustments.
\`\`\`bash
kubectl rollout restart statefulset postgres-db -n production
\`\`\`

### Step 4: Apply correct connection pool config
Update app environment variables to cap connection pool sizes per instance.
`;

let tabIdCounter = 1;

function createTab(name = 'untitled.log', content = '') {
  return {
    id: tabIdCounter++,
    name,
    content,
    result: null,
    configResult: null,
    dirty: false,
  };
}

const useStore = create((set, get) => ({
  // ── UI state ──
  activeTab: 'analyzer', // 'analyzer' | 'config' | 'history' | 'compare'
  activeSidebarTab: 'explorer', // 'explorer' | 'history' | 'compare' | 'settings'
  sidebarOpen: true,
  inspectorOpen: true,
  viewMode: 'preview', // 'preview' | 'editor' (for markdown preview vs raw code editing)

  // ── Editor ──
  editorContent: DEFAULT_README,
  configType: 'dockerfile',

  // ── Folders & File tree ──
  expandedFolders: {
    logs: true,
    configs: true,
    reports: true,
  },

  // ── Multi-file tabs ──
  editorTabs: [
    createTab('README.md', DEFAULT_README),
    createTab('logs/postgres-pool.log', DEFAULT_POSTGRES_LOG),
    createTab('logs/nginx-gateway.log', DEFAULT_NGINX_LOG),
    createTab('configs/Dockerfile', DEFAULT_DOCKERFILE),
    createTab('configs/k8s-pod.yaml', DEFAULT_K8S_YAML),
    createTab('reports/incident-postgres.md', DEFAULT_POSTGRES_REPORT),
  ],
  activeEditorTabId: 1,

  // ── Results ──
  analysisResult: null,
  configResult: null,
  isAnalyzing: false,

  // ── Comparison ──
  compareMode: false,
  compareLeft: null,   // analysis result object
  compareRight: null,  // analysis result object

  // ── History ──
  history: (() => {
    try {
      const saved = localStorage.getItem('logiq-history');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  })(),

  // ── Console ──
  consoleMessages: [],

  // ── Settings ──
  settings: (() => {
    const defaults = {
      aiModel: 'gemini-2.0-flash',
      useRuleEngine: true,
      useCveAudit: true,
      autoExportReports: false,
      maxLogLines: 10000,
    };
    try {
      const saved = localStorage.getItem('logiq-settings');
      return saved ? { ...defaults, ...JSON.parse(saved) } : defaults;
    } catch { return defaults; }
  })(),

  // ── Pipeline ──
  pipelineStages: INITIAL_PIPELINE.map(s => ({ ...s })),

  // ── Actions ──
  setActiveTab: (activeTab) => set({ activeTab }),
  setActiveSidebarTab: (activeSidebarTab) => set({ activeSidebarTab }),
  setViewMode: (viewMode) => set({ viewMode }),
  toggleFolder: (folder) =>
    set((s) => ({
      expandedFolders: {
        ...s.expandedFolders,
        [folder]: !s.expandedFolders[folder],
      },
    })),

  setEditorContent: (editorContent) => {
    const { activeEditorTabId, editorTabs } = get();
    set({
      editorContent,
      editorTabs: editorTabs.map(t =>
        t.id === activeEditorTabId ? { ...t, content: editorContent, dirty: true } : t
      ),
    });
  },
  setAnalysisResult: (analysisResult) => {
    const { activeEditorTabId, editorTabs } = get();
    set({
      analysisResult,
      editorTabs: editorTabs.map(t =>
        t.id === activeEditorTabId ? { ...t, result: analysisResult } : t
      ),
    });
  },
  setConfigResult: (configResult) => {
    const { activeEditorTabId, editorTabs } = get();
    set({
      configResult,
      editorTabs: editorTabs.map(t =>
        t.id === activeEditorTabId ? { ...t, configResult } : t
      ),
    });
  },
  setIsAnalyzing: (isAnalyzing) => set({ isAnalyzing }),
  setConfigType: (configType) => set({ configType }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
  toggleInspector: () => set((s) => ({ inspectorOpen: !s.inspectorOpen })),

  updateSettings: (patch) =>
    set((s) => {
      const next = { ...s.settings, ...patch };
      try { localStorage.setItem('logiq-settings', JSON.stringify(next)); } catch {}
      return { settings: next };
    }),

  setPipelineStages: (stages) => set({ pipelineStages: stages }),

  resetPipeline: () =>
    set({ pipelineStages: INITIAL_PIPELINE.map(s => ({ ...s })) }),

  addConsoleMessage: (message) =>
    set((s) => ({
      consoleMessages: [
        ...s.consoleMessages,
        {
          id: Date.now() + Math.random(),
          timestamp: new Date().toISOString(),
          ...message,
        },
      ],
    })),

  clearConsole: () => set({ consoleMessages: [] }),

  addToHistory: (item) =>
    set((s) => {
      const next = [{ id: Date.now(), timestamp: new Date().toISOString(), ...item }, ...s.history].slice(0, 100);
      try { localStorage.setItem('logiq-history', JSON.stringify(next)); } catch {}
      return { history: next };
    }),

  setHistory: (history) => {
    try { localStorage.setItem('logiq-history', JSON.stringify(history)); } catch {}
    set({ history });
  },

  clearHistory: () => {
    try { localStorage.removeItem('logiq-history'); } catch {}
    set({ history: [] });
  },

  loadSampleLog: (content) =>
    set({
      editorContent: content,
      activeTab: 'analyzer',
      analysisResult: null,
      viewMode: 'editor',
    }),

  // ── Multi-tab actions ──
  addEditorTab: (name, content = '') => {
    const tab = createTab(name, content);
    let activeTab = get().activeTab;
    let viewMode = get().viewMode;

    if (name.endsWith('.log')) {
      activeTab = 'analyzer';
      viewMode = 'editor';
    } else if (name.includes('config') || name.toLowerCase().includes('docker') || name.endsWith('.yaml') || name.endsWith('.yml')) {
      activeTab = 'config';
      viewMode = 'editor';
    } else if (name.endsWith('.md')) {
      viewMode = 'preview';
    }

    set((s) => ({
      editorTabs: [...s.editorTabs, tab],
      activeEditorTabId: tab.id,
      editorContent: content,
      analysisResult: null,
      configResult: null,
      activeTab,
      viewMode,
    }));
    return tab.id;
  },

  closeEditorTab: (tabId) => {
    const { editorTabs, activeEditorTabId } = get();
    if (editorTabs.length <= 1) return; // keep at least one tab
    const remaining = editorTabs.filter(t => t.id !== tabId);
    const switchTo = tabId === activeEditorTabId
      ? remaining[remaining.length - 1]
      : remaining.find(t => t.id === activeEditorTabId) || remaining[0];
    
    let activeTab = get().activeTab;
    let viewMode = get().viewMode;

    if (switchTo.name.endsWith('.log')) {
      activeTab = 'analyzer';
      viewMode = 'editor';
    } else if (switchTo.name.includes('config') || switchTo.name.toLowerCase().includes('docker') || switchTo.name.endsWith('.yaml') || switchTo.name.endsWith('.yml')) {
      activeTab = 'config';
      viewMode = 'editor';
    } else if (switchTo.name.endsWith('.md')) {
      viewMode = 'preview';
    }

    set({
      editorTabs: remaining,
      activeEditorTabId: switchTo.id,
      editorContent: switchTo.content,
      analysisResult: switchTo.result,
      configResult: switchTo.configResult,
      activeTab,
      viewMode,
    });
  },

  switchEditorTab: (tabId) => {
    const tab = get().editorTabs.find(t => t.id === tabId);
    if (!tab) return;

    let activeTab = get().activeTab;
    let viewMode = get().viewMode;

    if (tab.name.endsWith('.log')) {
      activeTab = 'analyzer';
      viewMode = 'editor';
    } else if (tab.name.includes('config') || tab.name.toLowerCase().includes('docker') || tab.name.endsWith('.yaml') || tab.name.endsWith('.yml')) {
      activeTab = 'config';
      viewMode = 'editor';
    } else if (tab.name.endsWith('.md')) {
      viewMode = 'preview';
    }

    set({
      activeEditorTabId: tabId,
      editorContent: tab.content,
      analysisResult: tab.result,
      configResult: tab.configResult,
      activeTab,
      viewMode,
    });
  },

  renameEditorTab: (tabId, name) => {
    set((s) => ({
      editorTabs: s.editorTabs.map(t => t.id === tabId ? { ...t, name } : t),
    }));
  },

  // ── Comparison actions ──
  setCompareMode: (compareMode) => set({ compareMode }),
  setCompareLeft: (compareLeft) => set({ compareLeft }),
  setCompareRight: (compareRight) => set({ compareRight }),
  clearComparison: () => set({ compareMode: false, compareLeft: null, compareRight: null }),
}));

export default useStore;
