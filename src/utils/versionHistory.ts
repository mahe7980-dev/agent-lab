import {
  AgentProject,
  AssetItem,
  AssetVersionSnapshot,
} from '../types';
import { getConnectorToolCatalog, getDefaultAllowedTools } from '../data/mockData';

export interface DiffLineItem {
  type: 'same' | 'added' | 'removed';
  text: string;
}

/**
 * Exact LCS-based line diff between historical version (oldText) and current version (newText).
 */
export function computeLineDiff(oldText: string, newText: string): DiffLineItem[] {
  const a = oldText.split('\n');
  const b = newText.split('\n');
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLineItem[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      result.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({ type: 'removed', text: a[i] });
      i++;
    } else {
      result.push({ type: 'added', text: b[j] });
      j++;
    }
  }

  while (i < m) {
    result.push({ type: 'removed', text: a[i++] });
  }
  while (j < n) {
    result.push({ type: 'added', text: b[j++] });
  }

  return result;
}

function decrementVersion(version: string, stepsBack: number): string {
  const clean = version.replace(/^v/i, '');
  const parts = clean.split('.').map((p) => parseInt(p, 10));
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return `v1.0.${Math.max(0, 3 - stepsBack)}`;
  }
  let major = parts[0];
  let minor = parts[1];
  let patch = Number.isNaN(parts[2]) ? 0 : parts[2];

  for (let s = 0; s < stepsBack; s++) {
    if (patch > 0) {
      patch -= 1;
    } else if (minor > 0) {
      minor -= 1;
      patch = 2;
    } else if (major > 1) {
      major -= 1;
      minor = 4;
      patch = 0;
    }
  }
  return `v${major}.${minor}.${patch}`;
}

export function getAssetVersionHistory(
  asset: AssetItem,
  allAssets: AssetItem[]
): AssetVersionSnapshot[] {
  if (asset.versionHistory && asset.versionHistory.length > 0) {
    return asset.versionHistory;
  }

  const currentPrompt =
    asset.skillPrompt?.trim() ||
    `# ${asset.name}\n## 能力说明\n- ${asset.longDesc}\n- 权限边界：${
      asset.permissionSummary ?? '按最小权限执行'
    }`;

  const connectorNames =
    asset.kind === 'mcp'
      ? [asset.name]
      : asset.kind === 'skill'
      ? ['灵工核心交易 MCP', 'LBS 地理围栏与热力调度引擎']
      : ['灵工核心交易 MCP'];

  const rawTools =
    asset.kind === 'mcp'
      ? (asset.customTools && asset.customTools.length > 0
          ? asset.customTools
          : getConnectorToolCatalog(asset.id, asset.name)
        ).map((t) => ({
          name: t.name,
          accessMode: t.accessMode,
          scope: t.requiredScope,
        }))
      : [
          {
            name: 'linggong.pool.query_candidates',
            accessMode: 'read' as const,
            scope: 'pool:candidates:read',
          },
          ...(asset.accessMode === 'write'
            ? [
                {
                  name: 'linggong.order.lock_slot',
                  accessMode: 'write' as const,
                  scope: 'order:slot:write',
                },
              ]
            : []),
        ];

  const currentSnapshot: AssetVersionSnapshot = {
    version: asset.version,
    date: '当前版本',
    author: asset.publisher,
    summary: asset.changelog ?? '当前线上稳定运行配置',
    promptConfig: currentPrompt,
    mcpConfig: {
      endpoint: asset.mcpEndpoint,
      transport: asset.mcpTransport ?? (asset.kind === 'mcp' ? 'streamable-http' : undefined),
      connectors: connectorNames,
      tools: rawTools,
      permissionSummary: asset.permissionSummary,
    },
    evalPassRate: asset.evalPassRate,
    avgLatencyMs: asset.avgLatencyMs,
  };

  const prevVersion1 = decrementVersion(asset.version, 1);
  const prevVersion2 = decrementVersion(asset.version, 2);

  // Build meaningful historical Prompt diffs
  const promptLines = currentPrompt.split('\n');
  const prevPrompt1 =
    promptLines.length > 2
      ? [
          ...promptLines.slice(0, -1),
          '- <u>历史策略</u>：仅核验基础实名与距离字段，暂未启用 `health_cert_days` 强校验。',
        ].join('\n')
      : `${currentPrompt}\n- 历史版本：未附加合规前置红线`;

  const prevPrompt2 =
    promptLines.length > 1
      ? `${promptLines[0]}\n## 初始版本规则\n- 按默认距离排序返回候选队列，~~暂无爽约负向惩罚~~。`
      : `# ${asset.name} (${prevVersion2})\n- 初始版本能力定义`;

  // Build meaningful historical MCP config diffs
  const prevTools1 =
    rawTools.length > 1 ? rawTools.slice(0, rawTools.length - 1) : rawTools;
  const prevTools2 = prevTools1.slice(0, 1);

  const prevConnectors1 =
    connectorNames.length > 1 ? connectorNames.slice(0, 1) : connectorNames;

  const olderEndpoint = asset.mcpEndpoint
    ? asset.mcpEndpoint.replace(/\/v\d+$/, '/v1-beta')
    : undefined;

  const v1Snapshot: AssetVersionSnapshot = {
    version: prevVersion1,
    date: '10-18 16:40',
    author: asset.publisher,
    summary: '未包含最新合规字段校验与扩展 MCP Scope',
    promptConfig: prevPrompt1,
    mcpConfig: {
      endpoint: asset.mcpEndpoint,
      transport: currentSnapshot.mcpConfig.transport,
      connectors: prevConnectors1,
      tools: prevTools1,
      permissionSummary:
        asset.kind === 'mcp'
          ? '基础查询接口 · 只读'
          : '仅挂载主交易连接器 · 只读',
    },
    evalPassRate: `${Math.max(82, parseFloat(asset.evalPassRate) - 2.6).toFixed(1)}%`,
    avgLatencyMs: Math.round(asset.avgLatencyMs * 1.18),
  };

  const v2Snapshot: AssetVersionSnapshot = {
    version: prevVersion2,
    date: '09-24 11:15',
    author: asset.publisher,
    summary: '早期基线版本：默认工具集合与初始指令',
    promptConfig: prevPrompt2,
    mcpConfig: {
      endpoint: olderEndpoint,
      transport: asset.kind === 'mcp' ? 'sse' : undefined,
      connectors: allAssets.some((a) => a.id === 'mcp-linggong-core')
        ? ['灵工核心交易 MCP']
        : prevConnectors1,
      tools: prevTools2,
      permissionSummary: '初始只读沙盒契约',
    },
    evalPassRate: `${Math.max(76, parseFloat(asset.evalPassRate) - 5.4).toFixed(1)}%`,
    avgLatencyMs: Math.round(asset.avgLatencyMs * 1.32),
  };

  return [currentSnapshot, v1Snapshot, v2Snapshot];
}

