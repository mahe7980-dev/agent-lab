import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Bug,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  GitCommitHorizontal,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import { AssetItem, PendingUpdateEval, TraceJumpTarget } from '../types';
import { SquircleIcon } from './SquircleIcon';
import { EvalTrendChart } from './EvalTrendChart';

interface UpdateEvalProps {
  assets: AssetItem[];
  pendingUpdates: PendingUpdateEval[];
  scopeTitle?: string;
  focusedAssetId?: string | null;
  onMergeUpdate: (assetId: string) => void;
  onJumpToTrace: (target: TraceJumpTarget) => void;
  onDebugAsset?: (assetId: string) => void;
}

export const UpdateEval: React.FC<UpdateEvalProps> = ({
  assets,
  pendingUpdates,
  scopeTitle,
  focusedAssetId,
  onMergeUpdate,
  onJumpToTrace,
  onDebugAsset,
}) => {
  const [evalRunning, setEvalRunning] = useState(false);
  const [evalProgress, setEvalProgress] = useState(0);
  const [evalCompleted, setEvalCompleted] = useState(false);
  const [expandedUpdateId, setExpandedUpdateId] = useState<string | null>(
    focusedAssetId ?? null
  );
  const [failureModalOpen, setFailureModalOpen] = useState(false);
  const [failureAssetFilter, setFailureAssetFilter] = useState<string>('all');

  useEffect(() => {
    if (focusedAssetId && pendingUpdates.some((u) => u.assetId === focusedAssetId)) {
      setExpandedUpdateId(focusedAssetId);
    }
  }, [focusedAssetId, pendingUpdates]);

  const unmergedUpdates = useMemo(
    () => pendingUpdates.filter((u) => !u.merged),
    [pendingUpdates]
  );

  const failedTestCases = useMemo<TraceJumpTarget[]>(() => {
    const list: TraceJumpTarget[] = [];
    pendingUpdates.forEach((item) => {
      const asset = assets.find((a) => a.id === item.assetId);
      if (!asset) return;
      item.testCases.forEach((tc) => {
        if (!tc.beforePass) {
          list.push({
            assetId: item.assetId,
            assetName: asset.name,
            fromVersion: item.fromVersion,
            toVersion: item.toVersion,
            testCase: tc,
          });
        }
      });
    });
    return list;
  }, [pendingUpdates, assets]);

  const filteredFailureCases = useMemo(() => {
    if (failureAssetFilter === 'all') return failedTestCases;
    return failedTestCases.filter((f) => f.assetId === failureAssetFilter);
  }, [failedTestCases, failureAssetFilter]);

  const handleRunBatchEval = () => {
    if (evalRunning) return;
    setEvalRunning(true);
    setEvalCompleted(false);
    setEvalProgress(0);

    let step = 0;
    const timer = window.setInterval(() => {
      step += 1;
      setEvalProgress(step * 10);
      if (step >= 10) {
        window.clearInterval(timer);
        setEvalRunning(false);
        setEvalCompleted(true);
        setFailureAssetFilter('all');
        setFailureModalOpen(true);
      }
    }, 150);
  };

  return (
    <section className="pt-6 space-y-4">
      {/* Compact Section Header */}
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
          {scopeTitle ?? '待回归更新'}（{unmergedUpdates.length}）
        </h2>
        <div className="flex items-center gap-2 shrink-0">
          {evalCompleted && failedTestCases.length > 0 && (
            <button
              type="button"
              onClick={() => setFailureModalOpen(true)}
              className="h-8 px-3.5 rounded-full bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Bug size={13} />
              <span className="tabular-nums">失败用例 ({failedTestCases.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleRunBatchEval}
            disabled={evalRunning || unmergedUpdates.length === 0}
            className={`h-8 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              evalRunning || unmergedUpdates.length === 0
                ? 'bg-[#E5E5EA] text-[#8E8E93] cursor-not-allowed'
                : 'bg-[#007AFF] hover:bg-[#0066D6] text-white cursor-pointer'
            }`}
          >
            {evalRunning ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span className="tabular-nums">回归中 {evalProgress}%</span>
              </>
            ) : (
              <>
                <RefreshCw size={13} />
                <span>{evalCompleted ? '重新回归' : '批量回归'}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Progress Bar when running */}
      {evalRunning && (
        <div className="rounded-[12px] border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4 space-y-2">
          <div className="flex items-center justify-between text-[12.5px] font-medium text-[#1D4ED8]">
            <span>正在沙盒集群并行执行 10 条标准回归测试用例（A/B 双版本对照）...</span>
            <span className="font-mono tabular-nums">{evalProgress / 10} / 10</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#DBEAFE] overflow-hidden">
            <div
              className="h-full bg-[#007AFF] transition-all duration-150 rounded-full"
              style={{ width: `${evalProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Empty state when all updates merged */}
      {unmergedUpdates.length === 0 && (
        <div className="py-16 text-center rounded-[16px] border border-[#E5E7EB]">
          <CheckCircle2 size={36} className="mx-auto text-[#16A34A] mb-3" />
          <div className="text-[16px] font-semibold text-[#1D1D1F]">
            所有资产均已是最新稳定版本
          </div>
          <p className="mt-1 text-[13px] text-[#6E6E73]">
            回归测试全部通过，当前工作台中的 Agent 已自动同步最新能力。
          </p>
        </div>
      )}

      {/* Pending Update Cards with Integrated Recharts 5-Eval LineChart */}
      <div className="space-y-4">
        {pendingUpdates.map((item) => {
          const asset = assets.find((a) => a.id === item.assetId);
          if (!asset) return null;
          const isExpanded = expandedUpdateId === item.assetId;
          const accDelta = (item.afterAccuracy - item.beforeAccuracy).toFixed(1);
          const latencyDeltaPct = Math.round(
            ((item.beforeLatencyMs - item.afterLatencyMs) / item.beforeLatencyMs) * 100
          );
          const tokenDeltaPct = Math.round(
            ((item.beforeAvgTokens - item.afterAvgTokens) / item.beforeAvgTokens) * 100
          );

          return (
            <div
              key={item.assetId}
              className={`rounded-[16px] border transition-colors ${
                item.merged
                  ? 'border-[#E5E7EB] bg-[#FAFAFC] opacity-80'
                  : 'border-[#E5E7EB] bg-white'
              }`}
            >
              <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5 min-w-0">
                  <SquircleIcon
                    glyph={asset.icon}
                    gradient={asset.iconGradient}
                    size="md"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-[15.5px] font-semibold text-[#1D1D1F]">
                        {asset.name}
                      </h3>
                      <span className="text-[12px] font-mono text-[#6E6E73] tabular-nums">
                        {item.fromVersion} → {item.toVersion}
                      </span>
                      {item.merged && (
                        <span className="text-[12px] font-medium text-[#16A34A]">
                          · 已合入更新
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-[13px] text-[#6E6E73] leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedUpdateId(isExpanded ? null : item.assetId)
                    }
                    className="h-8 px-3 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#3A3A3C] text-[12px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>{isExpanded ? '收起明细' : '查看明细'}</span>
                    {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>

                  {item.merged ? (
                    <span className="h-8 px-3.5 rounded-full bg-[#ECFDF5] text-[#15803D] text-[12px] font-semibold inline-flex items-center gap-1 whitespace-nowrap">
                      <Check size={13} />
                      已合入
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onMergeUpdate(item.assetId)}
                      className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      合入更新
                    </button>
                  )}
                </div>
              </div>

              {/* A/B Diff Summary Strip */}
              <div className="px-5 py-3.5 border-t border-[#F2F2F7] bg-[#FAFAFC]/70 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <div className="text-[11.5px] text-[#8E8E93]">回归准确率（10 用例）</div>
                  <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                    <span className="text-[14px] text-[#8E8E93] line-through">
                      {item.beforeAccuracy.toFixed(1)}%
                    </span>
                    <ArrowRight size={13} className="text-[#8E8E93]" />
                    <span className="text-[17px] font-bold text-[#1D1D1F]">
                      {item.afterAccuracy.toFixed(1)}%
                    </span>
                    <span className="text-[12px] font-semibold text-[#16A34A]">
                      +{accDelta}%
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[11.5px] text-[#8E8E93]">平均端到端延迟</div>
                  <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                    <span className="text-[14px] text-[#8E8E93] line-through">
                      {item.beforeLatencyMs}ms
                    </span>
                    <ArrowRight size={13} className="text-[#8E8E93]" />
                    <span className="text-[17px] font-bold text-[#1D1D1F]">
                      {item.afterLatencyMs}ms
                    </span>
                    <span className="text-[12px] font-semibold text-[#16A34A]">
                      -{latencyDeltaPct}%
                    </span>
                  </div>
                </div>

                <div>
                  <div className="text-[11.5px] text-[#8E8E93]">单次平均 Token 消耗</div>
                  <div className="mt-1 flex items-baseline gap-2 tabular-nums">
                    <span className="text-[14px] text-[#8E8E93] line-through">
                      {item.beforeAvgTokens.toLocaleString()}
                    </span>
                    <ArrowRight size={13} className="text-[#8E8E93]" />
                    <span className="text-[17px] font-bold text-[#1D1D1F]">
                      {item.afterAvgTokens.toLocaleString()}
                    </span>
                    <span className="text-[12px] font-semibold text-[#16A34A]">
                      -{tokenDeltaPct}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Expandable Trend Chart & 10-case A/B Diff Table */}
              {isExpanded && (
                <>
                  <EvalTrendChart
                    history={item.versionHistory}
                    merged={item.merged}
                  />
                  <div className="border-t border-[#E5E7EB] overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-[#E5E7EB] bg-[#F9FAFB] text-[11.5px] text-[#6E6E73] font-medium">
                        <th className="py-2.5 pl-5 pr-3">用例 ID</th>
                        <th className="py-2.5 px-3">测试场景</th>
                        <th className="py-2.5 px-3">旧版 ({item.fromVersion})</th>
                        <th className="py-2.5 px-3">新版 ({item.toVersion})</th>
                        <th className="py-2.5 px-3 text-right">延迟变化</th>
                        <th className="py-2.5 pl-3 pr-5">差异归因说明</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F2F2F7]">
                      {item.testCases.map((tc) => (
                        <tr key={tc.id} className="hover:bg-[#FAFAFC]">
                          <td className="py-2.5 pl-5 pr-3 font-mono text-[12px] text-[#6E6E73]">
                            {tc.id}
                          </td>
                          <td className="py-2.5 px-3 font-medium text-[#1D1D1F]">
                            {tc.name}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={
                                tc.beforePass
                                  ? 'text-[#16A34A] font-medium'
                                  : 'text-[#DC2626] font-medium'
                              }
                            >
                              {tc.beforePass ? '通过' : '未通过'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="text-[#16A34A] font-semibold">
                              {tc.afterPass ? '通过' : '未通过'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#3A3A3C]">
                            {tc.beforeLatencyMs}ms → {tc.afterLatencyMs}ms
                          </td>
                          <td className="py-2.5 pl-3 pr-5 text-[#6E6E73]">
                            <div className="flex items-center justify-between gap-2">
                              <span>{tc.note}</span>
                              {!tc.beforePass && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onJumpToTrace({
                                      assetId: item.assetId,
                                      assetName: asset.name,
                                      fromVersion: item.fromVersion,
                                      toVersion: item.toVersion,
                                      testCase: tc,
                                    })
                                  }
                                  className="h-6 px-2.5 rounded-full bg-[#FEF2F2] hover:bg-[#DC2626] text-[#B91C1C] hover:text-white text-[11.5px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                                >
                                  <span>Trace 溯源</span>
                                  <ArrowRight size={11} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      {/* Floating Modal: Batch Regression Eval Failure Logs & Trace Jump */}
      <AnimatePresence>
        {failureModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 bg-black/28 backdrop-blur-[4px] flex items-center justify-center p-4 sm:p-6"
            onClick={() => setFailureModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 8 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[760px] max-h-[84vh] rounded-[20px] bg-white shadow-[0_24px_70px_rgba(0,0,0,0.22)] border border-black/[0.06] flex flex-col overflow-hidden"
            >
              {/* Header */}
              <div className="px-6 py-4 border-b border-[#E5E7EB] bg-[#FAFAFC] flex items-start justify-between gap-4 shrink-0">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertTriangle size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1D1D1F]">
                      批量回归测评 · Test Case 失败日志列表
                    </h3>
                    <p className="text-[12.5px] text-[#6E6E73] mt-0.5 tabular-nums">
                      共完成 30 条基准回归用例，捕获{' '}
                      <strong className="text-[#DC2626]">{failedTestCases.length}</strong>{' '}
                      条基线版本失败记录。点击任意用例即可直达调试沙盒对应 Trace 节点溯源。
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setFailureModalOpen(false)}
                  aria-label="关闭失败日志弹窗"
                  className="w-8 h-8 rounded-full hover:bg-[#E5E5EA] text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Filter Bar */}
              <div className="px-6 py-2.5 border-b border-[#F2F2F7] bg-white flex items-center justify-between gap-3 shrink-0">
                <div className="inline-flex items-center gap-1 p-1 rounded-[9px] bg-[#F2F2F7] overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setFailureAssetFilter('all')}
                    className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      failureAssetFilter === 'all'
                        ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    全部失败 ({failedTestCases.length})
                  </button>
                  {pendingUpdates.map((item) => {
                    const asset = assets.find((a) => a.id === item.assetId);
                    if (!asset) return null;
                    const count = failedTestCases.filter(
                      (f) => f.assetId === item.assetId
                    ).length;
                    if (count === 0) return null;
                    return (
                      <button
                        key={item.assetId}
                        type="button"
                        onClick={() => setFailureAssetFilter(item.assetId)}
                        className={`px-2.5 py-1 rounded-[6px] text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          failureAssetFilter === item.assetId
                            ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {asset.name} ({count})
                      </button>
                    );
                  })}
                </div>

                <span className="text-[11.5px] text-[#16A34A] font-medium whitespace-nowrap hidden sm:inline">
                  新版本回归验证：4/4 已修复
                </span>
              </div>

              {/* Failure Log List */}
              <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3.5 bg-[#F9FAFB]">
                {filteredFailureCases.map((entry) => {
                  const asset = assets.find((a) => a.id === entry.assetId);
                  return (
                    <div
                      key={`${entry.assetId}-${entry.testCase.id}`}
                      className="rounded-[14px] border border-[#E5E7EB] bg-white hover:border-[#007AFF]/50 transition-all overflow-hidden"
                    >
                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {asset && (
                              <SquircleIcon
                                glyph={asset.icon}
                                gradient={asset.iconGradient}
                                size="sm"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-mono text-[12px] font-semibold text-[#DC2626]">
                                  {entry.testCase.id}
                                </span>
                                <h4 className="text-[14px] font-semibold text-[#1D1D1F]">
                                  {entry.testCase.name}
                                </h4>
                                <span className="text-[11.5px] text-[#8E8E93] font-mono">
                                  · {entry.assetName} {entry.fromVersion} 失败
                                </span>
                              </div>
                              <p className="text-[12px] text-[#6E6E73] mt-0.5 truncate">
                                测试输入：{entry.testCase.input}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => {
                              setFailureModalOpen(false);
                              onJumpToTrace(entry);
                            }}
                            className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <span>Trace 溯源调试</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>

                        <pre className="rounded-[10px] bg-[#1C1C1E] text-[#FCA5A5] px-3.5 py-2.5 text-[11.5px] font-mono leading-relaxed overflow-x-auto whitespace-pre-wrap">
                          {entry.testCase.failureLog ??
                            `[ASSERT_FAIL] ${entry.testCase.name}: ${entry.testCase.note}`}
                        </pre>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 text-[11.5px] text-[#6E6E73]">
                          <span className="inline-flex items-center gap-1.5 font-medium text-[#3A3A3C]">
                            <GitCommitHorizontal size={14} className="text-[#007AFF] shrink-0" />
                            <span>
                              溯源定位：
                              <strong className="font-mono text-[#1D1D1F]">
                                {entry.testCase.targetTraceNodeLabel ?? '节点 #2 · Skill 执行阶段'}
                              </strong>
                            </span>
                          </span>
                          <span className="text-[#16A34A] tabular-nums">
                            {entry.toVersion} 验证：{entry.testCase.beforeLatencyMs}ms →{' '}
                            {entry.testCase.afterLatencyMs}ms · {entry.testCase.note}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Sticky Footer */}
              <div className="px-6 py-3 border-t border-[#E5E7EB] bg-white flex items-center justify-end shrink-0">
                <button
                  type="button"
                  onClick={() => setFailureModalOpen(false)}
                  className="h-8 px-4 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
                >
                  关闭
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
