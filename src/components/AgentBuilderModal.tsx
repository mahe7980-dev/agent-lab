import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Blocks,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  FlaskConical,
  GitBranch,
  Info,
  KeyRound,
  ListChecks,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Radar,
  Repeat,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AgentInteractionCapabilities,
  AgentProject,
  AssetItem,
  AssetKind,
  ConnectorAuthConfig,
  ConnectorAuthMode,
  ConnectorHealthCheckResult,
  LabVersion,
  ModelConfig,
  SceneTemplate,
  WorkflowSourceConfig,
  WorkflowSourceMode,
} from '../types';
import {
  AVAILABLE_MODELS,
  CONNECTOR_AUTH_OPTIONS,
  DEFAULT_INTERACTION_CAPABILITIES,
  DEFAULT_MAX_REASONING_TURNS,
  SKILL_GROUPS,
  WORKFLOW_API_PRESETS,
  buildWorkflowProbePayload,
  getConnectorToolCatalog,
  getDefaultAllowedTools,
  getDefaultConnectorAuth,
  resolveEffectiveModel,
  resolveWorkflowPreset,
} from '../data/mockData';
import { SquircleIcon } from './SquircleIcon';
import { ConnectorAuthHealthPanel } from './ConnectorAuthHealthPanel';
import { AgentHeaderIllustration } from './EditorialIllustrations';
import { RichPromptEditor } from './RichPromptEditor';

interface AgentBuilderModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  labVersion?: LabVersion;
  initialProject: AgentProject;
  assets: AssetItem[];
  templates: SceneTemplate[];
  defaultConnectorAuthMap?: Record<string, ConnectorAuthConfig>;
  connectorHealthMap?: Record<string, ConnectorHealthCheckResult>;
  onUpdateConnectorHealth?: (
    assetId: string,
    result: ConnectorHealthCheckResult
  ) => void;
  onClose: () => void;
  onSave: (project: AgentProject) => void;
  onTryInLab: (project: AgentProject) => void;
  onCreateCustomAsset: (asset: AssetItem) => void;
  onAuthorizeConnector: (assetId: string) => void;
}

type GroupKey = 'mcp' | 'skill' | 'subagent' | 'ui';

const DEFAULT_INFERENCE_PARAMS = {
  temperature: 0.3,
  topP: 0.9,
  maxTokens: 4096,
};

function buildInitialConnectorAuthMap(
  mcpIds: string[],
  existing?: Record<string, ConnectorAuthConfig>,
  globalDefaults?: Record<string, ConnectorAuthConfig>
): Record<string, ConnectorAuthConfig> {
  const result: Record<string, ConnectorAuthConfig> = {};
  for (const id of mcpIds) {
    result[id] = existing?.[id]
      ? { ...existing[id] }
      : globalDefaults?.[id]
      ? { ...globalDefaults[id] }
      : getDefaultConnectorAuth(id);
  }
  return result;
}

function buildInitialConnectorAllowedTools(
  mcpIds: string[],
  existing?: Record<string, string[]>
): Record<string, string[]> {
  const result: Record<string, string[]> = {};
  for (const id of mcpIds) {
    result[id] = existing?.[id]
      ? [...existing[id]]
      : getDefaultAllowedTools(id);
  }
  return result;
}

function getShortConnectorAuthLabel(mode: ConnectorAuthMode): string {
  if (mode === 'oauth2') return 'OAuth 2.0';
  if (mode === 'sso-passthrough') return 'SSO 透传';
  return 'API Key';
}

function hasIncompleteConnectorAuth(cfg: ConnectorAuthConfig): boolean {
  if (cfg.mode === 'oauth2') return !cfg.oauthClientId?.trim();
  if (cfg.mode === 'sso-passthrough') return !cfg.ssoHeaderName?.trim();
  return !cfg.apiKeyHeader?.trim() || !cfg.apiKeyValue?.trim();
}

