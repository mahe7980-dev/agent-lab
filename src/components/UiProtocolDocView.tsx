import React, { useState } from 'react';
import { Check, Copy, Hammer } from 'lucide-react';
import { UiFoundationConfig } from '../types';

interface UiProtocolDocViewProps {
  uiFoundation: UiFoundationConfig;
  isContributor: boolean;
  onOpenFoundationModal: () => void;
}

type ComponentSchemaTab =
  | 'dynamic-form'
  | 'data-table'
  | 'approval-card'
  | 'ask-user'
  | 'suggested-replies';

const COMPONENT_CONTRACTS: Record<
  ComponentSchemaTab,
  {
    label: string;
    tag: string;
    usage: string;
    inputJson: string;
    callbackJson: string;
    guardrailNote: string;
  }
> = {
  'dynamic-form': {
    label: '动态表单',
    tag: '<DynamicForm>',
    usage: '口语发单缺省要素补齐、排班参数确认等结构化输入场景，替代多轮文字追问。',
    inputJson: `{
  "component": "DynamicForm",
  "formId": "wo-2026-88421-create",
  "title": "标准化用工单要素确认（WO-2026-88421）",
  "submitLabel": "确认创建用工单并启动筛人",
  "fields": [
    { "name": "shift", "label": "岗位与班次", "type": "select", "required": true },
    { "name": "hourlyRate", "label": "时薪与资质", "type": "text", "required": true },
    { "name": "notes", "label": "到岗备注", "type": "textarea", "required": false }
  ]
}`,
    callbackJson: `{
  "event": "ui.form.submit",
  "formId": "wo-2026-88421-create",
  "idempotencyKey": "sub_9f82a10c",
  "values": {
    "shift": "餐饮传菜/理货 · 明日早班 06:30-14:30（5人）",
    "hourlyRate": "¥28/小时 · 强校验有效健康证（剩余 ≥ 7天）",
    "notes": "自备黑色防滑鞋，提前 15 分钟打卡"
  }
}`,
    guardrailNote: '必填校验拦截、提交后防重锁定及控件圆角/字号均由底座自动兜底',
  },
  'data-table': {
    label: '数据筛选表格',
    tag: '<DataTable>',
    usage: '私有池候选灵工排序筛选、多选勾选并批量触发下游 MCP（如 AI 外呼、候补锁坑）。',
    inputJson: `{
  "component": "DataTable",
  "tableId": "pool-rank-88421",
  "title": "陆家嘴门店早班候选灵工（私有池 Top 5）",
  "columns": [
    { "key": "name", "label": "姓名与标签", "align": "left" },
    { "key": "distanceKm", "label": "通勤距离", "align": "right" },
    { "key": "fulfillRate", "label": "历史履约率", "align": "right" }
  ],
  "rows": [
    { "id": "wk-1042", "name": "林敏 · 返岗熟手", "distanceKm": "1.8 km", "fulfillRate": "98.6%" }
  ],
  "actionLabel": "发起 AI 外呼并候补锁坑"
}`,
    callbackJson: `{
  "event": "ui.table.action",
  "tableId": "pool-rank-88421",
  "action": "发起 AI 外呼并候补锁坑",
  "selectedRowIds": ["wk-1042", "wk-1089"],
  "sortedBy": { "key": "distanceKm", "direction": "asc" }
}`,
    guardrailNote: '严格绑定稳定 row.id 回传（排序不漂移），数值列自动等宽右对齐与空态兜底',
  },
  'approval-card': {
    label: '审批确认卡片',
    tag: '<ApprovalCard>',
    usage: '批量发薪、临时补位激励补贴、余额冻结等高风险写操作的人机协同确认闭环。',
    inputJson: `{
  "component": "ApprovalCard",
  "requestId": "PAY-2026-112201",
  "title": "批量发薪审批单（陆家嘴门店周末班）",
  "riskLevel": "high",
  "amount": "¥12,480.00",
  "items": [
    { "label": "核验通过灵工", "value": "18 人" },
    { "label": "异常考勤待核", "value": "1 笔", "tone": "warning" }
  ]
}`,
    callbackJson: `{
  "event": "ui.approval.decision",
  "requestId": "PAY-2026-112201",
  "decision": "approved",
  "operatorSsoId": "mgr_sh_019",
  "confirmedAt": "2026-11-23T09:14:22+08:00",
  "idempotencyKey": "apr_4d10e92b"
}`,
    guardrailNote: 'riskLevel: "high" 自动触发警示态、二次确认与审批后状态永久锁定',
  },
  'ask-user': {
    label: 'Ask User 澄清卡',
    tag: '<AskUserCard>',
    usage: '实体消歧（同名工单/职位确认）与缺省条件单选/多选追问，支持差异字段高亮与自由补充。',
    inputJson: `{
  "component": "AskUserCard",
  "questionId": "ask-wo-disambiguate",
  "question": "以下哪个是要启动筛人的工单？",
  "selectionMode": "single",
  "allowOther": true,
  "options": [
    { "id": "WO-2026-88421", "title": "WO-2026-88421 餐饮传菜/理货", "subtitle": "陆家嘴店，¥28/h，缺口 5 人", "meta": "刚更新" },
    { "id": "WO-2026-88418", "title": "WO-2026-88418 烘焙后厨协助", "subtitle": "陆家嘴店，¥28/h，缺口 2 人", "meta": "昨日创建" }
  ]
}`,
    callbackJson: `{
  "event": "ui.ask_user.submit",
  "questionId": "ask-wo-disambiguate",
  "selectedIds": ["WO-2026-88421"],
  "otherText": null,
  "cancelled": false
}`,
    guardrailNote: '未选择前禁止提交，支持原地展开「其他答案」输入框，提交后自动折叠为已确认摘要',
  },
  'suggested-replies': {
    label: '猜你想问引导条',
    tag: '<SuggestedReplies>',
    usage: '在 AI 回复末尾挂载上下文强相关的追问建议，一键触发下一轮任务流转。',
    inputJson: `{
  "component": "SuggestedReplies",
  "title": "猜你想问",
  "suggestions": [
    { "id": "sg-1", "label": "从私有池筛选明日早班 Top 5 灵工", "prompt": "为 WO-2026-88421 筛选 Top 5 候选灵工" },
    { "id": "sg-2", "label": "核验周末考勤并提交批量发薪审批", "prompt": "提交 PAY-2026-112201 批量发薪审批单" },
    { "id": "sg-3", "label": "启动异常爽约 5km 秒级补位", "prompt": "处理 DSP-2026-3094 异常爽约补位" }
  ]
}`,
    callbackJson: `{
  "event": "ui.suggested_reply.click",
  "suggestionId": "sg-1",
  "prompt": "为 WO-2026-88421 筛选 Top 5 候选灵工",
  "triggerMode": "send_immediately"
}`,
    guardrailNote: '严格受全局底座条数上限（≤3~4 条）与横竖排自适应策略约束，自动附带右侧交互箭头',
  },
};

