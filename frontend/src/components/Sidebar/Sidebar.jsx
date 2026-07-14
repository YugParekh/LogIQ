import { useState, useRef } from 'react';
import {
  Folder,
  FolderOpen,
  FileText,
  FileCode,
  Terminal,
  ChevronDown,
  ChevronRight,
  Play,
  Activity,
  Plus,
  Settings,
  Upload,
  FolderClosed,
  Github,
  Loader2,
  Link
} from 'lucide-react';
import useStore from '../../hooks/useStore';

export default function Sidebar() {
  const sidebarOpen = useStore(s => s.sidebarOpen);
  const activeSidebarTab = useStore(s => s.activeSidebarTab);
  const history = useStore(s => s.history);
  const setHistory = useStore(s => s.setHistory);
  const editorTabs = useStore(s => s.editorTabs);
  const activeEditorTabId = useStore(s => s.activeEditorTabId);
  const switchEditorTab = useStore(s => s.switchEditorTab);
  const expandedFolders = useStore(s => s.expandedFolders);
  const toggleFolder = useStore(s => s.toggleFolder);
  const pipelineStages = useStore(s => s.pipelineStages);
  const addEditorTab = useStore(s => s.addEditorTab);
  const renameEditorTab = useStore(s => s.renameEditorTab);
  const closeEditorTab = useStore(s => s.closeEditorTab);

  const [pipelineExpanded, setPipelineExpanded] = useState(true);
  const [editingTabId, setEditingTabId] = useState(null);
  const [tempName, setTempName] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [githubFetching, setGithubFetching] = useState(false);
  const [showGithubInput, setShowGithubInput] = useState(false);
  const [repoTree, setRepoTree] = useState(null);    // { owner, repo, branch, files: [] }
  const [repoLoading, setRepoLoading] = useState(false);

  const fileInputRef = useRef(null);

  // Group files by folder path prefix
  const folders = {
    logs: editorTabs.filter(t => t.name.startsWith('logs/')),
    configs: editorTabs.filter(t => t.name.startsWith('configs/')),
    reports: editorTabs.filter(t => t.name.startsWith('reports/')),
  };
  const rootFiles = editorTabs.filter(t => !t.name.includes('/'));

  const getFileIcon = (name) => {
    if (name.endsWith('.md')) return <FileText className="w-3.5 h-3.5 text-green shrink-0" />;
    if (name.endsWith('.log')) return <Terminal className="w-3.5 h-3.5 text-red shrink-0" />;
    if (name.toLowerCase().includes('docker') || name.endsWith('.yaml') || name.endsWith('.yml')) {
      return <FileCode className="w-3.5 h-3.5 text-amber shrink-0" />;
    }
    return <FileText className="w-3.5 h-3.5 text-ink-tertiary shrink-0" />;
  };

  const getCleanName = (name) => {
    if (name.includes('/')) return name.split('/').slice(-1)[0];
    return name;
  };

  const handleAddNewFile = (folder) => {
    const defaultNames = {
      logs: 'logs/untitled.log',
      configs: 'configs/untitled.yaml',
      reports: 'reports/untitled.md'
    };
    const path = defaultNames[folder] || 'untitled.txt';
    const id = addEditorTab(path, '');
    setEditingTabId(id);
    setTempName('untitled' + (folder === 'logs' ? '.log' : folder === 'configs' ? '.yaml' : '.md'));
  };

  const handleTriggerUpload = () => {
    fileInputRef.current?.click();
  };

  const sanitizeFileName = (name) => {
    // Replace spaces/special chars with hyphens, lowercase, remove duplicate hyphens
    return name
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
  };

  const routeFileToFolder = (name, content) => {
    const lower = name.toLowerCase();
    const contentLower = (content || '').toLowerCase();
    // Extension-based routing
    if (lower.endsWith('.log') || lower.endsWith('.out') || lower.endsWith('.err')) return 'logs';
    if (lower.endsWith('.yaml') || lower.endsWith('.yml') || lower.endsWith('.toml') || lower.endsWith('.ini') || lower.endsWith('.conf')) return 'configs';
    if (lower.includes('dockerfile') || lower.includes('docker-compose') || lower.includes('makefile')) return 'configs';
    if (lower.endsWith('.md') || lower.endsWith('.txt') && contentLower.includes('incident')) return 'reports';
    // Content-based routing for .txt and extensionless files
    if (contentLower.includes('error') && contentLower.includes('utc') || contentLower.match(/\d{4}-\d{2}-\d{2}.*(?:error|warn|fatal)/i)) return 'logs';
    if (contentLower.includes('apiversion:') || contentLower.includes('kind:') || contentLower.startsWith('from ')) return 'configs';
    if (contentLower.includes('# incident') || contentLower.includes('## root cause') || contentLower.includes('runbook')) return 'reports';
    return null; // root level
  };

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    files.forEach(file => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target.result;
        const cleanName = sanitizeFileName(file.name);
        const folder = routeFileToFolder(cleanName, content);
        const path = folder ? `${folder}/${cleanName}` : cleanName;

        // Ensure folder is expanded if routing there
        if (folder && !expandedFolders[folder]) {
          toggleFolder(folder);
        }

        addEditorTab(path, content);
        useStore.getState().addConsoleMessage({ level: 'success', text: `Uploaded "${cleanName}" → ${folder || 'root'}/ (${(file.size / 1024).toFixed(1)}KB)` });
      };
      reader.readAsText(file);
    });
  };

  const handleCollapseAll = () => {
    useStore.setState({
      expandedFolders: {
        logs: false,
        configs: false,
        reports: false
      }
    });
  };

  const handleGithubFetch = async () => {
    const url = githubUrl.trim();
    if (!url) return;
    setGithubFetching(true);
    const addMsg = useStore.getState().addConsoleMessage;

    try {
      // Check if it's a repo root URL (github.com/user/repo) — browse the tree
      const repoMatch = url.match(/github\.com\/([^/]+)\/([^/]+?)(?:\/(?:tree\/([^/]+))?)?$/);
      if (repoMatch) {
        const [, owner, repo, branch] = repoMatch;
        const br = branch || 'main';
        addMsg({ level: 'info', text: `Browsing repo: ${owner}/${repo} (${br})` });
        setRepoLoading(true);

        // Fetch repo tree via GitHub API
        const apiRes = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${br}?recursive=1`);
        if (!apiRes.ok) {
          // Try 'master' if 'main' fails
          if (br === 'main') {
            const retry = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/master?recursive=1`);
            if (!retry.ok) throw new Error(`Repo not found or private`);
            const data = await retry.json();
            const files = (data.tree || []).filter(f => f.type === 'blob' && f.size < 500000);
            setRepoTree({ owner, repo, branch: 'master', files });
          } else {
            throw new Error(`Branch "${br}" not found`);
          }
        } else {
          const data = await apiRes.json();
          const files = (data.tree || []).filter(f => f.type === 'blob' && f.size < 500000);
          setRepoTree({ owner, repo, branch: br, files });
        }
        addMsg({ level: 'success', text: `Loaded repo tree: ${owner}/${repo}` });
        setRepoLoading(false);
        setGithubFetching(false);
        return;
      }

      // Otherwise it's a file URL — fetch directly
      addMsg({ level: 'info', text: `Fetching file from GitHub: ${url}` });
      let rawUrl = url;
      const ghMatch = url.match(/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)/);
      if (ghMatch) {
        rawUrl = `https://raw.githubusercontent.com/${ghMatch[1]}/${ghMatch[2]}/${ghMatch[3]}/${ghMatch[4]}`;
      }

      const res = await fetch(rawUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
      const content = await res.text();

      const pathParts = rawUrl.split('/');
      const fileName = sanitizeFileName(pathParts[pathParts.length - 1] || 'github-file.txt');
      const folder = routeFileToFolder(fileName, content);
      const path = folder ? `${folder}/${fileName}` : fileName;

      if (folder && !expandedFolders[folder]) toggleFolder(folder);

      addEditorTab(path, content);
      addMsg({ level: 'success', text: `Fetched "${fileName}" → ${folder || 'root'}/` });
      setGithubUrl('');
      setShowGithubInput(false);
    } catch (err) {
      addMsg({ level: 'error', text: `GitHub fetch failed: ${err.message}` });
      setRepoLoading(false);
    } finally {
      setGithubFetching(false);
    }
  };

  const handleRepoFileClick = async (file) => {
    if (!repoTree) return;
    const addMsg = useStore.getState().addConsoleMessage;
    addMsg({ level: 'info', text: `Fetching: ${file.path}` });

    try {
      const rawUrl = `https://raw.githubusercontent.com/${repoTree.owner}/${repoTree.repo}/${repoTree.branch}/${file.path}`;
      const res = await fetch(rawUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const content = await res.text();

      const fileName = sanitizeFileName(file.path.split('/').pop());
      const folder = routeFileToFolder(fileName, content);
      const path = folder ? `${folder}/${fileName}` : fileName;

      if (folder && !expandedFolders[folder]) toggleFolder(folder);
      addEditorTab(path, content);
      addMsg({ level: 'success', text: `Imported "${fileName}" → ${folder || 'root'}/` });
    } catch (err) {
      addMsg({ level: 'error', text: `Failed to fetch ${file.path}: ${err.message}` });
    }
  };

  const startRename = (tab) => {
    setEditingTabId(tab.id);
    setTempName(getCleanName(tab.name));
  };

  const handleRenameSubmit = (tabId) => {
    if (tempName.trim()) {
      const tab = editorTabs.find(t => t.id === tabId);
      if (tab) {
        const parts = tab.name.split('/');
        const newName = parts.length > 1 ? `${parts.slice(0, -1).join('/')}/${tempName}` : tempName;
        renameEditorTab(tabId, newName);
      }
    }
    setEditingTabId(null);
  };

  if (!sidebarOpen) return null;

  // ── Render History Sidebar Panel ──
  if (activeSidebarTab === 'history') {
    return (
      <div className="h-full flex flex-col bg-surface-1 select-none animate-fadeIn font-sans">
        <div className="h-10 flex items-center justify-between px-4 border-b border-border bg-surface-1 shrink-0">
          <span className="text-2xs font-bold text-ink-secondary uppercase tracking-wider">Analysis History</span>
          <span className="text-[10px] bg-surface-3 px-1.5 py-0.5 rounded text-ink-tertiary font-mono">{history.length} runs</span>
        </div>
        <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5 scrollbar-thin">
          {history.length === 0 ? (
            <div className="text-[11px] text-ink-tertiary/75 italic text-center py-10 px-4 leading-relaxed">
              No diagnostics history yet. Open a log file and run analysis to populate history.
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="flex justify-between items-center px-1 mb-1 text-[10px] font-bold text-ink-tertiary uppercase">
                <span>Diagnostic Logs</span>
                <button 
                  onClick={() => { setHistory([]); useStore.getState().addConsoleMessage({ level: 'info', text: 'Diagnostic history cleared' }); }}
                  className="hover:text-red transition-colors font-semibold"
                >
                  Clear All
                </button>
              </div>
              {history.map((item, i) => (
                <button 
                  key={item.id || i}
                  onClick={() => {
                    if (item.input) useStore.getState().setEditorContent(item.input);
                    if (item.result) useStore.getState().setAnalysisResult(item.result);
                    useStore.getState().setActiveTab(item.type === 'config-fix' ? 'config' : 'analyzer');
                    useStore.getState().addConsoleMessage({ level: 'info', text: `Loaded run: ${item.result?.issue?.slice(0, 30) || 'analysis'}` });
                  }}
                  className="w-full text-left p-3 hover:bg-surface-3 bg-surface-2/40 border border-border hover:border-border-strong rounded-xl transition-all flex flex-col gap-1.5"
                >
                  <div className="flex justify-between items-center text-[9px] text-ink-tertiary">
                    <span className={`px-1.5 py-0.2 rounded font-semibold ${item.type === 'config-fix' ? 'text-amber bg-amber-light/10 border border-amber/10' : 'text-accent bg-accent-light/10 border border-accent/10'}`}>
                      {item.type === 'config-fix' ? 'Config' : 'Logs'}
                    </span>
                    <span>{new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                  <div className="text-ink text-xs line-clamp-2 font-medium leading-relaxed">{item.result?.issue || 'Diagnostic Assessment'}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── Render Compare Sidebar Panel ──
  if (activeSidebarTab === 'compare') {
    return (
      <div className="h-full flex flex-col bg-surface-1 select-none animate-fadeIn font-sans">
        <div className="h-10 flex items-center justify-between px-4 border-b border-border bg-surface-1 shrink-0">
          <span className="text-2xs font-bold text-ink-secondary uppercase tracking-wider">Compare Tools</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin text-xs text-ink-secondary leading-relaxed">
          <div className="space-y-1.5">
            <h4 className="font-bold text-ink text-xs">Diagnostic Auditing</h4>
            <p className="text-ink-tertiary text-2xs leading-normal">
              Compare log analyses side-by-side to track issue resolution, verify severity reduction, and audit config differences.
            </p>
          </div>
          <div className="p-3.5 bg-surface-2/60 border border-border/80 rounded-xl space-y-2">
            <h4 className="font-bold text-ink text-[10px] uppercase tracking-wider">Instructions:</h4>
            <ol className="list-decimal pl-4 text-[10px] space-y-1 text-ink-tertiary">
              <li>Launch the compare workspace.</li>
              <li>Pick a baseline analysis for 'Before'.</li>
              <li>Pick a patched analysis for 'After'.</li>
              <li>Verify severity decrease.</li>
            </ol>
          </div>
          <button 
            onClick={() => useStore.getState().setActiveTab('compare')}
            className="w-full py-2 bg-accent hover:bg-accent-hover text-white font-bold rounded-lg text-2xs transition-all shadow-sm flex items-center justify-center gap-1.5"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Launch Compare Panel</span>
          </button>
        </div>
      </div>
    );
  }

  // ── Render Settings Sidebar Panel ──
  if (activeSidebarTab === 'settings') {
    const settings = useStore.getState().settings;
    const updateSettings = useStore.getState().updateSettings;
    const addMsg = useStore.getState().addConsoleMessage;

    const AI_MODELS = [
      { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash (Default)' },
      { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
      { value: 'gpt-4o-mini', label: 'GPT-4o Mini (OpenAI)' },
      { value: 'heuristic', label: 'Heuristic Only (No AI)' },
    ];

    return (
      <div className="h-full flex flex-col bg-surface-1 select-none animate-fadeIn font-sans">
        <div className="h-10 flex items-center justify-between px-4 border-b border-border bg-surface-1 shrink-0">
          <span className="text-2xs font-bold text-ink-secondary uppercase tracking-wider">Settings</span>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin text-xs text-ink-secondary">
          <div className="space-y-3">
            <h4 className="font-bold text-ink text-xs">Model Configuration</h4>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-ink-tertiary uppercase">Active AI Model</label>
              <select
                value={settings.aiModel}
                onChange={(e) => {
                  updateSettings({ aiModel: e.target.value });
                  addMsg({ level: 'info', text: `AI model switched to: ${AI_MODELS.find(m => m.value === e.target.value)?.label || e.target.value}` });
                }}
                className="w-full bg-surface-2 border border-border rounded-lg px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
              >
                {AI_MODELS.map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="divider" />

          <div className="space-y-2.5">
            <h4 className="font-bold text-ink text-xs">Pipeline Toggles</h4>
            <div className="space-y-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.useRuleEngine}
                  onChange={(e) => updateSettings({ useRuleEngine: e.target.checked })}
                  className="rounded border-border bg-surface-2 text-accent focus:ring-0 w-3.5 h-3.5"
                />
                <span className="text-xs text-ink-secondary">Heuristic Rules Engine</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.useCveAudit}
                  onChange={(e) => updateSettings({ useCveAudit: e.target.checked })}
                  className="rounded border-border bg-surface-2 text-accent focus:ring-0 w-3.5 h-3.5"
                />
                <span className="text-xs text-ink-secondary">Compliance CVE Auditing</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.autoExportReports}
                  onChange={(e) => updateSettings({ autoExportReports: e.target.checked })}
                  className="rounded border-border bg-surface-2 text-accent focus:ring-0 w-3.5 h-3.5"
                />
                <span className="text-xs text-ink-secondary">Auto-Export MD Runbooks</span>
              </label>
            </div>
          </div>

          <div className="divider" />

          <div className="space-y-2">
            <h4 className="font-bold text-ink text-xs">Log Processing</h4>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-ink-tertiary uppercase">Max Log Lines</label>
              <select
                value={settings.maxLogLines}
                onChange={(e) => updateSettings({ maxLogLines: Number(e.target.value) })}
                className="w-full bg-surface-2 border border-border rounded-lg px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-accent"
              >
                <option value={1000}>1,000 lines</option>
                <option value={5000}>5,000 lines</option>
                <option value={10000}>10,000 lines</option>
                <option value={50000}>50,000 lines</option>
              </select>
            </div>
          </div>

          <div className="divider" />

          <div className="p-3 bg-surface-2/50 border border-border rounded-xl space-y-1.5">
            <p className="text-[10px] text-ink-tertiary leading-relaxed">
              Model: <span className="font-mono text-accent">{settings.aiModel}</span>
            </p>
            <p className="text-[10px] text-ink-tertiary leading-relaxed">
              Rules: <span className="font-mono text-accent">{settings.useRuleEngine ? 'ON' : 'OFF'}</span> · CVE: <span className="font-mono text-accent">{settings.useCveAudit ? 'ON' : 'OFF'}</span>
            </p>
            <p className="text-[10px] text-ink-tertiary leading-relaxed">
              Max lines: <span className="font-mono text-accent">{settings.maxLogLines.toLocaleString()}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ── Render Workspace Explorer ──
  return (
    <div className="h-full flex flex-col bg-surface-1 select-none animate-fadeIn font-sans">
      {/* Hidden file input for uploads */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        multiple 
        className="hidden" 
      />

      {/* Workspace Header Toolbar */}
      <div className="h-10 flex items-center justify-between px-4 border-b border-border bg-surface-1 shrink-0">
        <span className="text-2xs font-bold text-ink-secondary uppercase tracking-wider">Explorer</span>
        <div className="flex items-center gap-1 text-ink-tertiary">
          <button
            onClick={() => setShowGithubInput(!showGithubInput)}
            className={`p-1 hover:text-white hover:bg-surface-3 rounded transition-colors ${showGithubInput ? 'text-accent bg-surface-3' : ''}`}
            title="Fetch from GitHub"
          >
            <Github className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleTriggerUpload}
            className="p-1 hover:text-white hover:bg-surface-3 rounded transition-colors"
            title="Upload Files (Logs/Configs)"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={handleCollapseAll}
            className="p-1 hover:text-white hover:bg-surface-3 rounded transition-colors"
            title="Collapse Folders"
          >
            <FolderClosed className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* GitHub Fetch Input */}
      {showGithubInput && (
        <div className="px-3 py-2 border-b border-border bg-surface-2/50 animate-fadeIn">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Link className="w-3 h-3 text-ink-tertiary shrink-0" />
            <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider">GitHub File URL</span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleGithubFetch(); if (e.key === 'Escape') setShowGithubInput(false); }}
              placeholder="github.com/user/repo/blob/main/file.log"
              className="flex-1 bg-surface-0 text-ink border border-border rounded px-2 py-1 text-[11px] font-mono focus:outline-none focus:border-accent placeholder:text-ink-faint min-w-0"
              autoFocus
              disabled={githubFetching}
            />
            <button
              onClick={handleGithubFetch}
              disabled={githubFetching || !githubUrl.trim()}
              className="px-2 py-1 bg-accent hover:bg-accent-hover text-white rounded text-[10px] font-bold transition-all disabled:opacity-40 shrink-0 flex items-center gap-1"
            >
              {githubFetching ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
              Fetch
            </button>
          </div>
          <p className="text-[9px] text-ink-faint mt-1">Paste a file URL or repo URL (e.g. github.com/user/repo) to browse</p>
        </div>
      )}

      {/* GitHub Repo Browser */}
      {repoTree && showGithubInput && (
        <div className="border-b border-border bg-surface-2/30 max-h-[200px] overflow-y-auto scrollbar-thin animate-fadeIn">
          <div className="px-3 py-1.5 flex items-center justify-between sticky top-0 bg-surface-2 border-b border-border z-10">
            <span className="text-[10px] font-bold text-ink-secondary truncate">{repoTree.owner}/{repoTree.repo}</span>
            <button onClick={() => setRepoTree(null)} className="text-[10px] text-ink-tertiary hover:text-red transition-colors">Close</button>
          </div>
          {repoTree.files
            .filter(f => /\.(log|txt|yaml|yml|md|conf|toml|ini|json|xml|sh|env|cfg)$/i.test(f.path) || /dockerfile|makefile|docker-compose/i.test(f.path))
            .slice(0, 50)
            .map((file, i) => (
              <button
                key={i}
                onClick={() => handleRepoFileClick(file)}
                className="w-full text-left px-3 py-1 text-[10px] text-ink-secondary hover:bg-surface-3 hover:text-ink transition-colors flex items-center gap-1.5 border-b border-border-faint last:border-0"
              >
                {file.path.endsWith('.log') || file.path.endsWith('.txt') ? (
                  <Terminal className="w-3 h-3 text-red shrink-0" />
                ) : file.path.endsWith('.md') ? (
                  <FileText className="w-3 h-3 text-green shrink-0" />
                ) : (
                  <FileCode className="w-3 h-3 text-amber shrink-0" />
                )}
                <span className="truncate font-mono">{file.path}</span>
                <span className="ml-auto text-[9px] text-ink-faint shrink-0">{(file.size / 1024).toFixed(1)}k</span>
              </button>
            ))}
          {repoTree.files.filter(f => /\.(log|txt|yaml|yml|md|conf|toml|ini|json|xml|sh|env|cfg)$/i.test(f.path) || /dockerfile|makefile|docker-compose/i.test(f.path)).length === 0 && (
            <p className="px-3 py-3 text-[10px] text-ink-tertiary italic">No log/config/report files found in this repo</p>
          )}
        </div>
      )}

      {/* File Explorer Tree */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-1.5 scrollbar-thin">
        <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider px-2 mb-1">
          Workspace Folders
        </div>

        {/* Folders */}
        {Object.keys(folders).map(folderKey => {
          const isExpanded = expandedFolders[folderKey];
          const files = folders[folderKey];
          return (
            <div key={folderKey} className="space-y-0.5">
              <div className="flex items-center justify-between group py-1 px-2 hover:bg-surface-3 rounded cursor-pointer transition-all">
                <div 
                  onClick={() => toggleFolder(folderKey)} 
                  className="flex-1 flex items-center gap-1.5 text-xs font-semibold text-ink-secondary"
                >
                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  {isExpanded ? <FolderOpen className="w-4 h-4 text-[#dcb67a] shrink-0" /> : <Folder className="w-4 h-4 text-[#dcb67a] shrink-0" />}
                  <span className="capitalize">{folderKey}</span>
                </div>
                <button 
                  onClick={() => handleAddNewFile(folderKey)}
                  className="opacity-0 group-hover:opacity-100 hover:text-ink hover:bg-surface-4 p-0.5 rounded text-ink-tertiary transition-all"
                  title="New File"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              {isExpanded && (
                <div className="pl-4 space-y-0.5 border-l border-border-faint ml-3.5 mt-0.5">
                  {files.map(tab => {
                    const isActive = tab.id === activeEditorTabId;
                    const isEditing = editingTabId === tab.id;
                    return (
                      <div
                        key={tab.id}
                        className={`group w-full flex items-center justify-between px-2 py-0.5 rounded text-xs transition-colors ${
                          isActive && !isEditing
                            ? 'bg-surface-3 text-ink font-semibold' 
                            : 'text-ink-secondary hover:text-ink hover:bg-surface-3/50'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex items-center gap-1.5 w-full py-0.5">
                            {getFileIcon(tab.name)}
                            <input
                              type="text"
                              value={tempName}
                              onChange={(e) => setTempName(e.target.value)}
                              onBlur={() => handleRenameSubmit(tab.id)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleRenameSubmit(tab.id);
                                if (e.key === 'Escape') setEditingTabId(null);
                              }}
                              className="bg-surface-0 text-ink border border-accent px-1.5 py-0.5 rounded text-[11px] w-full focus:outline-none font-mono"
                              autoFocus
                            />
                          </div>
                        ) : (
                          <>
                            <button
                              onClick={() => switchEditorTab(tab.id)}
                              onDoubleClick={() => startRename(tab)}
                              className="flex-1 flex items-center gap-2 text-left truncate min-w-0 py-0.5"
                            >
                              {getFileIcon(tab.name)}
                              <span className="truncate">{getCleanName(tab.name)}</span>
                              {tab.dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber shrink-0 ml-1.5" />}
                            </button>
                            
                            {/* Actions on Hover */}
                            <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 ml-1">
                              <button 
                                onClick={() => startRename(tab)}
                                className="p-0.5 hover:bg-surface-4 rounded text-ink-tertiary hover:text-ink transition-all"
                                title="Rename file"
                              >
                                <Settings className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => closeEditorTab(tab.id)}
                                className="p-0.5 hover:bg-surface-4 rounded text-ink-tertiary hover:text-red transition-all"
                                title="Delete file"
                              >
                                <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                  {files.length === 0 && (
                    <div className="text-[10px] text-ink-faint italic py-1 px-2">No files</div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Root Files */}
        {rootFiles.length > 0 && (
          <div className="pt-2 border-t border-border-faint mt-2 space-y-0.5">
            {rootFiles.map(tab => {
              const isActive = tab.id === activeEditorTabId;
              const isEditing = editingTabId === tab.id;
              return (
                <div
                  key={tab.id}
                  className={`group w-full flex items-center justify-between px-2 py-0.5 rounded text-xs transition-colors ${
                    isActive && !isEditing
                      ? 'bg-surface-3 text-ink font-semibold' 
                      : 'text-ink-secondary hover:text-ink hover:bg-surface-3/50'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1.5 w-full py-0.5">
                      {getFileIcon(tab.name)}
                      <input
                        type="text"
                        value={tempName}
                        onChange={(e) => setTempName(e.target.value)}
                        onBlur={() => handleRenameSubmit(tab.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameSubmit(tab.id);
                          if (e.key === 'Escape') setEditingTabId(null);
                        }}
                        className="bg-surface-0 text-ink border border-accent px-1.5 py-0.5 rounded text-[11px] w-full focus:outline-none font-mono"
                        autoFocus
                      />
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => switchEditorTab(tab.id)}
                        onDoubleClick={() => startRename(tab)}
                        className="flex-1 flex items-center gap-2 text-left truncate min-w-0 py-0.5"
                      >
                        {getFileIcon(tab.name)}
                        <span className="truncate">{tab.name}</span>
                        {tab.dirty && <span className="w-1.5 h-1.5 rounded-full bg-amber shrink-0 ml-1.5" />}
                      </button>
                      <div className="opacity-0 group-hover:opacity-100 flex items-center gap-0.5 shrink-0 ml-1">
                        <button 
                          onClick={() => startRename(tab)}
                          className="p-0.5 hover:bg-surface-4 rounded text-ink-tertiary hover:text-ink transition-all"
                          title="Rename file"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => closeEditorTab(tab.id)}
                          className="p-0.5 hover:bg-surface-4 rounded text-ink-tertiary hover:text-red transition-all"
                          title="Delete file"
                        >
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pipeline Collapsible Panel */}
      <div className="border-t border-border bg-surface-1 shrink-0">
        <button 
          onClick={() => setPipelineExpanded(!pipelineExpanded)}
          className="w-full h-8 flex items-center justify-between px-4 hover:bg-surface-3 transition-colors text-2xs font-bold text-ink-secondary uppercase tracking-wider"
        >
          <div className="flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-accent" />
            <span>Pipeline Runner</span>
          </div>
          {pipelineExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </button>

        {pipelineExpanded && (
          <div className="px-4 py-3 bg-surface-2/30 border-t border-border-faint space-y-2 animate-fadeIn max-h-[180px] overflow-y-auto scrollbar-thin">
            {pipelineStages.map((stage, i) => {
              const getDotColor = (status) => {
                if (status === 'running') return 'bg-accent animate-pulse';
                if (status === 'done') return 'bg-green';
                if (status === 'skipped') return 'bg-ink-faint';
                return 'bg-border-strong';
              };
              const getTextColor = (status) => {
                if (status === 'running') return 'text-accent font-semibold';
                if (status === 'done') return 'text-ink-secondary';
                return 'text-ink-tertiary';
              };
              return (
                <div key={i} className="flex items-center justify-between text-2xs gap-2">
                  <div className="flex items-center gap-2 truncate">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${getDotColor(stage.status)}`} />
                    <span className={`truncate font-medium ${getTextColor(stage.status)}`}>{stage.name}</span>
                  </div>
                  {stage.duration !== null && (
                    <span className="font-mono text-ink-faint text-[9px]">{stage.duration}ms</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
