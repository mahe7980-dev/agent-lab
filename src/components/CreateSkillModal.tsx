import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FlaskConical,
  X,
} from 'lucide-react';
import {
  AssetItem,
  IconGlyph,
  SkillGroupKey,
} from '../types';
import { SKILL_GROUPS } from '../data/mockData';
import { SquircleIcon } from './SquircleIcon';
import { SkillHeaderIllustration } from './EditorialIllustrations';
import { RichPromptEditor } from './RichPromptEditor';
import { inferSkillClassification } from '../utils/skillInference';

interface CreateSkillModalProps {
  open: boolean;
  connectors?: AssetItem[];
  onClose: () => void;
  onCreate: (asset: AssetItem, options?: { debugNow?: boolean }) => void;
}

const SKILL_GROUP_VISUALS: Record<
  SkillGroupKey,
  { icon: IconGlyph; gradient: [string, string] }
> = {
  atomic: { icon: 'wrench', gradient: ['#334155', '#1E293B'] },
  retrieval: { icon: 'search', gradient: ['#2563EB', '#1D4ED8'] },
  action: { icon: 'zap', gradient: ['#EA580C', '#C2410C'] },
  workflow: { icon: 'book', gradient: ['#4F46E5', '#4338CA'] },
};

function slugifyName(input: string): string {
  const ascii = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return ascii || 'custom_skill';
}

