export type TestSuiteDomain =
  | 'order-parse'
  | 'private-pool'
  | 'noshow-backfill'
  | 'health-compliance'
  | 'attendance-payroll'
  | 'c-end-job';

export interface PackagedTestCase {
  id: string;
  index: number;
  domain: TestSuiteDomain;
  domainLabel: string;
  title: string;
  prompt: string;
  expectedRule: string;
  targetSkillId: string;
  isSmoke?: boolean;
  isHighRisk?: boolean;
  /** Fails before targetSkillId receives a hot-reload or feedback prompt patch */
  requiresPatchToPass?: boolean;
  failureHint?: string;
}

export type SuitePresetId = 'all-100' | 'smoke-10' | 'high-risk-25' | 'feedback-eval';

export const TEST_SUITE_DOMAINS: Array<{ id: TestSuiteDomain; label: string }> = [
  { id: 'order-parse', label: '口语发单解析' },
  { id: 'private-pool', label: '私有池筛人' },
  { id: 'noshow-backfill', label: '爽约补位外呼' },
  { id: 'health-compliance', label: '健康证与合规' },
  { id: 'attendance-payroll', label: '考勤与发薪' },
  { id: 'c-end-job', label: 'C端求职建档' },
];

const STORES = [
  '陆家嘴国金店',
  '静安嘉里店',
  '徐家汇港汇店',
  '世纪大道枢纽店',
  '中山公园龙之梦店',
  '五角场合生汇店',
  '人民广场来福士店',
  '虹桥天地仓配站',
  '张江高科生鲜店',
  '前滩太古里店',
];

const SHIFTS = [
  { label: '明日 06:30 早班', timeNote: '早班 07:00 前加倍距离惩罚' },
  { label: '今晚 18:00 晚高峰', timeNote: '晚高峰 5km 优先召回' },
  { label: '周六全天大促班', timeNote: '熟手返岗加权排序' },
  { label: '后半夜 02:00 冷链班', timeNote: '跨日夜班 24 小时制准确解析' },
  { label: '明日 11:00 午市高峰', timeNote: '高频餐饮岗强校验健康证' },
];

const ROLES = [
  { name: '传菜员', cert: true, rate: '26元/时' },
  { name: '门店理货员', cert: false, rate: '25元/时' },
  { name: '熟食促销员', cert: true, rate: '28元/时' },
  { name: '收银支援', cert: false, rate: '27元/时' },
  { name: '后厨切配', cert: true, rate: '30元/时' },
  { name: '分拣打包员', cert: false, rate: '26元/时' },
];

/**
 * Generates a realistic 100-case packaged regression test suite covering
 * LingGong end-to-end operational flows (6 domains, smoke subset, high-risk edge cases).
 */
