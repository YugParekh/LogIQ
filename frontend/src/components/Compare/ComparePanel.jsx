import { useState } from 'react';
import useStore from '../../hooks/useStore';

function getSev(result) {
  const sev = result?.severity;
  if (!sev) return 'unknown';
  if (typeof sev === 'string') return sev.toLowerCase();
  if (typeof sev === 'object') return (sev.level || sev.label || 'unknown').toLowerCase();
  return 'unknown';
}

const SEV_ORDER = { critical: 4, high: 3, error: 3, warning: 2, medium: 2, info: 1, low: 0, success: 0, unknown: -1 };

function CompareCard({ label, result, side }) {
  if (!result) {
    return (
      <div className="flex-1 min-w-0 rounded-xl border-2 border-dashed border-border flex items-center justify-center p-8">
        <div className="text-center">
          <div className="w-10 h-10 rounded-2xl bg-surface-2 border border-border flex items-center justify-center mx-auto mb-3">
            <svg className="w-5 h-5 text-ink-faint" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 4v16m8-8H4"/></svg>
          </div>
          <p className="text-sm text-ink-tertiary">Select {label.toLowerCase()}</p>
        </div>
      </div>
    );
  }

  const sev = getSev(result);
  const method = result.metadata?.analysisMethod || result.method || 'unknown';
  const steps = result.fixSteps || result.fix_steps || [];
  const commands = result.commands || [];

  return (
    <div className="flex-1 min-w-0 rounded-xl border border-border bg-surface-0 overflow-hidden shadow-card">
      <div className={`px-4 py-2.5 border-b border-border flex items-center justify-between ${
        side === 'left' ? 'bg-red-light' : 'bg-green-light'
      }`}>
        <span className={`text-xs font-semibold uppercase tracking-wider ${side === 'left' ? 'text-red' : 'text-green'}`}>{label}</span>
        <span className="text-2xs font-medium text-ink-tertiary capitalize">{sev}</span>
      </div>

      <div className="p-4 space-y-4">
        <div>
          <p className="text-2xs font-semibold text-ink-tertiary uppercase tracking-wider mb-1.5">Issue</p>
          <p className="text-base text-ink leading-relaxed">{result.issue || '—'}</p>
        </div>

        <div>
          <p className="text-2xs font-semibold text-ink-tertiary uppercase tracking-wider mb-1.5">Root Cause</p>
          <p className="text-base text-ink-secondary leading-relaxed">{result.rootCause || result.root_cause || '—'}</p>
        </div>

        <div>
          <p className="text-2xs font-semibold text-ink-tertiary uppercase tracking-wider mb-1.5">Fix Steps ({steps.length})</p>
          <div className="space-y-1">
            {steps.slice(0, 5).map((s, i) => {
              const desc = typeof s === 'string' ? s : (s.description || s.text || '');
              return <p key={i} className="text-xs text-ink-secondary pl-3 border-l-2 border-border py-0.5">{i + 1}. {desc}</p>;
            })}
            {steps.length > 5 && <p className="text-2xs text-ink-faint">+{steps.length - 5} more</p>}
          </div>
        </div>

        <div>
          <p className="text-2xs font-semibold text-ink-tertiary uppercase tracking-wider mb-1.5">Commands ({commands.length})</p>
          {commands.slice(0, 4).map((c, i) => {
            const cmd = typeof c === 'string' ? c : (c.command || c.cmd || '');
            return (
              <code key={i} className="block text-xs font-mono text-ink bg-surface-2 px-2.5 py-1.5 rounded-lg border border-border mb-1 break-all">$ {cmd}</code>
            );
          })}
        </div>

        <div className="flex gap-3 text-2xs font-mono text-ink-faint pt-2 border-t border-border">
          <span>method: {method}</span>
          {result.timestamp && <span>{new Date(result.timestamp).toLocaleTimeString()}</span>}
        </div>
      </div>
    </div>
  );
}

