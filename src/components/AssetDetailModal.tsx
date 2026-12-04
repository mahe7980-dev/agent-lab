import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  GitCompare,
  History,
  Plug,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AccessPermissionMode,
  AgentProject,
  AssetItem,
  AssetKind,
  AssetVersionSnapshot,
  SkillGroupKey,
} from '../types';
import { ACCESS_MODE_META, ASSET_GROUP_LABELS, SKILL_GROUPS } from '../data/mockData';
import { SquircleIcon } from './SquircleIcon';
import { RichPromptViewer } from './RichPromptEditor';
import {
  computeLineDiff,
  getAssetVersionHistory,
  getProjectVersionHistory,
} from '../utils/versionHistory';
import { inferSkillClassification } from '../utils/skillInference';

const KIND_LABELS: Record<AssetKind, string> = {
  mcp: '连接器',
  skill: '技能',
  subagent: '助手',
  ui: 'UI 组件',
  runtime: '稳定内核',
};

interface AssetDetailModalProps {
  open: boolean;
  asset: AssetItem | null;
  project?: AgentProject | null;
  allAssets: AssetItem[];
  isContributor: boolean;
  initialTab?: 'overview' | 'history';
  footerActions?: React.ReactNode;
  onClose: () => void;
  onRollbackAsset?: (assetId: string, snapshot: AssetVersionSnapshot) => void;
  onRollbackProject?: (projectId: string, snapshot: AssetVersionSnapshot) => void;
  onUpdateSkillMeta?: (
    assetId: string,
    updates: { group: SkillGroupKey; accessMode: AccessPermissionMode }
  ) => void;
}