function extractSummaryFromPrompt(prompt: string): string {
  const lines = prompt
    .split('\n')
    .map((l) => l.replace(/^#+\s*/, '').replace(/^[-*]\s*/, '').trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return '';
  const first = lines[0];
  return first.length > 42 ? `${first.slice(0, 42)}…` : first;
}

export const CreateSkillModal: React.FC<CreateSkillModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState<string>('');
  const [slug, setSlug] = useState<string>('');
  const [slugTouched, setSlugTouched] = useState<boolean>(false);
  const [shortDesc, setShortDesc] = useState<string>('');
  const [skillPrompt, setSkillPrompt] = useState<string>('');
  const [copiedSlug, setCopiedSlug] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  const inferred = useMemo(
    () =>
      inferSkillClassification({
        name,
        shortDesc,
        skillPrompt,
        selectedConnectors: [],
      }),
    [name, shortDesc, skillPrompt]
  );

  useEffect(() => {
    if (!open) return;
    setName('');
    setSlug('');
    setSlugTouched(false);
    setShortDesc('');
    setSkillPrompt('');
    setCopiedSlug(false);
  }, [open]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const visual = SKILL_GROUP_VISUALS[inferred.group];
  const effectiveSlug = slug.trim() || slugifyName(name);

  if (!open) return null;

  const canSubmit = name.trim().length > 0 && skillPrompt.trim().length > 0;

  const handleCopySlug = () => {
    if (!effectiveSlug) return;
    navigator.clipboard?.writeText(effectiveSlug).catch(() => {});
    setCopiedSlug(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedSlug(false);
      copyTimerRef.current = null;
    }, 1500);
  };

  const handleSubmit = (debugNow = false) => {
    if (!canSubmit) return;
    const derivedSummary = extractSummaryFromPrompt(skillPrompt);
    const trimmedDesc =
      shortDesc.trim() ||
      derivedSummary ||
      `${SKILL_GROUPS.find((g) => g.id === inferred.group)?.label ?? '自定义'}业务规则技能`;

    const newAsset: AssetItem = {
      id: `skill-custom-${Date.now()}`,
      name: name.trim(),
      skillSlug: effectiveSlug,
      shortDesc: trimmedDesc,
      longDesc: trimmedDesc,
      kind: 'skill',
      group: inferred.group,
      accessMode: inferred.accessMode,
      ownershipTier: 'custom',
      categories: ['skills'],
      version: 'v1.0.0',
      evalPassRate: '100%',
      avgLatencyMs: 210,
      publisher: '我 (贡献者)',
      installCount: '1',
      status: 'installed',
      icon: visual.icon,
      iconGradient: visual.gradient,
      skillPrompt: skillPrompt.trim(),
      isCustom: true,
      isContributed: true,
    };

    onCreate(newAsset, { debugNow });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/32 backdrop-blur-[5px] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] max-h-[90vh] rounded-[20px] bg-white shadow-[0_24px_70px_rgba(0,0,0,0.22)] border border-black/[0.06] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Illustrated Indigo Single-Row Header */}
        <div className="relative px-6 py-3 border-b border-[#E0E7FF] bg-gradient-to-r from-[#F5F7FF] via-[#F9FAFF] to-[#EEF2FF] flex items-center justify-between gap-4 shrink-0 overflow-hidden">
          <div className="flex items-center gap-2.5 min-w-0 relative z-10">
            <SquircleIcon glyph={visual.icon} gradient={visual.gradient} size="sm" />
            <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[#1D1D1F] leading-tight whitespace-nowrap">
              新建技能
            </h2>
            <span className="hidden sm:inline text-[11.5px] font-mono text-[#4F46E5]/80">
              SKILL.md
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative z-10">
            <div className="hidden md:block w-[136px] h-[40px] shrink-0">
              <SkillHeaderIllustration />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭新建技能弹窗"
              className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-[#C7D2FE]/60 text-[#5B5F7A] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* 1. Unified Identity Bar: 技能名称 + 代码标识 inline on the right */}
          <div>
            <label
              htmlFor="create-skill-name"
              className="block text-[12.5px] font-semibold text-[#1D1D1F] mb-1.5"
            >
              技能名称与代码 <span className="text-[#DC2626]">*</span>
            </label>
            <div className="h-9.5 flex items-center rounded-[9px] border border-[#D1D5DB] bg-[#FAFAFC] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#4F46E5]/15 focus-within:border-[#4F46E5] transition-all overflow-hidden">
              <input
                id="create-skill-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (!slugTouched) {
                    setSlug(slugifyName(e.target.value));
                  }
                }}
                placeholder="例如：健康证临期硬拦截规则"
                className="flex-1 min-w-0 h-full px-3 bg-transparent text-[13.5px] font-medium text-[#1D1D1F] placeholder:text-[#9CA3AF] placeholder:font-normal focus:outline-none"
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
                  id="create-skill-slug"
                  type="text"
                  aria-label="技能代码标识"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''));
                  }}
                  placeholder="health_cert_hard_guard"
                  className="w-[150px] sm:w-[180px] h-full bg-transparent font-mono text-[12px] text-[#3A3A3C] placeholder:text-[#9CA3AF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopySlug}
                  disabled={!effectiveSlug}
                  aria-label="复制技能代码标识"
                  title={copiedSlug ? '已复制' : '复制代码标识'}
                  className="w-6 h-6 rounded-[5px] hover:bg-white disabled:opacity-40 text-[#6E6E73] hover:text-[#4F46E5] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  {copiedSlug ? (
                    <Check size={12} className="text-[#16A34A]" />
                  ) : (
                    <Copy size={12} />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* 2. Optional One-Line Summary */}
          <div>
            <label
              htmlFor="create-skill-desc"
              className="block text-[12.5px] font-semibold text-[#1D1D1F] mb-1.5"
            >
              一句话能力描述{' '}
              <span className="font-normal text-[#8E8E93]">（可选，留空自动从正文提炼）</span>
            </label>
            <input
              id="create-skill-desc"
              type="text"
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              placeholder="展示在技能列表中的精简能力摘要"
              className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white text-[13px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15"
            />
          </div>

          {/* 3. Core Rules Editor */}
          <div className="pt-3.5 border-t border-[#E5E5EA]">
            <div className="flex items-center gap-1.5 mb-2">
              <FileCode2 size={14} className="text-[#4F46E5]" />
              <label className="text-[13px] font-semibold text-[#1D1D1F]">
                SKILL.md 规则与指令正文 <span className="text-[#DC2626]">*</span>
              </label>
            </div>

            <RichPromptEditor
              value={skillPrompt}
              onChange={setSkillPrompt}
              rows={10}
              accent="indigo"
              placeholder="直接写清楚触发条件、执行判断标准、硬性红线与异常兜底策略（支持粘贴 Markdown / 富文本）..."
            />

            <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-[#8E8E93] tabular-nums">
              <span>支持沙盒热重载，创建后可随时调优重放</span>
              <span>{skillPrompt.length} 字符</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#E0E7FF] bg-[#F8F9FF] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <span className="text-[12px] text-[#6E6E73]">
            {canSubmit
              ? '创建后将自动识别分类与读写权限，可在装配助手时按需挂载'
              : '请先填写「技能名称」与「SKILL.md 规则正文」'}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmit(true)}
              className="h-8 px-3.5 rounded-full bg-white border border-[#C7D2FE] hover:border-[#4F46E5] hover:text-[#4F46E5] text-[#1D1D1F] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <FlaskConical size={12.5} />
              <span>创建并试跑</span>
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmit(false)}
              className="h-8 px-4 rounded-full bg-[#4F46E5] hover:bg-[#4338CA] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            >
              创建技能
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
