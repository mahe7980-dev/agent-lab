import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronRight,
  ChevronsUpDown,
  Compass,
  Cpu,
  FlaskConical,
  Inbox,
  KeyRound,
  Layers,
  LayoutGrid,
  Plug,
  Puzzle,
  Settings,
  Store,
} from 'lucide-react';
import { LabVersion, SidebarCategory, UserRole } from '../types';

interface SidebarProps {
  activeCategory: SidebarCategory;
  onSelectCategory: (cat: SidebarCategory) => void;
  userRole: UserRole;
  onChangeRole: (role: UserRole) => void;
  labVersion: LabVersion;
  onChangeLabVersion: (version: LabVersion) => void;
  categoryEvalCounts: Partial<Record<SidebarCategory, number>>;
  pendingFeedbackCount: number;
}

const NAV_ITEMS: Array<{
  id: SidebarCategory;
  labLabel: string;
  storeLabel: string;
  labIcon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  storeIcon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
}> = [
  { id: 'explore', labLabel: '总览', storeLabel: '探索', labIcon: LayoutGrid, storeIcon: Compass },
  { id: 'assistants', labLabel: '助手', storeLabel: '助手', labIcon: Bot, storeIcon: Bot },
  { id: 'skills', labLabel: '技能', storeLabel: '技能', labIcon: Puzzle, storeIcon: Puzzle },
  { id: 'connectors', labLabel: '连接器', storeLabel: '连接器', labIcon: Plug, storeIcon: Plug },
  { id: 'ui', labLabel: 'UI 组件', storeLabel: 'UI 组件', labIcon: Layers, storeIcon: Layers },
  { id: 'runtime', labLabel: '稳定内核', storeLabel: '稳定内核', labIcon: Cpu, storeIcon: Cpu },
];

