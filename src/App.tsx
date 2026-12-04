import React, { useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  DEFAULT_INTERACTION_CAPABILITIES,
  DEFAULT_MAX_REASONING_TURNS,
  DEFAULT_UI_FOUNDATION,
  INITIAL_ASSETS,
  INITIAL_EVAL_BENCHMARKS,
  INITIAL_FEEDBACK_ITEMS,
  INITIAL_LLM_CREDENTIALS,
  INITIAL_PENDING_UPDATES,
  INITIAL_PROJECTS,
  SCENE_TEMPLATES,
  getDefaultConnectorAuth,
  registerCustomConnectorBlueprint,
} from './data/mockData';
import {
  AccessPermissionMode,
  AgentProject,
  AssetItem,
  AssetVersionSnapshot,
  BenchmarkEvalCase,
  ConnectorAuthConfig,
  ConnectorHealthCheckResult,
  FeedbackClusterKey,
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
} from './types';
import {
  getAssetVersionHistory,
  getProjectVersionHistory,
} from './utils/versionHistory';
import { Sidebar } from './components/Sidebar';
import { StoreView } from './components/StoreView';
import { AgentBuilderModal } from './components/AgentBuilderModal';
import { DebugSandboxModal } from './components/DebugSandboxModal';
import { CreateSkillModal } from './components/CreateSkillModal';
import { CreateConnectorModal } from './components/CreateConnectorModal';

