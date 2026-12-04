import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Layers,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  Upload,
  XCircle,
} from 'lucide-react';
import { PackagedTestCase } from '../data/testSuites';

export interface SuiteCaseRunResult {
  status: 'passed' | 'failed';
  latencyMs: number;
  note?: string;
}

export interface SuiteOption {
  id: string;
  label: string;
  count: number;
  kind: 'wrongbook' | 'builtin' | 'custom';
}

interface TestSuiteRunnerBarProps {
  mode: 'single' | 'collection';
  onChangeMode: (mode: 'single' | 'collection') => void;
  singleCases: PackagedTestCase[];
  onRunSingleCase: (tc: PackagedTestCase) => void;
  collections: SuiteOption[];
  activeCollectionId: string;
  collectionCases: PackagedTestCase[];
  onSelectCollection: (collectionId: string) => void;
  cursor: number;
  results: Record<string, SuiteCaseRunResult>;
  isAutoRunning: boolean;
  pausedOnFailureCase: PackagedTestCase | null;
  isResponding: boolean;
  failFast: boolean;
  onToggleFailFast: () => void;
  onStepNext: () => void;
  onToggleAutoRun: () => void;
  onJumpAndRunCase: (index: number) => void;
  onResetSuite: () => void;
  onOpenImportNewCollection: () => void;
  onOpenImportIntoCollection: (collectionId: string, collectionName: string) => void;
}

