export type SidebarCategory =
  | 'explore'
  | 'assistants'
  | 'skills'
  | 'connectors'
  | 'llm-credentials'
  | 'feedback'
  | 'ui'
  | 'runtime';

export type UserRole = 'contributor' | 'consumer';

export type LabVersion = 'phase1' | 'vision';

export interface UiFoundationConfig {
  version: string;
  updatedAt: string;
  bodyFontSize: 13 | 14 | 15;
  bodyFontWeight: 400 | 500;
  bodyLineHeight: 1.55 | 1.65 | 1.75;
  bodyTextColor: string;
  clampHeadings: boolean;
  linkColor: string;
  linkUnderline: 'hover' | 'always';
  enableBizEntityLinks: boolean;
  tableHeaderStyle: 'tinted' | 'minimal';
  tableTabularNums: boolean;
  tableAutoScroll: boolean;
  brandColor: string;
  successColor: string;
  warningColor: string;
  dangerColor: string;
  cardRadius: 10 | 14 | 18;
  density: 'comfortable' | 'compact';
  maxCardActions: 2 | 3;
  enforceHighRiskConfirm: boolean;
  stripRawHtml: boolean;
  askUserCollapseAfterSubmit: boolean;
  suggestedRepliesLayout: 'vertical' | 'horizontal';
  suggestedRepliesMaxCount: 3 | 4;
}

export type AssetKind = 'mcp' | 'skill' | 'subagent' | 'ui' | 'runtime';

export type SkillGroupKey = 'atomic' | 'retrieval' | 'action' | 'workflow';
export type ConnectorGroupKey = 'biz-system' | 'messaging' | 'voice' | 'compliance-lbs';
export type AssetGroupKey = SkillGroupKey | ConnectorGroupKey;

export type AccessPermissionMode = 'read' | 'write';
export type AssetOwnershipTier = 'system' | 'domain' | 'custom';

export type AssetInstallStatus = 'available' | 'installed' | 'update' | 'cloud';

export type IconGlyph =
  | 'github'
  | 'database'
  | 'terminal'
  | 'feishu'
  | 'book'
  | 'search'
  | 'excel'
  | 'presentation'
  | 'code'
  | 'table'
  | 'check-card'
  | 'form'
  | 'cpu'
  | 'zap'
  | 'shield'
  | 'user-research'
  | 'trending'
  | 'file-user'
  | 'wrench'
  | 'ask-user'
  | 'suggestions';

export type WorkflowSourceMode = 'agent-driven' | 'business-system';

export type WorkflowAuthMode = 'user-sso' | 'service-token' | 'mtls';

export type ConnectorAuthMode = 'oauth2' | 'sso-passthrough' | 'api-key';

export interface ConnectorAuthConfig {
  mode: ConnectorAuthMode;
  oauthClientId?: string;
  oauthScope?: string;
  ssoHeaderName?: string;
  ssoAudience?: string;
  apiKeyHeader?: string;
  apiKeyValue?: string;
}

export type LlmCredentialStatus = 'verified' | 'unverified' | 'missing';

export interface LlmProviderCredential {
  id: string;
  provider: string;
  label: string;
  modelIds: string[];
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
  isDefault?: boolean;
  status: LlmCredentialStatus;
  lastCheckedAt?: string;
  latencyMs?: number;
  note?: string;
  isCustom?: boolean;
}

export interface McpActionItem {
  name: string;
  label: string;
  accessMode: AccessPermissionMode;
  requiresConfirm?: boolean;
  requiredScope: string;
  effective: boolean;
  reason?: string;
}

export interface ConnectorScopeGrant {
  scope: string;
  label: string;
  accessMode: AccessPermissionMode;
  granted: boolean;
}

export interface ConnectorHealthCheckResult {
  checkedAt: string;
  status: 'healthy' | 'partial' | 'failed';
  httpStatus: number;
  latencyMs: number;
  endpoint: string;
  authMode: ConnectorAuthMode;
  credentialSummary: string;
  injectedHeaderPreview: string;
  actorIdentity: string;
  tokenTtlLabel: string;
  scopes: ConnectorScopeGrant[];
  actions: McpActionItem[];
  errorMessage?: string;
  rawPayload: Record<string, unknown>;
}

export interface ModelOption {
  id: string;
  name: string;
  provider: string;
  contextWindow: string;
  note: string;
}

export interface ModelConfig {
  mode: 'inherit' | 'override';
  modelId: string;
  temperature: number;
  topP: number;
  maxTokens: number;
}

export interface WorkflowSourceConfig {
  mode: WorkflowSourceMode;
  mcpPresetId?: string;
  mcpConnectorId?: string;
  mcpToolName?: string;
  apiEndpoint?: string;
  authMode?: WorkflowAuthMode;
  sampleBizId?: string;
  probeVerified?: boolean;
  stateLabel?: string;
  allowedActions?: string[];
}

