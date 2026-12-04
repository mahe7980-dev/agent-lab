import { AccessPermissionMode, AssetItem, SkillGroupKey } from '../types';

export interface SkillInferenceResult {
  group: SkillGroupKey;
  groupReason: string;
  accessMode: AccessPermissionMode;
  accessReason: string;
  hasSignal: boolean;
}

interface WeightedPattern {
  pattern: RegExp;
  weight: number;
  tag: string;
}

const ATOMIC_PATTERNS: WeightedPattern[] = [
  { pattern: /(计算|核算|换算|工时|薪资|倍率|扣减|日期|跨日|公式)/, weight: 3, tag: '计算/工时' },
  { pattern: /(校验|核验|验证|格式|正则|提取|脱敏|转换|解析|json|markdown)/i, weight: 3, tag: '校验/格式转换' },
  { pattern: /(无状态|纯计算|确定性|原子工具|gps|围栏|水印)/i, weight: 2.5, tag: '确定性规则' },
];

const RETRIEVAL_PATTERNS: WeightedPattern[] = [
  { pattern: /(检索|查询|搜索|召回|筛选|筛人|拉取|读取|获取)/, weight: 3, tag: '检索/筛选' },
  { pattern: /(匹配|排序|权重|打分|推荐|候选人|人才池|私有池|知识库|top\s*\d*)/i, weight: 2.5, tag: '排序/召回' },
  { pattern: /(明细表|列表|详情|台账|query|search|fetch|list)/i, weight: 2, tag: '只读查询' },
];

const ACTION_PATTERNS: WeightedPattern[] = [
  { pattern: /(外呼|拨打|通话|短信|推送|发送通知|触达)/, weight: 3.5, tag: '外呼/触达' },
  { pattern: /(报名|占坑|锁坑|释放锁坑|签约|签署|合同|协议)/, weight: 3.5, tag: '报名/签约' },
  { pattern: /(放款|打款|发薪|结算|核销|支付|转账|扣款)/, weight: 3.5, tag: '资金/结算写操作' },
  { pattern: /(创建|新建|写入|修改|更新|删除|提交|审批通过|驳回|派单|下单|变更)/, weight: 3, tag: '状态写入' },
  { pattern: /(write|create|update|delete|post|put|patch|execute|trigger)/i, weight: 2.5, tag: '外部执行' },
];

const WORKFLOW_PATTERNS: WeightedPattern[] = [
  { pattern: /(多轮|追问|澄清|槽位|建档|画像|引导|工作流|sop|编排|流水线)/i, weight: 3, tag: '多轮编排/SOP' },
  { pattern: /(模拟面试|点评|润色|简历|话术|开场|阶段|步骤)/, weight: 2.5, tag: '交互引导' },
  { pattern: /(<AskUserCard>|<DynamicForm>|<DataTable>)/i, weight: 2.5, tag: '动态卡片编排' },
];

const WRITE_ACTION_PATTERNS: WeightedPattern[] = [
  { pattern: /(写入|修改|更新|删除|变更|覆写|落库|保存记录)/, weight: 3.5, tag: '数据写入' },
  { pattern: /(外呼|拨打|推送|发送消息|发短信|催办|通知)/, weight: 3, tag: '外部触达' },
  { pattern: /(报名|占坑|锁坑|签约|签署|提交订单|派单|工单提交)/, weight: 3.5, tag: '业务交易写操作' },
  { pattern: /(放款|打款|发薪|核销|退款|审批通过|驳回|解冻)/, weight: 3.5, tag: '资金/审批变更' },
  { pattern: /(write|post|put|patch|delete|mutation|upsert)/i, weight: 3, tag: '写接口调用' },
];

const READ_ONLY_PATTERNS: WeightedPattern[] = [
  { pattern: /(只读|仅查询|不可写入|不产生外部副作用|零副作用|静默调用|仅检索|仅校验)/, weight: 4, tag: '显式只读约束' },
  { pattern: /(查询|检索|筛选|匹配|排序|计算|校验|统计|对比|预览)/, weight: 1.5, tag: '只读分析' },
];

/**
 * Strip prohibitive / negative guardrail clauses such as "严禁自动放款" or "禁止外呼"
 * so safety rules don't trigger false-positive "write" action detection.
 */