const WORKSPACES: Array<{
  role: UserRole;
  name: string;
  desc: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  gradient: string;
}> = [
  {
    role: 'contributor',
    name: 'Agent Lab',
    desc: '搭建助手、沙盒试跑与回归测评',
    icon: FlaskConical,
    gradient: 'from-[#007AFF] to-[#3B82F6]',
  },
  {
    role: 'consumer',
    name: 'Agent Store',
    desc: '浏览与获取公开助手、技能和连接器',
    icon: Store,
    gradient: 'from-[#5856D6] to-[#007AFF]',
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeCategory,
  onSelectCategory,
  userRole,
  onChangeRole,
  labVersion,
  onChangeLabVersion,
  categoryEvalCounts,
  pendingFeedbackCount,
}) => {
  const isLab = userRole === 'contributor';
  const isPhase1Lab = isLab && labVersion === 'phase1';
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const settingsMenuRef = useRef<HTMLDivElement>(null);
  const settingsCloseTimerRef = useRef<number | null>(null);

  const activeWorkspace = WORKSPACES.find((w) => w.role === userRole) ?? WORKSPACES[0];
  const ActiveSpaceIcon = activeWorkspace.icon;
  const visibleNavItems = isPhase1Lab
    ? NAV_ITEMS.filter(
        (item) => item.id !== 'explore' && item.id !== 'ui' && item.id !== 'runtime'
      )
    : NAV_ITEMS;

  const isSettingsActive =
    activeCategory === 'llm-credentials' || activeCategory === 'feedback';

  const openSettingsMenu = () => {
    if (settingsCloseTimerRef.current !== null) {
      window.clearTimeout(settingsCloseTimerRef.current);
      settingsCloseTimerRef.current = null;
    }
    setSettingsMenuOpen(true);
  };

  const scheduleCloseSettingsMenu = () => {
    if (settingsCloseTimerRef.current !== null) {
      window.clearTimeout(settingsCloseTimerRef.current);
    }
    settingsCloseTimerRef.current = window.setTimeout(() => {
      setSettingsMenuOpen(false);
      settingsCloseTimerRef.current = null;
    }, 120);
  };

  useEffect(() => {
    return () => {
      if (settingsCloseTimerRef.current !== null) {
        window.clearTimeout(settingsCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!menuOpen && !settingsMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuOpen && switcherRef.current && !switcherRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (
        settingsMenuOpen &&
        settingsMenuRef.current &&
        !settingsMenuRef.current.contains(target)
      ) {
        setSettingsMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSettingsMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, settingsMenuOpen]);

  return (
    <aside className="w-[240px] shrink-0 h-screen sticky top-0 bg-[#F6F6F8]/95 backdrop-blur-xl border-r border-[#E5E5EA] flex flex-col select-none">
      {/* Workspace Switcher Dropdown (Agent Lab: 一期版本 / 长远规划, Agent Store) */}
      <div className="px-3.5 pt-4 pb-2.5">
        <div ref={switcherRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="切换工作区与版本规划"
            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[10px] transition-colors cursor-pointer ${
              menuOpen ? 'bg-[#E5E5EA]/85' : 'hover:bg-black/[0.05]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-6 h-6 rounded-[7px] bg-gradient-to-br ${activeWorkspace.gradient} flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] shrink-0`}
              >
                <ActiveSpaceIcon size={13} strokeWidth={2.3} className="text-white" />
              </div>
              <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#1D1D1F] leading-tight whitespace-nowrap truncate">
                {activeWorkspace.name}
              </span>
              {isLab && (
                <span className="text-[11px] font-medium text-[#8E8E93] whitespace-nowrap shrink-0">
                  {isPhase1Lab ? '一期' : '长远'}
                </span>
              )}
            </div>
            <ChevronsUpDown size={14} className="text-[#8E8E93] shrink-0" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-[12px] bg-white/98 backdrop-blur-xl border border-[#E5E5EA] shadow-[0_14px_34px_-8px_rgba(0,0,0,0.16)] p-1.5"
            >
              <div className="px-2 pt-1 pb-1 text-[10.5px] font-semibold text-[#8E8E93]">
                Agent Lab
              </div>
              <div className="space-y-0.5">
                {(
                  [
                    {
                      id: 'phase1',
                      label: '一期版本',
                      desc: '助手、技能与连接器',
                    },
                    {
                      id: 'vision',
                      label: '长远规划',
                      desc: '含总览、UI 底座与多内核',
                    },
                  ] as const
                ).map((opt) => {
                  const selected = isLab && labVersion === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={selected}
                      onClick={() => {
                        setMenuOpen(false);
                        if (!selected) {
                          onChangeLabVersion(opt.id);
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                        selected ? 'bg-[#007AFF]/10' : 'hover:bg-[#F2F2F7]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-6 h-6 rounded-[7px] bg-gradient-to-br from-[#007AFF] to-[#3B82F6] flex items-center justify-center shrink-0">
                          <FlaskConical size={12} strokeWidth={2.3} className="text-white" />
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`text-[13px] font-semibold leading-tight whitespace-nowrap ${
                              selected ? 'text-[#007AFF]' : 'text-[#1D1D1F]'
                            }`}
                          >
                            {opt.label}
                          </div>
                          <div className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                            {opt.desc}
                          </div>
                        </div>
                      </div>
                      {selected && (
                        <Check size={13} strokeWidth={2.5} className="text-[#007AFF] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="my-1.5 border-t border-[#E5E5EA]/85" />

              {(() => {
                const storeSpace = WORKSPACES[1];
                const StoreIcon = storeSpace.icon;
                const selected = userRole === 'consumer';
                return (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => {
                      setMenuOpen(false);
                      if (!selected) {
                        onChangeRole('consumer');
                      }
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                      selected ? 'bg-[#007AFF]/10' : 'hover:bg-[#F2F2F7]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-6 h-6 rounded-[7px] bg-gradient-to-br ${storeSpace.gradient} flex items-center justify-center shrink-0`}
                      >
                        <StoreIcon size={12} strokeWidth={2.3} className="text-white" />
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`text-[13px] font-semibold leading-tight whitespace-nowrap ${
                            selected ? 'text-[#007AFF]' : 'text-[#1D1D1F]'
                          }`}
                        >
                          {storeSpace.name}
                        </div>
                        <div className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                          公开资产商店
                        </div>
                      </div>
                    </div>
                    {selected && (
                      <Check size={13} strokeWidth={2.5} className="text-[#007AFF] shrink-0" />
                    )}
                  </button>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Unified Workspace Navigation */}
      <nav
        className="flex-1 px-3 py-1 space-y-0.5 overflow-y-auto"
        aria-label={isLab ? 'Agent Lab 导航' : 'Agent Store 导航'}
      >
        {visibleNavItems.map((item) => {
          const Icon = isLab ? item.labIcon : item.storeIcon;
          const label = isLab ? item.labLabel : item.storeLabel;
          const isActive = activeCategory === item.id;
          const evalCount = isLab ? categoryEvalCounts[item.id] ?? 0 : 0;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectCategory(item.id)}
              className={`w-full flex items-center justify-between gap-2 px-2.5 h-[34px] rounded-[8px] text-[13.5px] transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#E5E5EA]/90 text-[#1D1D1F] font-semibold'
                  : 'text-[#3A3A3C] hover:bg-black/[0.04] font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon
                  size={16}
                  strokeWidth={isActive ? 2.2 : 1.9}
                  className="text-[#007AFF] shrink-0"
                />
                <span className="truncate whitespace-nowrap">{label}</span>
              </span>

              {evalCount > 0 && (
                <span
                  title={`${evalCount} 项待回归测评`}
                  className={`min-w-[20px] h-[18px] px-1.5 rounded-full text-[11px] font-semibold inline-flex items-center justify-center tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-[#007AFF] text-white'
                      : 'bg-[#007AFF]/12 text-[#007AFF]'
                  }`}
                >
                  {evalCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom-Left Anchored Settings Trigger (Hover reveals 大模型凭证 & 反馈纠偏池) */}
      <div
        ref={settingsMenuRef}
        onMouseEnter={openSettingsMenu}
        onMouseLeave={scheduleCloseSettingsMenu}
        className="relative px-3 py-2.5 border-t border-[#E5E5EA] shrink-0"
      >
        {settingsMenuOpen && (
          <div className="absolute left-2.5 right-2.5 bottom-[calc(100%-2px)] pb-2 z-40">
            <div
              role="menu"
              aria-label="设置入口"
              className="rounded-[12px] bg-white/98 backdrop-blur-xl border border-[#E5E5EA] shadow-[0_14px_34px_-8px_rgba(0,0,0,0.16)] p-1.5 space-y-0.5"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelectCategory('llm-credentials');
                  setSettingsMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                  activeCategory === 'llm-credentials'
                    ? 'bg-[#007AFF]/10'
                    : 'hover:bg-[#F2F2F7]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <KeyRound
                    size={15}
                    strokeWidth={2}
                    className="text-[#007AFF] shrink-0"
                  />
                  <span className="min-w-0">
                    <span
                      className={`block text-[13px] leading-tight whitespace-nowrap ${
                        activeCategory === 'llm-credentials'
                          ? 'text-[#007AFF] font-semibold'
                          : 'text-[#1D1D1F] font-medium'
                      }`}
                    >
                      大模型凭证
                    </span>
                    <span className="block text-[11px] text-[#8E8E93] truncate mt-0.5">
                      API Key 与网关配置
                    </span>
                  </span>
                </span>
                {activeCategory === 'llm-credentials' && (
                  <Check size={13} strokeWidth={2.5} className="text-[#007AFF] shrink-0" />
                )}
              </button>

              {isLab && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSelectCategory('feedback');
                    setSettingsMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] text-left transition-colors cursor-pointer ${
                    activeCategory === 'feedback'
                      ? 'bg-[#007AFF]/10'
                      : 'hover:bg-[#F2F2F7]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Inbox
                      size={15}
                      strokeWidth={2}
                      className="text-[#007AFF] shrink-0"
                    />
                    <span className="min-w-0">
                      <span
                        className={`block text-[13px] leading-tight whitespace-nowrap ${
                          activeCategory === 'feedback'
                            ? 'text-[#007AFF] font-semibold'
                            : 'text-[#1D1D1F] font-medium'
                        }`}
                      >
                        反馈纠偏池
                      </span>
                      <span className="block text-[11px] text-[#8E8E93] truncate mt-0.5">
                        坏例标注与规则沉淀
                      </span>
                    </span>
                  </span>

                  <span className="flex items-center gap-1.5 shrink-0">
                    {pendingFeedbackCount > 0 && (
                      <span className="min-w-[18px] h-[17px] px-1 rounded-full bg-[#EF4444] text-white text-[10.5px] font-semibold inline-flex items-center justify-center tabular-nums">
                        {pendingFeedbackCount}
                      </span>
                    )}
                    {activeCategory === 'feedback' && (
                      <Check size={13} strokeWidth={2.5} className="text-[#007AFF]" />
                    )}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={settingsMenuOpen}
          onClick={() => setSettingsMenuOpen((prev) => !prev)}
          className={`w-full flex items-center justify-between gap-2 px-2.5 h-[36px] rounded-[8px] text-[13.5px] transition-colors cursor-pointer ${
            isSettingsActive || settingsMenuOpen
              ? 'bg-[#E5E5EA]/90 text-[#1D1D1F] font-semibold'
              : 'text-[#3A3A3C] hover:bg-black/[0.04] font-medium'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Settings
              size={16}
              strokeWidth={isSettingsActive ? 2.2 : 1.9}
              className="text-[#007AFF] shrink-0"
            />
            <span className="truncate whitespace-nowrap">设置</span>
            {activeCategory === 'llm-credentials' && (
              <span className="text-[11px] font-medium text-[#8E8E93] truncate">
                · 大模型凭证
              </span>
            )}
            {activeCategory === 'feedback' && (
              <span className="text-[11px] font-medium text-[#8E8E93] truncate">
                · 反馈纠偏池
              </span>
            )}
          </span>

          <span className="flex items-center gap-1.5 shrink-0">
            {isLab && pendingFeedbackCount > 0 && (
              <span
                title={`待处理反馈 (${pendingFeedbackCount})`}
                className="min-w-[18px] h-[17px] px-1 rounded-full bg-[#EF4444] text-white text-[10.5px] font-semibold inline-flex items-center justify-center tabular-nums"
              >
                {pendingFeedbackCount}
              </span>
            )}
            <ChevronRight
              size={13.5}
              className={`text-[#8E8E93] transition-transform duration-150 ${
                settingsMenuOpen ? '-rotate-90 text-[#1D1D1F]' : ''
              }`}
            />
          </span>
        </button>
      </div>
    </aside>
  );
};
