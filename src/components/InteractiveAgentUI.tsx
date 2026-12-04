import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Pencil,
  Send,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ApprovalCardPayload,
  AskUserCardPayload,
  DataTablePayload,
  DynamicFormPayload,
  InteractiveUIPayload,
  SuggestedRepliesPayload,
  UiFoundationConfig,
} from '../types';

interface InteractiveAgentUIProps {
  payload: InteractiveUIPayload;
  uiFoundation?: UiFoundationConfig;
  onTableAction: (selectedRows: Array<Record<string, string | number>>, actionLabel: string) => void;
  onApprovalDecision: (requestId: string, decision: 'approved' | 'rejected', reason?: string) => void;
  onFormSubmit: (formId: string, values: Record<string, string>) => void;
  onAskUserSubmit?: (
    questionId: string,
    selectedIds: string[],
    otherText?: string,
    cancelled?: boolean
  ) => void;
  onSuggestedReplyClick?: (suggestionId: string, prompt: string) => void;
}

const DataTableWidget: React.FC<{
  data: DataTablePayload;
  onAction: (rows: Array<Record<string, string | number>>, label: string) => void;
}> = ({ data, onAction }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([data.rows[0]?.id].filter(Boolean));
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [dispatched, setDispatched] = useState(false);

  const sortedRows = useMemo(() => {
    if (!sortKey) return data.rows;
    return [...data.rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av ?? '').localeCompare(String(bv ?? ''), 'zh-CN')
        : String(bv ?? '').localeCompare(String(av ?? ''), 'zh-CN');
    });
  }, [data.rows, sortKey, sortDir]);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const toggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected = data.rows.length > 0 && selectedIds.length === data.rows.length;
  const toggleAll = () => {
    setSelectedIds(allSelected ? [] : data.rows.map((r) => r.id));
  };

  const handleDispatch = () => {
    const picked = data.rows.filter((r) => selectedIds.includes(r.id));
    if (picked.length === 0) return;
    setDispatched(true);
    onAction(picked, data.actionLabel);
  };

  return (
    <div className="mt-3 rounded-[14px] border border-[#E5E7EB] bg-white overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-[#E5E7EB] bg-[#FAFAFC]">
        <div className="text-[13px] font-semibold text-[#1D1D1F] truncate">
          {data.title}
        </div>
        <div className="text-[11px] text-[#6E6E73] truncate">{data.subtitle}</div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E7EB] bg-white text-[11.5px] font-medium text-[#6E6E73]">
              <th className="py-2 pl-3 pr-2 w-8">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleAll}
                  aria-label="全选行"
                  className="rounded border-[#D1D5DB] text-[#007AFF] focus:ring-[#007AFF] cursor-pointer"
                />
              </th>
              {data.columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-2 px-2.5 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className={`inline-flex items-center gap-1 hover:text-[#1D1D1F] transition-colors cursor-pointer ${
                      col.align === 'right' ? 'flex-row-reverse' : ''
                    }`}
                  >
                    <span>{col.label}</span>
                    {sortKey === col.key ? (
                      sortDir === 'asc' ? (
                        <ArrowUp size={11} className="text-[#007AFF]" />
                      ) : (
                        <ArrowDown size={11} className="text-[#007AFF]" />
                      )
                    ) : (
                      <ArrowUpDown size={11} className="opacity-40" />
                    )}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F2F2F7] text-[12.5px]">
            {sortedRows.map((row) => {
              const checked = selectedIds.includes(row.id);
              return (
                <tr
                  key={row.id}
                  onClick={() => toggleRow(row.id)}
                  className={`transition-colors cursor-pointer ${
                    checked ? 'bg-[#007AFF]/[0.05]' : 'hover:bg-[#F9FAFB]'
                  }`}
                >
                  <td className="py-2.5 pl-3 pr-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleRow(row.id)}
                      aria-label={`选择 ${String(row[data.columns[0].key])}`}
                      className="rounded border-[#D1D5DB] text-[#007AFF] focus:ring-[#007AFF] cursor-pointer"
                    />
                  </td>
                  {data.columns.map((col, idx) => (
                    <td
                      key={col.key}
                      className={`py-2.5 px-2.5 ${
                        col.align === 'right'
                          ? 'text-right font-mono tabular-nums font-medium text-[#1D1D1F]'
                          : idx === 0
                          ? 'font-semibold text-[#1D1D1F] whitespace-nowrap'
                          : 'text-[#3A3A3C]'
                      }`}
                    >
                      {row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="px-3.5 py-2.5 border-t border-[#E5E7EB] bg-[#FAFAFC] flex items-center justify-between gap-2">
        <span className="text-[11.5px] text-[#6E6E73] tabular-nums">
          已勾选 <strong className="text-[#1D1D1F]">{selectedIds.length}</strong> / {data.rows.length} 条记录
        </span>
        <button
          type="button"
          disabled={selectedIds.length === 0 || dispatched}
          onClick={handleDispatch}
          className={`h-7 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap ${
            dispatched
              ? 'bg-[#ECFDF5] text-[#15803D] cursor-default'
              : selectedIds.length === 0
              ? 'bg-[#F2F2F7] text-[#AEAEB2] cursor-not-allowed'
              : 'bg-[#007AFF] text-white hover:bg-[#0066D6] cursor-pointer'
          }`}
        >
          {dispatched ? (
            <>
              <Check size={13} />
              <span>已回传执行</span>
            </>
          ) : (
            <span>{data.actionLabel}</span>
          )}
        </button>
      </div>
    </div>
  );
};

const ApprovalCardWidget: React.FC<{
  data: ApprovalCardPayload;
  onDecision: (requestId: string, decision: 'approved' | 'rejected', reason?: string) => void;
}> = ({ data, onDecision }) => {
  const [rejectMode, setRejectMode] = useState(false);
  const [reason, setReason] = useState('需核实 2 名灵工的加班打卡水印照片后再提交发薪');

  return (
    <div className="mt-3 rounded-[14px] border border-[#E5E7EB] bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E5E7EB] bg-[#FAFAFC] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {data.riskLevel === '低风险' ? (
            <ShieldCheck size={16} className="text-[#16A34A] shrink-0" />
          ) : (
            <ShieldAlert size={16} className="text-[#D97706] shrink-0" />
          )}
          <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
            {data.title}
          </span>
        </div>
        <span className="text-[11px] font-mono text-[#6E6E73] shrink-0">
          #{data.requestId}
        </span>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-[12px] text-[#6E6E73]">
            申请人：<span className="text-[#1D1D1F] font-medium">{data.requester}</span>
          </div>
          <div className="text-[20px] font-bold tracking-tight text-[#1D1D1F] tabular-nums">
            {data.amount}
          </div>
        </div>

        <p className="text-[12.5px] text-[#3A3A3C] leading-relaxed bg-[#F9FAFB] rounded-[10px] px-3 py-2 border border-[#F2F2F7]">
          {data.summary}
        </p>

        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12px]">
          {data.items.map((item) => (
            <div key={item.label} className="flex flex-col">
              <span className="text-[11px] text-[#8E8E93]">{item.label}</span>
              <span className="text-[#1D1D1F] font-medium tabular-nums">{item.value}</span>
            </div>
          ))}
        </div>

        {data.decision ? (
          <div
            className={`mt-2 px-3 py-2 rounded-[10px] text-[12.5px] font-medium flex items-center gap-2 ${
              data.decision === 'approved'
                ? 'bg-[#ECFDF5] text-[#15803D] border border-[#BBF7D0]'
                : 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
            }`}
          >
            {data.decision === 'approved' ? (
              <>
                <CheckCircle2 size={15} />
                <span>已批准通过并回传至灵工审批状态机</span>
              </>
            ) : (
              <>
                <XCircle size={15} />
                <span>已驳回申请{data.decisionReason ? `：${data.decisionReason}` : ''}</span>
              </>
            )}
          </div>
        ) : rejectMode ? (
          <div className="pt-2 border-t border-[#F2F2F7] space-y-2">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="输入驳回说明..."
              className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] text-[12.5px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectMode(false)}
                className="h-7 px-3 rounded-full bg-[#F2F2F7] text-[#3A3A3C] text-[12px] font-medium hover:bg-[#E5E5EA] cursor-pointer"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => onDecision(data.requestId, 'rejected', reason)}
                className="h-7 px-3.5 rounded-full bg-[#DC2626] text-white text-[12px] font-semibold hover:bg-[#B91C1C] cursor-pointer"
              >
                确认驳回
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2 border-t border-[#F2F2F7] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setRejectMode(true)}
              className="h-8 px-4 rounded-full bg-[#F2F2F7] hover:bg-[#FEE2E2] text-[#3A3A3C] hover:text-[#B91C1C] text-[12.5px] font-semibold transition-colors cursor-pointer"
            >
              驳回并说明
            </button>
            <button
              type="button"
              onClick={() => onDecision(data.requestId, 'approved')}
              className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
            >
              批准通过
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const DynamicFormWidget: React.FC<{
  data: DynamicFormPayload;
  onSubmit: (formId: string, values: Record<string, string>) => void;
}> = ({ data, onSubmit }) => {
  const [values, setValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    data.fields.forEach((f) => {
      init[f.name] = f.value;
    });
    return init;
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (data.submitted) return;
    onSubmit(data.formId, values);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 rounded-[14px] border border-[#E5E7EB] bg-white overflow-hidden"
    >
      <div className="px-4 py-2.5 border-b border-[#E5E7EB] bg-[#FAFAFC]">
        <div className="text-[13px] font-semibold text-[#1D1D1F] truncate">
          {data.title}
        </div>
        <div className="text-[11px] text-[#6E6E73] truncate">{data.subtitle}</div>
      </div>

      <div className="p-4 space-y-3">
        {data.fields.map((field) => (
          <div key={field.name} className="space-y-1">
            <label className="block text-[11.5px] font-medium text-[#6E6E73]">
              {field.label}
            </label>
            {field.type === 'select' ? (
              <select
                disabled={data.submitted}
                value={values[field.name]}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                }
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 disabled:bg-[#F9FAFB] disabled:text-[#6E6E73]"
              >
                {field.options?.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : field.type === 'textarea' ? (
              <textarea
                rows={2}
                disabled={data.submitted}
                value={values[field.name]}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                }
                className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#D1D5DB] bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 resize-none disabled:bg-[#F9FAFB] disabled:text-[#6E6E73]"
              />
            ) : (
              <input
                type="text"
                disabled={data.submitted}
                value={values[field.name]}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [field.name]: e.target.value }))
                }
                className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/30 disabled:bg-[#F9FAFB] disabled:text-[#6E6E73]"
              />
            )}
          </div>
        ))}

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            disabled={data.submitted}
            className={`h-8 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
              data.submitted
                ? 'bg-[#ECFDF5] text-[#15803D] cursor-default'
                : 'bg-[#007AFF] hover:bg-[#0066D6] text-white cursor-pointer'
            }`}
          >
            {data.submitted ? (
              <>
                <Check size={13} />
                <span>已提交回传</span>
              </>
            ) : (
              <>
                <Send size={12} />
                <span>{data.submitLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

const AskUserCardWidget: React.FC<{
  data: AskUserCardPayload;
  collapseAfterSubmit: boolean;
  onSubmit?: (
    questionId: string,
    selectedIds: string[],
    otherText?: string,
    cancelled?: boolean
  ) => void;
}> = ({ data, collapseAfterSubmit, onSubmit }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(data.submittedSelection ?? []);
  const [useOther, setUseOther] = useState(Boolean(data.submittedOther));
  const [otherText, setOtherText] = useState(data.submittedOther ?? '');

  const isDone = Boolean(data.submittedSelection?.length || data.submittedOther || data.cancelled);

  const toggleOption = (id: string) => {
    if (isDone) return;
    if (data.selectionMode === 'single') {
      setSelectedIds([id]);
      setUseOther(false);
    } else {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
      );
    }
  };

  const canSubmit = selectedIds.length > 0 || (useOther && otherText.trim().length > 0);

  if (isDone && collapseAfterSubmit) {
    const pickedLabels = (data.submittedSelection ?? [])
      .map((id) => data.options.find((o) => o.id === id)?.title ?? id)
      .filter(Boolean);
    if (data.submittedOther) pickedLabels.push(data.submittedOther);

    return (
      <div className="mt-3 px-3.5 py-2.5 rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] flex items-center justify-between gap-3 text-[12.5px]">
        <div className="flex items-center gap-2 min-w-0">
          {data.cancelled ? (
            <XCircle size={14} className="text-[#8E8E93] shrink-0" />
          ) : (
            <CheckCircle2 size={14} className="text-[#16A34A] shrink-0" />
          )}
          <span className="text-[#6E6E73] shrink-0">
            {data.cancelled ? '已取消澄清' : '已确认选择：'}
          </span>
          {!data.cancelled && (
            <span className="font-semibold text-[#1D1D1F] truncate">
              {pickedLabels.join('、')}
            </span>
          )}
        </div>
        <span className="font-mono text-[11px] text-[#8E8E93] shrink-0">已折叠收口</span>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-[14px] border border-[#E5E7EB] bg-white p-4 space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <div className="text-[13.5px] font-semibold text-[#1D1D1F] leading-snug">
          {data.question}
        </div>
        <span className="text-[11.5px] text-[#8E8E93] shrink-0">
          {data.selectionMode === 'single' ? '单选' : '多选'}
        </span>
      </div>

      <div className="space-y-2">
        {data.options.map((opt) => {
          const checked = selectedIds.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              disabled={isDone}
              onClick={() => toggleOption(opt.id)}
              className={`w-full text-left px-3.5 py-2.5 rounded-[11px] border transition-all flex items-start gap-3 cursor-pointer disabled:cursor-default ${
                checked
                  ? 'border-[#007AFF] bg-[#F4F9FF]'
                  : 'border-[#E5E7EB] bg-white hover:border-[#C7C7CC]'
              }`}
            >
              <span
                className={`mt-0.5 w-4 h-4 shrink-0 border flex items-center justify-center transition-colors ${
                  data.selectionMode === 'single' ? 'rounded-full' : 'rounded-[4px]'
                } ${
                  checked
                    ? 'border-[#007AFF] bg-[#007AFF] text-white'
                    : 'border-[#C7C7CC] bg-white'
                }`}
              >
                {checked && <Check size={10} strokeWidth={3} />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                    {opt.title}
                  </span>
                  {opt.meta && (
                    <span className="text-[11.5px] text-[#007AFF] font-medium shrink-0">
                      {opt.meta}
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[12px] text-[#6E6E73] truncate">
                  {opt.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {data.allowOther ? (
          useOther ? (
            <input
              type="text"
              disabled={isDone}
              value={otherText}
              onChange={(e) => setOtherText(e.target.value)}
              placeholder="输入其他工单号或补充说明..."
              className="flex-1 h-8 px-3 rounded-[8px] border border-[#007AFF]/50 bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/20"
            />
          ) : (
            <button
              type="button"
              disabled={isDone}
              onClick={() => {
                if (data.selectionMode === 'single') setSelectedIds([]);
                setUseOther(true);
              }}
              className="inline-flex items-center gap-1.5 text-[12px] text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <span className="w-6 h-6 rounded-full bg-[#F2F2F7] inline-flex items-center justify-center">
                <Pencil size={11} />
              </span>
              <span>其他答案（可选）</span>
            </button>
          )
        ) : (
          <span />
        )}

        <div className="flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={isDone}
            onClick={() => onSubmit?.(data.questionId, [], undefined, true)}
            className="h-7 px-3 rounded-[8px] border border-[#E5E5EA] bg-white hover:bg-[#F2F2F7] text-[12px] font-medium text-[#6E6E73] cursor-pointer disabled:opacity-40 whitespace-nowrap"
          >
            取消
          </button>
          <button
            type="button"
            disabled={isDone || !canSubmit}
            onClick={() =>
              onSubmit?.(
                data.questionId,
                selectedIds,
                useOther && otherText.trim() ? otherText.trim() : undefined,
                false
              )
            }
            className="h-7 px-3.5 rounded-[8px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold cursor-pointer disabled:bg-[#C7C7CC] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            提交
          </button>
        </div>
      </div>
    </div>
  );
};

const SuggestedRepliesWidget: React.FC<{
  data: SuggestedRepliesPayload;
  layout: 'vertical' | 'horizontal';
  maxCount: number;
  onClick?: (suggestionId: string, prompt: string) => void;
}> = ({ data, layout, maxCount, onClick }) => {
  const visible = data.suggestions.slice(0, maxCount);

  return (
    <div className="mt-3.5 pt-3 border-t border-[#F2F2F7] space-y-2">
      <div className="text-[11.5px] font-medium text-[#8E8E93]">
        {data.title ?? '猜你想问'}
      </div>
      <div
        className={
          layout === 'horizontal'
            ? 'flex flex-wrap gap-2'
            : 'flex flex-col items-start gap-1.5'
        }
      >
        {visible.map((item) => {
          const clicked = data.clickedId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onClick?.(item.id, item.prompt)}
              className={`group px-3 py-1.5 rounded-[10px] border text-[12.5px] transition-all inline-flex items-center gap-2 cursor-pointer text-left ${
                clicked
                  ? 'border-[#007AFF]/40 bg-[#F4F9FF] text-[#007AFF] font-medium'
                  : 'border-[#E5E5EA] bg-[#F8F8FA] hover:border-[#007AFF]/45 hover:bg-white text-[#1D1D1F]'
              }`}
            >
              <span>{item.label}</span>
              <ArrowUpRight
                size={13}
                className={`shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  clicked ? 'text-[#007AFF]' : 'text-[#8E8E93] group-hover:text-[#007AFF]'
                }`}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const InteractiveAgentUI: React.FC<InteractiveAgentUIProps> = ({
  payload,
  uiFoundation,
  onTableAction,
  onApprovalDecision,
  onFormSubmit,
  onAskUserSubmit,
  onSuggestedReplyClick,
}) => {
  if (payload.kind === 'data-table') {
    return <DataTableWidget data={payload} onAction={onTableAction} />;
  }
  if (payload.kind === 'approval-card') {
    return <ApprovalCardWidget data={payload} onDecision={onApprovalDecision} />;
  }
  if (payload.kind === 'ask-user') {
    return (
      <AskUserCardWidget
        data={payload}
        collapseAfterSubmit={uiFoundation?.askUserCollapseAfterSubmit ?? true}
        onSubmit={onAskUserSubmit}
      />
    );
  }
  if (payload.kind === 'suggested-replies') {
    return (
      <SuggestedRepliesWidget
        data={payload}
        layout={uiFoundation?.suggestedRepliesLayout ?? 'vertical'}
        maxCount={uiFoundation?.suggestedRepliesMaxCount ?? 3}
        onClick={onSuggestedReplyClick}
      />
    );
  }
  return <DynamicFormWidget data={payload} onSubmit={onFormSubmit} />;
};
