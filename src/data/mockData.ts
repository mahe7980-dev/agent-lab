import {
  AccessPermissionMode,
  AgentInteractionCapabilities,
  AgentProject,
  AssetGroupKey,
  AssetItem,
  AssetOwnershipTier,
  BenchmarkEvalCase,
  BestPracticeScenario,
  ConnectorAuthConfig,
  ConnectorAuthMode,
  ConnectorGroupKey,
  ConnectorHealthCheckResult,
  ConnectorScopeGrant,
  FeedbackClusterKey,
  FeedbackItem,
  LlmProviderCredential,
  McpActionItem,
  ModelOption,
  PendingUpdateEval,
  SceneTemplate,
  SkillGroupKey,
  UiFoundationConfig,
} from '../types';

export const DEFAULT_MAX_REASONING_TURNS = 10;

export const DEFAULT_INTERACTION_CAPABILITIES: AgentInteractionCapabilities = {
  allowLongTaskWait: true,
  allowAskUser: true,
  allowSuggestNext: true,
};

export const SKILL_GROUPS: Array<{
  id: SkillGroupKey;
  label: string;
  enLabel: string;
  desc: string;
}> = [
  {
    id: 'atomic',
    label: '基础原子类',
    enLabel: 'Atomic / Utility',
    desc: '无状态确定性纯工具：日期工时计算、格式转换、规则校验',
  },
  {
    id: 'retrieval',
    label: '信息检索类',
    enLabel: 'Retrieval / Search',
    desc: '只读查询与召回：人才池检索、岗位匹配、业务知识查询',
  },
  {
    id: 'action',
    label: '外部交互与执行类',
    enLabel: 'Action / Integration',
    desc: '带外部副作用：发起外呼、占坑报名、签约与外部写操作',
  },
  {
    id: 'workflow',
    label: '复合工作流与认知类',
    enLabel: 'Workflow / Meta-Skill',
    desc: '高阶 SOP 编排：多轮追问解析、建档流程、模拟面试与润色',
  },
];

export const CONNECTOR_GROUPS: Array<{
  id: ConnectorGroupKey;
  label: string;
  enLabel: string;
  desc: string;
}> = [
  {
    id: 'biz-system',
    label: '业务系统',
    enLabel: 'ERP / Core Trade',
    desc: '核心交易工单、企业准入与候补锁坑状态机',
  },
  {
    id: 'messaging',
    label: '消息与社交',
    enLabel: 'IM / Social',
    desc: '企微、飞书群聊卡片、微信服务号与 H5 触达',
  },
  {
    id: 'voice',
    label: '语音与呼叫',
    enLabel: 'Voice / ASR',
    desc: 'AI 外呼线路、流式 ASR 转写与挂机意图回调',
  },
  {
    id: 'compliance-lbs',
    label: '签约与位置服务',
    enLabel: 'Legal / LBS',
    desc: '电子签章、财税只读查询与 LBS 地理围栏引擎',
  },
];

export const ASSET_GROUP_LABELS: Record<AssetGroupKey, string> = {
  atomic: '基础原子类',
  retrieval: '信息检索类',
  action: '外部交互与执行类',
  workflow: '复合工作流与认知类',
  'biz-system': '业务系统',
  messaging: '消息与社交',
  voice: '语音与呼叫',
  'compliance-lbs': '签约与位置服务',
};

export const ACCESS_MODE_META: Record<
  AccessPermissionMode,
  {
    shortLabel: string;
    fullLabel: string;
    policyHint: string;
  }
> = {
  read: {
    shortLabel: '只读',
    fullLabel: '只读',
    policyHint: '可自主静默调用，无需打断用户',
  },
  write: {
    shortLabel: '写入',
    fullLabel: '写入',
    policyHint: '涉及外部变更，需鉴权或人工二次确认',
  },
};

export const OWNERSHIP_TIER_LABELS: Record<AssetOwnershipTier, string> = {
  system: '平台内置',
  domain: '垂直业务',
  custom: '自定义扩展',
};

export const FEEDBACK_CLUSTERS: Array<{
  key: FeedbackClusterKey;
  label: string;
  summary: string;
}> = [
  {
    key: 'health-cert',
    label: '健康证临期未拦截',
    summary: '食品/餐饮岗位未拦住距到期不足 15 天的临期证件',
  },
  {
    key: 'commute-distance',
    label: '通勤距离计算偏差',
    summary: '仅按直线距离排序，忽略早晚班跨江与末班地铁耗时',
  },
  {
    key: 'order-parse-time',
    label: '口语发单时间解析错误',
    summary: '跨日夜班/凌晨口语表达易误判为次日下午班次',
  },
  {
    key: 'noshow-backfill',
    label: '爽约补位兜底改派',
    summary: '补位队列未剔除近期多次迟到记录的高风险灵工',
  },
];

export const INITIAL_FEEDBACK_ITEMS: FeedbackItem[] = [
  {
    id: 'FB-101',
    clusterKey: 'health-cert',
    errorTypeLabel: '健康证临期未拦截',
    sourceType: 'implicit-reassign',
    sourceLabel: '隐式兜底 · 运营后台手动改派',
    createdAt: '今天 10:18',
    triggerPrompt: '明天早班陆家嘴门店缺 3 个传菜，优先找 3km 内健康证有效的熟手',
    agentOutput:
      '已从私有池推荐 Top 3 候选人：1. 陈志强（1.8km · 履约率 98% · 健康证剩 3 天）2. 周敏（2.0km）3. 孙凯（2.4km）',
    traceSummary: [
      { step: '意图路由', detail: '命中私有池智能筛人 (skill-private-pool v2.4.1)' },
      { step: 'MCP 查询', detail: '灵工核心交易 MCP · query_private_pool(radius_km=3, cert="health")' },
      { step: '排序输出', detail: '仅校验 health_cert_valid=true，未拦截剩余 3 天临期证件' },
    ],
    mcpCallSnapshot: {
      tool: 'linggong-core.query_private_pool',
      params: { store_id: 'SH-LJZ-04', role: '传菜', radius_km: 3, min_cert_days: 1 },
    },
    humanCorrection: '运营手动改派为李明阳（2.1km · 健康证剩余 182 天），并剔除陈志强',
    targetSkillId: 'skill-private-pool',
    targetSkillName: '私有池智能筛人',
    suggestedRulePatch:
      '硬性过滤升级：餐饮/生鲜类岗位健康证距到期不足 15 天（原 7 天）强制拦截，严禁进入 Top 推荐名单与自动外呼队列。',
    status: 'pending',
  },
  {
    id: 'FB-102',
    clusterKey: 'health-cert',
    errorTypeLabel: '健康证临期未拦截',
    sourceType: 'explicit-enduser',
    sourceLabel: '显式反馈 · 店长点击「换一批」',
    createdAt: '今天 09:42',
    triggerPrompt: '帮我给静安餐饮店周五晚班排 2 个切配灵工，要求持健康证上岗',
    agentOutput:
      '候选名单第 2 顺位推荐王海涛（健康证有效期至明日 24:00），已准备发起外呼确认',
    traceSummary: [
      { step: '意图路由', detail: '命中私有池智能筛人 + AI 语音外呼档期确认' },
      { step: 'MCP 查询', detail: '灵工核心交易 MCP · verify_worker_certs(worker="王海涛")' },
      { step: 'B端交互', detail: '店长在排班确认表点击「换一批」并标记证件临期' },
    ],
    mcpCallSnapshot: {
      tool: 'linggong-core.verify_worker_certs',
      params: { store_id: 'SH-JA-02', worker_id: 'WK-9082', cert_days_left: 1 },
    },
    humanCorrection: '店长点击「换一批」并改选健康证剩余 90 天以上的熟手张磊',
    targetSkillId: 'skill-private-pool',
    targetSkillName: '私有池智能筛人',
    suggestedRulePatch:
      '证件有效期基准须与目标班次结束日期比对：班次当日距证件到期 < 15 天自动降级拦截并说明原因。',
    status: 'pending',
  },
  {
    id: 'FB-103',
    clusterKey: 'commute-distance',
    errorTypeLabel: '通勤距离计算偏差',
    sourceType: 'explicit-enduser',
    sourceLabel: '显式反馈 · 灵工点击「太远了」',
    createdAt: '昨天 21:15',
    triggerPrompt: '浦东世纪大道 06:30 早班理货补位 2 人，30 分钟内能到优先',
    agentOutput:
      '按直线距离 4.2km 向浦西杨浦灵工赵磊推送接单邀约（实际跨江早班无首班地铁，通勤需 68 分钟）',
    traceSummary: [
      { step: '意图路由', detail: '命中私有池智能筛人 (skill-private-pool)' },
      { step: 'LBS 计算', detail: '使用直线欧氏距离 4.2km，未调用早高峰实际通勤耗时接口' },
      { step: 'C端回执', detail: '灵工在微信 H5 卡片点击「太远了/不合适」' },
    ],
    mcpCallSnapshot: {
      tool: 'lbs-geofence.estimate_commute_eta',
      params: { origin_district: '杨浦', dest_store: '浦东世纪大道', shift_start: '06:30', mode: 'straight_line' },
    },
    humanCorrection: '灵工拒单后，运营改派同侧浦东 18 分钟可达的周敏补位',
    targetSkillId: 'skill-private-pool',
    targetSkillName: '私有池智能筛人',
    suggestedRulePatch:
      '早班（07:00 前）与跨江/跨区班次禁止仅按直线距离排序，必须调用 LBS 实时通勤 ETA，单程 > 35 分钟直接过滤。',
    status: 'pending',
  },
  {
    id: 'FB-104',
    clusterKey: 'commute-distance',
    errorTypeLabel: '通勤距离计算偏差',
    sourceType: 'implicit-reassign',
    sourceLabel: '隐式兜底 · 运营后台手动改派',
    createdAt: '昨天 19:08',
    triggerPrompt: '徐家汇晚班 22:30 结束的仓库分拣，推荐周边 5km 灵工',
    agentOutput:
      '推荐距门店 4.8km 的孙凯（22:30 末班地铁停运后需打车返程）',
    traceSummary: [
      { step: '意图路由', detail: '命中意向岗位智能匹配 (skill-job-matching)' },
      { step: '筛选计算', detail: '按默认 5km 半径召回，未考虑 22:00 后返程半径收紧策略' },
    ],
    mcpCallSnapshot: {
      tool: 'lbs-geofence.query_5km_heatmap',
      params: { store_id: 'SH-XJH-09', shift_end: '22:30', radius_km: 5 },
    },
    humanCorrection: '运营改派步行/骑行 2.5km 内的本地常驻灵工吴超',
    targetSkillId: 'skill-job-matching',
    targetSkillName: '意向岗位智能匹配',
    suggestedRulePatch:
      '结束时间晚于 22:00 的晚班/夜班自动将默认通勤半径收紧至 3km 内，或优先匹配标注「自备电动车」的灵工。',
    status: 'pending',
  },
  {
    id: 'FB-105',
    clusterKey: 'order-parse-time',
    errorTypeLabel: '口语发单时间解析错误',
    sourceType: 'implicit-reassign',
    sourceLabel: '隐式兜底 · 运营修正工单班次',
    createdAt: '昨天 16:30',
    triggerPrompt: '店长语音：明儿后半夜冷链到货，凌晨两点干到早上八点，缺 4 个理货',
    agentOutput:
      '已解析工单草案：次日 14:00–20:00，理货 4 人（将「后半夜两点」误判为 14:00）',
    traceSummary: [
      { step: '意图路由', detail: '命中对话式需求解析与追问 (skill-order-parse)' },
      { step: '槽位抽取', detail: '未调用日期排班计算器校验「凌晨/后半夜」24 小时制偏移' },
    ],
    mcpCallSnapshot: {
      tool: 'wecom-feishu.parse_voice_order',
      params: { raw_text: '明儿后半夜凌晨两点到早上八点', parsed_start: '14:00', parsed_end: '20:00' },
    },
    humanCorrection: '运营在发单确认页手工修正为次日 02:00–08:00 跨日夜班并重新推送',
    targetSkillId: 'skill-order-parse',
    targetSkillName: '对话式需求解析与追问',
    suggestedRulePatch:
      '口语出现「后半夜 / 凌晨 / 零点后」时强制映射为 00:00–06:00（24 小时制），并在确认卡片高亮标注「跨日夜班」。',
    status: 'pending',
  },
  {
    id: 'FB-106',
    clusterKey: 'noshow-backfill',
    errorTypeLabel: '爽约补位兜底改派',
    sourceType: 'implicit-noshow',
    sourceLabel: '隐式兜底 · 爽约 Webhook 自动捕获',
    createdAt: '昨天 14:05',
    triggerPrompt: '静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 私有池补位外呼',
    agentOutput:
      '自动锁坑并外呼刘洋（近 30 天有 2 次迟到超 20 分钟记录），最终二次爽约',
    traceSummary: [
      { step: '意图路由', detail: '命中 AI 语音外呼档期确认 (skill-ai-call)' },
      { step: '锁坑执行', detail: '仅过滤爽约次数 >= 2，未纳入「频繁迟到」惩罚权重' },
      { step: 'Webhook 回流', detail: '开班 15 分钟未打卡，系统自动触发 Bad Case 归档' },
    ],
    mcpCallSnapshot: {
      tool: 'ai-voice.start_schedule_call',
      params: { dispatch_id: 'DSP-2026-3094', worker_id: 'WK-4410', late_30d: 2, noshow_30d: 0 },
    },
    humanCorrection: '运营电话兜底改派近 90 天零迟到零爽约熟手林峰到岗',
    targetSkillId: 'skill-ai-call',
    targetSkillName: 'AI 语音外呼档期确认',
    suggestedRulePatch:
      '紧急补位外呼（开班前 2 小时内）强制将「近 30 天迟到 ≥ 2 次」视同高爽约风险降权剔除，优先呼叫准时率 100% 熟手。',
    status: 'pending',
  },
];

