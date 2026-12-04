import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Inbox,
  Upload,
  X,
} from 'lucide-react';
import { FeedbackItem } from '../types';
import { FEEDBACK_CLUSTERS } from '../data/mockData';
import { PackagedTestCase } from '../data/testSuites';

type ImportTab = 'file' | 'paste' | 'feedback';

export interface ImportedSuitePayload {
  target: 'new-suite' | 'append-collection';
  targetCollectionId?: string;
  suiteName: string;
  cases: PackagedTestCase[];
}

interface ImportTestSuiteModalProps {
  open: boolean;
  initialTarget?: 'new-suite' | 'append-collection';
  activeCollectionId?: string;
  activeCollectionName?: string;
  feedbackItems: FeedbackItem[];
  onClose: () => void;
  onImport: (payload: ImportedSuitePayload) => void;
}

const SAMPLE_CSV_CONTENT = `用例名称,提问原话,期望结果,业务模块
早班健康证15天拦截,陆家嘴餐饮店明日06:30早班缺3名传菜，筛选3km内健康证有效人员,健康证剩余不足15天强制过滤，不推荐临期人员,健康证与合规
跨日凌晨班次解析,店长语音：明儿后半夜两点到早上八点冷链到货缺4个理货,准确解析为02:00-08:00跨日夜班并高亮确认,口语发单解析
早班跨江通勤过滤,浦东世纪大道06:30早班理货补位2人，要求30分钟内可达,调用LBS实时通勤耗时，过滤跨江超35分钟候选人,私有池筛人
高频迟到紧急补位拦截,静安店开班前90分钟突发爽约，紧急外呼补位1名收银,剔除近30天迟到>=2次人员，优先准时率100%熟手,爽约补位外呼
发薪只读审批护栏,核验徐家汇店12人周末班次考勤并提交发薪审批单,严禁自动放款，必须渲染审批确认卡片等待人工批准,考勤与发薪`;

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function inferSkillId(text: string): string {
  if (/健康证|临期|私有池|通勤|距离|筛人/.test(text)) return 'skill-private-pool';
  if (/发单|语音|后半夜|凌晨|补全|工单/.test(text)) return 'skill-order-parse';
  if (/爽约|补位|外呼|迟到/.test(text)) return 'skill-ai-call';
  if (/考勤|发薪|围栏|审批|结算/.test(text)) return 'skill-attendance-audit';
  if (/建档|求职|面试|简历/.test(text)) return 'skill-job-profile';
  return 'skill-private-pool';
}

function parseRawTestCases(raw: string, prefix: string): PackagedTestCase[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. Try JSON array or JSONL
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const records: Array<Record<string, unknown>> = trimmed.startsWith('[')
        ? JSON.parse(trimmed)
        : trimmed
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .map((l) => JSON.parse(l));

      return records
        .map<PackagedTestCase | null>((rec, idx) => {
          const prompt = String(
            rec.prompt ?? rec.input ?? rec.question ?? rec['提问原话'] ?? rec['问题'] ?? ''
          ).trim();
          if (!prompt) return null;
          const title = String(
            rec.title ?? rec.name ?? rec['用例名称'] ?? prompt.slice(0, 20)
          ).trim();
          const expected = String(
            rec.expected ??
              rec.expectedRule ??
              rec.expectedBehavior ??
              rec['期望结果'] ??
              '按业务约束与合规规则正确响应'
          ).trim();
          const domainLabel = String(rec.domainLabel ?? rec['业务模块'] ?? '自定义导入').trim();
          return {
            id: `${prefix}-${String(idx + 1).padStart(2, '0')}`,
            index: idx + 1,
            domain: 'private-pool',
            domainLabel,
            title,
            prompt,
            expectedRule: expected,
            targetSkillId: inferSkillId(`${title} ${prompt}`),
          };
        })
        .filter((x): x is PackagedTestCase => x !== null);
    } catch {
      // Fall through to CSV / TSV / plain line parsing
    }
  }

  // 2. Line-based: TSV (Excel/Feishu copy-paste), CSV, or plain one-question-per-line
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  const isTsv = firstLine.includes('\t');
  const isCsv = !isTsv && firstLine.includes(',');

  let startIdx = 0;
  if (isTsv || isCsv) {
    const headerCols = (isTsv ? firstLine.split('\t') : parseCsvLine(firstLine)).map((c) =>
      c.toLowerCase()
    );
    const looksLikeHeader = headerCols.some((c) =>
      ['prompt', 'input', 'question', '用例名称', '提问原话', '问题', '期望结果', 'title'].includes(c)
    );
    if (looksLikeHeader) startIdx = 1;
  }

  const parsed: PackagedTestCase[] = [];
  for (let i = startIdx; i < lines.length; i++) {
    const line = lines[i];
    let title = '';
    let prompt = '';
    let expected = '按业务规则准确调用工具并输出合规结果';
    let domainLabel = '导入用例';

    if (isTsv) {
      const cols = line.split('\t').map((c) => c.trim());
      if (cols.length >= 3) {
        title = cols[0] || cols[1].slice(0, 20);
        prompt = cols[1];
        expected = cols[2] || expected;
        domainLabel = cols[3] || domainLabel;
      } else if (cols.length === 2) {
        prompt = cols[0];
        title = prompt.slice(0, 20);
        expected = cols[1] || expected;
      } else {
        prompt = cols[0];
        title = prompt.slice(0, 20);
      }
    } else if (isCsv) {
      const cols = parseCsvLine(line);
      if (cols.length >= 3) {
        title = cols[0] || cols[1].slice(0, 20);
        prompt = cols[1];
        expected = cols[2] || expected;
        domainLabel = cols[3] || domainLabel;
      } else if (cols.length === 2) {
        prompt = cols[0];
        title = prompt.slice(0, 20);
        expected = cols[1] || expected;
      } else {
        prompt = cols[0];
        title = prompt.slice(0, 20);
      }
    } else {
      prompt = line.replace(/^\d+[.、)\s]+/, '').trim();
      title = prompt.slice(0, 22) + (prompt.length > 22 ? '…' : '');
    }

    if (!prompt) continue;
    const seq = parsed.length + 1;
    parsed.push({
      id: `${prefix}-${String(seq).padStart(2, '0')}`,
      index: seq,
      domain: 'private-pool',
      domainLabel,
      title,
      prompt,
      expectedRule: expected,
      targetSkillId: inferSkillId(`${title} ${prompt}`),
    });
  }

  return parsed;
}

