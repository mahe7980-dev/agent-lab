import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudDownload,
  FlaskConical,
  Hammer,
  Loader2,
  Play,
  Plug,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AccessPermissionMode,
  AgentProject,
  AssetGroupKey,
  AssetItem,
  AssetKind,
  AssetVersionSnapshot,
  BenchmarkEvalCase,
  FeedbackItem,
  LabVersion,
  LlmProviderCredential,
  PendingUpdateEval,
  SceneTemplate,
  SidebarCategory,
  SkillGroupKey,
  TraceJumpTarget,
  UiFoundationConfig,
  UserRole,
} from '../types';
import { SquircleIcon } from './SquircleIcon';
import { UpdateEval } from './UpdateEval';
import { UiFoundationModal } from './UiFoundationModal';
import { UiProtocolDocView } from './UiProtocolDocView';
import { FeedbackPoolView } from './FeedbackPoolView';
import { FeedbackReviewModal } from './FeedbackReviewModal';
import { AssetDetailModal } from './AssetDetailModal';
import { SettingsView } from './SettingsView';
import { BestPracticeLibrary } from './BestPracticeLibrary';
import {
  ACCESS_MODE_META,
  ASSET_GROUP_LABELS,
  BEST_PRACTICE_SCENARIOS,
  resolveEffectiveModel,
  SKILL_GROUPS,
} from '../data/mockData';
import {
  FullstackDevIllustration,
  MarketResearchIllustration,
} from './EditorialIllustrations';

interface StoreViewProps {
  activeCategory: SidebarCategory;
  userRole: UserRole;
  labVersion?: LabVersion;
  onChangeRole: (role: UserRole) => void;
  assets: AssetItem[];
  projects: AgentProject[];
  activeProject: AgentProject;
  allTemplates: SceneTemplate[];
  editorialTemplates: SceneTemplate[];
  pendingUpdates: PendingUpdateEval[];
  loadingAssetIds: Record<string, boolean>;
  onGetAsset: (assetId: string) => void;
  onReactivateAsset: (assetId: string) => void;
  onDebugAsset: (assetId: string) => void;
  onOpenTemplateInBuilder: (template: SceneTemplate) => void;
  onTryTemplate: (template: SceneTemplate) => void;
  onOpenCreateAgent: () => void;
  onOpenCreateSkill: () => void;
  onOpenCreateConnector: () => void;
  onMergeUpdate: (assetId: string) => void;
  onJumpToTrace: (target: TraceJumpTarget) => void;
  onSelectProject: (projectId: string) => void;
  onConfigureProject: (project: AgentProject) => void;
  onDebugProject: (project: AgentProject) => void;
  uiFoundation: UiFoundationConfig;
  onUpdateUiFoundation: (next: UiFoundationConfig) => void;
  feedbackItems: FeedbackItem[];
  evalBenchmarks: BenchmarkEvalCase[];
  onResolveFeedbackToPatch: (payload: {
    feedbackId: string;
    targetSkillId: string;
    rulePatch: string;
    expectedCorrection: string;
  }) => void;
  onResolveFeedbackToEval: (payload: {
    feedbackId: string;
    targetSkillId: string;
    caseName: string;
    expectedBehavior: string;
  }) => void;
  onRollbackAssetVersion: (assetId: string, snapshot: AssetVersionSnapshot) => void;
  onRollbackProjectVersion: (projectId: string, snapshot: AssetVersionSnapshot) => void;
  onUpdateSkillMeta?: (
    assetId: string,
    updates: { group: SkillGroupKey; accessMode: AccessPermissionMode }
  ) => void;
  modelCredentials: LlmProviderCredential[];
  onSaveModelCredential: (cred: LlmProviderCredential) => void;
  onAddModelCredential: (cred: LlmProviderCredential) => void;
  onDeleteModelCredential: (id: string) => void;
  onSetDefaultModelCredential: (id: string) => void;
  onTestModelCredential: (id: string) => void;
  testingModelId: string | null;
}

const CONSUMER_CATEGORY_TITLES: Record<SidebarCategory, string> = {
  explore: '探索',
  assistants: '助手',
  skills: '技能',
  connectors: '连接器',
  'llm-credentials': '大模型凭证',
  feedback: '反馈纠偏池',
  ui: 'UI 组件',
  runtime: '稳定内核',
};

const CONTRIBUTOR_CATEGORY_TITLES: Record<SidebarCategory, string> = {
  explore: 'Agent Lab',
  assistants: '助手',
  skills: '技能',
  connectors: '连接器',
  'llm-credentials': '大模型凭证',
  feedback: '反馈纠偏池',
  ui: 'UI 组件',
  runtime: '稳定内核',
};

type OwnershipFilter = 'all' | 'contributed' | 'acquired';

interface QuickEvalResult {
  passRate: string;
  avgLatencyMs: number;
  avgTokens: number;
  cases: Array<{
    id: string;
    name: string;
    latencyMs: number;
    tokens: number;
    passed: boolean;
  }>;
}