const CHANNEL_ADAPTATION_ROWS = [
  {
    element: '动态表单 <DynamicForm>',
    web: '气泡内嵌交互表单，支持即时校验与回填',
    wecom: '企微原生交互卡片（≤3 字段内嵌，超长转侧边栏）',
    h5: '微信模板消息 + 标准 H5 填报页（触控热区 ≥44px）',
  },
  {
    element: '数据筛选表格 <DataTable>',
    web: '支持列排序、多选勾选与批量动作回传',
    wecom: '自动降级为候选人摘要卡片 + 一键勾选确认页',
    h5: '移动端卡片列表（左信息 / 右关键数值等宽对齐）',
  },
  {
    element: '审批确认卡片 <ApprovalCard>',
    web: '高风险双按钮确认卡 + 审批原因输入',
    wecom: '企微原生审批模板卡片（强绑定店长 SSO 鉴权）',
    h5: '高风险二次弹窗确认 + 操作审计回执页',
  },
  {
    element: 'Ask User 澄清卡 <AskUserCard>',
    web: '气泡内嵌单/多选卡 + 原地「其他答案」输入，提交后自动折叠',
    wecom: '企微原生投票/选择模板卡片（单选一键回传）',
    h5: '底部半屏选择面板 + 自由补充输入框',
  },
  {
    element: '猜你想问引导条 <SuggestedReplies>',
    web: '底座控条数与横竖排列表，点击直接续聊',
    wecom: '企微消息底部快捷回复按钮组（最多 3 项）',
    h5: '横向滑动快捷追问胶囊（防占满首屏）',
  },
  {
    element: 'Markdown 表格与链接',
    web: '轻量滚动表格 + 工单号点击侧滑详情',
    wecom: '表格转键值对摘要行，链接走企微可信域名校验',
    h5: '横向滑动表格容器，单号支持长按/一键复制',
  },
];

