import { Files, Clock, GitCompare, Settings, User } from 'lucide-react';
import useStore from '../../hooks/useStore';

export default function ActivityBar() {
  const activeSidebarTab = useStore(s => s.activeSidebarTab);
  const setActiveSidebarTab = useStore(s => s.setActiveSidebarTab);
  const sidebarOpen = useStore(s => s.sidebarOpen);
  const toggleSidebar = useStore(s => s.toggleSidebar);
  const activeTab = useStore(s => s.activeTab);
  const setActiveTab = useStore(s => s.setActiveTab);
  const editorTabs = useStore(s => s.editorTabs);
  const activeEditorTabId = useStore(s => s.activeEditorTabId);

  const handleTabClick = (tabId) => {
    if (activeSidebarTab === tabId) {
      // Toggle sidebar open/closed if clicking already active tab
      toggleSidebar();
    } else {
      setActiveSidebarTab(tabId);
      if (!sidebarOpen) {
        toggleSidebar();
      }

      // Sync active tool context based on sidebar tab
      // History/Compare show in sidebar — center stays on editor
      // Compare has a "Launch" button in sidebar that sets activeTab when ready
      if (tabId === 'explorer') {
        // Switch back to active editor tab mode
        const activeTabObj = editorTabs.find(t => t.id === activeEditorTabId);
        if (activeTabObj) {
          if (activeTabObj.name.endsWith('.log')) {
            setActiveTab('analyzer');
          } else if (
            activeTabObj.name.includes('config') || 
            activeTabObj.name.toLowerCase().includes('docker') || 
            activeTabObj.name.endsWith('.yaml') || 
            activeTabObj.name.endsWith('.yml')
          ) {
            setActiveTab('config');
          } else {
            setActiveTab('analyzer');
          }
        } else {
          setActiveTab('analyzer');
        }
      }
    }
  };

  const menuItems = [
    { id: 'explorer', icon: Files, label: 'Explorer' },
    { id: 'history', icon: Clock, label: 'History' },
    { id: 'compare', icon: GitCompare, label: 'Compare' },
  ];

  return (
    <div className="w-12 h-full flex flex-col items-center bg-surface-2 border-r border-border justify-between shrink-0 select-none">
      {/* Top Menu Icons */}
      <div className="w-full flex flex-col items-center pt-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSidebarTab === item.id && sidebarOpen;
          return (
            <button
              key={item.id}
              onClick={() => handleTabClick(item.id)}
              className={`w-full h-12 flex items-center justify-center transition-all relative group border-l-2 ${
                isActive 
                  ? 'text-white border-accent bg-surface-0/20' 
                  : 'text-ink-tertiary hover:text-white border-transparent'
              }`}
              title={item.label}
            >
              <Icon className="w-[19px] h-[19px]" />
              {/* Tooltip */}
              <div className="absolute left-full ml-1 px-2 py-1 bg-surface-1 border border-border text-2xs rounded text-ink opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap shadow-panel">
                {item.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Icons (Settings & Account) */}
      <div className="w-full flex flex-col items-center pb-2">
        <button 
          onClick={() => handleTabClick('settings')}
          className={`w-full h-12 flex items-center justify-center transition-all relative group border-l-2 ${
            activeSidebarTab === 'settings' && sidebarOpen 
              ? 'text-white border-accent bg-surface-0/20' 
              : 'text-ink-tertiary hover:text-white border-transparent'
          }`}
          title="Settings"
        >
          <Settings className="w-[19px] h-[19px]" />
          <div className="absolute left-full ml-1 px-2 py-1 bg-surface-1 border border-border text-2xs rounded text-ink opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap shadow-panel">
            Settings
          </div>
        </button>

        <button 
          className="w-full h-12 flex items-center justify-center text-ink-tertiary hover:text-white relative group border-l-2 border-transparent"
          title="Accounts"
        >
          <User className="w-[19px] h-[19px]" />
          <div className="absolute left-full ml-1 px-2 py-1 bg-surface-1 border border-border text-2xs rounded text-ink opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50 whitespace-nowrap shadow-panel">
            Accounts
          </div>
        </button>
      </div>
    </div>
  );
}
