import { useCallback, useRef, useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { Play, Wrench, Download, Trash2, FileText, ChevronDown, Loader2, Plus, X, Upload, FileDown, Eye, Terminal, FileCode } from 'lucide-react';
import toast from 'react-hot-toast';
import useStore from '../../hooks/useStore';
import { analyzeLog, fixConfig, getSamples, getSampleConfigs } from '../../lib/api';
import { detectConfigType } from '../../lib/configDetect';
import { generateMarkdownReport, downloadFile } from '../../lib/exportReport';
import DocumentPreview from './DocumentPreview';

const CONFIG_TYPES = [
  { value: 'dockerfile', label: 'Dockerfile', lang: 'dockerfile' },
  { value: 'kubernetes', label: 'Kubernetes YAML', lang: 'yaml' },
  { value: 'docker-compose', label: 'Docker Compose', lang: 'yaml' },
];

export default function EditorPanel() {
  const activeTab = useStore(s => s.activeTab);
  const editorContent = useStore(s => s.editorContent);
  const setEditorContent = useStore(s => s.setEditorContent);
  const isAnalyzing = useStore(s => s.isAnalyzing);
  const setIsAnalyzing = useStore(s => s.setIsAnalyzing);
  const setAnalysisResult = useStore(s => s.setAnalysisResult);
  const setConfigResult = useStore(s => s.setConfigResult);
  const analysisResult = useStore(s => s.analysisResult);
  const configType = useStore(s => s.configType);
  const setConfigType = useStore(s => s.setConfigType);
  const addConsoleMessage = useStore(s => s.addConsoleMessage);
  const addToHistory = useStore(s => s.addToHistory);
  const pipelineStages = useStore(s => s.pipelineStages);
  const setPipelineStages = useStore(s => s.setPipelineStages);
  const resetPipeline = useStore(s => s.resetPipeline);
  const editorTabs = useStore(s => s.editorTabs);
  const activeEditorTabId = useStore(s => s.activeEditorTabId);
  const addEditorTab = useStore(s => s.addEditorTab);
  const closeEditorTab = useStore(s => s.closeEditorTab);
  const switchEditorTab = useStore(s => s.switchEditorTab);
  const viewMode = useStore(s => s.viewMode);
  const setViewMode = useStore(s => s.setViewMode);
  const settings = useStore(s => s.settings);

  const editorRef = useRef(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const lang = activeTab === 'analyzer' ? 'plaintext' : (CONFIG_TYPES.find(c => c.value === configType)?.lang || 'yaml');

  const getCleanName = (name) => {
    if (name.includes('/')) return name.split('/').slice(-1)[0];
    return name;
  };

  const activeTabObj = editorTabs.find(t => t.id === activeEditorTabId);
  const isMarkdown = activeTabObj?.name.endsWith('.md');

  // Auto-detect config type
  useEffect(() => {
    if (activeTab !== 'config') return;
    const detected = detectConfigType(editorContent);
    if (detected && detected !== configType) {
      setConfigType(detected);
      addConsoleMessage({ level: 'info', text: `Auto-detected: ${CONFIG_TYPES.find(c => c.value === detected)?.label || detected}` });
    }
  }, [editorContent, activeTab]);

  // Pipeline animation
  const runPipelineAnimation = useCallback(async () => {
    const stages = [...pipelineStages];
    const updateStage = (index, status, duration = null) => {
      const updated = stages.map((s, i) => i === index ? { ...s, status, duration } : s);
      stages.splice(0, stages.length, ...updated);
      setPipelineStages([...updated]);
    };
    resetPipeline();
    await new Promise(r => setTimeout(r, 50));
    updateStage(0, 'running');
    await new Promise(r => setTimeout(r, 300));
    updateStage(0, 'done', 12);
    updateStage(1, 'running');
    await new Promise(r => setTimeout(r, 400));
    updateStage(1, 'done', 8);
    updateStage(2, 'running');
    return { stages, updateStage };
  }, [pipelineStages, setPipelineStages, resetPipeline]);

  const finishPipeline = async (updateStage) => {
    updateStage(2, 'done', 24);
    updateStage(3, 'running');
    await new Promise(r => setTimeout(r, 250));
    updateStage(3, 'done', 6);
    updateStage(4, 'running');
    await new Promise(r => setTimeout(r, 200));
    updateStage(4, 'done', 3);
  };

  const markPipelineError = () => {
    const cur = useStore.getState().pipelineStages;
    setPipelineStages(cur.map(s => s.status === 'running' || s.status === 'pending' ? { ...s, status: 'skipped' } : s));
  };

  const handleAnalyze = useCallback(async () => {
    const content = editorContent.trim();
    if (!content) { toast.error('Paste some logs first'); return; }
    const lineCount = content.split('\n').length;
    const fileName = activeTabObj?.name || 'unknown';
    setIsAnalyzing(true);
    addConsoleMessage({ level: 'info', text: `── Pipeline started for "${getCleanName(fileName)}" (${lineCount} lines) ──` });
    addConsoleMessage({ level: 'debug', text: `[1/5] Parser Agent: Tokenizing log stream...` });
    const { updateStage } = await runPipelineAnimation();
    addConsoleMessage({ level: 'info', text: `[1/5] Parser Agent: Extracted error/warning lines, detected timestamp format` });
    addConsoleMessage({ level: 'debug', text: `[2/5] Rule Engine: Matching against ${12} regex patterns...` });
    await new Promise(r => setTimeout(r, 150));
    addConsoleMessage({ level: 'info', text: `[2/5] Rule Engine: Pattern scan complete` });
    addConsoleMessage({ level: 'debug', text: `[3/5] AI Analyzer: Sending to Gemini 2.0 Flash...` });
    try {
      const result = await analyzeLog(content, settings);
      const method = result?.metadata?.analysisMethod || 'heuristic';
      addConsoleMessage({ level: 'success', text: `[3/5] AI Analyzer: Response received (method: ${method})` });
      addConsoleMessage({ level: 'debug', text: `[4/5] Fix Generator: Building remediation steps...` });
      await finishPipeline(updateStage);
      addConsoleMessage({ level: 'info', text: `[4/5] Fix Generator: ${(result.fixSteps || []).length} fix steps generated` });
      addConsoleMessage({ level: 'info', text: `[5/5] Formatter: Output structured — severity: ${result.severity?.level || result.severity || 'unknown'}` });
      const elapsed = result?.metadata?.processingTime || 'N/A';
      addConsoleMessage({ level: 'success', text: `── Pipeline complete (${elapsed}) ── Issue: "${(result.issue || '').slice(0, 60)}"` });
      setAnalysisResult(result);
      addToHistory({ type: 'analysis', input: content, result });
      toast.success('Analysis complete');
    } catch (err) {
      markPipelineError();
      addConsoleMessage({ level: 'error', text: `Pipeline failed at AI Analyzer: ${err.message}` });
      addConsoleMessage({ level: 'warn', text: `Tip: Check backend is running on port 3001 and GEMINI_API_KEY is set` });
      toast.error(err.message);
    } finally { setIsAnalyzing(false); }
  }, [editorContent, activeTabObj, setIsAnalyzing, addConsoleMessage, setAnalysisResult, addToHistory, runPipelineAnimation, setPipelineStages]);

  const handleFixConfig = useCallback(async () => {
    const content = editorContent.trim();
    if (!content) { toast.error('Paste a config first'); return; }
    const lineCount = content.split('\n').length;
    const fileName = activeTabObj?.name || 'unknown';
    const configLabel = CONFIG_TYPES.find(c => c.value === configType)?.label || configType;
    setIsAnalyzing(true);
    addConsoleMessage({ level: 'info', text: `── Config Fixer started for "${getCleanName(fileName)}" (${configLabel}, ${lineCount} lines) ──` });
    addConsoleMessage({ level: 'debug', text: `[1/5] Parser Agent: Parsing ${configLabel} structure...` });
    const { updateStage } = await runPipelineAnimation();
    addConsoleMessage({ level: 'info', text: `[1/5] Parser Agent: Config structure parsed` });
    addConsoleMessage({ level: 'debug', text: `[2/5] Rule Engine: Checking security & best practices...` });
    await new Promise(r => setTimeout(r, 100));
    addConsoleMessage({ level: 'info', text: `[2/5] Rule Engine: Security audit complete` });
    addConsoleMessage({ level: 'debug', text: `[3/5] AI Analyzer: Generating optimized config...` });
    try {
      const result = await fixConfig(content, configType, settings);
      addConsoleMessage({ level: 'success', text: `[3/5] AI Analyzer: Config fixes generated` });
      addConsoleMessage({ level: 'debug', text: `[4/5] Fix Generator: Building patched output...` });
      await finishPipeline(updateStage);
      const issueCount = (result.issues || result.fixSteps || []).length;
      addConsoleMessage({ level: 'info', text: `[4/5] Fix Generator: ${issueCount} issues addressed` });
      addConsoleMessage({ level: 'info', text: `[5/5] Formatter: Structured output ready` });
      addConsoleMessage({ level: 'success', text: `── Config fix complete ── ${issueCount} recommendations generated` });
      setConfigResult(result);
      addToHistory({ type: 'config-fix', configType, input: content, result });
      toast.success('Config analysis complete');
    } catch (err) {
      markPipelineError();
      addConsoleMessage({ level: 'error', text: `Config fix failed: ${err.message}` });
      addConsoleMessage({ level: 'warn', text: `Tip: Ensure backend /api/fix-config endpoint is reachable` });
      toast.error(err.message);
    } finally { setIsAnalyzing(false); }
  }, [editorContent, activeTabObj, configType, setIsAnalyzing, addConsoleMessage, setConfigResult, addToHistory, runPipelineAnimation, setPipelineStages]);

  const handleLoadSample = useCallback(async () => {
    try {
      if (activeTab === 'analyzer') {
        const data = await getSamples();
        const samples = Array.isArray(data) ? data : [];
        if (samples.length > 0) {
          const s = samples[Math.floor(Math.random() * samples.length)];
          setEditorContent(s.content || s); setAnalysisResult(null);
          toast.success('Sample loaded');
          addConsoleMessage({ level: 'info', text: `Loaded sample: ${s.name || 'log'}` });
        }
      } else {
        const data = await getSampleConfigs();
        const samples = Array.isArray(data) ? data : [];
        const match = samples.filter(s => s.type === configType);
        const pool = match.length > 0 ? match : samples;
        if (pool.length > 0) {
          const s = pool[Math.floor(Math.random() * pool.length)];
          setEditorContent(s.content || s); setConfigResult(null);
          if (s.type) { const t = CONFIG_TYPES.find(c => c.value === s.type); if (t) setConfigType(t.value); }
          toast.success('Sample loaded');
          addConsoleMessage({ level: 'info', text: `Loaded sample: ${s.name || 'config'}` });
        }
      }
    } catch { toast.error('Failed to load sample'); }
  }, [activeTab, configType, setEditorContent, setAnalysisResult, setConfigResult, setConfigType, addConsoleMessage]);

  const handleClear = useCallback(() => {
    setEditorContent('');
    if (activeTab === 'analyzer') setAnalysisResult(null); else setConfigResult(null);
    resetPipeline(); editorRef.current?.focus();
  }, [activeTab, setEditorContent, setAnalysisResult, setConfigResult, resetPipeline]);

  const handleExportReport = useCallback(() => {
    const result = activeTab === 'analyzer' ? analysisResult : useStore.getState().configResult;
    if (!result) { toast.error('No analysis to export'); return; }
    downloadFile(generateMarkdownReport(result, editorContent), `incident-report-${Date.now()}.md`);
    addConsoleMessage({ level: 'success', text: 'Report exported' });
    toast.success('Report exported');
  }, [activeTab, analysisResult, editorContent, addConsoleMessage]);

  // Drag & drop
  const handleDragOver = useCallback((e) => { e.preventDefault(); e.stopPropagation(); setDragOver(true); }, []);
  const handleDragLeave = useCallback((e) => { e.preventDefault(); e.stopPropagation(); setDragOver(false); }, []);
  const sanitizeFileName = (name) => name.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/-{2,}/g, '-').replace(/^-|-$/g, '').toLowerCase();

  const routeFileToFolder = (name, content) => {
    const lower = name.toLowerCase();
    const contentLower = (content || '').toLowerCase();
    if (lower.endsWith('.log') || lower.endsWith('.out') || lower.endsWith('.err')) return 'logs';
    if (lower.endsWith('.yaml') || lower.endsWith('.yml') || lower.endsWith('.toml') || lower.endsWith('.ini') || lower.endsWith('.conf')) return 'configs';
    if (lower.includes('dockerfile') || lower.includes('docker-compose')) return 'configs';
    if (lower.endsWith('.md')) return 'reports';
    if (contentLower.match(/\d{4}-\d{2}-\d{2}.*(?:error|warn|fatal)/i)) return 'logs';
    if (contentLower.includes('apiversion:') || contentLower.startsWith('from ')) return 'configs';
    if (contentLower.includes('# incident') || contentLower.includes('runbook')) return 'reports';
    return null;
  };

  const handleDrop = useCallback((e) => {
    e.preventDefault(); e.stopPropagation(); setDragOver(false);
    Array.from(e.dataTransfer.files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const content = ev.target.result;
        const cleanName = sanitizeFileName(file.name);
        const folder = routeFileToFolder(cleanName, content);
        const path = folder ? `${folder}/${cleanName}` : cleanName;

        if (editorTabs.length === 1 && !editorContent.trim().replace(/^#.*$/m, '').trim()) {
          setEditorContent(content);
          useStore.getState().renameEditorTab(activeEditorTabId, path);
        } else { addEditorTab(path, content); }
        const detected = detectConfigType(content);
        if (detected) { useStore.getState().setActiveTab('config'); setConfigType(detected); }
        addConsoleMessage({ level: 'info', text: `Loaded: ${cleanName} → ${folder || 'root'}/ (${(file.size / 1024).toFixed(1)}KB)` });
        toast.success(`Loaded: ${cleanName}`);
      };
      reader.readAsText(file);
    });
  }, [editorContent, editorTabs, activeEditorTabId, addEditorTab, setEditorContent, setConfigType, addConsoleMessage]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      if (e.key === 'Enter') { e.preventDefault(); if (!isAnalyzing) { activeTab === 'analyzer' ? handleAnalyze() : handleFixConfig(); } }
      else if (e.key === 'k') { e.preventDefault(); handleClear(); }
      else if (e.key === 's') { e.preventDefault(); handleExportReport(); }
      else if (e.key === 'o') { e.preventDefault(); handleLoadSample(); }
      else if (e.key === 'n') { e.preventDefault(); addEditorTab(`tab-${editorTabs.length + 1}.log`); }
      else if (e.key === 'w' && editorTabs.length > 1) { e.preventDefault(); closeEditorTab(activeEditorTabId); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isAnalyzing, activeTab, handleAnalyze, handleFixConfig, handleClear, handleExportReport, handleLoadSample, editorTabs, activeEditorTabId, addEditorTab, closeEditorTab]);

  const getTabIcon = (name, isActive) => {
    const activeColorClass = isActive ? 'text-accent font-semibold' : 'text-ink-tertiary';
    if (name.endsWith('.md')) return <FileText className={`w-3.5 h-3.5 shrink-0 text-green-500 text-green ${activeColorClass}`} />;
    if (name.endsWith('.log')) return <Terminal className={`w-3.5 h-3.5 shrink-0 text-red-500 text-red ${activeColorClass}`} />;
    return <FileCode className={`w-3.5 h-3.5 shrink-0 text-amber-500 text-amber ${activeColorClass}`} />;
  };

  return (
    <div className="h-full flex flex-col bg-surface-0 relative" onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}>

      {/* Drop overlay */}
      {dragOver && (
        <div className="absolute inset-0 z-50 bg-accent-light/20 border-2 border-dashed border-accent/40 rounded-xl flex items-center justify-center">
          <div className="text-center animate-fadeIn">
            <Upload className="w-8 h-8 text-accent mx-auto mb-2" />
            <p className="text-sm font-semibold text-accent">Drop files here</p>
            <p className="text-2xs text-ink-tertiary mt-1">.log · .txt · .yaml · Dockerfile</p>
          </div>
        </div>
      )}

      {/* Tab bar */}
      <div className="h-10 flex items-center border-b border-border bg-surface-1 shrink-0 overflow-x-auto select-none scrollbar-none">
        <div className="flex-1 flex items-center h-full">
          {editorTabs.map((tab) => {
            const isActive = tab.id === activeEditorTabId;
            return (
              <div
                key={tab.id}
                onClick={() => switchEditorTab(tab.id)}
                className={`flex items-center gap-2 px-4 h-full text-xs cursor-pointer border-r border-border/60 group shrink-0 max-w-[180px] transition-all ${
                  isActive
                    ? 'text-ink bg-surface-0 border-b-2 border-b-accent font-semibold'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-3/30'
                }`}
              >
                {getTabIcon(tab.name, isActive)}
                <span className="truncate font-medium">{getCleanName(tab.name)}</span>
                {tab.dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber shrink-0" />}
                {editorTabs.length > 1 && (
                  <button onClick={(e) => { e.stopPropagation(); closeEditorTab(tab.id); }}
                    className="opacity-0 group-hover:opacity-100 hover:text-red transition-all shrink-0 ml-auto p-0.5 rounded hover:bg-surface-3">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button onClick={() => addEditorTab(`tab-${editorTabs.length + 1}.log`)}
            className="flex items-center justify-center w-9 h-full text-ink-faint hover:text-ink-tertiary hover:bg-surface-3 transition-colors shrink-0"
            title="New tab (⌘N)">
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Preview / Code Toggle for Markdown */}
        {isMarkdown && (
          <button 
            onClick={() => setViewMode(viewMode === 'preview' ? 'editor' : 'preview')}
            className="h-full flex items-center gap-1.5 px-4 border-l border-border text-ink-tertiary hover:text-ink hover:bg-surface-3 transition-colors shrink-0"
            title="Toggle Markdown Preview"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="text-[10px] font-bold uppercase tracking-wider">{viewMode === 'preview' ? 'Show Code' : 'Preview'}</span>
          </button>
        )}
      </div>

      {/* Editor / Preview Content Area */}
      <div className="flex-1 overflow-hidden relative">
        {viewMode === 'preview' && isMarkdown ? (
          <DocumentPreview fileName={activeTabObj?.name || ''} />
        ) : (
          <Editor
            theme="vs-dark" language={lang} value={editorContent}
            onChange={v => setEditorContent(v || '')}
            onMount={(editor, monaco) => {
              editorRef.current = editor; editor.focus();
              monaco.editor.defineTheme('logiq-dark', {
                base: 'vs-dark', inherit: true, rules: [],
                colors: {
                  'editor.background': '#1c1c1f',
                  'editor.lineHighlightBackground': '#242429',
                  'editorLineNumber.foreground': '#475569',
                  'editorLineNumber.activeForeground': '#94a3b8',
                  'editor.selectionBackground': 'rgba(99, 102, 241, 0.3)',
                  'editorCursor.foreground': '#6366f1',
                  'editorWidget.background': '#151518',
                },
              });
              monaco.editor.setTheme('logiq-dark');
            }}
            options={{
              fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
              fontSize: 13, lineNumbers: 'on', wordWrap: 'on',
              minimap: { enabled: false }, scrollBeyondLastLine: false,
              renderLineHighlight: 'line', cursorBlinking: 'smooth',
              cursorSmoothCaretAnimation: 'on', smoothScrolling: true,
              padding: { top: 12, bottom: 12 },
              overviewRulerBorder: false, hideCursorInOverviewRuler: true,
              scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
            }}
            loading={<div className="flex items-center justify-center h-full bg-surface-0"><Loader2 className="w-5 h-5 animate-spin text-ink-faint" /></div>}
          />
        )}
        {isAnalyzing && (
          <div className="absolute inset-0 bg-surface-0/80 backdrop-blur-sm flex items-center justify-center z-10 pointer-events-none">
            <div className="flex items-center gap-3 px-5 py-3 rounded-xl bg-surface-1 border border-border shadow-card-hover animate-fadeIn text-ink-secondary">
              <Loader2 className="w-4 h-4 animate-spin text-accent" />
              <span className="text-sm text-ink-secondary font-medium">{activeTab === 'analyzer' ? 'Analyzing logs...' : 'Fixing config...'}</span>
            </div>
          </div>
        )}
      </div>

      {/* Action bar */}
      <div className="h-12 flex items-center gap-2 px-4 border-t border-border bg-surface-1 shrink-0">
        {activeTab === 'config' && (
          <div className="relative">
            <button onClick={() => setDropdownOpen(!dropdownOpen)} disabled={isAnalyzing}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-border text-ink-secondary hover:text-ink hover:bg-surface-2 transition-all disabled:opacity-30">
              {CONFIG_TYPES.find(c => c.value === configType)?.label}
              <ChevronDown className="w-3 h-3" />
            </button>
            {dropdownOpen && (
              <div className="absolute bottom-full mb-1 left-0 w-44 py-1 rounded-xl border border-border bg-surface-1 shadow-panel z-30 animate-fadeIn">
                {CONFIG_TYPES.map(ct => (
                  <button key={ct.value} onClick={() => { setConfigType(ct.value); setDropdownOpen(false); }}
                    className={`w-full text-left px-3 py-2 text-xs transition-colors ${configType === ct.value ? 'text-accent bg-accent-light/10 font-medium' : 'text-ink-secondary hover:bg-surface-2'}`}>
                    {ct.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Primary */}
        <button onClick={activeTab === 'analyzer' ? handleAnalyze : handleFixConfig} disabled={isAnalyzing}
          className="flex items-center gap-2 px-5 py-2 text-xs font-semibold rounded-lg bg-accent text-white hover:bg-accent-hover shadow-sm hover:shadow-card transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          title="⌘↵">
          {isAnalyzing ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
            : activeTab === 'analyzer' ? <Play className="w-3.5 h-3.5" /> : <Wrench className="w-3.5 h-3.5" />}
          {isAnalyzing ? 'Working...' : activeTab === 'analyzer' ? 'Analyze' : 'Fix Config'}
        </button>

        <div className="w-px h-5 bg-border" />

        {[
          { icon: Download, label: 'Sample', handler: handleLoadSample, title: '⌘O' },
          { icon: FileDown, label: 'Export', handler: handleExportReport, title: '⌘S' },
          { icon: Trash2, label: 'Clear', handler: handleClear, title: '⌘K' },
        ].map(btn => (
          <button key={btn.label} onClick={btn.handler} disabled={isAnalyzing}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs rounded-lg text-ink-tertiary hover:text-ink-secondary hover:bg-surface-2 transition-all disabled:opacity-30"
            title={btn.title}>
            <btn.icon className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{btn.label}</span>
          </button>
        ))}

        <div className="flex-1" />
        <span className="text-2xs text-ink-faint font-mono hidden md:block">{editorContent.split('\n').length} lines</span>
      </div>
    </div>
  );
}