export const UiProtocolDocView: React.FC<UiProtocolDocViewProps> = ({
  uiFoundation,
  isContributor,
  onOpenFoundationModal,
}) => {
  const [activeSchema, setActiveSchema] = useState<ComponentSchemaTab>('dynamic-form');
  const [copiedTarget, setCopiedTarget] = useState<'input' | 'callback' | null>(null);

  const contract = COMPONENT_CONTRACTS[activeSchema];

  const handleCopy = (kind: 'input' | 'callback', content: string) => {
    navigator.clipboard?.writeText(content).catch(() => {});
    setCopiedTarget(kind);
    window.setTimeout(() => setCopiedTarget(null), 1600);
  };

  const semanticBoundaryRows = [
    {
      intent: '正文与标题层级',
      allowed: '标准 Markdown（段落、**加粗**、# 标题、> 引用）',
      forbidden: 'raw HTML、内联 style、指定 px 字号',
      handled: `自动套用底座 ${uiFoundation.bodyFontSize}px/${uiFoundation.bodyFontWeight}、行高 ${uiFoundation.bodyLineHeight}${
        uiFoundation.clampHeadings ? ' 与 H1/H2 强制降级' : ''
      }`,
    },
    {
      intent: '链接与业务单号',
      allowed: '[文案](url) 或反引号单号 `WO-2026-88421`',
      forbidden: '手写 <a style="color:blue"> 或未备案外链',
      handled: `统一标蓝 ${uiFoundation.linkColor}（${
        uiFoundation.linkUnderline === 'hover' ? '悬停下划线' : '始终下划线'
      }）${uiFoundation.enableBizEntityLinks ? '，工单号直达详情' : ''}`,
    },
    {
      intent: '表格数据呈现',
      allowed: '只读摘要用 Markdown 表格；勾选/排序用 <DataTable>',
      forbidden: '模型手写 HTML <table> 或用空格拼凑伪表格',
      handled: `${uiFoundation.tableHeaderStyle === 'tinted' ? '浅灰表头' : '极简底线'}、${
        uiFoundation.tableTabularNums ? '数值列等宽右对齐' : '常规对齐'
      }${uiFoundation.tableAutoScroll ? '、窄屏横向滚动' : ''}`,
    },
    {
      intent: '状态与风险语义',
      allowed: 'tone: success | warning | danger，riskLevel: high',
      forbidden: '传入 #FF0000 等 Hex 色值或纯色无文案状态',
      handled: `映射 WCAG AA 语义色，按钮上限 ≤${uiFoundation.maxCardActions}${
        uiFoundation.enforceHighRiskConfirm ? '，高风险强制二次确认' : ''
      }`,
    },
  ];

  return (
    <div className="pt-6 space-y-9">
      {/* Compact Inherited Base Summary (No Redundant Token Duplication) */}
      <section className="rounded-[14px] border border-[#E5E5EA] bg-[#FBFBFD] px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-semibold text-[#1D1D1F]">
              当前继承全局底座
            </span>
            <span className="font-mono text-[12.5px] font-semibold text-[#007AFF] tabular-nums">
              {uiFoundation.version}
            </span>
            <span className="text-[12px] text-[#8E8E93] tabular-nums">
              正文 {uiFoundation.bodyFontSize}px · 链接 {uiFoundation.linkColor} · 圆角 {uiFoundation.cardRadius}px ·{' '}
              {uiFoundation.stripRawHtml ? '已过滤 raw HTML' : '常规渲染'}
            </span>
          </div>
          <p className="mt-1 text-[12.5px] text-[#6E6E73]">
            字号、字色、字重、表格与圆角已由设计/平台管理员在底座统一锁定；助手开发者仅需遵循下方数据契约，无需关注任何样式细节。
          </p>
        </div>

        {isContributor && (
          <button
            type="button"
            onClick={onOpenFoundationModal}
            className="h-8 px-3.5 rounded-full bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Hammer size={12.5} className="text-[#007AFF]" />
            <span>底座管理（设计权限）</span>
          </button>
        )}
      </section>

      {/* 01. Component Request Schema <-> Callback Payload Contract */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
              1. 标准组件入参与交互回传契约
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#6E6E73]">
              模型只需输出左侧纯业务 JSON；用户操作后，渲染器按右侧标准 Callback 结构回传至 Agent 内核触发下一步工具调用。
            </p>
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[10px] bg-[#F2F2F7] self-start sm:self-auto">
            {(
              [
                { id: 'dynamic-form', label: '动态表单' },
                { id: 'data-table', label: '数据筛选表格' },
                { id: 'approval-card', label: '审批确认卡片' },
                { id: 'ask-user', label: 'Ask User 澄清卡' },
                { id: 'suggested-replies', label: '猜你想问' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveSchema(tab.id);
                  setCopiedTarget(null);
                }}
                className={`px-3 py-1 rounded-[7px] text-[12px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                  activeSchema === tab.id
                    ? 'bg-white text-[#1D1D1F] shadow-xs font-semibold'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[14px] border border-[#E5E5EA] bg-white overflow-hidden">
          <div className="px-4 py-3 border-b border-[#F2F2F7] bg-[#FBFBFD] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[12.5px]">
            <div className="text-[#1D1D1F]">
              <span className="font-semibold">{contract.label}</span>{' '}
              <span className="font-mono text-[#6E6E73]">{contract.tag}</span>
              <span className="text-[#8E8E93] mx-2">·</span>
              <span className="text-[#6E6E73]">{contract.usage}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#E5E5EA]">
            {/* Input Schema */}
            <div className="p-4 bg-[#FAFAFC]">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-[12px] font-semibold text-[#1D1D1F]">
                  模型输出 · 组件入参 JSON（零样式字段）
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('input', contract.inputJson)}
                  className="h-7 px-2.5 rounded-[7px] bg-white border border-[#E5E5EA] hover:bg-[#F2F2F7] text-[#1D1D1F] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedTarget === 'input' ? (
                    <>
                      <Check size={12} className="text-[#16A34A]" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>复制入参</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 rounded-[10px] border border-[#E5E5EA] bg-white text-[11.5px] leading-relaxed font-mono text-[#1D1D1F] overflow-x-auto">
                {contract.inputJson}
              </pre>
            </div>

            {/* Callback Payload */}
            <div className="p-4 bg-white">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <span className="text-[12px] font-semibold text-[#1D1D1F]">
                  用户操作 · 标准 Callback 回传（含幂等键）
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('callback', contract.callbackJson)}
                  className="h-7 px-2.5 rounded-[7px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F] text-[11.5px] font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedTarget === 'callback' ? (
                    <>
                      <Check size={12} className="text-[#16A34A]" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy size={12} />
                      <span>复制回传</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3.5 rounded-[10px] border border-[#E5E5EA] bg-[#FBFBFD] text-[11.5px] leading-relaxed font-mono text-[#1D1D1F] overflow-x-auto">
                {contract.callbackJson}
              </pre>
            </div>
          </div>

          <div className="px-4 py-2.5 border-t border-[#F2F2F7] bg-[#FBFBFD] text-[12px] text-[#6E6E73]">
            底座自动兜底：{contract.guardrailNote}
          </div>
        </div>
      </section>

      {/* 02. Developer Output Boundaries (Allowed vs Forbidden) */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
            2. 业务输出边界（只传语义，禁止手写样式）
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#6E6E73]">
            明确 Skill 指令与接口返回中允许/禁止的输出约定，避免不同助手风格割裂或浪费 Prompt Token。
          </p>
        </div>

        <div className="rounded-[14px] border border-[#E5E5EA] bg-white overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[12px] font-medium text-[#6E6E73]">
                <th className="px-4 py-2.5 whitespace-nowrap">业务意图</th>
                <th className="px-4 py-2.5">推荐输出写法</th>
                <th className="px-4 py-2.5">禁止写法</th>
                <th className="px-4 py-2.5">底座自动渲染兜底</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2F7] text-[12.5px]">
              {semanticBoundaryRows.map((row) => (
                <tr key={row.intent} className="hover:bg-[#FAFAFC] transition-colors">
                  <td className="px-4 py-3 font-semibold text-[#1D1D1F] whitespace-nowrap">
                    {row.intent}
                  </td>
                  <td className="px-4 py-3 text-[#1D1D1F] font-mono text-[12px]">
                    {row.allowed}
                  </td>
                  <td className="px-4 py-3 text-[#DC2626] text-[12px]">
                    {row.forbidden}
                  </td>
                  <td className="px-4 py-3 text-[#6E6E73] leading-relaxed">
                    {row.handled}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 03. Multi-Channel Degradation Matrix */}
      <section className="space-y-3.5">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F]">
            3. 多端渠道自动降级映射
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#6E6E73]">
            同一份协议 Schema 由渠道适配器自动翻译到 Web、企微与微信 H5，开发者无需针对渠道编写多套界面。
          </p>
        </div>

        <div className="rounded-[14px] border border-[#E5E5EA] bg-white overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[680px]">
            <thead>
              <tr className="border-b border-[#E5E5EA] bg-[#F5F5F7] text-[12px] font-medium text-[#6E6E73]">
                <th className="px-4 py-2.5 whitespace-nowrap">协议组件 / 语法</th>
                <th className="px-4 py-2.5">Web 工作台</th>
                <th className="px-4 py-2.5">企微门店群</th>
                <th className="px-4 py-2.5">微信服务号 / H5</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2F2F7] text-[12.5px]">
              {CHANNEL_ADAPTATION_ROWS.map((row) => (
                <tr key={row.element} className="hover:bg-[#FAFAFC] transition-colors">
                  <td className="px-4 py-3 font-semibold text-[#1D1D1F] whitespace-nowrap">
                    {row.element}
                  </td>
                  <td className="px-4 py-3 text-[#3A3A3C] leading-relaxed">{row.web}</td>
                  <td className="px-4 py-3 text-[#3A3A3C] leading-relaxed">{row.wecom}</td>
                  <td className="px-4 py-3 text-[#3A3A3C] leading-relaxed">{row.h5}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
