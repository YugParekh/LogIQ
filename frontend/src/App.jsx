import { Component } from 'react';
import { Toaster } from 'react-hot-toast';
import ActivityBar from './components/Sidebar/ActivityBar';
import Sidebar from './components/Sidebar/Sidebar';
import EditorPanel from './components/Editor/EditorPanel';
import HistoryPanel from './components/History/HistoryPanel';
import ComparePanel from './components/Compare/ComparePanel';
import InspectorPanel from './components/Inspector/InspectorPanel';
import ConsolePanel from './components/Console/ConsolePanel';
import useStore from './hooks/useStore';

class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, color: '#f48771', background: '#1e1e1e', fontFamily: 'monospace', height: '100vh' }}>
          <h1 style={{ color: '#fff', marginBottom: 16 }}>LogIQ crashed</h1>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13 }}>{this.state.error.message}</pre>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, color: '#888', marginTop: 8 }}>{this.state.error.stack}</pre>
          <button onClick={() => this.setState({ error: null })} style={{ marginTop: 20, padding: '8px 16px', background: '#007acc', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer' }}>
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const sidebarOpen = useStore(s => s.sidebarOpen);
  const inspectorOpen = useStore(s => s.inspectorOpen);
  const activeTab = useStore(s => s.activeTab);
  const isAnalyzing = useStore(s => s.isAnalyzing);
  const pipelineStages = useStore(s => s.pipelineStages);
  const editorTabs = useStore(s => s.editorTabs);

  const running = pipelineStages.filter(s => s.status === 'running').length;
  const done = pipelineStages.filter(s => s.status === 'done').length;

  return (
    <ErrorBoundary>
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-surface-0 text-ink font-sans">
      {/* Main workspace panels */}
      <div className="flex-1 flex overflow-hidden min-h-0 w-full">
        
        {/* Extreme Left: Vertical Activity Bar */}
        <ActivityBar />

        {/* Left-Middle: File Tree Explorer Panel */}
        {sidebarOpen && (
          <aside className="w-[220px] h-full overflow-hidden shrink-0 border-r border-border bg-surface-1">
            <Sidebar />
          </aside>
        )}

        {/* Center Panel (Tabs + Editor + Terminal) & Right Panel (Inspector) */}
        <div className="flex-1 flex overflow-hidden min-w-0">
          
          {/* Main workspace center columns */}
          <main className="flex-1 flex flex-col overflow-hidden min-w-0 bg-surface-0">
            <div className="flex-1 overflow-hidden min-h-0">
              {activeTab === 'history' ? <HistoryPanel /> :
               activeTab === 'compare' ? <ComparePanel /> :
               <EditorPanel />}
            </div>
            
            {/* Terminal console area */}
            <div className="h-[170px] border-t border-border overflow-hidden shrink-0">
              <ConsolePanel />
            </div>
          </main>

          {/* Right-Side: Inspector Panel */}
          {inspectorOpen && (
            <aside className="w-[380px] h-full border-l border-border overflow-hidden bg-surface-1 shrink-0">
              <InspectorPanel />
            </aside>
          )}
        </div>
      </div>

      {/* Status bar */}
      <div className="shrink-0 h-7 bg-surface-2 border-t border-border flex items-center justify-between px-4 text-2xs text-ink-tertiary font-medium select-none">
        <div className="flex items-center gap-5">
          <span className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${isAnalyzing ? 'bg-accent animate-pulse' : 'bg-green'}`} />
            {isAnalyzing
              ? <span className="text-accent font-semibold">{running} agent{running !== 1 ? 's' : ''} running</span>
              : <span>{done > 0 ? `${done}/5 complete` : 'Ready'}</span>
            }
          </span>
          <span className="text-border">|</span>
          <span className="font-mono">{editorTabs.length} file tab{editorTabs.length !== 1 ? 's' : ''}</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden lg:flex items-center gap-3 text-ink-tertiary/70">
            <span><kbd className="font-mono text-[9px] px-1 py-0.5 rounded bg-surface-3 border border-border">⌘↵</kbd> Run Pipeline</span>
            <span><kbd className="font-mono text-[9px] px-1 py-0.5 rounded bg-surface-3 border border-border">⌘K</kbd> Clear Logs</span>
            <span><kbd className="font-mono text-[9px] px-1 py-0.5 rounded bg-surface-3 border border-border">⌘S</kbd> Export md</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-green" />
            Connected
          </span>
        </div>
      </div>

      <Toaster
        position="bottom-right"
        toastOptions={{
          duration: 2500,
          style: {
            background: '#151518',
            color: '#e2e8f0',
            border: '1px solid #2a2a30',
            fontSize: '12px',
            fontFamily: 'Inter, system-ui, sans-serif',
            borderRadius: '10px',
            padding: '12px 16px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
          },
          success: { iconTheme: { primary: '#10b981', secondary: '#151518' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#151518' } },
        }}
      />
    </div>
    </ErrorBoundary>
  );
}
