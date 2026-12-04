import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  GitBranch,
  Layers,
  Loader2,
  Play,
  Plug,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { BestPracticeScenario, BestPracticeStepKind, SceneTemplate } from '../types';

interface BestPracticeLibraryProps {
  scenarios: BestPracticeScenario[];
  templates: SceneTemplate[];
  onTryTemplate: (template: SceneTemplate) => void;
  onOpenTemplateInBuilder: (template: SceneTemplate) => void;
}

const STEP_ICON_MAP: Record<
  BestPracticeStepKind,
  React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>
> = {
  state: GitBranch,
  skill: BookOpen,
  mcp: Plug,
  ui: Layers,
  subagent: Bot,
};

interface BestPracticeDetailModalProps {
  scenario: BestPracticeScenario | null;
  template?: SceneTemplate;
  onClose: () => void;
  onTryTemplate: (template: SceneTemplate) => void;
  onOpenTemplateInBuilder: (template: SceneTemplate) => void;
}

const BestPracticeDetailModal: React.FC<BestPracticeDetailModalProps> = ({
  scenario,
  template,
  onClose,
  onTryTemplate,
  onOpenTemplateInBuilder,
}) => {
  const [simPhase, setSimPhase] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [replayNonce, setReplayNonce] = useState(0);

  useEffect(() => {
    if (!scenario) return;
    setSimPhase(0);
    setIsPlaying(true);
  }, [scenario]);

  useEffect(() => {
    if (!scenario) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [scenario, onClose]);

  useEffect(() => {
    if (!scenario || !isPlaying) return;

    let current = simPhase >= scenario.steps.length ? 0 : simPhase;
    let timerId: number | null = null;

    const scheduleNext = (delayMs: number) => {
      timerId = window.setTimeout(() => {
        current = current >= scenario.steps.length ? 0 : current + 1;
        setSimPhase(current);
        scheduleNext(current === scenario.steps.length ? 1800 : 950);
      }, delayMs);
    };

    scheduleNext(simPhase === scenario.steps.length ? 1800 : 950);

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [scenario, isPlaying, replayNonce]);

  if (!scenario) return null;

  const activeStep =
    simPhase < scenario.steps.length ? scenario.steps[simPhase] : null;
  const isCompleted = simPhase === scenario.steps.length;

  const handleSelectStep = (idx: number) => {
    setIsPlaying(false);
    setSimPhase(idx);
  };

  const handleReplay = () => {
    setSimPhase(0);
    setIsPlaying(true);
    setReplayNonce((n) => n + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[4px] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="bp-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[780px] max-h-[88vh] rounded-[20px] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.2)] border border-black/[0.06] flex flex-col overflow-hidden"
      >
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="text-[12px] text-[#6E6E73] flex items-center gap-1.5">
              <span>{scenario.templateOriginLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{scenario.domainLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{scenario.steps.length} 步工作流</span>
            </div>
            <h3
              id="bp-modal-title"
              className="mt-1 text-[17.5px] font-bold tracking-[-0.02em] text-[#1D1D1F]"
            >
              {scenario.title}
            </h3>
            <p className="mt-1 text-[13px] text-[#6E6E73] leading-relaxed">
              {scenario.summary}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭场景详情"
            className="w-7 h-7 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={14} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Assembled Building Blocks */}
          <div>
            <div className="text-[12.5px] font-semibold text-[#1D1D1F] mb-2.5">
              积木装配构成
            </div>
            <div className="rounded-[12px] border border-[#E5E5EA] bg-[#FAFAFC] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5EA]">
              {scenario.blocks.map((block) => (
                <div key={block.role} className="px-3.5 py-2.5 min-w-0">
                  <div className="text-[11px] text-[#8E8E93]">{block.role}</div>
                  <div className="mt-0.5 text-[12.5px] font-semibold text-[#1D1D1F] truncate">
                    {block.name}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Simulation Pipeline */}
          <div>
            <div className="flex items-center justify-between gap-3 mb-2.5">
              <div className="min-w-0 flex items-center gap-2 text-[12.5px]">
                <span className="font-semibold text-[#1D1D1F] shrink-0">
                  模拟环境执行链路
                </span>
                <span className="text-[#6E6E73] truncate">{scenario.simInput}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeStep ? (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#007AFF] tabular-nums">
                    {isPlaying && <Loader2 size={12} className="animate-spin shrink-0" />}
                    <span>
                      第 {simPhase + 1}/{scenario.steps.length} 步 · {activeStep.latencyMs}ms
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[12px] font-medium text-[#16A34A] tabular-nums">
                    <CheckCircle2 size={12} className="shrink-0" />
                    <span>推演完成 · {scenario.totalLatencyLabel}</span>
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleReplay}
                  className="h-6 px-2.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw size={11} />
                  <span>重播链路</span>
                </button>
              </div>
            </div>

            <div className="rounded-[14px] border border-[#E5E5EA] bg-[#F8FAFC] p-4">
              {/* 4-Node Visual Pipeline */}
              <div className="grid grid-cols-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] gap-2 sm:gap-1.5 items-stretch">
                {scenario.steps.map((step, idx) => {
                  const StepIcon = STEP_ICON_MAP[step.kind];
                  const isStepActive = simPhase === idx;
                  const isStepDone = simPhase > idx;
                  const isStepUpcoming = simPhase < idx;
                  const isConnectorPassed = simPhase > idx;
                  const isConnectorStreaming = simPhase === idx && isPlaying;

                  return (
                    <React.Fragment key={step.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectStep(idx)}
                        className={`text-left rounded-[11px] border px-3 py-2.5 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] flex flex-col justify-between min-w-0 cursor-pointer ${
                          isStepActive
                            ? 'bg-[#EFF6FF] border-[#007AFF] scale-[1.02] shadow-[0_4px_12px_-4px_rgba(0,122,255,0.28)]'
                            : isStepDone
                            ? 'bg-white border-[#BBF7D0] hover:border-[#86EFAC]'
                            : isStepUpcoming
                            ? 'bg-white/80 border-[#E5E7EB] opacity-70 hover:opacity-100'
                            : 'bg-white border-[#E5E7EB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 w-full">
                          <span
                            className={`inline-flex items-center gap-1 text-[11px] font-medium truncate ${
                              isStepActive
                                ? 'text-[#007AFF]'
                                : isStepDone
                                ? 'text-[#16A34A]'
                                : 'text-[#8E8E93]'
                            }`}
                          >
                            <StepIcon size={11.5} strokeWidth={2.1} className="shrink-0" />
                            <span className="truncate">{step.kindLabel}</span>
                          </span>

                          {isStepDone ? (
                            <CheckCircle2 size={12} className="text-[#16A34A] shrink-0" />
                          ) : isStepActive && isPlaying ? (
                            <Loader2 size={12} className="text-[#007AFF] animate-spin shrink-0" />
                          ) : (
                            <span className="font-mono text-[10.5px] text-[#AEAEB2] tabular-nums shrink-0">
                              0{idx + 1}
                            </span>
                          )}
                        </div>

                        <div
                          className={`mt-2 text-[13px] font-semibold leading-tight truncate w-full ${
                            isStepActive ? 'text-[#0051A8]' : 'text-[#1D1D1F]'
                          }`}
                        >
                          {step.title}
                        </div>
                        <div className="mt-1 font-mono text-[10.5px] text-[#8E8E93] tabular-nums truncate w-full">
                          {step.latencyMs}ms
                        </div>
                      </button>

                      {idx < scenario.steps.length - 1 && (
                        <div
                          aria-hidden="true"
                          className="hidden sm:flex items-center justify-center w-5 shrink-0"
                        >
                          <div className="w-full h-[2px] rounded-full bg-[#E5E7EB] relative overflow-hidden">
                            {isConnectorPassed && (
                              <div className="absolute inset-0 bg-[#16A34A]/70 transition-opacity duration-200" />
                            )}
                            {isConnectorStreaming && (
                              <div className="absolute inset-y-0 left-0 w-3 rounded-full bg-gradient-to-r from-[#007AFF]/20 via-[#007AFF] to-[#38BDF8] animate-pipeline-travel" />
                            )}
                          </div>
                        </div>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>

              {/* Active Step Trace Output */}
              <div className="mt-3 px-3.5 py-2.5 rounded-[10px] bg-white border border-[#E5E5EA] flex items-center justify-between gap-3">
                {activeStep ? (
                  <>
                    <div className="min-w-0 flex items-center gap-2.5">
                      <span className="font-mono text-[11.5px] font-medium text-[#007AFF] shrink-0">
                        {activeStep.assetName}
                      </span>
                      <span className="text-[12.5px] text-[#1D1D1F]">
                        {activeStep.simLog}
                      </span>
                    </div>
                    <span className="font-mono text-[11.5px] text-[#007AFF] tabular-nums shrink-0">
                      {activeStep.latencyMs}ms
                    </span>
                  </>
                ) : (
                  <>
                    <div className="min-w-0 flex items-center gap-2">
                      <CheckCircle2 size={14} className="text-[#16A34A] shrink-0" />
                      <span className="text-[12.5px] font-medium text-[#16A34A]">
                        {scenario.simOutcome}
                      </span>
                    </div>
                    <span className="font-mono text-[11.5px] text-[#16A34A] tabular-nums shrink-0">
                      总耗时 {scenario.totalLatencyLabel}
                    </span>
                  </>
                )}
              </div>

              {/* Full Step-by-Step Reference List */}
              <div className="mt-3 rounded-[10px] bg-white border border-[#E5E5EA] divide-y divide-[#F2F2F7]">
                {scenario.steps.map((step, idx) => {
                  const isCurrent = simPhase === idx;
                  const isDone = isCompleted || simPhase > idx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => handleSelectStep(idx)}
                      className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isCurrent ? 'bg-[#F5F9FF]' : 'hover:bg-[#FAFAFC]'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2.5 text-[12px]">
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            isCurrent
                              ? 'text-[#007AFF] font-semibold'
                              : isDone
                              ? 'text-[#16A34A]'
                              : 'text-[#8E8E93]'
                          }`}
                        >
                          0{idx + 1}
                        </span>
                        <span className="font-medium text-[#1D1D1F] shrink-0">
                          {step.title}
                        </span>
                        <span className="text-[#6E6E73] truncate">{step.simLog}</span>
                      </div>
                      <span className="font-mono text-[11px] text-[#8E8E93] tabular-nums shrink-0">
                        {step.latencyMs}ms
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4 shrink-0">
          <span className="text-[12px] text-[#6E6E73] tabular-nums">
            端到端耗时 {scenario.totalLatencyLabel} · 可直接定制或进入沙盒对话
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {template && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTemplateInBuilder(template);
                  }}
                  className="h-8 px-3.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <SlidersHorizontal size={12} className="text-[#007AFF]" />
                  <span>模板定制</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTryTemplate(template);
                  }}
                  className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play size={11} className="fill-current" />
                  <span>进入沙盒试跑</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const BestPracticeLibrary: React.FC<BestPracticeLibraryProps> = ({
  scenarios,
  templates,
  onTryTemplate,
  onOpenTemplateInBuilder,
}) => {
  const [selectedScenario, setSelectedScenario] = useState<BestPracticeScenario | null>(
    null
  );

  const templateMap = useMemo(() => {
    const map = new Map<string, SceneTemplate>();
    templates.forEach((t) => map.set(t.id, t));
    return map;
  }, [templates]);

  return (
    <section className="pt-7 pb-8 border-b border-[#E5E5EA]">
      <h2 className="mb-4 text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
        Agent 最佳实践场景库
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {scenarios.map((scenario) => (
          <article
            key={scenario.id}
            onClick={() => setSelectedScenario(scenario)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedScenario(scenario);
              }
            }}
            className="group rounded-[14px] border border-[#E5E7EB] bg-white px-5 py-4 hover:border-[#007AFF]/45 hover:shadow-[0_10px_28px_-16px_rgba(0,122,255,0.16)] transition-all duration-200 cursor-pointer flex items-center justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF]"
          >
            <div className="min-w-0">
              <h3 className="text-[15.5px] font-bold tracking-[-0.015em] text-[#1D1D1F] group-hover:text-[#007AFF] transition-colors truncate">
                {scenario.title}
              </h3>
              <p className="mt-1 text-[12.5px] text-[#6E6E73] truncate">
                {scenario.domainLabel} · {scenario.steps.map((s) => s.title).join(' → ')}
              </p>
            </div>

            <ChevronRight
              size={15}
              className="text-[#C7C7CC] group-hover:text-[#007AFF] group-hover:translate-x-0.5 transition-all shrink-0"
            />
          </article>
        ))}
      </div>

      <BestPracticeDetailModal
        scenario={selectedScenario}
        template={
          selectedScenario ? templateMap.get(selectedScenario.templateId) : undefined
        }
        onClose={() => setSelectedScenario(null)}
        onTryTemplate={onTryTemplate}
        onOpenTemplateInBuilder={onOpenTemplateInBuilder}
      />
    </section>
  );
};
