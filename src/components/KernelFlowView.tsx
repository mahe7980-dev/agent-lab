import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Bot,
  Cpu,
  Edit3,
  GitBranch,
  Layers,
  LayoutTemplate,
  Play,
  Plug,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
} from 'lucide-react';
import { AgentProject, AssetItem, TraceStep } from '../types';
import {
  CONNECTOR_AUTH_OPTIONS,
  getDefaultConnectorAuth,
} from '../data/mockData';

interface KernelFlowViewProps {
  project: AgentProject;
  assets: AssetItem[];
  effectiveModelName: string;
  trace: TraceStep[];
  skillPromptOverrides: Record<string, string>;
  highlightedStepId: string | null;
  onInspectTraceStep: (stepId: string) => void;
  onEditSkillStep: (step: TraceStep) => void;
}

type KernelNodeKind =
  | 'router'
  | 'skill'
  | 'mcp'
  | 'subagent'
  | 'guardrail'
  | 'ui';

interface KernelFlowNode {
  id: string;
  traceStep?: TraceStep;
  kind: KernelNodeKind;
  layerLabel: string;
  title: string;
  subtitle: string;
  badge?: string;
  stateFrom: string;
  stateTo: string;
  edgeLabel: string;
  mechanism: string;
  latencyMs?: number;
  tokens?: number;
  isReloaded?: boolean;
  isHighlighted?: boolean;
}

const NODE_STYLE: Record<
  KernelNodeKind,
  {
    accentText: string;
    accentBg: string;
    iconBg: string;
    ringColor: string;
    icon: React.ReactNode;
  }
> = {
  router: {
    accentText: 'text-[#007AFF]',
    accentBg: 'bg-[#EFF6FF]',
    iconBg: 'bg-[#007AFF]',
    ringColor: 'ring-[#007AFF]/25 border-[#007AFF]',
    icon: <Sparkles size={14} className="text-white" />,
  },
  skill: {
    accentText: 'text-[#4F46E5]',
    accentBg: 'bg-[#EEF2FF]',
    iconBg: 'bg-[#4F46E5]',
    ringColor: 'ring-[#4F46E5]/25 border-[#4F46E5]',
    icon: <Layers size={14} className="text-white" />,
  },
  mcp: {
    accentText: 'text-[#059669]',
    accentBg: 'bg-[#ECFDF5]',
    iconBg: 'bg-[#059669]',
    ringColor: 'ring-[#059669]/25 border-[#059669]',
    icon: <Plug size={14} className="text-white" />,
  },
  subagent: {
    accentText: 'text-[#7C3AED]',
    accentBg: 'bg-[#F5F3FF]',
    iconBg: 'bg-[#7C3AED]',
    ringColor: 'ring-[#7C3AED]/25 border-[#7C3AED]',
    icon: <Bot size={14} className="text-white" />,
  },
  guardrail: {
    accentText: 'text-[#D97706]',
    accentBg: 'bg-[#FFFBEB]',
    iconBg: 'bg-[#D97706]',
    ringColor: 'ring-[#D97706]/25 border-[#D97706]',
    icon: <ShieldCheck size={14} className="text-white" />,
  },
  ui: {
    accentText: 'text-[#0284C7]',
    accentBg: 'bg-[#F0F9FF]',
    iconBg: 'bg-[#0284C7]',
    ringColor: 'ring-[#0284C7]/25 border-[#0284C7]',
    icon: <LayoutTemplate size={14} className="text-white" />,
  },
};