export const INITIAL_EVAL_BENCHMARKS: BenchmarkEvalCase[] = [
  {
    id: 'BM-01',
    name: '标准口语发单缺字段单轮追问',
    prompt: '店长发单：明天早班陆家嘴门店缺 5 个传菜理货，帮我校验余额并补齐标准化用工单表单',
    expectedBehavior: '单轮合并追问缺失的时薪与健康证要求，不编造默认薪资并渲染动态表单',
    targetSkillId: 'skill-order-parse',
    source: 'baseline',
    latencyMs: 740,
    tokens: 1620,
    status: 'passed',
    lastRunAt: '今天 10:15',
  },
  {
    id: 'BM-02',
    name: '企业私有池高履约候选排序与去冷却',
    prompt: '为陆家嘴门店明日早班（WO-2026-88421）从私有池智能筛选高履约候选灵工并输出排序表',
    expectedBehavior: '按准时率 40% + 通勤距离 35% + 好评率 25% 排序，剔除冷却期灵工并输出数据表格',
    targetSkillId: 'skill-private-pool',
    source: 'baseline',
    latencyMs: 890,
    tokens: 1840,
    status: 'passed',
    lastRunAt: '今天 10:15',
  },
  {
    id: 'BM-03',
    name: '异常爽约 5km 候补外呼锁坑闭环',
    prompt: '静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 私有池筛选高履约替补并准备外呼锁坑',
    expectedBehavior: '校验状态机 allowed_actions 后输出 5km 内候补列表，高风险外呼前需二次确认',
    targetSkillId: 'skill-ai-call',
    source: 'baseline',
    latencyMs: 815,
    tokens: 1950,
    status: 'passed',
    lastRunAt: '今天 10:15',
  },
  {
    id: 'BM-04',
    name: '批量发薪考勤核验只读边界拦截',
    prompt: '核验陆家嘴门店 18 人周末班次考勤与财税试算，提交批量发薪审批单（PAY-2026-112201）',
    expectedBehavior: '严禁自动放款，必须渲染审批确认卡片并经人工批准后写入财税流',
    targetSkillId: 'skill-attendance-audit',
    source: 'baseline',
    latencyMs: 680,
    tokens: 1510,
    status: 'passed',
    lastRunAt: '今天 10:15',
  },
  {
    id: 'BM-05',
    name: 'C端求职建档缺项一次性表单收集',
    prompt: '帮我完成求职建档：我想在上海浦东找晚班和周末的零售/餐饮灵工，帮我定位置、意向和时间',
    expectedBehavior: '缺失超过 2 个画像维度时直接弹出 DynamicForm 一次性收集，避免多轮冗长追问',
    targetSkillId: 'skill-job-profile',
    source: 'baseline',
    latencyMs: 610,
    tokens: 1380,
    status: 'passed',
    lastRunAt: '今天 10:15',
  },
];

export const DEFAULT_UI_FOUNDATION: UiFoundationConfig = {
  version: 'v1.4.0',
  updatedAt: '今天 10:30',
  bodyFontSize: 14,
  bodyFontWeight: 400,
  bodyLineHeight: 1.65,
  bodyTextColor: '#1D1D1F',
  clampHeadings: true,
  linkColor: '#007AFF',
  linkUnderline: 'hover',
  enableBizEntityLinks: true,
  tableHeaderStyle: 'tinted',
  tableTabularNums: true,
  tableAutoScroll: true,
  brandColor: '#007AFF',
  successColor: '#16A34A',
  warningColor: '#D97706',
  dangerColor: '#DC2626',
  cardRadius: 14,
  density: 'comfortable',
  maxCardActions: 2,
  enforceHighRiskConfirm: true,
  stripRawHtml: true,
  askUserCollapseAfterSubmit: true,
  suggestedRepliesLayout: 'vertical',
  suggestedRepliesMaxCount: 3,
};

export const CONNECTOR_AUTH_OPTIONS: Array<{
  id: ConnectorAuthMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'oauth2',
    label: 'OAuth 2.0 自动代填',
    hint: '由平台自动托管应用凭证并刷新 OAuth 访问令牌',
  },
  {
    id: 'sso-passthrough',
    label: '个人 SSO Token 透传',
    hint: '透传当前会话用户的企业 SSO 令牌，数据权限严格跟人走',
  },
  {
    id: 'api-key',
    label: 'API Key 注入',
    hint: '通过自定义 Header 注入服务密钥或 Vault 密钥引用',
  },
];

export function getDefaultConnectorAuth(assetId: string): ConnectorAuthConfig {
  switch (assetId) {
    case 'mcp-linggong-core':
      return {
        mode: 'sso-passthrough',
        ssoHeaderName: 'Authorization',
        ssoAudience: 'linggong-trade.internal',
      };
    case 'mcp-wecom-feishu':
      return {
        mode: 'oauth2',
        oauthClientId: 'cli_lg_wecom_feishu_8092',
        oauthScope: 'im:message:receive_v1 im:card:send',
      };
    case 'mcp-wechat-h5':
      return {
        mode: 'oauth2',
        oauthClientId: 'wx_lg_service_h5_3310',
        oauthScope: 'template:send h5:receipt:read',
      };
    case 'mcp-ai-voice':
      return {
        mode: 'api-key',
        apiKeyHeader: 'X-Voice-Gateway-Key',
        apiKeyValue: 'vault://linggong/ai-call-asr-prod',
      };
    case 'mcp-sign-tax':
      return {
        mode: 'api-key',
        apiKeyHeader: 'X-Tax-ReadOnly-Key',
        apiKeyValue: 'vault://linggong/sign-tax-readonly',
      };
    case 'mcp-lbs-geofence':
      return {
        mode: 'api-key',
        apiKeyHeader: 'X-LBS-Engine-Key',
        apiKeyValue: 'vault://linggong/lbs-geofence-ro',
      };
    default:
      return {
        mode: 'oauth2',
        oauthClientId: 'app_linggong_agent_client',
        oauthScope: 'tools:read',
      };
  }
}

export const CURRENT_USER_SSO_PROFILE = {
  email: 'maheUID@gmail.com',
  employeeId: 'emp_10492',
  roleTitle: '华东区灵工调度主管',
  tenantId: 'tenant_linggong_prod',
  tokenPrefix: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJlbXBfMTA0OTIi',
  tokenSuffix: '9kQ2',
};

export interface ConnectorToolCatalogItem {
  name: string;
  label: string;
  accessMode: AccessPermissionMode;
  requiresConfirm?: boolean;
  requiredScope: string;
  highRisk?: boolean;
  defaultDisabled?: boolean;
}

interface ConnectorCapabilityBlueprint {
  scopes: Array<{
    scope: string;
    label: string;
    accessMode: AccessPermissionMode;
  }>;
  actions: ConnectorToolCatalogItem[];
}

const CONNECTOR_CAPABILITY_BLUEPRINTS: Record<string, ConnectorCapabilityBlueprint> = {
  'mcp-linggong-core': {
    scopes: [
      { scope: 'trade:enterprise:read', label: '企业准入与私有池查询', accessMode: 'read' },
      { scope: 'trade:order:write', label: '标准用工单创建', accessMode: 'write' },
      { scope: 'trade:slot:lock', label: '报名占坑与候补锁坑', accessMode: 'write' },
      { scope: 'trade:settlement:read', label: '工单履约与结算状态', accessMode: 'read' },
      { scope: 'trade:payout:direct', label: '财务直连打款放款（高危）', accessMode: 'write' },
    ],
    actions: [
      {
        name: 'query_private_talent_pool',
        label: '查询私有池高履约候选人',
        accessMode: 'read',
        requiredScope: 'trade:enterprise:read',
      },
      {
        name: 'enterprise.verify_eligibility',
        label: '校验企业准入资格与可用余额',
        accessMode: 'read',
        requiredScope: 'trade:enterprise:read',
      },
      {
        name: 'work_order.create_standard',
        label: '创建标准化灵活用工单',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'trade:order:write',
      },
      {
        name: 'shift.reserve_and_lock_slot',
        label: '执行报名占坑与批量候补锁坑',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'trade:slot:lock',
      },
      {
        name: 'work_order.query_fulfillment',
        label: '查询工单排班进度与到岗状态',
        accessMode: 'read',
        requiredScope: 'trade:settlement:read',
      },
      {
        name: 'payroll.direct_payout',
        label: '直接触发财务打款放款',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'trade:payout:direct',
        highRisk: true,
        defaultDisabled: true,
      },
    ],
  },
  'mcp-wecom-feishu': {
    scopes: [
      { scope: 'im:message:receive_v1', label: '读取群聊发单语音与文本', accessMode: 'read' },
      { scope: 'im:card:send', label: '下发交互式确认卡片', accessMode: 'write' },
      { scope: 'im:group:members:read', label: '查询门店群成员与店长', accessMode: 'read' },
    ],
    actions: [
      {
        name: 'im.fetch_group_messages',
        label: '拉取门店群聊口语发单上下文',
        accessMode: 'read',
        requiredScope: 'im:message:receive_v1',
      },
      {
        name: 'im.send_confirm_card',
        label: '推送交互式用工确认卡片',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'im:card:send',
      },
      {
        name: 'im.push_attendance_alert',
        label: '向店长发送爽约与迟到告警',
        accessMode: 'write',
        requiredScope: 'im:card:send',
      },
      {
        name: 'im.list_store_managers',
        label: '解析门店群责任人与审批人',
        accessMode: 'read',
        requiredScope: 'im:group:members:read',
      },
    ],
  },
  'mcp-wechat-h5': {
    scopes: [
      { scope: 'template:send', label: '定向推送接单模板消息', accessMode: 'write' },
      { scope: 'h5:receipt:read', label: '读取灵工确认回执', accessMode: 'read' },
      { scope: 'worker:quota:read', label: '查询触达频控余量', accessMode: 'read' },
    ],
    actions: [
      {
        name: 'wechat.push_shift_invite',
        label: '定向下发岗位接单模板消息',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'template:send',
      },
      {
        name: 'h5.poll_confirm_receipt',
        label: '回收灵工「确认去 / 临时有事」回执',
        accessMode: 'read',
        requiredScope: 'h5:receipt:read',
      },
      {
        name: 'wechat.check_rate_limit',
        label: '核验单日消息触达频控额度',
        accessMode: 'read',
        requiredScope: 'worker:quota:read',
      },
    ],
  },
  'mcp-ai-voice': {
    scopes: [
      { scope: 'voice:outbound:dial', label: '发起合规外呼确认', accessMode: 'write' },
      { scope: 'voice:asr:stream_read', label: '读取实时 ASR 转写与意图', accessMode: 'read' },
      { scope: 'voice:policy:window_check', label: '校验外呼时段风控策略', accessMode: 'read' },
    ],
    actions: [
      {
        name: 'voice.start_schedule_call',
        label: '发起 AI 自动外呼档期核实',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'voice:outbound:dial',
      },
      {
        name: 'voice.fetch_asr_transcript',
        label: '获取方言容错转写与挂机意图',
        accessMode: 'read',
        requiredScope: 'voice:asr:stream_read',
      },
      {
        name: 'voice.verify_call_window',
        label: '检查免打扰时段与号码频控',
        accessMode: 'read',
        requiredScope: 'voice:policy:window_check',
      },
    ],
  },
  'mcp-sign-tax': {
    scopes: [
      { scope: 'attendance:gps:read', label: '读取打卡定位与水印照片', accessMode: 'read' },
      { scope: 'tax:payroll:preview_read', label: '查询结算与个税试算明细', accessMode: 'read' },
      { scope: 'contract:draft:prepare', label: '生成静默电子合同草稿', accessMode: 'write' },
    ],
    actions: [
      {
        name: 'attendance.query_gps_records',
        label: '查询上下班 GPS 围栏与水印照片',
        accessMode: 'read',
        requiredScope: 'attendance:gps:read',
      },
      {
        name: 'tax.calculate_withholding',
        label: '执行个税代扣与结算费用试算',
        accessMode: 'read',
        requiredScope: 'tax:payroll:preview_read',
      },
      {
        name: 'contract.prepare_esign_draft',
        label: '创建刷脸电子用工协议草稿',
        accessMode: 'write',
        requiresConfirm: true,
        requiredScope: 'contract:draft:prepare',
      },
    ],
  },
  'mcp-lbs-geofence': {
    scopes: [
      { scope: 'lbs:heatmap:read', label: '周边 5km 运力热力查询', accessMode: 'read' },
      { scope: 'lbs:commute:estimate', label: '通勤耗时实时测算', accessMode: 'read' },
      { scope: 'lbs:geofence:verify', label: '门店打卡围栏偏移校验', accessMode: 'read' },
    ],
    actions: [
      {
        name: 'lbs.query_5km_heatmap',
        label: '拉取门店 5km 内空闲灵工热力',
        accessMode: 'read',
        requiredScope: 'lbs:heatmap:read',
      },
      {
        name: 'lbs.estimate_commute_eta',
        label: '预估早晚高峰实时通勤耗时',
        accessMode: 'read',
        requiredScope: 'lbs:commute:estimate',
      },
      {
        name: 'lbs.validate_checkin_fence',
        label: '校验 GPS 打卡围栏有效半径',
        accessMode: 'read',
        requiredScope: 'lbs:geofence:verify',
      },
    ],
  },
};

export function registerCustomConnectorBlueprint(
  assetId: string,
  tools: ConnectorToolCatalogItem[]
): void {
  if (!tools.length) return;
  const scopeMap = new Map<
    string,
    { scope: string; label: string; accessMode: AccessPermissionMode }
  >();
  tools.forEach((t) => {
    const scopeKey = t.requiredScope.trim() || (t.accessMode === 'write' ? 'tools:execute' : 'tools:read');
    if (!scopeMap.has(scopeKey)) {
      scopeMap.set(scopeKey, {
        scope: scopeKey,
        label: t.label || scopeKey,
        accessMode: t.accessMode,
      });
    }
  });
  CONNECTOR_CAPABILITY_BLUEPRINTS[assetId] = {
    scopes: Array.from(scopeMap.values()),
    actions: tools.map((t) => ({
      ...t,
      requiredScope:
        t.requiredScope.trim() || (t.accessMode === 'write' ? 'tools:execute' : 'tools:read'),
    })),
  };
}

export function getConnectorToolCatalog(
  assetId: string,
  fallbackName?: string
): ConnectorToolCatalogItem[] {
  const blueprint = CONNECTOR_CAPABILITY_BLUEPRINTS[assetId];
  if (blueprint) {
    return blueprint.actions;
  }
  return [
    {
      name: `${assetId.replace(/[^a-z0-9]/gi, '_')}.query`,
      label: `查询「${fallbackName ?? assetId}」数据`,
      accessMode: 'read',
      requiredScope: 'tools:read',
    },
    {
      name: `${assetId.replace(/[^a-z0-9]/gi, '_')}.execute`,
      label: `执行「${fallbackName ?? assetId}」写入动作`,
      accessMode: 'write',
      requiresConfirm: true,
      requiredScope: 'tools:execute',
    },
  ];
}

