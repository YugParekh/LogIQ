import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Copy,
  Check,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

// Copyable Terminal Command for MD Previews
function CopyableCommand({ command }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-surface-1 border border-border rounded font-mono text-[11px] text-ink-secondary group my-2">
      <div className="flex items-center gap-1.5 truncate">
        <span className="text-accent select-none font-semibold">$</span>
        <code className="text-ink break-all select-all font-mono">{command}</code>
      </div>
      <button 
        onClick={handleCopy} 
        className="p-1 rounded hover:bg-surface-4 text-ink-tertiary hover:text-ink transition-colors shrink-0"
        title="Copy Command"
      >
        {copied ? <Check className="w-3 h-3 text-green" /> : <Copy className="w-3.5 h-3.5" />}
      </button>
    </div>
  );
}

export default function DocumentPreview({ fileName }) {
  const isReadme = fileName.endsWith('README.md') || fileName.toLowerCase().includes('readme');
  const isReport = fileName.includes('reports/') || fileName.endsWith('.md') && !isReadme;

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
  };

  const itemVariants = {
    hidden: { y: 10, opacity: 0 },
    visible: { y: 0, opacity: 1, transition: { duration: 0.25, ease: "easeOut" } }
  };

  // ── Render standard VS Code README Markdown Preview ──
  if (isReadme) {
    return (
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-3xl mx-auto px-8 py-10 space-y-6 text-sans leading-relaxed select-text scrollbar-thin overflow-y-auto h-full text-xs text-ink-secondary"
      >
        <motion.div variants={itemVariants} className="border-b border-border pb-3">
          <h1 className="text-2xl font-bold text-ink tracking-tight">LogIQ — AI DevOps Copilot</h1>
          <p className="text-xs text-ink-tertiary mt-1">Version 1.0.0 · Local Workspace Agent</p>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-3">
          <p>
            Welcome to the LogIQ diagnostics workspace. LogIQ leverages specialized local AI agents to automatically analyze service logs, audit container files, and construct executable runbooks.
          </p>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-3">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-1.5 mt-6">Workspace Structure</h2>
          <p>The workspace directory groups configurations, system feeds, and diagnostics:</p>
          <ul className="list-disc pl-5 space-y-2 text-ink-secondary">
            <li>
              <strong>📁 logs/</strong>: Directory containing server output diagnostics (e.g. <code className="bg-surface-3 px-1 rounded font-mono text-[10px]">postgres-pool.log</code>). Highlight a log file and click the <strong className="text-accent">Analyze</strong> button to diagnose root causes.
            </li>
            <li>
              <strong>📁 configs/</strong>: Holds container manifests and configurations. Audits files like Dockerfile for security loopholes, and patches resource limits.
            </li>
            <li>
              <strong>📁 reports/</strong>: Holds markdown runbooks and generated incident logs. Reports render in this Document View.
            </li>
          </ul>
        </motion.div>

        <motion.div variants={itemVariants} className="space-y-3">
          <h2 className="text-sm font-bold text-ink border-b border-border pb-1.5 mt-6">Getting Started</h2>
          <ol className="list-decimal pl-5 space-y-2 text-ink-secondary">
            <li>Select a log file under the explorer tree (e.g. <code className="bg-surface-3 px-1 rounded font-mono text-[10px]">postgres-pool.log</code>).</li>
            <li>Click the blue <strong className="text-accent">Analyze</strong> action button in the center control panel.</li>
            <li>Monitor agent pipeline steps (Parser, AI Analyzer, Fixer) in the Sidebar Runner.</li>
            <li>Inspect parsed root causes, resolution commands, and config modifications in the right-side inspector.</li>
          </ol>
        </motion.div>
      </motion.div>
    );
  }

  // ── Render standard VS Code Incident Report Markdown Preview ──
  if (isReport) {
    return (
      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-3xl mx-auto px-8 py-10 space-y-6 text-sans leading-relaxed select-text scrollbar-thin overflow-y-auto h-full text-xs text-ink-secondary"
      >
        {/* Title */}
        <motion.div variants={itemVariants} className="border-b border-border pb-3">
          <div className="flex items-center gap-2 text-[10px] font-bold text-red uppercase tracking-wider mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-red animate-ping" />
            <span>Critical Diagnostic Report</span>
          </div>
          <h1 className="text-xl font-bold text-ink tracking-tight leading-snug">
            PostgreSQL Database Connection Slots Exhausted
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[10px] text-ink-tertiary font-mono">
            <span>ID: INC-2026-0625</span>
            <span>Target: auth-service</span>
            <span>Created: 2026-06-25 14:02:11 UTC</span>
          </div>
        </motion.div>

        {/* Executive Summary */}
        <motion.div variants={itemVariants} className="space-y-2">
          <h2 className="text-xs font-bold text-ink uppercase tracking-wider border-b border-border pb-1 mt-4">Executive Summary</h2>
          <p>
            The container cluster experienced cascading connection timeouts originating from the auth-service container pod, caused by pg client connection slot pool exhaustion. This triggered database exceptions and caused Nginx 502 Bad Gateway logs on downstream API load balancers.
          </p>
        </motion.div>

        {/* Root Cause */}
        <motion.div variants={itemVariants} className="space-y-2">
          <h2 className="text-xs font-bold text-ink uppercase tracking-wider border-b border-border pb-1 mt-4">Root Cause</h2>
          <p>
            The maximum connection pool size per container replica was set to 50 slots. With three active deployment replicas executing concurrently, the combined container connections (150 connections) exceeded the PostgreSQL backend server setting of <code className="bg-surface-3 px-1 rounded font-mono text-[10px]">max_connections = 100</code>.
          </p>
        </motion.div>

        {/* Resolution Timeline */}
        <motion.div variants={itemVariants} className="space-y-3">
          <h2 className="text-xs font-bold text-ink uppercase tracking-wider border-b border-border pb-1 mt-4">Resolution Runbook</h2>
          <p className="text-ink-tertiary">Execute the following runbook instructions in your cluster shell to resolve the connection slots limitation:</p>

          <div className="relative pl-5 border-l border-border ml-2 space-y-5 mt-4">
            
            {/* Step 1 */}
            <div className="relative">
              {/* Timeline marker */}
              <div className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-accent border border-surface-0" />
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-ink-tertiary uppercase font-mono">Step 1. Scale down auth-service deployment</span>
                <p>Temporarily reduce active replicas to 1 container pod to close current db slot connections.</p>
                <CopyableCommand command="kubectl scale deployment auth-service --replicas=1 -n production" />
              </div>
            </div>

            {/* Step 2 */}
            <div className="relative">
              <div className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-accent border border-surface-0" />
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-ink-tertiary uppercase font-mono">Step 2. Increase db server max connections limit</span>
                <p>Modify Postgres system configuration directly using an administrative psql query execution.</p>
                <CopyableCommand command='psql -U postgres -c "ALTER SYSTEM SET max_connections = 200;"' />
              </div>
            </div>

            {/* Step 3 */}
            <div className="relative">
              <div className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-accent border border-surface-0" />
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-ink-tertiary uppercase font-mono">Step 3. Restart Postgres State StatefulSet</span>
                <p>Perform a rolling restart of the database server instances to load the updated max_connections variable values.</p>
                <CopyableCommand command="kubectl rollout restart statefulset postgres-db -n production" />
              </div>
            </div>

            {/* Step 4 */}
            <div className="relative">
              <div className="absolute -left-[25px] top-1.5 w-2 h-2 rounded-full bg-accent border border-surface-0" />
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-ink-tertiary uppercase font-mono">Step 4. Cap database connection pool values</span>
                <p>Update container config variables to restrict pool sizes. Modify values in deployment container specification:</p>
                <div className="p-3 bg-surface-1 border border-border rounded font-mono text-[10px] text-ink-secondary mt-1">
                  DATABASE_MAX_POOL_SIZE=20<br/>
                  DATABASE_IDLE_TIMEOUT=30000
                </div>
              </div>
            </div>

          </div>
        </motion.div>
      </motion.div>
    );
  }

  // ── Generic Markdown View ──
  return (
    <div className="max-w-3xl mx-auto px-8 py-10 space-y-6 text-sans leading-relaxed select-text scrollbar-thin overflow-y-auto h-full text-xs text-ink-secondary">
      <h1 className="text-lg font-bold text-ink tracking-tight capitalize border-b border-border pb-3">
        {fileName.split('/').slice(-1)[0]}
      </h1>
      <p className="italic text-ink-tertiary text-2xs">Viewing markdown file in document mode.</p>
      <div className="bg-surface-1 border border-border rounded-xl p-4 font-mono text-2xs text-ink-secondary overflow-x-auto">
        No parser styled view configured for this markdown file. Modify code editing view instead.
      </div>
    </div>
  );
}
