import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  FlaskConical,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { AssetItem, FeedbackItem } from '../types';
import { RichPromptEditor } from './RichPromptEditor';

export interface FeedbackReviewModalProps {
  item: FeedbackItem | null;
  assets: AssetItem[];
  nextEvalId: string;
  onClose: () => void;
  onConfirmPatch: (payload: {
    feedbackId: string;
    targetSkillId: string;
    rulePatch: string;
    expectedCorrection: string;
  }) => void;
  onConfirmEval: (payload: {
    feedbackId: string;
    targetSkillId: string;
    caseName: string;
    expectedBehavior: string;
  }) => void;
}

export const FeedbackReviewModal: React.FC<FeedbackReviewModalProps> = ({
  item,
  assets,
  nextEvalId,
  onClose,
  onConfirmPatch,
  onConfirmEval,
}) => {
  const skillAssets = useMemo(
    () => assets.filter((a) => a.kind === 'skill'),
    [assets]
  );

  const [disposition, setDisposition] = useState<'patch' | 'eval'>('patch');
  const [targetSkillId, setTargetSkillId] = useState<string>('');
  const [expectedCorrection, setExpectedCorrection] = useState<string>('');
  const [rulePatch, setRulePatch] = useState<string>('');
  const [evalCaseName, setEvalCaseName] = useState<string>('');

  useEffect(() => {
    if (!item) return;
    setDisposition('patch');
    setTargetSkillId(item.targetSkillId || skillAssets[0]?.id || '');
    setExpectedCorrection(item.humanCorrection);
    setRulePatch(item.suggestedRulePatch);
    setEvalCaseName(`${item.errorTypeLabel}：${item.triggerPrompt.slice(0, 18)}${item.triggerPrompt.length > 18 ? '…' : ''}`);
  }, [item, skillAssets]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const selectedSkill = skillAssets.find((s) => s.id === targetSkillId);
  const canSubmit =
    disposition === 'patch'
      ? Boolean(targetSkillId && rulePatch.trim() && expectedCorrection.trim())
      : Boolean(evalCaseName.trim() && expectedCorrection.trim());

  const handleSubmit = () => {
    if (!canSubmit) return;
    if (disposition === 'patch') {
      onConfirmPatch({
        feedbackId: item.id,
        targetSkillId,
        rulePatch: rulePatch.trim(),
        expectedCorrection: expectedCorrection.trim(),
      });
    } else {
      onConfirmEval({
        feedbackId: item.id,
        targetSkillId,
        caseName: evalCaseName.trim(),
        expectedBehavior: expectedCorrection.trim(),
      });
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[65] bg-black/35 backdrop-blur-[5px] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="单任务纠偏确认"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[920px] max-h-[88vh] rounded-[20px] bg-white shadow-[0_28px_72px_rgba(0,0,0,0.22)] border border-black/[0.08] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-6 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[15px] font-bold text-[#1D1D1F]">
              <span className="truncate">纠偏确认</span>
              <span className="text-[12.5px] font-mono font-medium text-[#8E8E93] tabular-nums">
                {item.id}
              </span>
            </div>
            <div className="mt-0.5 text-[12px] text-[#6E6E73] truncate">
              <span className="font-medium text-[#B45309]">{item.errorTypeLabel}</span>
              <span className="mx-1.5 text-[#C7C7CC]">·</span>
              <span>{item.sourceLabel}</span>
              <span className="mx-1.5 text-[#C7C7CC]">·</span>
              <span className="tabular-nums">{item.createdAt}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭纠偏确认窗"
            className="w-8 h-8 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </header>

        {/* Split Body: Left = 当时现场 | Right = 期望标准与一键转化 */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5EA] overflow-y-auto">
          {/* LEFT PANE: 当时现场 */}
          <div className="p-6 space-y-5 bg-[#FAFAFC]">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#1D1D1F]">
                当时现场
              </h3>
              <span className="text-[11.5px] text-[#8E8E93]">
                自动打包上下文与 MCP 入参
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11.5px] font-medium text-[#6E6E73]">触发原话</div>
              <div className="rounded-[12px] bg-white border border-[#E5E7EB] px-3.5 py-2.5 text-[13px] text-[#1D1D1F] leading-relaxed">
                {item.triggerPrompt}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11.5px] font-medium text-[#6E6E73]">
                Agent 当时的错误输出
              </div>
              <div className="rounded-[12px] bg-[#FEF2F2]/60 border border-[#FECACA] px-3.5 py-2.5 text-[13px] text-[#7F1D1D] leading-relaxed">
                {item.agentOutput}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11.5px] font-medium text-[#6E6E73]">
                推理链路摘要
              </div>
              <div className="rounded-[12px] bg-white border border-[#E5E7EB] divide-y divide-[#F2F2F7]">
                {item.traceSummary.map((t, idx) => (
                  <div key={`${t.step}-${idx}`} className="px-3.5 py-2 flex items-start gap-2.5 text-[12px]">
                    <span className="font-mono text-[#8E8E93] tabular-nums shrink-0">
                      0{idx + 1}
                    </span>
                    <span className="font-semibold text-[#1D1D1F] shrink-0">
                      {t.step}
                    </span>
                    <span className="text-[#4B5563] leading-relaxed min-w-0">
                      {t.detail}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {item.mcpCallSnapshot && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-[#6E6E73]">调用 MCP 参数快照</span>
                  <code className="font-mono text-[11px] text-[#3A3A3C]">
                    {item.mcpCallSnapshot.tool}
                  </code>
                </div>
                <pre className="rounded-[10px] bg-white border border-[#E5E7EB] p-3 text-[11.5px] font-mono text-[#1D1D1F] overflow-x-auto leading-relaxed">
                  {JSON.stringify(item.mcpCallSnapshot.params, null, 2)}
                </pre>
              </div>
            )}
          </div>

          {/* RIGHT PANE: 期望标准与一键转化 */}
          <div className="p-6 space-y-5 bg-white">
            <div className="flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#1D1D1F]">
                期望标准与资产转化
              </h3>
              <span className="text-[11.5px] text-[#007AFF] font-medium">
                单步闭环沉淀
              </span>
            </div>

            {/* Target Skill Selector */}
            <div className="space-y-1.5">
              <label
                htmlFor="feedback-target-skill"
                className="block text-[12px] font-medium text-[#3A3A3C]"
              >
                关联目标 Skill
              </label>
              <select
                id="feedback-target-skill"
                value={targetSkillId}
                onChange={(e) => setTargetSkillId(e.target.value)}
                className="w-full h-9 px-3 rounded-[10px] border border-[#D1D5DB] bg-white text-[13px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
              >
                {skillAssets.map((sk) => (
                  <option key={sk.id} value={sk.id}>
                    {sk.name} ({sk.version})
                  </option>
                ))}
              </select>
            </div>

            {/* Expected Correct Result */}
            <div className="space-y-1.5">
              <label
                htmlFor="feedback-expected-result"
                className="block text-[12px] font-medium text-[#3A3A3C]"
              >
                期望正确结果（一线改派 / 标注标准）
              </label>
              <textarea
                id="feedback-expected-result"
                rows={3}
                value={expectedCorrection}
                onChange={(e) => setExpectedCorrection(e.target.value)}
                placeholder="填写本该推荐的人选、应过滤的条件或应触发的正确动作..."
                className="w-full px-3 py-2 rounded-[10px] border border-[#D1D5DB] bg-white text-[13px] text-[#1D1D1F] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
              />
            </div>

            {/* Disposition Selector (二选一) */}
            <div className="space-y-2">
              <div className="text-[12px] font-medium text-[#3A3A3C]">
                选择处置去向（二选一）
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDisposition('patch')}
                  className={`text-left p-3 rounded-[12px] border transition-all cursor-pointer ${
                    disposition === 'patch'
                      ? 'border-[#007AFF] bg-[#F5F9FF]'
                      : 'border-[#E5E7EB] bg-white hover:border-[#C7C7CC]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1D1D1F]">
                    <Wrench
                      size={13}
                      className={disposition === 'patch' ? 'text-[#007AFF]' : 'text-[#6E6E73]'}
                    />
                    <span>沉淀为 Prompt 补丁</span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#6E6E73] leading-snug">
                    规则类错误，直接向目标 Skill 注入硬性约束规则
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setDisposition('eval')}
                  className={`text-left p-3 rounded-[12px] border transition-all cursor-pointer ${
                    disposition === 'eval'
                      ? 'border-[#007AFF] bg-[#F5F9FF]'
                      : 'border-[#E5E7EB] bg-white hover:border-[#C7C7CC]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1D1D1F]">
                    <FlaskConical
                      size={13}
                      className={disposition === 'eval' ? 'text-[#007AFF]' : 'text-[#6E6E73]'}
                    />
                    <span>入库为 Eval 基准用例</span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#6E6E73] leading-snug">
                    典型场景题，自动编号{' '}
                    <span className="font-mono text-[#007AFF]">{nextEvalId}</span> 供后续回归验证
                  </p>
                </button>
              </div>
            </div>

            {/* Conditional Detail Fields */}
            {disposition === 'patch' ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <label
                    htmlFor="feedback-rule-patch"
                    className="font-medium text-[#3A3A3C]"
                  >
                    将注入的硬规则补丁（写入 {selectedSkill?.name ?? '目标 Skill'}）
                  </label>
                  <span className="inline-flex items-center gap-1 text-[11px] text-[#007AFF]">
                    <Sparkles size={11} />
                    <span>自动起草</span>
                  </span>
                </div>
                <RichPromptEditor
                  id="feedback-rule-patch"
                  rows={3}
                  value={rulePatch}
                  onChange={setRulePatch}
                  accent="blue"
                  compact
                />
              </div>
            ) : (
              <div className="space-y-2.5 rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] p-3.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#3A3A3C]">基准用例编号预览</span>
                  <span className="font-mono font-semibold text-[#007AFF] tabular-nums">
                    {nextEvalId}
                  </span>
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="feedback-eval-name"
                    className="block text-[11.5px] font-medium text-[#6E6E73]"
                  >
                    考题名称
                  </label>
                  <input
                    id="feedback-eval-name"
                    type="text"
                    value={evalCaseName}
                    onChange={(e) => setEvalCaseName(e.target.value)}
                    className="w-full h-9 px-3 rounded-[8px] border border-[#D1D5DB] bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
                  />
                </div>
                <div className="text-[11.5px] text-[#6E6E73] leading-relaxed">
                  入库后可在调试台「Eval 测评」一键重跑，验证调整 Skill 后 AI 是否已学会规避该错误。
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="px-6 py-3.5 border-t border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4 shrink-0">
          <div className="text-[12px] text-[#6E6E73] truncate">
            {item.status !== 'pending' ? (
              <span className="inline-flex items-center gap-1 text-[#15803D] font-medium">
                <CheckCircle2 size={13} />
                <span>{item.resolutionNote ?? '已处理'}</span>
              </span>
            ) : disposition === 'patch' ? (
              <span>确认后立即追加至「{selectedSkill?.name ?? '目标 Skill'}」指令并标记已处理</span>
            ) : (
              <span>确认后自动写入基准测评集（{nextEvalId}）并标记已处理</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-4 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              取消
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={handleSubmit}
              className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] disabled:bg-[#C7C7CC] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {disposition === 'patch' ? '注入 Prompt 补丁' : `一键入库 ${nextEvalId}`}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
