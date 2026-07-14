import { PanelLeft, PanelRight, Cpu, Circle } from 'lucide-react';
import { useState, useEffect } from 'react';
import useStore from '../../hooks/useStore';

export default function Toolbar() {
  const toggleSidebar = useStore(s => s.toggleSidebar);
  const toggleInspector = useStore(s => s.toggleInspector);
  const sidebarOpen = useStore(s => s.sidebarOpen);
  const inspectorOpen = useStore(s => s.inspectorOpen);
  const isAnalyzing = useStore(s => s.isAnalyzing);
  const [online, setOnline] = useState(false);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch('/api/samples/logs');
        setOnline(res.ok);
      } catch { setOnline(false); }
    };
    check();
    const interval = setInterval(check, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-9 flex items-center justify-between px-3 border-b border-white/[0.06] bg-[#111118] shrink-0 select-none">
      <div className="flex items-center gap-2.5">
        <button
          onClick={toggleSidebar}
          className={`p-1 rounded transition-colors ${sidebarOpen ? 'text-gray-300 hover:bg-white/[0.06]' : 'text-gray-600 hover:bg-white/[0.04]'}`}
        >
          <PanelLeft className="w-3.5 h-3.5" />
        </button>
        <div className="flex items-center gap-1.5">
          <Cpu className="w-3.5 h-3.5 text-violet-400" />
          <span className="text-[12px] font-semibold text-gray-300 tracking-tight">LogIQ</span>
          <span className="text-[10px] text-gray-600 font-medium">DevOps Copilot</span>
        </div>
      </div>

      <div className="flex items-center gap-3 text-[11px]">
        {isAnalyzing && (
          <span className="flex items-center gap-1.5 text-sky-400">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse" />
            Processing
          </span>
        )}
        <span className={`flex items-center gap-1 ${online ? 'text-emerald-500' : 'text-gray-600'}`}>
          <Circle className="w-1.5 h-1.5" fill="currentColor" />
          {online ? 'Connected' : 'Offline'}
        </span>
        <button
          onClick={toggleInspector}
          className={`p-1 rounded transition-colors ${inspectorOpen ? 'text-gray-300 hover:bg-white/[0.06]' : 'text-gray-600 hover:bg-white/[0.04]'}`}
        >
          <PanelRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