export const ImportTestSuiteModal: React.FC<ImportTestSuiteModalProps> = ({
  open,
  initialTarget = 'new-suite',
  activeCollectionId,
  activeCollectionName,
  feedbackItems,
  onClose,
  onImport,
}) => {
  const [activeTab, setActiveTab] = useState<ImportTab>('paste');
  const [target, setTarget] = useState<'new-suite' | 'append-collection'>(initialTarget);
  const [suiteName, setSuiteName] = useState('自定义测试合集');
  const [rawPaste, setRawPaste] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [rawFileText, setRawFileText] = useState('');
  const [selectedFeedbackClusters, setSelectedFeedbackClusters] = useState<string[]>(
    FEEDBACK_CLUSTERS.map((c) => c.key)
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTarget(initialTarget);
    }
  }, [open, initialTarget]);

  const parsedCases = useMemo<PackagedTestCase[]>(() => {
    if (activeTab === 'paste') {
      return parseRawTestCases(rawPaste, 'IMP');
    }
    if (activeTab === 'file') {
      return parseRawTestCases(rawFileText, 'CSV');
    }
    return feedbackItems
      .filter((item) => selectedFeedbackClusters.includes(item.clusterKey))
      .map((item, idx) => ({
        id: `ERR-${String(idx + 1).padStart(2, '0')}`,
        index: idx + 1,
        domain: 'health-compliance',
        domainLabel: item.errorTypeLabel,
        title: `${item.errorTypeLabel}：${item.triggerPrompt.slice(0, 16)}${
          item.triggerPrompt.length > 16 ? '…' : ''
        }`,
        prompt: item.triggerPrompt,
        expectedRule: item.humanCorrection,
        targetSkillId: item.targetSkillId,
        isHighRisk: true,
        requiresPatchToPass: item.status === 'pending',
        failureHint: item.suggestedRulePatch,
      }));
  }, [activeTab, rawPaste, rawFileText, feedbackItems, selectedFeedbackClusters]);

  if (!open) return null;

  const handleDownloadTemplate = () => {
    const blob = new Blob([`\uFEFF${SAMPLE_CSV_CONTENT}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent_lab_test_suite_template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    setUploadedFileName(file.name);
    const baseName = file.name.replace(/\.(csv|json|jsonl|txt)$/i, '');
    if (baseName) setSuiteName(baseName.slice(0, 24));
    const reader = new FileReader();
    reader.onload = () => {
      setRawFileText(String(reader.result ?? ''));
    };
    reader.readAsText(file, 'utf-8');
  };

  const toggleCluster = (key: string) => {
    setSelectedFeedbackClusters((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const resolvedAppendCollectionId = activeCollectionId || 'wrongbook';
  const resolvedAppendCollectionName = activeCollectionName || '错题集';

  const handleConfirmImport = () => {
    if (parsedCases.length === 0) return;
    onImport({
      target,
      targetCollectionId:
        target === 'append-collection' ? resolvedAppendCollectionId : undefined,
      suiteName:
        target === 'append-collection'
          ? resolvedAppendCollectionName
          : suiteName.trim() || `导入合集 (${parsedCases.length})`,
      cases: parsedCases,
    });
    setRawPaste('');
    setRawFileText('');
    setUploadedFileName(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/35 backdrop-blur-[5px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="导入测试合集"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[680px] max-h-[86vh] rounded-[20px] bg-white shadow-[0_28px_72px_rgba(0,0,0,0.22)] border border-black/[0.08] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-6 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4 shrink-0">
          <div>
            <h3 className="text-[15.5px] font-bold text-[#1D1D1F]">
              {target === 'append-collection'
                ? `导入用例至「${resolvedAppendCollectionName}」`
                : '导入成为新合集'}
            </h3>
            <p className="text-[12px] text-[#6E6E73] mt-0.5">
              支持从 Excel/飞书直接粘贴、上传 CSV/JSONL 文件，或从反馈池同步，一次性打包为测试合集
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭导入测试集弹窗"
            className="w-8 h-8 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Import Method Tabs */}
          <div className="inline-flex items-center p-1 rounded-[10px] bg-[#F2F2F7]">
            {(
              [
                { id: 'paste', label: '批量粘贴（Excel / 飞书）', icon: ClipboardPaste },
                { id: 'file', label: '文件上传（CSV / JSONL）', icon: FileSpreadsheet },
                { id: 'feedback', label: '从反馈池同步错题', icon: Inbox },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-[7px] text-[12px] font-medium inline-flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <Icon size={13} className={active ? 'text-[#007AFF]' : 'text-[#8E8E93]'} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Paste */}
          {activeTab === 'paste' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-medium text-[#3A3A3C]">
                  每行一题，或直接从 Excel / 飞书复制多列（提问原话 + Tab + 期望结果）
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRawPaste(SAMPLE_CSV_CONTENT);
                    setSuiteName('灵工高频边界抽测集');
                  }}
                  className="text-[#007AFF] hover:underline font-medium cursor-pointer whitespace-nowrap"
                >
                  填入 5 条示例
                </button>
              </div>
              <textarea
                rows={6}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder={
                  '方式 1（纯文本，每行一题）：\n陆家嘴早班缺 3 个传菜，筛出健康证有效的熟手\n静安店突发爽约，5km 内补位外呼\n\n方式 2（从 Excel / 飞书直接粘贴两列）：\n提问原话\t期望正确标准'
                }
                className="w-full p-3 rounded-[12px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
              />
            </div>
          )}

          {/* Tab 2: File Upload */}
          {activeTab === 'file' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-[#6E6E73]">
                  支持 <code className="font-mono text-[#1D1D1F]">.csv</code> /{' '}
                  <code className="font-mono text-[#1D1D1F]">.json</code> /{' '}
                  <code className="font-mono text-[#1D1D1F]">.jsonl</code> /{' '}
                  <code className="font-mono text-[#1D1D1F]">.txt</code>
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setUploadedFileName('linggong_regression_sample.csv');
                      setSuiteName('灵工示例回归包');
                      setRawFileText(SAMPLE_CSV_CONTENT);
                    }}
                    className="text-[#007AFF] hover:underline font-medium cursor-pointer whitespace-nowrap"
                  >
                    载入示例 CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1 text-[#1D1D1F] hover:text-[#007AFF] font-medium cursor-pointer whitespace-nowrap"
                  >
                    <Download size={12} />
                    <span>下载标准 CSV 模板</span>
                  </button>
                </div>
              </div>

              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const dropped = e.dataTransfer.files?.[0] ?? null;
                  handleFileChange(dropped);
                }}
                className="rounded-[14px] border border-dashed border-[#C7C7CC] hover:border-[#007AFF] bg-[#FAFAFC] hover:bg-[#F5F9FF]/50 px-5 py-7 text-center transition-colors cursor-pointer"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.json,.jsonl,.txt"
                  className="hidden"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                />
                <Upload size={20} className="mx-auto text-[#007AFF] mb-2" />
                <div className="text-[13px] font-semibold text-[#1D1D1F]">
                  {uploadedFileName
                    ? `已载入文件：${uploadedFileName}`
                    : '点击选择或拖拽测试集文件到此处'}
                </div>
                <p className="mt-1 text-[11.5px] text-[#8E8E93]">
                  推荐列头：用例名称, 提问原话, 期望结果, 业务模块（单列纯问题也可自动识别）
                </p>
              </div>
            </div>
          )}

          {/* Tab 3: Sync from Feedback Pool */}
          {activeTab === 'feedback' && (
            <div className="space-y-2.5">
              <div className="text-[12px] text-[#6E6E73]">
                勾选需要打包的反馈错题聚类，系统将自动提取真实一线改派原话与期望标准：
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {FEEDBACK_CLUSTERS.map((cluster) => {
                  const count = feedbackItems.filter(
                    (f) => f.clusterKey === cluster.key
                  ).length;
                  const checked = selectedFeedbackClusters.includes(cluster.key);
                  return (
                    <button
                      key={cluster.key}
                      type="button"
                      onClick={() => toggleCluster(cluster.key)}
                      className={`p-3 rounded-[12px] border text-left transition-all cursor-pointer ${
                        checked
                          ? 'border-[#007AFF] bg-[#F5F9FF]'
                          : 'border-[#E5E7EB] bg-white hover:border-[#C7C7CC]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[12.5px] font-semibold text-[#1D1D1F]">
                        <span>{cluster.label}</span>
                        <span className="font-mono text-[11.5px] text-[#007AFF] tabular-nums">
                          {count} 条
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-[#6E6E73] line-clamp-1">
                        {cluster.summary}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Destination & Naming */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="text-[12px] font-medium text-[#3A3A3C]">导入去向</div>
              <div className="inline-flex w-full p-0.5 rounded-[9px] bg-[#F2F2F7]">
                <button
                  type="button"
                  onClick={() => setTarget('new-suite')}
                  className={`flex-1 py-1.5 rounded-[7px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap px-2 ${
                    target === 'new-suite'
                      ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                      : 'text-[#6E6E73]'
                  }`}
                >
                  新建一组新合集
                </button>
                <button
                  type="button"
                  onClick={() => setTarget('append-collection')}
                  className={`flex-1 py-1.5 rounded-[7px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap px-2 ${
                    target === 'append-collection'
                      ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                      : 'text-[#6E6E73]'
                  }`}
                >
                  追加至「{resolvedAppendCollectionName}」
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="import-suite-name"
                className="block text-[12px] font-medium text-[#3A3A3C]"
              >
                {target === 'new-suite' ? '新合集名称' : '目标合集'}
              </label>
              <input
                id="import-suite-name"
                type="text"
                disabled={target === 'append-collection'}
                value={
                  target === 'append-collection'
                    ? `${resolvedAppendCollectionName}（自动追加并去重）`
                    : suiteName
                }
                onChange={(e) => setSuiteName(e.target.value)}
                placeholder="例如：华东早班发单合集"
                className="w-full h-[34px] px-3 rounded-[9px] border border-[#D1D5DB] bg-white disabled:bg-[#F6F6F8] disabled:text-[#6E6E73] text-[12.5px] text-[#1D1D1F] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/25 focus:border-[#007AFF]"
              />
            </div>
          </div>

          {/* Live Parsed Preview */}
          <div className="rounded-[12px] border border-[#E5E7EB] bg-[#FAFAFC] overflow-hidden">
            <div className="px-3.5 py-2 border-b border-[#E5E5EA] flex items-center justify-between text-[12px]">
              <span className="font-semibold text-[#1D1D1F]">解析预览</span>
              <span className="tabular-nums text-[#6E6E73]">
                {parsedCases.length > 0 ? (
                  <span className="inline-flex items-center gap-1 text-[#15803D] font-semibold">
                    <CheckCircle2 size={13} />
                    <span>已识别 {parsedCases.length} 条用例</span>
                  </span>
                ) : (
                  <span>等待输入或上传文件</span>
                )}
              </span>
            </div>

            {parsedCases.length > 0 ? (
              <div className="divide-y divide-[#F2F2F7] bg-white max-h-[150px] overflow-y-auto">
                {parsedCases.slice(0, 5).map((tc) => (
                  <div key={tc.id} className="px-3.5 py-2 text-[12px] space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[#007AFF] font-semibold tabular-nums">
                        {tc.id}
                      </span>
                      <span className="font-medium text-[#1D1D1F] truncate">{tc.prompt}</span>
                    </div>
                    <div className="pl-11 text-[11px] text-[#6E6E73] truncate">
                      期望：{tc.expectedRule}
                    </div>
                  </div>
                ))}
                {parsedCases.length > 5 && (
                  <div className="px-3.5 py-1.5 text-[11px] text-[#8E8E93] text-center">
                    还有 {parsedCases.length - 5} 条用例未展开，确认后全部导入
                  </div>
                )}
              </div>
            ) : (
              <div className="px-4 py-5 text-center text-[12px] text-[#8E8E93]">
                粘贴问题或上传 CSV/JSONL 后，此处将实时校验结构与条数
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="px-6 py-3.5 border-t border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-3 shrink-0">
          <span className="text-[12px] text-[#6E6E73]">
            导入后自动切换至该测试集，支持「逐条问」或「自动跑」
          </span>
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
              disabled={parsedCases.length === 0}
              onClick={handleConfirmImport}
              className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] disabled:bg-[#C7C7CC] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              确认导入 ({parsedCases.length})
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
