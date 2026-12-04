import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  Server,
  X,
} from 'lucide-react';
import {
  AssetItem,
  ConnectorAuthConfig,
  ConnectorAuthMode,
  ConnectorGroupKey,
  ConnectorHealthCheckResult,
  CustomMcpToolDef,
  IconGlyph,
  McpTransportType,
} from '../types';
import {
  CONNECTOR_AUTH_OPTIONS,
  CONNECTOR_GROUPS,
} from '../data/mockData';
import { SquircleIcon } from './SquircleIcon';
import { ConnectorAuthHealthPanel } from './ConnectorAuthHealthPanel';
import { ConnectorHeaderIllustration } from './EditorialIllustrations';

interface CreateConnectorModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: {
    asset: AssetItem;
    authConfig: ConnectorAuthConfig;
    healthResult: ConnectorHealthCheckResult | null;
    debugNow?: boolean;
  }) => void;
}

const CONNECTOR_GROUP_VISUALS: Record<
  ConnectorGroupKey,
  { icon: IconGlyph; gradient: [string, string] }
> = {
  'biz-system': { icon: 'database', gradient: ['#007AFF', '#0055D4'] },
  messaging: { icon: 'feishu', gradient: ['#0EA5E9', '#0284C7'] },
  voice: { icon: 'terminal', gradient: ['#6366F1', '#4F46E5'] },
  'compliance-lbs': { icon: 'shield', gradient: ['#059669', '#047857'] },
};

const TRANSPORT_OPTIONS: Array<{
  id: McpTransportType;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'streamable-http',
    label: 'Streamable HTTP',
    placeholder: 'mcp://linggong.internal/service-name/v1',
  },
  {
    id: 'sse',
    label: 'SSE (HTTP)',
    placeholder: 'https://mcp.linggong.internal/sse/service-v1',
  },
  {
    id: 'stdio',
    label: 'Stdio 本地命令',
    placeholder: 'npx -y @linggong/mcp-shift-server --env prod',
  },
];

const DEFAULT_CONNECTOR_AUTH: ConnectorAuthConfig = {
  mode: 'sso-passthrough',
  ssoHeaderName: 'Authorization',
  ssoAudience: 'linggong-mcp.internal',
};

function deriveDefaultTools(endpoint: string, name: string): CustomMcpToolDef[] {
  const prefix =
    endpoint
      .replace(/^https?:\/\/|^mcp:\/\/|^npx\s+/i, '')
      .split(/[/?\s]+/)[1]
      ?.replace(/[^a-z0-9]/gi, '_')
      .toLowerCase() || 'service';
  const displayName = name.trim() || '目标服务';
  return [
    {
      name: `${prefix}.query`,
      label: `查询「${displayName}」业务数据`,
      accessMode: 'read',
      requiresConfirm: false,
      requiredScope: `${prefix}:read`,
    },
    {
      name: `${prefix}.execute`,
      label: `执行「${displayName}」写入操作`,
      accessMode: 'write',
      requiresConfirm: true,
      requiredScope: `${prefix}:write`,
    },
  ];
}