export default function App() {
  const [activeCategory, setActiveCategory] = useState<SidebarCategory>('assistants');
  const [userRole, setUserRole] = useState<UserRole>('contributor');
  const [labVersion, setLabVersion] = useState<LabVersion>('phase1');
  const [uiFoundation, setUiFoundation] = useState<UiFoundationConfig>(DEFAULT_UI_FOUNDATION);

  const [assets, setAssets] = useState<AssetItem[]>(INITIAL_ASSETS);
  const [projects, setProjects] = useState<AgentProject[]>(INITIAL_PROJECTS);
  const [activeProjectId, setActiveProjectId] = useState<string>(INITIAL_PROJECTS[0].id);
  const [pendingUpdates, setPendingUpdates] = useState<PendingUpdateEval[]>(
    INITIAL_PENDING_UPDATES
  );
  const [loadingAssetIds, setLoadingAssetIds] = useState<Record<string, boolean>>({});
  const [connectorAuthMap, setConnectorAuthMap] = useState<
    Record<string, ConnectorAuthConfig>
  >(() => {
    const initial: Record<string, ConnectorAuthConfig> = {};
    INITIAL_ASSETS.filter((a) => a.kind === 'mcp').forEach((a) => {
      initial[a.id] = getDefaultConnectorAuth(a.id);
    });
    return initial;
  });
  const [connectorHealthMap, setConnectorHealthMap] = useState<
    Record<string, ConnectorHealthCheckResult>
  >({});
  const [modelCredentials, setModelCredentials] = useState<LlmProviderCredential[]>(
    INITIAL_LLM_CREDENTIALS
  );
  const [testingModelId, setTestingModelId] = useState<string | null>(null);

  // Closed-loop Feedback & Eval benchmark datasets
  const [feedbackItems, setFeedbackItems] = useState<FeedbackItem[]>(INITIAL_FEEDBACK_ITEMS);
  const [evalBenchmarks, setEvalBenchmarks] = useState<BenchmarkEvalCase[]>(
    INITIAL_EVAL_BENCHMARKS
  );
  const [patchedSkillIds, setPatchedSkillIds] = useState<Record<string, boolean>>({});

  // Super Modal states
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<'create' | 'edit'>('edit');
  const [builderSeedProject, setBuilderSeedProject] = useState<AgentProject>(
    INITIAL_PROJECTS[0]
  );
  const [createSkillOpen, setCreateSkillOpen] = useState(false);
  const [createConnectorOpen, setCreateConnectorOpen] = useState(false);

  const [debugOpen, setDebugOpen] = useState(false);
  const [labDraftProject, setLabDraftProject] = useState<AgentProject | null>(null);
  const [debugFocusAssetId, setDebugFocusAssetId] = useState<string | null>(null);
  const [traceJumpTarget, setTraceJumpTarget] = useState<TraceJumpTarget | null>(null);

  // Subtle transient feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const editorialTemplates = useMemo(
    () => SCENE_TEMPLATES.filter((t) => Boolean(t.illustrationKey)),
    []
  );

  // Compute pending eval counts per Agent Store category for Contributor sidebar badges
  const categoryEvalCounts = useMemo<Partial<Record<SidebarCategory, number>>>(() => {
    const counts: Partial<Record<SidebarCategory, number>> = {};
    const unmerged = pendingUpdates.filter((u) => {
      if (u.merged) return false;
      if (userRole === 'contributor' && labVersion === 'phase1') {
        const asset = assets.find((a) => a.id === u.assetId);
        return asset?.kind === 'skill' || asset?.kind === 'mcp';
      }
      return true;
    });
    if (unmerged.length > 0) {
      counts.explore = unmerged.length;
    }
    unmerged.forEach((u) => {
      const asset = assets.find((a) => a.id === u.assetId);
      if (!asset) return;
      asset.categories.forEach((cat) => {
        counts[cat] = (counts[cat] ?? 0) + 1;
      });
    });
    return counts;
  }, [pendingUpdates, assets, userRole, labVersion]);

  const mountAssetIntoActiveProject = (asset: AssetItem) => {
    setProjects((prev) =>
      prev.map((proj) => {
        if (proj.id !== activeProject.id) return proj;
        if (asset.kind === 'runtime') {
          return { ...proj, runtimeId: asset.id, updatedAt: '刚刚更新' };
        }
        const fieldMap = {
          mcp: 'mcpIds',
          skill: 'skillIds',
          subagent: 'subagentIds',
          ui: 'uiIds',
        } as const;
        const field = fieldMap[asset.kind];
        if (proj[field].includes(asset.id)) return proj;
        return {
          ...proj,
          [field]: [...proj[field], asset.id],
          updatedAt: '刚刚更新',
        };
      })
    );
  };

  // Store 4-state pill action: GET -> loading -> INSTALLED
  const handleGetAsset = (assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return;

    setLoadingAssetIds((prev) => ({ ...prev, [assetId]: true }));
    window.setTimeout(() => {
      setAssets((prev) =>
        prev.map((a) => (a.id === assetId ? { ...a, status: 'installed' } : a))
      );
      mountAssetIntoActiveProject(target);
      setLoadingAssetIds((prev) => ({ ...prev, [assetId]: false }));
      showToast(`已获取「${target.name}」，可直接使用或切至 Agent Lab 配置与试跑`);
    }, 520);
  };

  // Cloud re-activate -> loading -> INSTALLED
  const handleReactivateAsset = (assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return;

    setLoadingAssetIds((prev) => ({ ...prev, [assetId]: true }));
    window.setTimeout(() => {
      setAssets((prev) =>
        prev.map((a) => (a.id === assetId ? { ...a, status: 'installed' } : a))
      );
      mountAssetIntoActiveProject(target);
      setLoadingAssetIds((prev) => ({ ...prev, [assetId]: false }));
      showToast(`已从云端重新激活「${target.name}」`);
    }, 450);
  };

  const handleAuthorizeConnector = (assetId: string) => {
    const target = assets.find((a) => a.id === assetId);
    setAssets((prev) =>
      prev.map((a) => (a.id === assetId ? { ...a, authStatus: 'authorized' } : a))
    );
    if (target) {
      showToast(`已完成「${target.name}」授权校验，试跑时可正常调用`);
    }
  };

  const handleUpdateConnectorHealth = (
    assetId: string,
    result: ConnectorHealthCheckResult
  ) => {
    setConnectorHealthMap((prev) => ({ ...prev, [assetId]: result }));
    if (result.status !== 'failed') {
      setAssets((prev) =>
        prev.map((a) =>
          a.id === assetId && a.authStatus === 'missing-auth'
            ? { ...a, authStatus: 'authorized' }
            : a
        )
      );
    }
  };

  const handleSaveModelCredential = (updated: LlmProviderCredential) => {
    setModelCredentials((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c))
    );
    showToast(`已更新大模型凭证「${updated.label}」`);
  };

  const handleAddModelCredential = (created: LlmProviderCredential) => {
    setModelCredentials((prev) => [...prev, created]);
    showToast(`已添加大模型凭证「${created.label}」`);
  };

  const handleDeleteModelCredential = (id: string) => {
    const target = modelCredentials.find((c) => c.id === id);
    setModelCredentials((prev) => prev.filter((c) => c.id !== id));
    if (target) {
      showToast(`已删除大模型凭证「${target.label}」`);
    }
  };

  const handleSetDefaultModelCredential = (id: string) => {
    const target = modelCredentials.find((c) => c.id === id);
    setModelCredentials((prev) =>
      prev.map((c) => ({ ...c, isDefault: c.id === id }))
    );
    if (target) {
      showToast(`已将「${target.label}」设为默认主力模型凭证`);
    }
  };

  const handleTestModelCredential = (id: string) => {
    const target = modelCredentials.find((c) => c.id === id);
    if (!target || testingModelId) return;
    setTestingModelId(id);
    window.setTimeout(() => {
      const latency = 95 + Math.floor(Math.random() * 90);
      setModelCredentials((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                enabled: true,
                status: 'verified',
                latencyMs: latency,
                lastCheckedAt: '刚刚',
              }
            : c
        )
      );
      setTestingModelId(null);
      showToast(`「${target.label}」连通性校验通过 (${latency}ms)`);
    }, 520);
  };

  const handleDebugAsset = (assetId: string) => {
    setLabDraftProject(null);
    setTraceJumpTarget(null);
    setDebugFocusAssetId(assetId);
    setDebugOpen(true);
  };

  const handleJumpToTrace = (target: TraceJumpTarget) => {
    setLabDraftProject(null);
    setTraceJumpTarget(target);
    setDebugFocusAssetId(target.assetId);
    setDebugOpen(true);
  };

  const handleOpenTemplateInBuilder = (template: SceneTemplate) => {
    setBuilderMode('create');
    setBuilderSeedProject({
      id: `proj-draft-${Date.now()}`,
      name: template.defaultProjectName.slice(0, 20),
      englishName: template.defaultEnglishName ?? '',
      runtimeId: template.runtimeId,
      modelConfig: { ...template.modelConfig },
      maxReasoningTurns: template.maxReasoningTurns ?? DEFAULT_MAX_REASONING_TURNS,
      interactionCapabilities: {
        ...(template.interactionCapabilities ?? DEFAULT_INTERACTION_CAPABILITIES),
      },
      workflowSource: {
        ...template.workflowSource,
        allowedActions: template.workflowSource.allowedActions
          ? [...template.workflowSource.allowedActions]
          : undefined,
      },
      templateId: template.id,
      systemPrompt: template.systemPrompt,
      mcpIds: [...template.mcpIds],
      skillIds: [...template.skillIds],
      subagentIds: [...template.subagentIds],
      uiIds: [...template.uiIds],
      updatedAt: '新建草稿',
    });
    setBuilderOpen(true);
  };

  const handleTryTemplate = (template: SceneTemplate) => {
    const existing = projects.find((p) => p.templateId === template.id);
    if (existing) {
      setActiveProjectId(existing.id);
    } else {
      const created: AgentProject = {
        id: `proj-try-${Date.now()}`,
        name: template.defaultProjectName.slice(0, 20),
        englishName: template.defaultEnglishName ?? '',
        runtimeId: template.runtimeId,
        modelConfig: { ...template.modelConfig },
        maxReasoningTurns: template.maxReasoningTurns ?? DEFAULT_MAX_REASONING_TURNS,
        interactionCapabilities: {
          ...(template.interactionCapabilities ?? DEFAULT_INTERACTION_CAPABILITIES),
        },
        workflowSource: {
          ...template.workflowSource,
          allowedActions: template.workflowSource.allowedActions
            ? [...template.workflowSource.allowedActions]
            : undefined,
        },
        templateId: template.id,
        systemPrompt: template.systemPrompt,
        mcpIds: [...template.mcpIds],
        skillIds: [...template.skillIds],
        subagentIds: [...template.subagentIds],
        uiIds: [...template.uiIds],
        updatedAt: '刚刚体验',
      };
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
    }
    setLabDraftProject(null);
    setTraceJumpTarget(null);
    setDebugFocusAssetId(null);
    setDebugOpen(true);
  };

  const handleOpenCreateNew = () => {
    setBuilderMode('create');
    setBuilderSeedProject({
      id: `proj-draft-${Date.now()}`,
      name: '',
      englishName: '',
      runtimeId: 'runtime-core-pro',
      modelConfig: {
        mode: 'inherit',
        modelId: 'qwen-max',
        temperature: 0.25,
        topP: 0.9,
        maxTokens: 4096,
      },
      maxReasoningTurns: DEFAULT_MAX_REASONING_TURNS,
      interactionCapabilities: { ...DEFAULT_INTERACTION_CAPABILITIES },
      workflowSource: { mode: 'agent-driven' },
      templateId: 'blank',
      systemPrompt: '',
      mcpIds: [],
      skillIds: [],
      subagentIds: [],
      uiIds: [],
      updatedAt: '新建草稿',
    });
    setBuilderOpen(true);
  };

  const handleOpenConfigureActive = () => {
    setBuilderMode('edit');
    setBuilderSeedProject(labDraftProject ?? activeProject);
    setBuilderOpen(true);
  };

  const persistProject = (saved: AgentProject) => {
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [saved, ...prev];
    });
    setActiveProjectId(saved.id);

    const mountedSet = new Set([
      saved.runtimeId,
      ...saved.mcpIds,
      ...saved.skillIds,
      ...saved.subagentIds,
      ...saved.uiIds,
    ]);
    setAssets((prev) =>
      prev.map((a) =>
        mountedSet.has(a.id) && a.status === 'available'
          ? { ...a, status: 'installed' }
          : a
      )
    );
  };

  const handleSaveProject = (saved: AgentProject) => {
    persistProject(saved);
    setLabDraftProject(null);
    setBuilderOpen(false);
    showToast(`已保存配置「${saved.name}」`);
  };

  // Run current live edited draft directly in Lab without forcing commit first
  const handleTryInLab = (draft: AgentProject) => {
    setLabDraftProject(draft);
    setBuilderOpen(false);
    setTraceJumpTarget(null);
    setDebugFocusAssetId(null);
    setDebugOpen(true);
    showToast(`已在 Lab 中载入当前编辑配置试跑`);
  };

  const handleSaveDraftFromLab = (draft: AgentProject) => {
    persistProject(draft);
    setLabDraftProject(null);
    showToast(`已将试跑配置「${draft.name}」正式保存`);
  };

  const pendingFeedbackCount = useMemo(
    () => feedbackItems.filter((item) => item.status === 'pending').length,
    [feedbackItems]
  );

  const handleSavePositiveCase = (payload: {
    prompt: string;
    agentOutput: string;
    assetId?: string;
    latencyMs: number;
    tokens: number;
  }) => {
    const nextId = `BM-${String(evalBenchmarks.length + 1).padStart(2, '0')}`;
    const newCase: BenchmarkEvalCase = {
      id: nextId,
      name: `正例沉淀：${payload.prompt.slice(0, 18)}${payload.prompt.length > 18 ? '…' : ''}`,
      prompt: payload.prompt,
      expectedBehavior: payload.agentOutput.slice(0, 68),
      targetSkillId: payload.assetId,
      source: 'playground-positive',
      latencyMs: payload.latencyMs,
      tokens: payload.tokens,
      status: 'passed',
      lastRunAt: '刚刚',
      note: '调试台一键存正例',
    };
    setEvalBenchmarks((prev) => [...prev, newCase]);
    showToast(`已存为基准正例 ${nextId}，可在 Eval 测评中直接回归`);
  };

  const handleAddBadCaseFeedback = (payload: {
    clusterKey: FeedbackClusterKey;
    errorTypeLabel: string;
    triggerPrompt: string;
    agentOutput: string;
    traceSummary: Array<{ step: string; detail: string }>;
    mcpCallSnapshot?: {
      tool: string;
      params: Record<string, unknown>;
    };
    humanCorrection: string;
    targetSkillId: string;
    targetSkillName: string;
  }) => {
    const nextNum = 101 + feedbackItems.length;
    const newFeedback: FeedbackItem = {
      id: `FB-${nextNum}`,
      clusterKey: payload.clusterKey,
      errorTypeLabel: payload.errorTypeLabel,
      sourceType: 'explicit-playground',
      sourceLabel: '显式标注 · 调试台标坏例',
      createdAt: '刚刚',
      triggerPrompt: payload.triggerPrompt,
      agentOutput: payload.agentOutput,
      traceSummary:
        payload.traceSummary.length > 0
          ? payload.traceSummary
          : [{ step: '沙盒试跑', detail: '由调试台人工标记为坏例并打包上下文' }],
      mcpCallSnapshot: payload.mcpCallSnapshot,
      humanCorrection: payload.humanCorrection,
      targetSkillId: payload.targetSkillId,
      targetSkillName: payload.targetSkillName,
      suggestedRulePatch: `针对「${payload.errorTypeLabel}」补充硬性约束：${payload.humanCorrection}`,
      status: 'pending',
    };
    setFeedbackItems((prev) => [newFeedback, ...prev]);
    showToast(`已标坏例并收入反馈纠偏池 (${newFeedback.id})`);
  };

  const handleResolveFeedbackToPatch = (payload: {
    feedbackId: string;
    targetSkillId: string;
    rulePatch: string;
    expectedCorrection: string;
  }) => {
    const targetSkill = assets.find((a) => a.id === payload.targetSkillId);
    const skillName = targetSkill?.name ?? '目标 Skill';

    setAssets((prev) =>
      prev.map((a) =>
        a.id === payload.targetSkillId
          ? {
              ...a,
              skillPrompt: `${a.skillPrompt ?? ''}\n\n## [反馈沉淀硬规则]\n- ${payload.rulePatch}`.trim(),
            }
          : a
      )
    );
    setPatchedSkillIds((prev) => ({ ...prev, [payload.targetSkillId]: true }));
    setFeedbackItems((prev) =>
      prev.map((item) =>
        item.id === payload.feedbackId
          ? {
              ...item,
              humanCorrection: payload.expectedCorrection,
              targetSkillId: payload.targetSkillId,
              targetSkillName: skillName,
              suggestedRulePatch: payload.rulePatch,
              status: 'patched',
              resolutionNote: `已沉淀硬规则至「${skillName}」`,
            }
          : item
      )
    );
    showToast(`已向「${skillName}」注入 Prompt 硬规则补丁`);
  };

  const handleResolveFeedbackToEval = (payload: {
    feedbackId: string;
    targetSkillId: string;
    caseName: string;
    expectedBehavior: string;
  }) => {
    const sourceItem = feedbackItems.find((i) => i.id === payload.feedbackId);
    const nextId = `BM-${String(evalBenchmarks.length + 1).padStart(2, '0')}`;
    const alreadyPatched = Boolean(patchedSkillIds[payload.targetSkillId]);

    const newEvalCase: BenchmarkEvalCase = {
      id: nextId,
      name: payload.caseName,
      prompt: sourceItem?.triggerPrompt ?? payload.caseName,
      expectedBehavior: payload.expectedBehavior,
      targetSkillId: payload.targetSkillId,
      source: 'feedback-converted',
      sourceFeedbackId: payload.feedbackId,
      latencyMs: 790,
      tokens: 1760,
      status: alreadyPatched ? 'passed' : 'pending',
      lastRunAt: alreadyPatched ? '刚刚' : undefined,
      note: alreadyPatched ? '已关联补丁，待重跑复核' : `来自 ${payload.feedbackId}，待运行基准验证`,
    };

    setEvalBenchmarks((prev) => [...prev, newEvalCase]);
    setFeedbackItems((prev) =>
      prev.map((item) =>
        item.id === payload.feedbackId
          ? {
              ...item,
              humanCorrection: payload.expectedBehavior,
              targetSkillId: payload.targetSkillId,
              status: 'eval-added',
              promotedEvalId: nextId,
              resolutionNote: `已一键入库为 Eval 基准用例 ${nextId}`,
            }
          : item
      )
    );
    showToast(`已入库为 Eval 基准用例 ${nextId}，可随时在调试台回归验证`);
  };

  const handleRunEvalBenchmarks = () => {
    let passedCount = 0;
    const updated = evalBenchmarks.map((tc) => {
      const isFeedbackCase = tc.source === 'feedback-converted';
      const hasPatch = Boolean(tc.targetSkillId && patchedSkillIds[tc.targetSkillId]);
      const nextStatus: BenchmarkEvalCase['status'] =
        isFeedbackCase && !hasPatch ? 'failed' : 'passed';
      if (nextStatus === 'passed') passedCount += 1;
      return {
        ...tc,
        status: nextStatus,
        lastRunAt: '刚刚',
        note: isFeedbackCase
          ? hasPatch
            ? '规则补丁生效，复测通过'
            : '待沉淀规则补丁后复测'
          : tc.note,
      };
    });
    setEvalBenchmarks(updated);
    showToast(`基准测评完成：${passedCount}/${updated.length} 项通过`);
  };

  const handleCreateCustomAsset = (newAsset: AssetItem) => {
    setAssets((prev) => [newAsset, ...prev]);
    showToast(`已贡献并挂载「${newAsset.name}」至对应分类`);
  };

  const handleCreateSkill = (
    newSkill: AssetItem,
    options?: { debugNow?: boolean }
  ) => {
    setAssets((prev) => [newSkill, ...prev]);
    mountAssetIntoActiveProject(newSkill);
    setCreateSkillOpen(false);
    showToast(`已创建技能「${newSkill.name}」，并自动挂载至当前助手`);
    if (options?.debugNow) {
      setLabDraftProject(null);
      setTraceJumpTarget(null);
      setDebugFocusAssetId(newSkill.id);
      setDebugOpen(true);
    }
  };

  const handleCreateConnector = (payload: {
    asset: AssetItem;
    authConfig: ConnectorAuthConfig;
    healthResult: ConnectorHealthCheckResult | null;
    debugNow?: boolean;
  }) => {
    const { asset, authConfig, healthResult, debugNow } = payload;
    if (asset.customTools && asset.customTools.length > 0) {
      registerCustomConnectorBlueprint(asset.id, asset.customTools);
    }
    setAssets((prev) => [asset, ...prev]);
    setConnectorAuthMap((prev) => ({ ...prev, [asset.id]: authConfig }));
    if (healthResult) {
      setConnectorHealthMap((prev) => ({ ...prev, [asset.id]: healthResult }));
    }
    mountAssetIntoActiveProject(asset);
    setCreateConnectorOpen(false);
    showToast(`已接入 MCP 连接器「${asset.name}」，鉴权配置已同步生效`);
    if (debugNow) {
      setLabDraftProject(null);
      setTraceJumpTarget(null);
      setDebugFocusAssetId(asset.id);
      setDebugOpen(true);
    }
  };

  const handleMergeUpdate = (assetId: string) => {
    const evalEntry = pendingUpdates.find((u) => u.assetId === assetId);
    if (!evalEntry) return;

    setPendingUpdates((prev) =>
      prev.map((u) => (u.assetId === assetId ? { ...u, merged: true } : u))
    );
    setAssets((prev) =>
      prev.map((a) =>
        a.id === assetId
          ? {
              ...a,
              version: evalEntry.toVersion,
              latestVersion: undefined,
              evalPassRate: `${evalEntry.afterAccuracy.toFixed(1)}%`,
              avgLatencyMs: evalEntry.afterLatencyMs,
              status: 'installed',
            }
          : a
      )
    );
    const assetName = assets.find((a) => a.id === assetId)?.name ?? '资产';
    showToast(`已确认合入「${assetName}」${evalEntry.toVersion} 稳定更新`);
  };

  const handleRollbackAssetVersion = (
    assetId: string,
    snapshot: AssetVersionSnapshot
  ) => {
    const targetAsset = assets.find((a) => a.id === assetId);
    if (!targetAsset) return;

    const existingHistory = getAssetVersionHistory(targetAsset, assets);
    const reorderedHistory = [
      { ...snapshot, date: '刚刚回滚' },
      ...existingHistory.filter((item) => item.version !== snapshot.version),
    ];

    setAssets((prev) =>
      prev.map((a) => {
        if (a.id !== assetId) return a;
        return {
          ...a,
          version: snapshot.version,
          evalPassRate: snapshot.evalPassRate ?? a.evalPassRate,
          avgLatencyMs: snapshot.avgLatencyMs ?? a.avgLatencyMs,
          skillPrompt:
            a.kind === 'skill' || a.skillPrompt !== undefined
              ? snapshot.promptConfig
              : a.skillPrompt,
          mcpEndpoint: snapshot.mcpConfig.endpoint ?? a.mcpEndpoint,
          mcpTransport: snapshot.mcpConfig.transport ?? a.mcpTransport,
          permissionSummary:
            snapshot.mcpConfig.permissionSummary ?? a.permissionSummary,
          changelog: `已回滚至 ${snapshot.version}：${snapshot.summary}`,
          versionHistory: reorderedHistory,
        };
      })
    );
    showToast(`已将「${targetAsset.name}」一键回滚至 ${snapshot.version}`);
  };

  const handleRollbackProjectVersion = (
    projectId: string,
    snapshot: AssetVersionSnapshot
  ) => {
    const targetProject = projects.find((p) => p.id === projectId);
    if (!targetProject) return;

    const existingHistory = getProjectVersionHistory(targetProject, assets);
    const reorderedHistory = [
      { ...snapshot, date: '刚刚回滚' },
      ...existingHistory.filter((item) => item.version !== snapshot.version),
    ];

    const restoredMcpIds = snapshot.mcpConfig.connectors
      .map((name) => assets.find((a) => a.kind === 'mcp' && a.name === name)?.id ?? name)
      .filter((id) => assets.some((a) => a.id === id));

    setProjects((prev) =>
      prev.map((p) =>
        p.id === projectId
          ? {
              ...p,
              version: snapshot.version,
              systemPrompt: snapshot.promptConfig,
              mcpIds: restoredMcpIds.length > 0 ? restoredMcpIds : p.mcpIds,
              updatedAt: `已回滚至 ${snapshot.version}`,
              versionHistory: reorderedHistory,
            }
          : p
      )
    );
    showToast(`已将助手「${targetProject.name}」一键回滚至 ${snapshot.version}`);
  };

  const handleUpdateSkillMeta = (
    assetId: string,
    updates: { group: SkillGroupKey; accessMode: AccessPermissionMode }
  ) => {
    const target = assets.find((a) => a.id === assetId);
    if (!target) return;
    setAssets((prev) =>
      prev.map((a) =>
        a.id === assetId
          ? {
              ...a,
              group: updates.group,
              accessMode: updates.accessMode,
            }
          : a
      )
    );
    showToast(`已更新「${target.name}」的技能分类与权限性质`);
  };

  const handleChangeRole = (nextRole: UserRole) => {
    setUserRole(nextRole);
    setActiveCategory(nextRole === 'contributor' && labVersion === 'phase1' ? 'assistants' : 'explore');
    showToast(
      nextRole === 'contributor'
        ? labVersion === 'phase1'
          ? '已切换至 Agent Lab · 一期版本'
          : '已切换至 Agent Lab · 长远规划'
        : '已切换至 Agent Store：浏览并获取公开助手、技能与连接器'
    );
  };

  const handleChangeLabVersion = (nextVersion: LabVersion) => {
    const switchingFromStore = userRole !== 'contributor';
    setUserRole('contributor');
    setLabVersion(nextVersion);
    if (nextVersion === 'phase1') {
      if (
        switchingFromStore ||
        activeCategory === 'explore' ||
        activeCategory === 'ui' ||
        activeCategory === 'runtime'
      ) {
        setActiveCategory('assistants');
      }
    } else if (switchingFromStore) {
      setActiveCategory('explore');
    }
    showToast(
      nextVersion === 'phase1'
        ? '已切换至 Agent Lab · 一期版本：聚焦助手、技能与连接器'
        : '已切换至 Agent Lab · 长远规划：含总览、UI 底座与多内核'
    );
  };

  const activeLabProject = labDraftProject ?? activeProject;

  return (
    <div className="min-h-screen flex bg-white text-[#1D1D1F]">
      <Sidebar
        activeCategory={activeCategory}
        onSelectCategory={setActiveCategory}
        userRole={userRole}
        onChangeRole={handleChangeRole}
        labVersion={labVersion}
        onChangeLabVersion={handleChangeLabVersion}
        categoryEvalCounts={categoryEvalCounts}
        pendingFeedbackCount={pendingFeedbackCount}
      />

      <StoreView
        activeCategory={activeCategory}
        userRole={userRole}
        labVersion={labVersion}
        onChangeRole={handleChangeRole}
        assets={assets}
        projects={projects}
        activeProject={activeProject}
        allTemplates={SCENE_TEMPLATES}
        editorialTemplates={editorialTemplates}
        pendingUpdates={pendingUpdates}
        loadingAssetIds={loadingAssetIds}
        onGetAsset={handleGetAsset}
        onReactivateAsset={handleReactivateAsset}
        onDebugAsset={handleDebugAsset}
        onOpenTemplateInBuilder={handleOpenTemplateInBuilder}
        onTryTemplate={handleTryTemplate}
        onOpenCreateAgent={handleOpenCreateNew}
        onOpenCreateSkill={() => setCreateSkillOpen(true)}
        onOpenCreateConnector={() => setCreateConnectorOpen(true)}
        onMergeUpdate={handleMergeUpdate}
        onJumpToTrace={handleJumpToTrace}
        onSelectProject={(id) => {
          setActiveProjectId(id);
          const found = projects.find((p) => p.id === id);
          if (found) showToast(`已将「${found.name}」设为当前调试目标`);
        }}
        onConfigureProject={(proj) => {
          setActiveProjectId(proj.id);
          setLabDraftProject(null);
          setBuilderMode('edit');
          setBuilderSeedProject(proj);
          setBuilderOpen(true);
        }}
        onDebugProject={(proj) => {
          setActiveProjectId(proj.id);
          setLabDraftProject(null);
          setTraceJumpTarget(null);
          setDebugFocusAssetId(null);
          setDebugOpen(true);
        }}
        uiFoundation={uiFoundation}
        onUpdateUiFoundation={(next) => {
          setUiFoundation(next);
          showToast(`已编译并发布全局 UI 底座 ${next.version}，全平台助手同步生效`);
        }}
        feedbackItems={feedbackItems}
        evalBenchmarks={evalBenchmarks}
        onResolveFeedbackToPatch={handleResolveFeedbackToPatch}
        onResolveFeedbackToEval={handleResolveFeedbackToEval}
        onRollbackAssetVersion={handleRollbackAssetVersion}
        onRollbackProjectVersion={handleRollbackProjectVersion}
        onUpdateSkillMeta={handleUpdateSkillMeta}
        modelCredentials={modelCredentials}
        onSaveModelCredential={handleSaveModelCredential}
        onAddModelCredential={handleAddModelCredential}
        onDeleteModelCredential={handleDeleteModelCredential}
        onSetDefaultModelCredential={handleSetDefaultModelCredential}
        onTestModelCredential={handleTestModelCredential}
        testingModelId={testingModelId}
      />

      <AgentBuilderModal
        open={builderOpen}
        mode={builderMode}
        labVersion={labVersion}
        initialProject={builderSeedProject}
        assets={assets}
        templates={SCENE_TEMPLATES}
        defaultConnectorAuthMap={connectorAuthMap}
        connectorHealthMap={connectorHealthMap}
        onUpdateConnectorHealth={handleUpdateConnectorHealth}
        onClose={() => setBuilderOpen(false)}
        onSave={handleSaveProject}
        onTryInLab={handleTryInLab}
        onCreateCustomAsset={handleCreateCustomAsset}
        onAuthorizeConnector={handleAuthorizeConnector}
      />

      <CreateSkillModal
        open={createSkillOpen}
        connectors={assets.filter((a) => a.kind === 'mcp')}
        onClose={() => setCreateSkillOpen(false)}
        onCreate={handleCreateSkill}
      />

      <CreateConnectorModal
        open={createConnectorOpen}
        onClose={() => setCreateConnectorOpen(false)}
        onCreate={handleCreateConnector}
      />

      <DebugSandboxModal
        open={debugOpen}
        project={activeLabProject}
        assets={assets}
        userRole={userRole}
        uiFoundation={uiFoundation}
        isDraftTrial={Boolean(labDraftProject)}
        focusAssetId={debugFocusAssetId}
        traceJumpTarget={traceJumpTarget}
        onClearTraceJump={() => setTraceJumpTarget(null)}
        onClose={() => {
          setDebugOpen(false);
          setTraceJumpTarget(null);
        }}
        onOpenBuilder={() => {
          setDebugOpen(false);
          setTraceJumpTarget(null);
          handleOpenConfigureActive();
        }}
        onSaveDraftProject={handleSaveDraftFromLab}
        feedbackItems={feedbackItems}
        evalBenchmarks={evalBenchmarks}
        patchedSkillIds={patchedSkillIds}
        onSavePositiveCase={handleSavePositiveCase}
        onAddBadCaseFeedback={handleAddBadCaseFeedback}
        onResolveFeedbackToPatch={handleResolveFeedbackToPatch}
        onResolveFeedbackToEval={handleResolveFeedbackToEval}
        onRunEvalBenchmarks={handleRunEvalBenchmarks}
      />

      {/* macOS-style subtle floating toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] px-4 py-2.5 rounded-full bg-[#1D1D1F]/92 backdrop-blur-md text-white text-[13px] font-medium shadow-[0_12px_32px_rgba(0,0,0,0.22)] inline-flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 size={15} className="text-[#34D399] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