function buildQuickEvalResult(asset: AssetItem): QuickEvalResult {
  const baseLatency = Math.max(40, asset.avgLatencyMs);
  const baseTokens = asset.kind === 'ui' ? 420 : asset.kind === 'runtime' ? 980 : 1840;
  return {
    passRate: asset.evalPassRate,
    avgLatencyMs: baseLatency,
    avgTokens: baseTokens,
    cases: [
      {
        id: 'BM-01',
        name: `${asset.name} 标准输入契约与参数校验`,
        latencyMs: Math.round(baseLatency * 0.92),
        tokens: Math.round(baseTokens * 0.88),
        passed: true,
      },
      {
        id: 'BM-02',
        name: '高并发多轮上下文一致性测试',
        latencyMs: Math.round(baseLatency * 1.08),
        tokens: Math.round(baseTokens * 1.06),
        passed: true,
      },
      {
        id: 'BM-03',
        name: '空值与异常边界优雅降级校验',
        latencyMs: Math.round(baseLatency * 0.86),
        tokens: Math.round(baseTokens * 0.82),
        passed: true,
      },
      {
        id: 'BM-04',
        name: '沙盒权限隔离与零敏感信息泄露检查',
        latencyMs: Math.round(baseLatency * 1.04),
        tokens: Math.round(baseTokens * 0.96),
        passed: true,
      },
      {
        id: 'BM-05',
        name: '端到端链路延迟与输出结构稳定性',
        latencyMs: Math.round(baseLatency * 1.1),
        tokens: Math.round(baseTokens * 1.12),
        passed: true,
      },
    ],
  };
}