export function getProjectVersionHistory(
  project: AgentProject,
  allAssets: AssetItem[]
): AssetVersionSnapshot[] {
  if (project.versionHistory && project.versionHistory.length > 0) {
    return project.versionHistory;
  }

  const resolveConnectorName = (id: string) =>
    allAssets.find((a) => a.id === id)?.name ?? id;

  const currentTools = project.mcpIds.flatMap((cid) => {
    const allowed =
      project.connectorAllowedTools?.[cid] ?? getDefaultAllowedTools(cid);
    const catalog = getConnectorToolCatalog(cid, resolveConnectorName(cid));
    return allowed.map((toolName) => {
      const meta = catalog.find((c) => c.name === toolName);
      return {
        name: toolName,
        accessMode: meta?.accessMode ?? ('read' as const),
        scope: meta?.requiredScope ?? 'tools:read',
      };
    });
  });

  const currentVersion = project.version ?? 'v1.4.0';

  const currentSnapshot: AssetVersionSnapshot = {
    version: currentVersion,
    date: project.updatedAt || '当前版本',
    author: '我 (贡献者)',
    summary: '当前助手编排配置（Prompt 与 MCP 权限已对齐）',
    promptConfig: project.systemPrompt,
    mcpConfig: {
      connectors: project.mcpIds.map(resolveConnectorName),
      tools: currentTools,
      permissionSummary:
        project.workflowSource.mode === 'business-system'
          ? `受控状态机 · ${project.workflowSource.stateLabel ?? '已探测'}`
          : 'Agent 自主推进模式',
    },
    evalPassRate: '98.4%',
    avgLatencyMs: 820,
  };

  const prevV1Prompt = `${project.systemPrompt
    .split('\n')
    .slice(0, -1)
    .join('\n')}\n输出要求：按标准列表输出候选信息，暂未强制校验状态机前置审批。`.trim();

  const prevV1McpIds =
    project.mcpIds.length > 1 ? project.mcpIds.slice(0, -1) : project.mcpIds;

  const prevV1Tools =
    currentTools.length > 2 ? currentTools.slice(0, -2) : currentTools;

  const v1Snapshot: AssetVersionSnapshot = {
    version: decrementVersion(currentVersion, 1),
    date: '10-21 15:10',
    author: '我 (贡献者)',
    summary: '精简后补连接器，使用早期输出规则',
    promptConfig: prevV1Prompt,
    mcpConfig: {
      connectors: prevV1McpIds.map(resolveConnectorName),
      tools: prevV1Tools,
      permissionSummary: '只读筛人与基础消息通道',
    },
    evalPassRate: '94.8%',
    avgLatencyMs: 960,
  };

  const v2Snapshot: AssetVersionSnapshot = {
    version: decrementVersion(currentVersion, 2),
    date: '09-30 10:05',
    author: '我 (贡献者)',
    summary: '初始草稿版本：仅挂载核心交易 MCP',
    promptConfig:
      '目标：辅助完成灵工排班与候选人查询。\n判断原则：优先匹配距离门店 5km 内的可用灵工。',
    mcpConfig: {
      connectors: project.mcpIds.slice(0, 1).map(resolveConnectorName),
      tools: currentTools.slice(0, 2),
      permissionSummary: '初始只读沙盒模式',
    },
    evalPassRate: '89.5%',
    avgLatencyMs: 1120,
  };

  return [currentSnapshot, v1Snapshot, v2Snapshot];
}
