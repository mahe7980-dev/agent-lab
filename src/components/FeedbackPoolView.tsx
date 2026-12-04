import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Sparkles } from 'lucide-react';
import { FeedbackClusterKey, FeedbackItem } from '../types';
import { FEEDBACK_CLUSTERS } from '../data/mockData';

interface FeedbackPoolViewProps {
  items: FeedbackItem[];
  compact?: boolean;
  onReviewItem: (item: FeedbackItem) => void;
}

type ClusterFilter = 'all-pending' | FeedbackClusterKey | 'resolved';

export const FeedbackPoolView: React.FC<FeedbackPoolViewProps> = ({
  items,
  compact = false,
  onReviewItem,
}) => {
  const [filter, setFilter] = useState<ClusterFilter>('all-pending');

  const pendingItems = useMemo(
    () => items.filter((i) => i.status === 'pending'),
    [items]
  );
  const patchedCount = useMemo(
    () => items.filter((i) => i.status === 'patched').length,
    [items]
  );
  const evalAddedCount = useMemo(
    () => items.filter((i) => i.status === 'eval-added').length,
    [items]
  );
  const resolvedItems = useMemo(
    () => items.filter((i) => i.status !== 'pending'),
    [items]
  );

  const visibleItems = useMemo(() => {
    if (filter === 'all-pending') return pendingItems;
    if (filter === 'resolved') return resolvedItems;
    return pendingItems.filter((i) => i.clusterKey === filter);
  }, [filter, pendingItems, resolvedItems]);

  return (
    <div className={compact ? 'space-y-3.5' : 'pt-6 space-y-6'}>
      {/* Summary Hairline Strip (Full Page Only) */}
      {!compact && (
        <div className="rounded-[14px] border border-[#E5E5EA] bg-[#FAFAFC] grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E5EA] tabular-nums">
          <div className="px-5 py-3.5">
            <div className="text-[11.5px] text-[#8E8E93]">待处理反馈</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-[22px] font-bold text-[#1D1D1F]">
                {pendingItems.length}
              </span>
              <span className="text-[12px] text-[#6E6E73]">
                自动聚类为 {FEEDBACK_CLUSTERS.filter((c) => pendingItems.some((p) => p.clusterKey === c.key)).length} 类高频错题
              </span>
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-[11.5px] text-[#8E8E93]">已沉淀 Prompt 补丁</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-[22px] font-bold text-[#007AFF]">
                {patchedCount}
              </span>
              <span className="text-[12px] text-[#6E6E73]">
                直写目标 Skill 硬规则约束
              </span>
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="text-[11.5px] text-[#8E8E93]">已转化 Eval 考题</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-[22px] font-bold text-[#15803D]">
                {evalAddedCount}
              </span>
              <span className="text-[12px] text-[#6E6E73]">
                自动流转至基准回归测试集
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Step 1: Auto-Clustered Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        <button
          type="button"
          onClick={() => setFilter('all-pending')}
          className={`h-7 px-3 rounded-[8px] text-[12px] transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums border ${
            filter === 'all-pending'
              ? 'bg-[#1D1D1F] text-white border-[#1D1D1F] font-semibold'
              : 'bg-white text-[#6E6E73] border-[#E5E5EA] hover:border-[#C7C7CC] hover:text-[#1D1D1F] font-medium'
          }`}
        >
          全部待处理 ({pendingItems.length})
        </button>

        {FEEDBACK_CLUSTERS.map((cluster) => {
          const count = pendingItems.filter((i) => i.clusterKey === cluster.key).length;
          const active = filter === cluster.key;
          return (
            <button
              key={cluster.key}
              type="button"
              onClick={() => setFilter(cluster.key)}
              className={`h-7 px-3 rounded-[8px] text-[12px] transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums border ${
                active
                  ? 'bg-[#007AFF] text-white border-[#007AFF] font-semibold'
                  : 'bg-white text-[#6E6E73] border-[#E5E5EA] hover:border-[#C7C7CC] hover:text-[#1D1D1F] font-medium'
              }`}
            >
              {cluster.label} ({count})
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setFilter('resolved')}
          className={`h-7 px-3 rounded-[8px] text-[12px] transition-all cursor-pointer whitespace-nowrap shrink-0 tabular-nums border ${
            filter === 'resolved'
              ? 'bg-[#15803D] text-white border-[#15803D] font-semibold'
              : 'bg-white text-[#6E6E73] border-[#E5E5EA] hover:border-[#C7C7CC] hover:text-[#1D1D1F] font-medium'
          }`}
        >
          已处理 ({resolvedItems.length})
        </button>
      </div>

      {/* Minimalist Inbox-Zero Card List */}
      {visibleItems.length === 0 ? (
        <div className="py-12 px-6 text-center rounded-[14px] border border-[#E5E7EB] bg-white">
          <div className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#ECFDF5] text-[#15803D] mb-2.5">
            {filter === 'resolved' ? <Sparkles size={16} /> : <CheckCircle2 size={17} />}
          </div>
          <div className="text-[14px] font-semibold text-[#1D1D1F]">
            {filter === 'resolved' ? '暂无已处理的反馈记录' : '当前分类已全部清零'}
          </div>
          <p className="mt-1 text-[12.5px] text-[#6E6E73]">
            {filter === 'resolved'
              ? '点击待处理卡片的「一键转化」，即可将一线纠偏沉淀为 Prompt 补丁或 Eval 基准考题。'
              : '所有待复盘 Bad Case 均已转化为 Skill 规则或 Eval 考题。'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleItems.map((item) => {
            const isPending = item.status === 'pending';
            return (
              <article
                key={item.id}
                onClick={() => onReviewItem(item)}
                className={`group rounded-[14px] border bg-white transition-all cursor-pointer ${
                  compact ? 'p-3.5' : 'px-5 py-4'
                } border-[#E5E7EB] hover:border-[#007AFF]/45 hover:shadow-[0_6px_18px_-12px_rgba(0,0,0,0.14)]`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    {/* Meta row: 【错误类型】 · 来源 · 时间 */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px]">
                      <span className="font-semibold text-[#B45309]">
                        {item.errorTypeLabel}
                      </span>
                      <span className="text-[#C7C7CC]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#6E6E73]">{item.sourceLabel}</span>
                      <span className="text-[#C7C7CC]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-[#8E8E93] tabular-nums">{item.createdAt}</span>
                    </div>

                    {/* 触发原话 */}
                    <div className="text-[14px] font-semibold text-[#1D1D1F] leading-snug">
                      “{item.triggerPrompt}”
                    </div>

                    {/* 一线人工改派 / 纠偏结果 */}
                    <div className="text-[12.5px] text-[#4B5563] leading-relaxed">
                      <span className="text-[#8E8E93]">人工兜底结果：</span>
                      <span className="text-[#1D1D1F]">{item.humanCorrection}</span>
                    </div>

                    {/* Resolution confirmation when processed */}
                    {!isPending && item.resolutionNote && (
                      <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#15803D]">
                        <CheckCircle2 size={13} className="shrink-0" />
                        <span>{item.resolutionNote}</span>
                      </div>
                    )}
                  </div>

                  {/* Right Action CTA */}
                  <div className="shrink-0 self-center">
                    {isPending ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReviewItem(item);
                        }}
                        className="h-8 px-3.5 rounded-full bg-[#F2F2F7] group-hover:bg-[#007AFF] text-[#007AFF] group-hover:text-white text-[12px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <span>一键转化</span>
                        <ArrowRight size={12} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReviewItem(item);
                        }}
                        className="h-8 px-3 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                      >
                        查看详情
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