export const StoreView: React.FC<StoreViewProps> = ({
  activeCategory,
  userRole,
  labVersion = 'vision',
  onChangeRole,
  assets,
  projects,
  activeProject,
  allTemplates,
  editorialTemplates,
  pendingUpdates,
  loadingAssetIds,
  onGetAsset,
  onReactivateAsset,
  onDebugAsset,
  onOpenTemplateInBuilder,
  onTryTemplate,
  onOpenCreateAgent,
  onOpenCreateSkill,
  onOpenCreateConnector,
  onMergeUpdate,
  onJumpToTrace,
  onConfigureProject,
  onDebugProject,
  uiFoundation,
  onUpdateUiFoundation,
  feedbackItems,
  evalBenchmarks,
  onResolveFeedbackToPatch,
  onResolveFeedbackToEval,
  onRollbackAssetVersion,
  onRollbackProjectVersion,
  onUpdateSkillMeta,
  modelCredentials,
  onSaveModelCredential,
  onAddModelCredential,
  onDeleteModelCredential,
  onSetDefaultModelCredential,
  onTestModelCredential,
  testingModelId,
}) => {
  const [inspectTarget, setInspectTarget] = useState<{
    kind: 'asset' | 'project';
    id: string;
    initialTab: 'overview' | 'history';
  } | null>(null);
  const [reviewingFeedback, setReviewingFeedback] = useState<FeedbackItem | null>(null);
  const [foundationModalOpen, setFoundationModalOpen] = useState(false);
  const [uiSubTab, setUiSubTab] = useState<'components' | 'protocol'>('components');
  const [kindFilter, setKindFilter] = useState<AssetKind | 'all'>('all');
  const [groupFilter, setGroupFilter] = useState<AssetGroupKey | 'all'>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [focusedEvalAssetId, setFocusedEvalAssetId] = useState<string | null>(null);

  // Quick Benchmark Eval Modal state (for up-to-date assets without pending updates)
  const [quickEvalAsset, setQuickEvalAsset] = useState<AssetItem | null>(null);
  const [quickEvalRunning, setQuickEvalRunning] = useState(false);
  const [quickEvalResult, setQuickEvalResult] = useState<QuickEvalResult | null>(null);

  const [createMenuOpen, setCreateMenuOpen] = useState(false);
  const createMenuRef = useRef<HTMLDivElement | null>(null);
  const evalSectionRef = useRef<HTMLDivElement | null>(null);

  const isContributor = userRole === 'contributor';
  const isPhase1Lab = isContributor && labVersion === 'phase1';

  useEffect(() => {
    setOwnershipFilter('all');
    setGroupFilter('all');
    setFocusedEvalAssetId(null);
    setCreateMenuOpen(false);
    if (activeCategory !== 'ui') {
      setUiSubTab('components');
    }
  }, [activeCategory, userRole, labVersion]);

  useEffect(() => {
    if (!createMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        createMenuRef.current &&
        !createMenuRef.current.contains(e.target as Node)
      ) {
        setCreateMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [createMenuOpen]);

  const scenarioAssistants = useMemo(
    () => allTemplates.filter((t) => t.id !== 'tpl-blank'),
    [allTemplates]
  );

  // Assets visible in current category BEFORE ownership filter (for accurate counts in Contributor mode)
  const categoryScopedAssets = useMemo(() => {
    return assets.filter((asset) => {
      // In Contributor view, strictly keep only Contributed or Acquired (installed/update/cloud) assets
      if (isContributor) {
        const isOwnedOrAcquired =
          Boolean(asset.isContributed) || asset.status !== 'available';
        if (!isOwnedOrAcquired) return false;
      }

      // In Phase 1 Lab MVP, focus strictly on core skills & MCP connectors (defer ecosystem subagents, UI & multi-runtime)
      if (isPhase1Lab && asset.kind !== 'skill' && asset.kind !== 'mcp') {
        return false;
      }

      if (activeCategory === 'feedback' || activeCategory === 'llm-credentials') return false;

      if (activeCategory !== 'explore') {
        if (!asset.categories.includes(activeCategory)) return false;
      }

      if (!isContributor && kindFilter !== 'all' && activeCategory === 'explore') {
        if (asset.kind !== kindFilter) return false;
      }

      return true;
    });
  }, [assets, activeCategory, kindFilter, isContributor, isPhase1Lab]);

  const contributedCount = useMemo(
    () => categoryScopedAssets.filter((a) => Boolean(a.isContributed)).length,
    [categoryScopedAssets]
  );

  const acquiredCount = useMemo(
    () => categoryScopedAssets.filter((a) => !a.isContributed).length,
    [categoryScopedAssets]
  );

  const ownershipScopedAssets = useMemo(() => {
    if (!isContributor || isPhase1Lab || ownershipFilter === 'all') return categoryScopedAssets;
    if (ownershipFilter === 'contributed') {
      return categoryScopedAssets.filter((a) => Boolean(a.isContributed));
    }
    return categoryScopedAssets.filter((a) => !a.isContributed);
  }, [categoryScopedAssets, isContributor, isPhase1Lab, ownershipFilter]);

  const activeGroupCatalog = useMemo(() => {
    if (activeCategory === 'skills') return SKILL_GROUPS;
    return null;
  }, [activeCategory]);

  const filteredAssets = useMemo(() => {
    if (!activeGroupCatalog || groupFilter === 'all') return ownershipScopedAssets;
    return ownershipScopedAssets.filter((a) => a.group === groupFilter);
  }, [ownershipScopedAssets, activeGroupCatalog, groupFilter]);

  // Pending regression evaluations scoped to the active Agent Store category
  const scopedPendingUpdates = useMemo(() => {
    if (!isContributor || activeCategory === 'feedback' || activeCategory === 'llm-credentials') return [];
    return pendingUpdates.filter((u) => {
      const asset = assets.find((a) => a.id === u.assetId);
      if (!asset) return false;
      if (isPhase1Lab && asset.kind !== 'skill' && asset.kind !== 'mcp') {
        return false;
      }
      if (activeCategory === 'explore') return true;
      return asset.categories.includes(activeCategory);
    });
  }, [isContributor, isPhase1Lab, pendingUpdates, assets, activeCategory]);

  const pendingUpdateAssetIdSet = useMemo(
    () => new Set(pendingUpdates.map((u) => u.assetId)),
    [pendingUpdates]
  );

  const handleOpenAssetEval = (asset: AssetItem) => {
    const hasRegressionEval = scopedPendingUpdates.some((u) => u.assetId === asset.id);
    if (hasRegressionEval) {
      setFocusedEvalAssetId(asset.id);
      window.setTimeout(() => {
        evalSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }

    // Open Quick Benchmark Eval Modal for assets without a pending update
    setQuickEvalAsset(asset);
    setQuickEvalResult(null);
    setQuickEvalRunning(true);
    window.setTimeout(() => {
      setQuickEvalRunning(false);
      setQuickEvalResult(buildQuickEvalResult(asset));
    }, 650);
  };

  const renderConsumerActionPill = (asset: AssetItem) => {
    const isLoading = Boolean(loadingAssetIds[asset.id]);
    if (isLoading) {
      return (
        <button
          type="button"
          disabled
          className="h-[28px] min-w-[64px] px-3.5 rounded-full bg-[#F2F2F7] text-[#007AFF] text-[12.5px] font-semibold inline-flex items-center justify-center shrink-0"
        >
          <Loader2 size={13} className="animate-spin" />
        </button>
      );
    }

    switch (asset.status) {
      case 'available':
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onGetAsset(asset.id);
            }}
            className="h-[28px] min-w-[64px] px-4 rounded-full bg-[#F2F2F7] hover:bg-[#007AFF] text-[#007AFF] hover:text-white text-[12.5px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            获取
          </button>
        );
      case 'installed':
      case 'update':
        return (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDebugAsset(asset.id);
            }}
            className="h-[28px] min-w-[64px] px-4 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#007AFF] text-[12.5px] font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            使用
          </button>
        );
      case 'cloud':
        return (
          <button
            type="button"
            title="从云端重新激活此资产"
            onClick={(e) => {
              e.stopPropagation();
              onReactivateAsset(asset.id);
            }}
            className="h-[28px] w-[42px] rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#007AFF] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label={`重新激活 ${asset.name}`}
          >
            <CloudDownload size={15} strokeWidth={2.2} />
          </button>
        );
    }
  };

  const renderContributorActions = (asset: AssetItem) => {
    const isLoading = Boolean(loadingAssetIds[asset.id]);
    if (isLoading) {
      return (
        <button
          type="button"
          disabled
          className="h-[28px] min-w-[64px] px-3.5 rounded-full bg-[#F2F2F7] text-[#007AFF] text-[12.5px] font-semibold inline-flex items-center justify-center shrink-0"
        >
          <Loader2 size={13} className="animate-spin" />
        </button>
      );
    }

    if (asset.status === 'cloud') {
      return (
        <button
          type="button"
          title="从云端同步激活后即可调试与测评"
          onClick={(e) => {
            e.stopPropagation();
            onReactivateAsset(asset.id);
          }}
          className="h-[28px] px-3.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#007AFF] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <CloudDownload size={13} strokeWidth={2.2} />
          <span>激活</span>
        </button>
      );
    }

    const hasPendingEval =
      asset.status === 'update' && pendingUpdateAssetIdSet.has(asset.id);

    return (
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onDebugAsset(asset.id);
          }}
          className="h-[28px] px-3 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          调试
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleOpenAssetEval(asset);
          }}
          className={`h-[28px] px-3 rounded-full text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            hasPendingEval
              ? 'bg-[#EFF6FF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white'
              : 'bg-[#F2F2F7] hover:bg-[#007AFF] text-[#007AFF] hover:text-white'
          }`}
        >
          {hasPendingEval ? '回归测评' : '测评'}
        </button>
      </div>
    );
  };

  const renderAssetRow = (asset: AssetItem) => {
    return (
      <div
        key={asset.id}
        onClick={() =>
          setInspectTarget({ kind: 'asset', id: asset.id, initialTab: 'overview' })
        }
        className="group py-3 border-b border-[#E5E5EA]/75 flex items-center gap-3.5 cursor-pointer hover:bg-[#FAFAFC] -mx-2 px-2 rounded-[12px] transition-colors"
      >
        <SquircleIcon
          glyph={asset.icon}
          gradient={asset.iconGradient}
          size="md"
          avatarInitials={asset.avatarInitials}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <h3 className="text-[14.5px] font-semibold text-[#1D1D1F] truncate group-hover:text-[#007AFF] transition-colors">
              {asset.name}
            </h3>
            {isContributor && asset.latestVersion && asset.status === 'update' && (
              <span className="text-[11px] font-mono text-[#007AFF] shrink-0">
                {asset.latestVersion}
              </span>
            )}
          </div>
          <p className="text-[12.5px] text-[#6E6E73] truncate mt-0.5">
            {asset.shortDesc}
          </p>
        </div>

        {isContributor
          ? renderContributorActions(asset)
          : renderConsumerActionPill(asset)}
      </div>
    );
  };

  const titleDict = isContributor
    ? CONTRIBUTOR_CATEGORY_TITLES
    : CONSUMER_CATEGORY_TITLES;

  const pageTitle = titleDict[activeCategory];

  const showContributorProjects =
    isContributor &&
    (activeCategory === 'explore' || activeCategory === 'assistants');

  return (
    <main className="flex-1 min-w-0 min-h-screen bg-white">
      <div className="max-w-[1200px] mx-auto px-8 lg:px-10 pb-16">
        {/* Top Sticky macOS Header */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md pt-6 pb-4 border-b border-[#E5E5EA] flex items-center justify-between gap-6">
          <div className="min-w-0 flex items-baseline gap-2.5">
            <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#1D1D1F] leading-tight truncate">
              {pageTitle}
            </h1>
          </div>

          {isContributor &&
            activeCategory !== 'feedback' &&
            activeCategory !== 'llm-credentials' && (
            <div className="flex items-center gap-2 shrink-0">
              {activeCategory === 'assistants' ? (
                <button
                  type="button"
                  onClick={onOpenCreateAgent}
                  className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,122,255,0.28)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus size={14} strokeWidth={2.3} />
                  <span>新建助手</span>
                </button>
              ) : activeCategory === 'skills' ? (
                <button
                  type="button"
                  onClick={onOpenCreateSkill}
                  className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,122,255,0.28)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus size={14} strokeWidth={2.3} />
                  <span>新建技能</span>
                </button>
              ) : activeCategory === 'connectors' ? (
                <button
                  type="button"
                  onClick={onOpenCreateConnector}
                  className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,122,255,0.28)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus size={14} strokeWidth={2.3} />
                  <span>新建连接器</span>
                </button>
              ) : (
                <div className="relative" ref={createMenuRef}>
                  <button
                    type="button"
                    onClick={() => setCreateMenuOpen((v) => !v)}
                    className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,122,255,0.28)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus size={14} strokeWidth={2.3} />
                    <span>新建</span>
                    <ChevronDown size={13} className="text-white/85" />
                  </button>

                  {createMenuOpen && (
                    <div className="absolute right-0 mt-2 w-[240px] rounded-[14px] bg-white shadow-[0_14px_38px_rgba(0,0,0,0.14)] border border-black/[0.08] py-1.5 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setCreateMenuOpen(false);
                          onOpenCreateAgent();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#F5F7FA] flex items-start gap-2.5 transition-colors cursor-pointer"
                      >
                        <Bot size={15} className="text-[#007AFF] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#1D1D1F]">
                            新建助手
                          </div>
                          <div className="text-[11px] text-[#6E6E73] mt-0.5">
                            编排模型、流程状态机与能力挂载
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCreateMenuOpen(false);
                          onOpenCreateSkill();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#F5F7FA] flex items-start gap-2.5 transition-colors cursor-pointer"
                      >
                        <BookOpen size={15} className="text-[#4F46E5] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#1D1D1F]">
                            新建技能
                          </div>
                          <div className="text-[11px] text-[#6E6E73] mt-0.5">
                            编写可复用的 SKILL.md 业务规则
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setCreateMenuOpen(false);
                          onOpenCreateConnector();
                        }}
                        className="w-full px-3.5 py-2.5 text-left hover:bg-[#F5F7FA] flex items-start gap-2.5 transition-colors cursor-pointer"
                      >
                        <Plug size={15} className="text-[#059669] shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[#1D1D1F]">
                            新建连接器
                          </div>
                          <div className="text-[11px] text-[#6E6E73] mt-0.5">
                            接入 MCP 服务、鉴权与动作契约
                          </div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </header>

        {/* UI MODULE SUB-TABS: 组件与底座 | 交互协议文档 */}
        {activeCategory === 'ui' && (
          <div className="pt-4 pb-1 border-b border-[#E5E5EA] flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-6" role="tablist" aria-label="UI 组件模块视图">
              {(
                [
                  { id: 'components', label: isContributor ? '组件与底座' : '标准组件库' },
                  { id: 'protocol', label: '交互协议文档' },
                ] as const
              ).map((tab) => {
                const active = uiSubTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setUiSubTab(tab.id)}
                    className={`pb-3 text-[14px] transition-colors cursor-pointer whitespace-nowrap relative ${
                      active
                        ? 'text-[#1D1D1F] font-semibold'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F] font-medium'
                    }`}
                  >
                    {tab.label}
                    {active && (
                      <span className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#007AFF]" />
                    )}
                  </button>
                );
              })}
            </div>

            <span className="hidden sm:inline text-[12px] text-[#8E8E93] tabular-nums">
              协议版本 {uiFoundation.version}
            </span>
          </div>
        )}

        {/* UI MODULE: INTERACTION PROTOCOL DOCUMENTATION TAB */}
        {activeCategory === 'ui' && uiSubTab === 'protocol' && (
          <UiProtocolDocView
            uiFoundation={uiFoundation}
            isContributor={isContributor}
            onOpenFoundationModal={() => setFoundationModalOpen(true)}
          />
        )}

        {/* STORE MODE: EDITORIAL PICKS (Explore) */}
        {!isContributor && activeCategory === 'explore' && (
          <section className="pt-6 pb-8 border-b border-[#E5E5EA]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              {editorialTemplates.map((tpl) => (
                <article
                  key={tpl.id}
                  onClick={() => onTryTemplate(tpl)}
                  className="group rounded-[16px] border border-[#E5E7EB] bg-white overflow-hidden hover:border-[#007AFF]/45 hover:shadow-[0_10px_28px_-14px_rgba(0,0,0,0.12)] transition-all duration-200 cursor-pointer flex flex-col"
                >
                  <div className="px-5 pt-4 pb-3">
                    <h2 className="text-[18px] font-bold tracking-[-0.02em] text-[#1D1D1F] group-hover:text-[#007AFF] transition-colors">
                      {tpl.defaultProjectName}
                    </h2>
                    <p className="mt-1 text-[12.5px] text-[#6E6E73] truncate">
                      {tpl.subtitle}
                    </p>
                  </div>

                  <div className="mt-auto relative h-[168px] border-t border-[#F2F2F7] overflow-hidden">
                    {tpl.illustrationKey === 'market' ? (
                      <MarketResearchIllustration />
                    ) : (
                      <FullstackDevIllustration />
                    )}
                    <div className="absolute bottom-3 right-3 h-7 px-3 rounded-full bg-white/95 backdrop-blur-sm border border-black/[0.06] text-[12px] font-semibold text-[#007AFF] inline-flex items-center gap-1 shadow-sm group-hover:bg-[#007AFF] group-hover:text-white transition-colors">
                      <span>试用</span>
                      <ArrowRight size={12} />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* STORE MODE: AGENT BEST PRACTICE SCENARIO LIBRARY (Explore Home) */}
        {!isContributor && activeCategory === 'explore' && (
          <BestPracticeLibrary
            scenarios={BEST_PRACTICE_SCENARIOS}
            templates={allTemplates}
            onTryTemplate={onTryTemplate}
            onOpenTemplateInBuilder={onOpenTemplateInBuilder}
          />
        )}

        {/* STORE MODE: TURNKEY SCENARIO ASSISTANTS (助手 tab) */}
        {!isContributor && activeCategory === 'assistants' && (
          <section className="pt-6 pb-8 border-b border-[#E5E5EA]">
            <h2 className="mb-4 text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
              场景助手
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {scenarioAssistants.map((tpl) => (
                <div
                  key={tpl.id}
                  className="rounded-[14px] border border-[#E5E7EB] bg-white p-4 flex flex-col justify-between gap-4 hover:border-[#007AFF]/45 transition-all"
                >
                  <div>
                    <h3 className="text-[15.5px] font-bold text-[#1D1D1F]">
                      {tpl.defaultProjectName}
                    </h3>
                    <p className="mt-1 text-[12.5px] text-[#6E6E73] leading-relaxed line-clamp-2">
                      {tpl.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center justify-end">
                    <button
                      type="button"
                      onClick={() => onTryTemplate(tpl)}
                      className="h-7 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      使用
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* LAB MODE: MY AGENT PROJECTS (Explore & 助手 tabs) */}
        {showContributorProjects && (
          <section className="pt-6 pb-8 border-b border-[#E5E5EA]">
            <h2 className="mb-4 text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
              我的助手（{projects.length}）
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {projects.map((proj) => {
                const isCurrent = proj.id === activeProject.id;
                const { model: projModel } = resolveEffectiveModel(
                  proj.runtimeId,
                  proj.modelConfig,
                  assets
                );
                return (
                  <div
                    key={proj.id}
                    className={`rounded-[14px] border p-4 transition-all flex items-center justify-between gap-4 ${
                      isCurrent
                        ? 'border-[#007AFF]/45 bg-[#F8FBFF]/60'
                        : 'border-[#E5E7EB] bg-white hover:border-[#D1D5DB]'
                    }`}
                  >
                    <div
                      onClick={() =>
                        setInspectTarget({
                          kind: 'project',
                          id: proj.id,
                          initialTab: 'overview',
                        })
                      }
                      className="min-w-0 flex-1 cursor-pointer group"
                    >
                      <h3 className="text-[15.5px] font-bold text-[#1D1D1F] group-hover:text-[#007AFF] transition-colors truncate">
                        {proj.name}
                      </h3>
                      <div className="mt-1 text-[12px] text-[#6E6E73] truncate tabular-nums">
                        {projModel.name} · 连接器 {proj.mcpIds.length} · 技能 {proj.skillIds.length}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onConfigureProject(proj)}
                        className="h-8 px-3 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <SlidersHorizontal size={12} className="text-[#007AFF]" />
                        <span>配置</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDebugProject(proj)}
                        className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play size={11} className="fill-current" />
                        <span>试跑</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* LAB LONG-TERM VISION: GLOBAL BUILT-IN UI FOUNDATION (Design Tokens & Markdown Prose Compiler) */}
        {isContributor &&
          !isPhase1Lab &&
          activeCategory === 'ui' &&
          uiSubTab === 'components' && (
          <section className="pt-6 pb-8 border-b border-[#E5E5EA]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
                  全局内置底座
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6E6E73]">
                  设计 / 平台管理员维护 · 当前生效{' '}
                  <span className="font-mono text-[#1D1D1F]">{uiFoundation.version}</span> · 统一编译字号、色板、表格与链接规范，业务开发零感知
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFoundationModalOpen(true)}
                className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                <Hammer size={13} />
                <span>设定与编译底座</span>
              </button>
            </div>

            <div className="rounded-[14px] border border-[#E5E5EA] bg-[#FBFBFD] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5EA]">
              <div className="px-4 py-3.5">
                <div className="text-[11.5px] text-[#8E8E93]">AI 正文排版</div>
                <div className="mt-1 text-[13.5px] font-semibold text-[#1D1D1F] tabular-nums">
                  {uiFoundation.bodyFontSize}px · 字重 {uiFoundation.bodyFontWeight} · 行高 {uiFoundation.bodyLineHeight}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#6E6E73]">
                  {uiFoundation.clampHeadings ? 'H1/H2 自动降级收口' : '保留原始标题字阶'}
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div className="text-[11.5px] text-[#8E8E93]">链接标蓝与实体协议</div>
                <div className="mt-1 flex items-center gap-2 text-[13.5px] font-semibold text-[#1D1D1F]">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: uiFoundation.linkColor }}
                  />
                  <span className="font-mono tabular-nums">{uiFoundation.linkColor}</span>
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#6E6E73]">
                  {uiFoundation.linkUnderline === 'hover' ? '悬停下划线' : '始终下划线'} ·{' '}
                  {uiFoundation.enableBizEntityLinks ? '工单号直达详情' : '普通文本单号'}
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div className="text-[11.5px] text-[#8E8E93]">Markdown 轻量表格</div>
                <div className="mt-1 text-[13.5px] font-semibold text-[#1D1D1F]">
                  {uiFoundation.tableHeaderStyle === 'tinted' ? '浅灰表头容器' : '极简底线表头'}
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#6E6E73]">
                  {uiFoundation.tableTabularNums ? '金额/比例等宽右对齐' : '默认左对齐'} ·{' '}
                  {uiFoundation.tableAutoScroll ? '窄屏横向滚动' : '自适应折行'}
                </div>
              </div>

              <div className="px-4 py-3.5">
                <div className="text-[11.5px] text-[#8E8E93]">圆角、密度与防呆红线</div>
                <div className="mt-1 text-[13.5px] font-semibold text-[#1D1D1F] tabular-nums">
                  圆角 {uiFoundation.cardRadius}px · 最多 {uiFoundation.maxCardActions} 按钮
                </div>
                <div className="mt-0.5 text-[11.5px] text-[#6E6E73]">
                  {uiFoundation.enforceHighRiskConfirm ? '高风险强二次确认' : '常规确认'} ·{' '}
                  {uiFoundation.stripRawHtml ? '过滤 raw HTML' : '宽松模式'}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* LAB MODE: FEEDBACK & CORRECTION POOL */}
        {isContributor && activeCategory === 'feedback' && (
          <FeedbackPoolView
            items={feedbackItems}
            onReviewItem={(item) => setReviewingFeedback(item)}
          />
        )}

        {/* SETTINGS: LLM CREDENTIAL MANAGER */}
        {activeCategory === 'llm-credentials' && (
          <SettingsView
            modelCredentials={modelCredentials}
            onSaveModelCredential={onSaveModelCredential}
            onAddModelCredential={onAddModelCredential}
            onDeleteModelCredential={onDeleteModelCredential}
            onSetDefaultModelCredential={onSetDefaultModelCredential}
            onTestModelCredential={onTestModelCredential}
            testingModelId={testingModelId}
          />
        )}

        {/* MAIN ASSET GRID (In Phase 1 助手 tab, focus solely on core主控助手 above) */}
        {activeCategory !== 'feedback' &&
          activeCategory !== 'llm-credentials' &&
          !(isPhase1Lab && activeCategory === 'assistants') &&
          !(activeCategory === 'ui' && uiSubTab === 'protocol') && (
        <section className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
              {isContributor
                ? activeCategory === 'explore'
                  ? isPhase1Lab
                    ? '核心技能与连接器'
                    : '我的资产'
                  : `我的${titleDict[activeCategory]}`
                : activeCategory === 'explore'
                ? '全部资产'
                : activeCategory === 'assistants'
                ? '协作助手'
                : titleDict[activeCategory]}
            </h2>

            {/* Segmented Filter: Consumer Explore kind filter OR Contributor ownership filter (Long-term Vision) */}
            {isContributor ? (
              !isPhase1Lab && (
              <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F2F2F7] overflow-x-auto">
                {(
                  [
                    {
                      id: 'all',
                      label: `全部 (${categoryScopedAssets.length})`,
                    },
                    {
                      id: 'contributed',
                      label: `我贡献的 (${contributedCount})`,
                    },
                    {
                      id: 'acquired',
                      label: `我获取的 (${acquiredCount})`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setOwnershipFilter(tab.id)}
                    className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                      ownershipFilter === tab.id
                        ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              )
            ) : (
              activeCategory === 'explore' && (
                <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#F2F2F7] overflow-x-auto">
                  {(
                    [
                      { id: 'all', label: '全部' },
                      { id: 'subagent', label: '助手' },
                      { id: 'skill', label: '技能' },
                      { id: 'mcp', label: '连接器' },
                      { id: 'ui', label: 'UI 组件' },
                      { id: 'runtime', label: '稳定内核' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setKindFilter(tab.id)}
                      className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                        kindFilter === tab.id
                          ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )
            )}
          </div>

          {/* 4-Layer Category Navigation Bar */}
          {activeGroupCatalog && (
            <div className="mb-5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`h-7 px-3 rounded-[8px] text-[12px] transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums border ${
                  groupFilter === 'all'
                    ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] font-semibold'
                    : 'bg-white text-[#6E6E73] border-[#E5E5EA] hover:border-[#C7C7CC] hover:text-[#1D1D1F] font-medium'
                }`}
              >
                全部分类 ({ownershipScopedAssets.length})
              </button>
              {activeGroupCatalog.map((grp) => {
                const count = ownershipScopedAssets.filter((a) => a.group === grp.id).length;
                const active = groupFilter === grp.id;
                return (
                  <button
                    key={grp.id}
                    type="button"
                    onClick={() => setGroupFilter(grp.id)}
                    className={`h-7 px-3 rounded-[8px] text-[12px] transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums border ${
                      active
                        ? 'bg-[#007AFF] text-white border-[#007AFF] font-semibold'
                        : 'bg-white text-[#6E6E73] border-[#E5E5EA] hover:border-[#C7C7CC] hover:text-[#1D1D1F] font-medium'
                    }`}
                  >
                    {grp.label} ({count})
                  </button>
                );
              })}
            </div>
          )}

          {filteredAssets.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-[14px] border border-[#E5E7EB]">
              <div className="text-[14.5px] font-semibold text-[#1D1D1F]">
                {groupFilter !== 'all'
                  ? '该分类下暂无资产'
                  : isContributor
                  ? `暂无${titleDict[activeCategory]}`
                  : '未找到匹配的资产'}
              </div>
              {groupFilter !== 'all' ? (
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={() => setGroupFilter('all')}
                    className="h-8 px-4 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    查看全部分类
                  </button>
                </div>
              ) : (
                isContributor && (
                  <div className="mt-3.5 flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (activeCategory === 'skills') {
                          onOpenCreateSkill();
                        } else if (activeCategory === 'connectors') {
                          onOpenCreateConnector();
                        } else {
                          onOpenCreateAgent();
                        }
                      }}
                      className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {activeCategory === 'skills'
                        ? '新建技能'
                        : activeCategory === 'connectors'
                        ? '新建连接器'
                        : '新建助手'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeRole('consumer')}
                      className="h-8 px-4 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      去 Agent Store 获取
                    </button>
                  </div>
                )
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-7 gap-y-0.5">
              {filteredAssets.map(renderAssetRow)}
            </div>
          )}
        </section>
        )}

        {/* LAB MODE: SCOPED REGRESSION EVALUATION */}
        {isContributor &&
          scopedPendingUpdates.length > 0 &&
          !(activeCategory === 'ui' && uiSubTab === 'protocol') && (
          <div ref={evalSectionRef} className="mt-9 pt-2 border-t border-[#E5E5EA]">
            <UpdateEval
              assets={assets}
              pendingUpdates={scopedPendingUpdates}
              scopeTitle={
                activeCategory === 'explore'
                  ? '待回归更新'
                  : `${titleDict[activeCategory]}更新`
              }
              focusedAssetId={focusedEvalAssetId}
              onMergeUpdate={onMergeUpdate}
              onJumpToTrace={onJumpToTrace}
              onDebugAsset={onDebugAsset}
            />
          </div>
        )}
      </div>

      {/* Asset Detail Focused Sheet Modal with Version History & Prompt/MCP Diff */}
      {(() => {
        const inspectedAsset =
          inspectTarget?.kind === 'asset'
            ? assets.find((a) => a.id === inspectTarget.id) ?? null
            : null;
        const inspectedProject =
          inspectTarget?.kind === 'project'
            ? projects.find((p) => p.id === inspectTarget.id) ?? null
            : null;

        return (
          <AssetDetailModal
            open={Boolean(inspectedAsset || inspectedProject)}
            asset={inspectedAsset}
            project={inspectedProject}
            allAssets={assets}
            isContributor={isContributor}
            initialTab={inspectTarget?.initialTab ?? 'overview'}
            onClose={() => setInspectTarget(null)}
            onRollbackAsset={onRollbackAssetVersion}
            onRollbackProject={onRollbackProjectVersion}
            onUpdateSkillMeta={onUpdateSkillMeta}
            footerActions={
              inspectedAsset
                ? isContributor
                  ? renderContributorActions(inspectedAsset)
                  : renderConsumerActionPill(inspectedAsset)
                : inspectedProject ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onConfigureProject(inspectedProject)}
                      className="h-8 px-3.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      打开配置
                    </button>
                    <button
                      type="button"
                      onClick={() => onDebugProject(inspectedProject)}
                      className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold cursor-pointer whitespace-nowrap"
                    >
                      试跑调试
                    </button>
                  </div>
                ) : null
            }
          />
        );
      })()}

      {/* Quick Benchmark Eval Modal (for Contributor testing any up-to-date asset) */}
      {quickEvalAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[4px] flex items-center justify-center p-6"
          onClick={() => setQuickEvalAsset(null)}
        >
          <div
            className="w-full max-w-[600px] rounded-[20px] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.2)] border border-black/[0.06] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <SquircleIcon
                  glyph={quickEvalAsset.icon}
                  gradient={quickEvalAsset.iconGradient}
                  size="sm"
                  avatarInitials={quickEvalAsset.avatarInitials}
                />
                <div className="min-w-0">
                  <h3 className="text-[15.5px] font-bold text-[#1D1D1F] truncate">
                    {quickEvalAsset.name} · 基准测评报告
                  </h3>
                  <p className="text-[12px] text-[#6E6E73] font-mono">
                    {quickEvalAsset.version} ·{' '}
                    {quickEvalAsset.isContributed ? '我贡献的资产' : '我获取的资产'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickEvalAsset(null)}
                aria-label="关闭测评弹窗"
                className="w-7 h-7 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {quickEvalRunning || !quickEvalResult ? (
                <div className="py-12 text-center space-y-3">
                  <Loader2 size={28} className="mx-auto text-[#007AFF] animate-spin" />
                  <div className="text-[14px] font-semibold text-[#1D1D1F]">
                    正在沙盒中运行「{quickEvalAsset.name}」5 项基准用例...
                  </div>
                  <p className="text-[12.5px] text-[#6E6E73]">
                    校验输入输出契约、响应延迟、Token 占用与权限隔离策略
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 divide-x divide-[#E5E5EA] py-3 rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] text-center tabular-nums">
                    <div>
                      <div className="text-[11px] text-[#8E8E93]">基准通过率</div>
                      <div className="mt-0.5 text-[18px] font-bold text-[#16A34A]">
                        {quickEvalResult.passRate}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#8E8E93]">平均耗时</div>
                      <div className="mt-0.5 text-[18px] font-bold text-[#1D1D1F]">
                        {quickEvalResult.avgLatencyMs}ms
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#8E8E93]">平均 Token</div>
                      <div className="mt-0.5 text-[18px] font-bold text-[#1D1D1F]">
                        {quickEvalResult.avgTokens}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-[12px] border border-[#E5E7EB] divide-y divide-[#F2F2F7] overflow-hidden">
                    {quickEvalResult.cases.map((tc) => (
                      <div
                        key={tc.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-3 text-[12.5px] bg-white"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2 size={14} className="text-[#16A34A] shrink-0" />
                          <span className="font-mono text-[11.5px] text-[#8E8E93] shrink-0">
                            {tc.id}
                          </span>
                          <span className="text-[#1D1D1F] font-medium truncate">
                            {tc.name}
                          </span>
                        </div>
                        <span className="font-mono text-[11.5px] text-[#6E6E73] tabular-nums shrink-0">
                          {tc.latencyMs}ms · {tc.tokens} tok
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#F2F2F7]">
                    <button
                      type="button"
                      onClick={() => {
                        setQuickEvalRunning(true);
                        window.setTimeout(() => {
                          setQuickEvalRunning(false);
                          setQuickEvalResult(buildQuickEvalResult(quickEvalAsset));
                        }, 550);
                      }}
                      className="h-8 px-3.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw size={13} />
                      <span>重新测评</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[12px] text-[#16A34A] font-medium mr-1">
                        <Check size={14} />
                        全部通过
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = quickEvalAsset.id;
                          setQuickEvalAsset(null);
                          onDebugAsset(targetId);
                        }}
                        className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <FlaskConical size={13} />
                        <span>进入沙盒 Trace 调试</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <UiFoundationModal
        open={foundationModalOpen}
        config={uiFoundation}
        projectCount={projects.length}
        onClose={() => setFoundationModalOpen(false)}
        onCompilePublish={onUpdateUiFoundation}
      />
      <FeedbackReviewModal
        item={reviewingFeedback}
        assets={assets}
        nextEvalId={`BM-${String(evalBenchmarks.length + 1).padStart(2, '0')}`}
        onClose={() => setReviewingFeedback(null)}
        onConfirmPatch={onResolveFeedbackToPatch}
        onConfirmEval={onResolveFeedbackToEval}
      />
    </main>
  );
};
