import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import useStore from '../../hooks/useStore';
import { chatWithAI } from '../../lib/api';

const LEVEL_CONFIG = {
  error:   { color: 'text-red',   bg: 'bg-red-light/10',   icon: '●', label: 'ERR' },
  warn:    { color: 'text-amber', bg: '',                 icon: '▲', label: 'WRN' },
  warning: { color: 'text-amber', bg: '',                 icon: '▲', label: 'WRN' },
  info:    { color: 'text-blue',  bg: '',                 icon: '◆', label: 'INF' },
  success: { color: 'text-green', bg: 'bg-green-light/10', icon: '✓', label: 'OK' },
  debug:   { color: 'text-ink-tertiary', bg: '',             icon: '·', label: 'DBG' },
};

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function ConsolePanel() {
  const messages = useStore(s => s.consoleMessages);
  const clearConsole = useStore(s => s.clearConsole);
  const analysisResult = useStore(s => s.analysisResult);
  const editorContent = useStore(s => s.editorContent);
  const [collapsed, setCollapsed] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState('terminal');
  const scrollRef = useRef(null);

  // Chat state
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: 'Hi! I\'m LogIQ AI. Run an analysis, then ask me anything about the results — root causes, fix steps, commands, or deeper investigation.', timestamp: new Date().toISOString() }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatScrollRef = useRef(null);

  // Live stream state
  const [streamLines, setStreamLines] = useState([]);
  const [streaming, setStreaming] = useState(false);
  const socketRef = useRef(null);
  const streamScrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (chatScrollRef.current) chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
  }, [chatMessages]);

  useEffect(() => {
    if (streamScrollRef.current) streamScrollRef.current.scrollTop = streamScrollRef.current.scrollHeight;
  }, [streamLines]);

  const startStream = useCallback(() => {
    if (socketRef.current) socketRef.current.disconnect();
    const socket = io('http://localhost:3001', { transports: ['websocket'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setStreaming(true);
      setStreamLines([{ level: 'success', text: 'Connected to live stream', timestamp: new Date().toISOString(), source: 'system' }]);
      socket.emit('stream-logs', { source: 'demo' });
    });

    socket.on('log-line', (line) => {
      setStreamLines(prev => {
        const next = [...prev, line];
        return next.length > 500 ? next.slice(-500) : next;
      });
    });

    socket.on('stream-stopped', () => setStreaming(false));
    socket.on('disconnect', () => setStreaming(false));
    socket.on('connect_error', () => {
      setStreamLines(prev => [...prev, { level: 'error', text: 'Connection failed — is the backend running?', timestamp: new Date().toISOString(), source: 'system' }]);
      setStreaming(false);
    });
  }, []);

  const stopStream = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.emit('stop-stream');
      socketRef.current.disconnect();
      socketRef.current = null;
    }
    setStreaming(false);
  }, []);

  // Cleanup on unmount
  useEffect(() => () => { if (socketRef.current) socketRef.current.disconnect(); }, []);

  const handleChatSend = async () => {
    const msg = chatInput.trim();
    if (!msg || chatLoading) return;

    const userMsg = { role: 'user', text: msg, timestamp: new Date().toISOString() };
    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');
    setChatLoading(true);

    try {
      const context = {
        logs: editorContent?.slice(0, 2000),
        result: analysisResult,
      };
      const data = await chatWithAI(msg, context);
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        text: data.reply || 'No response generated.',
        model: data.model,
        timestamp: new Date().toISOString(),
      }]);
    } catch (err) {
      setChatMessages(prev => [...prev, {
        role: 'assistant',
        text: `Error: ${err.message}. Make sure the backend is running.`,
        timestamp: new Date().toISOString(),
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const tabs = [
    { id: 'problems', label: 'Problems', badge: 0 },
    { id: 'output', label: 'Output', badge: null },
    { id: 'terminal', label: 'Terminal', badge: messages.length },
    { id: 'debug', label: 'AI Chat', badge: chatMessages.length - 1 },
  ];

  return (
    <div className="h-full flex flex-col bg-surface-2 select-text font-sans">
      {/* Header Tabs */}
      <div className="h-9 flex items-center px-4 border-b border-border bg-surface-2 shrink-0 select-none">
        <div className="flex items-center gap-1.5 h-full overflow-x-auto">
          {tabs.map(tab => {
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`h-full px-3 text-[11px] font-semibold transition-all border-b-2 flex items-center gap-1.5 ${
                  isActive
                    ? 'text-ink border-b-accent font-bold'
                    : 'text-ink-tertiary border-b-transparent hover:text-ink-secondary'
                }`}
              >
                <span>{tab.label}</span>
                {tab.badge !== null && tab.badge > 0 && (
                  <span className={`text-[9px] px-1 py-px rounded-full font-mono ${isActive ? 'bg-surface-3 text-ink-secondary' : 'bg-surface-3 text-ink-tertiary'}`}>
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {messages.length > 0 && activeSubTab === 'terminal' && (
            <button onClick={clearConsole}
              className="px-2 py-1 rounded text-2xs font-semibold text-ink-tertiary hover:text-ink hover:bg-surface-3 transition-all">
              Clear Shell
            </button>
          )}
          {activeSubTab === 'output' && (
            <button
              onClick={streaming ? stopStream : startStream}
              className={`px-2 py-1 rounded text-2xs font-semibold transition-all ${
                streaming ? 'text-red hover:bg-red-light' : 'text-green hover:bg-green-light'
              }`}
            >
              {streaming ? '■ Stop Stream' : '▶ Start Live Stream'}
            </button>
          )}
          {activeSubTab === 'debug' && chatMessages.length > 1 && (
            <button onClick={() => setChatMessages([chatMessages[0]])}
              className="px-2 py-1 rounded text-2xs font-semibold text-ink-tertiary hover:text-ink hover:bg-surface-3 transition-all">
              Clear Chat
            </button>
          )}
          <button onClick={() => setCollapsed(v => !v)}
            className="w-6 h-6 rounded flex items-center justify-center text-ink-tertiary hover:text-ink hover:bg-surface-3 transition-all">
            <svg className={`w-3.5 h-3.5 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M6 9l6 6 6-6"/></svg>
          </button>
        </div>
      </div>

      {/* Panel Body */}
      {!collapsed && (
        <>
          {activeSubTab === 'debug' ? (
            /* ── AI Chat Panel ── */
            <div className="flex-1 flex flex-col min-h-0">
              <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-3 space-y-2 scrollbar-thin">
                {chatMessages.map((msg, i) => (
                  <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-[85%] px-3 py-2 rounded-lg text-[11px] leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-accent/20 text-ink border border-accent/15'
                        : 'bg-surface-3 text-ink-secondary border border-border'
                    }`}>
                      {msg.role === 'assistant' && (
                        <span className="text-[9px] font-bold text-accent uppercase tracking-wider block mb-1">
                          LogIQ AI {msg.model ? `· ${msg.model}` : ''}
                        </span>
                      )}
                      <span className="whitespace-pre-wrap">{msg.text}</span>
                    </div>
                  </div>
                ))}
                {chatLoading && (
                  <div className="flex justify-start">
                    <div className="px-3 py-2 rounded-lg bg-surface-3 border border-border text-[11px] text-ink-tertiary">
                      <span className="text-[9px] font-bold text-accent uppercase tracking-wider block mb-1">LogIQ AI</span>
                      <span className="animate-pulse">Thinking...</span>
                    </div>
                  </div>
                )}
              </div>
              {/* Chat Input */}
              <div className="shrink-0 border-t border-border bg-surface-2 px-3 py-2 flex gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleChatSend(); } }}
                  placeholder={analysisResult ? 'Ask about this analysis...' : 'Run an analysis first, then ask me...'}
                  className="flex-1 bg-surface-0 border border-border rounded-lg px-3 py-1.5 text-[11px] text-ink font-mono focus:outline-none focus:border-accent placeholder:text-ink-faint min-w-0"
                  disabled={chatLoading}
                />
                <button
                  onClick={handleChatSend}
                  disabled={chatLoading || !chatInput.trim()}
                  className="px-3 py-1.5 bg-accent hover:bg-accent-hover text-white rounded-lg text-[10px] font-bold transition-all disabled:opacity-40 shrink-0"
                >
                  Send
                </button>
              </div>
            </div>
          ) : (
            <div ref={scrollRef} className="flex-1 overflow-y-auto font-mono text-[11px] bg-surface-2 p-3 min-h-0 scrollbar-thin">
              {activeSubTab === 'terminal' ? (
                messages.length === 0 ? (
                  <div className="text-ink-tertiary leading-relaxed">
                    <p className="text-accent font-bold">Welcome to LogIQ OS v1.0.0 (Vite Bash Developer Shell)</p>
                    <p className="text-ink-faint">System logs will stream below as agents parse and analyze configurations...</p>
                    <p className="mt-2 text-green-500 text-green font-semibold">logiq@copilot:~$ <span className="animate-ping">█</span></p>
                  </div>
                ) : (
                  <div className="space-y-0.5">
                    {messages.map(msg => {
                      const config = LEVEL_CONFIG[msg.level] || LEVEL_CONFIG.info;
                      return (
                        <div key={msg.id} className="flex items-start gap-2 hover:bg-surface-3/30 px-1 py-0.5 rounded transition-all">
                          <span className="text-green-500 text-green font-semibold select-none">logiq@copilot:~$</span>
                          <span className="text-ink-faint font-mono select-none">[{formatTime(msg.timestamp)}]</span>
                          <span className={`${config.color} break-all flex-1`}>
                            <span className="font-semibold mr-1.5">[{config.label}]</span>
                            {msg.text}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : activeSubTab === 'problems' ? (
                <div className="flex items-center justify-center h-full text-ink-tertiary">
                  No problems have been detected in the current workspace.
                </div>
              ) : activeSubTab === 'output' ? (
                streamLines.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-ink-tertiary gap-2">
                    <p className="text-xs">Live Log Stream</p>
                    <p className="text-[10px] text-ink-faint">Click "Start Live Stream" to connect to the backend WebSocket and receive real-time log events.</p>
                  </div>
                ) : (
                  <div ref={streamScrollRef} className="space-y-0.5">
                    {streamLines.map((line, i) => {
                      const config = LEVEL_CONFIG[line.level] || LEVEL_CONFIG.info;
                      return (
                        <div key={i} className="flex items-start gap-2 hover:bg-surface-3/30 px-1 py-0.5 rounded transition-all">
                          {streaming && <span className="w-1.5 h-1.5 rounded-full bg-green animate-pulse shrink-0 mt-1.5" />}
                          <span className="text-ink-faint font-mono select-none text-[10px]">[{formatTime(line.timestamp)}]</span>
                          <span className="text-[10px] text-ink-faint font-mono">{line.source || 'stream'}</span>
                          <span className={`${config.color} break-all flex-1`}>
                            <span className="font-semibold mr-1">[{config.label}]</span>
                            {line.text}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}
