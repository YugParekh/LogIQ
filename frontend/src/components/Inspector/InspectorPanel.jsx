import { useState } from 'react';
import useStore from '../../hooks/useStore';

/* ── Helpers ── */
function getSeverityString(sev) {
  if (!sev) return 'info';
  if (typeof sev === 'string') return sev.toLowerCase();
  if (typeof sev === 'object') return (sev.level || sev.label || 'info').toLowerCase();
  return 'info';
}
function getSeverityLabel(sev) {
  if (!sev) return 'Info';
  if (typeof sev === 'string') return sev.charAt(0).toUpperCase() + sev.slice(1);
  if (typeof sev === 'object') return sev.label || sev.level || 'Info';
  return 'Info';
}

const SEV = {
  critical: { bg: 'bg-red-light', text: 'text-red', dot: 'bg-red', border: 'border-red/20' },
  high:     { bg: 'bg-red-light', text: 'text-red', dot: 'bg-red', border: 'border-red/20' },
  error:    { bg: 'bg-red-light', text: 'text-red', dot: 'bg-red', border: 'border-red/20' },
  warning:  { bg: 'bg-amber-light', text: 'text-amber', dot: 'bg-amber', border: 'border-amber/20' },
  medium:   { bg: 'bg-amber-light', text: 'text-amber', dot: 'bg-amber', border: 'border-amber/20' },
  low:      { bg: 'bg-green-light', text: 'text-green', dot: 'bg-green', border: 'border-green/20' },
  info:     { bg: 'bg-blue-light', text: 'text-blue', dot: 'bg-blue', border: 'border-blue/20' },
  success:  { bg: 'bg-green-light', text: 'text-green', dot: 'bg-green', border: 'border-green/20' },
};

function Badge({ severity }) {
  const level = getSeverityString(severity);
  const label = getSeverityLabel(severity);
  const s = SEV[level] || SEV.info;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-2xs font-semibold border ${s.bg} ${s.text} ${s.border}`}>
      <span className={`w-[5px] h-[5px] rounded-full ${s.dot}`} />{label}
    </span>
  );
}

function CopyBtn({ text }) {
  const [ok, set] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard.writeText(text); set(true); setTimeout(() => set(false), 1500); }}
      className={`px-2 py-0.5 rounded text-2xs font-medium transition-all ${ok ? 'bg-green-light text-green' : 'text-ink-faint hover:text-ink-tertiary hover:bg-surface-2'}`}>
      {ok ? 'Copied' : 'Copy'}
    </button>
  );
}

/* ── Section ── */
function Section({ num, title, children, defaultOpen = true, count }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-xl border border-border bg-surface-0 overflow-hidden animate-fadeIn">
      <button onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 transition-colors">
        {num && <span className="text-2xs font-mono text-ink-faint shrink-0">{num}</span>}
        <span className="text-xs font-semibold text-ink-secondary uppercase tracking-wider flex-1">{title}</span>
        {count !== undefined && <span className="text-2xs text-ink-faint bg-surface-2 px-1.5 py-0.5 rounded-full font-mono">{count}</span>}
        <svg className={`w-3 h-3 text-ink-faint transition-transform duration-200 ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <div style={{ maxHeight: open ? '2000px' : '0px', opacity: open ? 1 : 0, overflow: 'hidden' }} className="transition-all duration-200">
        <div className="px-4 pb-4 pt-0.5">{children}</div>
      </div>
    </div>
  );
}