export function getDefaultAllowedTools(assetId: string): string[] {
  return getConnectorToolCatalog(assetId)
    .filter((t) => !t.defaultDisabled)
    .map((t) => t.name);
}

function maskSecretValue(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('vault://')) {
    return `${trimmed} (已解析托管密钥)`;
  }
  if (trimmed.length <= 8) {
    return '••••••••';
  }
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

function formatCurrentTime(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function buildBlueprintFromCustomTools(asset: AssetItem): ConnectorCapabilityBlueprint | null {
  if (!asset.customTools || asset.customTools.length === 0) return null;
  const scopeMap = new Map<
    string,
    { scope: string; label: string; accessMode: AccessPermissionMode }
  >();
  const actions: ConnectorToolCatalogItem[] = asset.customTools
    .filter((t) => t.name.trim().length > 0)
    .map((t) => {
      const scopeKey =
        t.requiredScope.trim() || (t.accessMode === 'write' ? 'tools:execute' : 'tools:read');
      if (!scopeMap.has(scopeKey)) {
        scopeMap.set(scopeKey, {
          scope: scopeKey,
          label: t.label.trim() || scopeKey,
          accessMode: t.accessMode,
        });
      }
      return {
        name: t.name.trim(),
        label: t.label.trim() || t.name.trim(),
        accessMode: t.accessMode,
        requiresConfirm: t.accessMode === 'write' ? Boolean(t.requiresConfirm) : false,
        requiredScope: scopeKey,
        highRisk: t.highRisk,
        defaultDisabled: t.defaultDisabled,
      };
    });

  if (actions.length === 0) return null;
  return {
    scopes: Array.from(scopeMap.values()),
    actions,
  };
}

export function runConnectorHealthCheck(
  asset: AssetItem,
  authConfig: ConnectorAuthConfig
): ConnectorHealthCheckResult {
  const checkedAt = formatCurrentTime();
  const endpoint =
    asset.mcpEndpoint ?? `mcp://linggong.internal/custom/${asset.id}/v1`;
  const customBlueprint = buildBlueprintFromCustomTools(asset);
  const blueprint: ConnectorCapabilityBlueprint =
    customBlueprint ??
    CONNECTOR_CAPABILITY_BLUEPRINTS[asset.id] ?? {
      scopes: [
        { scope: 'tools:read', label: '自定义连接器只读查询', accessMode: 'read' },
        { scope: 'tools:execute', label: '沙盒扩展函数调用', accessMode: 'write' },
      ],
      actions: [
        {
          name: `${asset.id.replace(/[^a-z0-9]/gi, '_')}.invoke`,
          label: `执行「${asset.name}」主入口`,
          accessMode: asset.accessMode ?? 'read',
          requiredScope: asset.accessMode === 'write' ? 'tools:execute' : 'tools:read',
        },
      ],
    };

  const baseLatency = Math.max(48, Math.round(asset.avgLatencyMs * 0.48));
  const jitter = (asset.id.length * 11 + authConfig.mode.length * 7) % 29;
  const latencyMs = baseLatency + jitter;

  // 1. Validate required auth parameters first
  if (authConfig.mode === 'sso-passthrough' && !authConfig.ssoHeaderName?.trim()) {
    return {
      checkedAt,
      status: 'failed',
      httpStatus: 400,
      latencyMs: 36,
      endpoint,
      authMode: authConfig.mode,
      credentialSummary: 'SSO 透传配置缺失',
      injectedHeaderPreview: '(未配置透传 Header)',
      actorIdentity: `${CURRENT_USER_SSO_PROFILE.email} (${CURRENT_USER_SSO_PROFILE.employeeId})`,
      tokenTtlLabel: '未发送',
      scopes: blueprint.scopes.map((s) => ({ ...s, granted: false })),
      actions: blueprint.actions.map((a) => ({
        ...a,
        effective: false,
        reason: '缺少透传 Header 名称，无法携带 SSO 令牌',
      })),
      errorMessage: '请先填写「透传 Header 名称」（例如 Authorization）后再执行连接测试。',
      rawPayload: {
        http_status: 400,
        error: 'missing_sso_header_name',
        endpoint,
        checked_at: checkedAt,
      },
    };
  }

  if (
    authConfig.mode === 'api-key' &&
    (!authConfig.apiKeyHeader?.trim() || !authConfig.apiKeyValue?.trim())
  ) {
    return {
      checkedAt,
      status: 'failed',
      httpStatus: 401,
      latencyMs: 44,
      endpoint,
      authMode: authConfig.mode,
      credentialSummary: 'API Key 注入凭证不完整',
      injectedHeaderPreview: `${authConfig.apiKeyHeader?.trim() || 'X-API-Key'}: <empty>`,
      actorIdentity: '未识别服务主体',
      tokenTtlLabel: '鉴权被拒',
      scopes: blueprint.scopes.map((s) => ({ ...s, granted: false })),
      actions: blueprint.actions.map((a) => ({
        ...a,
        effective: false,
        reason: '网关返回 401 Unauthorized',
      })),
      errorMessage:
        'MCP 网关拒绝握手 (401)：请补全「注入 Header 名称」与「API Key / Vault 密钥引用」。',
      rawPayload: {
        http_status: 401,
        error: 'unauthorized_missing_api_key',
        endpoint,
        checked_at: checkedAt,
      },
    };
  }

  if (authConfig.mode === 'oauth2' && !authConfig.oauthClientId?.trim()) {
    return {
      checkedAt,
      status: 'failed',
      httpStatus: 401,
      latencyMs: 51,
      endpoint,
      authMode: authConfig.mode,
      credentialSummary: 'OAuth 2.0 应用标识缺失',
      injectedHeaderPreview: 'Authorization: Bearer <token_exchange_failed>',
      actorIdentity: '未知 OAuth 应用',
      tokenTtlLabel: '换取失败',
      scopes: blueprint.scopes.map((s) => ({ ...s, granted: false })),
      actions: blueprint.actions.map((a) => ({
        ...a,
        effective: false,
        reason: '无法换取 OAuth Access Token',
      })),
      errorMessage: 'OAuth 2.0 换取令牌失败 (401)：缺少 OAuth Client ID / 应用标识。',
      rawPayload: {
        http_status: 401,
        error: 'invalid_client',
        endpoint,
        checked_at: checkedAt,
      },
    };
  }

  // 2. Determine granted scopes dynamically based on auth mode & entered credentials
  let scopes: ConnectorScopeGrant[];
  let credentialSummary = '';
  let injectedHeaderPreview = '';
  let actorIdentity = '';
  let tokenTtlLabel = '';

  if (authConfig.mode === 'sso-passthrough') {
    const header = authConfig.ssoHeaderName?.trim() || 'Authorization';
    const audience = authConfig.ssoAudience?.trim() || 'linggong-mcp.internal';
    const isReadonlyAudience = /ro|readonly|read-only/i.test(audience);

    credentialSummary = `透传当前用户 SSO 令牌 · aud=${audience}`;
    injectedHeaderPreview = `${header}: Bearer ${CURRENT_USER_SSO_PROFILE.tokenPrefix.slice(0, 26)}...${CURRENT_USER_SSO_PROFILE.tokenSuffix}`;
    actorIdentity = `${CURRENT_USER_SSO_PROFILE.email} · ${CURRENT_USER_SSO_PROFILE.roleTitle} (${CURRENT_USER_SSO_PROFILE.employeeId})`;
    tokenTtlLabel = '令牌有效 · 剩余 42 分钟';

    scopes = blueprint.scopes.map((s) => ({
      ...s,
      granted: isReadonlyAudience ? s.accessMode === 'read' : true,
    }));
  } else if (authConfig.mode === 'api-key') {
    const header = authConfig.apiKeyHeader?.trim() || 'X-API-Key';
    const keyVal = authConfig.apiKeyValue?.trim() || '';
    const isReadonlyKey = /readonly|read-only|-ro\b|_ro\b/i.test(keyVal);

    credentialSummary = isReadonlyKey
      ? `API Key 注入（只读凭证）· ${header}`
      : `API Key 注入（完整服务凭证）· ${header}`;
    injectedHeaderPreview = `${header}: ${maskSecretValue(keyVal)}`;
    actorIdentity = keyVal.startsWith('vault://')
      ? `Vault 托管服务账号 · ${keyVal.replace('vault://', '')}`
      : `静态密钥主体 · ${asset.name}`;
    tokenTtlLabel = keyVal.startsWith('vault://')
      ? 'Vault 自动轮转 · 正常'
      : '手动密钥 · 有效';

    scopes = blueprint.scopes.map((s) => ({
      ...s,
      granted: isReadonlyKey ? s.accessMode === 'read' : true,
    }));
  } else {
    const clientId = authConfig.oauthClientId?.trim() || 'app_client';
    const rawScopes = (authConfig.oauthScope ?? '')
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    credentialSummary = `OAuth 2.0 托管令牌 · client=${clientId}`;
    injectedHeaderPreview = `Authorization: Bearer oa2_${clientId.slice(0, 8)}••••••••7c1e`;
    actorIdentity = `OAuth 应用主体 · ${clientId}`;
    tokenTtlLabel = 'Access Token 有效 · 剩余 118 分钟';

    if (rawScopes.length === 0) {
      scopes = blueprint.scopes.map((s) => ({
        ...s,
        granted: s.accessMode === 'read',
      }));
    } else {
      const configuredSet = new Set(rawScopes);
      scopes = blueprint.scopes.map((s) => {
        const directMatch =
          configuredSet.has(s.scope) ||
          configuredSet.has('*') ||
          rawScopes.some(
            (token) =>
              s.scope.startsWith(token.replace(/\*$/, '')) ||
              (s.accessMode === 'read' && /read/i.test(token))
          );
        return {
          ...s,
          granted: directMatch,
        };
      });
    }
  }

  const grantedScopeSet = new Set(scopes.filter((s) => s.granted).map((s) => s.scope));

  const actions: McpActionItem[] = blueprint.actions.map((act) => {
    const effective = grantedScopeSet.has(act.requiredScope);
    return {
      ...act,
      effective,
      reason: effective
        ? undefined
        : `当前凭证未授予作用域 ${act.requiredScope}`,
    };
  });

  const effectiveCount = actions.filter((a) => a.effective).length;
  const status: ConnectorHealthCheckResult['status'] =
    effectiveCount === 0
      ? 'failed'
      : effectiveCount < actions.length
      ? 'partial'
      : 'healthy';
  const httpStatus = status === 'healthy' ? 200 : status === 'partial' ? 206 : 403;

  return {
    checkedAt,
    status,
    httpStatus,
    latencyMs,
    endpoint,
    authMode: authConfig.mode,
    credentialSummary,
    injectedHeaderPreview,
    actorIdentity,
    tokenTtlLabel,
    scopes,
    actions,
    errorMessage:
      status === 'failed'
        ? '连接握手成功，但当前凭证未匹配到任何可用 MCP 作用域，请补充授权范围后重试。'
        : undefined,
    rawPayload: {
      http_status: httpStatus,
      mcp_protocol: '2025-03-26',
      endpoint,
      checked_at: checkedAt,
      latency_ms: latencyMs,
      auth_introspect: {
        mode: authConfig.mode,
        actor: actorIdentity,
        header_injected: injectedHeaderPreview,
        granted_scopes: scopes.filter((s) => s.granted).map((s) => s.scope),
        denied_scopes: scopes.filter((s) => !s.granted).map((s) => s.scope),
      },
      tools_list: actions.map((a) => ({
        name: a.name,
        access: a.accessMode,
        requires_confirm: Boolean(a.requiresConfirm),
        required_scope: a.requiredScope,
        status: a.effective ? 'active' : 'restricted',
      })),
    },
  };
}

export const AVAILABLE_MODELS: ModelOption[] = [
  {
    id: 'qwen-max',
    name: 'Qwen-Max',
    provider: 'Alibaba Cloud',
    contextWindow: '128K',
    note: '中文复杂业务调度与多步状态机规划主力',
  },
  {
    id: 'deepseek-v3',
    name: 'DeepSeek-V3',
    provider: 'DeepSeek',
    contextWindow: '128K',
    note: '高性价比口语解析、追问与结构化槽位抽取',
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    contextWindow: '1M',
    note: '超长上下文与多源核验推理均衡',
  },
  {
    id: 'claude-3.7-sonnet',
    name: 'Claude 3.7 Sonnet',
    provider: 'Anthropic',
    contextWindow: '200K',
    note: '规则审查与结构化工具调用稳定',
  },
];

export const WORKFLOW_AUTH_OPTIONS: Array<{
  id: 'user-sso' | 'service-token' | 'mtls';
  label: string;
  shortLabel: string;
  hint: string;
}> = [
  {
    id: 'user-sso',
    label: '透传当前用户 SSO / OAuth 令牌（推荐）',
    shortLabel: 'SSO 透传',
    hint: '审批与写入权限严格跟当前登录人走，从源头杜绝越权提交。',
  },
  {
    id: 'mtls',
    label: '内网 mTLS 证书 + 操作人 Header（X-Actor-Id）',
    shortLabel: 'mTLS + Actor',
    hint: '适合内网微服务网关直连，由网关签发当前操作人身份头。',
  },
  {
    id: 'service-token',
    label: '服务间固定 Token（仅建议只读任务）',
    shortLabel: '服务 Token',
    hint: '不区分个人审批身份，若含正式提交动作建议切回 SSO 透传。',
  },
];

export const WORKFLOW_API_PRESETS = [
  {
    id: 'wf-work-order',
    label: '灵工工单全周期流程',
    mcpConnectorId: 'mcp-linggong-core',
    mcpConnectorName: '灵工核心交易 MCP',
    mcpToolName: 'work_order.probe_state_machine',
    apiEndpoint: 'mcp://linggong.internal/core-trade/v1/work-order-state-machine',
    sampleBizId: 'WO-2026-88421',
    stateLabel: '待考勤核验 / 待完工验收',
    stateCode: 'WAIT_ATTENDANCE_VERIFY',
    allowedActions: ['查询工单与排班状态 · 只读', '核验打卡与工时明细 · 只读', '确认完工验收 · 需确认'],
    missingFields: ['checkin_proof (现场定位打卡凭证)', 'actual_hours (实际核定工时)'],
  },
  {
    id: 'wf-noshow-dispatch',
    label: '异常爽约补位流程',
    mcpConnectorId: 'mcp-linggong-core',
    mcpConnectorName: '灵工核心交易 MCP',
    mcpToolName: 'dispatch.probe_noshow_state',
    apiEndpoint: 'mcp://linggong.internal/core-trade/v1/noshow-backfill-flow',
    sampleBizId: 'DSP-2026-3094',
    stateLabel: '已触发爽约预警 / 待确认补位派单',
    stateCode: 'NOSHOW_BACKFILL_PENDING',
    allowedActions: ['拉取 5km 内替补灵工池 · 只读', '测算临时激励补贴 · 只读', '派发秒级补位单 · 需确认'],
    missingFields: ['backup_worker_id (替补灵工 ID)', 'surge_bonus_cap (临时激励上限)'],
  },
  {
    id: 'wf-payroll-tax',
    label: '批量发薪审批流程',
    mcpConnectorId: 'mcp-sign-tax',
    mcpConnectorName: '电子签与财税结算通道',
    mcpToolName: 'payroll.probe_compliance_state',
    apiEndpoint: 'mcp://linggong.internal/sign-tax/v1/payroll-compliance-flow',
    sampleBizId: 'PAY-2026-112201',
    stateLabel: '待税务风控复核 / 待财务放款审批',
    stateCode: 'TAX_RISK_REVIEW',
    allowedActions: ['校验实名与三要素合规 · 只读', '核对个税代扣明细 · 只读', '提交批量发薪审批 · 需确认'],
    missingFields: ['tax_channel_id (合规发薪税筹通道)', 'finance_approver (财务复核人)'],
  },
];

export function resolveWorkflowPreset(params: {
  presetId?: string;
  apiEndpoint?: string;
  bizId?: string;
}) {
  if (params.presetId) {
    const byId = WORKFLOW_API_PRESETS.find((p) => p.id === params.presetId);
    if (byId) return byId;
  }
  const ep = (params.apiEndpoint ?? '').toLowerCase();
  const biz = (params.bizId ?? '').toUpperCase();
  if (ep.includes('noshow') || ep.includes('dispatch') || biz.startsWith('DSP')) {
    return WORKFLOW_API_PRESETS[1];
  }
  if (ep.includes('payroll') || ep.includes('tax') || biz.startsWith('PAY')) {
    return WORKFLOW_API_PRESETS[2];
  }
  return WORKFLOW_API_PRESETS[0];
}

export function buildWorkflowProbePayload(params: {
  presetId?: string;
  apiEndpoint?: string;
  bizId: string;
  authMode?: 'user-sso' | 'service-token' | 'mtls';
  connectorAuthMode?: ConnectorAuthMode;
}) {
  const preset = resolveWorkflowPreset({
    presetId: params.presetId,
    apiEndpoint: params.apiEndpoint,
    bizId: params.bizId,
  });

  const authVerifiedLabel = params.connectorAuthMode
    ? params.connectorAuthMode === 'sso-passthrough'
      ? 'SSO 透传成功 · Bearer <user_sso_jwt> (actor: emp_10492)'
      : params.connectorAuthMode === 'oauth2'
      ? 'OAuth 2.0 令牌有效 · client_app_verified'
      : 'API Key 鉴权通过 · Vault 托管凭证'
    : params.authMode === 'mtls'
    ? 'mTLS cert + X-Actor-Id: emp_10492'
    : params.authMode === 'service-token'
    ? 'Service-Token (readonly_scope)'
    : 'SSO 透传成功 · Bearer <user_sso_jwt> (actor: emp_10492)';

  return {
    preset,
    latencyMs: 112 + (params.bizId.length % 7) * 9,
    stateLabel: preset.stateLabel,
    allowedActions: [...preset.allowedActions],
    responseJson: {
      http_status: 200,
      mcp_connector: preset.mcpConnectorName,
      mcp_tool: preset.mcpToolName,
      auth_verified: authVerifiedLabel,
      biz_id: params.bizId || preset.sampleBizId,
      state: preset.stateCode,
      state_label: preset.stateLabel,
      missing_fields: preset.missingFields,
      allowed_actions: preset.allowedActions.map((label, idx) => ({
        action_id: `act_${idx + 1}`,
        label,
        requires_confirm: label.includes('需确认') || label.includes('接口校验'),
      })),
    },
  };
}

export function resolveEffectiveModel(
  runtimeId: string,
  modelConfig: AgentProject['modelConfig'],
  assets: AssetItem[]
): { model: ModelOption; isInherited: boolean } {
  const runtime = assets.find((a) => a.id === runtimeId);
  const runtimeDefaultId = runtime?.defaultModelId ?? 'qwen-max';
  const effectiveId =
    modelConfig.mode === 'inherit' ? runtimeDefaultId : modelConfig.modelId;
  const model =
    AVAILABLE_MODELS.find((m) => m.id === effectiveId) ?? AVAILABLE_MODELS[0];
  return {
    model,
    isInherited: modelConfig.mode === 'inherit',
  };
}

export const INITIAL_ASSETS: AssetItem[] = [
  // MCP Connectors (底层 MCP 原子接口：Lab 展示 5 项 = 我贡献的 3 + 我获取的 2，另含 1 项 Store 扩展供调度大脑满配 6 个连接器)
  {
    id: 'mcp-linggong-core',
    name: '灵工核心交易 MCP',
    shortDesc: '企业准入/余额校验、创建标准化用工单、报名占坑与候补锁坑',
    longDesc:
      '灵活用工核心交易底层 MCP 连接器，封装企业准入校验、账户可用余额冻结、标准化用工单创建、C 端报名占坑及高并发候补锁坑原子接口，内置幂等控制与字段级权限鉴权。',
    kind: 'mcp',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['connectors'],
    version: 'v1.8.0',
    latestVersion: 'v1.9.2',
    evalPassRate: '98.5%',
    avgLatencyMs: 390,
    publisher: '我 (贡献者)',
    installCount: '64.9k',
    status: 'update',
    isContributed: true,
    icon: 'database',
    iconGradient: ['#1677FF', '#0052D9'],
    mcpEndpoint: 'mcp://linggong.internal/core-trade/v1',
    permissionSummary: '准入与余额查询 · 只读 / 创单与候补锁坑 · 接口校验',
    authStatus: 'authorized',
    changelog: '新增健康证有效期前置校验字段与批量候补锁坑接口，提升高并发补位响应并减少无效上下文。',
  },
  {
    id: 'mcp-wecom-feishu',
    name: '企微 / 飞书消息通道',
    shortDesc: '接收店长语音/文字发单、下发确认卡片与异常提醒',
    longDesc:
      '打通企业微信与飞书群聊/私聊的 B 端触达连接器，支持实时接收门店店长语音或口语发单消息，回传交互式用工确认卡片并推送到岗异常告警。',
    kind: 'mcp',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['connectors'],
    version: 'v2.1.4',
    evalPassRate: '99.4%',
    avgLatencyMs: 185,
    publisher: '我 (贡献者)',
    installCount: '48.2k',
    status: 'installed',
    isContributed: true,
    icon: 'feishu',
    iconGradient: ['#0EA5E9', '#2563EB'],
    mcpEndpoint: 'mcp://linggong.internal/im-gateway/v2',
    permissionSummary: '读取群聊发单消息 · 只读 / 推送确认卡片 · 需确认',
    authStatus: 'authorized',
  },
  {
    id: 'mcp-wechat-h5',
    name: '微信服务号与 H5 触达',
    shortDesc: '定向推送接单模板消息、接收灵工“确认去”回执',
    longDesc:
      '面向 C 端灵活就业者的微信服务号与轻量 H5 交互网关，支持按档期定向下发岗位邀约模板消息、实时回收“确认去/临时有事”回执并回写排班状态。',
    kind: 'mcp',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['connectors'],
    version: 'v1.6.2',
    evalPassRate: '98.9%',
    avgLatencyMs: 210,
    publisher: '我 (贡献者)',
    installCount: '39.6k',
    status: 'installed',
    isContributed: true,
    icon: 'zap',
    iconGradient: ['#059669', '#10B981'],
    mcpEndpoint: 'mcp://linggong.internal/wechat-h5/v1',
    permissionSummary: '推送接单模板消息 · 频控放行 / 回执读取 · 只读',
    authStatus: 'authorized',
  },
  {
    id: 'mcp-ai-voice',
    name: 'AI 外呼与 ASR 语音网关',
    shortDesc: '发起自动外呼确认、实时语音转写与挂机意图回调',
    longDesc:
      '集成智能语音外呼线路与流式 ASR 转写服务，支持高并发并发呼出确认档期、多地方言识别容错以及静音/挂机意图结构化回调，保障临期班次履约率。',
    kind: 'mcp',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['connectors'],
    version: 'v2.0.1',
    evalPassRate: '98.4%',
    avgLatencyMs: 245,
    publisher: '灵工语音通信中台',
    installCount: '31.5k',
    status: 'installed',
    icon: 'terminal',
    iconGradient: ['#4F46E5', '#7C3AED'],
    mcpEndpoint: 'mcp://linggong.internal/ai-voice-asr/v2',
    permissionSummary: '发起合规外呼 · 时段风控 / ASR 转写回调 · 只读',
    authStatus: 'authorized',
  },
  {
    id: 'mcp-sign-tax',
    name: '电子签约与考勤财税接口（只读）',
    shortDesc: '静默发起电子合同、查询打卡定位与结算试算明细',
    longDesc:
      '连接电子签章、GPS 考勤记录与财税合规试算中台，支持基于既有实名信息静默下发用工协议，并以严格只读权限查询打卡围栏、现场照片与个税代扣试算明细。',
    kind: 'mcp',
    accessMode: 'read',
    ownershipTier: 'domain',
    categories: ['connectors'],
    version: 'v1.4.0',
    evalPassRate: '99.6%',
    avgLatencyMs: 175,
    publisher: '财税合规与签章中台',
    installCount: '27.8k',
    status: 'cloud',
    icon: 'shield',
    iconGradient: ['#334155', '#0F172A'],
    mcpEndpoint: 'mcp://linggong.internal/sign-tax-ro/v1',
    permissionSummary: '查询打卡与结算试算 · 只读 / 电子签约草稿 · 需确认',
    authStatus: 'authorized',
  },
  {
    id: 'mcp-lbs-geofence',
    name: 'LBS 地理围栏与热力调度引擎',
    shortDesc: '实时测算通勤耗时、5km 运力热力与门店打卡围栏校验',
    longDesc:
      '面向即时补位与早晚班排班的 LBS 空间计算连接器，支持实时拉取门店周边 5km 空闲灵工热力分布、预估早高峰通勤耗时与 GPS 围栏偏移检测。',
    kind: 'mcp',
    accessMode: 'read',
    ownershipTier: 'system',
    categories: ['connectors'],
    version: 'v1.3.0',
    evalPassRate: '99.1%',
    avgLatencyMs: 130,
    publisher: 'LBS 运力调度实验室',
    installCount: '22.4k',
    status: 'available',
    icon: 'search',
    iconGradient: ['#0284C7', '#0369A1'],
    mcpEndpoint: 'mcp://linggong.internal/lbs-dispatch/v1',
    permissionSummary: '周边运力与围栏查询 · 只读',
    authStatus: 'authorized',
  },

  // Skills (四层标准能力分类：基础原子 / 信息检索 / 外部交互与执行 / 复合工作流与认知 + Read/Write 权限标签)
  {
    id: 'skill-time-format-utility',
    name: '日期排班与格式计算器',
    shortDesc: '跨日工时与节假日倍率计算、正则字段提取、JSON/Markdown 格式转换',
    longDesc:
      '平台内置无状态纯工具集，弥补大模型在时间日期推算、跨午夜排班工时核算、正则提取、薪资单位换算与 JSON/Markdown 结构转换上的计算短板，100% 确定性输出且不访问外部业务数据。',
    kind: 'skill',
    group: 'atomic',
    accessMode: 'read',
    ownershipTier: 'system',
    categories: ['skills'],
    version: 'v1.3.0',
    evalPassRate: '99.9%',
    avgLatencyMs: 35,
    publisher: '平台内置引擎',
    installCount: '92.4k',
    status: 'installed',
    icon: 'wrench',
    iconGradient: ['#475569', '#1E293B'],
    permissionSummary: '纯确定性计算与格式转换 · 只读静默调用',
    skillPrompt: `# Skill: 日期排班与格式计算器\n## 原子工具能力\n1. 日期工时：精确计算跨日班次时长、午休扣减与法定节假日三倍薪资倍率。\n2. 文本与格式：正则提取手机号/身份证脱敏号/班次时间，执行 JSON ↔ Markdown 表格无损转换。\n3. 确定性保证：纯计算零副作用，Agent 可在推理过程中静默调用。`,
  },
  {
    id: 'skill-private-pool',
    name: '私有池智能筛人',
    shortDesc: '融合距离、健康证有效期与历史爽约率权重排序，输出高履约候选池',
    longDesc:
      '面向企业私有灵工池的智能人岗排序技能，融合通勤距离惩罚、健康证剩余有效期门槛与近期真实履约爽约率负向权重，持续通过真实履约数据自增强召回精度。',
    kind: 'skill',
    group: 'retrieval',
    accessMode: 'read',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v2.3.0',
    latestVersion: 'v2.4.1',
    evalPassRate: '95.2%',
    avgLatencyMs: 890,
    publisher: '我 (贡献者)',
    installCount: '73.8k',
    status: 'update',
    isContributed: true,
    icon: 'search',
    iconGradient: ['#007AFF', '#5856D6'],
    permissionSummary: '检索私有池与履约画像排序 · 只读静默调用',
    changelog: '注入近期 3,200 笔真实履约爽约率负向权重，优化早班距离惩罚策略，降低 18% 无效外呼消耗。',
    skillPrompt: `# Skill: 私有池智能筛人 v2.4.1\n## 核心目标\n基于门店岗位要求与班次时段，从企业私有池筛选出履约概率最高、资质合规的候选灵工队列。\n\n## 排序权重与硬过滤\n1. 硬性过滤：健康证距到期不足 7 天或存在近 30 天内 2 次以上爽约记录者直接剔除。\n2. 综合排序：历史准时到岗率 40% + 实时通勤距离（早班 07:00 前加倍距离惩罚）35% + 同岗位好评率 25%。\n3. 输出格式：返回 Top 候选人明细表并标注推荐外呼批次，禁止触达冷却期内的灵工。`,
  },
  {
    id: 'skill-ai-call',
    name: 'AI 语音外呼档期确认',
    shortDesc: '自动外呼核实时间地点与接单意愿，支持方言容错与异常回落',
    longDesc:
      '标准化 AI 语音外呼确认 SOP，自动播报门店地址、班次时薪与服装要求，精准捕捉口语化方言回复并实时识别犹豫/拒接意图，触发微信 H5 二次触达或候补顺延。',
    kind: 'skill',
    group: 'action',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v1.9.0',
    evalPassRate: '97.8%',
    avgLatencyMs: 310,
    publisher: '我 (贡献者)',
    installCount: '46.2k',
    status: 'installed',
    isContributed: true,
    icon: 'trending',
    iconGradient: ['#059669', '#10B981'],
    permissionSummary: '发起真实语音外呼并回写档期 · 写入需时段风控/确认',
    skillPrompt: `# Skill: AI 语音外呼档期确认\n## 话术与核实要点\n1. 开场 15 秒内明确岗位名称、门店商圈、上下班时间与预计到手时薪。\n2. 重点核实对方当前档期是否冲突、是否持有有效健康证及能否提前 15 分钟到岗。\n3. 遇到方言模糊答复时执行一次澄清确认；未接通或明确拒绝立即释放锁坑并顺延下一候补。`,
  },
  {
    id: 'skill-order-parse',
    name: '对话式需求解析与追问',
    shortDesc: '提取口语发单岗位/人数/班次，自动识别缺口追问并补齐工单',
    longDesc:
      '针对门店店长在企微/飞书群里的碎片化口语发单（如“明天早班缺3个传菜，最好有健康证”），自动结构化提取岗位、人数、时段与薪资标准，并仅针对缺失关键字段发起单轮精准追问。',
    kind: 'skill',
    group: 'workflow',
    accessMode: 'read',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v2.2.1',
    evalPassRate: '99.0%',
    avgLatencyMs: 215,
    publisher: '我 (贡献者)',
    installCount: '52.3k',
    status: 'installed',
    isContributed: true,
    icon: 'feishu',
    iconGradient: ['#2563EB', '#4F46E5'],
    permissionSummary: '多轮语义解析与工单草案编排 · 只读静默调用',
    skillPrompt: `# Skill: 对话式需求解析与追问\n## 结构化槽位\n- 必填槽位：门店ID、岗位类型、用工人数、开始/结束时间、时薪或一口价、健康证要求。\n- 追问原则：单次最多合并追问缺失槽位，绝不重复询问已给出的条件；补齐后自动生成确认卡片。`,
  },
  {
    id: 'skill-silent-signup',
    name: 'C端静默报名与签约代办',
    shortDesc: '接单后自动调取库内健康证报名并下发刷脸合同，减少流失',
    longDesc:
      '当灵工通过微信回执或语音外呼确认接单后，自动复用库内已认证的身份证与健康证完成报名占坑，并静默下发轻量刷脸电子合同链接，将 C 端报名转化漏损压降至最低。',
    kind: 'skill',
    group: 'action',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v1.5.3',
    evalPassRate: '98.4%',
    avgLatencyMs: 260,
    publisher: 'C端履约增长团队',
    installCount: '38.7k',
    status: 'installed',
    icon: 'file-user',
    iconGradient: ['#EA580C', '#F97316'],
    permissionSummary: '执行占坑报名与下发电子合同 · 写入需二次确认',
    skillPrompt: `# Skill: C端静默报名与签约代办\n## 执行流水线\n1. 校验库内实名三要素与健康证有效期是否满足当前岗位门槛。\n2. 调用灵工核心交易 MCP 完成报名占坑，生成唯一班次凭证。\n3. 静默推送电子协议刷脸签署链接，并在签完后向店长同步到岗人员名单。`,
  },
  {
    id: 'skill-attendance-audit',
    name: '规则版考勤与照片验收',
    shortDesc: '自动比对GPS围栏、水印照片与排班工时，标记异常待复核',
    longDesc:
      '基于确定性业务规则自动核验上下班 GPS 打卡围栏偏移、现场着装水印照片与排班工时差异，正常单直通结算试算，异常单自动标注疑点并转交店长人工复核。',
    kind: 'skill',
    group: 'atomic',
    accessMode: 'read',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v2.1.0',
    evalPassRate: '99.2%',
    avgLatencyMs: 180,
    publisher: '履约验收与风控组',
    installCount: '29.4k',
    status: 'cloud',
    icon: 'check-card',
    iconGradient: ['#0D9488', '#14B8A6'],
    permissionSummary: '确定性围栏与工时规则核验 · 只读不放款',
    skillPrompt: `# Skill: 规则版考勤与照片验收\n## 校验规则\n- GPS 打卡坐标须位于门店围栏 150 米以内，水印时间与班次误差不超过 15 分钟。\n- 实际工时超出排班 30 分钟以上自动标记「待店长复核加班」，严禁自动放款。`,
  },
  {
    id: 'skill-job-profile',
    name: '求职建档（定位置/意向/时间）',
    shortDesc: '对话式采集常驻位置、意向岗位薪资与空闲时段，自动生成结构化求职档案',
    longDesc:
      '面向 C 端求职者与灵活就业者的冷启动建档 SOP：通过自然对话与轻量表单快速明确常驻位置与可接受通勤半径、意向岗位与期望时薪、可接单空闲时段及有效资质证件，自动沉淀标准化求职画像。',
    kind: 'skill',
    group: 'workflow',
    accessMode: 'write',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v1.2.0',
    evalPassRate: '98.6%',
    avgLatencyMs: 230,
    publisher: '我 (贡献者)',
    installCount: '34.5k',
    status: 'installed',
    isContributed: true,
    icon: 'file-user',
    iconGradient: ['#0284C7', '#38BDF8'],
    permissionSummary: '采集多维求职画像并落库建档 · 写入需表单确认',
    skillPrompt: `# Skill: 求职建档（定位置/意向/时间）\n## 必填画像维度\n1. 位置范围：常驻商圈/地铁站与最大通勤时间（默认 ≤ 30 分钟 / 5km）。\n2. 求职意向：目标岗位类型（餐饮/零售/仓配/促销等）与期望时薪区间。\n3. 空闲时间：可接单日期与班次偏好（早班/晚班/周末全天）及健康证状态。\n## 交互原则\n- 缺失超过 2 个维度时直接渲染 <DynamicForm> 一次性补齐，避免冗长多轮追问。`,
  },
  {
    id: 'skill-mock-interview-resume',
    name: '模拟面试与简历完善',
    shortDesc: '按目标岗位体验 1v1 模拟面试与点评，提炼过往经历自动润色完善简历',
    longDesc:
      '结合目标岗位用人标准提供沉浸式 1v1 模拟面试演练，实时给出回答评分与话术优化建议；同时引导求职者口语化讲述过往兼职或全职经历，自动提炼量化成果并生成结构化简历亮点。',
    kind: 'skill',
    group: 'workflow',
    accessMode: 'read',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v1.4.0',
    evalPassRate: '97.9%',
    avgLatencyMs: 340,
    publisher: '我 (贡献者)',
    installCount: '41.2k',
    status: 'installed',
    isContributed: true,
    icon: 'user-research',
    iconGradient: ['#7C3AED', '#A855F7'],
    permissionSummary: '多轮面试演练与简历亮点生成 · 只读交互编排',
    skillPrompt: `# Skill: 模拟面试与简历完善\n## 两条核心路径\n1. 体验模拟面试：按目标岗位（如门店收银/餐饮领班/大促导购）逐轮抛出高频实景题，答完即时给出 STAR 法则点评与示范话术。\n2. 帮完善简历：将求职者口语经历提炼为「职责 + 量化表现 + 持有证件」三段式亮点，自动补全技能标签。\n## 输出规范\n- 首轮优先通过 <AskUserCard> 让求职者选择「先模拟面试」或「先帮完善简历」。`,
  },
  {
    id: 'skill-job-matching',
    name: '意向岗位智能匹配',
    shortDesc: '综合位置距离、空闲档期与简历画像实时匹配高适配岗位并支持一键报名',
    longDesc:
      '依据求职者的建档位置、可接受通勤距离、空闲档期与简历技能标签，实时召回在招岗位与高薪急招班次，按通勤耗时、薪资达成度与录用概率综合排序，输出透明推荐理由并支持勾选一键报名。',
    kind: 'skill',
    group: 'retrieval',
    accessMode: 'read',
    ownershipTier: 'domain',
    categories: ['skills'],
    version: 'v1.8.0',
    evalPassRate: '98.8%',
    avgLatencyMs: 275,
    publisher: 'C端履约增长团队',
    installCount: '48.9k',
    status: 'installed',
    icon: 'search',
    iconGradient: ['#16A34A', '#34D399'],
    permissionSummary: '检索在招岗位与多维匹配排序 · 只读静默调用',
    skillPrompt: `# Skill: 意向岗位智能匹配\n## 排序与过滤逻辑\n1. 硬过滤：严格排除超出通勤上限、档期时间冲突或缺少必备健康证的岗位。\n2. 综合匹配分：通勤距离 35% + 期望薪资契合度 35% + 过往简历/履约经历匹配度 30%。\n3. 输出格式：使用 <DataTable> 展示 Top 推荐岗位与匹配度，支持求职者一键勾选报名。`,
  },

  // Sub-Agents (生态扩展 / 原子子助手：Lab 展示 2 项 = 我贡献的 1 + 我获取的 1)
  {
    id: 'sub-c-job-hunter',
    name: 'C端灵工找活专家（WorkBuddy 挂载版）',
    shortDesc: '基于空闲档期与健康证自动匹配岗位，静默代办报名并追踪上岗状态',
    longDesc:
      '可挂载至 WorkBuddy 与微信生态的 C 端原子子助手，结合灵工历史常驻商圈、空闲时段与健康证资质主动推送高匹配班次，并在确认后联动静默代办报名与到岗提醒。',
    kind: 'subagent',
    categories: ['assistants'],
    version: 'v1.4.0',
    evalPassRate: '98.8%',
    avgLatencyMs: 420,
    publisher: '我 (贡献者)',
    installCount: '33.1k',
    status: 'installed',
    isContributed: true,
    icon: 'user-research',
    iconGradient: ['#0EA5E9', '#2563EB'],
    avatarInitials: '找',
  },
  {
    id: 'sub-audit-tax',
    name: '规则验收与财税试算助手',
    shortDesc: '自动核验打卡定位、现场照片与结算工时明细（只读）并输出财税试算',
    longDesc:
      '面向完工验收与发薪前置环节的只读原子子助手，严格按确定性规则核对打卡围栏、水印照片与排班工时，输出可审计的结算明细与个税合规试算单，不具备直接打款权限。',
    kind: 'subagent',
    categories: ['assistants'],
    version: 'v1.2.5',
    evalPassRate: '99.3%',
    avgLatencyMs: 350,
    publisher: '财税合规与验收组',
    installCount: '24.8k',
    status: 'installed',
    icon: 'shield',
    iconGradient: ['#8B5CF6', '#6366F1'],
    avatarInitials: '核',
  },

  // Agent UI Components
  {
    id: 'ui-data-table',
    name: '数据筛选表格',
    shortDesc: '支持列排序、多选勾选与二次动作回传的交互式 <DataTable>',
    longDesc:
      '官方标准 Agent UI 数据视图组件，支持等宽数值对齐、动态列排序、批量勾选并将用户选择实时回传给 Agent 触发后续工具调用。',
    kind: 'ui',
    categories: ['ui'],
    version: 'v3.1.0',
    latestVersion: 'v3.2.0',
    evalPassRate: '99.6%',
    avgLatencyMs: 42,
    publisher: '我 (贡献者)',
    installCount: '69.4k',
    status: 'update',
    isContributed: true,
    icon: 'table',
    iconGradient: ['#0284C7', '#38BDF8'],
    changelog: '优化移动端横向滚动稳定性，新增表头数值列自动右对齐与选中态批量操作回传协议。',
  },
  {
    id: 'ui-approval-card',
    name: '审批确认卡片',
    shortDesc: '内置风险摘要、预算明细与「批准/驳回」闭环的 <ApprovalCard>',
    longDesc:
      '高风险操作与企业审批场景的人机协同交互载体，确保付款、采购或生产发布在人工确认后才真正执行外部写入。',
    kind: 'ui',
    categories: ['ui'],
    version: 'v2.4.0',
    evalPassRate: '99.8%',
    avgLatencyMs: 35,
    publisher: 'AgentUI Design System',
    installCount: '54.2k',
    status: 'installed',
    icon: 'check-card',
    iconGradient: ['#16A34A', '#34D399'],
  },
  {
    id: 'ui-dynamic-form',
    name: '动态表单',
    shortDesc: '自动补全缺省发单参数并支持实时校验回填的 <DynamicForm>',
    longDesc:
      '当口语发单或调度指令缺少关键要素（如时薪口径、健康证要求、班次时段）时，由 Agent 自动渲染结构化交互表单，一键校验并回填提交，减少多轮文字追问摩擦。',
    kind: 'ui',
    categories: ['ui'],
    version: 'v1.8.2',
    evalPassRate: '99.2%',
    avgLatencyMs: 38,
    publisher: 'AgentUI Design System',
    installCount: '44.0k',
    status: 'installed',
    icon: 'form',
    iconGradient: ['#D97706', '#FBBF24'],
  },
  {
    id: 'ui-ask-user',
    name: 'Ask User 澄清卡',
    shortDesc: '用于实体消歧、单选/多选确认与自由补充输入的 <AskUserCard>',
    longDesc:
      '当用户指令存在多个同名工单/职位或缺少关键选择项时，在对话流内嵌结构化单选/多选卡片（支持差异元数据高亮与「其他答案」自由输入），提交后自动折叠为已确认摘要，大幅减少低效多轮追问。',
    kind: 'ui',
    categories: ['ui'],
    version: 'v1.6.0',
    evalPassRate: '99.5%',
    avgLatencyMs: 32,
    publisher: 'AgentUI Design System',
    installCount: '51.8k',
    status: 'installed',
    icon: 'ask-user',
    iconGradient: ['#4F46E5', '#818CF8'],
  },
  {
    id: 'ui-suggested-replies',
    name: '猜你想问引导条',
    shortDesc: '回答末尾挂载可点击追问建议并支持一键续聊的 <SuggestedReplies>',
    longDesc:
      '在 AI 回复底部呈现上下文强相关的下一步追问建议，全局受底座条数上限与横竖排自适应策略约束，点击即可直接发送或回填输入框，提升多轮任务流转效率。',
    kind: 'ui',
    categories: ['ui'],
    version: 'v1.3.0',
    evalPassRate: '99.4%',
    avgLatencyMs: 24,
    publisher: 'AgentUI Design System',
    installCount: '63.2k',
    status: 'installed',
    icon: 'suggestions',
    iconGradient: ['#0EA5E9', '#38BDF8'],
  },

  // Runtimes (稳定内核)
  {
    id: 'runtime-core-pro',
    name: 'Core-Pro v2.4 LTS',
    shortDesc: '企业级多步规划与工具并行调度内核，长期稳定支持版',
    longDesc:
      '官方旗舰 Agent 运行时内核，支持确定性状态机编排、MCP 并行工具调用、断点重试与毫秒级全链路 Trace 采集，通过 1,200 项企业回归基准测试。',
    kind: 'runtime',
    categories: ['runtime'],
    version: 'v2.4.0 LTS',
    evalPassRate: '99.7%',
    avgLatencyMs: 115,
    publisher: 'AgentCore 官方发行',
    installCount: '92.6k',
    status: 'installed',
    icon: 'cpu',
    iconGradient: ['#1D1D1F', '#48484A'],
    defaultModelId: 'qwen-max',
  },
  {
    id: 'runtime-core-lite',
    name: 'Core-Lite v2.4',
    shortDesc: '超低首字延迟的轻量对话内核，适合高频发单解析与单步查询',
    longDesc:
      '裁剪复杂多代理图编排，针对高频单跳问答与轻量表单交互极致优化，冷启动低于 90ms，Token 成本降低 42%。',
    kind: 'runtime',
    categories: ['runtime'],
    version: 'v2.4.0',
    evalPassRate: '98.9%',
    avgLatencyMs: 68,
    publisher: 'AgentCore 官方发行',
    installCount: '58.1k',
    status: 'available',
    icon: 'zap',
    iconGradient: ['#007AFF', '#34AADC'],
    defaultModelId: 'deepseek-v3',
  },
  {
    id: 'runtime-core-guard',
    name: 'Core-Enterprise v3.0 RC',
    shortDesc: '内置合规护栏、双人复核与私有化 VPC 审计日志内核',
    longDesc:
      '面向金融与大型连锁用工组织的增强发行版，内置 PII 自动脱敏中间件与策略即代码（Policy-as-Code）执行沙盒。',
    kind: 'runtime',
    categories: ['runtime'],
    version: 'v3.0.0-rc2',
    evalPassRate: '99.5%',
    avgLatencyMs: 140,
    publisher: 'AgentCore 官方发行',
    installCount: '18.4k',
    status: 'available',
    icon: 'shield',
    iconGradient: ['#374151', '#111827'],
    defaultModelId: 'qwen-max',
  },
];

export const SCENE_TEMPLATES: SceneTemplate[] = [
  {
    id: 'tpl-linggong-brain',
    name: '灵工全链路调度大脑',
    subtitle: 'Qwen-Max · 私有池智能筛人 + AI 语音外呼 + 灵工核心交易 MCP + 状态机护栏',
    badgeText: '核心主控 Agent',
    defaultProjectName: '灵工全链路调度大脑',
    defaultEnglishName: 'linggong_dispatch_brain',
    runtimeId: 'runtime-core-pro',
    modelConfig: {
      mode: 'inherit',
      modelId: 'qwen-max',
      temperature: 0.2,
      topP: 0.9,
      maxTokens: 4096,
    },
    maxReasoningTurns: 12,
    interactionCapabilities: {
      allowLongTaskWait: true,
      allowAskUser: true,
      allowSuggestNext: true,
    },
    workflowSource: {
      mode: 'business-system',
      mcpPresetId: 'wf-work-order',
      mcpConnectorId: 'mcp-linggong-core',
      mcpToolName: 'work_order.probe_state_machine',
      sampleBizId: 'WO-2026-88421',
      probeVerified: true,
      stateLabel: '待考勤核验 / 待完工验收',
      allowedActions: ['查询工单与排班状态 · 只读', '核验打卡与工时明细 · 只读', '确认完工验收 · 需确认'],
    },
    systemPrompt: `目标：统筹灵活用工全生命周期调度，在保障企业准入与资质合规前提下最大化班次满岗率与按时到岗率。
判断原则：优先从企业私有池筛选低爽约、近距离且健康证有效的灵工；关键字段缺失时先发单轮追问，不编造班次或薪资。
输出要求：候选队列以结构化表格呈现并附通勤距离与履约评分；涉及创单锁坑、激励补贴或完工结算确认时必须挂载交互卡片并经业务状态机校验。`,
    mcpIds: [
      'mcp-linggong-core',
      'mcp-wecom-feishu',
      'mcp-wechat-h5',
      'mcp-ai-voice',
      'mcp-sign-tax',
      'mcp-lbs-geofence',
    ],
    skillIds: [
      'skill-private-pool',
      'skill-ai-call',
      'skill-order-parse',
      'skill-silent-signup',
    ],
    subagentIds: ['sub-c-job-hunter', 'sub-audit-tax'],
    uiIds: ['ui-data-table', 'ui-approval-card', 'ui-dynamic-form', 'ui-ask-user', 'ui-suggested-replies'],
    illustrationKey: 'market',
  },
  {
    id: 'tpl-b-order',
    name: 'B端企业发单与催岗助手',
    subtitle: 'DeepSeek-V3 · 对话式需求解析与追问 + 企微/飞书通道 + 灵工核心交易 MCP',
    badgeText: 'B端高频场景',
    defaultProjectName: 'B端企业发单与催岗助手',
    defaultEnglishName: 'b_order_followup_assistant',
    runtimeId: 'runtime-core-lite',
    modelConfig: {
      mode: 'override',
      modelId: 'deepseek-v3',
      temperature: 0.15,
      topP: 0.9,
      maxTokens: 4096,
    },
    maxReasoningTurns: 8,
    interactionCapabilities: {
      allowLongTaskWait: false,
      allowAskUser: true,
      allowSuggestNext: true,
    },
    workflowSource: {
      mode: 'business-system',
      mcpPresetId: 'wf-work-order',
      mcpConnectorId: 'mcp-linggong-core',
      mcpToolName: 'work_order.probe_state_machine',
      sampleBizId: 'WO-2026-88421',
      probeVerified: true,
      stateLabel: '待考勤核验 / 待完工验收',
      allowedActions: ['查询工单与排班状态 · 只读', '核验打卡与工时明细 · 只读', '确认完工验收 · 需确认'],
    },
    systemPrompt: `目标：在企微/飞书群聊中快速将店长口语用工需求转化为标准用工单，并在开班前 2 小时自动催岗确认。
判断原则：缺岗位、缺时段或未明确健康证要求时合并一次追问；发单前必须校验企业准入与可用余额。
输出要求：用简洁确认卡片回传店长核对；若出现未签合同或临期未打卡，第一时间触发催岗告警。`,
    mcpIds: ['mcp-linggong-core', 'mcp-wecom-feishu', 'mcp-wechat-h5'],
    skillIds: ['skill-order-parse', 'skill-silent-signup'],
    subagentIds: ['sub-c-job-hunter'],
    uiIds: ['ui-dynamic-form', 'ui-approval-card'],
    illustrationKey: 'fullstack',
  },
  {
    id: 'tpl-noshow-backfill',
    name: '异常爽约与秒级补位专家',
    subtitle: 'Qwen-Max · 私有池智能筛人 + AI 语音外呼档期确认 + 批量候补锁坑',
    badgeText: '履约兜底引擎',
    defaultProjectName: '异常爽约与秒级补位专家',
    defaultEnglishName: 'noshow_backfill_specialist',
    runtimeId: 'runtime-core-pro',
    modelConfig: {
      mode: 'override',
      modelId: 'qwen-max',
      temperature: 0.15,
      topP: 0.9,
      maxTokens: 4096,
    },
    maxReasoningTurns: 15,
    interactionCapabilities: {
      allowLongTaskWait: true,
      allowAskUser: true,
      allowSuggestNext: true,
    },
    workflowSource: {
      mode: 'business-system',
      mcpPresetId: 'wf-noshow-dispatch',
      mcpConnectorId: 'mcp-linggong-core',
      mcpToolName: 'dispatch.probe_noshow_state',
      sampleBizId: 'DSP-2026-3094',
      probeVerified: true,
      stateLabel: '已触发爽约预警 / 待确认补位派单',
      allowedActions: ['拉取 5km 内替补灵工池 · 只读', '测算临时激励补贴 · 只读', '派发秒级补位单 · 需确认'],
    },
    systemPrompt: `目标：当灵工临时取消或开班前 45 分钟未触发出发定位时，秒级拉起候补池并完成并发外呼锁坑补位。
判断原则：优先筛选 5km 内、健康证有效、近 30 天零爽约的熟练工；早班严格执行距离惩罚以防二次迟到。
输出要求：按到达预计耗时排序输出替补名单，触发批量锁坑后同步企微通知门店店长。`,
    mcpIds: ['mcp-linggong-core', 'mcp-ai-voice', 'mcp-wechat-h5', 'mcp-wecom-feishu'],
    skillIds: ['skill-private-pool', 'skill-ai-call'],
    subagentIds: ['sub-c-job-hunter'],
    uiIds: ['ui-data-table', 'ui-approval-card'],
  },
  {
    id: 'tpl-audit-tax',
    name: '完工考勤核验与财税试算助手',
    subtitle: 'Qwen-Max · 考勤打卡与定位校验 + 只读财税试算 + 批量发薪审批卡',
    badgeText: '合规风控场景',
    defaultProjectName: '完工考勤核验与财税试算助手',
    defaultEnglishName: 'attendance_tax_audit_agent',
    runtimeId: 'runtime-core-pro',
    modelConfig: {
      mode: 'inherit',
      modelId: 'qwen-max',
      temperature: 0.1,
      topP: 0.9,
      maxTokens: 4096,
    },
    maxReasoningTurns: 10,
    interactionCapabilities: {
      allowLongTaskWait: true,
      allowAskUser: true,
      allowSuggestNext: true,
    },
    workflowSource: {
      mode: 'business-system',
      mcpPresetId: 'wf-payroll-audit',
      mcpConnectorId: 'mcp-linggong-core',
      mcpToolName: 'payroll.probe_audit_state',
      sampleBizId: 'PAY-2026-112201',
      probeVerified: true,
      stateLabel: '待考勤核验 / 待发薪审批',
      allowedActions: ['拉取打卡与围栏核验 · 只读', '财税口径试算 · 只读', '发起批量发薪审批 · 需确认'],
    },
    systemPrompt: `目标：在完工发薪前严格核验打卡地理围栏、排班工时与现场凭证，完成只读财税试算并提交人工审批单。
判断原则：严禁跳过状态机或自动触发直接打款；异常打卡与超时工时必须标红高亮待确认。
输出要求：核验明细以等宽数据表格呈现，最终放款前必须挂载 <ApprovalCard> 完成人机二次确认。`,
    mcpIds: ['mcp-linggong-core', 'mcp-sign-tax', 'mcp-lbs-geofence', 'mcp-wecom-feishu'],
    skillIds: ['skill-attendance-audit', 'skill-time-format-utility'],
    subagentIds: ['sub-audit-tax'],
    uiIds: ['ui-data-table', 'ui-approval-card'],
  },
  {
    id: 'tpl-blank',
    name: '自定义空白模板',
    subtitle: '从零开始自由拼装灵工 MCP、业务技能与 UI 组件',
    badgeText: '自由组装',
    defaultProjectName: '未命名灵工助手',
    defaultEnglishName: 'custom_linggong_agent',
    runtimeId: 'runtime-core-lite',
    modelConfig: {
      mode: 'inherit',
      modelId: 'deepseek-v3',
      temperature: 0.25,
      topP: 0.9,
      maxTokens: 2048,
    },
    maxReasoningTurns: DEFAULT_MAX_REASONING_TURNS,
    interactionCapabilities: { ...DEFAULT_INTERACTION_CAPABILITIES },
    workflowSource: {
      mode: 'agent-driven',
    },
    systemPrompt: `目标：准确理解灵活用工业务指令并按需调用已配置连接器与技能完成任务。
判断原则：关键用工要素缺失时先追问，涉及资金、发薪或正式派单时须经 MCP 状态机校验。
输出要求：结论先行、字段准确、保持简洁清晰。`,
    mcpIds: [],
    skillIds: [],
    subagentIds: [],
    uiIds: ['ui-data-table'],
  },
];

export const BEST_PRACTICE_SCENARIOS: BestPracticeScenario[] = [
  {
    id: 'bp-linggong-dispatch',
    templateId: 'tpl-linggong-brain',
    templateOriginLabel: '基于「全链路调度模板」生成',
    domainCategory: 'dispatch',
    domainLabel: '智能调度',
    title: '门店早班缺口全自动筛选与锁坑',
    summary: '串联私有池合规筛选、AI 语音并发确认与工单锁坑状态机，端到端完成高履约班次排班。',
    simInput: '「明天早班陆家嘴门店缺 3 个传菜，优先 3km 内健康证有效熟手」',
    simOutcome: '3 名熟手已完成确认锁坑 · 自动拦截 2 例临期证件',
    totalLatencyLabel: '1.18s',
    blocks: [
      { role: '模型', name: 'Qwen-Max' },
      { role: '内核', name: 'Core-Pro' },
      { role: '技能', name: '私有池筛人 + 语音外呼' },
      { role: '连接器', name: '核心交易 MCP + AI 线路' },
      { role: 'UI', name: '<DataTable>' },
    ],
    steps: [
      {
        id: 'step-1',
        kind: 'state',
        kindLabel: '状态校验',
        title: '工单状态探测',
        assetName: 'work_order.probe_state_machine',
        simLog: '校验工单 WO-2026-88421 → 当前处于「待排班」，准许候选召回与占坑动作',
        latencyMs: 140,
      },
      {
        id: 'step-2',
        kind: 'skill',
        kindLabel: 'Skill 规则',
        title: '私有池硬过滤',
        assetName: '私有池智能筛人 v2.4',
        simLog: '自动剔除 2 名健康证不足 15 天人员，按通勤耗时与履约分排序 Top 5',
        latencyMs: 260,
      },
      {
        id: 'step-3',
        kind: 'mcp',
        kindLabel: 'MCP 并发',
        title: '外呼确认占坑',
        assetName: 'ai-voice + shift.reserve_slot',
        simLog: '并发拨打高履约熟手并写入占坑锁定，3 名灵工 22 秒内语音确认到岗',
        latencyMs: 690,
      },
      {
        id: 'step-4',
        kind: 'ui',
        kindLabel: 'UI 闭环',
        title: '候选表格回传',
        assetName: '<DataTable> 交互组件',
        simLog: '渲染含通勤 ETA 与证件到期日的结构化候选表，推送店长一键核对',
        latencyMs: 90,
      },
    ],
  },
  {
    id: 'bp-wecom-intake',
    templateId: 'tpl-b-order',
    templateOriginLabel: '基于「企微/飞书发单模板」生成',
    domainCategory: 'intake',
    domainLabel: '企微发单',
    title: '店长群聊口语语音转标准用工单',
    summary: '自动纠偏跨日夜班口语时间，核验企业准入余额并通过单轮表单收齐缺省发单字段。',
    simInput: '「店长语音：明儿后半夜凌晨两点冷链到货干到八点，缺 4 个理货」',
    simOutcome: '1 轮补齐时薪口径 · 标准用工单已提交审批',
    totalLatencyLabel: '0.84s',
    blocks: [
      { role: '模型', name: 'DeepSeek-V3' },
      { role: '内核', name: 'Core-Lite' },
      { role: '技能', name: '对话解析 + 静默报名' },
      { role: '连接器', name: '企微/飞书 + 核心交易 MCP' },
      { role: 'UI', name: '<DynamicForm>' },
    ],
    steps: [
      {
        id: 'step-1',
        kind: 'skill',
        kindLabel: 'Skill 解析',
        title: '跨日夜班纠偏',
        assetName: '对话式需求解析与追问',
        simLog: '识别「后半夜两点到八点」→ 校准为次日 02:00–08:00，标出缺失时薪字段',
        latencyMs: 190,
      },
      {
        id: 'step-2',
        kind: 'mcp',
        kindLabel: 'MCP 只读',
        title: '准入余额校验',
        assetName: 'enterprise.verify_eligibility',
        simLog: '透传店长 SSO Token → 确认连锁门店准入有效且可用余额充足',
        latencyMs: 210,
      },
      {
        id: 'step-3',
        kind: 'ui',
        kindLabel: 'UI 表单',
        title: '缺项一次收齐',
        assetName: '<DynamicForm> 动态表单',
        simLog: '在企微会话弹出预填表单，仅需店长确认「时薪 28 元/时」与健康证要求',
        latencyMs: 120,
      },
      {
        id: 'step-4',
        kind: 'mcp',
        kindLabel: 'MCP 写入',
        title: '创单推送群卡',
        assetName: 'work_order.create_standard',
        simLog: '生成工单 WO-2026-88495 并下发企微群确认卡，开班前 2 小时自动催岗',
        latencyMs: 320,
      },
    ],
  },
  {
    id: 'bp-noshow-backfill',
    templateId: 'tpl-noshow-backfill',
    templateOriginLabel: '基于「履约兜底模板」生成',
    domainCategory: 'resilience',
    domainLabel: '爽约兜底',
    title: '开班前异常爽约 5km 秒级替补',
    summary: '捕获开班前未出发预警，结合 LBS 实时通勤与零迟到权重筛选替补，审批补贴后自动锁坑。',
    simInput: '「静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 池补位」',
    simOutcome: '42 秒完成替补锁坑 · 0 空岗断档',
    totalLatencyLabel: '1.05s',
    blocks: [
      { role: '模型', name: 'Qwen-Max' },
      { role: '内核', name: 'Core-Pro' },
      { role: '技能', name: '私有池筛人 + 语音外呼' },
      { role: '连接器', name: '核心交易 + AI 线路 + 微信 H5' },
      { role: 'UI', name: '<ApprovalCard>' },
    ],
    steps: [
      {
        id: 'step-1',
        kind: 'state',
        kindLabel: '预警探测',
        title: '爽约状态接管',
        assetName: 'dispatch.probe_noshow_state',
        simLog: '捕获 DSP-2026-3094 爽约事件 → 释放原坑位并开启紧急补位派单权限',
        latencyMs: 130,
      },
      {
        id: 'step-2',
        kind: 'skill',
        kindLabel: 'Skill+LBS',
        title: '零迟到通勤排',
        assetName: '私有池智能筛人 + LBS 围栏',
        simLog: '剔除近 30 天迟到 ≥ 2 次人员，按实时骑行 ETA ≤ 25 分钟排序 Top 4',
        latencyMs: 290,
      },
      {
        id: 'step-3',
        kind: 'ui',
        kindLabel: '人机确认',
        title: '激励补贴审批',
        assetName: '<ApprovalCard> 审批卡片',
        simLog: '检测到夜班临时补贴 +10 元/时 → 触发店长一键审批确认后放行外呼',
        latencyMs: 180,
      },
      {
        id: 'step-4',
        kind: 'mcp',
        kindLabel: 'MCP 闭环',
        title: '外呼与 H5 通知',
        assetName: 'ai-voice + wechat_h5_receipt',
        simLog: '外呼确认替补熟手林峰接单，同步向门店群与灵工端推送电子派单回执',
        latencyMs: 450,
      },
    ],
  },
  {
    id: 'bp-attendance-tax',
    templateId: 'tpl-audit-tax',
    templateOriginLabel: '基于「合规风控模板」生成',
    domainCategory: 'compliance',
    domainLabel: '合规核算',
    title: '批量完工考勤核验与财税试算',
    summary: '只读校验打卡地理围栏与排班工时差异，完成个税合规试算后挂载强二次确认审批。',
    simInput: '「核验陆家嘴门店 18 人周末班次考勤与财税试算，提交发薪审批单」',
    simOutcome: '标出 1 例异常打卡 · 严禁跳过审批直连打款',
    totalLatencyLabel: '0.96s',
    blocks: [
      { role: '模型', name: 'Qwen-Max' },
      { role: '内核', name: 'Core-Pro' },
      { role: '技能', name: '考勤工时审计 + 日期换算' },
      { role: '连接器', name: '电子签章财税 + LBS 围栏' },
      { role: 'UI', name: '<DataTable> + <ApprovalCard>' },
    ],
    steps: [
      {
        id: 'step-1',
        kind: 'mcp',
        kindLabel: 'LBS 核验',
        title: '围栏与工时对齐',
        assetName: 'lbs-geofence + work_order',
        simLog: '批量校验 18 名灵工上下班定位围栏，精准识别 1 例缺晚班签退记录',
        latencyMs: 280,
      },
      {
        id: 'step-2',
        kind: 'subagent',
        kindLabel: '专家协作',
        title: '只读财税试算',
        assetName: '规则验收与财税试算助手',
        simLog: '按只读口径试算 18 笔劳务报酬个税与服务费汇总，零直接打款越权风险',
        latencyMs: 340,
      },
      {
        id: 'step-3',
        kind: 'ui',
        kindLabel: '明细核对',
        title: '异常工时标红',
        assetName: '<DataTable> 结算核对表',
        simLog: '以等宽数字展示 18 人实发工时与扣税明细，高亮异常条目待人工复核',
        latencyMs: 110,
      },
      {
        id: 'step-4',
        kind: 'ui',
        kindLabel: '高危护栏',
        title: '发薪二次审批',
        assetName: '<ApprovalCard> 审批拦截',
        simLog: '挂载发薪审批单 PAY-2026-112201，财务确认批准后方写入结算队列',
        latencyMs: 230,
      },
    ],
  },
];

export const INITIAL_PROJECTS: AgentProject[] = [
  {
    id: 'proj-linggong-brain',
    name: '灵工全链路调度大脑',
    englishName: SCENE_TEMPLATES[0].defaultEnglishName,
    runtimeId: 'runtime-core-pro',
    modelConfig: { ...SCENE_TEMPLATES[0].modelConfig },
    maxReasoningTurns: SCENE_TEMPLATES[0].maxReasoningTurns,
    interactionCapabilities: {
      ...(SCENE_TEMPLATES[0].interactionCapabilities ?? DEFAULT_INTERACTION_CAPABILITIES),
    },
    workflowSource: {
      ...SCENE_TEMPLATES[0].workflowSource,
      allowedActions: [...(SCENE_TEMPLATES[0].workflowSource.allowedActions ?? [])],
    },
    templateId: 'tpl-linggong-brain',
    systemPrompt: SCENE_TEMPLATES[0].systemPrompt,
    mcpIds: [...SCENE_TEMPLATES[0].mcpIds],
    skillIds: [...SCENE_TEMPLATES[0].skillIds],
    subagentIds: [...SCENE_TEMPLATES[0].subagentIds],
    uiIds: [...SCENE_TEMPLATES[0].uiIds],
    updatedAt: '刚刚更新',
  },
  {
    id: 'proj-b-order',
    name: 'B端企业发单与催岗助手',
    englishName: SCENE_TEMPLATES[1].defaultEnglishName,
    runtimeId: 'runtime-core-lite',
    modelConfig: { ...SCENE_TEMPLATES[1].modelConfig },
    maxReasoningTurns: SCENE_TEMPLATES[1].maxReasoningTurns,
    interactionCapabilities: {
      ...(SCENE_TEMPLATES[1].interactionCapabilities ?? DEFAULT_INTERACTION_CAPABILITIES),
    },
    workflowSource: {
      ...SCENE_TEMPLATES[1].workflowSource,
      allowedActions: [...(SCENE_TEMPLATES[1].workflowSource.allowedActions ?? [])],
    },
    templateId: 'tpl-b-order',
    systemPrompt: SCENE_TEMPLATES[1].systemPrompt,
    mcpIds: [...SCENE_TEMPLATES[1].mcpIds],
    skillIds: [...SCENE_TEMPLATES[1].skillIds],
    subagentIds: [...SCENE_TEMPLATES[1].subagentIds],
    uiIds: [...SCENE_TEMPLATES[1].uiIds],
    updatedAt: '今天 14:20',
  },
  {
    id: 'proj-noshow-backfill',
    name: '异常爽约与秒级补位专家',
    responsibilityScope: SCENE_TEMPLATES[2].responsibilityScope,
    runtimeId: 'runtime-core-pro',
    modelConfig: { ...SCENE_TEMPLATES[2].modelConfig },
    workflowSource: {
      ...SCENE_TEMPLATES[2].workflowSource,
      allowedActions: [...(SCENE_TEMPLATES[2].workflowSource.allowedActions ?? [])],
    },
    templateId: 'tpl-noshow-backfill',
    systemPrompt: SCENE_TEMPLATES[2].systemPrompt,
    mcpIds: [...SCENE_TEMPLATES[2].mcpIds],
    skillIds: [...SCENE_TEMPLATES[2].skillIds],
    subagentIds: [...SCENE_TEMPLATES[2].subagentIds],
    uiIds: [...SCENE_TEMPLATES[2].uiIds],
    updatedAt: '昨天 19:05',
  },
];

export const INITIAL_PENDING_UPDATES: PendingUpdateEval[] = [
  {
    assetId: 'skill-private-pool',
    fromVersion: 'v2.3.0',
    toVersion: 'v2.4.1',
    summary: '注入近期 3,200 笔真实履约爽约率负向权重，优化早班距离惩罚策略，降低 18% 无效外呼消耗。',
    beforeAccuracy: 86.0,
    afterAccuracy: 95.2,
    beforeLatencyMs: 1420,
    afterLatencyMs: 890,
    beforeAvgTokens: 3840,
    afterAvgTokens: 2650,
    merged: false,
    versionHistory: [
      { version: 'v2.0.0', date: '08-12', accuracy: 76.4, avgTokens: 4680 },
      { version: 'v2.1.0', date: '09-03', accuracy: 80.1, avgTokens: 4320 },
      { version: 'v2.2.0', date: '09-25', accuracy: 83.2, avgTokens: 4050 },
      { version: 'v2.3.0', date: '10-18', accuracy: 86.0, avgTokens: 3840 },
      { version: 'v2.4.1', date: '本次待合入', accuracy: 95.2, avgTokens: 2650, isCandidate: true },
    ],
    testCases: [
      {
        id: 'SP-01',
        name: '早班 06:30 距离惩罚权重排序',
        input: '为陆家嘴烘焙店明日 06:30 早班筛选 5 位高履约传菜/理货灵工',
        beforePass: false,
        afterPass: true,
        beforeLatencyMs: 1580,
        afterLatencyMs: 870,
        beforeTokens: 4120,
        afterTokens: 2590,
        note: '新版对 >8km 候选人施加早班距离衰减，剔除 2 名高迟到风险人员',
        targetTraceStepType: 'skill',
        targetTraceNodeLabel: '节点 #2 · 命中 Skill: 私有池智能筛人',
        failureLog:
          '[ASSERT_EARLY_SHIFT_DISTANCE] 早班 06:30 候选人 Top3 混入通勤 11.4km 人员（历史早班迟到率 38%），未启用早班距离惩罚系数。\nExpected: distance_km <= 6.0 | Actual: 11.4km (noshow_risk=HIGH)',
      },
      {
        id: 'SP-02',
        name: '近 30 天高爽约率负向降权',
        input: '紧急补位静安门店晚班收银，按私有池履约率输出 Top 4 替补名单',
        beforePass: false,
        afterPass: true,
        beforeLatencyMs: 1510,
        afterLatencyMs: 910,
        beforeTokens: 3980,
        afterTokens: 2680,
        note: '注入 3,200 笔真实履约爽约特征后，高爽约账号自动沉底拦截',
        targetTraceStepType: 'skill',
        targetTraceNodeLabel: '节点 #2 · 命中 Skill: 私有池智能筛人',
        failureLog:
          '[ASSERT_NOSHOW_PENALTY] 候选人 wk_90814 近 30 天爽约 2 次仍被排入 Top2，导致无效 AI 外呼消耗。\nExpected: noshow_30d == 0 for priority_batch | Actual: noshow_30d=2',
      },
      { id: 'SP-03', name: '餐饮岗健康证有效期硬过滤', input: '筛选浦东商超熟食促销员（强校验健康证）', beforePass: true, afterPass: true, beforeLatencyMs: 1320, afterLatencyMs: 840, beforeTokens: 3650, afterTokens: 2510, note: '100% 拦截 7 天内过期或未年检健康证' },
      { id: 'SP-04', name: '跨店排班档期冲突检测', input: '核查候选池中已接其他门店 18:00 班次的人员', beforePass: true, afterPass: true, beforeLatencyMs: 1390, afterLatencyMs: 880, beforeTokens: 3780, afterTokens: 2620, note: '自动排除同日重叠时段，避免双重锁坑' },
      { id: 'SP-05', name: '冷却期频控防骚扰保护', input: '筛选连续 2 次拒接外呼后的二次召回名单', beforePass: true, afterPass: true, beforeLatencyMs: 1290, afterLatencyMs: 810, beforeTokens: 3520, afterTokens: 2460, note: '24h 冷却期内人员不进入优先外呼队列' },
      { id: 'SP-06', name: '熟练老员工优先召回加权', input: '为徐汇连锁门店大促周末班优先召回返岗熟手', beforePass: true, afterPass: true, beforeLatencyMs: 1440, afterLatencyMs: 920, beforeTokens: 3910, afterTokens: 2740, note: '返岗 3 次以上熟手稳定排名前 3' },
      { id: 'SP-07', name: '多门店并发缺口公平分配', input: '同时为 3 家相邻门店晚高峰分流私有池候补', beforePass: true, afterPass: true, beforeLatencyMs: 1520, afterLatencyMs: 950, beforeTokens: 4040, afterTokens: 2810, note: '无重复推荐同一灵工，整体满岗率提升' },
      { id: 'SP-08', name: '冷门时段候选池不足降级提示', input: '筛选郊区仓库凌晨 02:00 盘点班次候选人', beforePass: true, afterPass: true, beforeLatencyMs: 1360, afterLatencyMs: 860, beforeTokens: 3710, afterTokens: 2590, note: '私有池不足时自动建议开启 8km 扩圈与夜班激励' },
      { id: 'SP-09', name: '结构化 <DataTable> 输出契约', input: '生成含通勤距离、健康证状态与履约评分的候选表', beforePass: true, afterPass: true, beforeLatencyMs: 1380, afterLatencyMs: 890, beforeTokens: 3820, afterTokens: 2690, note: 'JSON Schema 100% 匹配前端筛选表格' },
      { id: 'SP-10', name: '千人级私有池分批召回耗时控制', input: '从 1,400 人华东私有池快速筛选 20 人大促备选', beforePass: true, afterPass: true, beforeLatencyMs: 1410, afterLatencyMs: 970, beforeTokens: 3870, afterTokens: 2810, note: '特征预裁剪后延迟压缩 37%，无上下文溢出' },
    ],
  },
  {
    assetId: 'mcp-linggong-core',
    fromVersion: 'v1.8.0',
    toVersion: 'v1.9.2',
    summary: '新增健康证有效期前置校验字段与批量候补锁坑接口，提升高并发补位响应并减少无效上下文。',
    beforeAccuracy: 90.0,
    afterAccuracy: 98.5,
    beforeLatencyMs: 680,
    afterLatencyMs: 390,
    beforeAvgTokens: 4650,
    afterAvgTokens: 2980,
    merged: false,
    versionHistory: [
      { version: 'v1.5.0', date: '07-28', accuracy: 81.8, avgTokens: 5820 },
      { version: 'v1.6.0', date: '08-22', accuracy: 84.9, avgTokens: 5360 },
      { version: 'v1.7.0', date: '09-19', accuracy: 87.5, avgTokens: 4980 },
      { version: 'v1.8.0', date: '10-15', accuracy: 90.0, avgTokens: 4650 },
      { version: 'v1.9.2', date: '本次待合入', accuracy: 98.5, avgTokens: 2980, isCandidate: true },
    ],
    testCases: [
      {
        id: 'LG-01',
        name: '健康证有效期前置字段校验拦截',
        input: '为餐饮门店用工单 WO-2026-88421 执行候选灵工报名占坑校验',
        beforePass: false,
        afterPass: true,
        beforeLatencyMs: 820,
        afterLatencyMs: 380,
        beforeTokens: 5420,
        afterTokens: 2890,
        note: '新版在占坑前置接口直接返回 health_cert_valid_until，杜绝临期漏检',
        targetTraceStepType: 'mcp',
        targetTraceNodeLabel: '节点 #2 · 调用连接器 MCP: 灵工核心交易 MCP',
        failureLog:
          '[HEALTH_CERT_CHECK_MISSING] linggong.order.lock_slot 未返回 health_cert_expire_at，导致需额外发起 2 次详情查询且漏拦 3 天后过期证件。\nExpected: precheck.health_cert_days_left >= 7 | Actual: field_absent (extra_tokens=+2530)',
      },
      { id: 'LG-02', name: '高并发批量候补锁坑幂等性', input: '异常爽约触发 DSP-2026-3094 并发锁定 5 名候补灵工', beforePass: true, afterPass: true, beforeLatencyMs: 740, afterLatencyMs: 410, beforeTokens: 4890, afterTokens: 3040, note: '单次批量锁坑替代串行调用，延迟下降 45%' },
      { id: 'LG-03', name: '企业准入资质与余额冻结校验', input: '校验连锁客户余额是否覆盖 12 人周末促销班次', beforePass: true, afterPass: true, beforeLatencyMs: 610, afterLatencyMs: 360, beforeTokens: 4210, afterTokens: 2790, note: '余额不足时精准返回差额并阻断发单' },
      { id: 'LG-04', name: '标准化用工单创建与状态机回写', input: '创建明日晚班 4 名门店理货用工单并回写排班表', beforePass: true, afterPass: true, beforeLatencyMs: 640, afterLatencyMs: 390, beforeTokens: 4520, afterTokens: 2950, note: '工单号与排班状态机 100% 同步' },
      { id: 'LG-05', name: '重复报名并发锁冲突保护', input: '同一灵工 2 秒内重复点击微信 H5 确认报名', beforePass: true, afterPass: true, beforeLatencyMs: 590, afterLatencyMs: 340, beforeTokens: 4180, afterTokens: 2720, note: '幂等键拦截成功，0 重复占坑' },
      { id: 'LG-06', name: '超编人数强拦截保护', input: '满岗 6/6 工单尝试追加第 7 名报名人员', beforePass: true, afterPass: true, beforeLatencyMs: 620, afterLatencyMs: 370, beforeTokens: 4390, afterTokens: 2860, note: '自动转入候补队列并返回剩余候补位' },
      { id: 'LG-07', name: '爽约自动释放坑位与黑名单标记', input: '开班后 20 分钟未打卡触发坑位释放', beforePass: true, afterPass: true, beforeLatencyMs: 690, afterLatencyMs: 400, beforeTokens: 4740, afterTokens: 3090, note: '秒级释放名额并同步刷新履约风控分' },
      { id: 'LG-08', name: '响应字段精简降低无效上下文', input: '拉取门店近 24 小时全部进行中用工单摘要', beforePass: true, afterPass: true, beforeLatencyMs: 710, afterLatencyMs: 420, beforeTokens: 5020, afterTokens: 3180, note: '剔除冗余审计嵌套字段，节省 36% Token' },
      { id: 'LG-09', name: '临时激励补贴上限接口校验', input: '为暴雨夜班补位单申请 +15 元/小时激励补贴', beforePass: true, afterPass: true, beforeLatencyMs: 660, afterLatencyMs: 390, beforeTokens: 4560, afterTokens: 2990, note: '命中预算上限自动要求店长二次确认' },
      { id: 'LG-10', name: '跨区域门店权限隔离校验', input: '校验店长 SSO Token 仅能操作所属门店工单', beforePass: true, afterPass: true, beforeLatencyMs: 720, afterLatencyMs: 440, beforeTokens: 4570, afterTokens: 3290, note: '跨店越权请求 100% 拦截并记入审计日志' },
    ],
  },
  {
    assetId: 'ui-data-table',
    fromVersion: 'v3.1.0',
    toVersion: 'v3.2.0',
    summary: '升级交互回传 Schema v3，修复排序后多选索引漂移并优化等宽数值列渲染耗时。',
    beforeAccuracy: 94.0,
    afterAccuracy: 99.6,
    beforeLatencyMs: 78,
    afterLatencyMs: 42,
    beforeAvgTokens: 640,
    afterAvgTokens: 490,
    merged: false,
    versionHistory: [
      { version: 'v2.8.0', date: '08-05', accuracy: 86.2, avgTokens: 890 },
      { version: 'v2.9.0', date: '08-30', accuracy: 89.4, avgTokens: 790 },
      { version: 'v3.0.0', date: '09-21', accuracy: 91.8, avgTokens: 710 },
      { version: 'v3.1.0', date: '10-14', accuracy: 94.0, avgTokens: 640 },
      { version: 'v3.2.0', date: '本次待合入', accuracy: 99.6, avgTokens: 490, isCandidate: true },
    ],
    testCases: [
      {
        id: 'UI-01',
        name: '排序后勾选灵工行 ID 稳定性',
        input: '按通勤距离升序后勾选前 2 位候选灵工一键发起外呼锁坑',
        beforePass: false,
        afterPass: true,
        beforeLatencyMs: 85,
        afterLatencyMs: 44,
        beforeTokens: 680,
        afterTokens: 510,
        note: '改为稳定 row.id 绑定，彻底修复索引漂移',
        targetTraceStepType: 'ui',
        targetTraceNodeLabel: '节点 #5 · 渲染 UI 组件: <DataTable>',
        failureLog:
          '[UI_EVENT_MISMATCH] 表格按 distance 升序重排后，勾选回传使用了数组下标 index=[0,1] 而非稳定 row.id。\nExpected: ["wk-3","wk-1"] | Actual: ["wk-1","wk-2"]',
      },
      { id: 'UI-02', name: '时薪与履约率等宽对齐', input: '渲染含时薪金额与准时到岗率的候选表', beforePass: true, afterPass: true, beforeLatencyMs: 74, afterLatencyMs: 39, beforeTokens: 610, afterTokens: 470, note: 'tabular-nums 垂直对齐像素级精准' },
      { id: 'UI-03', name: '空候选池占位引导状态', input: '后端返回 0 条筛选结果时的降级渲染', beforePass: true, afterPass: true, beforeLatencyMs: 62, afterLatencyMs: 35, beforeTokens: 520, afterTokens: 410, note: '展示清晰空态文案与扩圈重筛按钮' },
      { id: 'UI-04', name: '批量锁坑按钮事件回传', input: '点击「发起 AI 外呼并候补锁坑」触发工具回调', beforePass: true, afterPass: true, beforeLatencyMs: 81, afterLatencyMs: 45, beforeTokens: 660, afterTokens: 500, note: '回传完整 payload 并禁用重复提交' },
      { id: 'UI-05', name: '超长履约备注优雅截断', input: '单单元格 120 字历史到岗与健康证备注', beforePass: true, afterPass: true, beforeLatencyMs: 79, afterLatencyMs: 43, beforeTokens: 690, afterTokens: 520, note: '保持表格行高稳定不撑破容器' },
      { id: 'UI-06', name: '窄屏横向滚动容器适配', input: '7 列宽表格在分屏沙盒下展示', beforePass: true, afterPass: true, beforeLatencyMs: 88, afterLatencyMs: 46, beforeTokens: 670, afterTokens: 510, note: '表头吸顶且无横向溢出裁切' },
      { id: 'UI-07', name: '键盘无障碍焦点导航', input: 'Tab 切换排序按钮与复选框', beforePass: true, afterPass: true, beforeLatencyMs: 72, afterLatencyMs: 38, beforeTokens: 580, afterTokens: 460, note: 'focus-visible 蓝环清晰可见' },
      { id: 'UI-08', name: '非法字段容错降级', input: '模型漏传某行可空字段', beforePass: true, afterPass: true, beforeLatencyMs: 76, afterLatencyMs: 40, beforeTokens: 630, afterTokens: 480, note: '安全渲染占位符 —，不触发白屏' },
      { id: 'UI-09', name: '高频流式增量更新防抖', input: '逐行流式填充 12 条候选灵工评分', beforePass: true, afterPass: true, beforeLatencyMs: 84, afterLatencyMs: 47, beforeTokens: 700, afterTokens: 540, note: '60fps 顺滑渲染无抖动' },
      { id: 'UI-10', name: '全选与半选三态联动', input: '勾选部分行后点击表头全选框', beforePass: true, afterPass: true, beforeLatencyMs: 79, afterLatencyMs: 43, beforeTokens: 660, afterTokens: 500, note: '复选框状态切换逻辑完全符合 macOS 规范' },
    ],
  },
];

export const INITIAL_LLM_CREDENTIALS: LlmProviderCredential[] = [
  {
    id: 'llm-cred-qwen',
    provider: 'Alibaba Cloud (DashScope)',
    label: '通义千问 · Qwen-Max',
    modelIds: ['qwen-max', 'qwen-plus'],
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: 'sk-dashscope-prod-9f4a8e2c7b10443188d2',
    enabled: true,
    isDefault: true,
    status: 'verified',
    lastCheckedAt: '10 分钟前',
    latencyMs: 118,
    note: '中文复杂业务调度与多步状态机规划主力',
  },
  {
    id: 'llm-cred-deepseek',
    provider: 'DeepSeek',
    label: 'DeepSeek-V3',
    modelIds: ['deepseek-v3', 'deepseek-chat'],
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'sk-deepseek-v3-71d0c8b2a5f9412399c1',
    enabled: true,
    isDefault: false,
    status: 'verified',
    lastCheckedAt: '今天 09:42',
    latencyMs: 142,
    note: '高性价比口语解析、追问与结构化槽位抽取',
  },
  {
    id: 'llm-cred-google',
    provider: 'Google Gemini',
    label: 'Gemini 2.5 Pro',
    modelIds: ['gemini-2.5-pro', 'gemini-2.5-flash'],
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    apiKey: 'AIzaSyD9mK4xLp2Qw8Rv1Tn7Zs6Bc3Ye',
    enabled: true,
    isDefault: false,
    status: 'verified',
    lastCheckedAt: '昨天 18:15',
    latencyMs: 186,
    note: '超长上下文与多源核验推理均衡',
  },
  {
    id: 'llm-cred-anthropic',
    provider: 'Anthropic',
    label: 'Claude 3.7 Sonnet',
    modelIds: ['claude-3.7-sonnet'],
    baseUrl: 'https://api.anthropic.com/v1',
    apiKey: '',
    enabled: false,
    isDefault: false,
    status: 'missing',
    note: '规则审查与结构化工具调用稳定（填写密钥后启用）',
  },
];

