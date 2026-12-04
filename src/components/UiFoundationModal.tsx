import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Hammer,
  Loader2,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { UiFoundationConfig } from '../types';
import { DEFAULT_UI_FOUNDATION } from '../data/mockData';

interface UiFoundationModalProps {
  open: boolean;
  config: UiFoundationConfig;
  projectCount: number;
  onClose: () => void;
  onCompilePublish: (nextConfig: UiFoundationConfig) => void;
}

type LeftTab = 'prose' | 'tokens' | 'artifact';
type PreviewChannel = 'web' | 'wecom' | 'h5';
type ArtifactFormat = 'tokens-json' | 'prose-css' | 'channels';

const BODY_COLOR_PRESETS = [
  { label: '石墨黑', value: '#1D1D1F', ratio: '16.8:1' },
  { label: '深灰', value: '#2C2C2E', ratio: '13.9:1' },
  { label: '岩板黑', value: '#0F172A', ratio: '17.9:1' },
];

const LINK_COLOR_PRESETS = [
  { label: '系统蓝', value: '#007AFF', ratio: '4.5:1' },
  { label: '深海蓝', value: '#0056D2', ratio: '6.8:1' },
  { label: '商务蓝', value: '#2563EB', ratio: '5.2:1' },
  { label: '天青蓝', value: '#0284C7', ratio: '4.6:1' },
];

const BRAND_COLOR_PRESETS = [
  { label: '经典蓝', value: '#007AFF' },
  { label: '深海蓝', value: '#0056D2' },
  { label: '靛青', value: '#4F46E5' },
  { label: '墨黑', value: '#1D1D1F' },
];