function DiffSummary({ left, right }) {
  if (!left || !right) return null;

  const leftSev = getSev(left);
  const rightSev = getSev(right);
  const sevImproved = (SEV_ORDER[rightSev] ?? 0) < (SEV_ORDER[leftSev] ?? 0);
  const sevWorsened = (SEV_ORDER[rightSev] ?? 0) > (SEV_ORDER[leftSev] ?? 0);
  const issueChanged = (left.issue || '') !== (right.issue || '');
  const leftSteps = (left.fixSteps || left.fix_steps || []).length;
  const rightSteps = (right.fixSteps || right.fix_steps || []).length;

  return (
    <div className="rounded-xl border border-border bg-surface-0 p-4 shadow-card animate-fadeIn">
      <p className="text-xs font-semibold text-ink-tertiary uppercase tracking-wider mb-3">Comparison Summary</p>
      <div className="grid grid-cols-3 gap-4">
        <div className="text-center p-3 rounded-lg bg-surface-2">
          <p className="text-2xs text-ink-tertiary mb-1">Severity</p>
          <p className={`text-base font-bold ${sevImproved ? 'text-green' : sevWorsened ? 'text-red' : 'text-ink-secondary'}`}>
            {sevImproved ? '↓ Improved' : sevWorsened ? '↑ Worsened' : 'Same'}
          </p>
          <p className="text-2xs text-ink-faint mt-0.5">{leftSev} → {rightSev}</p>
        </div>
        <div className="text-center p-3 rounded-lg bg-surface-2">
          <p className="text-2xs text-ink-tertiary mb-1">Issue</p>
          <p className={`text-base font-bold ${issueChanged ? 'text-amber' : 'text-ink-secondary'}`}>
            {issueChanged ? 'Changed' : 'Same'}
          </p>
        </div>
        <div className="text-center p-3 rounded-lg bg-surface-2">
          <p className="text-2xs text-ink-tertiary mb-1">Fix Steps</p>
          <p className="text-base font-bold text-ink-secondary">{leftSteps} → {rightSteps}</p>
        </div>
      </div>
    </div>
  );
}

export default function ComparePanel() {
  const history = useStore(s => s.history);
  const compareLeft = useStore(s => s.compareLeft);
  const compareRight = useStore(s => s.compareRight);
  const setCompareLeft = useStore(s => s.setCompareLeft);
  const setCompareRight = useStore(s => s.setCompareRight);
  const clearComparison = useStore(s => s.clearComparison);
  const setActiveTab = useStore(s => s.setActiveTab);
  const setActiveSidebarTab = useStore(s => s.setActiveSidebarTab);

  const [selectingSide, setSelectingSide] = useState(null);

  const handleSelect = (item) => {
    if (selectingSide === 'left') setCompareLeft(item.result);
    else if (selectingSide === 'right') setCompareRight(item.result);
    setSelectingSide(null);
  };

  return (
    <div className="h-full flex flex-col bg-surface-0">
      {/* Header */}
      <div className="h-11 flex items-center justify-between px-5 border-b border-border bg-surface-1 shrink-0">
        <span className="text-xs font-semibold text-ink-tertiary uppercase tracking-wider">Compare Analyses</span>
        <div className="flex items-center gap-2">
          <button onClick={clearComparison}
            className="px-2.5 py-1 rounded text-2xs font-medium text-ink-tertiary hover:text-ink-secondary hover:bg-surface-2 transition-all">Reset</button>
          <button onClick={() => { clearComparison(); setActiveTab('analyzer'); setActiveSidebarTab('explorer'); }}
            className="px-2.5 py-1 rounded text-2xs font-medium text-ink-tertiary hover:text-ink-secondary hover:bg-surface-2 transition-all">Close</button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Picker */}
        <div className="flex gap-3">
          <button onClick={() => setSelectingSide(selectingSide === 'left' ? null : 'left')}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all ${
              selectingSide === 'left' ? 'border-red/30 text-red bg-red-light' : 'border-border text-ink-secondary hover:text-ink hover:border-border-strong hover:bg-surface-2'
            }`}>
            {compareLeft ? 'Change Before' : 'Select Before'}
          </button>
          <button onClick={() => setSelectingSide(selectingSide === 'right' ? null : 'right')}
            className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-all ${
              selectingSide === 'right' ? 'border-green/30 text-green bg-green-light' : 'border-border text-ink-secondary hover:text-ink hover:border-border-strong hover:bg-surface-2'
            }`}>
            {compareRight ? 'Change After' : 'Select After'}
          </button>
        </div>

        {selectingSide && (
          <div className="rounded-xl border border-border bg-surface-0 max-h-44 overflow-y-auto shadow-card animate-fadeIn">
            {history.length === 0 ? (
              <p className="p-4 text-sm text-ink-tertiary">Run some analyses first</p>
            ) : (
              history.map((item, i) => (
                <button key={item.id || i} onClick={() => handleSelect(item)}
                  className="w-full text-left px-4 py-2.5 text-sm text-ink-secondary hover:bg-surface-2 hover:text-ink border-b border-border-faint last:border-0 transition-all">
                  <span className="text-ink-faint mr-2 font-mono">{i + 1}.</span>
                  {item.result?.issue?.slice(0, 50) || 'Analysis'}
                </button>
              ))
            )}
          </div>
        )}

        {/* Side-by-side */}
        <div className="flex gap-4">
          <CompareCard label="Before" result={compareLeft} side="left" />
          <CompareCard label="After" result={compareRight} side="right" />
        </div>

        <DiffSummary left={compareLeft} right={compareRight} />
      </div>
    </div>
  );
}