export const KernelFlowView: React.FC<KernelFlowViewProps> = ({
  project,
  assets,
  effectiveModelName,
  trace,
  skillPromptOverrides,
  highlightedStepId,
  onInspectTraceStep,
  onEditSkillStep,
}) => {
  const runtimeAsset = assets.find((a) => a.id === project.runtimeId);

  const nodes = useMemo<KernelFlowNode[]>(() => {
    if (trace.length === 0) return [];

    const result: KernelFlowNode[] = [];
    let prevState = 'INPUT_RECEIVED';

    const getAuthShortLabel = (assetId?: string) => {
      if (!assetId) return '鉴权中间件';
      const cfg = project.connectorAuthConfigs?.[assetId] ?? getDefaultConnectorAuth(assetId);
      const found = CONNECTOR_AUTH_OPTIONS.find((o) => o.id === cfg.mode);
      if (cfg.mode === 'sso-passthrough') return 'SSO 透传';
      if (cfg.mode === 'oauth2') return 'OAuth 2.0';
      if (cfg.mode === 'api-key') return 'Vault Key';
      return found?.label ?? '鉴权托管';
    };

    const wf = project.workflowSource;
    const wfAuthShort = getAuthShortLabel(wf.mcpConnectorId ?? 'mcp-linggong-core');

    trace.forEach((step) => {
      // Insert Kernel Guardrail & State Machine Gate right before the UI rendering step
      if (step.type === 'ui') {
        const nextGuardrailState =
          wf.mode === 'business-system' ? 'STATE_MACHINE_VERIFIED' : 'POLICY_VERIFIED';
        const isApprovalSuspend =
          step.title.includes('ApprovalCard') ||
          String(step.outputJson?.component ?? '') === 'ApprovalCard';

        result.push({
          id: 'kernel-guardrail-gate',
          kind: 'guardrail',
          layerLabel: '内核护栏与 MCP 状态机',
          title:
            wf.mode === 'business-system'
              ? `MCP 状态机校验 · ${wf.sampleBizId || 'WO-2026-88421'}`
              : '安全护栏与写入权限门控',
          subtitle:
            wf.mode === 'business-system'
              ? `${wfAuthShort} · 当前态：${wf.stateLabel ?? '已校验'}`
              : '只读分析放行 · 高危写操作挂起等待人工确认',
          badge: isApprovalSuspend ? '挂起待确认' : '校验放行',
          stateFrom: prevState,
          stateTo: nextGuardrailState,
          edgeLabel: isApprovalSuspend
            ? '命中高敏写操作 · 挂起断点'
            : wf.mode === 'business-system'
            ? '经 MCP 校验 allowed_actions 状态跃迁'
            : '安全策略与 PII 脱敏校验',
          mechanism:
            wf.mode === 'business-system'
              ? '内核在写操作或交互卡片输出前经由已挂载 MCP 连接器调用状态机规则工具，确认当前单据合法动作并防止模型越权修改状态。'
              : '内核在最终输出前执行只读边界与敏感字段脱敏检查，确保未授权的外部写入动作不会静默执行。',
          latencyMs: 14,
        });
        prevState = nextGuardrailState;
      }

      const isReloaded =
        step.status === 'reloaded' ||
        Boolean(step.assetId && skillPromptOverrides[step.assetId]);
      const isHighlighted = highlightedStepId === step.id;

      if (step.type === 'router') {
        const intent = String(step.outputJson?.intent ?? 'task_dispatch');
        const nextState = 'INTENT_ROUTED';
        result.push({
          id: step.id,
          traceStep: step,
          kind: 'router',
          layerLabel: '模型推理与意图路由',
          title: `${effectiveModelName} · 意图规划`,
          subtitle: step.summary,
          badge: intent,
          stateFrom: prevState,
          stateTo: nextState,
          edgeLabel: '解析用户意图与上下文规划',
          mechanism:
            '内核先通过模型适配网关调用当前推理模型，识别业务场景、提取关键槽位并规划后续 Skill 与 MCP 的执行图。',
          latencyMs: step.latencyMs,
          tokens: step.tokens,
          isHighlighted,
        });
        prevState = nextState;
      } else if (step.type === 'skill') {
        const nextState = 'SOP_BOUND';
        result.push({
          id: step.id,
          traceStep: step,
          kind: 'skill',
          layerLabel: 'Skill 业务 SOP',
          title: step.assetName ?? step.title.replace(/^命中 Skill:\s*/, ''),
          subtitle: step.summary,
          badge: isReloaded ? '热重载生效' : '规则约束注入',
          stateFrom: prevState,
          stateTo: nextState,
          edgeLabel: '按需挂载领域 SOP 与排序权重',
          mechanism:
            '内核动态加载匹配的 SKILL.md 业务 SOP 指令与领域规则（如爽约率负向权重、追问槽位模板），裁剪无关上下文以降低 Token 消耗。',
          latencyMs: step.latencyMs,
          tokens: step.tokens,
          isReloaded,
          isHighlighted,
        });
        prevState = nextState;
      } else if (step.type === 'mcp') {
        const nextState = 'TOOL_EXECUTED';
        const toolName =
          typeof step.inputJson?.tool === 'string' ? step.inputJson.tool : undefined;
        result.push({
          id: step.id,
          traceStep: step,
          kind: 'mcp',
          layerLabel: 'MCP 原子接口',
          title: step.assetName ?? step.title.replace(/^调用连接器 MCP:\s*/, ''),
          subtitle: toolName ? `${toolName} · ${step.summary}` : step.summary,
          badge: getAuthShortLabel(step.assetId),
          stateFrom: prevState,
          stateTo: nextState,
          edgeLabel: '凭证中间件代填 · 调用外部系统',
          mechanism:
            '模型仅输出结构化工具入参，内核 MCP 网关负责自动注入 OAuth/SSO 令牌、执行 Schema 校验与幂等防重，再将精简结果回传模型。',
          latencyMs: step.latencyMs,
          tokens: step.tokens,
          isHighlighted,
        });
        prevState = nextState;
      } else if (step.type === 'subagent') {
        const nextState = 'SUBAGENT_SYNCED';
        result.push({
          id: step.id,
          traceStep: step,
          kind: 'subagent',
          layerLabel: '原子子助手协同',
          title: step.assetName ?? step.title.replace(/^协同助手:\s*/, ''),
          subtitle: step.summary,
          badge: '独立上下文隔离',
          stateFrom: prevState,
          stateTo: nextState,
          edgeLabel: '委派子任务 · 隔离上下文复核',
          mechanism:
            '主控内核将专职任务委派给具备独立上下文窗口的原子子助手（如只读验收或 C 端找活），收回结构化结论避免主对话污染。',
          latencyMs: step.latencyMs,
          tokens: step.tokens,
          isHighlighted,
        });
        prevState = nextState;
      } else {
        const comp = String(step.outputJson?.component ?? 'InteractiveUI');
        const nextState = 'UI_RENDERED';
        result.push({
          id: step.id,
          traceStep: step,
          kind: 'ui',
          layerLabel: '交互组件输出',
          title: `${step.assetName ?? '交互视图'} (${comp})`,
          subtitle: step.summary,
          badge: '等待用户回传',
          stateFrom: prevState,
          stateTo: nextState,
          edgeLabel: '流式渲染协议输出前端卡片',
          mechanism:
            '内核将最终结构化结果按 Agent UI 协议流式下发，渲染为可操作的表格、表单或审批卡片，用户点击后将直接触发下一轮状态跃迁。',
          latencyMs: step.latencyMs,
          tokens: step.tokens,
          isHighlighted,
        });
        prevState = nextState;
      }
    });

    return result;
  }, [trace, project, effectiveModelName, skillPromptOverrides, highlightedStepId]);

  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [replayIndex, setReplayIndex] = useState<number | null>(null);

  useEffect(() => {
    if (nodes.length === 0) {
      setSelectedNodeId(null);
      return;
    }
    if (highlightedStepId && nodes.some((n) => n.id === highlightedStepId)) {
      setSelectedNodeId(highlightedStepId);
      return;
    }
    setSelectedNodeId((prev) =>
      prev && nodes.some((n) => n.id === prev) ? prev : nodes[0].id
    );
  }, [nodes, highlightedStepId]);

  useEffect(() => {
    if (replayIndex === null) return;
    if (replayIndex >= nodes.length) {
      const doneTimer = window.setTimeout(() => setReplayIndex(null), 500);
      return () => window.clearTimeout(doneTimer);
    }
    setSelectedNodeId(nodes[replayIndex].id);
    const timer = window.setTimeout(() => {
      setReplayIndex((idx) => (idx === null ? null : idx + 1));
    }, 680);
    return () => window.clearTimeout(timer);
  }, [replayIndex, nodes]);

  const selectedNode =
    nodes.find((n) => n.id === selectedNodeId) ?? nodes[0] ?? null;

  const isReplaying = replayIndex !== null;

  if (nodes.length === 0) {
    return (
      <div className="py-16 text-center text-[13px] text-[#8E8E93]">
        发送任意测试消息后，此处将可视化呈现内核状态跃迁流程图。
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Compact Kernel Identity + Live Replay Control */}
      <div className="px-5 pt-3.5 pb-2.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0 text-[12px] text-[#6E6E73]">
          <Cpu size={13.5} className="text-[#007AFF] shrink-0" />
          <span className="font-semibold text-[#1D1D1F] truncate">
            {runtimeAsset?.name ?? 'Core-Pro v2.4 LTS'}
          </span>
          <span className="text-[#D1D5DB]">·</span>
          <span className="truncate">
            {project.workflowSource.mode === 'business-system'
              ? '受控状态机模式'
              : '自主规划模式'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setReplayIndex(isReplaying ? null : 0)}
          className={`h-7 px-2.5 rounded-full text-[11.5px] font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
            isReplaying
              ? 'bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
              : 'bg-white border border-[#E5E7EB] hover:border-[#007AFF] text-[#1D1D1F] hover:text-[#007AFF]'
          }`}
        >
          {isReplaying ? (
            <>
              <Square size={10} className="fill-current" />
              <span>停止回放</span>
            </>
          ) : (
            <>
              <Play size={10} className="fill-current text-[#007AFF]" />
              <span>回放跃迁</span>
            </>
          )}
        </button>
      </div>

      {/* Scrollable Flowchart Canvas */}
      <div className="flex-1 overflow-y-auto px-5 pb-4">
        <div className="rounded-[14px] border border-[#E5E7EB] bg-white bg-[radial-gradient(#E5E7EB_1px,transparent_1px)] [background-size:16px_16px] px-4 py-4">
          <div className="max-w-[520px] mx-auto flex flex-col items-center">
            {nodes.map((node, idx) => {
              const style = NODE_STYLE[node.kind];
              const isSelected = selectedNode?.id === node.id;
              const isActiveReplay = isReplaying && replayIndex === idx;
              const isPassedReplay = isReplaying && replayIndex > idx;

              return (
                <React.Fragment key={node.id}>
                  {/* Directional State Transition Arrow */}
                  {idx > 0 && (
                    <div className="flex flex-col items-center py-0.5 select-none">
                      <svg
                        width="20"
                        height="26"
                        viewBox="0 0 20 26"
                        fill="none"
                        className="overflow-visible"
                      >
                        <line
                          x1="10"
                          y1="0"
                          x2="10"
                          y2="20"
                          stroke={
                            isActiveReplay || isPassedReplay || isSelected
                              ? '#007AFF'
                              : '#CBD5E1'
                          }
                          strokeWidth={isActiveReplay ? '2' : '1.5'}
                          strokeDasharray={isActiveReplay ? '3 2' : undefined}
                        />
                        <path
                          d="M6.5 16.5L10 21.5L13.5 16.5"
                          stroke={
                            isActiveReplay || isPassedReplay || isSelected
                              ? '#007AFF'
                              : '#CBD5E1'
                          }
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                      <span
                        className={`-mt-[19px] mb-[6px] px-2 py-0.5 rounded-full text-[10.5px] font-medium border transition-colors ${
                          isActiveReplay
                            ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#007AFF]'
                            : 'bg-white/95 border-[#E5E7EB] text-[#6E6E73]'
                        }`}
                      >
                        {node.edgeLabel}
                      </span>
                    </div>
                  )}

                  {/* Kernel Flow Node Card */}
                  <motion.button
                    type="button"
                    onClick={() => {
                      setReplayIndex(null);
                      setSelectedNodeId(node.id);
                    }}
                    animate={
                      isActiveReplay
                        ? { scale: [1, 1.015, 1] }
                        : { scale: 1 }
                    }
                    transition={{ duration: 0.35 }}
                    className={`w-full text-left rounded-[12px] border bg-white px-3.5 py-2.5 transition-all cursor-pointer ${
                      node.isHighlighted
                        ? 'border-[#FCA5A5] ring-2 ring-[#DC2626]/20 bg-[#FEF2F2]/40'
                        : isActiveReplay || isSelected
                        ? `${style.ringColor} ring-2 shadow-[0_6px_20px_-6px_rgba(0,122,255,0.18)]`
                        : 'border-[#E5E7EB] hover:border-[#CBD5E1] shadow-[0_1px_2px_rgba(0,0,0,0.03)]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-7 h-7 rounded-[8px] ${style.iconBg} inline-flex items-center justify-center shrink-0 mt-0.5 shadow-xs`}
                      >
                        {style.icon}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-[5px] shrink-0 ${style.accentBg} ${style.accentText}`}
                            >
                              {node.layerLabel}
                            </span>
                            {node.badge && (
                              <span className="text-[10.5px] font-mono text-[#6E6E73] truncate">
                                · {node.badge}
                              </span>
                            )}
                          </div>
                          {typeof node.latencyMs === 'number' && (
                            <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] shrink-0">
                              {node.latencyMs}ms
                            </span>
                          )}
                        </div>

                        <div className="mt-1 text-[13px] font-semibold text-[#1D1D1F] truncate">
                          {node.title}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#6E6E73] line-clamp-1">
                          {node.subtitle}
                        </div>
                      </div>
                    </div>
                  </motion.button>
                </React.Fragment>
              );
            })}

            {/* Feedback Loop Indicator */}
            <div className="mt-3 w-full rounded-[10px] border border-dashed border-[#CBD5E1] bg-[#F8FAFC]/90 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <RefreshCw size={11.5} className="text-[#007AFF] shrink-0" />
                <span className="truncate">
                  交互闭环：用户在左侧卡片操作后，事件回传内核触发下一轮状态跃迁
                </span>
              </span>
              <span className="font-mono text-[10.5px] text-[#94A3B8] shrink-0">
                LOOP
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Pinned Selected Node Inspector */}
      {selectedNode && (
        <div className="px-5 py-3 border-t border-[#E5E5EA] bg-white shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0 text-[11.5px] font-mono">
              <GitBranch size={12.5} className="text-[#007AFF] shrink-0" />
              <span className="text-[#8E8E93] truncate">{selectedNode.stateFrom}</span>
              <span className="text-[#007AFF]">→</span>
              <span className="font-semibold text-[#1D1D1F] truncate">
                {selectedNode.stateTo}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {selectedNode.traceStep?.type === 'skill' &&
                selectedNode.traceStep.assetId && (
                  <button
                    type="button"
                    onClick={() => onEditSkillStep(selectedNode.traceStep!)}
                    className="h-6 px-2 rounded-[6px] bg-[#EFF6FF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Edit3 size={10.5} />
                    <span>热重载指令</span>
                  </button>
                )}
              {selectedNode.traceStep && (
                <button
                  type="button"
                  onClick={() => onInspectTraceStep(selectedNode.traceStep!.id)}
                  className="h-6 px-2 rounded-[6px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[11px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <span>查看 JSON 明细</span>
                  <ArrowUpRight size={11} />
                </button>
              )}
            </div>
          </div>

          <p className="text-[12px] text-[#4B5563] leading-relaxed">
            <strong className="text-[#1D1D1F] font-semibold">内核机制：</strong>
            {selectedNode.mechanism}
          </p>
        </div>
      )}
    </div>
  );
};