function bumpPatchVersion(version: string): string {
  const match = version.match(/^v(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return 'v1.4.1';
  const [, major, minor, patch] = match;
  return `v${major}.${minor}.${Number(patch) + 1}`;
}

function buildTokensJson(cfg: UiFoundationConfig): string {
  return JSON.stringify(
    {
      schema: 'https://linggong.internal/schemas/agent-ui-foundation/v1',
      version: cfg.version,
      typography: {
        body: {
          fontSize: `${cfg.bodyFontSize}px`,
          fontWeight: cfg.bodyFontWeight,
          lineHeight: cfg.bodyLineHeight,
          color: cfg.bodyTextColor,
        },
        headings: {
          clampInChat: cfg.clampHeadings,
          maxFontSize: cfg.clampHeadings ? '15.5px' : '22px',
          fontWeight: 600,
        },
        link: {
          color: cfg.linkColor,
          underline: cfg.linkUnderline,
          bizEntityProtocol: cfg.enableBizEntityLinks ? 'linggong://' : null,
        },
      },
      markdownTable: {
        headerStyle: cfg.tableHeaderStyle,
        numericTabularAlignment: cfg.tableTabularNums,
        horizontalScrollOverflow: cfg.tableAutoScroll,
      },
      semanticColors: {
        brandPrimary: cfg.brandColor,
        success: cfg.successColor,
        warning: cfg.warningColor,
        danger: cfg.dangerColor,
      },
      surface: {
        cardRadius: `${cfg.cardRadius}px`,
        innerControlRadius: `${Math.max(6, cfg.cardRadius - 6)}px`,
        density: cfg.density,
      },
      guardrails: {
        maxCardActions: cfg.maxCardActions,
        enforceHighRiskConfirm: cfg.enforceHighRiskConfirm,
        stripRawHtml: cfg.stripRawHtml,
        askUserCollapseAfterSubmit: cfg.askUserCollapseAfterSubmit,
      },
      conversationalPrimitives: {
        suggestedReplies: {
          layout: cfg.suggestedRepliesLayout,
          maxCount: cfg.suggestedRepliesMaxCount,
        },
      },
    },
    null,
    2
  );
}

function buildProseCss(cfg: UiFoundationConfig): string {
  return `/* Compiled Agent UI Foundation (${cfg.version}) — Auto-inherited by all Agents */
:root {
  --agent-body-size: ${cfg.bodyFontSize}px;
  --agent-body-weight: ${cfg.bodyFontWeight};
  --agent-body-leading: ${cfg.bodyLineHeight};
  --agent-body-color: ${cfg.bodyTextColor};
  --agent-link-color: ${cfg.linkColor};
  --agent-brand-primary: ${cfg.brandColor};
  --agent-semantic-success: ${cfg.successColor};
  --agent-semantic-warning: ${cfg.warningColor};
  --agent-semantic-danger: ${cfg.dangerColor};
  --agent-card-radius: ${cfg.cardRadius}px;
  --agent-card-padding: ${cfg.density === 'compact' ? '12px' : '16px'};
}

.agent-prose {
  font-size: var(--agent-body-size);
  font-weight: var(--agent-body-weight);
  line-height: var(--agent-body-leading);
  color: var(--agent-body-color);
}

.agent-prose h1,
.agent-prose h2,
.agent-prose h3 {
  font-size: ${cfg.clampHeadings ? '15.5px' : '20px'};
  font-weight: 600;
  letter-spacing: -0.015em;
}

.agent-prose a {
  color: var(--agent-link-color);
  font-weight: 500;
  text-decoration: ${cfg.linkUnderline === 'always' ? 'underline' : 'none'};
}

.agent-prose table th {
  background: ${cfg.tableHeaderStyle === 'tinted' ? '#F5F5F7' : 'transparent'};
  font-size: 12px;
  color: #6E6E73;
}

.agent-prose table td[data-numeric="true"] {
  font-variant-numeric: ${cfg.tableTabularNums ? 'tabular-nums' : 'normal'};
  text-align: ${cfg.tableTabularNums ? 'right' : 'left'};
}`;
}

function buildChannelMapText(cfg: UiFoundationConfig): string {
  return JSON.stringify(
    {
      sourceVersion: cfg.version,
      adapters: {
        webConsole: {
          renderer: 'React AgentMessageRenderer v2',
          markdownTable: cfg.tableAutoScroll ? 'ScrollableTable' : 'FluidTable',
          bizLinks: cfg.enableBizEntityLinks ? 'SideDrawerPreview' : 'PlainLink',
          density: cfg.density,
        },
        wecomGroup: {
          renderer: 'WeCom Interactive TemplateCard',
          maxButtons: Math.min(cfg.maxCardActions, 2),
          markdownTable: 'KeyValueHorizontalList',
          highRiskConfirm: cfg.enforceHighRiskConfirm ? 'SecondaryDialog' : 'DirectSubmit',
        },
        wechatH5: {
          renderer: 'WeChat TemplateMsg + H5 Landing Sheet',
          cardRadius: `${Math.min(cfg.cardRadius, 14)}px`,
          touchTargetMin: '44px',
          stripRawHtml: cfg.stripRawHtml,
        },
      },
    },
    null,
    2
  );
}

const COMPILE_STEPS = [
  '校验 Design Tokens 与 WCAG AA 文字对比度',
  '编译 AI 对话富文本排版表（Markdown Prose）',
  '生成多端渠道映射（Web / 企微卡片 / 微信 H5）',
  '下发底座产物至全平台助手（无需修改业务代码）',
];

export const UiFoundationModal: React.FC<UiFoundationModalProps> = ({
  open,
  config,
  projectCount,
  onClose,
  onCompilePublish,
}) => {
  const [draft, setDraft] = useState<UiFoundationConfig>(config);
  const [leftTab, setLeftTab] = useState<LeftTab>('prose');
  const [previewChannel, setPreviewChannel] = useState<PreviewChannel>('web');
  const [artifactFormat, setArtifactFormat] = useState<ArtifactFormat>('tokens-json');
  const [copiedArtifact, setCopiedArtifact] = useState(false);
  const [copiedOrderId, setCopiedOrderId] = useState(false);
  const [drawerNotice, setDrawerNotice] = useState<string | null>(null);
  const [previewConfirmed, setPreviewConfirmed] = useState(false);

  // Compilation state
  const [compiling, setCompiling] = useState(false);
  const [compileStepIndex, setCompileStepIndex] = useState(-1);
  const [compiledBanner, setCompiledBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(config);
    setCompiling(false);
    setCompileStepIndex(-1);
    setCompiledBanner(null);
    setPreviewConfirmed(false);
    setDrawerNotice(null);
  }, [open, config]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !compiling) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, compiling, onClose]);

  const hasChanges = useMemo(() => {
    const keys: Array<keyof UiFoundationConfig> = [
      'bodyFontSize',
      'bodyFontWeight',
      'bodyLineHeight',
      'bodyTextColor',
      'clampHeadings',
      'linkColor',
      'linkUnderline',
      'enableBizEntityLinks',
      'tableHeaderStyle',
      'tableTabularNums',
      'tableAutoScroll',
      'brandColor',
      'cardRadius',
      'density',
      'maxCardActions',
      'enforceHighRiskConfirm',
      'stripRawHtml',
      'askUserCollapseAfterSubmit',
      'suggestedRepliesLayout',
      'suggestedRepliesMaxCount',
    ];
    return keys.some((k) => draft[k] !== config[k]);
  }, [draft, config]);

  const artifactOutput = useMemo(() => {
    if (artifactFormat === 'tokens-json') return buildTokensJson(draft);
    if (artifactFormat === 'prose-css') return buildProseCss(draft);
    return buildChannelMapText(draft);
  }, [draft, artifactFormat]);

  if (!open) return null;

  const updateDraft = <K extends keyof UiFoundationConfig>(
    key: K,
    value: UiFoundationConfig[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setCompiledBanner(null);
  };

  const handleResetDefaults = () => {
    setDraft({
      ...DEFAULT_UI_FOUNDATION,
      version: draft.version,
      updatedAt: draft.updatedAt,
    });
    setCompiledBanner(null);
  };

  const handleCopyArtifact = () => {
    navigator.clipboard?.writeText(artifactOutput).catch(() => {});
    setCopiedArtifact(true);
    window.setTimeout(() => setCopiedArtifact(false), 1600);
  };

  const handleCompileAndPublish = () => {
    if (compiling) return;
    setCompiling(true);
    setCompiledBanner(null);
    setCompileStepIndex(0);

    window.setTimeout(() => setCompileStepIndex(1), 280);
    window.setTimeout(() => setCompileStepIndex(2), 580);
    window.setTimeout(() => setCompileStepIndex(3), 880);
    window.setTimeout(() => {
      const nextVersion = bumpPatchVersion(config.version);
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const published: UiFoundationConfig = {
        ...draft,
        version: nextVersion,
        updatedAt: `今天 ${hh}:${mm}`,
      };
      setDraft(published);
      setCompiling(false);
      setCompileStepIndex(COMPILE_STEPS.length);
      setCompiledBanner(
        `底座 ${nextVersion} 编译通过，已热下发至全部 ${projectCount} 个助手（Web / 企微 / H5 同步生效）`
      );
      onCompilePublish(published);
    }, 1220);
  };

  const previewCardPadding = draft.density === 'compact' ? '12px' : '16px';
  const innerControlRadius = `${Math.max(6, draft.cardRadius - 6)}px`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/30 backdrop-blur-[4px] flex items-center justify-center p-4 sm:p-6"
      onClick={() => {
        if (!compiling) onClose();
      }}
    >
      <div
        className="w-full max-w-[1080px] h-[86vh] max-h-[820px] rounded-[20px] bg-white shadow-[0_24px_64px_rgba(0,0,0,0.2)] border border-black/[0.06] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="px-6 py-4 border-b border-[#E5E5EA] bg-[#FBFBFD] flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F] truncate">
              全局内置 UI 底座设定与编译
            </h2>
            <p className="mt-0.5 text-[12px] text-[#6E6E73] truncate tabular-nums">
              设计 / 平台管理员权限 · 当前生效 {config.version}（{config.updatedAt}）· 编译发布后全平台助手自动继承
              {hasChanges && (
                <span className="text-[#D97706] font-medium"> · 有未编译修改</span>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetDefaults}
              disabled={compiling}
              className="h-8 px-3 rounded-[8px] text-[12.5px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-[#F2F2F7] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              <RotateCcw size={13} />
              <span>恢复默认</span>
            </button>
            <button
              type="button"
              onClick={handleCompileAndPublish}
              disabled={compiling}
              className="h-8 px-4 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-70 whitespace-nowrap shrink-0"
            >
              {compiling ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>正在编译底座...</span>
                </>
              ) : (
                <>
                  <Hammer size={13} />
                  <span>编译并发布全平台</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!compiling) onClose();
              }}
              aria-label="关闭底座设定弹窗"
              className="w-8 h-8 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#6E6E73] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Main 2-Column Split */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5EA]">
          {/* Left Column: Designer Controls & Compiled Artifact */}
          <div className="lg:col-span-5 flex flex-col min-h-0 bg-white">
            {/* Segmented Tab Switcher */}
            <div className="px-5 py-3 border-b border-[#F2F2F7] shrink-0">
              <div className="grid grid-cols-3 gap-1 p-1 rounded-[10px] bg-[#F2F2F7]">
                {(
                  [
                    { id: 'prose', label: '对话排版' },
                    { id: 'tokens', label: '视觉与红线' },
                    { id: 'artifact', label: '编译产物' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeftTab(tab.id)}
                    className={`py-1.5 rounded-[7px] text-[12.5px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                      leftTab === tab.id
                        ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Tab Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
              {leftTab === 'prose' && (
                <>
                  {/* Section 1: Body Typography */}
                  <section className="space-y-3.5">
                    <div>
                      <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                        AI 正文排版（Markdown Prose）
                      </h3>
                      <p className="text-[12px] text-[#8E8E93] mt-0.5">
                        控制所有助手自然语言回复的基础可读性，开发者无需在 Prompt 中约定格式
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                          正文字号
                        </label>
                        <div className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                          {([13, 14, 15] as const).map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => updateDraft('bodyFontSize', sz)}
                              className={`py-1 rounded-[6px] text-[12px] tabular-nums transition-all cursor-pointer ${
                                draft.bodyFontSize === sz
                                  ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                              }`}
                            >
                              {sz}px
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                          正文字重
                        </label>
                        <div className="grid grid-cols-2 gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                          {(
                            [
                              { val: 400, label: '400 常规' },
                              { val: 500, label: '500 中等' },
                            ] as const
                          ).map((item) => (
                            <button
                              key={item.val}
                              type="button"
                              onClick={() => updateDraft('bodyFontWeight', item.val)}
                              className={`py-1 rounded-[6px] text-[12px] tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                                draft.bodyFontWeight === item.val
                                  ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                              }`}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                        段落行高
                      </label>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                        {(
                          [
                            { val: 1.55, label: '1.55 紧凑' },
                            { val: 1.65, label: '1.65 标准' },
                            { val: 1.75, label: '1.75 宽松' },
                          ] as const
                        ).map((item) => (
                          <button
                            key={item.val}
                            type="button"
                            onClick={() => updateDraft('bodyLineHeight', item.val)}
                            className={`py-1 rounded-[6px] text-[12px] tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                              draft.bodyLineHeight === item.val
                                ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                        正文字色（均满足 WCAG AAA）
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {BODY_COLOR_PRESETS.map((preset) => {
                          const active = draft.bodyTextColor === preset.value;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() => updateDraft('bodyTextColor', preset.value)}
                              className={`px-2.5 py-2 rounded-[9px] border text-left transition-all cursor-pointer ${
                                active
                                  ? 'border-[#007AFF] bg-[#F4F9FF]'
                                  : 'border-[#E5E5EA] hover:border-[#C7C7CC] bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                                  style={{ backgroundColor: preset.value }}
                                />
                                <span className="text-[12px] font-semibold text-[#1D1D1F] truncate">
                                  {preset.label}
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] font-mono text-[#8E8E93] tabular-nums">
                                {preset.value} · {preset.ratio}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </section>

                  {/* Section 2: Links & Headings */}
                  <section className="pt-5 border-t border-[#F2F2F7] space-y-3.5">
                    <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                      链接标蓝与标题约束
                    </h3>

                    <div>
                      <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                        链接强调色
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {LINK_COLOR_PRESETS.map((preset) => {
                          const active = draft.linkColor === preset.value;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() => updateDraft('linkColor', preset.value)}
                              className={`px-2.5 py-2 rounded-[9px] border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                active
                                  ? 'border-[#007AFF] bg-[#F4F9FF]'
                                  : 'border-[#E5E5EA] hover:border-[#C7C7CC] bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3.5 h-3.5 rounded-full shrink-0"
                                  style={{ backgroundColor: preset.value }}
                                />
                                <span className="text-[12px] font-semibold text-[#1D1D1F] truncate">
                                  {preset.label}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-[#8E8E93] tabular-nums shrink-0">
                                {preset.value}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[12.5px] text-[#3A3A3C]">链接下划线策略</span>
                      <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                        {(
                          [
                            { id: 'hover', label: '悬停显示' },
                            { id: 'always', label: '始终显示' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('linkUnderline', opt.id)}
                            className={`px-2.5 py-1 rounded-[6px] text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                              draft.linkUnderline === opt.id
                                ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <ToggleRow
                      label="强制降级 # / ## 超大标题"
                      desc="将模型输出的 H1/H2 统一收口为 15.5px Semibold，避免聊天气泡版式失衡"
                      checked={draft.clampHeadings}
                      onChange={(v) => updateDraft('clampHeadings', v)}
                    />
                    <ToggleRow
                      label="单号自动转为内部协议链接"
                      desc="识别 WO-/PAY- 工单号并支持点击侧滑查看详情或一键复制"
                      checked={draft.enableBizEntityLinks}
                      onChange={(v) => updateDraft('enableBizEntityLinks', v)}
                    />
                  </section>

                  {/* Section 3: Markdown Table */}
                  <section className="pt-5 border-t border-[#F2F2F7] space-y-3.5">
                    <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                      Markdown 轻量表格样式
                    </h3>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[12.5px] text-[#3A3A3C]">表头背景风格</span>
                      <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                        {(
                          [
                            { id: 'tinted', label: '浅灰底 #F5F5F7' },
                            { id: 'minimal', label: '极简底线' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('tableHeaderStyle', opt.id)}
                            className={`px-2.5 py-1 rounded-[6px] text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                              draft.tableHeaderStyle === opt.id
                                ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <ToggleRow
                      label="数值与金额列自动等宽右对齐"
                      desc="对时薪、人数、预算与履约率列强制启用 tabular-nums 右对齐"
                      checked={draft.tableTabularNums}
                      onChange={(v) => updateDraft('tableTabularNums', v)}
                    />
                    <ToggleRow
                      label="窄屏自动横向滚动保护"
                      desc="宽表格自动嵌套圆角滚动容器，防止撑破侧栏或企微气泡"
                      checked={draft.tableAutoScroll}
                      onChange={(v) => updateDraft('tableAutoScroll', v)}
                    />
                  </section>
                </>
              )}

              {leftTab === 'tokens' && (
                <>
                  {/* Brand & Semantic Tokens */}
                  <section className="space-y-3.5">
                    <div>
                      <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                        品牌主色与语义色板
                      </h3>
                      <p className="text-[12px] text-[#8E8E93] mt-0.5">
                        助手只传语义值（success / warning / danger），色值映射由设计师统一锁定
                      </p>
                    </div>

                    <div>
                      <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                        主操作品牌色（Primary CTA）
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {BRAND_COLOR_PRESETS.map((preset) => {
                          const active = draft.brandColor === preset.value;
                          return (
                            <button
                              key={preset.value}
                              type="button"
                              onClick={() => updateDraft('brandColor', preset.value)}
                              className={`px-2.5 py-2 rounded-[9px] border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                active
                                  ? 'border-[#007AFF] bg-[#F4F9FF]'
                                  : 'border-[#E5E5EA] hover:border-[#C7C7CC] bg-white'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3.5 h-3.5 rounded-full shrink-0"
                                  style={{ backgroundColor: preset.value }}
                                />
                                <span className="text-[12px] font-semibold text-[#1D1D1F] truncate">
                                  {preset.label}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-[#8E8E93]">
                                {preset.value}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-[10px] border border-[#E5E5EA] divide-y divide-[#F2F2F7] bg-[#FAFAFC]">
                      {[
                        {
                          token: 'semantic.success',
                          label: '履约正常 / 资质有效',
                          color: draft.successColor,
                        },
                        {
                          token: 'semantic.warning',
                          label: '健康证临期 / 距离预警',
                          color: draft.warningColor,
                        },
                        {
                          token: 'semantic.danger',
                          label: '资金高风险 / 越权拦截',
                          color: draft.dangerColor,
                        },
                      ].map((row) => (
                        <div
                          key={row.token}
                          className="px-3 py-2 flex items-center justify-between gap-2 text-[12px]"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3 h-3 rounded-[4px] shrink-0"
                              style={{ backgroundColor: row.color }}
                            />
                            <span className="font-medium text-[#1D1D1F] truncate">
                              {row.label}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-[#8E8E93] shrink-0">
                            {row.color} · AA
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Container Radius & Density */}
                  <section className="pt-5 border-t border-[#F2F2F7] space-y-3.5">
                    <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                      卡片圆角与信息密度
                    </h3>

                    <div>
                      <label className="block text-[12px] font-medium text-[#6E6E73] mb-1.5">
                        外卡片圆角（内控件自动按 r_inner 联动）
                      </label>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                        {(
                          [
                            { val: 10, label: '10px 利落' },
                            { val: 14, label: '14px 标准' },
                            { val: 18, label: '18px 柔和' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => updateDraft('cardRadius', opt.val)}
                            className={`py-1 rounded-[6px] text-[12px] tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                              draft.cardRadius === opt.val
                                ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[12.5px] text-[#3A3A3C]">卡片内边距密度</span>
                      <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                        {(
                          [
                            { id: 'comfortable', label: '标准 16px' },
                            { id: 'compact', label: '紧凑 12px' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => updateDraft('density', opt.id)}
                            className={`px-2.5 py-1 rounded-[6px] text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                              draft.density === opt.id
                                ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Guardrails */}
                  <section className="pt-5 border-t border-[#F2F2F7] space-y-3.5">
                    <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                      交互与安全红线（前端强制兜底）
                    </h3>

                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[12.5px] text-[#3A3A3C]">单卡片操作按钮上限</span>
                      <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                        {([2, 3] as const).map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => updateDraft('maxCardActions', cnt)}
                            className={`px-2.5 py-1 rounded-[6px] text-[12px] tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                              draft.maxCardActions === cnt
                                ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                            }`}
                          >
                            最多 {cnt} 个
                          </button>
                        ))}
                      </div>
                    </div>

                    <ToggleRow
                      label="高风险操作强制二次确认锁死"
                      desc="命中资金/发薪风险态时锁定主按钮，确认提交后自动置灰防重"
                      checked={draft.enforceHighRiskConfirm}
                      onChange={(v) => updateDraft('enforceHighRiskConfirm', v)}
                    />
                    <ToggleRow
                      label="过滤模型误吐的 raw HTML / CSS"
                      desc="渲染层严格转义非标准标签，防止样式污染与 XSS 注入"
                      checked={draft.stripRawHtml}
                      onChange={(v) => updateDraft('stripRawHtml', v)}
                    />
                    <ToggleRow
                      label="Ask User 澄清卡提交后自动折叠"
                      desc="用户完成单选/多选确认后收口为一行已选摘要，保持长对话清爽"
                      checked={draft.askUserCollapseAfterSubmit}
                      onChange={(v) => updateDraft('askUserCollapseAfterSubmit', v)}
                    />

                    <div className="pt-2 border-t border-[#F2F2F7] space-y-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[#3A3A3C]">猜你想问排列方式</span>
                        <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                          {(
                            [
                              { id: 'vertical', label: '纵向列表' },
                              { id: 'horizontal', label: '横向折行' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateDraft('suggestedRepliesLayout', opt.id)}
                              className={`px-2.5 py-1 rounded-[6px] text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                                draft.suggestedRepliesLayout === opt.id
                                  ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[12.5px] text-[#3A3A3C]">猜你想问条数上限</span>
                        <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                          {([3, 4] as const).map((cnt) => (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => updateDraft('suggestedRepliesMaxCount', cnt)}
                              className={`px-2.5 py-1 rounded-[6px] text-[12px] tabular-nums transition-all cursor-pointer whitespace-nowrap ${
                                draft.suggestedRepliesMaxCount === cnt
                                  ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                                  : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                              }`}
                            >
                              最多 {cnt} 条
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>
                </>
              )}

              {leftTab === 'artifact' && (
                <section className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                      {(
                        [
                          { id: 'tokens-json', label: 'tokens.json' },
                          { id: 'prose-css', label: 'prose-theme.css' },
                          { id: 'channels', label: '多端映射' },
                        ] as const
                      ).map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => setArtifactFormat(fmt.id)}
                          className={`px-2.5 py-1 rounded-[6px] text-[11.5px] font-mono transition-all cursor-pointer whitespace-nowrap ${
                            artifactFormat === fmt.id
                              ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                              : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                          }`}
                        >
                          {fmt.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyArtifact}
                      className="h-7 px-2.5 rounded-[7px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedArtifact ? (
                        <>
                          <Check size={12} className="text-[#16A34A]" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[12px] text-[#6E6E73]">
                    下方产物由当前底座设定实时生成，点击右上角「编译并发布全平台」后自动打包下发至渲染引擎。
                  </p>

                  <pre className="p-3.5 rounded-[12px] border border-[#E5E5EA] bg-[#F8F8FA] text-[11.5px] leading-relaxed font-mono text-[#1D1D1F] overflow-x-auto max-h-[460px]">
                    {artifactOutput}
                  </pre>
                </section>
              )}
            </div>
          </div>

          {/* Right Column: Live Multi-Channel Preview & Compilation Feedback */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-[#F6F6F8]">
            {/* Preview Toolbar */}
            <div className="px-5 py-3 border-b border-[#E5E5EA] bg-white/80 backdrop-blur-sm flex items-center justify-between gap-3 shrink-0">
              <div className="text-[12.5px] font-semibold text-[#1D1D1F]">
                实时渲染预览
              </div>

              <div className="inline-flex gap-1 p-1 rounded-[8px] bg-[#F2F2F7]">
                {(
                  [
                    { id: 'web', label: 'Web 工作台' },
                    { id: 'wecom', label: '企微卡片' },
                    { id: 'h5', label: '微信 H5' },
                  ] as const
                ).map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setPreviewChannel(ch.id)}
                    className={`px-2.5 py-1 rounded-[6px] text-[12px] transition-all cursor-pointer whitespace-nowrap ${
                      previewChannel === ch.id
                        ? 'bg-white text-[#1D1D1F] font-semibold shadow-xs'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Preview Canvas */}
            <div className="flex-1 overflow-y-auto p-5 flex flex-col items-center">
              {/* Compilation Progress / Success Strip */}
              {(compiling || compiledBanner) && (
                <div className="w-full max-w-[560px] mb-4 rounded-[12px] border border-[#E5E5EA] bg-white px-4 py-3">
                  {compiling ? (
                    <div className="space-y-1.5">
                      {COMPILE_STEPS.map((label, idx) => {
                        const done = compileStepIndex > idx;
                        const active = compileStepIndex === idx;
                        return (
                          <div
                            key={label}
                            className="flex items-center gap-2 text-[12px]"
                          >
                            {done ? (
                              <CheckCircle2
                                size={13}
                                className="text-[#16A34A] shrink-0"
                              />
                            ) : active ? (
                              <Loader2
                                size={13}
                                className="text-[#007AFF] animate-spin shrink-0"
                              />
                            ) : (
                              <span className="w-3.5 h-3.5 inline-flex items-center justify-center text-[#C7C7CC] shrink-0">
                                ·
                              </span>
                            )}
                            <span
                              className={
                                done
                                  ? 'text-[#1D1D1F] font-medium'
                                  : active
                                  ? 'text-[#007AFF] font-medium'
                                  : 'text-[#8E8E93]'
                              }
                            >
                              {label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-[12.5px] text-[#16A34A] font-medium">
                      <CheckCircle2 size={15} className="shrink-0" />
                      <span>{compiledBanner}</span>
                    </div>
                  )}
                </div>
              )}

              {/* Simulated Channel Frame */}
              <div
                className={`w-full transition-all ${
                  previewChannel === 'h5'
                    ? 'max-w-[375px]'
                    : previewChannel === 'wecom'
                    ? 'max-w-[440px]'
                    : 'max-w-[560px]'
                }`}
              >
                <div className="mb-2 flex items-center justify-between text-[11.5px] text-[#8E8E93] px-1">
                  <span>
                    {previewChannel === 'web'
                      ? 'Web 对话流 · 灵工全链路调度大脑'
                      : previewChannel === 'wecom'
                      ? '企微门店群 · 自动降级为原生交互卡片'
                      : '微信服务号 H5 · 移动端自适应触控密度'}
                  </span>
                  <span className="font-mono tabular-nums">
                    {draft.bodyFontSize}px · {draft.bodyFontWeight} · r={draft.cardRadius}px
                  </span>
                </div>

                {/* AI Reply Bubble */}
                <div
                  className="bg-white border border-[#E5E5EA] space-y-3.5 transition-all"
                  style={{
                    borderRadius: `${draft.cardRadius}px`,
                    padding: previewCardPadding,
                  }}
                >
                  {/* Simulated Markdown H1 (shows clampHeadings effect live!) */}
                  <div
                    className="font-semibold tracking-[-0.015em] text-[#1D1D1F] transition-all"
                    style={{
                      fontSize: draft.clampHeadings ? '15.5px' : '21px',
                      lineHeight: 1.35,
                    }}
                  >
                    陆家嘴门店明日早班排班与发薪预核摘要
                  </div>

                  {/* Body Prose with inline order ID & clickable blue link */}
                  <p
                    className="transition-all"
                    style={{
                      fontSize: `${draft.bodyFontSize}px`,
                      fontWeight: draft.bodyFontWeight,
                      lineHeight: draft.bodyLineHeight,
                      color: draft.bodyTextColor,
                    }}
                  >
                    已完成用工单{' '}
                    {draft.enableBizEntityLinks ? (
                      <button
                        type="button"
                        onClick={() => {
                          setCopiedOrderId(true);
                          setDrawerNotice('已触发内部协议 linggong://order/WO-2026-88421（侧滑详情）');
                          window.setTimeout(() => setCopiedOrderId(false), 1600);
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-[#F2F2F7] hover:bg-[#E5E5EA] font-mono text-[12px] cursor-pointer align-baseline transition-colors"
                        style={{ color: draft.linkColor }}
                      >
                        <span>WO-2026-88421</span>
                        {copiedOrderId && <Check size={10} className="text-[#16A34A]" />}
                      </button>
                    ) : (
                      <code className="px-1.5 py-0.5 rounded-[5px] bg-[#F2F2F7] font-mono text-[12px] text-[#3A3A3C]">
                        WO-2026-88421
                      </code>
                    )}{' '}
                    的私有池初筛，共匹配 <strong className="font-semibold">5 位高履约灵工</strong>
                    ，企业可用余额校验通过。更多班次明细可点击{' '}
                    <button
                      type="button"
                      onClick={() =>
                        setDrawerNotice('已校验白名单域名，正在打开门店排班看板')
                      }
                      className={`inline-flex items-center gap-0.5 font-medium cursor-pointer transition-colors ${
                        draft.linkUnderline === 'always'
                          ? 'underline underline-offset-2'
                          : 'hover:underline underline-offset-2'
                      }`}
                      style={{ color: draft.linkColor }}
                    >
                      <span>查看门店排班详情</span>
                      <ExternalLink size={11} className="shrink-0" />
                    </button>
                    。
                  </p>

                  {drawerNotice && (
                    <div className="px-3 py-1.5 rounded-[8px] bg-[#F4F9FF] border border-[#007AFF]/20 text-[11.5px] text-[#007AFF] flex items-center justify-between gap-2">
                      <span>{drawerNotice}</span>
                      <button
                        type="button"
                        onClick={() => setDrawerNotice(null)}
                        className="text-[#6E6E73] hover:text-[#1D1D1F] cursor-pointer"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  )}

                  {/* Markdown Lightweight Table Preview */}
                  <div
                    className={`border border-[#E5E5EA] ${
                      draft.tableAutoScroll ? 'overflow-x-auto' : 'overflow-hidden'
                    }`}
                    style={{ borderRadius: innerControlRadius }}
                  >
                    <table className="w-full border-collapse text-[12.5px]">
                      <thead>
                        <tr
                          className={`border-b border-[#E5E5EA] text-[#6E6E73] ${
                            draft.tableHeaderStyle === 'tinted'
                              ? 'bg-[#F5F5F7]'
                              : 'bg-white'
                          }`}
                        >
                          <th className="text-left font-medium px-3 py-2 whitespace-nowrap">
                            班次时段
                          </th>
                          <th
                            className={`font-medium px-3 py-2 whitespace-nowrap ${
                              draft.tableTabularNums ? 'text-right' : 'text-left'
                            }`}
                          >
                            缺口人数
                          </th>
                          <th
                            className={`font-medium px-3 py-2 whitespace-nowrap ${
                              draft.tableTabularNums ? 'text-right' : 'text-left'
                            }`}
                          >
                            时薪标准
                          </th>
                          <th
                            className={`font-medium px-3 py-2 whitespace-nowrap ${
                              draft.tableTabularNums ? 'text-right' : 'text-left'
                            }`}
                          >
                            预估预算
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F2F2F7] text-[#1D1D1F]">
                        {[
                          {
                            shift: '早班 06:30–14:30',
                            count: '5 人',
                            rate: '¥28.00/h',
                            budget: '¥1,120.00',
                          },
                          {
                            shift: '晚班 17:00–22:30',
                            count: '3 人',
                            rate: '¥30.00/h',
                            budget: '¥495.00',
                          },
                        ].map((row) => (
                          <tr key={row.shift}>
                            <td className="px-3 py-2 whitespace-nowrap">{row.shift}</td>
                            <td
                              className={`px-3 py-2 whitespace-nowrap ${
                                draft.tableTabularNums
                                  ? 'text-right tabular-nums'
                                  : 'text-left'
                              }`}
                            >
                              {row.count}
                            </td>
                            <td
                              className={`px-3 py-2 whitespace-nowrap ${
                                draft.tableTabularNums
                                  ? 'text-right tabular-nums'
                                  : 'text-left'
                              }`}
                            >
                              {row.rate}
                            </td>
                            <td
                              className={`px-3 py-2 font-medium whitespace-nowrap ${
                                draft.tableTabularNums
                                  ? 'text-right tabular-nums'
                                  : 'text-left'
                              }`}
                            >
                              {row.budget}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Subtle Rule Quote (clean hairline, no thick left bar) */}
                  <div
                    className="px-3 py-2 bg-[#F8F8FA] border border-[#ECECEF] text-[12px] text-[#6E6E73]"
                    style={{ borderRadius: innerControlRadius }}
                  >
                    规则依据：已自动过滤通勤 &gt;8km 及健康证 7 天内过期候选人，命中{' '}
                    <span
                      className="font-medium"
                      style={{ color: draft.warningColor }}
                    >
                      1 笔异常考勤需人工核验
                    </span>
                    。
                  </div>

                  {/* Embedded Interactive Guardrail Card Preview */}
                  <div
                    className="border border-[#E5E5EA] bg-[#FBFBFD]"
                    style={{
                      borderRadius: innerControlRadius,
                      padding: draft.density === 'compact' ? '10px 12px' : '12px 14px',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#1D1D1F] truncate">
                          批量发薪审批确认 · PAY-2026-112201
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#6E6E73] tabular-nums">
                          实发总额 ¥12,480.00 ·{' '}
                          <span
                            className="font-medium"
                            style={{ color: draft.dangerColor }}
                          >
                            高风险写操作
                          </span>
                        </div>
                      </div>
                      <ShieldCheck
                        size={16}
                        style={{ color: draft.dangerColor }}
                        className="shrink-0"
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                      {draft.maxCardActions >= 3 && (
                        <button
                          type="button"
                          onClick={() => setPreviewConfirmed(false)}
                          className="h-7 px-3 border border-[#E5E5EA] bg-white hover:bg-[#F2F2F7] text-[#6E6E73] text-[12px] font-medium cursor-pointer whitespace-nowrap"
                          style={{ borderRadius: innerControlRadius }}
                        >
                          导出明细
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPreviewConfirmed(false)}
                        className="h-7 px-3 bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-semibold cursor-pointer whitespace-nowrap"
                        style={{ borderRadius: innerControlRadius }}
                      >
                        驳回核查
                      </button>
                      <button
                        type="button"
                        disabled={previewConfirmed && draft.enforceHighRiskConfirm}
                        onClick={() => setPreviewConfirmed(true)}
                        className="h-7 px-3.5 text-white text-[12px] font-semibold cursor-pointer disabled:opacity-55 transition-opacity whitespace-nowrap"
                        style={{
                          backgroundColor:
                            previewConfirmed && draft.enforceHighRiskConfirm
                              ? draft.successColor
                              : draft.brandColor,
                          borderRadius: innerControlRadius,
                        }}
                      >
                        {previewConfirmed && draft.enforceHighRiskConfirm
                          ? '已二次确认锁定'
                          : '确认发薪'}
                      </button>
                    </div>
                  </div>

                  {/* Live Suggested Replies Preview */}
                  <div className="pt-2.5 border-t border-[#F2F2F7] space-y-1.5">
                    <div className="text-[11px] font-medium text-[#8E8E93]">猜你想问</div>
                    <div
                      className={
                        draft.suggestedRepliesLayout === 'horizontal'
                          ? 'flex flex-wrap gap-1.5'
                          : 'flex flex-col items-start gap-1.5'
                      }
                    >
                      {[
                        '为 WO-2026-88421 筛选 Top 5 候选灵工',
                        '查看昨日早班考勤异常明细',
                        '启动静安店晚班 5km 秒级补位',
                        '导出本周灵工结算财税试算表',
                      ]
                        .slice(0, draft.suggestedRepliesMaxCount)
                        .map((item) => (
                          <span
                            key={item}
                            className="px-2.5 py-1 border border-[#E5E5EA] bg-[#F8F8FA] text-[11.5px] text-[#1D1D1F] inline-flex items-center gap-1.5"
                            style={{ borderRadius: innerControlRadius }}
                          >
                            <span>{item}</span>
                            <ArrowUpRight size={11} style={{ color: draft.linkColor }} />
                          </span>
                        ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ToggleRowProps {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, desc, checked, onChange }) => (
  <div className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <div className="text-[12.5px] font-medium text-[#1D1D1F]">{label}</div>
      <div className="text-[11.5px] text-[#8E8E93] leading-snug mt-0.5">{desc}</div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 mt-0.5 cursor-pointer ${
        checked ? 'bg-[#007AFF]' : 'bg-[#D1D1D6]'
      }`}
    >
      <span
        className={`block w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-4' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