/* ── Log Analysis ── */
function LogAnalysisView({ result }) {
  const issue = result.issue || '';
  const rootCause = result.rootCause || result.root_cause || '';
  const category = result.category || result.metadata?.category || '';
  const method = result.metadata?.analysisMethod || result.analysisMethod || result.method || '';
  const processingTime = result.metadata?.processingTime || result.processingTime || '';

  const fixSteps = (result.fixSteps || result.fix_steps || []).map(s =>
    typeof s === 'string' ? { description: s } : { description: s.description || s.text || JSON.stringify(s) }
  );
  const commands = (result.commands || []).map(c =>
    typeof c === 'string' ? { command: c, description: '', dangerous: false } : { command: c.command || c.cmd || JSON.stringify(c), description: c.description || '', dangerous: !!c.dangerous }
  );
  const configFixes = result.configFixes || result.config_fixes || [];

  return (
    <div className="space-y-3">
      {issue && (
        <Section num="01" title="Issue">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <Badge severity={result.severity} />
            {category && <span className="text-2xs font-medium px-2 py-0.5 rounded-full bg-surface-2 text-ink-tertiary border border-border">{category}</span>}
          </div>
          <p className="text-base text-ink leading-relaxed">{issue}</p>
        </Section>
      )}

      {rootCause && (
        <Section num="02" title="Root Cause">
          <p className="text-base text-ink-secondary leading-relaxed">{rootCause}</p>
        </Section>
      )}

      {fixSteps.length > 0 && (
        <Section num="03" title="Resolution" count={fixSteps.length}>
          <div className="space-y-1">
            {fixSteps.map((s, i) => (
              <div key={i} className="flex gap-3 items-start py-2.5 px-3 rounded-lg hover:bg-surface-2 transition-colors group">
                <span className="shrink-0 w-6 h-6 rounded-lg bg-accent-light text-accent text-2xs font-bold flex items-center justify-center mt-0.5">{i + 1}</span>
                <span className="text-sm text-ink-secondary group-hover:text-ink leading-relaxed transition-colors">{s.description}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      {commands.length > 0 && (
        <Section num="04" title="Commands" count={commands.length}>
          <div className="space-y-2">
            {commands.map((c, i) => (
              <div key={i}>
                {c.description && <p className="text-2xs text-ink-tertiary mb-1 px-1">{c.description}</p>}
                <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 group transition-all ${
                  c.dangerous ? 'bg-red-light border-red/15 hover:border-red/30' : 'bg-surface-2 border-border hover:border-border-strong'
                }`}>
                  <span className="text-ink-faint text-2xs select-none font-mono">$</span>
                  <code className="flex-1 text-xs font-mono text-ink break-all">{c.command}</code>
                  {c.dangerous && <span className="text-[8px] font-bold text-red uppercase tracking-widest shrink-0">caution</span>}
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity"><CopyBtn text={c.command} /></span>
                </div>
              </div>
            ))}
          </div>
        </Section>
      )}

      {configFixes.length > 0 && (
        <Section num="05" title="Config Fixes" count={configFixes.length}>
          {configFixes.map((fix, i) => (
            <div key={i} className="mb-3 last:mb-0">
              {fix.description && <p className="text-2xs text-ink-tertiary mb-2">{fix.description}</p>}
              <div className="relative rounded-lg bg-surface-2 border border-border p-3 group">
                <pre className="text-xs font-mono text-ink-secondary whitespace-pre-wrap break-words">{fix.corrected || JSON.stringify(fix, null, 2)}</pre>
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"><CopyBtn text={fix.corrected || JSON.stringify(fix, null, 2)} /></div>
              </div>
            </div>
          ))}
        </Section>
      )}

      {/* Meta */}
      <div className="flex flex-wrap items-center gap-4 px-1 pt-2">
        {method && <span className="text-2xs text-ink-faint flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-accent/40" />{method}</span>}
        {processingTime && <span className="text-2xs text-ink-faint font-mono">{processingTime}</span>}
      </div>
    </div>
  );
}

/* ── Config Fix View ── */
function ConfigFixView({ result }) {
  const issues = result.issues || result.errors || [];
  const suggestions = result.suggestions || result.recommendations || [];
  const corrected = result.corrected || result.correctedConfig || result.fixedConfig || '';
  const [showDiff, setShowDiff] = useState(false);
  const [applied, setApplied] = useState(false);

  const handleApplyFix = () => {
    if (!corrected) return;
    const store = useStore.getState();
    store.setEditorContent(corrected);
    store.addConsoleMessage({ level: 'success', text: 'Applied corrected config to editor' });
    setApplied(true);
    setTimeout(() => setApplied(false), 3000);
  };

  return (
    <div className="space-y-3">
      {issues.length > 0 && (
        <Section num="01" title="Issues Found" count={issues.length}>
          <div className="space-y-2">
            {issues.map((issue, i) => (
              <div key={i} className="flex gap-2.5 items-start text-sm text-ink-secondary py-1">
                <span className="text-red shrink-0 mt-0.5 text-xs">✕</span>
                <span>{typeof issue === 'string' ? issue : issue.message || issue.description || JSON.stringify(issue)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}
      {suggestions.length > 0 && (
        <Section num="02" title="Suggestions" count={suggestions.length}>
          {suggestions.map((s, i) => (
            <p key={i} className="text-sm text-ink-secondary py-1 pl-3 border-l-2 border-amber/30">
              {typeof s === 'string' ? s : s.message || s.text || JSON.stringify(s)}
            </p>
          ))}
        </Section>
      )}
      {corrected && (
        <Section num="03" title="Corrected Config">
          <div className="relative rounded-lg bg-surface-2 border border-border p-3 group">
            <pre className="text-xs font-mono text-ink-secondary whitespace-pre-wrap break-words">{corrected}</pre>
            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"><CopyBtn text={corrected} /></div>
          </div>
          <div className="flex gap-2 mt-3">
            <button
              onClick={handleApplyFix}
              disabled={applied}
              className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all ${
                applied
                  ? 'bg-green-light text-green border border-green/20'
                  : 'bg-accent text-white hover:bg-accent-hover shadow-sm'
              }`}
            >
              {applied ? '✓ Applied to Editor' : '⚡ Apply Fix to Editor'}
            </button>
          </div>
        </Section>
      )}
    </div>
  );
}

/* ── Main ── */
export default function InspectorPanel() {
  const analysisResult = useStore(s => s.analysisResult);
  const configResult = useStore(s => s.configResult);
  const activeTab = useStore(s => s.activeTab);
  const isAnalyzing = useStore(s => s.isAnalyzing);

  const isConfig = activeTab === 'config';
  const result = isConfig ? configResult : analysisResult;

  const handleExport = () => {
    if (!result) return;
    const json = JSON.stringify(result, null, 2);
    navigator.clipboard.writeText(json).then(() => {}, () => {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `analysis-${Date.now()}.json`; a.click(); URL.revokeObjectURL(url);
    });
  };

  return (
    <div className="h-full flex flex-col bg-surface-1">
      {/* Header */}
      <div className="h-11 flex items-center gap-2 px-5 border-b border-border shrink-0">
        <span className="text-xs font-semibold text-ink-tertiary uppercase tracking-wider">Inspector</span>
        {result && (
          <>
            <span className="text-border-strong mx-1">·</span>
            <span className="text-2xs text-green font-semibold flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-green" />Ready</span>
            <button onClick={handleExport} className="ml-auto text-2xs text-ink-tertiary hover:text-ink-secondary hover:bg-surface-2 px-2 py-1 rounded transition-all">
              Export JSON
            </button>
          </>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3">
        {isAnalyzing ? (
          <div className="flex flex-col items-center justify-center h-full gap-4">
            <div className="w-10 h-10 rounded-2xl bg-accent-light flex items-center justify-center">
              <svg className="w-5 h-5 text-accent animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 11-6.219-8.56"/></svg>
            </div>
            <div className="text-center">
              <p className="text-sm text-ink-secondary font-medium">Processing pipeline</p>
              <p className="text-2xs text-ink-faint mt-1">5 agents working</p>
            </div>
          </div>
        ) : result ? (
          isConfig ? <ConfigFixView result={result} /> : <LogAnalysisView result={result} />
        ) : (
          <div className="flex flex-col items-center justify-center h-full text-center px-8 gap-4">
            <div className="w-12 h-12 rounded-2xl bg-surface-2 border border-border flex items-center justify-center">
              <svg className="w-6 h-6 text-ink-faint" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25m18 0A2.25 2.25 0 0018.75 3H5.25A2.25 2.25 0 003 5.25m18 0V12a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 12V5.25"/></svg>
            </div>
            <div>
              <p className="text-sm text-ink-secondary font-medium">No analysis yet</p>
              <p className="text-2xs text-ink-faint mt-1">Paste logs and run the pipeline</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
