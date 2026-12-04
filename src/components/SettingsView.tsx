import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { LlmProviderCredential } from '../types';

interface SettingsViewProps {
  modelCredentials: LlmProviderCredential[];
  onSaveModelCredential: (cred: LlmProviderCredential) => void;
  onAddModelCredential: (cred: LlmProviderCredential) => void;
  onDeleteModelCredential: (id: string) => void;
  onSetDefaultModelCredential: (id: string) => void;
  onTestModelCredential: (id: string) => void;
  testingModelId: string | null;
}

function maskSecret(secret: string): string {
  const trimmed = secret.trim();
  if (!trimmed) return '未配置';
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 6)}••••••••${trimmed.slice(-4)}`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  modelCredentials,
  onSaveModelCredential,
  onAddModelCredential,
  onDeleteModelCredential,
  onSetDefaultModelCredential,
  onTestModelCredential,
  testingModelId,
}) => {
  const [expandedModelId, setExpandedModelId] = useState<string | null>(null);
  const [revealedModelKeys, setRevealedModelKeys] = useState<Record<string, boolean>>({});
  const [copiedModelId, setCopiedModelId] = useState<string | null>(null);
  const [modelDrafts, setModelDrafts] = useState<
    Record<string, { baseUrl: string; apiKey: string; modelsText: string }>
  >({});

  // Add custom model credential form
  const [addingModel, setAddingModel] = useState(false);
  const [newProvider, setNewProvider] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newModelIds, setNewModelIds] = useState('');
  const [newBaseUrl, setNewBaseUrl] = useState('https://api.openai.com/v1');
  const [newApiKey, setNewApiKey] = useState('');

  const configuredModelCount = useMemo(
    () => modelCredentials.filter((c) => c.apiKey.trim().length > 0 && c.enabled).length,
    [modelCredentials]
  );

  const openModelEditor = (cred: LlmProviderCredential) => {
    if (expandedModelId === cred.id) {
      setExpandedModelId(null);
      return;
    }
    setModelDrafts((prev) => ({
      ...prev,
      [cred.id]: {
        baseUrl: cred.baseUrl,
        apiKey: cred.apiKey,
        modelsText: cred.modelIds.join(', '),
      },
    }));
    setExpandedModelId(cred.id);
  };

  const handleSaveModelDraft = (cred: LlmProviderCredential) => {
    const draft = modelDrafts[cred.id];
    if (!draft) return;
    const trimmedKey = draft.apiKey.trim();
    const parsedModels = draft.modelsText
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    onSaveModelCredential({
      ...cred,
      baseUrl: draft.baseUrl.trim() || cred.baseUrl,
      apiKey: trimmedKey,
      modelIds: parsedModels.length > 0 ? parsedModels : cred.modelIds,
      enabled: trimmedKey.length > 0 ? cred.enabled || true : false,
      status:
        trimmedKey.length === 0
          ? 'missing'
          : trimmedKey === cred.apiKey && draft.baseUrl.trim() === cred.baseUrl
          ? cred.status
          : 'unverified',
    });
    setExpandedModelId(null);
  };

  const handleCopyModelKey = (id: string, apiKey: string) => {
    if (!apiKey.trim()) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(apiKey).catch(() => {});
    }
    setCopiedModelId(id);
    window.setTimeout(() => {
      setCopiedModelId((curr) => (curr === id ? null : curr));
    }, 1600);
  };

  const handleCreateCustomModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newBaseUrl.trim()) return;
    const parsedModels = newModelIds
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const trimmedKey = newApiKey.trim();

    onAddModelCredential({
      id: `llm-cred-custom-${Date.now()}`,
      provider: newProvider.trim() || 'OpenAI Compatible',
      label: newLabel.trim(),
      modelIds: parsedModels.length > 0 ? parsedModels : ['custom-model'],
      baseUrl: newBaseUrl.trim(),
      apiKey: trimmedKey,
      enabled: trimmedKey.length > 0,
      isDefault: false,
      status: trimmedKey.length > 0 ? 'unverified' : 'missing',
      note: '自定义大模型接入凭证',
      isCustom: true,
    });

    setNewProvider('');
    setNewLabel('');
    setNewModelIds('');
    setNewBaseUrl('https://api.openai.com/v1');
    setNewApiKey('');
    setAddingModel(false);
  };

  return (
    <div className="pt-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[13px] text-[#6E6E73]">
            集中托管各大模型厂商 API Key 与代理网关地址（已启用{' '}
            <span className="font-mono font-semibold text-[#1D1D1F] tabular-nums">
              {configuredModelCount}/{modelCredentials.length}
            </span>
            ），供助手编排与沙盒试跑自动注入调用
          </p>
        </div>

        <button
          type="button"
          onClick={() => setAddingModel((v) => !v)}
          className="h-8 px-3.5 rounded-full bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          {addingModel ? <X size={13} /> : <Plus size={13} strokeWidth={2.3} />}
          <span>{addingModel ? '取消新增' : '添加模型凭证'}</span>
        </button>
      </div>

      {/* Inline Create Custom LLM Credential Form */}
      {addingModel && (
        <form
          onSubmit={handleCreateCustomModel}
          className="rounded-[14px] border border-[#BFDBFE] bg-[#F8FBFF]/80 p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-[#1D1D1F]">
              接入自定义大模型凭证（OpenAI 兼容协议）
            </span>
            <span className="text-[11px] text-[#6E6E73]">
              保存后可测试端点延迟并用于助手模型路由
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-4">
              <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                显示名称 <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="text"
                required
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="如：私有化 Qwen-72B"
                className="w-full h-8.5 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                厂商 / 网关标识
              </label>
              <input
                type="text"
                value={newProvider}
                onChange={(e) => setNewProvider(e.target.value)}
                placeholder="如：Volcengine / vLLM"
                className="w-full h-8.5 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white text-[12.5px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                模型 ID（逗号分隔）
              </label>
              <input
                type="text"
                value={newModelIds}
                onChange={(e) => setNewModelIds(e.target.value)}
                placeholder="如：qwen2.5-72b-instruct"
                className="w-full h-8.5 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6">
              <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                API Base URL <span className="text-[#DC2626]">*</span>
              </label>
              <input
                type="url"
                required
                value={newBaseUrl}
                onChange={(e) => setNewBaseUrl(e.target.value)}
                placeholder="https://api.openai.com/v1"
                className="w-full h-8.5 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                API Key
              </label>
              <input
                type="password"
                value={newApiKey}
                onChange={(e) => setNewApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full h-8.5 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="w-full h-8.5 px-3 rounded-[8px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12.5px] font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                保存接入
              </button>
            </div>
          </div>
        </form>
      )}

      {/* LLM Credentials List */}
      <div className="rounded-[14px] border border-[#E5E5EA] bg-white divide-y divide-[#E5E5EA] overflow-hidden">
        {modelCredentials.map((cred) => {
          const isExpanded = expandedModelId === cred.id;
          const isTesting = testingModelId === cred.id;
          const isKeyVisible = Boolean(revealedModelKeys[cred.id]);
          const draft = modelDrafts[cred.id];

          return (
            <div key={cred.id} className="transition-colors">
              <div className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[14px] font-semibold text-[#1D1D1F]">
                      {cred.label}
                    </span>
                    <span className="text-[11.5px] text-[#8E8E93]">
                      {cred.provider}
                    </span>
                    {cred.isDefault && (
                      <span className="text-[11px] font-semibold text-[#007AFF] bg-[#EFF6FF] px-1.5 py-0.5 rounded-[5px]">
                        默认主力
                      </span>
                    )}
                    {cred.status === 'verified' ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#15803D] tabular-nums">
                        <CheckCircle2 size={12} />
                        <span>
                          已验证{cred.latencyMs ? ` · ${cred.latencyMs}ms` : ''}
                        </span>
                      </span>
                    ) : cred.status === 'unverified' ? (
                      <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-[#B45309]">
                        <AlertTriangle size={12} />
                        <span>待测试连通</span>
                      </span>
                    ) : (
                      <span className="text-[11.5px] font-medium text-[#8E8E93]">
                        未配置密钥
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#6E6E73]">
                    <span className="font-mono text-[11.5px] text-[#3A3A3C] truncate max-w-[320px]">
                      {cred.baseUrl}
                    </span>
                    <span aria-hidden="true" className="text-[#D1D5DB]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                      <span>
                        {isKeyVisible
                          ? cred.apiKey || '未配置'
                          : maskSecret(cred.apiKey)}
                      </span>
                      {cred.apiKey && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedModelKeys((prev) => ({
                                ...prev,
                                [cred.id]: !prev[cred.id],
                              }))
                            }
                            aria-label={isKeyVisible ? '隐藏密钥' : '显示密钥'}
                            className="p-0.5 text-[#8E8E93] hover:text-[#1D1D1F] cursor-pointer"
                          >
                            {isKeyVisible ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyModelKey(cred.id, cred.apiKey)}
                            aria-label="复制密钥"
                            className="p-0.5 text-[#8E8E93] hover:text-[#1D1D1F] cursor-pointer"
                          >
                            {copiedModelId === cred.id ? (
                              <Check size={12} className="text-[#16A34A]" />
                            ) : (
                              <Copy size={12} />
                            )}
                          </button>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  {!cred.isDefault && cred.enabled && cred.apiKey.trim() && (
                    <button
                      type="button"
                      onClick={() => onSetDefaultModelCredential(cred.id)}
                      className="h-7 px-2.5 rounded-[7px] bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#3A3A3C] text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap"
                    >
                      设为默认
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!cred.apiKey.trim() || isTesting}
                    onClick={() => onTestModelCredential(cred.id)}
                    className="h-7 px-2.5 rounded-[7px] border border-[#E5E7EB] bg-white hover:border-[#007AFF] hover:text-[#007AFF] disabled:opacity-45 disabled:cursor-not-allowed text-[#1D1D1F] text-[11.5px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {isTesting ? (
                      <>
                        <Loader2 size={11.5} className="animate-spin text-[#007AFF]" />
                        <span>测试中</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw size={11.5} />
                        <span>测试连通</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => openModelEditor(cred)}
                    className={`h-7 px-2.5 rounded-[7px] text-[11.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      isExpanded
                        ? 'bg-[#007AFF] text-white'
                        : 'bg-[#F2F2F7] hover:bg-[#E5E5EA] text-[#1D1D1F]'
                    }`}
                  >
                    {isExpanded ? '收起' : cred.apiKey ? '配置' : '填写密钥'}
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={cred.enabled}
                    aria-label={`启用 ${cred.label}`}
                    disabled={!cred.apiKey.trim()}
                    onClick={() =>
                      onSaveModelCredential({
                        ...cred,
                        enabled: !cred.enabled,
                      })
                    }
                    className={`w-[36px] h-[20px] rounded-full p-[2px] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0 ${
                      cred.enabled ? 'bg-[#007AFF]' : 'bg-[#D1D5DB]'
                    }`}
                  >
                    <span
                      className={`block w-[16px] h-[16px] rounded-full bg-white shadow-xs transition-transform ${
                        cred.enabled ? 'translate-x-[16px]' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Expanded Inline Model Credential Editor */}
              {isExpanded && draft && (
                <div className="px-4 pb-4 pt-3 border-t border-[#F2F2F7] bg-[#FAFAFC] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                        API Base URL
                      </label>
                      <input
                        type="url"
                        value={draft.baseUrl}
                        onChange={(e) =>
                          setModelDrafts((prev) => ({
                            ...prev,
                            [cred.id]: { ...draft, baseUrl: e.target.value },
                          }))
                        }
                        className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
                      />
                    </div>

                    <div className="sm:col-span-4">
                      <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                        API Key
                      </label>
                      <input
                        type="text"
                        value={draft.apiKey}
                        onChange={(e) =>
                          setModelDrafts((prev) => ({
                            ...prev,
                            [cred.id]: { ...draft, apiKey: e.target.value },
                          }))
                        }
                        placeholder="输入 sk-... 密钥"
                        className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
                      />
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[11.5px] font-medium text-[#3A3A3C] mb-1">
                        绑定模型 ID
                      </label>
                      <input
                        type="text"
                        value={draft.modelsText}
                        onChange={(e) =>
                          setModelDrafts((prev) => ({
                            ...prev,
                            [cred.id]: {
                              ...draft,
                              modelsText: e.target.value,
                            },
                          }))
                        }
                        className="w-full h-8 px-2.5 rounded-[8px] border border-[#D1D5DB] bg-white font-mono text-[12px] text-[#1D1D1F] focus:outline-none focus:border-[#007AFF] focus:ring-2 focus:ring-[#007AFF]/20"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div>
                      {cred.isCustom && (
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteModelCredential(cred.id);
                            setExpandedModelId(null);
                          }}
                          className="h-7 px-2.5 rounded-[7px] text-[#DC2626] hover:bg-[#FEF2F2] text-[12px] font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Trash2 size={12} />
                          <span>删除凭证</span>
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedModelId(null)}
                        className="h-7 px-3 rounded-[7px] bg-white border border-[#D1D5DB] hover:bg-[#F2F2F7] text-[#3A3A3C] text-[12px] font-medium transition-colors cursor-pointer"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveModelDraft(cred)}
                        className="h-7 px-3.5 rounded-[7px] bg-[#007AFF] hover:bg-[#0066D6] text-white text-[12px] font-semibold transition-colors cursor-pointer"
                      >
                        保存配置
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