export const TestSuiteRunnerBar: React.FC<TestSuiteRunnerBarProps> = ({
  mode,
  onChangeMode,
  singleCases,
  onRunSingleCase,
  collections,
  activeCollectionId,
  collectionCases,
  onSelectCollection,
  cursor,
  results,
  isAutoRunning,
  pausedOnFailureCase,
  isResponding,
  failFast,
  onToggleFailFast,
  onStepNext,
  onToggleAutoRun,
  onJumpAndRunCase,
  onResetSuite,
  onOpenImportNewCollection,
  onOpenImportIntoCollection,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [failedOnly, setFailedOnly] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mode === 'single') {
      setDrawerOpen(false);
    }
  }, [mode]);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [drawerOpen]);

  const activeCollection =
    collections.find((c) => c.id === activeCollectionId) ?? collections[0];

  const stats = useMemo(() => {
    let passed = 0;
    let failed = 0;
    collectionCases.forEach((c) => {
      const r = results[c.id];
      if (r?.status === 'passed') passed += 1;
      if (r?.status === 'failed') failed += 1;
    });
    return {
      total: collectionCases.length,
      completed: passed + failed,
      passed,
      failed,
    };
  }, [collectionCases, results]);

  const visibleCases = useMemo(() => {
    if (!failedOnly || stats.failed === 0) return collectionCases;
    return collectionCases.filter((c) => results[c.id]?.status === 'failed');
  }, [collectionCases, failedOnly, results, stats.failed]);

  const isDone = collectionCases.length > 0 && cursor >= collectionCases.length;
  const currentCase = !isDone ? collectionCases[cursor] : null;
  const progressPct =
    stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  return (
    <div ref={containerRef} className="relative">
      {/* Upward Collection Drawer (only in 合集 mode) */}
      {mode === 'collection' && drawerOpen && (
        <div className="absolute left-0 right-0 bottom-[calc(100%+8px)] z-30 rounded-[14px] bg-white border border-[#E5E5EA] shadow-[0_18px_46px_rgba(0,0,0,0.16)] overflow-hidden">
          <div className="px-3.5 py-2.5 border-b border-[#F2F2F7] bg-[#FBFBFD] space-y-2">
            {/* Collection Switcher Tabs */}
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {collections.map((col) => {
                const active = activeCollectionId === col.id;
                const isWrongbook = col.kind === 'wrongbook';
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => {
                      setFailedOnly(false);
                      onSelectCollection(col.id);
                    }}
                    className={`h-7 px-2.5 rounded-[7px] text-[11.5px] transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums border ${
                      active
                        ? isWrongbook
                          ? 'bg-[#DC2626] text-white border-[#DC2626] font-semibold'
                          : 'bg-[#1D1D1F] text-white border-[#1D1D1F] font-semibold'
                        : isWrongbook
                        ? 'bg-[#FEF2F2]/70 text-[#DC2626] border-[#FECACA] hover:border-[#DC2626] font-medium'
                        : 'bg-white text-[#6E6E73] border-[#E5E5EA] hover:border-[#C7C7CC] hover:text-[#1D1D1F] font-medium'
                    }`}
                  >
                    {col.label} ({col.count})
                  </button>
                );
              })}
            </div>

            {/* Inner Collection Toolbar: Fail-Fast + Import Into This Collection */}
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[#4B5563]">
                  <input
                    type="checkbox"
                    checked={failFast}
                    onChange={onToggleFailFast}
                    className="rounded border-[#D1D5DB] accent-[#007AFF]"
                  />
                  <span>遇错暂停</span>
                </label>

                {stats.failed > 0 && (
                  <button
                    type="button"
                    onClick={() => setFailedOnly((v) => !v)}
                    className={`px-2 py-0.5 rounded-[5px] text-[11px] font-medium cursor-pointer transition-colors tabular-nums ${
                      failedOnly
                        ? 'bg-[#FEF2F2] text-[#DC2626]'
                        : 'text-[#DC2626] hover:bg-[#FEF2F2]'
                    }`}
                  >
                    {failedOnly ? '显示全部' : `仅看失败 (${stats.failed})`}
                  </button>
                )}
              </div>

              {activeCollection && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    onOpenImportIntoCollection(
                      activeCollection.id,
                      activeCollection.label
                    );
                  }}
                  title={`向「${activeCollection.label}」追加导入新用例`}
                  className="h-6 px-2.5 rounded-[6px] bg-[#EFF6FF] hover:bg-[#007AFF] text-[#007AFF] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload size={10.5} />
                  <span>向本合集导入</span>
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Cases Inside Active Collection */}
          <div className="max-h-[230px] overflow-y-auto divide-y divide-[#F2F2F7]">
            {visibleCases.length === 0 ? (
              <div className="py-7 text-center text-[12px] text-[#8E8E93]">
                {activeCollection?.kind === 'wrongbook'
                  ? '暂无错题，跑出失败用例或反馈池标坏例后会自动汇总于此'
                  : '当前合集暂无用例，可点击右上角「向本合集导入」添加'}
              </div>
            ) : (
              visibleCases.map((tc) => {
                const actualIndex = collectionCases.findIndex((c) => c.id === tc.id);
                const runRes = results[tc.id];
                const isPointer = actualIndex === cursor;

                return (
                  <div
                    key={tc.id}
                    onClick={() => {
                      setDrawerOpen(false);
                      onJumpAndRunCase(actualIndex);
                    }}
                    className={`group px-3.5 py-2 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                      isPointer ? 'bg-[#F5F9FF]' : 'hover:bg-[#FAFAFC]'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      {runRes?.status === 'passed' ? (
                        <CheckCircle2 size={13} className="text-[#16A34A] shrink-0" />
                      ) : runRes?.status === 'failed' ? (
                        <XCircle size={13} className="text-[#DC2626] shrink-0" />
                      ) : (
                        <Circle
                          size={12}
                          className={
                            isPointer ? 'text-[#007AFF] shrink-0' : 'text-[#D1D5DB] shrink-0'
                          }
                        />
                      )}
                      <span className="font-mono text-[11px] text-[#8E8E93] tabular-nums shrink-0">
                        {tc.id}
                      </span>
                      <span className="text-[12px] font-medium text-[#1D1D1F] truncate group-hover:text-[#007AFF]">
                        {tc.title}
                      </span>
                    </div>

                    <span className="text-[11px] font-medium text-[#007AFF] opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap shrink-0">
                      试跑
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Main Control Strip */}
      <div className="rounded-[12px] border border-[#E5E5EA] bg-white px-3 py-2 space-y-2">
        {/* Row 1: Mode Switcher (单题 & 合集) + Contextual Controls + Import at the end */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {/* Explicit 单题 & 合集 Segmented Control */}
            <div
              role="tablist"
              aria-label="测试模式切换"
              className="inline-flex items-center p-0.5 rounded-[8px] bg-[#F2F2F7] shrink-0"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'single'}
                onClick={() => onChangeMode('single')}
                className={`h-6 px-2.5 rounded-[6px] text-[11.5px] inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap ${
                  mode === 'single'
                    ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F] font-medium'
                }`}
              >
                <MessageSquare
                  size={11}
                  className={mode === 'single' ? 'text-[#007AFF]' : 'text-[#8E8E93]'}
                />
                <span>单题</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'collection'}
                onClick={() => onChangeMode('collection')}
                className={`h-6 px-2.5 rounded-[6px] text-[11.5px] inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap tabular-nums ${
                  mode === 'collection'
                    ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F] font-medium'
                }`}
              >
                <Layers
                  size={11}
                  className={mode === 'collection' ? 'text-[#007AFF]' : 'text-[#8E8E93]'}
                />
                <span>合集</span>
                <span className="text-[10.5px] text-[#8E8E93]">{collections.length}</span>
              </button>
            </div>

            {/* Active Collection Selector & Progress (only in 合集 mode) */}
            {mode === 'collection' && activeCollection && (
              <>
                <button
                  type="button"
                  onClick={() => setDrawerOpen((v) => !v)}
                  className="h-6 px-2 rounded-[7px] hover:bg-[#F2F2F7] text-[#1D1D1F] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap min-w-0"
                >
                  <span className="truncate max-w-[140px]">
                    {activeCollection.label}
                  </span>
                  <span className="font-mono text-[11.5px] text-[#6E6E73] tabular-nums shrink-0">
                    {stats.completed}/{stats.total}
                  </span>
                  {drawerOpen ? (
                    <ChevronDown size={13} className="text-[#8E8E93] shrink-0" />
                  ) : (
                    <ChevronUp size={13} className="text-[#8E8E93] shrink-0" />
                  )}
                </button>

                {stats.completed > 0 && (
                  <div className="hidden sm:flex items-center gap-1.5 text-[11.5px] tabular-nums whitespace-nowrap shrink-0">
                    <span className="text-[#15803D] font-medium">通过 {stats.passed}</span>
                    {stats.failed > 0 && (
                      <>
                        <span className="text-[#C7C7CC]">·</span>
                        <button
                          type="button"
                          onClick={() => {
                            setFailedOnly(true);
                            setDrawerOpen(true);
                          }}
                          className="text-[#DC2626] font-semibold hover:underline cursor-pointer"
                        >
                          失败 {stats.failed}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Controls: Collection playback ONLY in 合集 mode; Import ALWAYS last */}
          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'collection' && (
              <>
                <button
                  type="button"
                  disabled={isAutoRunning || isResponding || collectionCases.length === 0}
                  onClick={onStepNext}
                  title="逐条提问：聚焦检视单条输出与 Trace 链路"
                  className="h-7 px-2.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] disabled:opacity-45 text-[#1D1D1F] text-[11.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <StepForward size={12} className="text-[#007AFF]" />
                  <span>{isDone ? '重问' : stats.completed === 0 ? '逐条问' : '下一题'}</span>
                </button>

                <button
                  type="button"
                  disabled={
                    collectionCases.length === 0 || (isResponding && !isAutoRunning)
                  }
                  onClick={onToggleAutoRun}
                  title={isAutoRunning ? '暂停自动运行' : '自动逐条运行当前合集，遇错暂停'}
                  className={`h-7 px-3 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 ${
                    isAutoRunning
                      ? 'bg-[#1D1D1F] hover:bg-[#3A3A3C] text-white'
                      : 'bg-[#007AFF] hover:bg-[#0066D6] text-white'
                  }`}
                >
                  {isAutoRunning ? (
                    <>
                      <Pause size={11} className="fill-current" />
                      <span>暂停</span>
                    </>
                  ) : (
                    <>
                      <Play size={11} className="fill-current" />
                      <span>
                        {pausedOnFailureCase ? '继续' : isDone ? '重跑' : '自动跑'}
                      </span>
                    </>
                  )}
                </button>

                {stats.completed > 0 && !isAutoRunning && (
                  <button
                    type="button"
                    onClick={onResetSuite}
                    title="重置当前合集进度"
                    aria-label="重置当前合集进度"
                    className="w-7 h-7 rounded-full hover:bg-[#F2F2F7] text-[#8E8E93] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <RotateCcw size={12} />
                  </button>
                )}
              </>
            )}

            {/* Import Button always positioned last: one-shot import into a new collection */}
            <button
              type="button"
              disabled={isAutoRunning}
              onClick={onOpenImportNewCollection}
              title="一次性导入成为一组新的测试合集"
              className="h-7 px-2.5 rounded-full bg-white border border-[#E5E5EA] hover:border-[#007AFF] hover:text-[#007AFF] disabled:opacity-45 text-[#3A3A3C] text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload size={11} />
              <span>导入</span>
            </button>
          </div>
        </div>

        {/* Row 2: Single-Question Quick Chips (单题模式) OR Progress + Next Case Preview (合集模式) */}
        {mode === 'single' ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {singleCases.map((tc) => (
              <button
                key={tc.id}
                type="button"
                disabled={isResponding}
                onClick={() => onRunSingleCase(tc)}
                className="h-6 px-2.5 rounded-[7px] bg-[#F5F5F7] hover:bg-[#EFF6FF] hover:text-[#007AFF] disabled:opacity-50 text-[11.5px] text-[#3A3A3C] font-medium transition-colors cursor-pointer truncate max-w-full"
              >
                {tc.title}
              </button>
            ))}
          </div>
        ) : (
          <>
            {(stats.completed > 0 || isAutoRunning) && (
              <div className="h-[3px] w-full rounded-full bg-[#F2F2F7] overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    stats.failed > 0 ? 'bg-[#F59E0B]' : 'bg-[#007AFF]'
                  }`}
                  style={{ width: `${Math.max(2, progressPct)}%` }}
                />
              </div>
            )}

            {pausedOnFailureCase ? (
              <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#B45309] bg-[#FFFBEB] rounded-[7px] px-2.5 py-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AlertTriangle size={12} className="text-[#D97706] shrink-0" />
                  <span className="truncate">
                    已在 <span className="font-mono font-semibold">{pausedOnFailureCase.id}</span>{' '}
                    遇错暂停（已记入错题集）：
                    {pausedOnFailureCase.failureHint ?? pausedOnFailureCase.expectedRule}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCollection('wrongbook')}
                  className="text-[#DC2626] font-semibold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  看错题集
                </button>
              </div>
            ) : (
              <div
                onClick={() => setDrawerOpen(true)}
                className="flex items-center justify-between gap-2 text-[11.5px] text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer transition-colors"
              >
                <div className="truncate min-w-0">
                  {isAutoRunning && currentCase ? (
                    <span>
                      正在运行{' '}
                      <span className="font-mono text-[#007AFF] font-medium">
                        {currentCase.id}
                      </span>{' '}
                      · {currentCase.title}
                    </span>
                  ) : isDone ? (
                    <span className="text-[#15803D] font-medium">
                      {stats.total} 条用例已跑完（通过 {stats.passed} · 失败 {stats.failed}）
                    </span>
                  ) : currentCase ? (
                    <span>
                      下一题{' '}
                      <span className="font-mono text-[#1D1D1F] font-medium">
                        {currentCase.id}
                      </span>{' '}
                      · {currentCase.title}
                    </span>
                  ) : (
                    <span>当前合集为空，点击展开可向本合集导入用例</span>
                  )}
                </div>
                <span className="text-[11px] text-[#007AFF] font-medium whitespace-nowrap shrink-0">
                  展开合集 ({stats.total})
                </span>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