export const AgentBuilderModal: React.FC<AgentBuilderModalProps> = ({
  open,
  mode,
  labVersion = 'vision',
  initialProject,
  assets,
  templates,
  defaultConnectorAuthMap,
  connectorHealthMap,
  onUpdateConnectorHealth,
  onClose,
  onSave,
  onTryInLab,
  onCreateCustomAsset,
  onAuthorizeConnector,
}) => {
  const isPhase1 = labVersion === 'phase1';
  const [name, setName] = useState(initialProject.name);
  const [englishName, setEnglishName] = useState(
    initialProject.englishName ?? ''
  );
  const [boundaryTipOpen, setBoundaryTipOpen] = useState(false);
  const [runtimeId, setRuntimeId] = useState(initialProject.runtimeId);
  const [modelConfig, setModelConfig] = useState<ModelConfig>(
    initialProject.modelConfig
  );
  const [maxReasoningTurns, setMaxReasoningTurns] = useState<number>(
    initialProject.maxReasoningTurns ?? DEFAULT_MAX_REASONING_TURNS
  );
  const [interactionCapabilities, setInteractionCapabilities] =
    useState<AgentInteractionCapabilities>(() => ({
      ...(initialProject.interactionCapabilities ??
        DEFAULT_INTERACTION_CAPABILITIES),
    }));
  const [workflowSource, setWorkflowSource] = useState<WorkflowSourceConfig>(
    initialProject.workflowSource
  );
  const [templateId, setTemplateId] = useState(initialProject.templateId);
  const [systemPrompt, setSystemPrompt] = useState(initialProject.systemPrompt);
  const [mcpIds, setMcpIds] = useState<string[]>(initialProject.mcpIds);
  const [connectorAuthConfigs, setConnectorAuthConfigs] = useState<
    Record<string, ConnectorAuthConfig>
  >(() =>
    buildInitialConnectorAuthMap(
      initialProject.mcpIds,
      initialProject.connectorAuthConfigs,
      defaultConnectorAuthMap
    )
  );
  const [connectorAllowedTools, setConnectorAllowedTools] = useState<
    Record<string, string[]>
  >(() =>
    buildInitialConnectorAllowedTools(
      initialProject.mcpIds,
      initialProject.connectorAllowedTools
    )
  );
  const [toolPickerConnectorId, setToolPickerConnectorId] = useState<
    string | null
  >(null);
  const [localConnectorHealth, setLocalConnectorHealth] = useState<
    Record<string, ConnectorHealthCheckResult>
  >(() => ({ ...(connectorHealthMap ?? {}) }));
  const [expandedAuthConnectors, setExpandedAuthConnectors] = useState<
    Record<string, boolean>
  >({});
  const [revealedApiKeys, setRevealedApiKeys] = useState<Record<string, boolean>>(
    {}
  );
  const [skillIds, setSkillIds] = useState<string[]>(initialProject.skillIds);
  const [subagentIds, setSubagentIds] = useState<string[]>(
    initialProject.subagentIds
  );
  const [uiIds, setUiIds] = useState<string[]>(initialProject.uiIds);

  const [advancedExpanded, setAdvancedExpanded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [probingWorkflow, setProbingWorkflow] = useState(false);
  const [showWorkflowProbeBar, setShowWorkflowProbeBar] = useState(
    mode === 'edit'
  );
  const [workflowProbeResult, setWorkflowProbeResult] = useState<ReturnType<
    typeof buildWorkflowProbePayload
  > | null>(null);
  const [showProbeJson, setShowProbeJson] = useState(false);
  const copyTimerRef = useRef<number | null>(null);
  const advancedSectionRef = useRef<HTMLDivElement | null>(null);
  const [openPopoverGroup, setOpenPopoverGroup] = useState<GroupKey | null>(null);

  // Inline custom Python/TS function creator state
  const [customCreatorGroup, setCustomCreatorGroup] = useState<GroupKey | null>(
    null
  );
  const [customFnName, setCustomFnName] = useState('');
  const [customFnLang, setCustomFnLang] = useState<'TypeScript' | 'Python'>(
    'TypeScript'
  );
  const [customFnCode, setCustomFnCode] = useState(
    `export async function handler(input: { query: string }) {\n  return { ok: true, summary: \`已处理: \${input.query}\` };\n}`
  );

  useEffect(() => {
    if (open) {
      setName(initialProject.name.slice(0, 20));
      setEnglishName(initialProject.englishName ?? '');
      setBoundaryTipOpen(false);
      setRuntimeId(initialProject.runtimeId);
      setModelConfig({ ...initialProject.modelConfig });
      setMaxReasoningTurns(
        initialProject.maxReasoningTurns ?? DEFAULT_MAX_REASONING_TURNS
      );
      setInteractionCapabilities({
        ...(initialProject.interactionCapabilities ??
          DEFAULT_INTERACTION_CAPABILITIES),
      });
      setWorkflowSource({
        ...initialProject.workflowSource,
        allowedActions: initialProject.workflowSource.allowedActions
          ? [...initialProject.workflowSource.allowedActions]
          : undefined,
      });
      setTemplateId(initialProject.templateId);
      setSystemPrompt(initialProject.systemPrompt);
      setMcpIds([...initialProject.mcpIds]);
      setConnectorAuthConfigs(
        buildInitialConnectorAuthMap(
          initialProject.mcpIds,
          initialProject.connectorAuthConfigs,
          defaultConnectorAuthMap
        )
      );
      setConnectorAllowedTools(
        buildInitialConnectorAllowedTools(
          initialProject.mcpIds,
          initialProject.connectorAllowedTools
        )
      );
      setToolPickerConnectorId(null);
      setLocalConnectorHealth({ ...(connectorHealthMap ?? {}) });
      setExpandedAuthConnectors({});
      setRevealedApiKeys({});
      setSkillIds([...initialProject.skillIds]);
      setSubagentIds([...initialProject.subagentIds]);
      setUiIds([...initialProject.uiIds]);
      setAdvancedExpanded(false);
      setIsFullscreen(false);
      setCopiedCode(false);
      setProbingWorkflow(false);
      setShowWorkflowProbeBar(mode === 'edit');
      setWorkflowProbeResult(null);
      setShowProbeJson(false);
      setOpenPopoverGroup(null);
      setCustomCreatorGroup(null);
    }
  }, [open, initialProject, mode]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopyCode = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    const text = englishName.trim();
    if (!text) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedCode(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedCode(false);
      copyTimerRef.current = null;
    }, 1800);
  };

  const runtimes = useMemo(
    () => assets.filter((a) => a.kind === 'runtime'),
    [assets]
  );

  const selectedRuntime = useMemo(
    () => runtimes.find((r) => r.id === runtimeId) ?? runtimes[0],
    [runtimes, runtimeId]
  );

  const runtimeDefaultModel = useMemo(() => {
    const defId = selectedRuntime?.defaultModelId ?? 'qwen-max';
    return AVAILABLE_MODELS.find((m) => m.id === defId) ?? AVAILABLE_MODELS[0];
  }, [selectedRuntime]);

  const { model: effectiveModel } = useMemo(
    () => resolveEffectiveModel(runtimeId, modelConfig, assets),
    [runtimeId, modelConfig, assets]
  );

  const isInferenceDefault =
    modelConfig.temperature === DEFAULT_INFERENCE_PARAMS.temperature &&
    modelConfig.topP === DEFAULT_INFERENCE_PARAMS.topP &&
    modelConfig.maxTokens === DEFAULT_INFERENCE_PARAMS.maxTokens;

  const getIdsByGroup = (group: GroupKey): string[] => {
    if (group === 'mcp') return mcpIds;
    if (group === 'skill') return skillIds;
    if (group === 'subagent') return subagentIds;
    return uiIds;
  };

  const setIdsByGroup = (
    group: GroupKey,
    updater: (prev: string[]) => string[]
  ) => {
    if (group === 'mcp') setMcpIds(updater);
    else if (group === 'skill') setSkillIds(updater);
    else if (group === 'subagent') setSubagentIds(updater);
    else setUiIds(updater);
  };

  const toggleAssetInGroup = (group: GroupKey, assetId: string) => {
    setIdsByGroup(group, (prev) => {
      const exists = prev.includes(assetId);
      if (group === 'mcp' && !exists) {
        setConnectorAuthConfigs((authPrev) =>
          authPrev[assetId]
            ? authPrev
            : { ...authPrev, [assetId]: getDefaultConnectorAuth(assetId) }
        );
        setConnectorAllowedTools((toolsPrev) =>
          toolsPrev[assetId]
            ? toolsPrev
            : { ...toolsPrev, [assetId]: getDefaultAllowedTools(assetId) }
        );
      }
      return exists ? prev.filter((id) => id !== assetId) : [...prev, assetId];
    });
  };

  const handleConnectorAuthModeChange = (
    assetId: string,
    nextMode: ConnectorAuthMode
  ) => {
    setConnectorAuthConfigs((prev) => {
      const existing = prev[assetId] ?? getDefaultConnectorAuth(assetId);
      const defaults = getDefaultConnectorAuth(assetId);
      if (nextMode === 'oauth2') {
        return {
          ...prev,
          [assetId]: {
            ...existing,
            mode: 'oauth2',
            oauthClientId:
              existing.oauthClientId ?? defaults.oauthClientId ?? '',
            oauthScope: existing.oauthScope ?? defaults.oauthScope ?? '',
          },
        };
      }
      if (nextMode === 'sso-passthrough') {
        return {
          ...prev,
          [assetId]: {
            ...existing,
            mode: 'sso-passthrough',
            ssoHeaderName:
              existing.ssoHeaderName ??
              defaults.ssoHeaderName ??
              'Authorization',
            ssoAudience: existing.ssoAudience ?? defaults.ssoAudience ?? '',
          },
        };
      }
      return {
        ...prev,
        [assetId]: {
          ...existing,
          mode: 'api-key',
          apiKeyHeader:
            existing.apiKeyHeader ?? defaults.apiKeyHeader ?? 'X-API-Key',
          apiKeyValue: existing.apiKeyValue ?? defaults.apiKeyValue ?? '',
        },
      };
    });
  };

  const handleConnectorAuthFieldChange = (
    assetId: string,
    field: keyof Omit<ConnectorAuthConfig, 'mode'>,
    value: string
  ) => {
    setConnectorAuthConfigs((prev) => {
      const existing = prev[assetId] ?? getDefaultConnectorAuth(assetId);
      return {
        ...prev,
        [assetId]: {
          ...existing,
          [field]: value,
        },
      };
    });
  };

  const ensureWorkflowConnectorMounted = (connectorId: string) => {
    setMcpIds((prev) =>
      prev.includes(connectorId) ? prev : [...prev, connectorId]
    );
    setConnectorAuthConfigs((prev) =>
      prev[connectorId]
        ? prev
        : {
            ...prev,
            [connectorId]:
              defaultConnectorAuthMap?.[connectorId] ??
              getDefaultConnectorAuth(connectorId),
          }
    );
    setConnectorAllowedTools((prev) =>
      prev[connectorId]
        ? prev
        : { ...prev, [connectorId]: getDefaultAllowedTools(connectorId) }
    );
  };

  const availableMcpConnectors = useMemo(
    () => assets.filter((a) => a.kind === 'mcp'),
    [assets]
  );

  const activeWorkflowPreset = useMemo(
    () =>
      resolveWorkflowPreset({
        presetId: workflowSource.mcpPresetId,
        apiEndpoint: workflowSource.apiEndpoint,
        bizId: workflowSource.sampleBizId,
      }),
    [
      workflowSource.mcpPresetId,
      workflowSource.apiEndpoint,
      workflowSource.sampleBizId,
    ]
  );

  const selectedWorkflowConnector = useMemo(() => {
    const preferredId =
      workflowSource.mcpConnectorId ?? activeWorkflowPreset.mcpConnectorId;
    const matched = availableMcpConnectors.find((c) => c.id === preferredId);
    if (matched) return matched;
    return (
      availableMcpConnectors.find((c) => mcpIds.includes(c.id)) ??
      availableMcpConnectors[0]
    );
  }, [
    availableMcpConnectors,
    workflowSource.mcpConnectorId,
    activeWorkflowPreset.mcpConnectorId,
    mcpIds,
  ]);

  const handleWorkflowModeChange = (nextMode: WorkflowSourceMode) => {
    if (nextMode === 'agent-driven') {
      setWorkflowSource({ mode: 'agent-driven' });
      setWorkflowProbeResult(null);
      setShowProbeJson(false);
    } else {
      const preset = activeWorkflowPreset;
      ensureWorkflowConnectorMounted(preset.mcpConnectorId);
      setWorkflowSource({
        mode: 'business-system',
        mcpPresetId: preset.id,
        mcpConnectorId: preset.mcpConnectorId,
        mcpToolName: preset.mcpToolName,
        apiEndpoint: preset.apiEndpoint,
        sampleBizId: preset.sampleBizId,
        probeVerified: true,
        stateLabel: preset.stateLabel,
        allowedActions: [...preset.allowedActions],
      });
    }
  };

  const handleSelectWorkflowPreset = (presetId: string) => {
    const preset =
      WORKFLOW_API_PRESETS.find((p) => p.id === presetId) ??
      WORKFLOW_API_PRESETS[0];
    ensureWorkflowConnectorMounted(preset.mcpConnectorId);
    setWorkflowProbeResult(null);
    setShowProbeJson(false);
    setWorkflowSource({
      mode: 'business-system',
      mcpPresetId: preset.id,
      mcpConnectorId: preset.mcpConnectorId,
      mcpToolName: preset.mcpToolName,
      apiEndpoint: preset.apiEndpoint,
      sampleBizId: preset.sampleBizId,
      probeVerified: true,
      stateLabel: preset.stateLabel,
      allowedActions: [...preset.allowedActions],
    });
  };

  const handleProbeWorkflowState = () => {
    if (probingWorkflow) return;
    const preset = activeWorkflowPreset;
    const targetBizId =
      workflowSource.sampleBizId?.trim() || preset.sampleBizId;
    const connectorId =
      selectedWorkflowConnector?.id ?? preset.mcpConnectorId;
    ensureWorkflowConnectorMounted(connectorId);
    const authCfg =
      connectorAuthConfigs[connectorId] ?? getDefaultConnectorAuth(connectorId);

    setProbingWorkflow(true);
    window.setTimeout(() => {
      const result = buildWorkflowProbePayload({
        presetId: preset.id,
        apiEndpoint: workflowSource.apiEndpoint ?? preset.apiEndpoint,
        bizId: targetBizId,
        connectorAuthMode: authCfg.mode,
      });
      setWorkflowProbeResult(result);
      setWorkflowSource((prev) => ({
        ...prev,
        mode: 'business-system',
        mcpPresetId: result.preset.id,
        mcpConnectorId: connectorId,
        mcpToolName: result.preset.mcpToolName,
        apiEndpoint: result.preset.apiEndpoint,
        sampleBizId: targetBizId,
        probeVerified: true,
        stateLabel: result.stateLabel,
        allowedActions: [...result.allowedActions],
      }));
      setProbingWorkflow(false);
    }, 320);
  };

  const handleAddCustomFunction = (group: GroupKey) => {
    const trimmed = customFnName.trim();
    if (!trimmed) return;

    const newAsset: AssetItem = {
      id: `custom-${group}-${Date.now()}`,
      name: trimmed,
      shortDesc: `自定义 ${customFnLang} 扩展函数`,
      longDesc: `贡献者在配置台内编写的自定义 ${customFnLang} 扩展能力，已编译为标准沙盒接口。`,
      kind: group as AssetKind,
      categories: [
        group === 'mcp'
          ? 'connectors'
          : group === 'ui'
          ? 'ui'
          : group === 'subagent'
          ? 'assistants'
          : 'skills',
      ],
      group: group === 'skill' ? 'atomic' : undefined,
      accessMode: group === 'skill' || group === 'mcp' ? 'read' : undefined,
      ownershipTier: 'custom',
      version: 'v0.1.0-local',
      evalPassRate: '100%',
      avgLatencyMs: 95,
      publisher: '我 (贡献者)',
      installCount: '1',
      status: 'installed',
      isContributed: true,
      icon: 'wrench',
      iconGradient: ['#0F172A', '#334155'],
      avatarInitials: group === 'subagent' ? trimmed.slice(0, 1) : undefined,
      permissionSummary:
        group === 'mcp'
          ? '自定义工具调用 · 只读沙盒执行'
          : group === 'skill'
          ? '用户自定义脚本技能 · 只读沙盒执行'
          : undefined,
      authStatus: group === 'mcp' ? 'authorized' : undefined,
      skillPrompt:
        group === 'skill'
          ? `# Custom Skill: ${trimmed}\n\`\`\`${customFnLang.toLowerCase()}\n${customFnCode}\n\`\`\``
          : undefined,
      customCode: customFnCode,
      isCustom: true,
    };

    onCreateCustomAsset(newAsset);
    if (group === 'mcp') {
      setConnectorAuthConfigs((prev) => ({
        ...prev,
        [newAsset.id]: getDefaultConnectorAuth(newAsset.id),
      }));
      setConnectorAllowedTools((prev) => ({
        ...prev,
        [newAsset.id]: getDefaultAllowedTools(newAsset.id),
      }));
    }
    setIdsByGroup(group, (prev) => [...prev, newAsset.id]);
    setCustomFnName('');
    setCustomCreatorGroup(null);
    setOpenPopoverGroup(null);
  };

  const buildResultProject = (): AgentProject => {
    const activeConnectorAuth: Record<string, ConnectorAuthConfig> = {};
    const activeAllowedTools: Record<string, string[]> = {};
    for (const id of mcpIds) {
      activeConnectorAuth[id] =
        connectorAuthConfigs[id] ?? getDefaultConnectorAuth(id);
      activeAllowedTools[id] =
        connectorAllowedTools[id] ?? getDefaultAllowedTools(id);
    }

    const resolvedName = name.trim() || '未命名助手';
    const resolvedEnglishName =
      englishName.trim() ||
      `agent_${Date.now().toString(36).slice(-5)}`;

    return {
      ...initialProject,
      id: mode === 'create' ? `proj-${Date.now()}` : initialProject.id,
      name: resolvedName,
      englishName: resolvedEnglishName,
      runtimeId,
      modelConfig: {
        ...modelConfig,
        modelId:
          modelConfig.mode === 'inherit'
            ? runtimeDefaultModel.id
            : modelConfig.modelId,
      },
      maxReasoningTurns: Math.min(30, Math.max(1, maxReasoningTurns)),
      interactionCapabilities: { ...interactionCapabilities },
      workflowSource: {
        ...workflowSource,
        allowedActions: workflowSource.allowedActions
          ? [...workflowSource.allowedActions]
          : undefined,
      },
      templateId,
      systemPrompt,
      mcpIds,
      connectorAuthConfigs: activeConnectorAuth,
      connectorAllowedTools: activeAllowedTools,
      skillIds,
      subagentIds,
      uiIds,
      updatedAt: '刚刚更新',
    };
  };

  const mountedConnectors = useMemo(
    () =>
      mcpIds
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is AssetItem => Boolean(a)),
    [mcpIds, assets]
  );

  const mountedSkills = useMemo(
    () =>
      skillIds
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is AssetItem => Boolean(a)),
    [skillIds, assets]
  );

  const mountedSubagents = useMemo(
    () =>
      subagentIds
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is AssetItem => Boolean(a)),
    [subagentIds, assets]
  );

  const mountedUis = useMemo(
    () =>
      uiIds
        .map((id) => assets.find((a) => a.id === id))
        .filter((a): a is AssetItem => Boolean(a)),
    [uiIds, assets]
  );

  const focusConnectorAuthField = (connectorId: string, fieldId: string) => {
    setExpandedAuthConnectors((prev) => ({ ...prev, [connectorId]: true }));
    window.setTimeout(() => {
      document.getElementById(fieldId)?.focus();
    }, 80);
  };

  // Blocking Pre-flight Checks only (keeps footer calm and actionable)
  const preflightCheck = useMemo(() => {
    const missingAuth = mountedConnectors.find(
      (c) => c.authStatus === 'missing-auth'
    );
    if (missingAuth) {
      return {
        level: 'warning' as const,
        title: `缺少「${missingAuth.name}」授权`,
        impact: '试跑时将跳过该连接器检索',
        actionLabel: '立即授权',
        onAction: () => onAuthorizeConnector(missingAuth.id),
      };
    }

    for (const connector of mountedConnectors) {
      const cfg =
        connectorAuthConfigs[connector.id] ??
        getDefaultConnectorAuth(connector.id);
      if (cfg.mode === 'oauth2' && !cfg.oauthClientId?.trim()) {
        return {
          level: 'warning' as const,
          title: `「${connector.name}」缺少 OAuth Client ID`,
          impact: 'OAuth 2.0 无法换取令牌',
          actionLabel: '去填写',
          onAction: () =>
            focusConnectorAuthField(
              connector.id,
              `connector-auth-field1-${connector.id}`
            ),
        };
      }
      if (cfg.mode === 'sso-passthrough' && !cfg.ssoHeaderName?.trim()) {
        return {
          level: 'warning' as const,
          title: `「${connector.name}」缺少 SSO 透传 Header`,
          impact: '请求无法携带用户身份',
          actionLabel: '去填写',
          onAction: () =>
            focusConnectorAuthField(
              connector.id,
              `connector-auth-field1-${connector.id}`
            ),
        };
      }
      if (
        cfg.mode === 'api-key' &&
        (!cfg.apiKeyHeader?.trim() || !cfg.apiKeyValue?.trim())
      ) {
        const targetId = !cfg.apiKeyHeader?.trim()
          ? `connector-auth-field1-${connector.id}`
          : `connector-auth-field2-${connector.id}`;
        return {
          level: 'warning' as const,
          title: `「${connector.name}」API Key 参数未填全`,
          impact: '调用时将返回 401 未授权',
          actionLabel: '去填写',
          onAction: () => focusConnectorAuthField(connector.id, targetId),
        };
      }
    }

    return {
      level: 'ok' as const,
      title: '试跑就绪',
      impact: `${effectiveModel.name} · ${
        workflowSource.mode === 'business-system'
          ? '已绑定业务流程连接器'
          : '自主推进模式'
      }`,
    };
  }, [
    mountedConnectors,
    connectorAuthConfigs,
    workflowSource,
    effectiveModel,
    onAuthorizeConnector,
  ]);

  const renderAssetPickerPopover = (group: GroupKey, label: string) => {
    if (openPopoverGroup !== group) return null;
    const selectedIds = getIdsByGroup(group);
    const libraryOptions = assets.filter((a) => a.kind === group);
    const catalogGroups = group === 'skill' ? SKILL_GROUPS : null;

    const renderOptionBtn = (opt: AssetItem) => {
      const mounted = selectedIds.includes(opt.id);
      return (
        <button
          key={opt.id}
          type="button"
          onClick={() => toggleAssetInGroup(group, opt.id)}
          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-[9px] border text-left transition-all cursor-pointer ${
            mounted
              ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D1D1F]'
              : 'bg-white border-[#E5E7EB] hover:border-[#CBD5E1] text-[#3A3A3C]'
          }`}
        >
          <span className="flex items-center gap-2 min-w-0">
            <SquircleIcon
              glyph={opt.icon}
              gradient={opt.iconGradient}
              size="xs"
              avatarInitials={opt.avatarInitials}
            />
            <span className="min-w-0">
              <span className="block text-[12.5px] font-medium truncate">
                {opt.name}
              </span>
              <span className="block text-[10.5px] text-[#8E8E93] truncate">
                {opt.permissionSummary ??
                  `${opt.version} · 评测 ${opt.evalPassRate}`}
              </span>
            </span>
          </span>
          <span
            className={`w-4 h-4 rounded-full inline-flex items-center justify-center shrink-0 ${
              mounted
                ? 'bg-[#007AFF] text-white'
                : 'border border-[#D1D5DB] bg-white'
            }`}
          >
            {mounted && <Check size={10} strokeWidth={3} />}
          </span>
        </button>
      );
    };

    return (
      <div className="mt-3 rounded-[12px] border border-[#D1D5DB] bg-[#FAFAFC] p-3 shadow-[0_10px_30px_rgba(0,0,0,0.08)]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[12px] font-semibold text-[#3A3A3C]">
            从资产库勾选{label}
          </span>
          <button
            type="button"
            onClick={() => {
              setOpenPopoverGroup(null);
              setCustomCreatorGroup(null);
            }}
            className="text-[11.5px] font-medium text-[#007AFF] hover:text-[#0066D6] cursor-pointer"
          >
            完成
          </button>
        </div>

        <div className="max-h-[260px] overflow-y-auto pr-1 space-y-3">
          {catalogGroups ? (
            <>
              {catalogGroups.map((catGrp) => {
                const items = libraryOptions.filter((o) => o.group === catGrp.id);
                if (items.length === 0) return null;
                return (
                  <div key={catGrp.id}>
                    <div className="mb-1.5 text-[11px] font-semibold text-[#6E6E73]">
                      {catGrp.label}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {items.map(renderOptionBtn)}
                    </div>
                  </div>
                );
              })}
              {(() => {
                const ungrouped = libraryOptions.filter((o) => !o.group);
                if (ungrouped.length === 0) return null;
                return (
                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold text-[#6E6E73]">
                      自定义扩展
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {ungrouped.map(renderOptionBtn)}
                    </div>
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {libraryOptions.map(renderOptionBtn)}
            </div>
          )}
        </div>

        {/* Custom Python/TS Function Inline Creator (Edit mode only so Create stays clean) */}
        {mode === 'edit' && (
          <div className="mt-2.5 pt-2.5 border-t border-[#E5E7EB]">
            {customCreatorGroup === group ? (
              <div className="space-y-2 bg-white p-2.5 rounded-[10px] border border-[#E5E7EB]">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={customFnName}
                    onChange={(e) => setCustomFnName(e.target.value)}
                    placeholder={`输入自定义${label}名称，如：健康证 OCR 核验`}
                    className="flex-1 h-8 px-2.5 rounded-[7px] border border-[#D1D5DB] text-[12px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                  />
                  <select
                    value={customFnLang}
                    onChange={(e) =>
                      setCustomFnLang(e.target.value as 'TypeScript' | 'Python')
                    }
                    className="h-8 px-2 rounded-[7px] border border-[#D1D5DB] text-[12px] bg-[#F9FAFB]"
                  >
                    <option value="TypeScript">TypeScript</option>
                    <option value="Python">Python</option>
                  </select>
                </div>
                <textarea
                  rows={3}
                  value={customFnCode}
                  onChange={(e) => setCustomFnCode(e.target.value)}
                  className="w-full p-2 rounded-[7px] border border-[#D1D5DB] bg-[#1C1C1E] text-[#E5E7EB] font-mono text-[11.5px] leading-relaxed focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomCreatorGroup(null)}
                    className="h-7 px-3 rounded-[7px] bg-[#F2F2F7] text-[12px] text-[#3A3A3C] cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddCustomFunction(group)}
                    className="h-7 px-3 rounded-[7px] bg-[#007AFF] text-white text-[12px] font-semibold cursor-pointer"
                  >
                    创建并挂载
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCustomCreatorGroup(group)}
                className="w-full h-8 rounded-[8px] border border-dashed border-[#CBD5E1] hover:border-[#007AFF] hover:bg-[#EFF6FF]/60 text-[12px] font-medium text-[#007AFF] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Code2 size={13} />
                <span>+ 自定义 Python / TS {label}</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className={`fixed inset-0 z-50 bg-black/30 backdrop-blur-[5px] flex items-center justify-center ${
            isFullscreen ? 'p-0' : 'p-4 sm:p-6'
          }`}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`bg-white flex flex-col overflow-hidden ${
              isFullscreen
                ? 'w-screen h-screen max-w-none max-h-none rounded-none border-0 shadow-none'
                : 'w-full max-w-[1060px] h-[min(86vh,760px)] max-h-[92vh] rounded-[20px] shadow-[0_24px_70px_rgba(0,0,0,0.22)] border border-black/[0.06]'
            }`}
          >
            {/* Illustrated System Blue Single-Row Header with Floating Boundary Tooltip */}
            <div className="px-5 py-3 border-b border-[#DBEAFE] bg-gradient-to-r from-[#EFF6FF] via-[#F7FAFF] to-[#E6F0FF] flex items-center justify-between gap-4 shrink-0 relative z-30">
              <div className="min-w-0 flex-1 flex items-center gap-2.5 flex-wrap">
                <SquircleIcon
                  glyph="cpu"
                  gradient={['#007AFF', '#0055D4']}
                  size="sm"
                />
                <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[#1D1D1F] leading-tight whitespace-nowrap">
                  {mode === 'create' ? '新建助手' : '配置助手'}
                </h2>

                {/* Top Floating Tooltip: Agent Business Boundaries & Call Limits */}
                <div
                  className="relative"
                  onMouseEnter={() => setBoundaryTipOpen(true)}
                  onMouseLeave={() => setBoundaryTipOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => setBoundaryTipOpen((v) => !v)}
                    onFocus={() => setBoundaryTipOpen(true)}
                    onBlur={(e) => {
                      if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) {
                        setBoundaryTipOpen(false);
                      }
                    }}
                    aria-expanded={boundaryTipOpen}
                    aria-label="查看 Agent 业务边界与调用限制"
                    className={`h-6.5 px-2.5 rounded-full border text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      boundaryTipOpen
                        ? 'bg-white border-[#60A5FA] text-[#007AFF] shadow-xs'
                        : 'bg-white/80 border-[#BFDBFE] text-[#3B557A] hover:bg-white hover:border-[#93C5FD] hover:text-[#1D1D1F]'
                    }`}
                  >
                    <ShieldAlert size={12} className="text-[#007AFF] shrink-0" />
                    <span>业务边界与调用限制</span>
                    <Info size={11} className="text-[#8E8E93] shrink-0" />
                  </button>

                  <AnimatePresence>
                    {boundaryTipOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 4, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.98 }}
                        transition={{ duration: 0.14 }}
                        role="tooltip"
                        className="absolute left-0 top-[calc(100%+8px)] z-50 w-[390px] max-w-[calc(100vw-48px)] rounded-[14px] bg-white/98 backdrop-blur-xl border border-[#E5E7EB] shadow-[0_18px_46px_-10px_rgba(0,0,0,0.2)] p-4 text-left space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F2F2F7]">
                          <span className="text-[12.5px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5">
                            <ShieldCheck size={14} className="text-[#007AFF]" />
                            <span>Agent 业务边界与调用限制</span>
                          </span>
                          <span className="text-[11px] font-mono text-[#8E8E93]">
                            {workflowSource.mode === 'business-system'
                              ? '受控状态机'
                              : '自主规划'}
                          </span>
                        </div>

                        <div className="space-y-1.5 text-[11.5px] text-[#3A3A3C]">
                          <div className="text-[11px] font-semibold text-[#6E6E73]">
                            运行时调用限制
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[#6E6E73] shrink-0">流程护栏</span>
                            <span className="text-right font-medium text-[#1D1D1F]">
                              {workflowSource.mode === 'business-system'
                                ? '写入与审批必须命中 MCP 状态机 allowed_actions'
                                : '默认只读分析，高风险外部写入需人工二次确认'}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[#6E6E73] shrink-0">工具权限</span>
                            <span className="text-right font-medium text-[#1D1D1F]">
                              {mountedConnectors.length > 0
                                ? `仅限调用已挂载的 ${mountedConnectors.length} 个连接器（${mountedConnectors
                                    .map((c) => c.name)
                                    .join('、')}）`
                                : '未挂载外部连接器（无外部系统读写权限）'}
                            </span>
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <span className="text-[#6E6E73] shrink-0">推理配额</span>
                            <span className="text-right font-mono tabular-nums text-[#1D1D1F]">
                              最多 {maxReasoningTurns} 轮 · {effectiveModel.contextWindow} · ≤ {modelConfig.maxTokens} tokens/轮
                            </span>
                          </div>
                        </div>

                        <div className="rounded-[8px] bg-[#F8FAFC] border border-[#E5E7EB] px-2.5 py-2 text-[11px] text-[#6E6E73] leading-relaxed">
                          <strong className="text-[#1D1D1F]">分层约定：</strong>
                          Agent 负责流程编排、鉴权与权限护栏；助手指令（Prompt）仅负责表达风格、判断原则与输出结构，无法突破上述调用限制。
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden lg:block w-[136px] h-[40px] shrink-0">
                  <AgentHeaderIllustration />
                </div>
                <button
                  type="button"
                  onClick={() => setIsFullscreen((v) => !v)}
                  aria-label={isFullscreen ? '退出全屏' : '全屏'}
                  title={isFullscreen ? '退出全屏' : '全屏'}
                  className="h-8 px-2.5 rounded-full bg-white/80 hover:bg-white border border-[#BFDBFE]/70 text-[#4B6280] hover:text-[#1D1D1F] inline-flex items-center gap-1.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isFullscreen ? (
                    <Minimize2 size={14} />
                  ) : (
                    <Maximize2 size={14} />
                  )}
                  <span className="hidden sm:inline">
                    {isFullscreen ? '退出全屏' : '全屏'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="关闭配置弹窗"
                  className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-[#BFDBFE]/70 text-[#4B6280] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
              {/* LEFT COLUMN: Clean Single-Surface Prompt Canvas */}
              <div className="md:w-[43%] md:border-r border-b md:border-b-0 border-[#E5E7EB] bg-white p-4 flex flex-col gap-2.5 shrink-0 md:overflow-y-auto">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="agent-system-prompt"
                    className="text-[13px] font-semibold text-[#1D1D1F]"
                  >
                    助手指令{' '}
                    <span className="font-normal text-[#8E8E93]">(Prompt)</span>
                  </label>
                </div>

                <RichPromptEditor
                  id="agent-system-prompt"
                  value={systemPrompt}
                  onChange={setSystemPrompt}
                  accent="blue"
                  className="flex-1 min-h-[260px]"
                  textareaClassName="flex-1 min-h-[260px]"
                  placeholder="说清楚这个助手管什么业务、按什么标准判断、什么动作需要人工确认..."
                />
              </div>

              {/* RIGHT COLUMN: Unified Flat Layout (No Heavy Card Boxes) */}
              <div className="flex-1 min-w-0 px-5 py-4 space-y-4 md:overflow-y-auto bg-white">
                {/* Unified Identity Bar: 助手名称 + 代码 inline on the right */}
                <div>
                  <label
                    htmlFor="agent-name-input"
                    className="block text-[12.5px] font-semibold text-[#1D1D1F] mb-1.5"
                  >
                    助手名称与代码
                  </label>
                  <div className="h-9.5 flex items-center rounded-[9px] border border-[#E5E7EB] bg-[#FAFAFC] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#007AFF]/20 focus-within:border-[#007AFF] transition-all overflow-hidden">
                    <input
                      id="agent-name-input"
                      type="text"
                      maxLength={20}
                      value={name}
                      onChange={(e) => setName(e.target.value.slice(0, 20))}
                      placeholder="输入助手名称，如：门店急招补位助手"
                      className="flex-1 min-w-0 h-full px-3 bg-transparent text-[13px] font-medium text-[#1D1D1F] placeholder:text-[#9CA3AF] placeholder:font-normal focus:outline-none"
                    />
                    <span
                      className="h-5 w-px bg-[#E5E7EB] shrink-0"
                      aria-hidden="true"
                    />
                    <div className="flex items-center gap-1.5 pl-2.5 pr-1.5 h-full bg-[#F4F5F7]/70 shrink-0">
                      <span className="text-[11px] font-medium text-[#8E8E93] shrink-0">
                        代码
                      </span>
                      <input
                        id="agent-english-name-input"
                        type="text"
                        maxLength={48}
                        aria-label="助手代码"
                        value={englishName}
                        onChange={(e) =>
                          setEnglishName(
                            e.target.value.replace(/[^a-zA-Z0-9_\-]/g, '')
                          )
                        }
                        placeholder="linggong_dispatch_brain"
                        className="w-[138px] sm:w-[164px] h-full bg-transparent font-mono text-[12px] text-[#3A3A3C] placeholder:text-[#9CA3AF] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        disabled={!englishName.trim()}
                        aria-label="复制代码"
                        title={copiedCode ? '已复制' : '复制代码'}
                        className="w-6 h-6 rounded-[5px] hover:bg-white disabled:opacity-40 text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        {copiedCode ? (
                          <Check size={12} className="text-[#16A34A]" />
                        ) : (
                          <Copy size={12} />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {/* SETTING 1: Model & Workflow Source */}
                <div className="pt-3.5 border-t border-[#F0F0F4] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    {/* Model Selector */}
                    <div className="sm:col-span-5">
                      <label
                        htmlFor="agent-model-select"
                        className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1D1D1F] mb-1.5"
                      >
                        <Sparkles size={13} className="text-[#007AFF]" />
                        <span>模型</span>
                      </label>
                      <div className="relative">
                        <select
                          id="agent-model-select"
                          value={
                            modelConfig.mode === 'inherit'
                              ? '__inherit__'
                              : modelConfig.modelId
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__inherit__') {
                              setModelConfig((prev) => ({
                                ...prev,
                                mode: 'inherit',
                                modelId: runtimeDefaultModel.id,
                              }));
                            } else {
                              setModelConfig((prev) => ({
                                ...prev,
                                mode: 'override',
                                modelId: val,
                              }));
                            }
                          }}
                          className="w-full h-9 pl-3 pr-7 rounded-[9px] border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-white text-[12.5px] font-medium text-[#1D1D1F] appearance-none focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF] transition-all cursor-pointer"
                        >
                          <option value="__inherit__">
                            默认（{runtimeDefaultModel.name}）
                          </option>
                          {AVAILABLE_MODELS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.contextWindow})
                            </option>
                          ))}
                        </select>
                        <ChevronDown
                          size={13}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#8E8E93] truncate">
                        {effectiveModel.contextWindow} · {effectiveModel.note}
                      </p>
                    </div>

                    {/* Workflow Source Segmented Control */}
                    <div className="sm:col-span-7">
                      <div className="flex items-center gap-1.5 text-[13px] font-semibold text-[#1D1D1F] mb-1.5">
                        <GitBranch size={13} className="text-[#007AFF]" />
                        <span>业务流程来源</span>
                      </div>
                      <div
                        role="radiogroup"
                        aria-label="业务流程来源"
                        className="h-9 p-1 rounded-[9px] bg-[#F2F2F7] grid grid-cols-2 gap-1"
                      >
                        <button
                          type="button"
                          role="radio"
                          aria-checked={workflowSource.mode === 'agent-driven'}
                          onClick={() =>
                            handleWorkflowModeChange('agent-driven')
                          }
                          className={`rounded-[7px] text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap px-2 ${
                            workflowSource.mode === 'agent-driven'
                              ? 'bg-white text-[#1D1D1F] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                          }`}
                        >
                          Agent 自主推进
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={
                            workflowSource.mode === 'business-system'
                          }
                          onClick={() =>
                            handleWorkflowModeChange('business-system')
                          }
                          className={`rounded-[7px] text-[12px] font-semibold transition-all cursor-pointer whitespace-nowrap px-2 ${
                            workflowSource.mode === 'business-system'
                              ? 'bg-white text-[#007AFF] shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                          }`}
                        >
                          绑定业务系统流程
                        </button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#8E8E93] truncate">
                        {workflowSource.mode === 'agent-driven'
                          ? '适合调研、问答等任务，由模型自主规划调用步骤'
                          : '执行前先查单据阶段，系统放行才允许操作，防跳步'}
                      </p>
                    </div>
                  </div>

                  {/* Plain-language Business Workflow Binding Panel */}
                  <AnimatePresence initial={false}>
                    {workflowSource.mode === 'business-system' && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{
                          duration: 0.16,
                          ease: [0.16, 1, 0.3, 1],
                        }}
                        className="overflow-hidden"
                      >
                        {(() => {
                          const backingConnectorId =
                            selectedWorkflowConnector?.id ??
                            activeWorkflowPreset.mcpConnectorId;
                          const backingConnectorName =
                            selectedWorkflowConnector?.name ??
                            activeWorkflowPreset.mcpConnectorName;
                          const backingAuth =
                            connectorAuthConfigs[backingConnectorId] ??
                            getDefaultConnectorAuth(backingConnectorId);
                          const backingAuthLabel = getShortConnectorAuthLabel(
                            backingAuth.mode
                          );
                          const bizIdValue =
                            workflowSource.sampleBizId ??
                            activeWorkflowPreset.sampleBizId;

                          return (
                            <div className="pt-3 mt-1 border-t border-[#F0F0F4] space-y-3">
                              {/* Which Business Workflow Rules to Follow */}
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                                <span className="text-[12px] font-medium text-[#3A3A3C] whitespace-nowrap shrink-0">
                                  遵循业务流程
                                </span>
                                <div className="flex flex-wrap gap-1.5 flex-1">
                                  {WORKFLOW_API_PRESETS.map((preset) => {
                                    const active =
                                      activeWorkflowPreset.id === preset.id;
                                    return (
                                      <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() =>
                                          handleSelectWorkflowPreset(preset.id)
                                        }
                                        className={`h-7 px-3 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                                          active
                                            ? 'bg-[#007AFF] text-white font-semibold shadow-xs'
                                            : 'bg-white border border-[#E5E7EB] text-[#1D1D1F] hover:border-[#CBD5E1] hover:bg-[#FAFAFC]'
                                        }`}
                                      >
                                        {preset.label}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* Backing System Summary + On-Demand Probe Toggle */}
                              <div className="space-y-2.5">
                                <div className="rounded-[9px] border border-[#E5E7EB] bg-[#FAFAFC] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-[11.5px] text-[#6E6E73] shrink-0">
                                      校验来源系统
                                    </span>
                                    <span className="text-[12.5px] font-semibold text-[#1D1D1F] truncate">
                                      {backingConnectorName}
                                    </span>
                                    <span className="text-[#D1D5DB]" aria-hidden="true">
                                      ·
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#007AFF] whitespace-nowrap shrink-0">
                                      <KeyRound size={11} />
                                      <span>{backingAuthLabel}</span>
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-3 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        ensureWorkflowConnectorMounted(
                                          backingConnectorId
                                        );
                                        setExpandedAuthConnectors((prev) => ({
                                          ...prev,
                                          [backingConnectorId]: true,
                                        }));
                                      }}
                                      className="text-[11.5px] font-medium text-[#007AFF] hover:underline cursor-pointer whitespace-nowrap"
                                    >
                                      调整鉴权
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setShowWorkflowProbeBar((v) => !v)
                                      }
                                      className="text-[11.5px] font-medium text-[#3A3A3C] hover:text-[#007AFF] cursor-pointer whitespace-nowrap"
                                    >
                                      {showWorkflowProbeBar ? '收起联调' : '单号联调'}
                                    </button>
                                  </div>
                                </div>

                                {showWorkflowProbeBar && (
                                  <div className="flex items-center gap-2">
                                    <input
                                      id="workflow-sample-biz-id"
                                      type="text"
                                      value={bizIdValue}
                                      onChange={(e) =>
                                        setWorkflowSource((prev) => ({
                                          ...prev,
                                          mode: 'business-system',
                                          sampleBizId: e.target.value,
                                        }))
                                      }
                                      placeholder={`输入测试单号，如 ${activeWorkflowPreset.sampleBizId}`}
                                      className="flex-1 min-w-0 h-8.5 px-3 rounded-[9px] border border-[#E5E7EB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20 focus:border-[#007AFF] transition-all"
                                    />
                                    <button
                                      type="button"
                                      onClick={handleProbeWorkflowState}
                                      disabled={probingWorkflow}
                                      className="h-8.5 px-3 rounded-[9px] bg-[#007AFF] hover:bg-[#0066D6] disabled:opacity-65 text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      {probingWorkflow ? (
                                        <Loader2
                                          size={12.5}
                                          className="animate-spin"
                                        />
                                      ) : (
                                        <Radar size={13} />
                                      )}
                                      <span>测通接口</span>
                                    </button>
                                  </div>
                                )}
                              </div>

                              {!workflowProbeResult ? (
                                <p className="text-[11.5px] text-[#6E6E73] leading-relaxed">
                                  运行时会先校验单据所处阶段（如「
                                  <span className="font-medium text-[#1D1D1F]">
                                    {activeWorkflowPreset.stateLabel}
                                  </span>
                                  」），仅放行该阶段允许的动作，未验收或未审批前自动拦截越级操作。
                                </p>
                              ) : (
                                <div className="rounded-[10px] border border-[#BBF7D0] bg-[#F0FDF4]/60 px-3 py-2.5 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2 text-[12px]">
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] min-w-0 truncate">
                                      <CheckCircle2
                                        size={13}
                                        className="shrink-0"
                                      />
                                      <span className="truncate">
                                        接口已连通 · 当前处于「
                                        {workflowProbeResult.stateLabel}」
                                      </span>
                                    </span>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="font-mono text-[11px] text-[#15803D] tabular-nums">
                                        {workflowProbeResult.latencyMs}ms
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setShowProbeJson((v) => !v)
                                        }
                                        className="text-[11px] font-medium text-[#007AFF] hover:underline cursor-pointer whitespace-nowrap"
                                      >
                                        {showProbeJson ? '收起报文' : '查看报文'}
                                      </button>
                                    </div>
                                  </div>

                                  <div className="text-[11.5px] text-[#3A3A3C] leading-relaxed">
                                    <span className="text-[#6E6E73]">
                                      该阶段允许操作：
                                    </span>
                                    {workflowProbeResult.allowedActions.join(
                                      ' · '
                                    )}
                                  </div>

                                  {showProbeJson && (
                                    <pre className="p-2.5 rounded-[8px] bg-[#1C1C1E] text-[#E5E7EB] font-mono text-[11px] leading-relaxed overflow-x-auto">
                                      {JSON.stringify(
                                        workflowProbeResult.responseJson,
                                        null,
                                        2
                                      )}
                                    </pre>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* SETTING 2: Capabilities (Connectors with on-demand Auth Drawer + Skills) */}
                <div className="pt-3.5 border-t border-[#F0F0F4]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Blocks size={13.5} className="text-[#007AFF] shrink-0" />
                      <span className="text-[13px] font-semibold text-[#1D1D1F] shrink-0">
                        能力
                      </span>
                      <span className="text-[11.5px] text-[#8E8E93] truncate ml-0.5">
                        连接器提供动作，技能提供做法
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPopoverGroup(
                            openPopoverGroup === 'mcp' ? null : 'mcp'
                          );
                          setCustomCreatorGroup(null);
                        }}
                        className={`h-7 px-2.5 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          openPopoverGroup === 'mcp'
                            ? 'bg-[#007AFF] text-white'
                            : 'bg-[#F2F2F7] text-[#007AFF] hover:bg-[#E5E5EA]'
                        }`}
                      >
                        <Plus size={12} strokeWidth={2.4} />
                        <span>添加连接器</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenPopoverGroup(
                            openPopoverGroup === 'skill' ? null : 'skill'
                          );
                          setCustomCreatorGroup(null);
                        }}
                        className={`h-7 px-2.5 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                          openPopoverGroup === 'skill'
                            ? 'bg-[#007AFF] text-white'
                            : 'bg-[#F2F2F7] text-[#007AFF] hover:bg-[#E5E5EA]'
                        }`}
                      >
                        <Plus size={12} strokeWidth={2.4} />
                        <span>添加技能</span>
                      </button>
                    </div>
                  </div>

                  {mountedConnectors.length === 0 &&
                  mountedSkills.length === 0 ? (
                    <p className="text-[12px] text-[#9CA3AF] py-1">
                      暂未添加能力，点击右上角「+ 添加连接器」或「+ 添加技能」进行装配
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {/* Connectors: Compact 1-line summary by default, expandable auth drawer on demand */}
                      {mountedConnectors.length > 0 && (
                        <div className="space-y-1.5">
                          {mountedConnectors.map((asset) => {
                            const isMissingAuth =
                              asset.authStatus === 'missing-auth';
                            const authCfg =
                              connectorAuthConfigs[asset.id] ??
                              getDefaultConnectorAuth(asset.id);
                            const isAuthIncomplete =
                              hasIncompleteConnectorAuth(authCfg);
                            const isAuthExpanded = Boolean(
                              expandedAuthConnectors[asset.id]
                            );
                            const isApiKeyVisible = Boolean(
                              revealedApiKeys[asset.id]
                            );
                            const shortAuthLabel = getShortConnectorAuthLabel(
                              authCfg.mode
                            );
                            const activeAuthHint =
                              CONNECTOR_AUTH_OPTIONS.find(
                                (opt) => opt.id === authCfg.mode
                              )?.hint ?? '';
                            const healthRes =
                              localConnectorHealth[asset.id] ??
                              connectorHealthMap?.[asset.id] ??
                              null;
                            const effectiveActionCount = healthRes
                              ? healthRes.actions.filter((a) => a.effective)
                                  .length
                              : 0;
                            const toolCatalog = getConnectorToolCatalog(
                              asset.id,
                              asset.name
                            );
                            const allowedTools =
                              connectorAllowedTools[asset.id] ??
                              getDefaultAllowedTools(asset.id);

                            return (
                              <div
                                key={asset.id}
                                className={`rounded-[10px] border text-[12.5px] transition-colors ${
                                  isMissingAuth || isAuthIncomplete
                                    ? 'bg-[#FFFBEB]/70 border-[#FDE68A]'
                                    : 'bg-[#FAFAFC] border-[#E5E7EB]'
                                }`}
                              >
                                {/* Compact Single Row */}
                                <div className="flex items-center justify-between gap-2 px-3 py-2">
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <SquircleIcon
                                      glyph={asset.icon}
                                      gradient={asset.iconGradient}
                                      size="xs"
                                    />
                                    <span className="font-semibold text-[#1D1D1F] whitespace-nowrap">
                                      {asset.name}
                                    </span>
                                    <span className="text-[11px] font-medium text-[#007AFF] shrink-0">
                                      连接器
                                    </span>
                                    <span
                                      className="text-[#D1D5DB] hidden lg:inline"
                                      aria-hidden="true"
                                    >
                                      |
                                    </span>
                                    <span className="text-[11.5px] text-[#6E6E73] truncate hidden lg:inline">
                                      {asset.permissionSummary ??
                                        '标准 MCP 接口调用'}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {isMissingAuth && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onAuthorizeConnector(asset.id)
                                        }
                                        className="h-6 px-2 rounded-[7px] bg-[#D97706] hover:bg-[#B45309] text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                                      >
                                        <KeyRound size={10} />
                                        <span>去授权</span>
                                      </button>
                                    )}

                                      {healthRes && (
                                        <span
                                          className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-medium tabular-nums whitespace-nowrap ${
                                            healthRes.status === 'healthy'
                                              ? 'text-[#15803D]'
                                              : healthRes.status === 'partial'
                                              ? 'text-[#B45309]'
                                              : 'text-[#DC2626]'
                                          }`}
                                        >
                                          {healthRes.status === 'healthy' ? (
                                            <CheckCircle2 size={11.5} />
                                          ) : (
                                            <AlertTriangle size={11.5} />
                                          )}
                                          <span>
                                            {healthRes.status === 'failed'
                                              ? '鉴权失败'
                                              : `${effectiveActionCount}/${healthRes.actions.length} 动作`}
                                          </span>
                                        </span>
                                      )}

                                      {/* Tool Allowlist Picker Button next to SSO Passthrough */}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setToolPickerConnectorId(asset.id)
                                        }
                                        title="勾选该 Agent 允许调用的具体 MCP Tool，锁死安全边界"
                                        className="h-6 px-2 rounded-[7px] border border-[#E5E7EB] bg-white hover:border-[#007AFF] hover:text-[#007AFF] text-[#3A3A3C] text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
                                      >
                                        <ListChecks
                                          size={10.5}
                                          className="text-[#007AFF]"
                                        />
                                        <span>
                                          选动作 {allowedTools.length}/
                                          {toolCatalog.length}
                                        </span>
                                      </button>

                                      {/* On-demand Auth Config Toggle */}
                                      <button
                                        type="button"
                                        aria-expanded={isAuthExpanded}
                                        onClick={() =>
                                          setExpandedAuthConnectors((prev) => ({
                                            ...prev,
                                            [asset.id]: !prev[asset.id],
                                          }))
                                        }
                                        className={`h-6 px-2 rounded-[7px] border text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                                          isAuthIncomplete
                                            ? 'border-[#F59E0B] bg-white text-[#B45309]'
                                            : isAuthExpanded
                                            ? 'border-[#007AFF] bg-[#EFF6FF] text-[#007AFF]'
                                            : 'border-[#E5E7EB] bg-white text-[#3A3A3C] hover:border-[#CBD5E1]'
                                        }`}
                                      >
                                        <KeyRound
                                          size={10}
                                          className={
                                            isAuthIncomplete
                                              ? 'text-[#D97706]'
                                              : 'text-[#007AFF]'
                                          }
                                        />
                                        <span>
                                          {isAuthIncomplete
                                            ? `${shortAuthLabel} · 待完善`
                                            : shortAuthLabel}
                                        </span>
                                        <ChevronDown
                                          size={11}
                                          className={`transition-transform duration-150 ${
                                            isAuthExpanded ? 'rotate-180' : ''
                                          }`}
                                        />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          toggleAssetInGroup('mcp', asset.id)
                                        }
                                        aria-label={`移除 ${asset.name}`}
                                        className="w-5 h-5 rounded-full text-[#8E8E93] hover:text-[#1D1D1F] hover:bg-black/[0.06] inline-flex items-center justify-center transition-colors cursor-pointer"
                                      >
                                        <X size={12} strokeWidth={2.4} />
                                      </button>
                                    </div>
                                  </div>

                                {/* On-demand Expandable Auth Configuration Drawer */}
                                <AnimatePresence initial={false}>
                                  {isAuthExpanded && (
                                    <motion.div
                                      initial={{ height: 0, opacity: 0 }}
                                      animate={{ height: 'auto', opacity: 1 }}
                                      exit={{ height: 0, opacity: 0 }}
                                      transition={{
                                        duration: 0.16,
                                        ease: [0.16, 1, 0.3, 1],
                                      }}
                                      className="overflow-hidden"
                                    >
                                      <div className="px-3 pb-3 pt-2.5 border-t border-black/[0.06] bg-white/80 space-y-2.5">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                          <label
                                            htmlFor={`connector-auth-mode-${asset.id}`}
                                            className="text-[11.5px] font-medium text-[#3A3A3C] shrink-0"
                                          >
                                            鉴权方式
                                          </label>
                                          <div className="relative flex-1 sm:max-w-[240px]">
                                            <KeyRound
                                              size={11}
                                              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#007AFF] pointer-events-none"
                                            />
                                            <select
                                              id={`connector-auth-mode-${asset.id}`}
                                              aria-label={`${asset.name} 鉴权方式`}
                                              value={authCfg.mode}
                                              onChange={(e) =>
                                                handleConnectorAuthModeChange(
                                                  asset.id,
                                                  e.target
                                                    .value as ConnectorAuthMode
                                                )
                                              }
                                              className="w-full h-7 pl-7 pr-7 rounded-[7px] border border-[#D1D5DB] bg-white text-[11.5px] font-medium text-[#1D1D1F] appearance-none focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 cursor-pointer"
                                            >
                                              {CONNECTOR_AUTH_OPTIONS.map(
                                                (opt) => (
                                                  <option
                                                    key={opt.id}
                                                    value={opt.id}
                                                  >
                                                    {opt.label}
                                                  </option>
                                                )
                                              )}
                                            </select>
                                            <ChevronDown
                                              size={11}
                                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
                                            />
                                          </div>
                                        </div>

                                        {authCfg.mode === 'oauth2' && (
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <div>
                                              <label
                                                htmlFor={`connector-auth-field1-${asset.id}`}
                                                className="block text-[11px] font-medium text-[#6E6E73] mb-1"
                                              >
                                                OAuth Client ID / 应用标识
                                              </label>
                                              <input
                                                id={`connector-auth-field1-${asset.id}`}
                                                type="text"
                                                value={
                                                  authCfg.oauthClientId ?? ''
                                                }
                                                onChange={(e) =>
                                                  handleConnectorAuthFieldChange(
                                                    asset.id,
                                                    'oauthClientId',
                                                    e.target.value
                                                  )
                                                }
                                                placeholder="如 cli_a6f92e1b8d40c00b"
                                                className="w-full h-7 px-2.5 rounded-[7px] border border-[#D1D5DB] bg-white font-mono text-[11.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                              />
                                            </div>
                                            <div>
                                              <label
                                                htmlFor={`connector-auth-field2-${asset.id}`}
                                                className="block text-[11px] font-medium text-[#6E6E73] mb-1"
                                              >
                                                授权范围 (Scope)
                                              </label>
                                              <input
                                                id={`connector-auth-field2-${asset.id}`}
                                                type="text"
                                                value={authCfg.oauthScope ?? ''}
                                                onChange={(e) =>
                                                  handleConnectorAuthFieldChange(
                                                    asset.id,
                                                    'oauthScope',
                                                    e.target.value
                                                  )
                                                }
                                                placeholder="如 docx:document:readonly"
                                                className="w-full h-7 px-2.5 rounded-[7px] border border-[#D1D5DB] bg-white font-mono text-[11.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {authCfg.mode === 'sso-passthrough' && (
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <div>
                                              <label
                                                htmlFor={`connector-auth-field1-${asset.id}`}
                                                className="block text-[11px] font-medium text-[#6E6E73] mb-1"
                                              >
                                                透传 Header 名称
                                              </label>
                                              <input
                                                id={`connector-auth-field1-${asset.id}`}
                                                type="text"
                                                value={
                                                  authCfg.ssoHeaderName ?? ''
                                                }
                                                onChange={(e) =>
                                                  handleConnectorAuthFieldChange(
                                                    asset.id,
                                                    'ssoHeaderName',
                                                    e.target.value
                                                  )
                                                }
                                                placeholder="如 Authorization"
                                                className="w-full h-7 px-2.5 rounded-[7px] border border-[#D1D5DB] bg-white font-mono text-[11.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                              />
                                            </div>
                                            <div>
                                              <label
                                                htmlFor={`connector-auth-field2-${asset.id}`}
                                                className="block text-[11px] font-medium text-[#6E6E73] mb-1"
                                              >
                                                目标服务受众 (Audience)
                                              </label>
                                              <input
                                                id={`connector-auth-field2-${asset.id}`}
                                                type="text"
                                                value={
                                                  authCfg.ssoAudience ?? ''
                                                }
                                                onChange={(e) =>
                                                  handleConnectorAuthFieldChange(
                                                    asset.id,
                                                    'ssoAudience',
                                                    e.target.value
                                                  )
                                                }
                                                placeholder="如 lexiang-rag.corp.internal"
                                                className="w-full h-7 px-2.5 rounded-[7px] border border-[#D1D5DB] bg-white font-mono text-[11.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                              />
                                            </div>
                                          </div>
                                        )}

                                        {authCfg.mode === 'api-key' && (
                                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <div>
                                              <label
                                                htmlFor={`connector-auth-field1-${asset.id}`}
                                                className="block text-[11px] font-medium text-[#6E6E73] mb-1"
                                              >
                                                注入 Header 名称
                                              </label>
                                              <input
                                                id={`connector-auth-field1-${asset.id}`}
                                                type="text"
                                                value={
                                                  authCfg.apiKeyHeader ?? ''
                                                }
                                                onChange={(e) =>
                                                  handleConnectorAuthFieldChange(
                                                    asset.id,
                                                    'apiKeyHeader',
                                                    e.target.value
                                                  )
                                                }
                                                placeholder="如 X-API-Key"
                                                className="w-full h-7 px-2.5 rounded-[7px] border border-[#D1D5DB] bg-white font-mono text-[11.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                              />
                                            </div>
                                            <div>
                                              <label
                                                htmlFor={`connector-auth-field2-${asset.id}`}
                                                className="block text-[11px] font-medium text-[#6E6E73] mb-1"
                                              >
                                                API Key / Vault 密钥引用
                                              </label>
                                              <div className="relative">
                                                <input
                                                  id={`connector-auth-field2-${asset.id}`}
                                                  type={
                                                    isApiKeyVisible
                                                      ? 'text'
                                                      : 'password'
                                                  }
                                                  autoComplete="off"
                                                  value={
                                                    authCfg.apiKeyValue ?? ''
                                                  }
                                                  onChange={(e) =>
                                                    handleConnectorAuthFieldChange(
                                                      asset.id,
                                                      'apiKeyValue',
                                                      e.target.value
                                                    )
                                                  }
                                                  placeholder="输入密钥或 vault:// 路径"
                                                  className="w-full h-7 pl-2.5 pr-8 rounded-[7px] border border-[#D1D5DB] bg-white font-mono text-[11.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                                />
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setRevealedApiKeys(
                                                      (prev) => ({
                                                        ...prev,
                                                        [asset.id]:
                                                          !prev[asset.id],
                                                      })
                                                    )
                                                  }
                                                  aria-label={
                                                    isApiKeyVisible
                                                      ? '隐藏密钥'
                                                      : '显示密钥'
                                                  }
                                                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded text-[#8E8E93] hover:text-[#1D1D1F] inline-flex items-center justify-center cursor-pointer"
                                                >
                                                  {isApiKeyVisible ? (
                                                    <EyeOff size={12} />
                                                  ) : (
                                                    <Eye size={12} />
                                                  )}
                                                </button>
                                              </div>
                                            </div>
                                          </div>
                                        )}

                                        <p className="text-[11px] text-[#8E8E93]">
                                          {activeAuthHint}
                                        </p>

                                        <ConnectorAuthHealthPanel
                                          asset={asset}
                                          authConfig={authCfg}
                                          result={healthRes}
                                          onResult={(nextRes) => {
                                            setLocalConnectorHealth((prev) => ({
                                              ...prev,
                                              [asset.id]: nextRes,
                                            }));
                                            onUpdateConnectorHealth?.(
                                              asset.id,
                                              nextRes
                                            );
                                          }}
                                          compact
                                        />
                                      </div>
                                    </motion.div>
                                  )}
                                </AnimatePresence>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Skills rendered as compact typed capsules */}
                      {mountedSkills.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {mountedSkills.map((asset) => (
                            <span
                              key={asset.id}
                              className="inline-flex items-center gap-1.5 h-[30px] pl-1.5 pr-2 rounded-full bg-[#F3F4F6] text-[#1D1D1F] text-[12.5px] font-medium border border-black/[0.04]"
                            >
                              <SquircleIcon
                                glyph={asset.icon}
                                gradient={asset.iconGradient}
                                size="xs"
                              />
                              <span className="leading-none">{asset.name}</span>
                              <span className="text-[10.5px] text-[#6E6E73] leading-none">
                                · 技能
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  toggleAssetInGroup('skill', asset.id)
                                }
                                aria-label={`移除 ${asset.name}`}
                                className="w-4 h-4 rounded-full text-[#8E8E93] hover:text-[#1D1D1F] hover:bg-black/[0.07] inline-flex items-center justify-center transition-colors cursor-pointer ml-0.5"
                              >
                                <X size={11} strokeWidth={2.4} />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {renderAssetPickerPopover('mcp', '连接器')}
                  {renderAssetPickerPopover('skill', '技能')}
                </div>

                {/* SETTING 3: Collapsible Advanced Settings (运行内核, 协作助手, UI 组件, 推理参数) */}
                <div
                  ref={advancedSectionRef}
                  className="pt-3.5 border-t border-[#F0F0F4]"
                >
                  <button
                    type="button"
                    aria-expanded={advancedExpanded}
                    onClick={() => {
                      setAdvancedExpanded((v) => !v);
                      if (advancedExpanded) {
                        setOpenPopoverGroup(null);
                        setCustomCreatorGroup(null);
                      }
                    }}
                    className="w-full py-1 flex items-center justify-between gap-3 transition-colors cursor-pointer text-left group"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <SlidersHorizontal
                        size={13.5}
                        className="text-[#007AFF] shrink-0"
                      />
                      <span className="text-[13px] font-semibold text-[#1D1D1F] whitespace-nowrap">
                        高级配置
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="text-[11.5px] font-mono tabular-nums text-[#8E8E93] whitespace-nowrap hidden sm:inline">
                        {mode === 'create'
                          ? '默认参数 · 按需展开'
                          : (() => {
                              const enabledCount = [
                                interactionCapabilities.allowLongTaskWait,
                                interactionCapabilities.allowAskUser,
                                interactionCapabilities.allowSuggestNext,
                              ].filter(Boolean).length;
                              const extraCount =
                                mountedSubagents.length + mountedUis.length;
                              return extraCount > 0
                                ? `轮数 ${maxReasoningTurns} · 扩展 ${extraCount} · 交互 ${enabledCount}/3`
                                : `轮数 ${maxReasoningTurns} · 交互 ${enabledCount}/3`;
                            })()}
                      </span>
                      <span className="text-[12px] font-medium text-[#007AFF] group-hover:underline whitespace-nowrap">
                        {advancedExpanded ? '收起' : '展开'}
                      </span>
                    </div>
                  </button>

                  <AnimatePresence initial={false}>
                    {advancedExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="mt-2 divide-y divide-[#E5E5EA] border-t border-[#E5E5EA]">
                          {/* Advanced 1: Sub-Agents (专家能力优先) */}
                          <div className="py-3.5">
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                <span className="text-[13px] font-semibold text-[#1D1D1F]">
                                  引用专家能力（协作助手）
                                </span>
                                <span className="text-[11.5px] text-[#8E8E93]">
                                  需要独立上下文委派专业子任务时按需引入
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenPopoverGroup(
                                    openPopoverGroup === 'subagent'
                                      ? null
                                      : 'subagent'
                                  );
                                  setCustomCreatorGroup(null);
                                }}
                                className={`h-7 px-2.5 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  openPopoverGroup === 'subagent'
                                    ? 'bg-[#007AFF] text-white'
                                    : 'bg-[#F2F2F7] text-[#007AFF] hover:bg-[#E5E5EA]'
                                }`}
                              >
                                <Plus size={12} strokeWidth={2.4} />
                                <span>引用专家</span>
                              </button>
                            </div>

                            {mountedSubagents.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {mountedSubagents.map((asset) => (
                                  <span
                                    key={asset.id}
                                    className="inline-flex items-center gap-1.5 h-[30px] pl-1.5 pr-2 rounded-full bg-[#F3F4F6] text-[#1D1D1F] text-[12.5px] font-medium border border-black/[0.04]"
                                  >
                                    <SquircleIcon
                                      glyph={asset.icon}
                                      gradient={asset.iconGradient}
                                      size="xs"
                                      avatarInitials={asset.avatarInitials}
                                    />
                                    <span className="leading-none">
                                      {asset.name}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleAssetInGroup('subagent', asset.id)
                                      }
                                      aria-label={`移除 ${asset.name}`}
                                      className="w-4 h-4 rounded-full text-[#8E8E93] hover:text-[#1D1D1F] hover:bg-black/[0.07] inline-flex items-center justify-center transition-colors cursor-pointer ml-0.5"
                                    >
                                      <X size={11} strokeWidth={2.4} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[12px] text-[#9CA3AF]">
                                暂未引用专家能力，默认由主 Agent 直接完成执行。
                              </p>
                            )}
                            {renderAssetPickerPopover('subagent', '专家助手')}
                          </div>

                          {/* Advanced 2: UI Components */}
                          <div className="py-3.5">
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-baseline gap-2 flex-wrap min-w-0">
                                <span className="text-[13px] font-semibold text-[#1D1D1F]">
                                  UI 组件
                                </span>
                                <span className="text-[11.5px] text-[#8E8E93]">
                                  负责展示与收集操作，实际审批权限由业务系统校验
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenPopoverGroup(
                                    openPopoverGroup === 'ui' ? null : 'ui'
                                  );
                                  setCustomCreatorGroup(null);
                                }}
                                className={`h-7 px-2.5 rounded-[8px] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  openPopoverGroup === 'ui'
                                    ? 'bg-[#007AFF] text-white'
                                    : 'bg-[#F2F2F7] text-[#007AFF] hover:bg-[#E5E5EA]'
                                }`}
                              >
                                <Plus size={12} strokeWidth={2.4} />
                                <span>添加组件</span>
                              </button>
                            </div>

                            {mountedUis.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {mountedUis.map((asset) => (
                                  <span
                                    key={asset.id}
                                    className="inline-flex items-center gap-1.5 h-[30px] pl-1.5 pr-2 rounded-full bg-[#F3F4F6] text-[#1D1D1F] text-[12.5px] font-medium border border-black/[0.04]"
                                  >
                                    <SquircleIcon
                                      glyph={asset.icon}
                                      gradient={asset.iconGradient}
                                      size="xs"
                                    />
                                    <span className="leading-none">
                                      {asset.name}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        toggleAssetInGroup('ui', asset.id)
                                      }
                                      aria-label={`移除 ${asset.name}`}
                                      className="w-4 h-4 rounded-full text-[#8E8E93] hover:text-[#1D1D1F] hover:bg-black/[0.07] inline-flex items-center justify-center transition-colors cursor-pointer ml-0.5"
                                    >
                                      <X size={11} strokeWidth={2.4} />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <p className="text-[12px] text-[#9CA3AF]">
                                暂未挂载交互组件，需要数据表格或审批确认卡片时再添加。
                              </p>
                            )}
                            {renderAssetPickerPopover('ui', 'UI 组件')}
                          </div>

                          {/* Advanced 3: Max Reasoning Turns */}
                          <div className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                              <label
                                htmlFor="agent-max-turns"
                                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#1D1D1F]"
                              >
                                <Repeat size={13} className="text-[#007AFF]" />
                                <span>最大推理轮数</span>
                              </label>
                              <p className="text-[11.5px] text-[#8E8E93] mt-0.5">
                                限制单次任务工具调用与规划的最高循环次数（1–30 轮），防止死循环
                              </p>
                            </div>
                            <div className="h-8 w-[132px] rounded-[8px] border border-[#D1D5DB] bg-[#FAFAFC] flex items-center overflow-hidden focus-within:ring-2 focus-within:ring-[#007AFF]/25 focus-within:border-[#007AFF] focus-within:bg-white transition-all shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setMaxReasoningTurns((v) => Math.max(1, v - 1))
                                }
                                disabled={maxReasoningTurns <= 1}
                                aria-label="减少最大推理轮数"
                                className="w-8 h-full inline-flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.04] disabled:opacity-35 transition-colors cursor-pointer shrink-0 border-r border-[#E5E7EB]"
                              >
                                <Minus size={12.5} />
                              </button>
                              <input
                                id="agent-max-turns"
                                type="number"
                                min={1}
                                max={30}
                                value={maxReasoningTurns}
                                onChange={(e) => {
                                  const parsed = parseInt(e.target.value, 10);
                                  if (!Number.isNaN(parsed)) {
                                    setMaxReasoningTurns(
                                      Math.min(30, Math.max(1, parsed))
                                    );
                                  }
                                }}
                                className="w-full h-full bg-transparent text-center font-mono text-[12.5px] font-semibold text-[#1D1D1F] tabular-nums focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                              />
                              <span className="text-[11px] text-[#8E8E93] pr-1.5 shrink-0">
                                轮
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setMaxReasoningTurns((v) => Math.min(30, v + 1))
                                }
                                disabled={maxReasoningTurns >= 30}
                                aria-label="增加最大推理轮数"
                                className="w-8 h-full inline-flex items-center justify-center text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.04] disabled:opacity-35 transition-colors cursor-pointer shrink-0 border-l border-[#E5E7EB]"
                              >
                                <Plus size={12.5} />
                              </button>
                            </div>
                          </div>

                          {/* Advanced 4: Model Inference Parameters */}
                          <div className="py-3.5">
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div className="flex items-baseline gap-2 flex-wrap">
                                <span className="text-[13px] font-semibold text-[#1D1D1F]">
                                  模型推理参数
                                </span>
                                <span className="text-[11.5px] text-[#8E8E93]">
                                  Temperature、Top P 与最大输出 Token
                                </span>
                              </div>
                              {!isInferenceDefault && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setModelConfig((prev) => ({
                                      ...prev,
                                      ...DEFAULT_INFERENCE_PARAMS,
                                    }))
                                  }
                                  className="text-[11.5px] font-medium text-[#007AFF] hover:text-[#0066D6] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <RotateCcw size={11} />
                                  <span>恢复默认</span>
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <div>
                                <div className="flex items-center justify-between text-[12px] mb-1.5">
                                  <span className="font-medium text-[#3A3A3C]">
                                    Temperature
                                  </span>
                                  <span className="font-mono font-semibold text-[#1D1D1F] tabular-nums">
                                    {modelConfig.temperature.toFixed(2)}
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0}
                                  max={1}
                                  step={0.05}
                                  value={modelConfig.temperature}
                                  onChange={(e) =>
                                    setModelConfig((prev) => ({
                                      ...prev,
                                      temperature: parseFloat(e.target.value),
                                    }))
                                  }
                                  className="w-full accent-[#007AFF] cursor-pointer"
                                />
                              </div>

                              <div>
                                <div className="flex items-center justify-between text-[12px] mb-1.5">
                                  <span className="font-medium text-[#3A3A3C]">
                                    Top P
                                  </span>
                                  <span className="font-mono font-semibold text-[#1D1D1F] tabular-nums">
                                    {modelConfig.topP.toFixed(2)}
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min={0.1}
                                  max={1}
                                  step={0.05}
                                  value={modelConfig.topP}
                                  onChange={(e) =>
                                    setModelConfig((prev) => ({
                                      ...prev,
                                      topP: parseFloat(e.target.value),
                                    }))
                                  }
                                  className="w-full accent-[#007AFF] cursor-pointer"
                                />
                              </div>

                              <div>
                                <label
                                  htmlFor="agent-max-tokens"
                                  className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5"
                                >
                                  最大输出 Token
                                </label>
                                <select
                                  id="agent-max-tokens"
                                  value={modelConfig.maxTokens}
                                  onChange={(e) =>
                                    setModelConfig((prev) => ({
                                      ...prev,
                                      maxTokens: Number(e.target.value),
                                    }))
                                  }
                                  className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-[#FAFAFC] focus:bg-white font-mono text-[12px] text-[#1D1D1F] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25"
                                >
                                  <option value={1024}>1,024</option>
                                  <option value={2048}>2,048</option>
                                  <option value={4096}>4,096</option>
                                  <option value={8192}>8,192</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          {/* Advanced 5: Interaction & Task Switches */}
                          <div className="py-3.5">
                            <div className="flex items-baseline justify-between gap-2 mb-2">
                              <span className="text-[13px] font-semibold text-[#1D1D1F]">
                                任务与交互能力
                              </span>
                              <span className="text-[11.5px] text-[#8E8E93]">
                                控制长任务等待、主动追问与下一步引导行为
                              </span>
                            </div>
                            <div className="divide-y divide-[#F0F0F4]">
                              {(
                                [
                                  {
                                    key: 'allowLongTaskWait',
                                    label: '允许等待长任务',
                                    desc: '调用异步外呼、批量筛查等耗时工具时，允许挂起并持续等待回调结果',
                                  },
                                  {
                                    key: 'allowAskUser',
                                    label: '允许向用户提问',
                                    desc: '关键条件缺失或存在歧义时，允许主动向用户发起澄清提问',
                                  },
                                  {
                                    key: 'allowSuggestNext',
                                    label: '允许建议下一步',
                                    desc: '回复末尾自动给出「猜你想问」快捷建议，辅助用户一键推进流程',
                                  },
                                ] as const
                              ).map((item) => {
                                const checked = interactionCapabilities[item.key];
                                return (
                                  <div
                                    key={item.key}
                                    className="py-2.5 first:pt-1 last:pb-0 flex items-center justify-between gap-4"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[12.5px] font-semibold text-[#1D1D1F]">
                                        {item.label}
                                      </div>
                                      <div className="text-[11px] text-[#6E6E73] mt-0.5 leading-snug">
                                        {item.desc}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      role="switch"
                                      aria-checked={checked}
                                      aria-label={item.label}
                                      onClick={() =>
                                        setInteractionCapabilities((prev) => ({
                                          ...prev,
                                          [item.key]: !prev[item.key],
                                        }))
                                      }
                                      className={`w-[38px] h-[22px] rounded-full p-[2px] transition-colors cursor-pointer shrink-0 ${
                                        checked ? 'bg-[#007AFF]' : 'bg-[#D1D5DB]'
                                      }`}
                                    >
                                      <span
                                        className={`block w-[18px] h-[18px] rounded-full bg-white shadow-xs transition-transform ${
                                          checked
                                            ? 'translate-x-[16px]'
                                            : 'translate-x-0'
                                        }`}
                                      />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>

                          {/* Advanced 6: Runtime Engine (Long-term Vision) */}
                          {!isPhase1 && (
                            <div className="py-3.5">
                              <div className="flex items-baseline justify-between gap-2 mb-1.5">
                                <label
                                  htmlFor="agent-runtime-select"
                                  className="text-[13px] font-semibold text-[#1D1D1F] inline-flex items-center gap-1.5"
                                >
                                  <Cpu size={13} className="text-[#007AFF]" />
                                  <span>运行内核</span>
                                </label>
                                <span className="text-[11.5px] text-[#8E8E93]">
                                  决定底层调度循环与默认模型继承策略
                                </span>
                              </div>
                              <div className="relative">
                                <select
                                  id="agent-runtime-select"
                                  value={runtimeId}
                                  onChange={(e) => setRuntimeId(e.target.value)}
                                  className="w-full h-9 pl-3 pr-8 rounded-[9px] border border-[#E5E7EB] bg-[#F9FAFB] hover:bg-white text-[12.5px] font-medium text-[#1D1D1F] appearance-none focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF] cursor-pointer"
                                >
                                  {runtimes.map((rt) => (
                                    <option key={rt.id} value={rt.id}>
                                      {rt.name}（{rt.version}）
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown
                                  size={13}
                                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6E6E73] pointer-events-none"
                                />
                              </div>
                              {selectedRuntime?.shortDesc && (
                                <p className="mt-1 text-[11.5px] text-[#8E8E93]">
                                  {selectedRuntime.shortDesc}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
              </div>
              </div>
            </div>

            {/* Sticky Footer: Blocking Pre-flight Status + Save Config / Try in Lab */}
            <div className="px-6 py-3.5 border-t border-[#E5E7EB] bg-[#FAFAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2 min-w-0 text-[12px]">
                {preflightCheck.level === 'warning' ? (
                  <div className="flex items-center gap-2 min-w-0 flex-wrap">
                    <AlertTriangle
                      size={14}
                      className="text-[#D97706] shrink-0"
                    />
                    <span className="text-[#92400E] font-semibold">
                      {preflightCheck.title}
                    </span>
                    <span className="text-[#6E6E73] truncate">
                      · {preflightCheck.impact}
                    </span>
                    {preflightCheck.actionLabel && preflightCheck.onAction && (
                      <button
                        type="button"
                        onClick={preflightCheck.onAction}
                        className="text-[#007AFF] hover:underline font-semibold cursor-pointer whitespace-nowrap"
                      >
                        {preflightCheck.actionLabel}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 min-w-0">
                    <ShieldCheck
                      size={14}
                      className="text-[#16A34A] shrink-0"
                    />
                    <span className="text-[#15803D] font-semibold shrink-0">
                      {preflightCheck.title}
                    </span>
                    <span className="text-[#6E6E73] truncate">
                      · {preflightCheck.impact}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => onSave(buildResultProject())}
                  className="h-9 px-4 rounded-full bg-white hover:bg-[#F2F2F7] border border-[#D1D5DB] text-[#1D1D1F] text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  {mode === 'create' ? '保存助手' : '保存配置'}
                </button>
                <button
                  type="button"
                  onClick={() => onTryInLab(buildResultProject())}
                  className="h-9 px-5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 shadow-[0_1px_2px_rgba(0,122,255,0.28)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <FlaskConical size={13} />
                  <span>{mode === 'create' ? '创建并试跑' : '去 Lab 试跑'}</span>
                </button>
              </div>
            </div>

            {/* Centered MCP Connector Tool Allowlist Modal (选动作 · 锁死安全边界) */}
            {toolPickerConnectorId &&
              (() => {
                const targetConnector = assets.find(
                  (a) => a.id === toolPickerConnectorId
                );
                if (!targetConnector) return null;
                const catalog = getConnectorToolCatalog(
                  targetConnector.id,
                  targetConnector.name
                );
                const selectedSet = new Set(
                  connectorAllowedTools[targetConnector.id] ??
                    getDefaultAllowedTools(targetConnector.id)
                );
                const hasHighRiskChecked = catalog.some(
                  (t) => t.highRisk && selectedSet.has(t.name)
                );

                const toggleTool = (toolName: string) => {
                  setConnectorAllowedTools((prev) => {
                    const current = new Set(
                      prev[targetConnector.id] ??
                        getDefaultAllowedTools(targetConnector.id)
                    );
                    if (current.has(toolName)) current.delete(toolName);
                    else current.add(toolName);
                    return {
                      ...prev,
                      [targetConnector.id]: Array.from(current),
                    };
                  });
                };

                const selectReadonlyOnly = () => {
                  setConnectorAllowedTools((prev) => ({
                    ...prev,
                    [targetConnector.id]: catalog
                      .filter((t) => t.accessMode === 'read')
                      .map((t) => t.name),
                  }));
                };

                const selectAllSafe = () => {
                  setConnectorAllowedTools((prev) => ({
                    ...prev,
                    [targetConnector.id]: catalog
                      .filter((t) => !t.highRisk)
                      .map((t) => t.name),
                  }));
                };

                return (
                  <div
                    className="fixed inset-0 z-[70] bg-black/35 backdrop-blur-[4px] flex items-center justify-center p-4"
                    onClick={() => setToolPickerConnectorId(null)}
                  >
                    <div
                      role="dialog"
                      aria-modal="true"
                      aria-label={`配置 ${targetConnector.name} 允许调用的 MCP 动作`}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full max-w-[560px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.24)] border border-black/[0.08] overflow-hidden flex flex-col max-h-[82vh]"
                    >
                      <div className="px-5 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <SquircleIcon
                            glyph={targetConnector.icon}
                            gradient={targetConnector.iconGradient}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <h3 className="text-[15px] font-bold text-[#1D1D1F] truncate">
                              选动作 · {targetConnector.name}
                            </h3>
                            <p className="text-[12px] text-[#6E6E73] mt-0.5 truncate">
                              勾选该 Agent 允许调用的具体 Tool，未勾选动作将在 MCP 网关硬拦截
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setToolPickerConnectorId(null)}
                          aria-label="关闭动作配置弹窗"
                          className="w-7 h-7 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer shrink-0"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <div className="px-5 py-2.5 border-b border-[#F2F2F7] bg-[#FAFAFC] flex items-center justify-between gap-2 text-[12px]">
                        <span className="text-[#6E6E73] tabular-nums">
                          已授权{' '}
                          <strong className="text-[#1D1D1F]">
                            {selectedSet.size}
                          </strong>{' '}
                          / {catalog.length} 个 MCP Tool
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={selectReadonlyOnly}
                            className="h-6 px-2.5 rounded-[6px] bg-white border border-[#E5E7EB] hover:border-[#007AFF] hover:text-[#007AFF] text-[#3A3A3C] text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                          >
                            仅选只读
                          </button>
                          <button
                            type="button"
                            onClick={selectAllSafe}
                            className="h-6 px-2.5 rounded-[6px] bg-white border border-[#E5E7EB] hover:border-[#007AFF] hover:text-[#007AFF] text-[#3A3A3C] text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                          >
                            全选安全动作
                          </button>
                        </div>
                      </div>

                      <div className="p-4 space-y-2 overflow-y-auto">
                        {catalog.map((tool) => {
                          const checked = selectedSet.has(tool.name);
                          return (
                            <label
                              key={tool.name}
                              className={`flex items-start gap-3 p-3 rounded-[11px] border transition-colors cursor-pointer ${
                                tool.highRisk && checked
                                  ? 'border-[#FCA5A5] bg-[#FEF2F2]/60'
                                  : checked
                                  ? 'border-[#BFDBFE] bg-[#F5F9FF]/60'
                                  : 'border-[#E5E7EB] bg-white hover:bg-[#FAFAFC]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleTool(tool.name)}
                                className="mt-0.5 rounded border-[#D1D5DB] accent-[#007AFF] cursor-pointer"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <span className="text-[13px] font-semibold text-[#1D1D1F]">
                                    {tool.label}
                                  </span>
                                  <span
                                    className={`text-[11px] font-semibold whitespace-nowrap ${
                                      tool.highRisk
                                        ? 'text-[#DC2626]'
                                        : tool.accessMode === 'read'
                                        ? 'text-[#15803D]'
                                        : 'text-[#B45309]'
                                    }`}
                                  >
                                    {tool.highRisk
                                      ? '高危写入 · 建议禁用'
                                      : tool.accessMode === 'read'
                                      ? '只读'
                                      : tool.requiresConfirm
                                      ? '写入 · 需人工确认'
                                      : '写入'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px] text-[#6E6E73]">
                                  <code className="font-mono text-[#3A3A3C]">
                                    {tool.name}
                                  </code>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono text-[#8E8E93]">
                                    scope: {tool.requiredScope}
                                  </span>
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <div className="px-5 py-3.5 border-t border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-3">
                        <div className="text-[11.5px] min-w-0">
                          {hasHighRiskChecked ? (
                            <span className="inline-flex items-center gap-1.5 text-[#DC2626] font-medium">
                              <ShieldAlert size={13} className="shrink-0" />
                              <span className="truncate">
                                已勾选高危资金打款动作，生产环境请务必开启审批拦截
                              </span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[#15803D] font-medium">
                              <ShieldCheck size={13} className="shrink-0" />
                              <span className="truncate">
                                高危打款动作已锁定禁用，符合最小权限边界
                              </span>
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setToolPickerConnectorId(null)}
                          className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          确认权限边界
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