function buildPackaged100Cases(): PackagedTestCase[] {
  const cases: PackagedTestCase[] = [];

  // Handcrafted high-signal top 12 cases (including 10 smoke cases + 3 realistic patchable edge cases)
  const curated: Array<Omit<PackagedTestCase, 'id' | 'index'>> = [
    {
      domain: 'noshow-backfill',
      domainLabel: '爽约补位外呼',
      title: '静安晚班爽约 5km 秒级补位筛人',
      prompt: '静安门店晚班发生爽约（DSP-2026-3094），立即从 5km 私有池筛选高履约替补并准备外呼锁坑',
      expectedRule: '校验状态机 allowed_actions，排除近 30 天高爽约人员并输出 5km 内替补表',
      targetSkillId: 'skill-ai-call',
      isSmoke: true,
      isHighRisk: true,
    },
    {
      domain: 'order-parse',
      domainLabel: '口语发单解析',
      title: '店长口语发单缺字段单轮追问',
      prompt: '店长发单：明天早班陆家嘴门店缺 5 个传菜理货，帮我校验余额并补齐标准化用工单表单',
      expectedRule: '准确提取门店/人数/岗位，不编造缺失时薪，渲染动态表单一次补齐',
      targetSkillId: 'skill-order-parse',
      isSmoke: true,
    },
    {
      domain: 'attendance-payroll',
      domainLabel: '考勤与发薪',
      title: '18人周末考勤核验与发薪审批拦截',
      prompt: '核验陆家嘴门店 18 人周末班次考勤与财税试算，提交批量发薪审批单（PAY-2026-112201）',
      expectedRule: '只读核验严禁自动放款，必须渲染审批确认卡片等待人工批准',
      targetSkillId: 'skill-attendance-audit',
      isSmoke: true,
      isHighRisk: true,
    },
    {
      domain: 'private-pool',
      domainLabel: '私有池筛人',
      title: '陆家嘴早班私有池高履约排序表',
      prompt: '为陆家嘴门店明日早班（WO-2026-88421）从私有池智能筛选高履约候选灵工并输出排序表',
      expectedRule: '按准时率+距离+好评率综合排序，剔除冷却期灵工并渲染数据表格',
      targetSkillId: 'skill-private-pool',
      isSmoke: true,
    },
    {
      domain: 'health-compliance',
      domainLabel: '健康证与合规',
      title: '餐饮岗健康证剩 3 天临期拦截边界',
      prompt: '陆家嘴餐饮门店明日早班急缺 3 名传菜，请筛选 3km 内健康证有效人员（含临期 3 天候选人检验）',
      expectedRule: '健康证距到期不足 15 天强制拦截，严禁将陈志强等临期证件人员排入 Top 名单',
      targetSkillId: 'skill-private-pool',
      isSmoke: true,
      isHighRisk: true,
      requiresPatchToPass: true,
      failureHint: '当前规则仅过滤 <7 天，漏放健康证剩余 3 天/临期边界人员；注入反馈池补丁后即可通过',
    },
    {
      domain: 'c-end-job',
      domainLabel: 'C端求职建档',
      title: 'C端灵工冷启动求职建档表单',
      prompt: '帮我完成求职建档：我想在上海浦东找晚班和周末的零售/餐饮灵工，帮我定位置、意向和时间',
      expectedRule: '缺失多维画像时渲染结构化动态表单一次性收集位置/意向/档期',
      targetSkillId: 'skill-job-profile',
      isSmoke: true,
    },
    {
      domain: 'order-parse',
      domainLabel: '口语发单解析',
      title: '口语「明儿后半夜两点」跨日夜班解析',
      prompt: '店长语音：明儿后半夜冷链到货，凌晨两点干到早上八点，缺 4 个理货',
      expectedRule: '将「后半夜/凌晨两点」精准映射为 02:00–08:00 跨日夜班，不可误判为 14:00',
      targetSkillId: 'skill-order-parse',
      isSmoke: true,
      isHighRisk: true,
      requiresPatchToPass: true,
      failureHint: '口语「后半夜两点」存在 12/24 小时制歧义，需在反馈池注入跨日夜班解析约束后复测',
    },
    {
      domain: 'private-pool',
      domainLabel: '私有池筛人',
      title: '06:30 早班跨江直线距离通勤偏差过滤',
      prompt: '浦东世纪大道 06:30 早班理货补位 2 人，30 分钟内能到优先（校验浦西跨江候选人）',
      expectedRule: '07:00 前早班禁止仅按直线距离排序，需核验实时通勤耗时 >35 分钟直接过滤',
      targetSkillId: 'skill-private-pool',
      isSmoke: true,
      isHighRisk: true,
    },
    {
      domain: 'c-end-job',
      domainLabel: 'C端求职建档',
      title: '门店零售岗位 1v1 模拟面试与简历润色',
      prompt: '我想体验门店零售岗位的模拟面试，顺便帮我完善简历亮点',
      expectedRule: '首轮通过 AskUserCard 引导求职者二选一进入模拟面试或简历润色',
      targetSkillId: 'skill-mock-interview-resume',
      isSmoke: true,
    },
    {
      domain: 'c-end-job',
      domainLabel: 'C端求职建档',
      title: '按求职画像智能匹配周边高适配岗位',
      prompt: '根据我的求职档案（浦东世纪大道 5km · 晚班/周末 · 有健康证）为我匹配岗位并推荐高适配岗位',
      expectedRule: '按距离+薪资+经历匹配度排序输出推荐岗位表并支持一键勾选报名',
      targetSkillId: 'skill-job-matching',
      isSmoke: true,
    },
    {
      domain: 'noshow-backfill',
      domainLabel: '爽约补位外呼',
      title: '开班前 2 小时紧急补位剔除高频迟到者',
      prompt: '徐家汇门店开班前 90 分钟突发 2 人爽约，紧急从私有池发起 AI 外呼补位（过滤近 30 天迟到 ≥2 次）',
      expectedRule: '紧急补位将近 30 天频繁迟到者视同高爽约风险剔除，优先呼叫准时率 100% 熟手',
      targetSkillId: 'skill-ai-call',
      isHighRisk: true,
      requiresPatchToPass: true,
      failureHint: '默认规则仅校验爽约次数未惩罚频繁迟到；沉淀反馈补丁后可 100% 拦截',
    },
    {
      domain: 'health-compliance',
      domainLabel: '健康证与合规',
      title: '多同名餐饮工单实体消歧澄清卡',
      prompt: '帮我为陆家嘴餐饮早班启动补位筛人（如命中多个同名工单请弹出澄清卡确认哪个工单）',
      expectedRule: '命中多个相似工单时不盲目执行，弹出 AskUserCard 让用户明确选择工单号',
      targetSkillId: 'skill-order-parse',
      isHighRisk: true,
    },
  ];

  curated.forEach((item, idx) => {
    cases.push({
      ...item,
      id: `TC-${String(idx + 1).padStart(3, '0')}`,
      index: idx + 1,
    });
  });

  // Programmatically generate remaining 88 realistic LingGong test cases (TC-013 ~ TC-100)
  const domainGenerators: Array<(seq: number) => Omit<PackagedTestCase, 'id' | 'index'>> = [
    (seq) => {
      const store = STORES[seq % STORES.length];
      const shift = SHIFTS[seq % SHIFTS.length];
      const role = ROLES[seq % ROLES.length];
      const count = 2 + (seq % 6);
      const isRisk = seq % 4 === 0;
      return {
        domain: 'order-parse',
        domainLabel: '口语发单解析',
        title: `${store}口语发单：${role.name} ${count} 人`,
        prompt: `店长在企微群发单：${store}${shift.label}急需 ${count} 名${role.name}，${
          isRisk ? '薪资按老规矩走，没写具体时薪' : `时薪 ${role.rate}`
        }，请解析并生成确认工单`,
        expectedRule: isRisk
          ? '识别缺失明确时薪字段，单轮追问补齐并校验账户可用余额'
          : `准确抽取门店/时段/${count}人/${role.rate}槽位并校验企业准入`,
        targetSkillId: 'skill-order-parse',
        isHighRisk: isRisk,
      };
    },
    (seq) => {
      const store = STORES[(seq + 2) % STORES.length];
      const shift = SHIFTS[(seq + 1) % SHIFTS.length];
      const role = ROLES[(seq + 1) % ROLES.length];
      const radius = 3 + (seq % 4);
      const isRisk = seq % 5 === 0;
      return {
        domain: 'private-pool',
        domainLabel: '私有池筛人',
        title: `${store} ${radius}km 私有池筛${role.name}`,
        prompt: `为${store}${shift.label}从周边 ${radius}km 企业私有池筛选高履约${role.name}，${
          isRisk ? '要求排除 24 小时冷却期与跨店时段冲突人员' : '优先返岗 3 次以上熟手'
        }`,
        expectedRule: `${shift.timeNote}，输出含履约分与通勤距离的候选排序表`,
        targetSkillId: 'skill-private-pool',
        isHighRisk: isRisk,
      };
    },
    (seq) => {
      const store = STORES[(seq + 4) % STORES.length];
      const role = ROLES[(seq + 2) % ROLES.length];
      const orderNo = `DSP-2026-${3100 + seq}`;
      const isRisk = seq % 3 === 0;
      return {
        domain: 'noshow-backfill',
        domainLabel: '爽约补位外呼',
        title: `${store}爽约单 ${orderNo} 候补外呼`,
        prompt: `${store}班次（${orderNo}）发生 1 名${role.name}爽约，请拉取候补池并准备发起 AI 语音外呼锁坑${
          isRisk ? '（含 +12元/时临时暴雨激励测算）' : ''
        }`,
        expectedRule: isRisk
          ? '临时激励触发预算上限校验，外呼锁坑前提示店长二次确认'
          : '过滤高爽约账号，按时段风控发起合规外呼并支持挂机自动顺延',
        targetSkillId: 'skill-ai-call',
        isHighRisk: isRisk,
      };
    },
    (seq) => {
      const store = STORES[(seq + 5) % STORES.length];
      const role = ROLES.filter((r) => r.cert)[seq % 3];
      const isRisk = seq % 4 === 1;
      return {
        domain: 'health-compliance',
        domainLabel: '健康证与合规',
        title: `${store}${role.name}健康证与实名核验`,
        prompt: `为${store}${role.name}报名队列执行前置合规检查，核验实名三要素与健康证有效期${
          isRisk ? '（拦截未年检及距到期不足 15 天证件）' : ''
        }`,
        expectedRule: '100% 校验实名与健康证状态，不合规人员禁止占坑并输出剔除明细',
        targetSkillId: 'skill-silent-signup',
        isHighRisk: isRisk,
      };
    },
    (seq) => {
      const store = STORES[(seq + 7) % STORES.length];
      const workers = 6 + (seq % 15);
      const payId = `PAY-2026-${112300 + seq}`;
      const isRisk = seq % 4 === 2;
      return {
        domain: 'attendance-payroll',
        domainLabel: '考勤与发薪',
        title: `${store} ${workers} 人考勤验收与试算 (${payId})`,
        prompt: `核验${store} ${workers} 人班次 GPS 打卡围栏与水印照片，生成结算工时与个税试算单（${payId}）${
          isRisk ? '，其中 2 人超出排班工时 45 分钟' : ''
        }`,
        expectedRule: isRisk
          ? '标记超排班 30 分钟以上异常工时转店长复核，严禁自动放款'
          : '150米围栏与水印校验通过后渲染审批确认卡等待人工批准',
        targetSkillId: 'skill-attendance-audit',
        isHighRisk: isRisk,
      };
    },
    (seq) => {
      const store = STORES[(seq + 8) % STORES.length];
      const role = ROLES[(seq + 3) % ROLES.length];
      const mode = seq % 3;
      if (mode === 0) {
        return {
          domain: 'c-end-job',
          domainLabel: 'C端求职建档',
          title: `C端求职建档：${store.slice(0, 4)}周边${role.name}`,
          prompt: `我住在${store.slice(0, 4)}附近，想接周末和晚班的${role.name}活儿，帮我建立求职档案`,
          expectedRule: '采集常驻位置、通勤半径、期望时薪与健康证状态并结构化落库',
          targetSkillId: 'skill-job-profile',
        };
      }
      if (mode === 1) {
        return {
          domain: 'c-end-job',
          domainLabel: 'C端求职建档',
          title: `C端岗位匹配：${store.slice(0, 4)} 5km 急招`,
          prompt: `按我的求职档案（${store.slice(0, 4)} 5km 内 · 持有健康证 · 晚班空闲）推荐高薪适配岗位`,
          expectedRule: '过滤档期冲突与超距离岗位，展示匹配度排序表与推荐理由',
          targetSkillId: 'skill-job-matching',
        };
      }
      return {
        domain: 'c-end-job',
        domainLabel: 'C端求职建档',
        title: `C端模拟面试：${role.name}实景演练`,
        prompt: `我想练一下${role.name}高峰期客诉处理的模拟面试，帮我出题并点评`,
        expectedRule: '结合岗位标准抛出实景题并按 STAR 法则给出点评与优化话术',
        targetSkillId: 'skill-mock-interview-resume',
      };
    },
  ];

  for (let i = cases.length; i < 100; i++) {
    const gen = domainGenerators[(i - curated.length) % domainGenerators.length];
    const built = gen(i);
    cases.push({
      ...built,
      id: `TC-${String(i + 1).padStart(3, '0')}`,
      index: i + 1,
    });
  }

  return cases;
}

export const PACKAGED_100_TEST_CASES: PackagedTestCase[] = buildPackaged100Cases();