function stripNegativeClauses(text: string): string {
  return text.replace(/(?:严禁|禁止|不得|切勿|不可|不要|请勿|杜绝|避免直接)[^。；\n]*/g, ' ');
}

function scorePatterns(text: string, patterns: WeightedPattern[]) {
  let score = 0;
  const matchedTags: string[] = [];
  for (const item of patterns) {
    if (item.pattern.test(text)) {
      score += item.weight;
      if (!matchedTags.includes(item.tag)) {
        matchedTags.push(item.tag);
      }
    }
  }
  return { score, matchedTags };
}

export function inferSkillClassification(params: {
  name: string;
  shortDesc: string;
  skillPrompt: string;
  selectedConnectors?: AssetItem[];
}): SkillInferenceResult {
  const { name, shortDesc, skillPrompt, selectedConnectors = [] } = params;
  const combinedRaw = `${name}\n${shortDesc}\n${skillPrompt}`.trim();

  if (!combinedRaw && selectedConnectors.length === 0) {
    return {
      group: 'workflow',
      groupReason: '填写名称或指令后自动识别',
      accessMode: 'read',
      accessReason: '填写指令后自动判定只读/写入',
      hasSignal: false,
    };
  }

  // Use text without negative guardrail clauses for action/write intent scoring
  const positiveText = stripNegativeClauses(combinedRaw);

  const atomicRes = scorePatterns(combinedRaw, ATOMIC_PATTERNS);
  const retrievalRes = scorePatterns(combinedRaw, RETRIEVAL_PATTERNS);
  const actionRes = scorePatterns(positiveText, ACTION_PATTERNS);
  const workflowRes = scorePatterns(combinedRaw, WORKFLOW_PATTERNS);

  const hasWriteConnector = selectedConnectors.some((c) => c.accessMode === 'write');
  const hasReadConnector = selectedConnectors.some((c) => c.accessMode === 'read');

  if (hasWriteConnector) {
    actionRes.score += 1.5;
    actionRes.matchedTags.push('写入型连接器');
  } else if (hasReadConnector && selectedConnectors.length > 0) {
    retrievalRes.score += 1;
  }

  const candidates: Array<{ key: SkillGroupKey; score: number; tags: string[] }> = [
    { key: 'action', score: actionRes.score, tags: actionRes.matchedTags },
    { key: 'retrieval', score: retrievalRes.score, tags: retrievalRes.matchedTags },
    { key: 'atomic', score: atomicRes.score, tags: atomicRes.matchedTags },
    { key: 'workflow', score: workflowRes.score, tags: workflowRes.matchedTags },
  ];

  candidates.sort((a, b) => b.score - a.score);
  const topGroup = candidates[0];

  let chosenGroup: SkillGroupKey = 'workflow';
  let groupReason = '默认归类为复合工作流';

  if (topGroup.score > 0) {
    chosenGroup = topGroup.key;
    groupReason = `识别到 ${topGroup.tags.slice(0, 2).join('、')}`;
  } else if (combinedRaw.length > 0) {
    chosenGroup = 'workflow';
    groupReason = '未命中特定工具词，归为工作流';
  }

  // Permission inference (read vs write)
  const writeIntent = scorePatterns(positiveText, WRITE_ACTION_PATTERNS);
  const readIntent = scorePatterns(combinedRaw, READ_ONLY_PATTERNS);

  let writeScore = writeIntent.score;
  const writeTags = [...writeIntent.matchedTags];
  if (hasWriteConnector) {
    writeScore += 2.5;
    writeTags.push('关联写入连接器');
  }
  if (chosenGroup === 'action' && writeScore === 0) {
    writeScore += 2;
  }

  let chosenAccess: AccessPermissionMode = 'read';
  let accessReason = '无外部写操作，默认只读';

  if (writeScore >= 2.5 && writeScore > readIntent.score) {
    chosenAccess = 'write';
    accessReason =
      writeTags.length > 0
        ? `含${writeTags.slice(0, 2).join('、')}`
        : '涉及外部状态变更';
  } else if (readIntent.score > 0) {
    chosenAccess = 'read';
    accessReason = `识别为${readIntent.matchedTags[0]}`;
  }

  return {
    group: chosenGroup,
    groupReason,
    accessMode: chosenAccess,
    accessReason,
    hasSignal: true,
  };
}