export const AssetDetailModal: React.FC<AssetDetailModalProps> = ({
  open,
  asset,
  project = null,
  allAssets,
  isContributor,
  initialTab = 'overview',
  footerActions,
  onClose,
  onRollbackAsset,
  onRollbackProject,
  onUpdateSkillMeta,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'history'>(initialTab);
  const [selectedVersion, setSelectedVersion] = useState<string>('');
  const [promptViewMode, setPromptViewMode] = useState<'diff' | 'rendered'>('diff');
  const [rollbackNotice, setRollbackNotice] = useState<string | null>(null);
  const [headerMenu, setHeaderMenu] = useState<'group' | 'access' | null>(null);
  const headerMenusRef = useRef<HTMLDivElement | null>(null);

  const versions = useMemo<AssetVersionSnapshot[]>(() => {
    if (project) {
      return getProjectVersionHistory(project, allAssets);
    }
    if (asset) {
      return getAssetVersionHistory(asset, allAssets);
    }
    return [];
  }, [asset, project, allAssets]);

  const currentSnapshot = versions[0] ?? null;

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setPromptViewMode('diff');
    setRollbackNotice(null);
    setHeaderMenu(null);
    if (versions.length > 1) {
      setSelectedVersion(versions[1].version);
    } else if (versions.length === 1) {
      setSelectedVersion(versions[0].version);
    } else {
      setSelectedVersion('');
    }
  }, [open, asset?.id, project?.id, initialTab]);

  useEffect(() => {
    if (versions.length === 0) return;
    const stillExists = versions.some((v) => v.version === selectedVersion);
    if (!stillExists) {
      setSelectedVersion(versions[1]?.version ?? versions[0].version);
    }
  }, [versions, selectedVersion]);

  useEffect(() => {
    if (!headerMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        headerMenusRef.current &&
        !headerMenusRef.current.contains(e.target as Node)
      ) {
        setHeaderMenu(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [headerMenu]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (headerMenu) setHeaderMenu(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, headerMenu]);

  const targetSnapshot =
    versions.find((v) => v.version === selectedVersion) ??
    versions[1] ??
    currentSnapshot;

  const isComparingCurrent =
    Boolean(currentSnapshot && targetSnapshot) &&
    currentSnapshot?.version === targetSnapshot?.version;

  const promptDiff = useMemo(() => {
    if (!currentSnapshot || !targetSnapshot) return [];
    return computeLineDiff(
      targetSnapshot.promptConfig,
      currentSnapshot.promptConfig
    );
  }, [currentSnapshot, targetSnapshot]);

  const promptDiffStats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const item of promptDiff) {
      if (item.type === 'added') added += 1;
      else if (item.type === 'removed') removed += 1;
    }
    return { added, removed };
  }, [promptDiff]);

  const mcpDiff = useMemo(() => {
    if (!currentSnapshot || !targetSnapshot) {
      return {
        connectorEntries: [] as Array<{ name: string; status: 'same' | 'added' | 'removed' }>,
        toolEntries: [] as Array<{
          name: string;
          status: 'same' | 'added' | 'removed' | 'changed';
          currentMode?: string;
          oldMode?: string;
          scope?: string;
        }>,
        endpointChanged: false,
        transportChanged: false,
      };
    }

    const oldConnectors = new Set(targetSnapshot.mcpConfig.connectors);
    const newConnectors = new Set(currentSnapshot.mcpConfig.connectors);
    const allConnectorNames = Array.from(
      new Set([...targetSnapshot.mcpConfig.connectors, ...currentSnapshot.mcpConfig.connectors])
    );

    const connectorEntries = allConnectorNames.map((name) => {
      const inOld = oldConnectors.has(name);
      const inNew = newConnectors.has(name);
      if (inOld && inNew) return { name, status: 'same' as const };
      if (!inOld && inNew) return { name, status: 'added' as const };
      return { name, status: 'removed' as const };
    });

    const oldToolMap = new Map(
      targetSnapshot.mcpConfig.tools.map((t) => [t.name, t] as const)
    );
    const newToolMap = new Map(
      currentSnapshot.mcpConfig.tools.map((t) => [t.name, t] as const)
    );
    const allToolNames = Array.from(
      new Set([
        ...targetSnapshot.mcpConfig.tools.map((t) => t.name),
        ...currentSnapshot.mcpConfig.tools.map((t) => t.name),
      ])
    );

    const toolEntries = allToolNames.map((name) => {
      const oldT = oldToolMap.get(name);
      const newT = newToolMap.get(name);
      if (oldT && !newT) {
        return {
          name,
          status: 'removed' as const,
          oldMode: oldT.accessMode,
          scope: oldT.scope,
        };
      }
      if (!oldT && newT) {
        return {
          name,
          status: 'added' as const,
          currentMode: newT.accessMode,
          scope: newT.scope,
        };
      }
      if (oldT && newT && oldT.accessMode !== newT.accessMode) {
        return {
          name,
          status: 'changed' as const,
          oldMode: oldT.accessMode,
          currentMode: newT.accessMode,
          scope: newT.scope ?? oldT.scope,
        };
      }
      return {
        name,
        status: 'same' as const,
        currentMode: newT?.accessMode ?? oldT?.accessMode,
        scope: newT?.scope ?? oldT?.scope,
      };
    });

    return {
      connectorEntries,
      toolEntries,
      endpointChanged:
        (targetSnapshot.mcpConfig.endpoint ?? '') !==
        (currentSnapshot.mcpConfig.endpoint ?? ''),
      transportChanged:
        (targetSnapshot.mcpConfig.transport ?? '') !==
        (currentSnapshot.mcpConfig.transport ?? ''),
    };
  }, [currentSnapshot, targetSnapshot]);

  if (!open || (!asset && !project)) return null;

  const handleRollback = () => {
    if (!targetSnapshot || isComparingCurrent) return;
    if (project && onRollbackProject) {
      onRollbackProject(project.id, targetSnapshot);
      setRollbackNotice(`已将当前助手回滚至 ${targetSnapshot.version}`);
    } else if (asset && onRollbackAsset) {
      onRollbackAsset(asset.id, targetSnapshot);
      setRollbackNotice(`已将当前资产回滚至 ${targetSnapshot.version}`);
    }
  };

  const titleName = project ? project.name : asset?.name ?? '';
  const currentVersionLabel = project
    ? project.version ?? 'v1.4.0'
    : asset?.version ?? 'v1.0.0';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/32 backdrop-blur-[4px] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[760px] h-[620px] max-h-[86vh] rounded-[20px] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.2)] border border-black/[0.06] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          ref={headerMenusRef}
          className="relative z-20 px-6 pt-5 pb-3.5 border-b border-[#F2F2F7] flex items-start justify-between gap-4 shrink-0"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <SquircleIcon
              glyph={project ? 'cpu' : asset!.icon}
              gradient={project ? ['#007AFF', '#0055D4'] : asset!.iconGradient}
              size="md"
              avatarInitials={asset?.avatarInitials}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <h3 className="text-[17px] font-bold text-[#1D1D1F] truncate">
                  {titleName}
                </h3>
                <span className="font-mono text-[11.5px] font-semibold px-2 py-0.5 rounded-[6px] bg-[#F2F2F7] text-[#3A3A3C] shrink-0">
                  {currentVersionLabel}
                </span>

                {asset?.accessMode &&
                  (asset.kind === 'skill' && onUpdateSkillMeta ? (
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setHeaderMenu((prev) =>
                            prev === 'access' ? null : 'access'
                          )
                        }
                        title="点击修改权限性质"
                        className={`text-[11px] font-semibold pl-2 pr-1.5 py-0.5 rounded-[6px] inline-flex items-center gap-0.5 transition-colors cursor-pointer whitespace-nowrap ${
                          asset.accessMode === 'write'
                            ? 'text-[#B45309] bg-[#FFFBEB] hover:bg-[#FEF3C7]'
                            : 'text-[#15803D] bg-[#F0FDF4] hover:bg-[#DCFCE7]'
                        }`}
                      >
                        <span>{ACCESS_MODE_META[asset.accessMode].shortLabel}</span>
                        <ChevronDown size={11} className="opacity-70" />
                      </button>

                      {headerMenu === 'access' && (
                        <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-[220px] rounded-[12px] bg-white border border-black/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.14)] py-1.5">
                          <div className="px-3 py-1 text-[10.5px] font-medium text-[#8E8E93]">
                            权限性质
                          </div>
                          {(['read', 'write'] as const).map((mode) => {
                            const selected = asset.accessMode === mode;
                            const currentGroup: SkillGroupKey =
                              asset.group === 'atomic' ||
                              asset.group === 'retrieval' ||
                              asset.group === 'action' ||
                              asset.group === 'workflow'
                                ? asset.group
                                : 'workflow';
                            return (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => {
                                  onUpdateSkillMeta(asset.id, {
                                    group: currentGroup,
                                    accessMode: mode,
                                  });
                                  setHeaderMenu(null);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-[#F5F7FA] flex items-start justify-between gap-2 transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-[12px] font-semibold text-[#1D1D1F]">
                                    {ACCESS_MODE_META[mode].shortLabel}
                                  </div>
                                  <div className="text-[10.5px] text-[#8E8E93] leading-snug">
                                    {ACCESS_MODE_META[mode].policyHint}
                                  </div>
                                </div>
                                {selected && (
                                  <Check
                                    size={13}
                                    className="text-[#007AFF] shrink-0 mt-0.5"
                                  />
                                )}
                              </button>
                            );
                          })}
                          <div className="my-1 border-t border-[#F2F2F7]" />
                          <button
                            type="button"
                            onClick={() => {
                              const suggestion = inferSkillClassification({
                                name: asset.name,
                                shortDesc: asset.shortDesc,
                                skillPrompt: asset.skillPrompt ?? '',
                              });
                              onUpdateSkillMeta(asset.id, {
                                group: suggestion.group,
                                accessMode: suggestion.accessMode,
                              });
                              setHeaderMenu(null);
                            }}
                            className="w-full px-3 py-1.5 text-left hover:bg-[#F5F7FF] text-[11.5px] font-medium text-[#4F46E5] inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Sparkles size={11.5} />
                            <span>按指令重新判定分类与权限</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-[6px] shrink-0 whitespace-nowrap ${
                        asset.accessMode === 'write'
                          ? 'text-[#B45309] bg-[#FFFBEB]'
                          : 'text-[#15803D] bg-[#F0FDF4]'
                      }`}
                    >
                      {ACCESS_MODE_META[asset.accessMode].shortLabel}
                    </span>
                  ))}
              </div>

              <div className="text-[12px] text-[#6E6E73] mt-0.5 flex items-center flex-wrap gap-x-1">
                {project ? (
                  <span>
                    主控助手 · 挂载 {project.mcpIds.length} 个连接器 ·{' '}
                    {project.skillIds.length} 项技能
                  </span>
                ) : (
                  <>
                    <span>
                      {asset!.publisher} · {KIND_LABELS[asset!.kind]}
                    </span>
                    {asset!.kind === 'skill' &&
                      (onUpdateSkillMeta ? (
                        <div className="relative inline-flex items-center">
                          <span className="mr-1">·</span>
                          <button
                            type="button"
                            onClick={() =>
                              setHeaderMenu((prev) =>
                                prev === 'group' ? null : 'group'
                              )
                            }
                            title="点击修改技能分类"
                            className="inline-flex items-center gap-0.5 rounded-[5px] px-1 py-0.5 -my-0.5 text-[#3A3A3C] hover:bg-[#F2F2F7] hover:text-[#1D1D1F] font-medium transition-colors cursor-pointer"
                          >
                            <span>
                              {asset!.group
                                ? ASSET_GROUP_LABELS[asset!.group]
                                : '复合工作流与认知类'}
                            </span>
                            <ChevronDown size={11} className="text-[#8E8E93]" />
                          </button>

                          {headerMenu === 'group' && (
                            <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-[240px] rounded-[12px] bg-white border border-black/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.14)] py-1.5">
                              <div className="px-3 py-1 text-[10.5px] font-medium text-[#8E8E93]">
                                技能分类
                              </div>
                              {SKILL_GROUPS.map((grp) => {
                                const selected = asset!.group === grp.id;
                                return (
                                  <button
                                    key={grp.id}
                                    type="button"
                                    onClick={() => {
                                      onUpdateSkillMeta(asset!.id, {
                                        group: grp.id,
                                        accessMode: asset!.accessMode ?? 'read',
                                      });
                                      setHeaderMenu(null);
                                    }}
                                    className="w-full px-3 py-1.5 text-left hover:bg-[#F5F7FA] flex items-start justify-between gap-2 transition-colors cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[12px] font-semibold text-[#1D1D1F]">
                                        {grp.label}
                                      </div>
                                      <div className="text-[10.5px] text-[#8E8E93] leading-snug line-clamp-1">
                                        {grp.desc}
                                      </div>
                                    </div>
                                    {selected && (
                                      <Check
                                        size={13}
                                        className="text-[#007AFF] shrink-0 mt-0.5"
                                      />
                                    )}
                                  </button>
                                );
                              })}
                              <div className="my-1 border-t border-[#F2F2F7]" />
                              <button
                                type="button"
                                onClick={() => {
                                  const suggestion = inferSkillClassification({
                                    name: asset!.name,
                                    shortDesc: asset!.shortDesc,
                                    skillPrompt: asset!.skillPrompt ?? '',
                                  });
                                  onUpdateSkillMeta(asset!.id, {
                                    group: suggestion.group,
                                    accessMode: suggestion.accessMode,
                                  });
                                  setHeaderMenu(null);
                                }}
                                className="w-full px-3 py-1.5 text-left hover:bg-[#F5F7FF] text-[11.5px] font-medium text-[#4F46E5] inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Sparkles size={11.5} />
                                <span>按指令重新判定分类与权限</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        asset!.group && (
                          <span>· {ASSET_GROUP_LABELS[asset!.group]}</span>
                        )
                      ))}
                    {isContributor && (
                      <span className="text-[#007AFF] font-medium">
                        · {asset!.isContributed ? '我贡献的资产' : '我获取的资产'}
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭资产详情"
            className="w-7 h-7 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>

        {/* View Switch Tabs: 概览 | 版本历史 */}
        <div className="px-6 border-b border-[#E5E5EA] bg-[#FAFAFC] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-5" role="tablist" aria-label="资产详情视图">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'overview'}
              onClick={() => setActiveTab('overview')}
              className={`py-2.5 text-[13px] inline-flex items-center gap-1.5 relative transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'overview'
                  ? 'text-[#1D1D1F] font-semibold'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] font-medium'
              }`}
            >
              <FileText size={13.5} />
              <span>概览</span>
              {activeTab === 'overview' && (
                <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#007AFF]" />
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className={`py-2.5 text-[13px] inline-flex items-center gap-1.5 relative transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'history'
                  ? 'text-[#1D1D1F] font-semibold'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] font-medium'
              }`}
            >
              <History size={13.5} />
              <span>版本历史</span>
              <span className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
                ({versions.length})
              </span>
              {activeTab === 'history' && (
                <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#007AFF]" />
              )}
            </button>
          </div>

          {activeTab === 'history' && (
            <span className="hidden sm:inline text-[11.5px] text-[#6E6E73]">
              对比当前版本与历史版本在 Prompt 与 MCP 配置上的差异
            </span>
          )}
        </div>

        {/* Body Content */}
        {activeTab === 'overview' ? (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Key Eval Metrics Row */}
            <div className="grid grid-cols-3 divide-x divide-[#E5E5EA] py-3 rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] text-center">
              <div>
                <div className="text-[11px] text-[#8E8E93]">
                  {project ? '基准通过率' : '官方评测通过率'}
                </div>
                <div className="mt-0.5 text-[16px] font-bold text-[#16A34A] tabular-nums">
                  {project ? currentSnapshot?.evalPassRate ?? '98.4%' : asset!.evalPassRate}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#8E8E93]">平均响应耗时</div>
                <div className="mt-0.5 text-[16px] font-bold text-[#1D1D1F] tabular-nums">
                  {project
                    ? `${currentSnapshot?.avgLatencyMs ?? 820}ms`
                    : `${asset!.avgLatencyMs}ms`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#8E8E93]">
                  {project ? '挂载能力数' : '累计挂载'}
                </div>
                <div className="mt-0.5 text-[16px] font-bold text-[#1D1D1F] tabular-nums">
                  {project
                    ? `${project.mcpIds.length + project.skillIds.length}`
                    : asset!.installCount}
                </div>
              </div>
            </div>

            {asset && (
              <p className="text-[13.5px] text-[#3A3A3C] leading-relaxed">
                {asset.longDesc}
              </p>
            )}

            {asset?.accessMode && (
              <div className="rounded-[10px] bg-[#F6F6F8] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px]">
                <span className="text-[#6E6E73] shrink-0">权限策略</span>
                <span className="text-[#1D1D1F] text-right">
                  <span
                    className={`font-semibold ${
                      asset.accessMode === 'write'
                        ? 'text-[#B45309]'
                        : 'text-[#15803D]'
                    }`}
                  >
                    {ACCESS_MODE_META[asset.accessMode].shortLabel}
                  </span>
                  {' · '}
                  <span className="text-[#6E6E73]">
                    {ACCESS_MODE_META[asset.accessMode].policyHint}
                  </span>
                </span>
              </div>
            )}

            {asset?.mcpEndpoint && isContributor && (
              <div className="rounded-[10px] bg-[#F6F6F8] px-3.5 py-2.5 flex items-center justify-between gap-3 text-[12px]">
                <span className="text-[#6E6E73] shrink-0">接口地址</span>
                <code className="font-mono text-[#1D1D1F] truncate">
                  {asset.mcpEndpoint}
                </code>
              </div>
            )}

            {/* Prompt Preview if Skill or Project */}
            {(project?.systemPrompt || asset?.skillPrompt) && (
              <div className="rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold text-[#1D1D1F]">
                    当前 Prompt 指令内容
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="text-[#007AFF] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <GitCompare size={12} />
                    <span>查看版本差异</span>
                  </button>
                </div>
                <div className="rounded-[9px] bg-white border border-[#E5E7EB] p-3 max-h-[190px] overflow-y-auto">
                  <RichPromptViewer
                    content={project ? project.systemPrompt : asset?.skillPrompt ?? ''}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-[#F2F2F7]">
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className="text-[12px] font-mono text-[#007AFF] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
              >
                <History size={12.5} />
                <span>{currentVersionLabel} · 查看历史版本</span>
              </button>
              <div onClick={onClose}>{footerActions}</div>
            </div>
          </div>
        ) : (
          /* VERSION HISTORY & DIFF VIEW */
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Left Version Timeline */}
            <div className="md:w-[230px] md:border-r border-b md:border-b-0 border-[#E5E7EB] bg-[#FAFAFC] p-3 space-y-1.5 overflow-y-auto shrink-0">
              <div className="px-2 py-1 text-[11px] font-semibold text-[#8E8E93] uppercase tracking-wide">
                版本时间线
              </div>
              {versions.map((ver, idx) => {
                const isCurrent = idx === 0;
                const isSelected = targetSnapshot?.version === ver.version;
                return (
                  <button
                    key={`${ver.version}-${idx}`}
                    type="button"
                    onClick={() => {
                      setSelectedVersion(ver.version);
                      setRollbackNotice(null);
                    }}
                    className={`w-full text-left p-2.5 rounded-[10px] border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white border-[#007AFF] shadow-xs'
                        : 'bg-transparent border-transparent hover:bg-white/80 hover:border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[12.5px] font-bold text-[#1D1D1F]">
                        {ver.version}
                      </span>
                      {isCurrent ? (
                        <span className="text-[10.5px] font-semibold px-1.5 py-0.5 rounded-[5px] bg-[#ECFDF5] text-[#15803D] whitespace-nowrap">
                          当前版本
                        </span>
                      ) : (
                        <span className="text-[10.5px] text-[#8E8E93] tabular-nums whitespace-nowrap">
                          {ver.evalPassRate ?? ''}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-[#8E8E93]">
                      <Clock size={10.5} className="shrink-0" />
                      <span className="truncate">{ver.date}</span>
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#4B5563] line-clamp-2 leading-snug">
                      {ver.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Right Comparison Panel */}
            <div className="flex-1 min-w-0 p-5 overflow-y-auto space-y-4 bg-white">
              {rollbackNotice && (
                <div className="rounded-[10px] bg-[#ECFDF5] border border-[#A7F3D0] px-3.5 py-2.5 flex items-center gap-2 text-[12.5px] text-[#065F46] font-medium">
                  <CheckCircle2 size={15} className="text-[#059669] shrink-0" />
                  <span>{rollbackNotice}</span>
                </div>
              )}

              {/* Comparison Banner + One-Click Rollback CTA */}
              {currentSnapshot && targetSnapshot && (
                <div className="rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#1D1D1F] flex-wrap">
                      <GitCompare size={14} className="text-[#007AFF] shrink-0" />
                      {isComparingCurrent ? (
                        <span>
                          当前版本{' '}
                          <code className="font-mono text-[#007AFF]">
                            {currentSnapshot.version}
                          </code>
                        </span>
                      ) : (
                        <>
                          <span>历史版本</span>
                          <code className="font-mono px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                            {targetSnapshot.version}
                          </code>
                          <span className="text-[#8E8E93]">vs</span>
                          <span>当前版本</span>
                          <code className="font-mono px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#007AFF] border border-[#BFDBFE]">
                            {currentSnapshot.version}
                          </code>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-[11.5px] text-[#6E6E73] truncate">
                      {targetSnapshot.author} · {targetSnapshot.summary}
                    </p>
                  </div>

                  {!isComparingCurrent && (
                    <button
                      type="button"
                      onClick={handleRollback}
                      className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <RotateCcw size={12.5} />
                      <span>一键回滚至此版本</span>
                    </button>
                  )}
                </div>
              )}

              {/* 1. Prompt Config Diff Section */}
              {currentSnapshot && targetSnapshot && (
                <section className="rounded-[12px] border border-[#E5E7EB] overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-[#E5E7EB] bg-[#F8F9FB] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FileText size={13.5} className="text-[#4F46E5]" />
                      <span className="text-[12.5px] font-semibold text-[#1D1D1F]">
                        Prompt 配置对比
                      </span>
                      {!isComparingCurrent && (
                        <span className="font-mono text-[11px] tabular-nums flex items-center gap-1.5">
                          <span className="text-[#DC2626]">
                            -{promptDiffStats.removed}
                          </span>
                          <span className="text-[#16A34A]">
                            +{promptDiffStats.added}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[7px] bg-[#ECEEF2]">
                      <button
                        type="button"
                        onClick={() => setPromptViewMode('diff')}
                        className={`px-2 py-0.5 rounded-[5px] text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                          promptViewMode === 'diff'
                            ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        差异对比
                      </button>
                      <button
                        type="button"
                        onClick={() => setPromptViewMode('rendered')}
                        className={`px-2 py-0.5 rounded-[5px] text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                          promptViewMode === 'rendered'
                            ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        历史版本预览
                      </button>
                    </div>
                  </div>

                  {promptViewMode === 'diff' ? (
                    <div className="bg-white divide-y divide-[#F5F5F7] font-mono text-[11.5px] max-h-[210px] overflow-y-auto">
                      {promptDiff.map((line, i) => (
                        <div
                          key={i}
                          className={`px-3.5 py-1 flex items-start gap-2.5 leading-relaxed ${
                            line.type === 'removed'
                              ? 'bg-[#FEF2F2] text-[#991B1B]'
                              : line.type === 'added'
                              ? 'bg-[#F0FDF4] text-[#166534]'
                              : 'text-[#3A3A3C]'
                          }`}
                        >
                          <span className="w-3 shrink-0 select-none font-bold opacity-75">
                            {line.type === 'removed'
                              ? '-'
                              : line.type === 'added'
                              ? '+'
                              : ' '}
                          </span>
                          <span className="min-w-0 flex-1 break-words whitespace-pre-wrap">
                            {line.text || ' '}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-3.5 bg-white max-h-[210px] overflow-y-auto">
                      <RichPromptViewer content={targetSnapshot.promptConfig} />
                    </div>
                  )}
                </section>
              )}

              {/* 2. MCP Config Diff Section */}
              {currentSnapshot && targetSnapshot && (
                <section className="rounded-[12px] border border-[#E5E7EB] overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-[#E5E7EB] bg-[#F8F9FB] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Plug size={13.5} className="text-[#059669]" />
                      <span className="text-[12.5px] font-semibold text-[#1D1D1F]">
                        MCP 配置对比
                      </span>
                    </div>
                    <span className="text-[11px] text-[#6E6E73]">
                      连接器、接口地址与 Tool 作用域边界
                    </span>
                  </div>

                  <div className="p-3.5 space-y-3 bg-white text-[12px]">
                    {/* Endpoint & Transport Diff */}
                    {(currentSnapshot.mcpConfig.endpoint ||
                      targetSnapshot.mcpConfig.endpoint) && (
                      <div className="rounded-[9px] bg-[#FAFAFC] border border-[#E5E7EB] p-2.5 space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#6E6E73]">
                          服务接入地址与协议
                        </div>
                        {mcpDiff.endpointChanged || mcpDiff.transportChanged ? (
                          <div className="space-y-1 font-mono text-[11.5px]">
                            <div className="px-2 py-1 rounded bg-[#FEF2F2] text-[#991B1B] truncate">
                              - {targetSnapshot.mcpConfig.transport ?? 'streamable-http'} ·{' '}
                              {targetSnapshot.mcpConfig.endpoint ?? '未配置'}
                            </div>
                            <div className="px-2 py-1 rounded bg-[#F0FDF4] text-[#166534] truncate">
                              + {currentSnapshot.mcpConfig.transport ?? 'streamable-http'} ·{' '}
                              {currentSnapshot.mcpConfig.endpoint ?? '未配置'}
                            </div>
                          </div>
                        ) : (
                          <div className="font-mono text-[11.5px] text-[#1D1D1F] truncate">
                            {currentSnapshot.mcpConfig.transport ?? 'streamable-http'} ·{' '}
                            {currentSnapshot.mcpConfig.endpoint}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Bound MCP Connectors Diff */}
                    {mcpDiff.connectorEntries.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-[#6E6E73] mb-1.5">
                          关联 MCP 连接器
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {mcpDiff.connectorEntries.map((item) => (
                            <span
                              key={item.name}
                              className={`h-6 px-2.5 rounded-[7px] text-[11.5px] font-medium inline-flex items-center gap-1 border ${
                                item.status === 'added'
                                  ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]'
                                  : item.status === 'removed'
                                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C] line-through'
                                  : 'bg-[#FAFAFC] border-[#E5E7EB] text-[#3A3A3C]'
                              }`}
                            >
                              {item.status === 'added' && <span>+</span>}
                              {item.status === 'removed' && <span>-</span>}
                              <span>{item.name}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* MCP Tools & Scopes Diff */}
                    {mcpDiff.toolEntries.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-[#6E6E73] mb-1.5">
                          暴露 / 授权的 MCP Tools
                        </div>
                        <div className="rounded-[9px] border border-[#E5E7EB] divide-y divide-[#F2F2F7] overflow-hidden">
                          {mcpDiff.toolEntries.map((tool) => (
                            <div
                              key={tool.name}
                              className={`px-3 py-2 flex items-center justify-between gap-2 text-[11.5px] ${
                                tool.status === 'added'
                                  ? 'bg-[#F0FDF4]/70'
                                  : tool.status === 'removed'
                                  ? 'bg-[#FEF2F2]/70'
                                  : tool.status === 'changed'
                                  ? 'bg-[#FFFBEB]/70'
                                  : 'bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`font-mono font-bold w-3 shrink-0 ${
                                    tool.status === 'added'
                                      ? 'text-[#16A34A]'
                                      : tool.status === 'removed'
                                      ? 'text-[#DC2626]'
                                      : tool.status === 'changed'
                                      ? 'text-[#D97706]'
                                      : 'text-[#9CA3AF]'
                                  }`}
                                >
                                  {tool.status === 'added'
                                    ? '+'
                                    : tool.status === 'removed'
                                    ? '-'
                                    : tool.status === 'changed'
                                    ? '~'
                                    : '·'}
                                </span>
                                <code
                                  className={`font-mono truncate ${
                                    tool.status === 'removed'
                                      ? 'line-through text-[#991B1B]'
                                      : 'text-[#1D1D1F]'
                                  }`}
                                >
                                  {tool.name}
                                </code>
                                {tool.scope && (
                                  <span className="hidden sm:inline font-mono text-[10.5px] text-[#8E8E93] truncate">
                                    {tool.scope}
                                  </span>
                                )}
                              </div>

                              <span className="inline-flex items-center gap-1 shrink-0 whitespace-nowrap font-medium">
                                <ShieldCheck
                                  size={11.5}
                                  className={
                                    tool.status === 'removed'
                                      ? 'text-[#DC2626]'
                                      : tool.currentMode === 'write'
                                      ? 'text-[#D97706]'
                                      : 'text-[#16A34A]'
                                  }
                                />
                                {tool.status === 'added' ? (
                                  <span className="text-[#15803D]">
                                    当前新增 ·{' '}
                                    {tool.currentMode === 'write' ? '写入' : '只读'}
                                  </span>
                                ) : tool.status === 'removed' ? (
                                  <span className="text-[#B91C1C]">
                                    历史包含 ·{' '}
                                    {tool.oldMode === 'write' ? '写入' : '只读'}
                                  </span>
                                ) : tool.status === 'changed' ? (
                                  <span className="text-[#B45309]">
                                    {tool.oldMode === 'write' ? '写入' : '只读'} →{' '}
                                    {tool.currentMode === 'write' ? '写入' : '只读'}
                                  </span>
                                ) : (
                                  <span className="text-[#6E6E73]">
                                    {tool.currentMode === 'write' ? '写入' : '只读'}
                                  </span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
