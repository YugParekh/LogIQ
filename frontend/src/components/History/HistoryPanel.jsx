import { useEffect, useCallback } from 'react';
import useStore from '../../hooks/useStore';
import { getHistory } from '../../lib/api';

function relativeTime(ts) {
  if (!ts) return '';
  const diff = Date.now() - new Date(ts).getTime();
  if (isNaN(diff) || diff < 0) return 'just now';
  const s = Math.floor(diff / 1000);
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function getSeverityLevel(item) {
  const sev = item.result?.severity;
  if (!sev) return 'info';
  if (typeof sev === 'string') return sev.toLowerCase();
  if (typeof sev === 'object') return (sev.level || sev.label || 'info').toLowerCase();
  return 'info';
}

function getTitle(item) {
  if (item.result?.issue) return item.result.issue;
  if (item.result?.title) return item.result.title;
  if (item.type === 'config-fix') return `Config Fix: ${item.configType || 'unknown'}`;
  if (item.input) {
    const line = item.input.split('\n').find(l => l.trim()) || '';
    return line.slice(0, 60) || 'Log Analysis';
  }
  return 'Analysis';
}

function getMethod(item) {
  return item.result?.metadata?.analysisMethod || item.result?.method || 'rule';
}

const SEV_STYLES = {
  critical: { dot: 'bg-red',   ring: 'ring-red/20' },
  high:     { dot: 'bg-red',   ring: 'ring-red/20' },
  error:    { dot: 'bg-red',   ring: 'ring-red/20' },
  warning:  { dot: 'bg-amber', ring: 'ring-amber/20' },
  medium:   { dot: 'bg-amber', ring: 'ring-amber/20' },
  info:     { dot: 'bg-blue',  ring: 'ring-blue/20' },
  low:      { dot: 'bg-green', ring: 'ring-green/20' },
  success:  { dot: 'bg-green', ring: 'ring-green/20' },
};

const METHOD_LABEL = { ai: 'AI', 'rule-engine': 'Rules', heuristic: 'Heuristic', rule: 'Rules' };
// Previously rule-engine and heuristic results both rendered as the same
// green pill, making a deterministic rule match visually indistinguishable
// from a low-confidence generic fallback. Now each method gets its own color.
const METHOD_STYLES = {
  ai: 'text-accent bg-accent-light',
  'rule-engine': 'text-green bg-green-light',
  rule: 'text-green bg-green-light',
  heuristic: 'text-amber bg-amber-light',
};

export default function HistoryPanel() {
  const history = useStore(s => s.history);
  const setHistory = useStore(s => s.setHistory);
  const setEditorContent = useStore(s => s.setEditorContent);
  const setAnalysisResult = useStore(s => s.setAnalysisResult);
  const setActiveTab = useStore(s => s.setActiveTab);
  const addConsoleMessage = useStore(s => s.addConsoleMessage);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await getHistory();
        if (cancelled) return;
        const items = Array.isArray(data) ? data : data?.entries || data?.history || data?.items || [];
        if (items.length > 0) setHistory(items);
      } catch { /* silent */ }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleClick = useCallback((item) => {
    if (item.input) setEditorContent(item.input);
    if (item.result) setAnalysisResult(item.result);
    setActiveTab(item.type === 'config-fix' ? 'config' : 'analyzer');
    addConsoleMessage({ level: 'info', text: `Loaded: ${getTitle(item).slice(0, 40)}` });
  }, [setEditorContent, setAnalysisResult, setActiveTab, addConsoleMessage]);

  return (
    <div className="h-full flex flex-col bg-surface-0">
      {/* Header */}
      <div className="h-11 flex items-center justify-between px-5 border-b border-border bg-surface-1 shrink-0">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-ink-tertiary uppercase tracking-wider">History</span>
          {history.length > 0 && (
            <span className="text-2xs text-ink-faint font-mono tabular-nums bg-surface-2 px-1.5 py-0.5 rounded-full">{history.length}</span>
          )}
        </div>
        {history.length > 0 && (
          <button
            onClick={() => { setHistory([]); addConsoleMessage({ level: 'info', text: 'History cleared' }); }}
            className="px-2 py-1 rounded text-2xs font-medium text-ink-tertiary hover:text-red hover:bg-red-light transition-all">
            Clear all
          </button>
        )}
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-surface-2 border border-border flex items-center justify-center">
              <svg className="w-5 h-5 text-ink-faint" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
            </div>
            <p className="text-sm text-ink-tertiary">No analyses yet</p>
          </div>
        ) : (
          <div className="p-3 space-y-2">
            {history.map((item, i) => {
              const sev = getSeverityLevel(item);
              const style = SEV_STYLES[sev] || SEV_STYLES.info;
              const method = getMethod(item);
              const methodLabel = METHOD_LABEL[method] || method;

              return (
                <button
                  key={item.id || i}
                  onClick={() => handleClick(item)}
                  className="w-full text-left rounded-xl px-4 py-3 border border-border bg-surface-0 hover:bg-surface-2 hover:border-border-strong hover:shadow-card transition-all duration-200 group animate-fadeIn"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ring-2 ${style.dot} ${style.ring}`} />
                      <span className="text-2xs font-semibold text-ink-tertiary uppercase">{sev}</span>
                    </span>
                    <span className="text-2xs text-ink-faint font-mono tabular-nums">{relativeTime(item.timestamp)}</span>
                  </div>

                  <p className="text-base text-ink-secondary group-hover:text-ink line-clamp-2 leading-relaxed mb-2 transition-colors">
                    {getTitle(item)}
                  </p>

                  <div className="flex items-center gap-2">
                    <span className="text-2xs font-medium text-ink-faint px-2 py-0.5 rounded-full bg-surface-2 border border-border-faint">
                      {item.type === 'config-fix' ? item.configType || 'config' : 'log'}
                    </span>
                    <span className={`text-2xs font-medium px-2 py-0.5 rounded-full ${
                      METHOD_STYLES[method] || 'text-ink-tertiary bg-surface-2'
                    }`}>
                      {methodLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
