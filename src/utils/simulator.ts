import {
  AgentProject,
  AssetItem,
  ChatMessage,
  InteractiveUIPayload,
  TraceStep,
} from '../types';
import {
  CONNECTOR_AUTH_OPTIONS,
  getDefaultConnectorAuth,
  resolveEffectiveModel,
} from '../data/mockData';

export interface SimulationResult {
  content: string;
  uiComponent?: InteractiveUIPayload;
  trace: TraceStep[];
  totalLatencyMs: number;
  totalTokens: number;
  hotReloadDiffNote?: string;
}

function findAsset(assets: AssetItem[], id: string): AssetItem | undefined {
  return assets.find((a) => a.id === id);
}

function maskApiKeyValue(value?: string): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return '(未填写)';
  if (trimmed.startsWith('vault://') || trimmed.startsWith('secret://')) {
    return trimmed;
  }
  if (trimmed.length <= 4) return '••••';
  return `••••••••${trimmed.slice(-4)}`;
}

export function simulateAgentTurn(params: {
  userInput: string;
  project: AgentProject;
  assets: AssetItem[];
  skillPromptOverrides: Record<string, string>;
  isReplay?: boolean;
}): SimulationResult {
  const result = simulateAgentTurnCore(params);
  const { project, assets } = params;
  const { model, isInherited } = resolveEffectiveModel(
    project.runtimeId,
    project.modelConfig,
    assets
  );
  const wf = project.workflowSource;
  const missingAuthConnectors = project.mcpIds
    .map((id) => assets.find((a) => a.id === id))
    .filter((a): a is AssetItem => Boolean(a && a.authStatus === 'missing-auth'))
    .map((a) => a.name);

  const connectorAuth = project.mcpIds.map((id) => {
    const asset = assets.find((a) => a.id === id);
    const cfg = project.connectorAuthConfigs?.[id] ?? getDefaultConnectorAuth(id);
    const modeLabel =
      CONNECTOR_AUTH_OPTIONS.find((opt) => opt.id === cfg.mode)?.label ?? cfg.mode;
    if (cfg.mode === 'oauth2') {
      return {
        connector: asset?.name ?? id,
        authMode: modeLabel,
        clientId: cfg.oauthClientId?.trim() || '(未填写)',
        scope: cfg.oauthScope?.trim() || '(默认)',
      };
    }
    if (cfg.mode === 'sso-passthrough') {
      return {
        connector: asset?.name ?? id,
        authMode: modeLabel,
        header: cfg.ssoHeaderName?.trim() || 'Authorization',
        audience: cfg.ssoAudience?.trim() || '(默认服务)',
      };
    }
    return {
      connector: asset?.name ?? id,
      authMode: modeLabel,
      header: cfg.apiKeyHeader?.trim() || 'X-API-Key',
      credential: maskApiKeyValue(cfg.apiKeyValue),
    };
  });

  if (result.trace.length > 0) {
    const first = result.trace[0];
    result.trace[0] = {
      ...first,
      inputJson: {
        ...(first.inputJson ?? {}),
        effectiveModel: `${model.name} (${isInherited ? '继承内核默认' : '覆盖配置'})`,
        inferenceParams: {
          temperature: project.modelConfig.temperature,
          topP: project.modelConfig.topP,
          maxTokens: project.modelConfig.maxTokens,
        },
        workflowSource:
          wf.mode === 'business-system'
            ? {
                mode: 'business-system',
                mcpConnector: wf.mcpConnectorId ?? 'mcp-linggong-core',
                mcpTool: wf.mcpToolName ?? 'work_order.probe_state_machine',
                sampleBizId: wf.sampleBizId || 'WO-2026-88421',
                probeVerified: Boolean(wf.probeVerified),
                currentState: wf.stateLabel || '待业务系统确认',
                allowedActions: wf.allowedActions ?? [],
              }
            : { mode: 'agent-driven', description: '由 Agent 根据指令自主推进' },
        ...(connectorAuth.length > 0 ? { connectorAuth } : {}),
        ...(missingAuthConnectors.length > 0
          ? { authWarnings: missingAuthConnectors.map((n) => `缺少「${n}」授权，已跳过内部检索`) }
          : {}),
      },
    };

    // Enrich every MCP step with transparent Tool name, auth status & raw JSON metadata
    result.trace = result.trace.map((step) => {
      if (step.type !== 'mcp') return step;
      const connectorId = step.assetId ?? project.mcpIds[0] ?? 'mcp-linggong-core';
      const cfg =
        project.connectorAuthConfigs?.[connectorId] ??
        getDefaultConnectorAuth(connectorId);
      const authStatusLabel =
        cfg.mode === 'sso-passthrough'
          ? 'SSO 透传成功 · actor: emp_10492 · 200 OK'
          : cfg.mode === 'oauth2'
          ? `OAuth 2.0 令牌有效 · ${cfg.oauthClientId || 'app_client'} · 200 OK`
          : `API Key 鉴权通过 · ${cfg.apiKeyHeader || 'X-API-Key'} · 200 OK`;
      const rawTool =
        step.mcpToolName ??
        (typeof step.inputJson?.tool === 'string'
          ? step.inputJson.tool
          : 'query_private_talent_pool');

      return {
        ...step,
        mcpToolName: rawTool,
        mcpAuthStatus: step.mcpAuthStatus ?? authStatusLabel,
        outputJson: {
          http_status: 200,
          auth_mode: cfg.mode,
          auth_verified: true,
          ...(step.outputJson ?? {}),
        },
      };
    });
  }
  return result;
}