export type McpTransportType = 'streamable-http' | 'sse' | 'stdio';

export interface CustomMcpToolDef {
  name: string;
  label: string;
  accessMode: AccessPermissionMode;
  requiresConfirm?: boolean;
  requiredScope: string;
  highRisk?: boolean;
  defaultDisabled?: boolean;
}

export interface AssetVersionSnapshot {
  version: string;
  date: string;
  author: string;
  summary: string;
  promptConfig: string;
  mcpConfig: {
    endpoint?: string;
    transport?: McpTransportType;
    connectors: string[];
    tools: Array<{
      name: string;
      accessMode: AccessPermissionMode;
      scope?: string;
    }>;
    permissionSummary?: string;
  };
  evalPassRate?: string;
  avgLatencyMs?: number;
}

export interface AssetItem {
  id: string;
  name: string;
  shortDesc: string;
  longDesc: string;
  kind: AssetKind;
  group?: AssetGroupKey;
  accessMode?: AccessPermissionMode;
  ownershipTier?: AssetOwnershipTier;
  categories: Array<'assistants' | 'skills' | 'connectors' | 'ui' | 'runtime'>;
  version: string;
  latestVersion?: string;
  evalPassRate: string; // e.g. "99.2%"
  avgLatencyMs: number;
  publisher: string;
  installCount: string;
  status: AssetInstallStatus;
  icon: IconGlyph;
  iconGradient: [string, string];
  iconTextColor?: string;
  avatarInitials?: string; // for sub-agents
  skillSlug?: string; // english slug identifier for skills
  skillPrompt?: string; // editable SKILL.md for hot reload
  mcpEndpoint?: string;
  mcpTransport?: McpTransportType;
  customTools?: CustomMcpToolDef[];
  permissionSummary?: string; // e.g. "搜索飞书文档 · 只读 / 提交审批 · 需确认"
  authStatus?: 'authorized' | 'missing-auth';
  defaultModelId?: string; // for runtimes
  customCode?: string; // for user-created Python/TS functions
  isCustom?: boolean;
  isContributed?: boolean; // true = contributed/authored by the current contributor
  changelog?: string;
  versionHistory?: AssetVersionSnapshot[];
}

export interface AgentInteractionCapabilities {
  allowLongTaskWait: boolean;
  allowAskUser: boolean;
  allowSuggestNext: boolean;
}

export interface AgentProject {
  id: string;
  name: string;
  englishName?: string;
  version?: string;
  responsibilityScope?: string;
  runtimeId: string;
  modelConfig: ModelConfig;
  maxReasoningTurns?: number;
  interactionCapabilities?: AgentInteractionCapabilities;
  workflowSource: WorkflowSourceConfig;
  templateId: string;
  systemPrompt: string;
  mcpIds: string[];
  connectorAuthConfigs?: Record<string, ConnectorAuthConfig>;
  connectorAllowedTools?: Record<string, string[]>;
  skillIds: string[];
  subagentIds: string[];
  uiIds: string[];
  updatedAt: string;
  versionHistory?: AssetVersionSnapshot[];
}

export interface SceneTemplate {
  id: string;
  name: string;
  subtitle: string;
  badgeText: string;
  defaultProjectName: string;
  defaultEnglishName?: string;
  responsibilityScope?: string;
  runtimeId: string;
  modelConfig: ModelConfig;
  maxReasoningTurns?: number;
  interactionCapabilities?: AgentInteractionCapabilities;
  workflowSource: WorkflowSourceConfig;
  systemPrompt: string;
  mcpIds: string[];
  connectorAuthConfigs?: Record<string, ConnectorAuthConfig>;
  connectorAllowedTools?: Record<string, string[]>;
  skillIds: string[];
  subagentIds: string[];
  uiIds: string[];
  illustrationKey?: 'market' | 'fullstack';
}

export type BestPracticeStepKind = 'state' | 'skill' | 'mcp' | 'ui' | 'subagent';

export interface BestPracticeStep {
  id: string;
  kind: BestPracticeStepKind;
  kindLabel: string;
  title: string;
  assetName: string;
  simLog: string;
  latencyMs: number;
}

export interface BestPracticeScenario {
  id: string;
  templateId: string;
  templateOriginLabel: string;
  domainCategory: 'dispatch' | 'intake' | 'resilience' | 'compliance';
  domainLabel: string;
  title: string;
  summary: string;
  simInput: string;
  simOutcome: string;
  totalLatencyLabel: string;
  blocks: Array<{
    role: string;
    name: string;
  }>;
  steps: BestPracticeStep[];
}

export interface EvalTestCase {
  id: string;
  name: string;
  input: string;
  beforePass: boolean;
  afterPass: boolean;
  beforeLatencyMs: number;
  afterLatencyMs: number;
  beforeTokens: number;
  afterTokens: number;
  note: string;
  failureLog?: string;
  targetTraceStepType?: 'router' | 'skill' | 'mcp' | 'subagent' | 'ui';
  targetTraceNodeLabel?: string;
}

