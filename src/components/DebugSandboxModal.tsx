import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Edit3,
  Flag,
  Flame,
  Loader2,
  Play,
  RefreshCw,
  Rocket,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import {
  AgentProject,
  AssetItem,
  BenchmarkEvalCase,
  ChatMessage,
  FeedbackClusterKey,
  FeedbackItem,
  TraceJumpTarget,
  TraceStep,
  UiFoundationConfig,
  UserRole,
} from '../types';
import { FEEDBACK_CLUSTERS, resolveEffectiveModel } from '../data/mockData';
import {
  PACKAGED_100_TEST_CASES,
  PackagedTestCase,
} from '../data/testSuites';
import { buildFollowUpMessage, simulateAgentTurn } from '../utils/simulator';
import { InteractiveAgentUI } from './InteractiveAgentUI';
import { KernelFlowView } from './KernelFlowView';
import { FeedbackPoolView } from './FeedbackPoolView';
import { FeedbackReviewModal } from './FeedbackReviewModal';
import { RichPromptEditor, RichPromptViewer } from './RichPromptEditor';
import {
  SuiteCaseRunResult,
  SuiteOption,
  TestSuiteRunnerBar,
} from './TestSuiteRunnerBar';
import {
  ImportedSuitePayload,
  ImportTestSuiteModal,
} from './ImportTestSuiteModal';

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-[#1D1D1F]">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

interface DebugSandboxModalProps {
  open: boolean;
  project: AgentProject;
  assets: AssetItem[];
  userRole?: UserRole;
  uiFoundation?: UiFoundationConfig;
  isDraftTrial?: boolean;
  focusAssetId?: string | null;
  traceJumpTarget?: TraceJumpTarget | null;
  onClearTraceJump?: () => void;
  onClose: () => void;
  onOpenBuilder: () => void;
  onSaveDraftProject?: (project: AgentProject) => void;
  feedbackItems?: FeedbackItem[];
  evalBenchmarks?: BenchmarkEvalCase[];
  patchedSkillIds?: Record<string, boolean>;
  onSavePositiveCase?: (payload: {
    prompt: string;
    agentOutput: string;
    assetId?: string;
    latencyMs: number;
    tokens: number;
  }) => void;
  onAddBadCaseFeedback?: (payload: {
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
  }) => void;
  onResolveFeedbackToPatch?: (payload: {
    feedbackId: string;
    targetSkillId: string;
    rulePatch: string;
    expectedCorrection: string;
  }) => void;
  onResolveFeedbackToEval?: (payload: {
    feedbackId: string;
    targetSkillId: string;
    caseName: string;
    expectedBehavior: string;
  }) => void;
  onRunEvalBenchmarks?: () => void;
}

const QUICK_PROMPTS = [
  {
    label: '异常爽约 5km 秒级补位筛人',
    prompt: '静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 私有池筛选高履约替补并准备外呼锁坑',
  },
  {
    label: '解析门店口语发单并补全工单',
    prompt: '店长发单：明天早班陆家嘴门店缺 5 个传菜理货，帮我校验余额并补齐标准化用工单表单',
  },
  {
    label: '核验考勤并提交批量发薪审批',
    prompt: '核验陆家嘴门店 18 人周末班次考勤与财税试算，提交批量发薪审批单（PAY-2026-112201）',
  },
];

type CompileState = 'idle' | 'checking' | 'passed';

export const DebugSandboxModal: React.FC<DebugSandboxModalProps> = ({
  open,
  project,
  assets,
  userRole = 'contributor',
  uiFoundation,
  isDraftTrial = false,
  focusAssetId,
  traceJumpTarget,
  onClearTraceJump,
  onClose,
  onOpenBuilder,
  onSaveDraftProject,
  feedbackItems = [],
  evalBenchmarks = [],
  patchedSkillIds = {},
  onSavePositiveCase,
  onAddBadCaseFeedback,
  onResolveFeedbackToPatch,
  onResolveFeedbackToEval,
  onRunEvalBenchmarks,
}) => {
  const isDeveloper = userRole !== 'consumer';
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [savedPositiveMsgIds, setSavedPositiveMsgIds] = useState<Record<string, boolean>>({});
  const [flaggedBadMsgIds, setFlaggedBadMsgIds] = useState<Record<string, boolean>>({});

  // Single Question vs Collection Runner (单题 & 合集)
  const [runnerMode, setRunnerMode] = useState<'single' | 'collection'>('single');
  const [activeSuiteId, setActiveSuiteId] = useState<string>('all-100');
  const [suiteCursor, setSuiteCursor] = useState<number>(0);
  const [suiteResults, setSuiteResults] = useState<Record<string, SuiteCaseRunResult>>({});
  const [isAutoRunning, setIsAutoRunning] = useState<boolean>(false);
  const [pausedOnFailureCase, setPausedOnFailureCase] = useState<PackagedTestCase | null>(null);
  const [failFast, setFailFast] = useState<boolean>(true);
  const [importModalState, setImportModalState] = useState<{
    open: boolean;
    initialTarget: 'new-suite' | 'append-collection';
    collectionId?: string;
    collectionName?: string;
  }>({ open: false, initialTarget: 'new-suite' });
  const [regressionCases, setRegressionCases] = useState<PackagedTestCase[]>(
    () => PACKAGED_100_TEST_CASES
  );
  const singleCustomCases = useMemo<PackagedTestCase[]>(
    () =>
      QUICK_PROMPTS.map((qp, idx) => ({
        id: `S-${String(idx + 1).padStart(2, '0')}`,
        index: idx + 1,
        domain: 'private-pool',
        domainLabel: '单题',
        title: qp.label,
        prompt: qp.prompt,
        expectedRule: '准确理解灵工业务意图并调用对应 Skill 与 UI 组件',
        targetSkillId: 'skill-private-pool',
      })),
    []
  );
  const [sessionFailedCases, setSessionFailedCases] = useState<PackagedTestCase[]>([]);
  const [importedWrongbookCases, setImportedWrongbookCases] = useState<PackagedTestCase[]>([]);
  const [customSuites, setCustomSuites] = useState<
    Array<{ id: string; name: string; cases: PackagedTestCase[] }>
  >([]);

  // Quick Bad Case Capture Super Modal state (Playground 标坏例)
  const [badCaseTargetMsg, setBadCaseTargetMsg] = useState<ChatMessage | null>(null);
  const [badCaseCluster, setBadCaseCluster] = useState<FeedbackClusterKey>('health-cert');
  const [badCaseExpected, setBadCaseExpected] = useState('');

  // Feedback Review Modal inside Sandbox
  const [reviewingFeedback, setReviewingFeedback] = useState<FeedbackItem | null>(null);

  // Eval tab live run state
  const [evalRunning, setEvalRunning] = useState(false);

  // Compile Check state
  const [compileState, setCompileState] = useState<CompileState>('idle');
  const [compileStageText, setCompileStageText] = useState('');

  // Publish Popover state
  const [publishOpen, setPublishOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Trace, Kernel, Feedback & Eval tabs
  const [rightPaneTab, setRightPaneTab] = useState<'trace' | 'kernel' | 'feedback' | 'eval'>('trace');
  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});
  const [highlightedStepId, setHighlightedStepId] = useState<string | null>(null);
  const [skillPromptOverrides, setSkillPromptOverrides] = useState<Record<string, string>>({});
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [draftSkillPrompt, setDraftSkillPrompt] = useState('');
  const [hotReloadBanner, setHotReloadBanner] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const traceNodeRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const lastSessionKeyRef = useRef<string | null>(null);
  const { model: effectiveModel } = resolveEffectiveModel(
    project.runtimeId,
    project.modelConfig,
    assets
  );

  // Seed an initial interactive conversation when opening the sandbox for a new project, draft config change, focus asset, or failed test case jump
  useEffect(() => {
    if (!open) return;

    setCompileState('idle');
    setPublishOpen(false);
    setHotReloadBanner(null);

    const sessionKey = `${project.id}::${project.runtimeId}::${project.modelConfig.mode}:${project.modelConfig.modelId}:${project.modelConfig.temperature}::${project.workflowSource.mode}:${project.workflowSource.mcpPresetId ?? ''}:${project.workflowSource.mcpConnectorId ?? ''}::${project.mcpIds.join(',')}:${project.skillIds.join(',')}::${focusAssetId ?? 'default'}::${
      traceJumpTarget ? `${traceJumpTarget.assetId}-${traceJumpTarget.testCase.id}` : 'none'
    }`;

    if (lastSessionKeyRef.current !== sessionKey || messages.length === 0) {
      lastSessionKeyRef.current = sessionKey;
      const focusAsset = focusAssetId ? assets.find((a) => a.id === focusAssetId) : null;
      const seedPrompt = traceJumpTarget
        ? traceJumpTarget.testCase.input
        : focusAsset?.id === 'skill-job-profile'
        ? '帮我完成求职建档：我想在上海浦东找晚班和周末的零售/餐饮灵工，帮我定位置、意向和时间'
        : focusAsset?.id === 'skill-mock-interview-resume'
        ? '我想体验门店零售岗位的模拟面试，顺便帮我完善简历亮点'
        : focusAsset?.id === 'skill-job-matching'
        ? '根据我的求职档案（浦东世纪大道 5km · 晚班/周末 · 有健康证）为我匹配岗位并推荐高适配岗位'
        : focusAsset?.id === 'ui-ask-user'
        ? '帮我为陆家嘴餐饮早班启动补位筛人（如命中多个同名工单请弹出澄清卡确认哪个工单）'
        : focusAsset?.id === 'ui-suggested-replies'
        ? '汇总陆家嘴门店明日班次状态，并在回复末尾给出猜你想问的下一步建议'
        : focusAsset?.id === 'skill-order-parse' ||
          focusAsset?.id === 'mcp-wecom-feishu' ||
          focusAsset?.id === 'ui-dynamic-form' ||
          project.templateId === 'tpl-b-order'
        ? '店长发单：明天早班陆家嘴门店缺 5 个传菜理货，帮我校验余额并补齐标准化用工单表单'
        : focusAsset?.id === 'skill-attendance-audit' ||
          focusAsset?.id === 'mcp-sign-tax' ||
          focusAsset?.id === 'sub-audit-tax' ||
          focusAsset?.id === 'ui-approval-card'
        ? '核验陆家嘴门店 18 人周末班次考勤与财税试算，提交批量发薪审批单（PAY-2026-112201）'
        : focusAsset?.id === 'skill-ai-call' ||
          focusAsset?.id === 'mcp-ai-voice' ||
          project.templateId === 'tpl-noshow-backfill'
        ? '静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 私有池筛选高履约替补并准备外呼锁坑'
        : '为陆家嘴门店明日早班（WO-2026-88421）从私有池智能筛选高履约候选灵工并输出排序表';

      const sim = simulateAgentTurn({
        userInput: seedPrompt,
        project,
        assets,
        skillPromptOverrides,
      });

      const userMsg: ChatMessage = {
        id: `seed-user-${Date.now()}`,
        role: 'user',
        content: seedPrompt,
        timestamp: '刚刚',
      };
      const assistantMsg: ChatMessage = {
        id: `seed-assistant-${Date.now()}`,
        role: 'assistant',
        content: sim.content,
        promptSource: seedPrompt,
        timestamp: '刚刚',
        uiComponent: sim.uiComponent,
        trace: sim.trace,
        totalLatencyMs: sim.totalLatencyMs,
        totalTokens: sim.totalTokens,
      };

      setMessages([userMsg, assistantMsg]);
      setSelectedMsgId(assistantMsg.id);

      if (traceJumpTarget) {
        setRightPaneTab('trace');
        const targetType = traceJumpTarget.testCase.targetTraceStepType;
        const matchedStep =
          sim.trace.find((s) => s.type === targetType) ??
          sim.trace.find((s) => s.assetId === traceJumpTarget.assetId) ??
          sim.trace[1] ??
          sim.trace[0];

        const initialExpanded: Record<string, boolean> = {};
        if (matchedStep) {
          initialExpanded[matchedStep.id] = true;
          setHighlightedStepId(matchedStep.id);
          window.setTimeout(() => {
            traceNodeRefs.current[matchedStep.id]?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }, 220);
        }
        setExpandedStepIds(initialExpanded);
      } else {
        setHighlightedStepId(null);
        // Default-expand MCP steps so tool name, input payload, and raw JSON + auth status are immediately transparent
        const mcpExpanded: Record<string, boolean> = {};
        sim.trace.forEach((s) => {
          if (s.type === 'mcp') mcpExpanded[s.id] = true;
        });
        setExpandedStepIds(mcpExpanded);
      }
    }
  }, [
    open,
    project.id,
    project.runtimeId,
    project.modelConfig.mode,
    project.modelConfig.modelId,
    project.modelConfig.temperature,
    project.workflowSource.mode,
    project.workflowSource.mcpPresetId,
    project.workflowSource.mcpConnectorId,
    project.mcpIds,
    project.skillIds,
    focusAssetId,
    traceJumpTarget,
  ]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isResponding]);

  const handleRunCompileCheck = () => {
    if (compileState === 'checking') return;
    setCompileState('checking');
    setCompileStageText('校验 System Prompt 与静态规则...');
    window.setTimeout(() => {
      setCompileStageText('执行 MCP 连接器连通性握手...');
    }, 350);
    window.setTimeout(() => {
      setCompileStageText('权限边界与密钥零泄露扫描...');
    }, 700);
    window.setTimeout(() => {
      setCompileState('passed');
      setCompileStageText('');
    }, 1050);
  };

  const { suiteCasesMap, suiteOptions } = useMemo(() => {
    // Build unified Wrongbook (错题集): session failures + feedback pool bad cases + feedback-converted evals + imported wrongbook
    const seenPrompts = new Set<string>();
    const wrongbookList: PackagedTestCase[] = [];
    const pushUnique = (tc: PackagedTestCase) => {
      const key = tc.prompt.trim();
      if (!key || seenPrompts.has(key)) return;
      seenPrompts.add(key);
      wrongbookList.push(tc);
    };

    sessionFailedCases.forEach(pushUnique);
    importedWrongbookCases.forEach(pushUnique);
    feedbackItems
      .filter((item) => item.status === 'pending')
      .forEach((item, idx) =>
        pushUnique({
          id: item.id,
          index: idx + 1,
          domain: 'health-compliance',
          domainLabel: item.errorTypeLabel,
          title: `${item.errorTypeLabel}：${item.triggerPrompt.slice(0, 18)}${
            item.triggerPrompt.length > 18 ? '…' : ''
          }`,
          prompt: item.triggerPrompt,
          expectedRule: item.humanCorrection,
          targetSkillId: item.targetSkillId,
          isHighRisk: true,
          requiresPatchToPass: true,
          failureHint: item.suggestedRulePatch,
        })
      );
    evalBenchmarks
      .filter((bm) => bm.source === 'feedback-converted')
      .forEach((bm, idx) =>
        pushUnique({
          id: bm.id,
          index: idx + 1,
          domain: 'health-compliance',
          domainLabel: '反馈转化',
          title: bm.name,
          prompt: bm.prompt,
          expectedRule: bm.expectedBehavior,
          targetSkillId: bm.targetSkillId ?? 'skill-private-pool',
          isHighRisk: true,
          requiresPatchToPass: true,
          failureHint: bm.note,
        })
      );

    const map: Record<string, PackagedTestCase[]> = {
      'all-100': regressionCases,
      wrongbook: wrongbookList,
    };

    const options: SuiteOption[] = [
      { id: 'all-100', label: '全量回归', count: regressionCases.length, kind: 'builtin' },
      { id: 'wrongbook', label: '错题集', count: wrongbookList.length, kind: 'wrongbook' },
    ];

    customSuites.forEach((cs) => {
      map[cs.id] = cs.cases;
      options.push({
        id: cs.id,
        label: cs.name,
        count: cs.cases.length,
        kind: 'custom',
      });
    });

    return { suiteCasesMap: map, suiteOptions: options };
  }, [
    regressionCases,
    sessionFailedCases,
    importedWrongbookCases,
    feedbackItems,
    evalBenchmarks,
    customSuites,
  ]);

  const activeSuiteCases = suiteCasesMap[activeSuiteId] ?? regressionCases;

  const recordFailureToWrongbook = (tc: PackagedTestCase) => {
    setSessionFailedCases((prev) =>
      prev.some((p) => p.prompt === tc.prompt) ? prev : [tc, ...prev]
    );
  };

  const evaluateSuiteCasePass = (tc: PackagedTestCase): boolean => {
    if (!tc.requiresPatchToPass) return true;
    return Boolean(
      patchedSkillIds[tc.targetSkillId] || skillPromptOverrides[tc.targetSkillId]
    );
  };

  useEffect(() => {
    if (!open) {
      setIsAutoRunning(false);
    }
  }, [open]);

  const dispatchUserPrompt = (
    text: string,
    options?: {
      resetSession?: boolean;
      onDone?: (simResult: { latencyMs: number; tokens: number }) => void;
    }
  ) => {
    const trimmed = text.trim();
    if (!trimmed || isResponding) return;

    const now = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: now,
    };

    const sim = simulateAgentTurn({
      userInput: trimmed,
      project,
      assets,
      skillPromptOverrides,
    });

    const assistantId = `asst-${Date.now() + 1}`;
    const streamingPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      promptSource: trimmed,
      timestamp: now,
      isStreaming: true,
    };

    setMessages((prev) =>
      options?.resetSession
        ? [userMsg, streamingPlaceholder]
        : [...prev.slice(-24), userMsg, streamingPlaceholder]
    );
    setInputValue('');
    setIsResponding(true);

    // Simulated smooth token streaming
    const fullText = sim.content;
    let cursor = 0;
    const stepSize = Math.max(4, Math.ceil(fullText.length / 18));

    const interval = window.setInterval(() => {
      cursor += stepSize;
      if (cursor >= fullText.length) {
        window.clearInterval(interval);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: fullText,
                  uiComponent: sim.uiComponent,
                  trace: sim.trace,
                  totalLatencyMs: sim.totalLatencyMs,
                  totalTokens: sim.totalTokens,
                  isStreaming: false,
                }
              : m
          )
        );
        setSelectedMsgId(assistantId);
        const mcpExpanded: Record<string, boolean> = {};
        sim.trace.forEach((s) => {
          if (s.type === 'mcp') mcpExpanded[s.id] = true;
        });
        setExpandedStepIds(mcpExpanded);
        setIsResponding(false);
        options?.onDone?.({
          latencyMs: sim.totalLatencyMs,
          tokens: sim.totalTokens,
        });
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: fullText.slice(0, cursor) } : m
          )
        );
      }
    }, 35);
  };

  const executeSuiteCaseInstant = (tc: PackagedTestCase, nextCursor: number) => {
    const now = new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const sim = simulateAgentTurn({
      userInput: tc.prompt,
      project,
      assets,
      skillPromptOverrides,
    });
    const passed = evaluateSuiteCasePass(tc);
    const userMsg: ChatMessage = {
      id: `suite-u-${tc.id}-${Date.now()}`,
      role: 'user',
      content: `[${tc.id}] ${tc.prompt}`,
      timestamp: now,
    };
    const assistantId = `suite-a-${tc.id}-${Date.now() + 1}`;
    const assistantMsg: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: sim.content,
      promptSource: tc.prompt,
      timestamp: now,
      uiComponent: sim.uiComponent,
      trace: sim.trace,
      totalLatencyMs: sim.totalLatencyMs,
      totalTokens: sim.totalTokens,
    };

    setMessages([userMsg, assistantMsg]);
    setSelectedMsgId(assistantId);
    const mcpExpanded: Record<string, boolean> = {};
    sim.trace.forEach((s) => {
      if (s.type === 'mcp') mcpExpanded[s.id] = true;
    });
    setExpandedStepIds(mcpExpanded);
    setSuiteResults((prev) => ({
      ...prev,
      [tc.id]: {
        status: passed ? 'passed' : 'failed',
        latencyMs: sim.totalLatencyMs,
        note: passed ? undefined : tc.failureHint,
      },
    }));
    setSuiteCursor(nextCursor);

    if (!passed) {
      recordFailureToWrongbook(tc);
      if (failFast) {
        setIsAutoRunning(false);
        setPausedOnFailureCase(tc);
      }
    }
  };

  useEffect(() => {
    if (!isAutoRunning || !open) return;
    if (suiteCursor >= activeSuiteCases.length) {
      setIsAutoRunning(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const target = activeSuiteCases[suiteCursor];
      if (!target) {
        setIsAutoRunning(false);
        return;
      }
      executeSuiteCaseInstant(target, suiteCursor + 1);
    }, 620);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutoRunning, open, suiteCursor, activeSuiteId, failFast]);

  const handleSelectSuite = (nextSuiteId: string) => {
    setIsAutoRunning(false);
    setPausedOnFailureCase(null);
    setActiveSuiteId(nextSuiteId);
    setSuiteCursor(0);
    setSuiteResults({});
  };

  const handleStepNextCase = () => {
    if (activeSuiteCases.length === 0 || isResponding) return;
    const idx = suiteCursor >= activeSuiteCases.length ? 0 : suiteCursor;
    if (idx === 0 && suiteCursor >= activeSuiteCases.length) {
      setSuiteResults({});
    }
    const tc = activeSuiteCases[idx];
    setPausedOnFailureCase(null);
    const passed = evaluateSuiteCasePass(tc);
    dispatchUserPrompt(tc.prompt, {
      resetSession: true,
      onDone: ({ latencyMs }) => {
        setSuiteResults((prev) => ({
          ...prev,
          [tc.id]: {
            status: passed ? 'passed' : 'failed',
            latencyMs,
            note: passed ? undefined : tc.failureHint,
          },
        }));
        setSuiteCursor(idx + 1);
        if (!passed) {
          recordFailureToWrongbook(tc);
          if (failFast) setPausedOnFailureCase(tc);
        }
      },
    });
  };

  const handleJumpAndRunCase = (index: number) => {
    const tc = activeSuiteCases[index];
    if (!tc || isResponding) return;
    setIsAutoRunning(false);
    setPausedOnFailureCase(null);
    const passed = evaluateSuiteCasePass(tc);
    dispatchUserPrompt(tc.prompt, {
      resetSession: true,
      onDone: ({ latencyMs }) => {
        setSuiteResults((prev) => ({
          ...prev,
          [tc.id]: {
            status: passed ? 'passed' : 'failed',
            latencyMs,
            note: passed ? undefined : tc.failureHint,
          },
        }));
        setSuiteCursor(index + 1);
        if (!passed) {
          recordFailureToWrongbook(tc);
          if (failFast) setPausedOnFailureCase(tc);
        }
      },
    });
  };

  const handleToggleAutoRun = () => {
    if (isAutoRunning) {
      setIsAutoRunning(false);
      return;
    }
    setPausedOnFailureCase(null);
    if (suiteCursor >= activeSuiteCases.length) {
      setSuiteCursor(0);
      setSuiteResults({});
    }
    setIsAutoRunning(true);
  };

  const handleResetSuite = () => {
    setIsAutoRunning(false);
    setPausedOnFailureCase(null);
    setSuiteCursor(0);
    setSuiteResults({});
  };

  const handleChangeRunnerMode = (nextMode: 'single' | 'collection') => {
    setIsAutoRunning(false);
    setPausedOnFailureCase(null);
    setRunnerMode(nextMode);
  };

  const handleImportSuite = (payload: ImportedSuitePayload) => {
    setIsAutoRunning(false);
    setPausedOnFailureCase(null);
    setRunnerMode('collection');

    if (payload.target === 'append-collection') {
      const targetId = payload.targetCollectionId || activeSuiteId || 'wrongbook';
      if (targetId === 'wrongbook') {
        setImportedWrongbookCases((prev) => [...payload.cases, ...prev]);
      } else if (targetId === 'all-100') {
        setRegressionCases((prev) => [...payload.cases, ...prev]);
      } else {
        setCustomSuites((prev) =>
          prev.map((cs) =>
            cs.id === targetId
              ? { ...cs, cases: [...payload.cases, ...cs.cases] }
              : cs
          )
        );
      }
      setActiveSuiteId(targetId);
      setSuiteCursor(0);
      setSuiteResults({});
      setHotReloadBanner(
        `已向合集「${payload.suiteName}」追加导入 ${payload.cases.length} 条用例，可立即「逐条问」或「自动跑」。`
      );
      return;
    }

    const newId = `custom-${Date.now()}`;
    setCustomSuites((prev) => [
      { id: newId, name: payload.suiteName, cases: payload.cases },
      ...prev,
    ]);
    setActiveSuiteId(newId);
    setSuiteCursor(0);
    setSuiteResults({});
    setHotReloadBanner(
      `已一次性导入为新合集「${payload.suiteName}」（共 ${payload.cases.length} 条），现可使用「逐条问」或「自动跑」。`
    );
  };

  const handleReplayMessage = (msg: ChatMessage) => {
    if (!msg.promptSource || isResponding) return;
    setIsResponding(true);

    const sim = simulateAgentTurn({
      userInput: msg.promptSource,
      project,
      assets,
      skillPromptOverrides,
      isReplay: true,
    });

    window.setTimeout(() => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === msg.id
            ? {
                ...m,
                content: sim.content,
                uiComponent: sim.uiComponent,
                trace: sim.trace,
                totalLatencyMs: sim.totalLatencyMs,
                totalTokens: sim.totalTokens,
                replayCount: (m.replayCount ?? 0) + 1,
                hotReloadDiffNote: sim.hotReloadDiffNote,
              }
            : m
        )
      );
      setSelectedMsgId(msg.id);
      const expandMap: Record<string, boolean> = {};
      sim.trace.forEach((s) => {
        expandMap[s.id] = s.type === 'skill' || s.type === 'mcp';
      });
      setExpandedStepIds(expandMap);
      setIsResponding(false);
      setHotReloadBanner(null);
    }, 320);
  };

  // Interactive UI widget callbacks -> trigger genuine follow-up turns + traces
  const handleTableAction = (
    selectedRows: Array<Record<string, string | number>>,
    actionLabel: string
  ) => {
    const names = selectedRows
      .map((r) => String(r.product ?? r.name ?? r.id))
      .join('、');

    const followUp = buildFollowUpMessage({
      actionSummary: `用户勾选 ${selectedRows.length} 位候选灵工并点击「${actionLabel}」`,
      toolName: '灵工核心交易 MCP',
      inputJson: {
        action: actionLabel,
        selectedCount: selectedRows.length,
        targets: selectedRows.map((r) => r.name ?? r.id),
      },
      outputJson: {
        status: 'SLOTS_LOCKED_AND_CALLING',
        dispatchBatchId: 'CALL-2026-88421',
        lockedWorkers: selectedRows.length,
      },
      replyContent: `已接收到您勾选的候选灵工（**${names}**），并通过「灵工核心交易 MCP」完成候补锁坑，同时联动「AI 外呼与 ASR 语音网关」发起档期确认（外呼批次 \`CALL-2026-88421\`）。确认接单后将自动下发刷脸电子合同。`,
    });

    setMessages((prev) => [...prev, followUp]);
    setSelectedMsgId(followUp.id);
    setExpandedStepIds({ [followUp.trace![1].id]: true });
  };

  const handleApprovalDecision = (
    msgId: string,
    requestId: string,
    decision: 'approved' | 'rejected',
    reason?: string
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.uiComponent?.kind === 'approval-card'
          ? {
              ...m,
              uiComponent: {
                ...m.uiComponent,
                decision,
                decisionReason: reason,
              },
            }
          : m
      )
    );

    const followUp = buildFollowUpMessage({
      actionSummary:
        decision === 'approved'
          ? `人工批准审批单 #${requestId}`
          : `人工驳回审批单 #${requestId}`,
      toolName: '灵工核心交易 MCP',
      inputJson: {
        requestId,
        decision,
        operator: '林嘉航',
        reason: reason ?? '考勤定位与个税试算核验无误，批准放行',
      },
      outputJson: {
        workflowState: decision === 'approved' ? 'APPROVED_FOR_PAYROLL' : 'REJECTED',
        auditLogId: `AUD-${Date.now().toString().slice(-6)}`,
      },
      replyContent:
        decision === 'approved'
          ? `已确认 **批准通过** 审批单 \`#${requestId}\`。系统已回写财税合规审批流并触发财务放款队列，审计流水已归档。`
          : `已记录 **驳回意见**（${reason}）并暂停审批单 \`#${requestId}\`。系统已通知门店店长复核异常工时明细。`,
    });

    setMessages((prev) => [...prev, followUp]);
    setSelectedMsgId(followUp.id);
    setExpandedStepIds({ [followUp.trace![1].id]: true });
  };

  const handleFormSubmit = (
    msgId: string,
    formId: string,
    values: Record<string, string>
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.uiComponent?.kind === 'dynamic-form'
          ? {
              ...m,
              uiComponent: { ...m.uiComponent, submitted: true },
            }
          : m
      )
    );

    const isJobProfileForm = formId === 'c-job-profile-init';
    const followUp = isJobProfileForm
      ? buildFollowUpMessage({
          actionSummary: '保存 C 端求职建档画像并触发匹配',
          toolName: '灵工核心交易 MCP',
          inputJson: { formId, ...values },
          outputJson: {
            profileId: 'CP-2026-90412',
            radiusKm: 5,
            matchedOpenJobs: 14,
            status: 'PROFILE_READY',
          },
          replyContent: `已完成你的 **求职建档**（档案号 \`CP-2026-90412\`）：定位 **${values.location}**，意向 **${values.intent}**。系统已为你初步召回周边 **14 个**在招高适配岗位，可随时输入「匹配岗位」查看推荐列表或体验「模拟面试」。`,
        })
      : buildFollowUpMessage({
          actionSummary: `提交标准化用工单表单 ${formId}`,
          toolName: '灵工核心交易 MCP',
          inputJson: { formId, ...values },
          outputJson: {
            workOrderId: 'WO-2026-88421',
            wecomCardSent: true,
            status: 'ORDER_CREATED_AND_SCREENING',
          },
          replyContent: `已通过 **灵工核心交易 MCP** 创建标准化用工单 \`WO-2026-88421\`（${values.shift}，${values.hourlyRate}），并向企微店长群回传确认卡片，正在自动拉起「私有池智能筛人」召回候选灵工。`,
        });

    setMessages((prev) => [...prev, followUp]);
    setSelectedMsgId(followUp.id);
    setExpandedStepIds({ [followUp.trace![1].id]: true });
  };

  const handleAskUserSubmit = (
    msgId: string,
    questionId: string,
    selectedIds: string[],
    otherText?: string,
    cancelled?: boolean
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.uiComponent?.kind === 'ask-user'
          ? {
              ...m,
              uiComponent: {
                ...m.uiComponent,
                submittedSelection: selectedIds,
                submittedOther: otherText,
                cancelled,
              },
            }
          : m
      )
    );

    if (cancelled) return;

    const targetLabel = [...selectedIds, ...(otherText ? [otherText] : [])].join('、');
    const isCoachPick = questionId === 'ask-interview-or-resume';
    const pickedResume = selectedIds.includes('polish-resume');

    const followUp = isCoachPick
      ? buildFollowUpMessage({
          actionSummary: pickedResume
            ? '启动求职简历亮点润色'
            : '启动连锁门店 1v1 模拟面试（第 1 题）',
          toolName: '模拟面试与简历完善',
          inputJson: { questionId, mode: selectedIds[0] ?? 'custom', ...(otherText ? { otherText } : {}) },
          outputJson: pickedResume
            ? { resumeScoreBefore: 68, resumeScoreAfter: 91, extractedTags: ['有效健康证', '理货熟手', '晚班可出勤'] }
            : { round: 1, totalRounds: 3, role: '连锁零售理货 / 餐饮服务' },
          replyContent: pickedResume
            ? '已为你生成结构化简历优化草稿：**核心亮点**：熟悉高峰期补货与排面整理，单班次可独立完成 300+ SKU 补货；持有效餐饮健康证，近 30 天准时到岗率 100%。回复你的过往兼职经历，我可继续帮你补充量化数据。'
            : '**模拟面试 · 第 1/3 题（客流高峰应对）**：晚高峰 18:30 门店同时出现货架缺货与收银排队，店长临时让你先去支援理货，但有顾客正在询问商品位置，你会怎么处理？直接回复你的回答，我将按 STAR 法则为你点评并给出高分示范话术。',
        })
      : buildFollowUpMessage({
          actionSummary: `接收 Ask User 澄清回传 (${targetLabel})`,
          toolName: '灵工核心交易 MCP',
          inputJson: { questionId, selectedIds, ...(otherText ? { otherText } : {}) },
          outputJson: {
            resolvedOrderId: selectedIds[0] ?? 'CUSTOM',
            screeningStarted: true,
            candidatePoolSize: 42,
          },
          replyContent: `已确认目标用工单 **${targetLabel}**，正在调用「私有池智能筛人」从周边 5km 匹配高履约且健康证有效的候选灵工。`,
        });

    setMessages((prev) => [...prev, followUp]);
    setSelectedMsgId(followUp.id);
    setExpandedStepIds({ [followUp.trace![1].id]: true });
  };

  const handleSuggestedReplyClick = (
    msgId: string,
    suggestionId: string,
    prompt: string
  ) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId && m.uiComponent?.kind === 'suggested-replies'
          ? {
              ...m,
              uiComponent: { ...m.uiComponent, clickedId: suggestionId },
            }
          : m
      )
    );
    dispatchUserPrompt(prompt);
  };

  const handleStartEditSkill = (step: TraceStep) => {
    if (!step.assetId) return;
    const asset = assets.find((a) => a.id === step.assetId);
    const current =
      skillPromptOverrides[step.assetId] ??
      step.promptSnapshot ??
      asset?.skillPrompt ??
      `# Skill: ${step.assetName}\n请在结果中附加风险与迁移成本评估列。`;
    setEditingSkillId(step.assetId);
    setDraftSkillPrompt(current);
    setExpandedStepIds((prev) => ({ ...prev, [step.id]: true }));
  };

  const handleSaveHotReload = (skillId: string, skillName: string) => {
    setSkillPromptOverrides((prev) => ({ ...prev, [skillId]: draftSkillPrompt }));
    setEditingSkillId(null);
    setHotReloadBanner(
      `「${skillName}」已热重载生效！点击左侧对话气泡旁的「重新运行」即可实时对比输出差异。`
    );
  };

  const copyText = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const handleOpenBadCaseModal = (msg: ChatMessage) => {
    setBadCaseTargetMsg(msg);
    setBadCaseCluster('health-cert');
    setBadCaseExpected('');
  };

  const handleConfirmBadCase = () => {
    if (!badCaseTargetMsg || !badCaseExpected.trim() || !onAddBadCaseFeedback) return;
    const clusterMeta =
      FEEDBACK_CLUSTERS.find((c) => c.key === badCaseCluster) ?? FEEDBACK_CLUSTERS[0];
    const skillStep = badCaseTargetMsg.trace?.find((s) => s.type === 'skill' && s.assetId);
    const mcpStep = badCaseTargetMsg.trace?.find((s) => s.type === 'mcp');
    const fallbackSkill = assets.find((a) => a.kind === 'skill');
    const targetSkillId = skillStep?.assetId ?? fallbackSkill?.id ?? 'skill-private-pool';
    const targetSkillName =
      skillStep?.assetName ??
      assets.find((a) => a.id === targetSkillId)?.name ??
      '私有池智能筛人';

    onAddBadCaseFeedback({
      clusterKey: clusterMeta.key,
      errorTypeLabel: clusterMeta.label,
      triggerPrompt: badCaseTargetMsg.promptSource ?? '',
      agentOutput: badCaseTargetMsg.content,
      traceSummary: (badCaseTargetMsg.trace ?? []).map((t) => ({
        step: t.title,
        detail: t.summary,
      })),
      mcpCallSnapshot: mcpStep
        ? {
            tool: mcpStep.assetName ?? mcpStep.title,
            params: mcpStep.inputJson ?? {},
          }
        : undefined,
      humanCorrection: badCaseExpected.trim(),
      targetSkillId,
      targetSkillName,
    });

    setFlaggedBadMsgIds((prev) => ({ ...prev, [badCaseTargetMsg.id]: true }));
    setBadCaseTargetMsg(null);
    setBadCaseExpected('');
    setRightPaneTab('feedback');
  };

  const handleTriggerEvalRun = () => {
    if (evalRunning || !onRunEvalBenchmarks) return;
    setEvalRunning(true);
    window.setTimeout(() => {
      onRunEvalBenchmarks();
      setEvalRunning(false);
    }, 680);
  };

  const pendingFeedbackCount = feedbackItems.filter((f) => f.status === 'pending').length;
  const passedEvalCount = evalBenchmarks.filter((c) => c.status === 'passed').length;
  const evalPassRate =
    evalBenchmarks.length > 0
      ? Math.round((passedEvalCount / evalBenchmarks.length) * 100)
      : 0;
  const feedbackDerivedEvalCount = evalBenchmarks.filter(
    (c) => c.source === 'feedback-converted'
  ).length;
  const avgEvalLatency =
    evalBenchmarks.length > 0
      ? Math.round(
          evalBenchmarks.reduce((acc, c) => acc + c.latencyMs, 0) / evalBenchmarks.length
        )
      : 0;

  const selectedMessage =
    messages.find((m) => m.id === selectedMsgId) ||
    [...messages].reverse().find((m) => m.role === 'assistant' && m.trace);

  const activeTrace = selectedMessage?.trace ?? [];
  const slug = project.id.replace(/[^a-z0-9]/gi, '').slice(-6) || 'agent1';
  const shareUrl = `https://agent.lab/app/${slug}`;
  const apiKey = `sk-aglab-live-${slug}9f8a2c4e`;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/35 backdrop-blur-[6px] flex items-center justify-center p-3 sm:p-5"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`${
              isDeveloper ? 'w-[94vw] max-w-[1440px]' : 'w-[92vw] max-w-[820px]'
            } h-[90vh] rounded-[20px] bg-white shadow-[0_28px_80px_rgba(0,0,0,0.26)] border border-black/[0.08] flex flex-col overflow-hidden relative`}
          >
            {/* SINGLE COMPACT TOOLBAR */}
            <header className="h-[54px] px-5 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4 shrink-0">
              {/* Left: Agent Name, Model & Configure */}
              <div className="flex items-center gap-2.5 min-w-0">
                <h2 className="text-[15px] font-semibold text-[#1D1D1F] truncate">
                  {project.name}
                </h2>
                {isDeveloper && (
                  <span className="text-[12px] text-[#8E8E93] whitespace-nowrap hidden sm:inline">
                    · {effectiveModel.name}
                  </span>
                )}
                {isDeveloper && isDraftTrial && (
                  <span className="text-[11.5px] font-medium text-[#D97706] whitespace-nowrap">
                    · 草稿试跑
                  </span>
                )}
                {isDeveloper && (
                  <button
                    type="button"
                    onClick={onOpenBuilder}
                    className="h-7 px-2.5 rounded-[8px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#3A3A3C] text-[12px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <SlidersHorizontal size={12} />
                    <span>{isDraftTrial ? '返回配置' : '配置'}</span>
                  </button>
                )}
              </div>

              {/* Right: Compile Check, Save Draft, Publish & Close */}
              <div className="flex items-center gap-2 shrink-0">
                {isDeveloper && (
                  <>
                    {compileState === 'idle' && (
                      <button
                        type="button"
                        onClick={handleRunCompileCheck}
                        className="h-8 px-3 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play size={11} className="fill-[#007AFF] text-[#007AFF]" />
                        <span>编译检查</span>
                      </button>
                    )}
                    {compileState === 'checking' && (
                      <div className="h-8 px-3 rounded-full bg-[#EFF6FF] text-[#007AFF] text-[12px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Loader2 size={12} className="animate-spin" />
                        <span>{compileStageText}</span>
                      </div>
                    )}
                    {compileState === 'passed' && (
                      <button
                        type="button"
                        onClick={handleRunCompileCheck}
                        title="点击重新运行编译检查"
                        className="h-8 px-3 rounded-full bg-[#ECFDF5] text-[#15803D] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 size={13} />
                        <span>编译通过</span>
                      </button>
                    )}
                  </>
                )}

                {isDeveloper && isDraftTrial && onSaveDraftProject && (
                  <button
                    type="button"
                    onClick={() => onSaveDraftProject(project)}
                    className="h-8 px-3 rounded-full bg-white border border-[#D1D5DB] hover:bg-[#F2F2F7] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Save size={12} />
                    <span>保存</span>
                  </button>
                )}

                {isDeveloper && (
                  <button
                    type="button"
                    onClick={() => setPublishOpen((v) => !v)}
                    className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Rocket size={12} />
                    <span>发布</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  aria-label={isDeveloper ? '关闭试跑沙盒' : '关闭助手窗口'}
                  className="w-8 h-8 rounded-full hover:bg-[#E5E5EA] text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </header>

            {/* Publish Popover Sheet */}
            {isDeveloper && publishOpen && (
              <div className="absolute top-[60px] right-5 z-30 w-[400px] rounded-[16px] bg-white border border-[#E5E7EB] shadow-[0_20px_50px_rgba(0,0,0,0.16)] p-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-1.5 text-[14px] font-bold text-[#1D1D1F]">
                      <ShieldCheck size={16} className="text-[#16A34A]" />
                      <span>已生成线上体验与 API 端点</span>
                    </div>
                    <p className="text-[12px] text-[#6E6E73] mt-0.5">
                      独立沙盒实例已就绪，兼容 OpenAI Responses 协议
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPublishOpen(false)}
                    className="text-[#8E8E93] hover:text-[#1D1D1F] cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>

                <div className="space-y-2.5">
                  <div>
                    <div className="text-[11.5px] font-medium text-[#6E6E73] mb-1">
                      独立 Web 体验链接
                    </div>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 px-2.5 py-1.5 rounded-[8px] bg-[#F6F6F8] border border-[#E5E7EB] text-[12px] text-[#1D1D1F] truncate">
                        {shareUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText('url', shareUrl)}
                        className="h-8 px-2.5 rounded-[8px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === 'url' ? <Check size={13} className="text-[#16A34A]" /> : <Copy size={13} />}
                        <span>{copiedKey === 'url' ? '已复制' : '复制'}</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="text-[11.5px] font-medium text-[#6E6E73] mb-1">
                      REST API Key（兼容 OpenAI SDK）
                    </div>
                    <div className="flex items-center gap-1.5">
                      <code className="flex-1 px-2.5 py-1.5 rounded-[8px] bg-[#F6F6F8] border border-[#E5E7EB] text-[12px] text-[#1D1D1F] truncate">
                        {apiKey}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText('key', apiKey)}
                        className="h-8 px-2.5 rounded-[8px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        {copiedKey === 'key' ? <Check size={13} className="text-[#16A34A]" /> : <Copy size={13} />}
                        <span>{copiedKey === 'key' ? '已复制' : '复制'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="rounded-[10px] bg-[#1C1C1E] p-3 text-[11px] font-mono text-[#E5E7EB] overflow-x-auto leading-relaxed">
                    {`curl -X POST ${shareUrl}/v1/chat \\\n  -H "Authorization: Bearer ${apiKey}" \\\n  -d '{"input":"为早班用工单 WO-2026-88421 筛选私有池候选灵工"}'`}
                  </div>
                </div>
              </div>
            )}

            {/* SPLIT BODY: DEVELOPER 50/50 | CONSUMER SINGLE-COLUMN */}
            <div
              className={`flex-1 min-h-0 grid ${
                isDeveloper
                  ? 'grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5EA]'
                  : 'grid-cols-1'
              }`}
            >
              {/* LEFT PANE: LIVE CONVERSATION & INTERACTIVE AGENT UI */}
              <div className="flex flex-col min-h-0 bg-white">

                {/* Hot Reload Prompt Banner */}
                {isDeveloper && hotReloadBanner && (
                  <div className="mx-5 mt-3 px-3.5 py-2 rounded-[10px] bg-[#FFFBEB] border border-[#FDE68A] text-[12px] text-[#92400E] flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Flame size={14} className="text-[#D97706] shrink-0" />
                      <span>{hotReloadBanner}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setHotReloadBanner(null)}
                      className="text-[#B45309] hover:text-[#78350F] cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )}

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                  {messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    const isSelected = msg.id === selectedMessage?.id;

                    if (isUser) {
                      return (
                        <div key={msg.id} className="flex justify-end">
                          <div className="max-w-[82%] rounded-[16px] rounded-tr-[4px] bg-[#007AFF] text-white px-4 py-2.5 text-[13.5px] leading-relaxed shadow-xs">
                            {msg.content}
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        onClick={() => isDeveloper && msg.trace && setSelectedMsgId(msg.id)}
                        className={`rounded-[16px] p-4 border transition-all ${
                          isDeveloper && isSelected
                            ? 'border-[#007AFF]/45 bg-[#F8FBFF]'
                            : 'border-[#E5E7EB] bg-[#FAFAFC] hover:border-[#D1D5DB]'
                        } ${isDeveloper && msg.trace ? 'cursor-pointer' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2 text-[12px]">
                            <span className="font-semibold text-[#1D1D1F]">{project.name}</span>
                            {isDeveloper && msg.replayCount && msg.replayCount > 0 && (
                              <span className="text-[#007AFF] font-medium">
                                · 第 {msg.replayCount} 次重跑
                              </span>
                            )}
                          </div>

                          {isDeveloper && msg.promptSource && !msg.isStreaming && (
                            <div className="flex items-center gap-1 shrink-0">
                              {onSavePositiveCase && (
                                <button
                                  type="button"
                                  disabled={Boolean(savedPositiveMsgIds[msg.id])}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    const skillOrMcpStep = msg.trace?.find(
                                      (s) => (s.type === 'skill' || s.type === 'mcp') && s.assetId
                                    );
                                    onSavePositiveCase({
                                      prompt: msg.promptSource!,
                                      agentOutput: msg.content,
                                      assetId: skillOrMcpStep?.assetId,
                                      latencyMs: msg.totalLatencyMs ?? 820,
                                      tokens: msg.totalTokens ?? 2100,
                                    });
                                    setSavedPositiveMsgIds((prev) => ({
                                      ...prev,
                                      [msg.id]: true,
                                    }));
                                  }}
                                  className={`h-6 px-2 rounded-[6px] text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                                    savedPositiveMsgIds[msg.id]
                                      ? 'text-[#15803D] cursor-default'
                                      : 'text-[#6E6E73] hover:text-[#15803D] hover:bg-[#ECFDF5] cursor-pointer'
                                  }`}
                                >
                                  {savedPositiveMsgIds[msg.id] ? (
                                    <>
                                      <Check size={11} />
                                      <span>已存正例</span>
                                    </>
                                  ) : (
                                    <>
                                      <BookmarkPlus size={11} />
                                      <span>存正例</span>
                                    </>
                                  )}
                                </button>
                              )}
                              {onAddBadCaseFeedback && (
                                <button
                                  type="button"
                                  disabled={Boolean(flaggedBadMsgIds[msg.id])}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleOpenBadCaseModal(msg);
                                  }}
                                  className={`h-6 px-2 rounded-[6px] text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                                    flaggedBadMsgIds[msg.id]
                                      ? 'text-[#B45309] cursor-default'
                                      : 'text-[#6E6E73] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer'
                                  }`}
                                >
                                  {flaggedBadMsgIds[msg.id] ? (
                                    <>
                                      <Check size={11} />
                                      <span>已标坏例</span>
                                    </>
                                  ) : (
                                    <>
                                      <Flag size={11} />
                                      <span>标坏例</span>
                                    </>
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReplayMessage(msg);
                                }}
                                className="h-6 px-2 rounded-[6px] text-[#007AFF] hover:bg-[#007AFF]/8 text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw size={11} />
                                <span>重跑</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {isDeveloper && msg.hotReloadDiffNote && (
                          <div className="mb-2.5 px-3 py-1.5 rounded-[8px] bg-[#ECFDF5] border border-[#BBF7D0] text-[11.5px] text-[#15803D] font-medium">
                            {msg.hotReloadDiffNote}
                          </div>
                        )}

                        <div
                          className="whitespace-pre-wrap"
                          style={{
                            fontSize: `${uiFoundation?.bodyFontSize ?? 14}px`,
                            fontWeight: uiFoundation?.bodyFontWeight ?? 400,
                            lineHeight: uiFoundation?.bodyLineHeight ?? 1.65,
                            color: uiFoundation?.bodyTextColor ?? '#1D1D1F',
                          }}
                        >
                          {renderInlineBold(msg.content)}
                          {msg.isStreaming && (
                            <span className="inline-block w-1.5 h-4 ml-0.5 bg-[#007AFF] align-middle animate-pulse" />
                          )}
                        </div>

                        {msg.uiComponent && (
                          <div onClick={(e) => e.stopPropagation()}>
                            <InteractiveAgentUI
                              payload={msg.uiComponent}
                              uiFoundation={uiFoundation}
                              onTableAction={handleTableAction}
                              onApprovalDecision={(reqId, decision, reason) =>
                                handleApprovalDecision(msg.id, reqId, decision, reason)
                              }
                              onFormSubmit={(formId, values) =>
                                handleFormSubmit(msg.id, formId, values)
                              }
                              onAskUserSubmit={(qId, sel, other, cancelled) =>
                                handleAskUserSubmit(msg.id, qId, sel, other, cancelled)
                              }
                              onSuggestedReplyClick={(sId, prompt) =>
                                handleSuggestedReplyClick(msg.id, sId, prompt)
                              }
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div ref={chatEndRef} />
                </div>

                {/* Packaged Test Suite Runner (Developer) / Quick Prompts (Consumer) + Input Composer */}
                <div className="px-5 py-3 border-t border-[#E5E5EA] bg-[#FAFAFC] space-y-2.5 shrink-0">
                  {isDeveloper ? (
                    <TestSuiteRunnerBar
                      mode={runnerMode}
                      onChangeMode={handleChangeRunnerMode}
                      singleCases={singleCustomCases}
                      onRunSingleCase={(tc) => dispatchUserPrompt(tc.prompt)}
                      collections={suiteOptions}
                      activeCollectionId={activeSuiteId}
                      collectionCases={activeSuiteCases}
                      onSelectCollection={handleSelectSuite}
                      cursor={suiteCursor}
                      results={suiteResults}
                      isAutoRunning={isAutoRunning}
                      pausedOnFailureCase={pausedOnFailureCase}
                      isResponding={isResponding}
                      failFast={failFast}
                      onToggleFailFast={() => setFailFast((v) => !v)}
                      onStepNext={handleStepNextCase}
                      onToggleAutoRun={handleToggleAutoRun}
                      onJumpAndRunCase={handleJumpAndRunCase}
                      onResetSuite={handleResetSuite}
                      onOpenImportNewCollection={() =>
                        setImportModalState({
                          open: true,
                          initialTarget: 'new-suite',
                          collectionId: activeSuiteId,
                          collectionName:
                            suiteOptions.find((s) => s.id === activeSuiteId)?.label ??
                            '全量回归',
                        })
                      }
                      onOpenImportIntoCollection={(collectionId, collectionName) =>
                        setImportModalState({
                          open: true,
                          initialTarget: 'append-collection',
                          collectionId,
                          collectionName,
                        })
                      }
                    />
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {QUICK_PROMPTS.map((qp) => (
                        <button
                          key={qp.label}
                          type="button"
                          disabled={isResponding}
                          onClick={() => dispatchUserPrompt(qp.prompt)}
                          className="h-7 px-3 rounded-full bg-white border border-[#E5E7EB] hover:border-[#007AFF] hover:text-[#007AFF] text-[12px] text-[#3A3A3C] font-medium transition-colors cursor-pointer disabled:opacity-50 truncate max-w-full"
                        >
                          {qp.label}
                        </button>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      setIsAutoRunning(false);
                      dispatchUserPrompt(inputValue);
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={inputValue}
                      onChange={(e) => setInputValue(e.target.value)}
                      placeholder={
                        isDeveloper
                          ? '输入测试指令，验证工具调度、UI 组件渲染与 Trace 链路...'
                          : '输入灵工调度指令，例如发单解析、私有池筛人、爽约补位或考勤发薪审批...'
                      }
                      className="flex-1 h-10 px-4 rounded-full border border-[#D1D5DB] bg-white text-[13.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
                    />
                    <button
                      type="submit"
                      disabled={!inputValue.trim() || isResponding}
                      aria-label={isDeveloper ? '发送测试消息' : '发送消息'}
                      className="h-10 w-10 rounded-full bg-[#007AFF] hover:bg-[#0066D6] disabled:bg-[#D1D5DB] text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    >
                      <Send size={15} />
                    </button>
                  </form>
                </div>
              </div>

              {/* RIGHT PANE: EXECUTION TRACE, KERNEL, FEEDBACK & EVAL (DEVELOPER ONLY) */}
              {isDeveloper && (
              <div className="flex flex-col min-h-0 bg-[#F9FAFB]">
                <div className="px-4 py-2 border-b border-[#E5E5EA] bg-[#FAFAFC] flex items-center justify-between gap-2 shrink-0 overflow-x-auto">
                  <div className="inline-flex items-center p-0.5 rounded-[8px] bg-[#EFEFF4] shrink-0">
                    {(
                      [
                        { id: 'trace', label: '执行链路' },
                        { id: 'kernel', label: '内核视图' },
                        { id: 'feedback', label: '反馈池', badge: pendingFeedbackCount, danger: true },
                        { id: 'eval', label: 'Eval 测评', badge: evalBenchmarks.length, danger: false },
                      ] as Array<{
                        id: 'trace' | 'kernel' | 'feedback' | 'eval';
                        label: string;
                        badge?: number;
                        danger?: boolean;
                      }>
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRightPaneTab(tab.id)}
                        className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                          rightPaneTab === tab.id
                            ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {typeof tab.badge === 'number' && tab.badge > 0 && (
                          <span
                            className={`text-[10.5px] font-semibold tabular-nums ${
                              tab.danger
                                ? 'text-[#DC2626]'
                                : rightPaneTab === tab.id
                                ? 'text-[#007AFF]'
                                : 'text-[#8E8E93]'
                            }`}
                          >
                            {tab.badge}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  {(rightPaneTab === 'trace' || rightPaneTab === 'kernel') && selectedMessage && (
                    <span className="text-[11.5px] font-mono tabular-nums text-[#6E6E73] whitespace-nowrap shrink-0">
                      {selectedMessage.totalLatencyMs ?? 0}ms · {(selectedMessage.totalTokens ?? 0).toLocaleString()} tok
                    </span>
                  )}
                </div>

                {rightPaneTab === 'kernel' ? (
                  <KernelFlowView
                    project={project}
                    assets={assets}
                    effectiveModelName={effectiveModel.name}
                    trace={activeTrace}
                    skillPromptOverrides={skillPromptOverrides}
                    highlightedStepId={highlightedStepId}
                    onInspectTraceStep={(stepId) => {
                      setRightPaneTab('trace');
                      setExpandedStepIds((prev) => ({ ...prev, [stepId]: true }));
                      window.setTimeout(() => {
                        traceNodeRefs.current[stepId]?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'center',
                        });
                      }, 80);
                    }}
                    onEditSkillStep={(step) => {
                      setRightPaneTab('trace');
                      handleStartEditSkill(step);
                    }}
                  />
                ) : rightPaneTab === 'feedback' ? (
                  <div className="flex-1 overflow-y-auto p-4">
                    <FeedbackPoolView
                      items={feedbackItems}
                      compact
                      onReviewItem={(item) => setReviewingFeedback(item)}
                    />
                  </div>
                ) : rightPaneTab === 'eval' ? (
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {/* Eval Summary + Run CTA */}
                    <div className="rounded-[12px] border border-[#E5E5EA] bg-white overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#F2F2F7] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-[#1D1D1F]">
                            Eval 基准测评集
                          </div>
                          <div className="text-[11.5px] text-[#6E6E73] truncate mt-0.5">
                            反馈池入库的真实错题自动流转至此，修改 Skill 后一键验证闭环
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setImportModalState({
                                open: true,
                                initialTarget: 'new-suite',
                                collectionId: activeSuiteId,
                                collectionName:
                                  suiteOptions.find((s) => s.id === activeSuiteId)?.label ??
                                  '全量回归',
                              })
                            }
                            className="h-8 px-3 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Upload size={12} />
                            <span>导入合集</span>
                          </button>
                          <button
                            type="button"
                            disabled={evalRunning}
                            onClick={handleTriggerEvalRun}
                            className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] disabled:bg-[#93C5FD] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            {evalRunning ? (
                              <>
                                <Loader2 size={12} className="animate-spin" />
                                <span>测评运行中...</span>
                              </>
                            ) : (
                              <>
                                <RefreshCw size={12} />
                                <span>运行基准测评</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 divide-x divide-[#F2F2F7] py-2.5 bg-[#FAFAFC] text-center tabular-nums">
                        <div>
                          <div className="text-[10.5px] text-[#8E8E93]">总考题</div>
                          <div className="mt-0.5 text-[15px] font-bold text-[#1D1D1F]">
                            {evalBenchmarks.length}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-[#8E8E93]">通过率</div>
                          <div
                            className={`mt-0.5 text-[15px] font-bold ${
                              evalPassRate >= 90 ? 'text-[#15803D]' : 'text-[#D97706]'
                            }`}
                          >
                            {evalPassRate}%
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-[#8E8E93]">反馈转化</div>
                          <div className="mt-0.5 text-[15px] font-bold text-[#007AFF]">
                            {feedbackDerivedEvalCount}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-[#8E8E93]">平均耗时</div>
                          <div className="mt-0.5 text-[15px] font-bold text-[#1D1D1F]">
                            {avgEvalLatency}ms
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Benchmark Cases List */}
                    <div className="rounded-[12px] border border-[#E5E7EB] bg-white divide-y divide-[#F2F2F7] overflow-hidden">
                      {evalBenchmarks.map((tc) => {
                        const sourceLabel =
                          tc.source === 'feedback-converted'
                            ? '反馈转化'
                            : tc.source === 'playground-positive'
                            ? '调试台正例'
                            : '原始基准';
                        return (
                          <div
                            key={tc.id}
                            className="px-4 py-3 hover:bg-[#FAFAFC] transition-colors space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0 flex items-center gap-2">
                                {tc.status === 'passed' ? (
                                  <CheckCircle2 size={14} className="text-[#16A34A] shrink-0" />
                                ) : tc.status === 'failed' ? (
                                  <XCircle size={14} className="text-[#DC2626] shrink-0" />
                                ) : (
                                  <Clock size={14} className="text-[#D97706] shrink-0" />
                                )}
                                <span className="font-mono text-[11.5px] font-semibold text-[#007AFF] tabular-nums shrink-0">
                                  {tc.id}
                                </span>
                                <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                                  {tc.name}
                                </span>
                              </div>

                              <button
                                type="button"
                                disabled={isResponding}
                                onClick={() => dispatchUserPrompt(tc.prompt)}
                                className="h-6 px-2.5 rounded-full bg-[#F2F2F7] hover:bg-[#007AFF] text-[#1D1D1F] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                              >
                                <Play size={10} className="fill-current" />
                                <span>试跑</span>
                              </button>
                            </div>

                            <div className="pl-[22px] text-[12px] text-[#4B5563] leading-relaxed">
                              期望标准：{tc.expectedBehavior}
                            </div>

                            <div className="pl-[22px] flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#8E8E93] tabular-nums">
                              <span
                                className={
                                  tc.source === 'feedback-converted'
                                    ? 'text-[#B45309] font-medium'
                                    : tc.source === 'playground-positive'
                                    ? 'text-[#007AFF] font-medium'
                                    : ''
                                }
                              >
                                {sourceLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={
                                  tc.status === 'passed'
                                    ? 'text-[#15803D] font-medium'
                                    : tc.status === 'failed'
                                    ? 'text-[#DC2626] font-medium'
                                    : 'text-[#D97706] font-medium'
                                }
                              >
                                {tc.status === 'passed'
                                  ? '通过'
                                  : tc.status === 'failed'
                                  ? '未通过'
                                  : '待验证'}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono">
                                {tc.latencyMs}ms · {tc.tokens} tok
                              </span>
                              {tc.note && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-[#6E6E73]">{tc.note}</span>
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                <div className="flex-1 overflow-y-auto p-5 space-y-3">
                  {/* Failure Case Trace Diagnostic Banner */}
                  {traceJumpTarget && (
                    <div className="rounded-[12px] border border-[#FECACA] bg-[#FEF2F2]/80 p-3.5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertTriangle size={15} className="text-[#DC2626] shrink-0" />
                          <span className="text-[12.5px] font-semibold text-[#991B1B] truncate">
                            失败用例溯源：{traceJumpTarget.testCase.id} ·{' '}
                            {traceJumpTarget.testCase.name}
                          </span>
                        </div>
                        {onClearTraceJump && (
                          <button
                            type="button"
                            onClick={() => {
                              setHighlightedStepId(null);
                              onClearTraceJump();
                            }}
                            aria-label="退出溯源高亮"
                            className="text-[#991B1B]/70 hover:text-[#991B1B] cursor-pointer shrink-0"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>

                      <pre className="rounded-[8px] bg-[#1C1C1E] text-[#FCA5A5] p-2.5 text-[11px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
                        {traceJumpTarget.testCase.failureLog ?? traceJumpTarget.testCase.note}
                      </pre>

                      <div className="flex items-center justify-between gap-2 pt-0.5 text-[11.5px]">
                        <span className="text-[#991B1B]">
                          已自动展开故障定位节点 · {traceJumpTarget.assetName}{' '}
                          {traceJumpTarget.fromVersion} → {traceJumpTarget.toVersion}
                        </span>
                        {(() => {
                          const targetStep = activeTrace.find(
                            (s) => s.id === highlightedStepId
                          );
                          if (targetStep?.type === 'skill' && targetStep.assetId) {
                            return (
                              <button
                                type="button"
                                onClick={() => handleStartEditSkill(targetStep)}
                                className="h-6 px-2.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Edit3 size={11} />
                                <span>热重载修复指令</span>
                              </button>
                            );
                          }
                          if (selectedMessage?.promptSource) {
                            return (
                              <button
                                type="button"
                                onClick={() => handleReplayMessage(selectedMessage)}
                                className="h-6 px-2.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <RotateCcw size={11} />
                                <span>重跑验证</span>
                              </button>
                            );
                          }
                          return null;
                        })()}
                      </div>
                    </div>
                  )}

                  {activeTrace.length === 0 ? (
                    <div className="py-16 text-center text-[13px] text-[#8E8E93]">
                      发送任意消息后，此处将实时展开意图路由、Skill 命中、MCP JSON 入出参与 UI 挂载全链路。
                    </div>
                  ) : (
                    activeTrace.map((step) => {
                      const isExpanded = Boolean(expandedStepIds[step.id]);
                      const isHighlightedTarget = highlightedStepId === step.id;
                      const isEditingThisSkill =
                        step.type === 'skill' &&
                        step.assetId &&
                        editingSkillId === step.assetId;
                      const isReloaded =
                        step.status === 'reloaded' ||
                        (step.assetId && Boolean(skillPromptOverrides[step.assetId]));

                      return (
                        <div
                          key={step.id}
                          ref={(el) => {
                            traceNodeRefs.current[step.id] = el;
                          }}
                          className={`rounded-[12px] border bg-white overflow-hidden transition-all ${
                            isHighlightedTarget
                              ? 'border-[#FCA5A5] ring-2 ring-[#DC2626]/15 shadow-[0_6px_20px_rgba(220,38,38,0.08)]'
                              : 'border-[#E5E7EB]'
                          }`}
                        >
                          {/* Step Header Row */}
                          <div
                            onClick={() =>
                              setExpandedStepIds((prev) => ({
                                ...prev,
                                [step.id]: !prev[step.id],
                              }))
                            }
                            className={`px-3.5 py-3 flex items-center justify-between gap-2 cursor-pointer select-none ${
                              isHighlightedTarget
                                ? 'bg-[#FEF2F2]/60 hover:bg-[#FEF2F2]'
                                : 'hover:bg-[#FAFAFC]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isExpanded ? (
                                <ChevronDown size={14} className="text-[#8E8E93] shrink-0" />
                              ) : (
                                <ChevronRight size={14} className="text-[#8E8E93] shrink-0" />
                              )}
                              <span
                                className={`w-5 h-5 rounded-full text-[11px] font-mono font-semibold inline-flex items-center justify-center shrink-0 tabular-nums ${
                                  isHighlightedTarget
                                    ? 'bg-[#DC2626] text-white'
                                    : 'bg-[#F2F2F7] text-[#3A3A3C]'
                                }`}
                              >
                                {step.stepNumber}
                              </span>
                              <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                                {step.title}
                              </span>
                              {isHighlightedTarget && (
                                <span className="text-[11px] font-semibold text-[#DC2626] whitespace-nowrap">
                                  · 失败定位节点
                                </span>
                              )}
                              {isReloaded && (
                                <span className="text-[11px] font-semibold text-[#D97706] whitespace-nowrap">
                                  · 已热重载
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0">
                              {step.type === 'skill' && step.assetId && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleStartEditSkill(step);
                                  }}
                                  className="h-6 px-2.5 rounded-full bg-[#EFF6FF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white text-[11.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <Edit3 size={11} />
                                  <span>编辑指令</span>
                                </button>
                              )}
                              <span className="text-[11.5px] font-mono tabular-nums text-[#6E6E73]">
                                {step.latencyMs}ms · {step.tokens} tok
                              </span>
                            </div>
                          </div>

                          {/* Step Details Body */}
                          {isExpanded && (
                            <div className="px-4 pb-3.5 pt-2 border-t border-[#F2F2F7] space-y-3 text-[12.5px]">
                              <p className="text-[#3A3A3C] leading-relaxed">{step.summary}</p>

                              {/* Inline Skill Hot Reload Editor */}
                              {isEditingThisSkill && step.assetId && (
                                <div className="rounded-[10px] border border-[#93C5FD] bg-[#EFF6FF]/50 p-3 space-y-2.5">
                                  <div className="flex items-center justify-between text-[12px]">
                                    <span className="font-semibold text-[#1D4ED8] font-mono">
                                      SKILL.md 热重载编辑器 · {step.assetName}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setEditingSkillId(null)}
                                      className="text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                                    >
                                      取消
                                    </button>
                                  </div>
                                  <RichPromptEditor
                                    value={draftSkillPrompt}
                                    onChange={setDraftSkillPrompt}
                                    rows={6}
                                    accent="blue"
                                    compact
                                    placeholder="编辑 SKILL.md 指令（支持直接粘贴富文本，选中文字后可设置加粗、斜体、下划线、删除线、链接与行内代码）..."
                                  />
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[11.5px] text-[#4B5563]">
                                      保存后无需重启内核，点击左侧「重新运行」立即对比效果
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSaveHotReload(
                                          step.assetId!,
                                          step.assetName ?? 'Skill'
                                        )
                                      }
                                      className="h-7 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                                    >
                                      保存并热重载
                                    </button>
                                  </div>
                                </div>
                              )}

                              {/* Skill Prompt Snapshot Preview (when not editing) */}
                              {step.type === 'skill' &&
                                !isEditingThisSkill &&
                                step.promptSnapshot && (
                                  <div className="rounded-[8px] bg-[#F6F6F8] border border-[#E5E7EB] p-2.5">
                                    <div className="text-[11px] font-medium text-[#6E6E73] mb-1">
                                      指令摘要
                                    </div>
                                    <div className="max-h-[140px] overflow-y-auto">
                                      <RichPromptViewer content={step.promptSnapshot} />
                                    </div>
                                  </div>
                                )}

                              {/* Transparent MCP Invocation Details (Tool + Auth Status + Input Payload + Raw JSON) */}
                              {step.type === 'mcp' && (
                                <div className="rounded-[9px] border border-[#E5E7EB] bg-[#FAFAFC] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-[#8E8E93] shrink-0">调用 Tool：</span>
                                    <code className="font-mono font-semibold text-[#007AFF] truncate">
                                      {step.mcpToolName ??
                                        (typeof step.inputJson?.tool === 'string'
                                          ? step.inputJson.tool
                                          : 'query_private_talent_pool')}
                                    </code>
                                  </div>
                                  <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold tabular-nums whitespace-nowrap">
                                    <ShieldCheck size={12.5} className="shrink-0" />
                                    <span>
                                      {step.mcpAuthStatus ??
                                        'SSO 透传成功 · actor: emp_10492 · 200 OK'}
                                    </span>
                                  </span>
                                </div>
                              )}

                              {/* Input / Output JSON blocks */}
                              {step.inputJson && (
                                <div>
                                  <div className="text-[11px] font-medium text-[#6E6E73] mb-1">
                                    {step.type === 'mcp' ? '入参 Payload' : '输入'}
                                  </div>
                                  <pre className="rounded-[8px] bg-[#F6F6F8] border border-[#E5E7EB] text-[#1D1D1F] p-2.5 text-[11.5px] font-mono overflow-x-auto leading-relaxed">
                                    {JSON.stringify(step.inputJson, null, 2)}
                                  </pre>
                                </div>
                              )}

                              {step.outputJson && (
                                <div>
                                  <div className="text-[11px] font-medium text-[#6E6E73] mb-1">
                                    {step.type === 'mcp' ? '返回原始 JSON' : '输出'}
                                  </div>
                                  <pre className="rounded-[8px] bg-[#F6F6F8] border border-[#E5E7EB] text-[#1D1D1F] p-2.5 text-[11.5px] font-mono overflow-x-auto leading-relaxed">
                                    {JSON.stringify(step.outputJson, null, 2)}
                                  </pre>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
                )}
              </div>
              )}
            </div>

            {/* Quick Bad Case Capture Super Modal (Playground 标坏例) */}
            {badCaseTargetMsg && (
              <div
                className="fixed inset-0 z-[70] bg-black/35 backdrop-blur-[4px] flex items-center justify-center p-4"
                onClick={() => setBadCaseTargetMsg(null)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="标记坏例并进入反馈池"
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[520px] rounded-[18px] bg-white shadow-[0_24px_60px_rgba(0,0,0,0.22)] border border-black/[0.08] overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[15px] font-bold text-[#1D1D1F]">
                        标记坏例 · 收入反馈纠偏池
                      </h3>
                      <p className="text-[12px] text-[#6E6E73] mt-0.5">
                        系统将自动打包触发原话、Trace 链路与 MCP 参数快照
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBadCaseTargetMsg(null)}
                      aria-label="关闭标坏例弹窗"
                      className="w-7 h-7 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="rounded-[10px] bg-[#FAFAFC] border border-[#E5E7EB] px-3.5 py-2.5 text-[12px] text-[#4B5563]">
                      <div className="text-[11px] text-[#8E8E93] mb-0.5">当前触发原话</div>
                      <div className="text-[#1D1D1F] font-medium line-clamp-2">
                        “{badCaseTargetMsg.promptSource}”
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[12px] font-medium text-[#3A3A3C]">
                        错误聚类标签
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {FEEDBACK_CLUSTERS.map((c) => (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => setBadCaseCluster(c.key)}
                            className={`px-3 py-2 rounded-[10px] border text-left text-[12px] transition-all cursor-pointer ${
                              badCaseCluster === c.key
                                ? 'border-[#007AFF] bg-[#F5F9FF] text-[#007AFF] font-semibold'
                                : 'border-[#E5E7EB] bg-white text-[#3A3A3C] hover:border-[#C7C7CC]'
                            }`}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="playground-badcase-expected"
                        className="block text-[12px] font-medium text-[#3A3A3C]"
                      >
                        期望正确结果
                      </label>
                      <textarea
                        id="playground-badcase-expected"
                        rows={3}
                        value={badCaseExpected}
                        onChange={(e) => setBadCaseExpected(e.target.value)}
                        placeholder="例如：应直接拦截健康证剩余不足 15 天的陈志强，改推李明阳并标注健康证有效期"
                        className="w-full px-3 py-2 rounded-[10px] border border-[#D1D5DB] bg-white text-[13px] text-[#1D1D1F] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
                      />
                    </div>
                  </div>

                  <div className="px-5 py-3.5 border-t border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setBadCaseTargetMsg(null)}
                      className="h-8 px-4 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={!badCaseExpected.trim()}
                      onClick={handleConfirmBadCase}
                      className="h-8 px-4 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] disabled:bg-[#D1D5DB] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      收入反馈池
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Focused Side-by-Side Feedback Review Modal inside Sandbox */}
            <FeedbackReviewModal
              item={reviewingFeedback}
              assets={assets}
              nextEvalId={`BM-${String(evalBenchmarks.length + 1).padStart(2, '0')}`}
              onClose={() => setReviewingFeedback(null)}
              onConfirmPatch={(payload) => {
                onResolveFeedbackToPatch?.(payload);
                const targetAsset = assets.find((a) => a.id === payload.targetSkillId);
                if (targetAsset) {
                  const basePrompt =
                    skillPromptOverrides[targetAsset.id] ?? targetAsset.skillPrompt ?? '';
                  const patchedPrompt = `${basePrompt}\n\n## [反馈沉淀硬规则]\n- ${payload.rulePatch}`.trim();
                  setSkillPromptOverrides((prev) => ({
                    ...prev,
                    [targetAsset.id]: patchedPrompt,
                  }));
                  setHotReloadBanner(
                    `已将纠偏规则注入「${targetAsset.name}」并热重载，点击左侧「重跑」或切至「Eval 测评」一键验证。`
                  );
                }
              }}
              onConfirmEval={(payload) => {
                onResolveFeedbackToEval?.(payload);
                setRightPaneTab('eval');
              }}
            />
            {/* Import Test Suite Modal (一次性导入新合集 & 合集内部追加导入) */}
            <ImportTestSuiteModal
              open={importModalState.open}
              initialTarget={importModalState.initialTarget}
              activeCollectionId={importModalState.collectionId}
              activeCollectionName={importModalState.collectionName}
              feedbackItems={feedbackItems}
              onClose={() =>
                setImportModalState((prev) => ({ ...prev, open: false }))
              }
              onImport={handleImportSuite}
            />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
