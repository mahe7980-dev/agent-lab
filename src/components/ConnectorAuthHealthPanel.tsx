import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  KeyRound,
  Loader2,
  Play,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  AssetItem,
  ConnectorAuthConfig,
  ConnectorHealthCheckResult,
} from '../types';
import {
  CURRENT_USER_SSO_PROFILE,
  runConnectorHealthCheck,
} from '../data/mockData';

interface ConnectorAuthHealthPanelProps {
  asset: AssetItem;
  authConfig: ConnectorAuthConfig;
  result: ConnectorHealthCheckResult | null;
  onResult: (result: ConnectorHealthCheckResult) => void;
  compact?: boolean;
  accent?: 'blue' | 'emerald';
}

function getAuthFingerprint(cfg: ConnectorAuthConfig): string {
  return JSON.stringify({
    mode: cfg.mode,
    oauthClientId: cfg.oauthClientId ?? '',
    oauthScope: cfg.oauthScope ?? '',
    ssoHeaderName: cfg.ssoHeaderName ?? '',
    ssoAudience: cfg.ssoAudience ?? '',
    apiKeyHeader: cfg.apiKeyHeader ?? '',
    apiKeyValue: cfg.apiKeyValue ?? '',
  });
}

function getCredentialPreviewLine(cfg: ConnectorAuthConfig): string {
  if (cfg.mode === 'sso-passthrough') {
    const header = cfg.ssoHeaderName?.trim() || 'Authorization';
    return `模拟透传当前用户 SSO 令牌（${CURRENT_USER_SSO_PROFILE.email} · Header: ${header}）`;
  }
  if (cfg.mode === 'api-key') {
    const header = cfg.apiKeyHeader?.trim() || 'X-API-Key';
    return `模拟注入 API Key 凭证（Header: ${header}）`;
  }
  const client = cfg.oauthClientId?.trim() || '未填写 Client ID';
  return `模拟换取 OAuth 2.0 托管令牌（Client: ${client}）`;
}