function simulateAgentTurnCore(params: {
  userInput: string;
  project: AgentProject;
  assets: AssetItem[];
  skillPromptOverrides: Record<string, string>;
  isReplay?: boolean;
}): SimulationResult {
  const { userInput, project, assets, skillPromptOverrides, isReplay } = params;
  const text = userInput.toLowerCase();

  const mountedMcps = project.mcpIds
    .map((id) => findAsset(assets, id))
    .filter((a): a is AssetItem => Boolean(a));
  const mountedSkills = project.skillIds
    .map((id) => findAsset(assets, id))
    .filter((a): a is AssetItem => Boolean(a));
  const mountedSubagents = project.subagentIds
    .map((id) => findAsset(assets, id))
    .filter((a): a is AssetItem => Boolean(a));
  const mountedUis = project.uiIds
    .map((id) => findAsset(assets, id))
    .filter((a): a is AssetItem => Boolean(a));

  const isJobProfile =
    text.includes('求职建档') ||
    text.includes('定位置') ||
    (text.includes('建档') && (text.includes('意向') || text.includes('时间')));
  const isMockInterviewOrResume =
    text.includes('模拟面试') || text.includes('完善简历') || text.includes('润色简历');
  const isJobMatching =
    text.includes('匹配岗位') || text.includes('意向岗位智能匹配') || text.includes('推荐高适配岗位');
  const isAskUser =
    !isMockInterviewOrResume &&
    (text.includes('澄清') ||
      text.includes('消歧') ||
      text.includes('哪个工单') ||
      text.includes('哪个职位'));
  const isSuggestedReplies =
    text.includes('猜你想问') ||
    text.includes('追问建议') ||
    text.includes('下一步建议');
  const isPayrollOrApproval =
    text.includes('发薪') ||
    text.includes('审批') ||
    text.includes('财税') ||
    text.includes('验收') ||
    text.includes('结算') ||
    text.includes('补贴');
  const isOrderCreate =
    text.includes('发单') ||
    text.includes('催岗') ||
    text.includes('口语') ||
    text.includes('表单');
  const isBackfill =
    text.includes('爽约') ||
    text.includes('补位') ||
    text.includes('外呼') ||
    text.includes('dsp-');

  const fallbackSkill =
    assets.find((a) => a.id === 'skill-private-pool') ??
    assets.find((a) => a.kind === 'skill')!;
  const fallbackMcp =
    assets.find((a) => a.id === 'mcp-linggong-core') ??
    assets.find((a) => a.kind === 'mcp')!;
  const fallbackTableUi =
    assets.find((a) => a.id === 'ui-data-table') ??
    assets.find((a) => a.kind === 'ui')!;

  // Determine matched skill and check if it has a hot-reloaded prompt
  const primarySkill =
    (isJobProfile && assets.find((s) => s.id === 'skill-job-profile')) ||
    (isMockInterviewOrResume && assets.find((s) => s.id === 'skill-mock-interview-resume')) ||
    (isJobMatching && assets.find((s) => s.id === 'skill-job-matching')) ||
    (isOrderCreate && mountedSkills.find((s) => s.id === 'skill-order-parse')) ||
    (isPayrollOrApproval && mountedSkills.find((s) => s.id === 'skill-attendance-audit')) ||
    (isBackfill && mountedSkills.find((s) => s.id === 'skill-ai-call')) ||
    mountedSkills.find((s) => s.id === 'skill-private-pool') ||
    mountedSkills[0] ||
    fallbackSkill;

  const activeSkillPrompt =
    skillPromptOverrides[primarySkill.id] ?? primarySkill.skillPrompt ?? '';
  const hasHotReload = Boolean(skillPromptOverrides[primarySkill.id]);

  // Extract a custom rule hint if user modified SKILL.md
  let customDirectiveNote = '';
  if (hasHotReload) {
    const lines = activeSkillPrompt
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l.length > 0 && !l.startsWith('#'));
    const lastLine = lines[lines.length - 1] || '';
    customDirectiveNote = lastLine.slice(0, 56);
  }

  // Case 0-C1: 求职建档（定位置/意向/时间）
  if (isJobProfile) {
    const profileSkill = assets.find((s) => s.id === 'skill-job-profile') ?? primarySkill;
    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '意图识别与槽位缺口检测',
        latencyMs: 78,
        tokens: 164,
        status: 'ok',
        summary: '识别为「C 端求职建档」，检测到缺少精确通勤半径与可接单时段，拉起结构化建档表单',
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'skill',
        title: `命中 Skill: ${profileSkill.name}`,
        assetId: profileSkill.id,
        assetName: profileSkill.name,
        latencyMs: hasHotReload ? 185 : 230,
        tokens: 460,
        status: hasHotReload ? 'reloaded' : 'ok',
        summary: hasHotReload
          ? '按热重载规则补充求职建档必填校验项'
          : '合并采集常驻位置、目标岗位薪资与空闲档期三要素，减少多轮文字追问',
        promptSnapshot: activeSkillPrompt,
      },
      {
        id: 'step-3',
        stepNumber: 3,
        type: 'ui',
        title: '渲染 UI 组件: <DynamicForm>',
        assetId: 'ui-dynamic-form',
        assetName: '动态表单',
        latencyMs: 36,
        tokens: 175,
        status: 'ok',
        summary: '渲染求职建档表单，提交后写入求职画像并立即触发高适配岗位匹配',
        outputJson: {
          component: 'DynamicForm',
          formId: 'c-job-profile-init',
          fieldCount: 3,
        },
      },
    ];

    return {
      content: hasHotReload
        ? `已按热重载后的「${profileSkill.name}」（新增约束：${customDirectiveNote}）生成求职建档表单，确认位置、意向与空闲档期后即可为你精准匹配高薪岗位：`
        : '已为你开启 **求职快速建档**。请确认下方的常驻位置、意向岗位与空闲档期，提交后即可沉淀你的专属求职画像并自动匹配附近高适配岗位：',
      uiComponent: {
        kind: 'dynamic-form',
        formId: 'c-job-profile-init',
        title: '求职建档（定位置 · 意向 · 时间）',
        subtitle: '提交后自动保存求职档案，并同步用于后续模拟面试与智能匹配岗位',
        submitLabel: '保存求职档案并匹配岗位',
        fields: [
          {
            name: 'location',
            label: '常驻位置与通勤范围',
            type: 'text',
            value: '上海浦东 · 世纪大道地铁站周边 5km 内（≤30分钟）',
          },
          {
            name: 'intent',
            label: '意向岗位与期望薪资',
            type: 'select',
            value: '连锁零售理货 / 餐饮服务 · ¥26–32/小时',
            options: [
              '连锁零售理货 / 餐饮服务 · ¥26–32/小时',
              '商超大促导购 / 活动协助 · ¥28–35/小时',
              '仓配分拣 / 夜间盘点 · ¥30–38/小时',
            ],
          },
          {
            name: 'schedule',
            label: '空闲可接单时段与资质',
            type: 'textarea',
            value: '工作日 17:30–22:30 晚班、周末全天均可接单；已持有有效餐饮健康证。',
          },
        ],
      },
      trace,
      totalLatencyMs: trace.reduce((acc, s) => acc + s.latencyMs, 0),
      totalTokens: trace.reduce((acc, s) => acc + s.tokens, 0),
    };
  }

  // Case 0-C2: 模拟面试与简历完善
  if (isMockInterviewOrResume) {
    const coachSkill =
      assets.find((s) => s.id === 'skill-mock-interview-resume') ?? primarySkill;
    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '意图识别与求职辅导路由',
        latencyMs: 82,
        tokens: 170,
        status: 'ok',
        summary: '识别为「模拟面试体验 / 简历完善」，优先引导用户选择训练模式',
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'skill',
        title: `命中 Skill: ${coachSkill.name}`,
        assetId: coachSkill.id,
        assetName: coachSkill.name,
        latencyMs: hasHotReload ? 280 : 340,
        tokens: 580,
        status: hasHotReload ? 'reloaded' : 'ok',
        summary: hasHotReload
          ? '已按热重载指令更新面试评分维度与简历亮点提炼模板'
          : '结合求职建档画像准备 STAR 模拟面试题库与简历量化润色规则',
        promptSnapshot: activeSkillPrompt,
      },
      {
        id: 'step-3',
        stepNumber: 3,
        type: 'ui',
        title: '渲染 UI 组件: <AskUserCard>',
        assetId: 'ui-ask-user',
        assetName: 'Ask User 澄清卡',
        latencyMs: 32,
        tokens: 142,
        status: 'ok',
        summary: '渲染路径选择卡，引导求职者快速进入模拟面试或一键简历润色',
      },
    ];

    return {
      content: hasHotReload
        ? `已按热重载后的「${coachSkill.name}」（${customDirectiveNote}）结合你的建档意向（**连锁零售理货 / 餐饮服务**）做好准备，请选择本次优先体验的环节：`
        : '已读取你的求职意向（**上海浦东 · 连锁零售 / 餐饮服务，持有效健康证**）。你可以先体验一轮 5 分钟实战模拟面试，或让我直接帮你把过往经历润色成高通过率简历：',
      uiComponent: {
        kind: 'ask-user',
        questionId: 'ask-interview-or-resume',
        question: '本次想先体验哪一项求职加速服务？',
        selectionMode: 'single',
        allowOther: true,
        options: [
          {
            id: 'mock-interview',
            title: '体验 1v1 模拟面试（连锁门店高频 3 题）',
            subtitle: '覆盖客流高峰应对、收银/理货协作与排班稳定性，逐题给出评分与示范话术',
            meta: '约 5 分钟 · 语音/文字均可',
          },
          {
            id: 'polish-resume',
            title: '帮我完善并润色简历（提炼量化亮点）',
            subtitle: '把口语化兼职经历整理为标准简历条目，自动补充健康证与熟练技能标签',
            meta: '一键生成 · 提升 32% 录用率',
          },
        ],
      },
      trace,
      totalLatencyMs: trace.reduce((acc, s) => acc + s.latencyMs, 0),
      totalTokens: trace.reduce((acc, s) => acc + s.tokens, 0),
    };
  }

  // Case 0-C3: 意向岗位智能匹配
  if (isJobMatching) {
    const matchSkill = assets.find((s) => s.id === 'skill-job-matching') ?? primarySkill;
    const coreMcp = mountedMcps.find((m) => m.id === 'mcp-linggong-core') ?? fallbackMcp;
    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '意图识别与人岗匹配路由',
        latencyMs: 76,
        tokens: 158,
        status: 'ok',
        summary: '识别为「意向岗位智能匹配」，读取求职档案（位置/薪资/档期/健康证）',
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'mcp',
        title: `调用连接器 MCP: ${coreMcp.name}`,
        assetId: coreMcp.id,
        assetName: coreMcp.name,
        latencyMs: 168,
        tokens: 340,
        status: 'ok',
        summary: '拉取浦东世纪大道 5km 范围内晚班与周末在招岗位（共召回 14 个）',
        inputJson: {
          tool: 'linggong.jobs.search_by_profile',
          center: '浦东·世纪大道',
          radiusKm: 5,
          minHourlyRate: 26,
          hasHealthCert: true,
        },
        outputJson: {
          recalledCount: 14,
          filteredBySchedule: 4,
          topRecommended: 4,
        },
      },
      {
        id: 'step-3',
        stepNumber: 3,
        type: 'skill',
        title: `命中 Skill: ${matchSkill.name}`,
        assetId: matchSkill.id,
        assetName: matchSkill.name,
        latencyMs: hasHotReload ? 220 : 275,
        tokens: 510,
        status: hasHotReload ? 'reloaded' : 'ok',
        summary: hasHotReload
          ? '按热重载规则重新加权计算人岗综合匹配度'
          : '综合通勤距离 35% + 薪资契合度 35% + 简历经历 30% 输出 Top 4 高适配岗位',
        promptSnapshot: activeSkillPrompt,
      },
      {
        id: 'step-4',
        stepNumber: 4,
        type: 'ui',
        title: '渲染 UI 组件: <DataTable>',
        assetId: 'ui-data-table',
        assetName: '数据筛选表格',
        latencyMs: 42,
        tokens: 210,
        status: 'ok',
        summary: '渲染高适配岗位推荐表，支持按薪资/距离排序并一键勾选静默报名',
      },
    ];

    return {
      content: hasHotReload
        ? `已按热重载后的「${matchSkill.name}」（${customDirectiveNote}）为你重新计算匹配度，筛选出 4 个最契合你位置与档期的高适配岗位：`
        : '已根据你的求职档案（**世纪大道 5km 内 · 晚班/周末档期 · 持健康证**）从 14 个在招班次中精选出 **4 个高适配岗位**，支持直接勾选一键报名：',
      uiComponent: {
        kind: 'data-table',
        title: '意向岗位智能匹配推荐（Top 4）',
        subtitle: '已过滤超距与档期冲突岗位，勾选后可调用库内健康证静默报名',
        actionLabel: '一键报名选中岗位',
        columns: [
          { key: 'role', label: '岗位与门店', align: 'left' },
          { key: 'shift', label: '班次时段', align: 'left' },
          { key: 'distance', label: '通勤距离', align: 'right' },
          { key: 'rate', label: '时薪标准', align: 'right' },
          { key: 'matchScore', label: '匹配度', align: 'right' },
        ],
        rows: [
          {
            id: 'job-01',
            role: '盒马陆家嘴店 · 晚班理货',
            shift: '今日 17:30–22:30',
            distance: '1.6 km',
            rate: '¥30/小时',
            matchScore: '98%',
          },
          {
            id: 'job-02',
            role: '正大广场烘焙店 · 传菜协助',
            shift: '周六 09:30–18:30',
            distance: '2.1 km',
            rate: '¥28/小时',
            matchScore: '95%',
          },
          {
            id: 'job-03',
            role: '世纪汇商超 · 大促导购',
            shift: '周日 10:00–19:00',
            distance: '0.9 km',
            rate: '¥32/小时',
            matchScore: '94%',
          },
          {
            id: 'job-04',
            role: '八佰伴连锁餐饮 · 前厅收银',
            shift: '明日 18:00–22:30',
            distance: '1.4 km',
            rate: '¥29/小时',
            matchScore: '91%',
          },
        ],
      },
      trace,
      totalLatencyMs: trace.reduce((acc, s) => acc + s.latencyMs, 0),
      totalTokens: trace.reduce((acc, s) => acc + s.tokens, 0),
    };
  }

  // Case 0A: Ask User Entity Disambiguation Card (<AskUserCard>)
  if (isAskUser) {
    const coreMcp =
      mountedMcps.find((m) => m.id === 'mcp-linggong-core') ?? fallbackMcp;
    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '意图识别与实体消歧检测',
        latencyMs: 84,
        tokens: 176,
        status: 'ok',
        summary: '检测到门店简称命中 2 个相近在招用工单，触发 Ask User 澄清选择卡',
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'mcp',
        title: `调用连接器 MCP: ${coreMcp.name}`,
        assetId: coreMcp.id,
        assetName: coreMcp.name,
        latencyMs: 162,
        tokens: 310,
        status: 'ok',
        summary: '拉取陆家嘴门店明日早班全部在招工单列表（命中 2 条近似记录）',
        inputJson: {
          tool: 'linggong.order.search_open',
          storeKeyword: '陆家嘴',
          shift: '明日早班',
        },
        outputJson: {
          matchedCount: 2,
          orderIds: ['WO-2026-88421', 'WO-2026-88418'],
        },
      },
      {
        id: 'step-3',
        stepNumber: 3,
        type: 'ui',
        title: '渲染 UI 组件: <AskUserCard>',
        assetId: 'ui-ask-user',
        assetName: 'Ask User 澄清卡',
        latencyMs: 32,
        tokens: 145,
        status: 'ok',
        summary: '渲染单选消歧卡片并附加差异字段（缺口人数与更新时间），等待用户确认',
        outputJson: {
          component: 'AskUserCard',
          questionId: 'ask-wo-disambiguate',
          selectionMode: 'single',
          optionCount: 2,
        },
      },
    ];

    return {
      content:
        '查询到陆家嘴门店明日早班存在 **2 个相近的在招用工单**，为避免锁错坑位，请确认本次要启动筛人的具体工单：',
      uiComponent: {
        kind: 'ask-user',
        questionId: 'ask-wo-disambiguate',
        question: '没有找到名称完全为“陆家嘴餐饮早班”的唯一工单，以下哪个是要启动筛人的工单？',
        selectionMode: 'single',
        allowOther: true,
        options: [
          {
            id: 'WO-2026-88421',
            title: 'WO-2026-88421 餐饮传菜/理货（早班）',
            subtitle: '陆家嘴正大店，¥28/小时，缺口 5 人，06:30–14:30',
            meta: '刚更新 · 强校健康证',
          },
          {
            id: 'WO-2026-88418',
            title: 'WO-2026-88418 烘焙后厨协助（早班）',
            subtitle: '陆家嘴正大店，¥28/小时，缺口 2 人，06:30–14:30',
            meta: '招募中 · 昨日创建',
          },
        ],
      },
      trace,
      totalLatencyMs: trace.reduce((acc, s) => acc + s.latencyMs, 0),
      totalTokens: trace.reduce((acc, s) => acc + s.tokens, 0),
    };
  }

  // Case 0B: Suggested Replies Follow-up Bar (<SuggestedReplies>)
  if (isSuggestedReplies) {
    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '对话总结与下一步动作推荐',
        latencyMs: 92,
        tokens: 210,
        status: 'ok',
        summary: '基于当前门店班次状态生成 3~4 条可执行追问建议',
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'ui',
        title: '渲染 UI 组件: <SuggestedReplies>',
        assetId: 'ui-suggested-replies',
        assetName: '猜你想问引导条',
        latencyMs: 24,
        tokens: 118,
        status: 'ok',
        summary: '按全局底座条数上限与布局规范渲染可点击追问条，点击即自动发问',
        outputJson: {
          component: 'SuggestedReplies',
          suggestionCount: 4,
          clickBehavior: 'send_immediately',
        },
      },
    ];

    return {
      content:
        '已完成陆家嘴门店明日班次巡检：当前早班用工单 **WO-2026-88421** 尚缺 **5 人**，周末班次有 **18 人考勤待验收**。你可以直接点击下方追问建议继续下一步操作：',
      uiComponent: {
        kind: 'suggested-replies',
        title: '猜你想问',
        suggestions: [
          {
            id: 'sg-1',
            label: '为陆家嘴门店明日早班（WO-2026-88421）从私有池筛选 Top 5 高履约灵工',
            prompt: '为陆家嘴门店明日早班（WO-2026-88421）从私有池智能筛选高履约候选灵工并输出排序表',
          },
          {
            id: 'sg-2',
            label: '解析门店口语发单并补齐标准化用工单要素表单',
            prompt: '店长发单：明天早班陆家嘴门店缺 5 个传菜理货，帮我校验余额并补齐标准化用工单表单',
          },
          {
            id: 'sg-3',
            label: '核验周末班次 18 人考勤并提交批量发薪审批单',
            prompt: '核验陆家嘴门店 18 人周末班次考勤与财税试算，提交批量发薪审批单（PAY-2026-112201）',
          },
          {
            id: 'sg-4',
            label: '模拟静安门店晚班异常爽约，启动 5km 秒级补位筛人',
            prompt: '静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 私有池筛选高履约替补并准备外呼锁坑',
          },
        ],
      },
      trace,
      totalLatencyMs: trace.reduce((acc, s) => acc + s.latencyMs, 0),
      totalTokens: trace.reduce((acc, s) => acc + s.tokens, 0),
    };
  }

  // Case 1: Payroll / Attendance Audit & Approval Card
  if (isPayrollOrApproval) {
    const taxMcp =
      mountedMcps.find((m) => m.id === 'mcp-sign-tax') ||
      mountedMcps.find((m) => m.id === 'mcp-linggong-core') ||
      mountedMcps[0] ||
      fallbackMcp;
    const approvalUi = mountedUis.find((u) => u.id === 'ui-approval-card');
    const auditSubagent = mountedSubagents.find((s) => s.id === 'sub-audit-tax');

    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '意图识别与风控路由',
        latencyMs: 88,
        tokens: 186,
        status: 'ok',
        summary: '识别为「完工考勤验收与批量发薪审批」，触发人机确认与财税状态机护栏',
        inputJson: { query: userInput, runtime: project.runtimeId },
        outputJson: {
          intent: 'payroll_audit_approval',
          confidence: 0.989,
          requiresHumanConfirm: true,
        },
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'skill',
        title: `命中 Skill: ${primarySkill.name}`,
        assetId: primarySkill.id,
        assetName: primarySkill.name,
        latencyMs: hasHotReload ? 195 : 230,
        tokens: 580,
        status: hasHotReload ? 'reloaded' : 'ok',
        summary: hasHotReload
          ? '已热重载最新 SKILL.md 验收规则，追加水印与工时异常复核项'
          : '校验 GPS 围栏打卡、现场照片与排班工时差异，标记 0 笔高危异常',
        promptSnapshot: activeSkillPrompt,
      },
      {
        id: 'step-3',
        stepNumber: 3,
        type: 'mcp',
        title: `调用连接器 MCP: ${taxMcp.name}`,
        assetId: taxMcp.id,
        assetName: taxMcp.name,
        latencyMs: 184,
        tokens: 340,
        status: 'ok',
        summary: '只读拉取考勤打卡明细与个税合规试算结果 #PAY-2026-112201',
        inputJson: {
          tool: 'linggong.tax.preview_payroll_batch',
          batchId: 'PAY-2026-112201',
          storeName: '上海陆家嘴正大店',
          workerCount: 18,
        },
        outputJson: {
          batchId: 'PAY-2026-112201',
          totalAmountCNY: 16480,
          gpsVerifiedCount: 18,
          taxCompliance: 'PASSED',
        },
      },
      ...(auditSubagent
        ? [
            {
              id: 'step-3b',
              stepNumber: 4,
              type: 'subagent' as const,
              title: `协同助手: ${auditSubagent.name}`,
              assetId: auditSubagent.id,
              assetName: auditSubagent.name,
              latencyMs: 240,
              tokens: 390,
              status: 'ok' as const,
              summary: '只读复核 18 笔工时与三要素实名一致性，确认税筹通道合规',
            },
          ]
        : []),
      {
        id: 'step-4',
        stepNumber: auditSubagent ? 5 : 4,
        type: 'ui',
        title: '渲染 UI 组件: <ApprovalCard>',
        assetId: approvalUi?.id ?? 'ui-approval-card',
        assetName: approvalUi?.name ?? '审批确认卡片',
        latencyMs: 36,
        tokens: 210,
        status: 'ok',
        summary: '挂载完工验收与批量发薪审批卡片，挂起等待财务/店长人工放行',
        outputJson: {
          component: 'ApprovalCard',
          requestId: 'PAY-2026-112201',
          interactiveActions: ['approve', 'reject'],
        },
      },
    ];

    const totalLatencyMs = trace.reduce((acc, s) => acc + s.latencyMs, 0);
    const totalTokens = trace.reduce((acc, s) => acc + s.tokens, 0);

    const content = hasHotReload
      ? `已按热重载后的「${primarySkill.name}」规则完成 18 名灵工考勤围栏与财税试算核验（应用新约束：${customDirectiveNote}）。实名三要素与打卡定位全部通过，请在下方审批卡片中确认是否正式提交发薪审批流：`
      : `已完成批次 **#PAY-2026-112201**（18 名灵工、合计 144 核定工时）的 GPS 围栏、现场水印照片与个税代扣试算核验。因涉及正式资金放款，系统已按财税合规状态机挂起，请直接点击下方「批准通过」或「驳回」：`;

    return {
      content,
      uiComponent: {
        kind: 'approval-card',
        requestId: 'PAY-2026-112201',
        title: '陆家嘴门店周末班次完工验收与批量发薪单',
        requester: '林嘉航 · 灵工调度运营',
        department: '华东连锁门店运营部',
        amount: '¥16,480.00',
        riskLevel: '低风险',
        summary: hasHotReload
          ? '已按热重载规范完成 GPS 150m 围栏与水印二次核验，0 笔异常工时，可直接进入财税放款审批。'
          : '18 名灵工全部完成电子签约、GPS 围栏打卡及完工照片核验，实名三要素与税筹通道校验通过。',
        items: [
          { label: '关联用工单', value: 'WO-2026-88421' },
          { label: '核定总工时', value: '144.0 小时（18 人）' },
          { label: '考勤与资质', value: 'GPS & 健康证 100% 通过' },
          { label: '财税审批流', value: '店长复核 → 财务放款' },
        ],
      },
      trace,
      totalLatencyMs,
      totalTokens,
      hotReloadDiffNote:
        isReplay && hasHotReload
          ? `已应用热重载后的 ${primarySkill.name} 指令（延迟优化 -35ms，新增水印复核摘要）`
          : undefined,
    };
  }

  // Case 2: B-side conversational order parsing / Dynamic Form
  if (isOrderCreate) {
    const coreMcp =
      mountedMcps.find((m) => m.id === 'mcp-linggong-core') ||
      mountedMcps[0] ||
      fallbackMcp;
    const imMcp = mountedMcps.find((m) => m.id === 'mcp-wecom-feishu');

    const trace: TraceStep[] = [
      {
        id: 'step-1',
        stepNumber: 1,
        type: 'router',
        title: '意图识别与槽位路由',
        latencyMs: 96,
        tokens: 198,
        status: 'ok',
        summary: '识别为「B端门店口语发单解析 + 缺口槽位补齐」，调度需求解析技能与核心交易 MCP',
        inputJson: { query: userInput },
        outputJson: { intent: 'b_side_order_create', orderRef: 'WO-2026-88421' },
      },
      {
        id: 'step-2',
        stepNumber: 2,
        type: 'mcp',
        title: `调用连接器 MCP: ${coreMcp.name}`,
        assetId: coreMcp.id,
        assetName: coreMcp.name,
        latencyMs: 225,
        tokens: 490,
        status: 'ok',
        summary: '完成门店企业准入与可用余额校验，拉取标准岗位模板',
        inputJson: {
          tool: 'linggong.trade.precheck_enterprise_balance',
          storeId: 'ST-SH-019',
          role: '餐饮传菜/理货',
          headcount: 5,
        },
        outputJson: {
          enterpriseStatus: 'VERIFIED',
          availableBalanceCNY: 84200,
          missingSlots: ['hourlyRate', 'healthCertRequired'],
        },
      },
      {
        id: 'step-3',
        stepNumber: 3,
        type: 'skill',
        title: `命中 Skill: ${primarySkill.name}`,
        assetId: primarySkill.id,
        assetName: primarySkill.name,
        latencyMs: hasHotReload ? 205 : 245,
        tokens: 610,
        status: hasHotReload ? 'reloaded' : 'ok',
        summary: hasHotReload
          ? '按热重载指令优化了单轮追问字段合并规则'
          : '已提取岗位/人数/早班时段，识别缺少时薪标准与健康证要求',
        promptSnapshot: activeSkillPrompt,
      },
      ...(imMcp
        ? [
            {
              id: 'step-3b',
              stepNumber: 4,
              type: 'mcp' as const,
              title: `调用连接器 MCP: ${imMcp.name}`,
              assetId: imMcp.id,
              assetName: imMcp.name,
              latencyMs: 148,
              tokens: 260,
              status: 'ok' as const,
              summary: '绑定企微门店群上下文，准备回传标准化发单确认卡片',
            },
          ]
        : []),
      {
        id: 'step-4',
        stepNumber: imMcp ? 5 : 4,
        type: 'ui',
        title: '渲染 UI 组件: <DynamicForm>',
        assetId: 'ui-dynamic-form',
        assetName: '动态表单',
        latencyMs: 38,
        tokens: 190,
        status: 'ok',
        summary: '渲染标准化用工单补全表单，提交后立即创建工单并启动私有池筛人',
        outputJson: {
          component: 'DynamicForm',
          formId: 'wo-2026-88421-create',
          fieldCount: 3,
        },
      },
    ];

    const totalLatencyMs = trace.reduce((acc, s) => acc + s.latencyMs, 0);
    const totalTokens = trace.reduce((acc, s) => acc + s.tokens, 0);

    return {
      content: hasHotReload
        ? `已按热重载后的「${primarySkill.name}」解析店长口语发单（新增约束：${customDirectiveNote}），并完成企业准入与余额校验（可用余额 ¥84,200）。请确认下方补齐的标准化用工要素后一键发单并启动筛人：`
        : `已解析店长语音/口语发单需求，并通过 **灵工核心交易 MCP** 完成企业准入与余额预校验（可用余额 **¥84,200**）。检测到缺少「时薪口径」与「健康证门槛」，请确认下方表单后自动创建工单 **WO-2026-88421** 并触发私有池召回：`,
      uiComponent: {
        kind: 'dynamic-form',
        formId: 'wo-2026-88421-create',
        title: '标准化用工单要素确认（WO-2026-88421）',
        subtitle: '提交后自动调用灵工核心交易 MCP 创单，并推送企微店长群确认卡片',
        submitLabel: '确认创建用工单并启动筛人',
        fields: [
          {
            name: 'shift',
            label: '岗位与班次时段',
            type: 'select',
            value: '餐饮传菜/理货 · 明日早班 06:30-14:30（5人）',
            options: [
              '餐饮传菜/理货 · 明日早班 06:30-14:30（5人）',
              '门店收银/补货 · 今日晚班 17:00-22:30（3人）',
              '商超大促促销 · 周末全天 09:30-18:30（8人）',
            ],
          },
          {
            name: 'hourlyRate',
            label: '时薪标准与资质要求',
            type: 'text',
            value: '¥28/小时 · 强校验有效健康证（剩余 ≥ 7天）',
          },
          {
            name: 'notes',
            label: '到岗与着装备注',
            type: 'textarea',
            value: hasHotReload
              ? '已应用热重载规则：优先 5km 内熟手，提前 15 分钟到店打卡并静默完成刷脸电子签约。'
              : '需自备黑色防滑鞋，提前 15 分钟到达陆家嘴正大店后门找值班店长打卡。',
          },
        ],
      },
      trace,
      totalLatencyMs,
      totalTokens,
      hotReloadDiffNote:
        isReplay && hasHotReload
          ? `已应用热重载后的 ${primarySkill.name}，发单表单已自动注入最新准入与签约约束`
          : undefined,
    };
  }

  // Case 3: Default Private Pool Screening & Noshow Backfill DataTable
  const primaryMcp =
    mountedMcps.find((m) => m.id === 'mcp-linggong-core') ||
    mountedMcps.find((m) => m.id === 'mcp-ai-voice') ||
    mountedMcps[0] ||
    fallbackMcp;
  const primarySubagent = mountedSubagents[0];
  const tableUi =
    mountedUis.find((u) => u.id === 'ui-data-table') || fallbackTableUi;

  const trace: TraceStep[] = [
    {
      id: 'step-1',
      stepNumber: 1,
      type: 'router',
      title: '意图识别与调度规划',
      latencyMs: 108,
      tokens: 215,
      status: 'ok',
      summary: isBackfill
        ? '识别为「异常爽约秒级补位调度」，联动私有池筛人 + 批量候补锁坑 + AI 外呼'
        : '识别为「私有池智能筛人与履约排序」，规划健康证前置校验 + 距离/爽约加权排序',
      inputJson: {
        query: userInput,
        activeAssets: project.skillIds.length + project.mcpIds.length,
      },
      outputJson: {
        intent: isBackfill ? 'noshow_backfill_dispatch' : 'private_pool_screening',
        confidence: 0.994,
      },
    },
    {
      id: 'step-2',
      stepNumber: 2,
      type: 'skill',
      title: `命中 Skill: ${primarySkill.name}`,
      assetId: primarySkill.id,
      assetName: primarySkill.name,
      latencyMs: hasHotReload ? 280 : 340,
      tokens: hasHotReload ? 720 : 860,
      status: hasHotReload ? 'reloaded' : 'ok',
      summary: hasHotReload
        ? '热重载生效：按新 SKILL.md 注入早班距离惩罚与近 30 天爽约率负向权重'
        : '融合通勤距离、健康证有效期与历史履约率完成候选人权重排序',
      promptSnapshot: activeSkillPrompt,
    },
    {
      id: 'step-3',
      stepNumber: 3,
      type: 'mcp',
      title: `调用连接器 MCP: ${primaryMcp.name}`,
      assetId: primaryMcp.id,
      assetName: primaryMcp.name,
      mcpToolName: isBackfill
        ? 'query_backfill_talent_pool'
        : 'query_private_talent_pool',
      latencyMs: 196,
      tokens: 460,
      status: 'ok',
      summary: isBackfill
        ? '前置校验健康证有效期并拉取 5km 内可秒级补位候选池（命中 14 人，拦截 3 人）'
        : '拉取华东私有池档期与健康证前置校验结果（命中 28 人，硬过滤 6 人）',
      inputJson: {
        work_order_id: isBackfill ? 'DSP-2026-3094' : 'WO-2026-88421',
        radius_km: 5,
        health_cert_min_days: 15,
        exclude_high_noshow: true,
        shift_window: isBackfill ? '今日 18:00-23:00' : '明日 08:00-14:00',
      },
      outputJson: {
        http_status: 200,
        auth_status: 'SSO 透传成功 (actor: emp_10492)',
        qualified_candidates: 4,
        filtered_expired_cert: 2,
        filtered_high_noshow: 1,
        top_matches: [
          { worker_id: 'WK-9021', name: '李明阳', distance_km: 1.4, cert_days_left: 142 },
          { worker_id: 'WK-8847', name: '周晓敏', distance_km: 2.1, cert_days_left: 96 },
        ],
      },
    },
    ...(primarySubagent
      ? [
          {
            id: 'step-3b',
            stepNumber: 4,
            type: 'subagent' as const,
            title: `协同助手: ${primarySubagent.name}`,
            assetId: primarySubagent.id,
            assetName: primarySubagent.name,
            latencyMs: 290,
            tokens: 495,
            status: 'ok' as const,
            summary: '核实灵工空闲档期与静默报名授权状态，预检刷脸电子签约条件',
          },
        ]
      : []),
    {
      id: 'step-4',
      stepNumber: primarySubagent ? 5 : 4,
      type: 'ui',
      title: '渲染 UI 组件: <DataTable>',
      assetId: tableUi.id,
      assetName: tableUi.name,
      latencyMs: 42,
      tokens: 248,
      status: 'ok',
      summary: '绑定可排序、多选回传的候选灵工筛选表，支持一键发起 AI 外呼与候补锁坑',
      outputJson: {
        component: 'DataTable',
        rowCount: 4,
        sortable: true,
        selectable: true,
      },
    },
  ];

  const totalLatencyMs = trace.reduce((acc, s) => acc + s.latencyMs, 0);
  const totalTokens = trace.reduce((acc, s) => acc + s.tokens, 0);

  return {
    content: hasHotReload
      ? `已基于热重载后的「${primarySkill.name}」完成私有池智能筛人（新增约束：${customDirectiveNote}），自动剔除 2 名健康证临期与 1 名高爽约记录人员，并在表格中追加了早班风控备注列。请勾选候选灵工一键发起 AI 语音外呼与候补锁坑：`
      : isBackfill
      ? `已针对异常爽约补位单 **DSP-2026-3094** 调用「${primarySkill.name}」与「${primaryMcp.name}」，从门店周边 **5km 私有池** 中精选出 **4 位高履约替补灵工**（健康证均有效且近 30 天零爽约）。请直接勾选并一键发起 AI 语音外呼锁坑：`
      : `已调用「${primarySkill.name}」与「${primaryMcp.name}」完成 **WO-2026-88421** 私有池候选灵工排序，已前置拦截 2 名健康证临期人员及 1 名近期爽约账号。请勾选目标人选一键发起 AI 语音外呼档期确认与静默报名：`,
    uiComponent: {
      kind: 'data-table',
      title: isBackfill
        ? '5km 异常爽约秒级补位候选灵工池（DSP-2026-3094）'
        : '私有池高履约候选灵工排序表（WO-2026-88421）',
      subtitle: '已融合通勤距离、健康证有效期与近期真实履约率加权排序',
      actionLabel: '发起 AI 外呼确认并候补锁坑',
      columns: [
        { key: 'name', label: '灵工姓名' },
        { key: 'distance', label: '通勤距离', align: 'right' },
        { key: 'cert', label: '健康证与熟手标签' },
        { key: 'score', label: '履约评分', align: 'right' },
        ...(hasHotReload ? [{ key: 'risk', label: '热重载·爽约/距离校验' }] : []),
      ],
      rows: [
        {
          id: 'wk-1',
          name: '陈志强',
          distance: '1.8 km',
          cert: '健康证有效 (剩余 214天) · 返岗 6 次熟手',
          score: 97.4,
          risk: '近30天 0爽约 · 早班准时率 100%',
        },
        {
          id: 'wk-2',
          name: '周晓敏',
          distance: '2.4 km',
          cert: '健康证有效 (剩余 142天) · 静默签约已授权',
          score: 95.1,
          risk: '近30天 0爽约 · 微信回执响应快',
        },
        {
          id: 'wk-3',
          name: '李明浩',
          distance: '3.1 km',
          cert: '健康证有效 (剩余 96天) · 连锁门店全能岗',
          score: 92.8,
          risk: '近30天 0爽约 · 电动车 12 分钟达',
        },
        {
          id: 'wk-4',
          name: '赵文静',
          distance: '4.2 km',
          cert: '健康证有效 (剩余 188天) · 晚班替补好评',
          score: 90.3,
          risk: '近30天 0爽约 · 建议外呼优先确认',
        },
      ],
    },
    trace,
    totalLatencyMs,
    totalTokens,
    hotReloadDiffNote:
      isReplay && hasHotReload
        ? `热重载对比生效：表格新增「热重载·爽约/距离校验」列，延迟降低 60ms，Token 减少 140`
        : undefined,
  };
}

export function buildFollowUpMessage(params: {
  actionSummary: string;
  toolName: string;
  inputJson: Record<string, unknown>;
  outputJson: Record<string, unknown>;
  replyContent: string;
}): ChatMessage {
  const trace: TraceStep[] = [
    {
      id: `cb-1-${Date.now()}`,
      stepNumber: 1,
      type: 'ui',
      title: '接收 Agent UI 交互回传事件',
      latencyMs: 18,
      tokens: 46,
      status: 'ok',
      summary: params.actionSummary,
      inputJson: params.inputJson,
    },
    {
      id: `cb-2-${Date.now()}`,
      stepNumber: 2,
      type: 'mcp',
      title: `调用连接器 MCP: ${params.toolName}`,
      latencyMs: 176,
      tokens: 218,
      status: 'ok',
      summary: '已完成外部系统写入并返回持久化回执 ID',
      inputJson: params.inputJson,
      outputJson: params.outputJson,
    },
  ];

  return {
    id: `msg-${Date.now()}`,
    role: 'assistant',
    content: params.replyContent,
    timestamp: new Date().toLocaleTimeString('zh-CN', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    trace,
    totalLatencyMs: 194,
    totalTokens: 264,
  };
}