export const CreateConnectorModal: React.FC<CreateConnectorModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState<string>('');
  const [group, setGroup] = useState<ConnectorGroupKey>('biz-system');
  const [transport, setTransport] = useState<McpTransportType>('streamable-http');
  const [endpoint, setEndpoint] = useState<string>('');
  const [shortDesc, setShortDesc] = useState<string>('');
  const [authConfig, setAuthConfig] = useState<ConnectorAuthConfig>({
    ...DEFAULT_CONNECTOR_AUTH,
  });
  const [healthResult, setHealthResult] = useState<ConnectorHealthCheckResult | null>(
    null
  );
  const [showSecret, setShowSecret] = useState<boolean>(false);

  useEffect(() => {
    if (!open) return;
    setName('');
    setGroup('biz-system');
    setTransport('streamable-http');
    setEndpoint('');
    setShortDesc('');
    setAuthConfig({ ...DEFAULT_CONNECTOR_AUTH });
    setHealthResult(null);
    setShowSecret(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const visual = CONNECTOR_GROUP_VISUALS[group];

  const derivedTools = useMemo(
    () => deriveDefaultTools(endpoint, name),
    [endpoint, name]
  );

  const draftAsset: AssetItem = useMemo(
    () => ({
      id: 'mcp-draft-custom',
      name: name.trim() || '新建 MCP 连接器',
      shortDesc: shortDesc.trim() || '标准 MCP 工具连接器服务',
      longDesc: shortDesc.trim() || '标准 MCP 工具连接器服务',
      kind: 'mcp',
      group,
      accessMode: 'read',
      ownershipTier: 'custom',
      categories: ['connectors'],
      version: 'v1.0.0',
      evalPassRate: '100%',
      avgLatencyMs: 145,
      publisher: '我 (贡献者)',
      installCount: '1',
      status: 'installed',
      icon: visual.icon,
      iconGradient: visual.gradient,
      mcpEndpoint: endpoint.trim() || 'mcp://linggong.internal/custom/v1',
      mcpTransport: transport,
      customTools: derivedTools,
      permissionSummary: '由服务端 MCP 协议自动同步可用动作',
      authStatus:
        healthResult && healthResult.status !== 'failed' ? 'authorized' : 'missing-auth',
      isCustom: true,
      isContributed: true,
    }),
    [name, shortDesc, group, visual, endpoint, transport, derivedTools, healthResult]
  );

  if (!open) return null;

  const canSubmit = name.trim().length > 0 && endpoint.trim().length > 0;

  const currentAuthMeta =
    CONNECTOR_AUTH_OPTIONS.find((opt) => opt.id === authConfig.mode) ??
    CONNECTOR_AUTH_OPTIONS[0];

  const handleAuthModeChange = (mode: ConnectorAuthMode) => {
    setHealthResult(null);
    if (mode === 'sso-passthrough') {
      setAuthConfig({
        mode,
        ssoHeaderName: authConfig.ssoHeaderName || 'Authorization',
        ssoAudience: authConfig.ssoAudience || 'linggong-mcp.internal',
      });
    } else if (mode === 'oauth2') {
      setAuthConfig({
        mode,
        oauthClientId: authConfig.oauthClientId || 'cli_lg_custom_mcp_client',
        oauthScope: authConfig.oauthScope || 'tools:read tools:write',
      });
    } else {
      setAuthConfig({
        mode,
        apiKeyHeader: authConfig.apiKeyHeader || 'X-MCP-API-Key',
        apiKeyValue: authConfig.apiKeyValue || 'vault://linggong/custom-mcp-prod',
      });
    }
  };

  const handleSubmit = (debugNow = false) => {
    if (!canSubmit) return;
    const finalId = `mcp-custom-${Date.now()}`;
    const transportLabel =
      TRANSPORT_OPTIONS.find((t) => t.id === transport)?.label ?? transport;

    const finalAsset: AssetItem = {
      ...draftAsset,
      id: finalId,
      name: name.trim(),
      shortDesc: shortDesc.trim() || `${transportLabel} MCP 连接器`,
      longDesc: `${shortDesc.trim() || `${name.trim()} MCP 服务`}（协议：${transportLabel}）。`,
      authStatus:
        healthResult && healthResult.status === 'failed'
          ? 'missing-auth'
          : 'authorized',
      customTools: derivedTools,
    };

    onCreate({
      asset: finalAsset,
      authConfig,
      healthResult,
      debugNow,
    });
  };

  const currentTransportMeta =
    TRANSPORT_OPTIONS.find((t) => t.id === transport) ?? TRANSPORT_OPTIONS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/32 backdrop-blur-[5px] flex items-center justify-center p-4 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[740px] max-h-[90vh] rounded-[20px] bg-white shadow-[0_24px_70px_rgba(0,0,0,0.22)] border border-black/[0.06] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Illustrated Emerald Single-Row Header */}
        <div className="relative px-6 py-3 border-b border-[#D1FAE5] bg-gradient-to-r from-[#ECFDF5] via-[#F4FBF8] to-[#E6F7F1] flex items-center justify-between gap-4 shrink-0 overflow-hidden">
          <div className="flex items-center gap-2.5 min-w-0 relative z-10">
            <SquircleIcon glyph={visual.icon} gradient={visual.gradient} size="sm" />
            <h2 className="text-[16.5px] font-bold tracking-[-0.02em] text-[#1D1D1F] leading-tight whitespace-nowrap">
              新建 MCP 连接器
            </h2>
          </div>

          <div className="flex items-center gap-3 shrink-0 relative z-10">
            <div className="hidden md:block w-[136px] h-[40px] shrink-0">
              <ConnectorHeaderIllustration />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="关闭新建连接器弹窗"
              className="w-8 h-8 rounded-full bg-white/85 hover:bg-white border border-[#A7F3D0]/70 text-[#4B6B60] hover:text-[#1D1D1F] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Section 1: Basic MCP Service Connection */}
          <section className="space-y-3.5">
            <div className="flex items-center gap-2">
              <Server size={14} className="text-[#059669]" />
              <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                MCP 服务接入信息
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5">
              <div className="sm:col-span-7">
                <label
                  htmlFor="connector-name-input"
                  className="block text-[12px] font-semibold text-[#1D1D1F] mb-1.5"
                >
                  连接器名称 <span className="text-[#DC2626]">*</span>
                </label>
                <input
                  id="connector-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：门店排班与补位扩展 MCP"
                  className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white text-[13.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                />
              </div>

              <div className="sm:col-span-5">
                <label
                  htmlFor="connector-group-select"
                  className="block text-[12px] font-semibold text-[#1D1D1F] mb-1.5"
                >
                  所属服务域
                </label>
                <div className="relative">
                  <select
                    id="connector-group-select"
                    value={group}
                    onChange={(e) => setGroup(e.target.value as ConnectorGroupKey)}
                    className="w-full h-9 pl-3 pr-8 rounded-[9px] border border-[#D1D5DB] bg-white text-[13px] text-[#1D1D1F] appearance-none focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15 cursor-pointer"
                  >
                    {CONNECTOR_GROUPS.map((grp) => (
                      <option key={grp.id} value={grp.id}>
                        {grp.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8E93]"
                  />
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="connector-endpoint-input"
                className="block text-[12px] font-semibold text-[#1D1D1F] mb-1.5"
              >
                传输协议与{transport === 'stdio' ? '启动命令' : ' MCP Endpoint 地址'}{' '}
                <span className="text-[#DC2626]">*</span>
              </label>
              <div className="flex items-center h-9 rounded-[9px] border border-[#D1D5DB] bg-white overflow-hidden focus-within:border-[#059669] focus-within:ring-2 focus-within:ring-[#059669]/15 transition-all">
                <div className="relative h-full bg-[#F8FAFC] border-r border-[#E5E7EB] shrink-0">
                  <select
                    aria-label="传输协议"
                    value={transport}
                    onChange={(e) => setTransport(e.target.value as McpTransportType)}
                    className="h-full pl-3 pr-7 bg-transparent text-[12.5px] font-medium text-[#1D1D1F] appearance-none focus:outline-none cursor-pointer"
                  >
                    {TRANSPORT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={13}
                    className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#6E6E73]"
                  />
                </div>
                <input
                  id="connector-endpoint-input"
                  type="text"
                  value={endpoint}
                  onChange={(e) => {
                    setHealthResult(null);
                    setEndpoint(e.target.value);
                  }}
                  placeholder={currentTransportMeta.placeholder}
                  className="flex-1 min-w-0 h-full px-3 bg-[#FAFAFC] focus:bg-white font-mono text-[12.5px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="connector-desc-input"
                className="block text-[12px] font-semibold text-[#1D1D1F] mb-1.5"
              >
                一句话能力说明{' '}
                <span className="font-normal text-[#8E8E93]">（可选）</span>
              </label>
              <input
                id="connector-desc-input"
                type="text"
                value={shortDesc}
                onChange={(e) => setShortDesc(e.target.value)}
                placeholder="说明该 MCP 服务对接的底层业务系统"
                className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white text-[13px] text-[#1D1D1F] placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
              />
            </div>
          </section>

          {/* Section 2: Auth Config + Connection Check */}
          <section className="pt-5 border-t border-[#E5E5EA] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-[13.5px] font-semibold text-[#1D1D1F]">
                  鉴权配置
                </h3>
                <p className="text-[12px] text-[#6E6E73] mt-0.5">
                  {currentAuthMeta.hint}
                </p>
              </div>

              <div className="relative shrink-0">
                <KeyRound
                  size={13.5}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#059669]"
                />
                <select
                  aria-label="鉴权方式"
                  value={authConfig.mode}
                  onChange={(e) =>
                    handleAuthModeChange(e.target.value as ConnectorAuthMode)
                  }
                  className="h-9 pl-8 pr-8 rounded-[10px] border border-[#D1D5DB] bg-white text-[13px] font-medium text-[#1D1D1F] appearance-none focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15 cursor-pointer"
                >
                  {CONNECTOR_AUTH_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8E8E93]"
                />
              </div>
            </div>

            {authConfig.mode === 'sso-passthrough' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5">
                    透传 Header 名称
                  </label>
                  <input
                    type="text"
                    value={authConfig.ssoHeaderName ?? ''}
                    onChange={(e) =>
                      setAuthConfig((prev) => ({
                        ...prev,
                        ssoHeaderName: e.target.value,
                      }))
                    }
                    placeholder="Authorization"
                    className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white font-mono text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5">
                    目标服务 Audience
                  </label>
                  <input
                    type="text"
                    value={authConfig.ssoAudience ?? ''}
                    onChange={(e) =>
                      setAuthConfig((prev) => ({
                        ...prev,
                        ssoAudience: e.target.value,
                      }))
                    }
                    placeholder="linggong-mcp.internal"
                    className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white font-mono text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>
              </div>
            )}

            {authConfig.mode === 'oauth2' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5">
                    OAuth Client ID / 应用标识
                  </label>
                  <input
                    type="text"
                    value={authConfig.oauthClientId ?? ''}
                    onChange={(e) =>
                      setAuthConfig((prev) => ({
                        ...prev,
                        oauthClientId: e.target.value,
                      }))
                    }
                    placeholder="cli_lg_custom_mcp_client"
                    className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white font-mono text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5">
                    申请权限 Scope（空格分隔）
                  </label>
                  <input
                    type="text"
                    value={authConfig.oauthScope ?? ''}
                    onChange={(e) =>
                      setAuthConfig((prev) => ({
                        ...prev,
                        oauthScope: e.target.value,
                      }))
                    }
                    placeholder="shift:vacancy:read shift:assign:write"
                    className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white font-mono text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>
              </div>
            )}

            {authConfig.mode === 'api-key' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5">
                    注入 Header 名称
                  </label>
                  <input
                    type="text"
                    value={authConfig.apiKeyHeader ?? ''}
                    onChange={(e) =>
                      setAuthConfig((prev) => ({
                        ...prev,
                        apiKeyHeader: e.target.value,
                      }))
                    }
                    placeholder="X-MCP-API-Key"
                    className="w-full h-9 px-3 rounded-[9px] border border-[#D1D5DB] bg-white font-mono text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#3A3A3C] mb-1.5">
                    API Key / Vault 密钥引用
                  </label>
                  <div className="relative">
                    <input
                      type={showSecret ? 'text' : 'password'}
                      value={authConfig.apiKeyValue ?? ''}
                      onChange={(e) =>
                        setAuthConfig((prev) => ({
                          ...prev,
                          apiKeyValue: e.target.value,
                        }))
                      }
                      placeholder="vault://linggong/custom-mcp-prod"
                      className="w-full h-9 pl-3 pr-9 rounded-[9px] border border-[#D1D5DB] bg-white font-mono text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSecret((v) => !v)}
                      aria-label={showSecret ? '隐藏密钥' : '显示密钥'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-[#1D1D1F] cursor-pointer"
                    >
                      {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Embedded Live Auth Health Check Panel */}
            <ConnectorAuthHealthPanel
              asset={draftAsset}
              authConfig={authConfig}
              result={healthResult}
              onResult={(res) => setHealthResult(res)}
              accent="emerald"
            />
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#D1FAE5] bg-[#F4FBF8] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[12px] text-[#6E6E73] tabular-nums">
            {healthResult ? (
              <span
                className={
                  healthResult.status === 'healthy'
                    ? 'text-[#15803D] font-medium'
                    : healthResult.status === 'partial'
                    ? 'text-[#B45309] font-medium'
                    : 'text-[#DC2626] font-medium'
                }
              >
                {healthResult.status === 'healthy'
                  ? `连接正常 · HTTP ${healthResult.httpStatus}`
                  : healthResult.status === 'partial'
                  ? `部分权限受限 · HTTP ${healthResult.httpStatus}`
                  : `连接测试未通过 (HTTP ${healthResult.httpStatus})，请检查凭证后重试`}
              </span>
            ) : (
              <span>填写名称与地址即可接入</span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmit(true)}
              className="h-8 px-3.5 rounded-full bg-white border border-[#A7F3D0] hover:border-[#059669] hover:text-[#059669] text-[#1D1D1F] text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <FlaskConical size={12.5} />
              <span>接入并调试</span>
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => handleSubmit(false)}
              className="h-8 px-4 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed"
            >
              接入连接器
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