export interface TraceJumpTarget {
  assetId: string;
  assetName: string;
  fromVersion: string;
  toVersion: string;
  testCase: EvalTestCase;
}

export interface EvalHistoryPoint {
  version: string;
  date: string;
  accuracy: number;
  avgTokens: number;
  isCandidate?: boolean;
}

export interface PendingUpdateEval {
  assetId: string;
  fromVersion: string;
  toVersion: string;
  summary: string;
  beforeAccuracy: number;
  afterAccuracy: number;
  beforeLatencyMs: number;
  afterLatencyMs: number;
  beforeAvgTokens: number;
  afterAvgTokens: number;
  versionHistory: EvalHistoryPoint[];
  testCases: EvalTestCase[];
  merged: boolean;
}

export interface TraceStep {
  id: string;
  stepNumber: number;
  type: 'router' | 'skill' | 'mcp' | 'subagent' | 'ui';
  title: string;
  assetId?: string;
  assetName?: string;
  mcpToolName?: string;
  mcpAuthStatus?: string;
  latencyMs: number;
  tokens: number;
  status: 'ok' | 'reloaded';
  summary: string;
  inputJson?: Record<string, unknown>;
  outputJson?: Record<string, unknown>;
  promptSnapshot?: string;
}

export interface DataTablePayload {
  kind: 'data-table';
  title: string;
  subtitle: string;
  columns: Array<{ key: string; label: string; align?: 'left' | 'right' }>;
  rows: Array<Record<string, string | number> & { id: string }>;
  actionLabel: string;
}

export interface ApprovalCardPayload {
  kind: 'approval-card';
  requestId: string;
  title: string;
  requester: string;
  department: string;
  amount: string;
  riskLevel: '低风险' | '需关注';
  summary: string;
  items: Array<{ label: string; value: string }>;
  decision?: 'approved' | 'rejected';
  decisionReason?: string;
}

export interface DynamicFormPayload {
  kind: 'dynamic-form';
  formId: string;
  title: string;
  subtitle: string;
  fields: Array<{
    name: string;
    label: string;
    type: 'text' | 'select' | 'textarea';
    value: string;
    options?: string[];
  }>;
  submitLabel: string;
  submitted?: boolean;
}

export interface AskUserCardPayload {
  kind: 'ask-user';
  questionId: string;
  question: string;
  selectionMode: 'single' | 'multi';
  allowOther?: boolean;
  options: Array<{
    id: string;
    title: string;
    subtitle: string;
    meta?: string;
  }>;
  submittedSelection?: string[];
  submittedOther?: string;
  cancelled?: boolean;
}

export interface SuggestedRepliesPayload {
  kind: 'suggested-replies';
  title?: string;
  suggestions: Array<{
    id: string;
    label: string;
    prompt: string;
  }>;
  clickedId?: string;
}

export type InteractiveUIPayload =
  | DataTablePayload
  | ApprovalCardPayload
  | DynamicFormPayload
  | AskUserCardPayload
  | SuggestedRepliesPayload;

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  promptSource?: string; // original user prompt for replay
  uiComponent?: InteractiveUIPayload;
  trace?: TraceStep[];
  totalLatencyMs?: number;
  totalTokens?: number;
  replayCount?: number;
  hotReloadDiffNote?: string;
  isStreaming?: boolean;
}

export type FeedbackSourceType =
  | 'explicit-playground'
  | 'explicit-enduser'
  | 'implicit-reassign'
  | 'implicit-noshow';

export type FeedbackClusterKey =
  | 'health-cert'
  | 'commute-distance'
  | 'order-parse-time'
  | 'noshow-backfill';

export interface FeedbackItem {
  id: string;
  clusterKey: FeedbackClusterKey;
  errorTypeLabel: string;
  sourceType: FeedbackSourceType;
  sourceLabel: string;
  createdAt: string;
  triggerPrompt: string;
  agentOutput: string;
  traceSummary: Array<{ step: string; detail: string }>;
  mcpCallSnapshot?: {
    tool: string;
    params: Record<string, unknown>;
  };
  humanCorrection: string;
  targetSkillId: string;
  targetSkillName: string;
  suggestedRulePatch: string;
  status: 'pending' | 'patched' | 'eval-added';
  resolutionNote?: string;
  promotedEvalId?: string;
}

export interface BenchmarkEvalCase {
  id: string;
  name: string;
  prompt: string;
  expectedBehavior: string;
  targetSkillId?: string;
  source: 'baseline' | 'playground-positive' | 'feedback-converted';
  sourceFeedbackId?: string;
  latencyMs: number;
  tokens: number;
  status: 'passed' | 'failed' | 'pending';
  lastRunAt?: string;
  note?: string;
}