export const ConnectorAuthHealthPanel: React.FC<ConnectorAuthHealthPanelProps> = ({
  asset,
  authConfig,
  result,
  onResult,
  compact = false,
  accent = 'blue',
}) => {
  const isEmerald = accent === 'emerald';
  const [testing, setTesting] = useState(false);
  const [activeStep, setActiveStep] = useState<number>(0);
  const [showRawJson, setShowRawJson] = useState(false);
  const [checkedFingerprint, setCheckedFingerprint] = useState<string | null>(
    null
  );
  const timersRef = useRef<number[]>([]);

  const currentFingerprint = useMemo(
    () => getAuthFingerprint(authConfig),
    [authConfig]
  );

  const isStale =
    Boolean(result) &&
    checkedFingerprint !== null &&
    checkedFingerprint !== currentFingerprint;

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const handshakeSteps = useMemo(() => {
    const step1 =
      authConfig.mode === 'sso-passthrough'
        ? `透传当前用户 SSO 令牌 (${CURRENT_USER_SSO_PROFILE.employeeId})`
        : authConfig.mode === 'api-key'
        ? `注入 API Key 凭证 (${authConfig.apiKeyHeader?.trim() || 'X-API-Key'})`
        : `换取 OAuth 2.0 访问令牌 (${authConfig.oauthClientId?.trim() || 'client'})`;
    return [
      step1,
      '向 MCP 网关校验权限作用域 (auth/introspect)',
      '拉取当前凭证已生效的 MCP 动作清单 (tools/list)',
    ];
  }, [authConfig]);

  const handleRunTest = () => {
    if (testing) return;
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    setTesting(true);
    setActiveStep(0);
    setShowRawJson(false);

    const t1 = window.setTimeout(() => setActiveStep(1), 220);
    const t2 = window.setTimeout(() => setActiveStep(2), 450);
    const t3 = window.setTimeout(() => {
      const nextResult = runConnectorHealthCheck(asset, authConfig);
      setTesting(false);
      setActiveStep(3);
      setCheckedFingerprint(currentFingerprint);
      onResult(nextResult);
    }, 680);

    timersRef.current = [t1, t2, t3];
  };

  const effectiveActionsCount = result
    ? result.actions.filter((a) => a.effective).length
    : 0;
  const totalActionsCount = result ? result.actions.length : 0;
  const grantedScopesCount = result
    ? result.scopes.filter((s) => s.granted).length
    : 0;

  return (
    <div
      className={
        compact
          ? 'pt-2.5 mt-2.5 border-t border-[#E5E7EB] space-y-2.5'
          : 'pt-5 border-t border-[#E5E5EA] space-y-4'
      }
    >
      {/* Header Row: Title + Primary Test Connection CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <ShieldCheck
              size={compact ? 13 : 15}
              className={`${isEmerald ? 'text-[#059669]' : 'text-[#007AFF]'} shrink-0`}
            />
            <h4
              className={`font-semibold text-[#1D1D1F] ${
                compact ? 'text-[12px]' : 'text-[14px]'
              }`}
            >
              鉴权健康度检查
            </h4>
            {isStale && !testing && (
              <span className="text-[11px] font-medium text-[#B45309] whitespace-nowrap">
                · 配置已变更，建议重新测试
              </span>
            )}
          </div>
          <p
            className={`text-[#6E6E73] mt-0.5 truncate ${
              compact ? 'text-[11px]' : 'text-[12px]'
            }`}
          >
            {getCredentialPreviewLine(authConfig)}
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunTest}
          disabled={testing}
          className={`rounded-[8px] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-65 disabled:cursor-wait ${
            compact
              ? 'h-7 px-3 text-[11.5px]'
              : 'h-8 px-3.5 text-[12.5px]'
          } ${
            result
              ? 'bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F]'
              : isEmerald
              ? 'bg-[#059669] hover:bg-[#047857] text-white'
              : 'bg-[#007AFF] hover:bg-[#0066D6] text-white'
          }`}
        >
          {testing ? (
            <>
              <Loader2 size={12.5} className="animate-spin" />
              <span>连接测试中...</span>
            </>
          ) : result ? (
            <>
              <RefreshCw size={12} />
              <span>重新测试连接</span>
            </>
          ) : (
            <>
              <Play size={11} className="fill-current" />
              <span>测试连接</span>
            </>
          )}
        </button>
      </div>

      {/* Live Multi-Step Handshake Progress */}
      {testing && (
        <div className="rounded-[10px] border border-[#E5E7EB] bg-[#FAFAFC] px-3.5 py-3 space-y-2">
          {handshakeSteps.map((label, idx) => {
            const done = idx < activeStep;
            const current = idx === activeStep;
            return (
              <div
                key={label}
                className="flex items-center gap-2 text-[12px]"
              >
                {done ? (
                  <CheckCircle2
                    size={13.5}
                    className="text-[#16A34A] shrink-0"
                  />
                ) : current ? (
                  <Loader2
                    size={13.5}
                    className="text-[#007AFF] animate-spin shrink-0"
                  />
                ) : (
                  <span className="w-[13.5px] h-[13.5px] inline-flex items-center justify-center text-[#9CA3AF] shrink-0 text-[11px]">
                    ·
                  </span>
                )}
                <span
                  className={
                    done
                      ? 'text-[#3A3A3C]'
                      : current
                      ? 'text-[#1D1D1F] font-medium'
                      : 'text-[#9CA3AF]'
                  }
                >
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty State Before First Check */}
      {!testing && !result && (
        <div className="rounded-[10px] border border-dashed border-[#D1D5DB] bg-[#FAFAFC]/70 px-3.5 py-3 text-[12px] text-[#6E6E73]">
          点击「测试连接」，系统将按当前鉴权方式模拟透传凭证至{' '}
          <code className="font-mono text-[11.5px] text-[#1D1D1F]">
            {asset.mcpEndpoint ?? `mcp://linggong.internal/${asset.id}`}
          </code>
          ，实时返回已授予的权限作用域与生效 MCP 动作清单。
        </div>
      )}

      {/* Health Check Result View */}
      {!testing && result && (
        <div className="rounded-[10px] border border-[#E5E7EB] bg-white overflow-hidden">
          {/* Status Summary Header */}
          <div
            className={`px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] ${
              result.status === 'healthy'
                ? 'bg-[#F0FDF4]/60'
                : result.status === 'partial'
                ? 'bg-[#FFFBEB]/70'
                : 'bg-[#FEF2F2]/70'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0 flex-wrap text-[12px]">
              {result.status === 'healthy' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D] whitespace-nowrap">
                  <CheckCircle2 size={14} className="shrink-0" />
                  <span>鉴权健康</span>
                </span>
              ) : result.status === 'partial' ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#B45309] whitespace-nowrap">
                  <AlertTriangle size={14} className="shrink-0" />
                  <span>部分作用域受限</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626] whitespace-nowrap">
                  <ShieldAlert size={14} className="shrink-0" />
                  <span>鉴权失败</span>
                </span>
              )}

              <span className="text-[#C7C7CC]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#3A3A3C] text-[11.5px]">
                HTTP {result.httpStatus}
              </span>
              <span className="text-[#C7C7CC]" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums text-[#3A3A3C] text-[11.5px]">
                {result.latencyMs}ms
              </span>
              <span className="text-[#C7C7CC]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#3A3A3C] text-[11.5px] tabular-nums">
                生效动作 {effectiveActionsCount}/{totalActionsCount}
              </span>
              <span className="text-[#C7C7CC] hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="text-[#8E8E93] text-[11px] font-mono tabular-nums hidden sm:inline">
                {result.checkedAt}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowRawJson((v) => !v)}
              className="text-[11.5px] font-medium text-[#007AFF] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Code2 size={12} />
              <span>{showRawJson ? '收起报文' : '查看握手报文'}</span>
            </button>
          </div>

          {/* Error Banner if Failed */}
          {result.errorMessage && (
            <div className="px-3.5 py-2.5 bg-[#FEF2F2]/40 border-b border-[#FECACA]/60 text-[12px] text-[#B91C1C]">
              {result.errorMessage}
            </div>
          )}

          {/* Credential Passthrough Receipt */}
          <div className="px-3.5 py-2.5 bg-[#FAFAFC] border-b border-[#E5E7EB] space-y-1 text-[11.5px]">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[#6E6E73] inline-flex items-center gap-1.5 shrink-0">
                <KeyRound size={11.5} className="text-[#007AFF]" />
                <span>透传身份主体</span>
              </span>
              <span className="text-[#1D1D1F] font-medium sm:text-right truncate">
                {result.actorIdentity}
              </span>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="text-[#6E6E73] shrink-0">注入请求头与状态</span>
              <span className="font-mono text-[11px] text-[#3A3A3C] sm:text-right truncate">
                {result.injectedHeaderPreview}
                <span className="text-[#9CA3AF]"> · </span>
                <span className="font-sans text-[#6E6E73]">
                  {result.tokenTtlLabel}
                </span>
              </span>
            </div>
          </div>

          {/* Returned Scopes Section */}
          <div className="px-3.5 py-3 border-b border-[#E5E7EB]">
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <span className="text-[12px] font-semibold text-[#1D1D1F]">
                返回权限作用域
              </span>
              <span className="text-[11px] text-[#6E6E73] tabular-nums">
                已授予 {grantedScopesCount}/{result.scopes.length}
              </span>
            </div>

            <div
              className={`grid gap-x-4 gap-y-1.5 ${
                compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
              }`}
            >
              {result.scopes.map((sc) => (
                <div
                  key={sc.scope}
                  className="flex items-start justify-between gap-2 py-1 border-b border-[#F2F2F7] last:border-b-0 text-[11.5px]"
                >
                  <div className="flex items-start gap-1.5 min-w-0">
                    {sc.granted ? (
                      <CheckCircle2
                        size={13}
                        className="text-[#16A34A] shrink-0 mt-0.5"
                      />
                    ) : (
                      <XCircle
                        size={13}
                        className="text-[#DC2626] shrink-0 mt-0.5"
                      />
                    )}
                    <div className="min-w-0">
                      <div
                        className={`font-mono text-[11.5px] truncate ${
                          sc.granted
                            ? 'text-[#1D1D1F] font-medium'
                            : 'text-[#9CA3AF] line-through'
                        }`}
                      >
                        {sc.scope}
                      </div>
                      <div className="text-[11px] text-[#6E6E73] truncate">
                        {sc.label}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap shrink-0 mt-0.5 ${
                      !sc.granted
                        ? 'text-[#DC2626]'
                        : sc.accessMode === 'write'
                        ? 'text-[#B45309]'
                        : 'text-[#15803D]'
                    }`}
                  >
                    {!sc.granted
                      ? '未授予'
                      : sc.accessMode === 'write'
                      ? '写入 · 已授予'
                      : '只读 · 已授予'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Effective MCP Actions List */}
          <div className="px-3.5 py-3">
            <div className="flex items-baseline justify-between gap-2 mb-2">
              <span className="text-[12px] font-semibold text-[#1D1D1F]">
                已生效的 MCP 动作清单
              </span>
              <span className="text-[11px] text-[#6E6E73] tabular-nums">
                可用 {effectiveActionsCount} 项
                {effectiveActionsCount < totalActionsCount &&
                  ` · 受限 ${totalActionsCount - effectiveActionsCount} 项`}
              </span>
            </div>

            <div className="divide-y divide-[#F2F2F7]">
              {result.actions.map((act) => (
                <div
                  key={act.name}
                  className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-[12px]"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {act.effective ? (
                      <CheckCircle2
                        size={13.5}
                        className="text-[#16A34A] shrink-0 mt-0.5"
                      />
                    ) : (
                      <XCircle
                        size={13.5}
                        className="text-[#DC2626] shrink-0 mt-0.5"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <code
                          className={`font-mono text-[11.5px] ${
                            act.effective
                              ? 'text-[#1D1D1F] font-semibold'
                              : 'text-[#9CA3AF]'
                          }`}
                        >
                          {act.name}
                        </code>
                        <span className="text-[12px] text-[#3A3A3C]">
                          {act.label}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#8E8E93] mt-0.5">
                        {act.effective ? (
                          <span>
                            依赖作用域{' '}
                            <code className="font-mono text-[#6E6E73]">
                              {act.requiredScope}
                            </code>
                          </span>
                        ) : (
                          <span className="text-[#DC2626]">{act.reason}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 pl-5 sm:pl-0 text-[11px] whitespace-nowrap">
                    <span
                      className={
                        act.accessMode === 'write'
                          ? 'text-[#B45309] font-medium'
                          : 'text-[#15803D] font-medium'
                      }
                    >
                      {act.accessMode === 'write'
                        ? act.requiresConfirm
                          ? '写入 · 需确认'
                          : '写入'
                        : '只读'}
                    </span>
                    <span className="text-[#D1D5DB]" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={`font-semibold ${
                        act.effective ? 'text-[#15803D]' : 'text-[#DC2626]'
                      }`}
                    >
                      {act.effective ? '已生效' : '未生效'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Collapsible Raw Handshake JSON */}
          {showRawJson && (
            <div className="px-3.5 pb-3 pt-1 border-t border-[#E5E7EB] bg-[#FAFAFC]">
              <pre className="rounded-[8px] bg-[#1C1C1E] text-[#E5E7EB] p-3 text-[11px] font-mono leading-relaxed overflow-x-auto max-h-[200px] overflow-y-auto">
                {JSON.stringify(result.rawPayload, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
