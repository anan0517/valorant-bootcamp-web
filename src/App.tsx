import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Crosshair,
  Shield,
  Zap,
  Target,
  Play,
  Pause,
  RotateCcw,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  AlertTriangle,
  Video,
  BookOpen,
  Gamepad2,
  ClipboardCheck,
  Swords,
  Eye,
  Sparkles,
  TrendingUp,
  Clock,
  MapPin,
  Award,
  FileText,
  Image as ImageIcon,
  ExternalLink,
  Edit3,
  Check,
  X,
  Info,
  Flame,
  Compass,
  Coins,
  Sliders,
  Trash2,
  Maximize2,
  ArrowRight,
  Activity,
  Keyboard,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';

// ============================================================================
// TYPES & INTERFACES
// ============================================================================

type Rank = 'gold' | 'platinum' | 'diamond';
type Agent = 'jett' | 'chamber';
type VideoSource = 'bilibili' | 'youtube';
type TabId = 'lesson' | 'games' | 'verify' | 'heroes';
type GameType = 'strafe' | 'radar' | 'econ' | 'antiflash';
type Severity = 'high' | 'medium' | 'low';
type DrillTier = '入门' | '进阶' | '高阶';

interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  tip: string;
}

interface DayData {
  day: number;
  title: string;
  subtitle: string;
  defaultBv: string;
  ytId: string;
  recommendedGame: GameType;
  mantra: string;
  povType: 'strafe' | 'headlevel' | 'econ' | 'radar' | 'antiflash' | 'angle' | 'save' | 'clutch' | 'ability' | 'mental';
  povLabel: string;
  keyPoints: string[];
  quizzes: Record<Rank, QuizQuestion[]>;
}

interface WrongQuestionRecord {
  key: string;
  day: number;
  rank: Rank;
  qIdx: number;
  chosen: number;
  mastered: boolean;
}

interface SevenMetrics {
  hsRate: number;          // % (0-100)
  reactionMs: number;      // ms (120-500)
  skillTiming: number;     // score 0-100
  comboCompletion: number; // % (0-100)
  clutchWinRate: number;   // % (0-100)
  econDecision: number;    // score 0-100
  positioning: number;     // score 0-100
}

interface DimDiagnosis {
  id: keyof SevenMetrics;
  label: string;
  unit: string;
  actual: number;
  target: number;
  passed: boolean;
  deltaText: string;
  severity: Severity | 'ok';
  cause: string;
  fix: string;
  recommendedDrillId: string;
  recommendedAgent: Agent;
}

interface DiagnosisReport {
  id: string;
  createdAt: string;
  sourceLabel: string;
  rank: Rank;
  agent: Agent;
  day: number;
  metrics: SevenMetrics;
  overallScore: number;
  dimensions: DimDiagnosis[];
  issues: DimDiagnosis[];
}

interface ReviewArchive {
  id: string;
  date: string;
  map: string;
  myScore: number;
  enemyScore: number;
  agent: Agent;
  rank: Rank;
  deathTags: string[];
  oneThingToFix: string;
}

interface ManualMatchRecord {
  id: string;
  label: string;
  date: string;
  acs: number;
  kd: number;
  hsRate: number;
  adr: number;
  firstBloods: number;
  firstDeaths: number;
  reactionMs: number;
  clutchRate: number;
  econRating: number;
}

interface HeroDrill {
  id: string;
  agent: Agent;
  tier: DrillTier;
  title: string;
  mantra: string;
  defaultBv: string;
  ytId: string;
  what: string[];
  how: string[];
  targetDim: keyof SevenMetrics;
}

interface VerificationItem {
  id: keyof SevenMetrics;
  title: string;
  goal: string;
  steps: string[];
  standards: Record<Rank, string>;
  wrongExample: string;
  rightExample: string;
  failPoint: string;
  rescueMantra: string;
}

interface PersistedState {
  schemaVersion: number;
  currentDay: number;
  rank: Rank;
  agent: Agent;
  videoSource: VideoSource;
  sens: number;
  dpi: number;
  customDayBvs: Record<number, string>;
  customDrillBvs: Record<string, string>;
  pregameChecks: Record<string, boolean>;
  dayCompleted: Record<number, boolean>;
  quizAnswers: Record<string, number>;
  wrongQuestions: WrongQuestionRecord[];
  gameHighScores: Record<GameType, number>;
  gamePlayCount: Record<GameType, number>;
  checklistStatus: Record<string, 'pass' | 'fail' | null>;
  diagnosisHistory: DiagnosisReport[];
  reviewArchives: ReviewArchive[];
  manualMatches: ManualMatchRecord[];
  drillRecords: Record<string, { count: number; lastDone: string }>;
}

// ============================================================================
// CONSTANTS & GROUNDED DATA
// ============================================================================

const STORAGE_KEY = 'valorant_bootcamp_state_v1';

const RANK_META: Record<Rank, { label: string; en: string; color: string; bg: string; border: string }> = {
  gold: { label: '黄金', en: 'Gold', color: 'text-amber-400', bg: 'bg-amber-500/15', border: 'border-amber-500/40' },
  platinum: { label: '铂金', en: 'Platinum', color: 'text-cyan-400', bg: 'bg-cyan-500/15', border: 'border-cyan-500/40' },
  diamond: { label: '钻石', en: 'Diamond', color: 'text-violet-400', bg: 'bg-violet-500/15', border: 'border-violet-500/40' },
};

const AGENT_META: Record<Agent, { name: string; en: string; role: string; color: string; accent: string; tagline: string }> = {
  jett: {
    name: '捷风',
    en: 'Jett',
    role: '决斗者',
    color: 'text-[#00E5FF]',
    accent: 'border-[#00E5FF]/50 bg-[#00E5FF]/10',
    tagline: '烟雾破点 · 逐风拉扯 · 首杀定调',
  },
  chamber: {
    name: '尚勃勒',
    en: 'Chamber',
    role: '哨卫',
    color: 'text-amber-400',
    accent: 'border-amber-400/50 bg-amber-400/10',
    tagline: '一枪即撤 · 锚点控图 · 经济压制',
  },
};

const GAME_META: Record<GameType, { name: string; short: string; desc: string }> = {
  strafe: { name: '急停射击', short: '急停', desc: 'A/D横移松键急停，窗口内精准点射靶心' },
  radar: { name: '小地图雷达读图', short: '雷达', desc: '红点闪现瞬间锁定报点与转点方向' },
  econ: { name: '经济算盘', short: '经济', desc: '倒计时内结合连败补贴做出最优起枪决策' },
  antiflash: { name: '道具反闪转身', short: '反闪', desc: '听/看闪光引信瞬间按Q/E或空格极速背闪' },
};

const MAPS_LIST = ['亚海悬城', '源工重镇', '隐世修所', '莲华古城', '日落之城', '幽邃地窟', '微风岛屿', '裂变峡谷'];

const DEATH_TAGS = [
  '干拉不搜点',
  '移动开枪没急停',
  '爆头线偏低扫身体',
  '贪枪不撤被补',
  '吃满全白被架死',
  '没看小地图被绕后',
  '技能捏死没交出',
  '残局太急主动露脚步',
  '经济强起没甲没道具',
];

// Rank × Agent 7-dimension numeric pass benchmarks
const RANK_BENCHMARKS: Record<Rank, Record<Agent, SevenMetrics>> = {
  gold: {
    jett: { hsRate: 18, reactionMs: 290, skillTiming: 65, comboCompletion: 60, clutchWinRate: 22, econDecision: 70, positioning: 65 },
    chamber: { hsRate: 20, reactionMs: 280, skillTiming: 65, comboCompletion: 62, clutchWinRate: 24, econDecision: 72, positioning: 68 },
  },
  platinum: {
    jett: { hsRate: 23, reactionMs: 250, skillTiming: 75, comboCompletion: 72, clutchWinRate: 28, econDecision: 80, positioning: 75 },
    chamber: { hsRate: 25, reactionMs: 240, skillTiming: 76, comboCompletion: 75, clutchWinRate: 30, econDecision: 82, positioning: 78 },
  },
  diamond: {
    jett: { hsRate: 28, reactionMs: 215, skillTiming: 85, comboCompletion: 84, clutchWinRate: 35, econDecision: 88, positioning: 85 },
    chamber: { hsRate: 30, reactionMs: 205, skillTiming: 86, comboCompletion: 85, clutchWinRate: 36, econDecision: 90, positioning: 86 },
  },
};

// 10-Day Curriculum with verified Bilibili BV IDs & YouTube IDs
const DAYS_DATA: DayData[] = [
  {
    day: 1,
    title: '急停与短点射节奏',
    subtitle: '先停脚再开枪，戒掉移动泼水',
    defaultBv: 'BV1wx421m7ap',
    ytId: 'UDGxQ1c6t1I',
    recommendedGame: 'strafe',
    mantra: 'A松开→点2发→D横移，脚没停绝不开第一枪！',
    povType: 'strafe',
    povLabel: '第一视角：A-D 急停 2 连发摆射',
    keyPoints: [
      '无畏契约松开方向键停步极快，新手先练“松键即停”，进阶加反向轻点。',
      '狂徒中远距离只打 2~3 发短点射，超过 4 发立刻横移重置弹道。',
      '打开游戏内“射击误差图表”，蓝色线代表精准，出现黄色就说明脚没停稳。',
      '对枪第一反应不是按 Ctrl 蹲下，而是横向滑步躲掉对方爆头线。',
    ],
    quizzes: {
      gold: [
        { q: '中距离拿狂徒遇到敌人，最稳妥的开枪节奏是？', options: ['按住左键直接蹲下泼水', '急停点2发→横移→再急停点2发', '边按A走边连点', '直接开镜扫射'], answer: 1, tip: '短点+横移能重置弹道，同时打乱对方瞄准。' },
        { q: '怎么最快判断自己有没有移动开枪？', options: ['看队友报点', '开射击误差图表看有没有黄色柱子', '听枪声大小', '看剩余子弹数'], answer: 1, tip: '蓝色=完全静止精准，黄色=移动误差。' },
        { q: '远距离对枪时突然习惯性秒蹲，最大的问题是？', options: ['子弹变少', '变成固定靶且容易撞进对方胸口准星', '切枪变慢', '视野变暗'], answer: 1, tip: '黄金局很多人准星本来就在胸口，秒蹲等于把头送上去。' },
      ],
      platinum: [
        { q: '与敌人在 25 米左右对枪，前 2 发未命中时应该怎么处理？', options: ['继续压枪把弹匣扫完', '立刻横移 3~4 步躲开对方微调，再急停二次点射', '原地起跳干扰', '切副武器'], answer: 1, tip: '铂金局对枪 0.4 秒分胜负，不横移就是站桩白给。' },
        { q: 'A 键横移接急停瞬间，关于“死区射击（Deadzoning）”正确的是？', options: ['必须完全站住 0.5 秒再打', '在 A 换 D 速度归零的极短窗口内打 1 发精准子弹', '边跑边跳打', '只能用幻象触发'], answer: 1, tip: '反向换向瞬间速度为 0，可以打出几乎不停顿的精准单点。' },
        { q: '什么时候才适合在 1v1 对枪中主动下蹲压枪？', options: ['刚见面第一发就蹲', '已确认命中对方身体减速，且周围无第二条枪线时', '任何距离都要蹲', '被闪光致盲时'], answer: 1, tip: '确认命中造成减速、且 1v1 孤立时，下蹲补枪最稳。' },
      ],
      diamond: [
        { q: '面对高段位同样在做 A-D 摆射的敌人，最有效的反制打法是？', options: ['疯狂甩鼠标跟枪', '预判对方换向减速点，把准星放在其摆动折返路径上点射', '立刻烟雾封自己', '原地蹲扫 15 发'], answer: 1, tip: '抓折返减速 Timing 比硬追动态头稳定得多。' },
        { q: '使用狂徒进行“2+2+4”节奏开火时，最后 4 发主要用于？', options: ['隔墙混烟', '前两轮迫使对方减速或残血后，短控弹道收割', '吓唬队友', '拆包假动作'], answer: 1, tip: '前两轮拿首爆或磨血，残血后短控 4 发收割不给换血机会。' },
        { q: '高分段为何强调“不规则摆射（左→右→右）”？', options: ['省键盘寿命', '破坏对手预判你左右交替的节奏，让对方预瞄落空', '移动速度更快', '子弹扩散更小'], answer: 1, tip: '规律的左右摆射在钻石局会被一枪提前预判带走。' },
      ],
    },
  },
  {
    day: 2,
    title: '预瞄爆头线与分段清点',
    subtitle: '准星粘在墙角头线，一次只露一个点',
    defaultBv: 'BV1JDPxezEPH',
    ytId: 'kNqMCSb6haM',
    recommendedGame: 'strafe',
    mantra: '准星先到位，人再拉出去；一次只打一个 1v1！',
    povType: 'headlevel',
    povLabel: '第一视角：参照箱子高度锁死爆头线',
    keyPoints: [
      '地图里的绿箱子顶沿、墙面黑线、队友头顶，全是天然爆头线标尺。',
      '清点绝对不要按 W 斜着蹭出去，松开 W 只用 A 或 D 垂直横拉。',
      '把一个大包点切成 3~4 个小扇区，清完一个点停半拍再切下一个。',
      '预瞄占枪法的 80%，拉出去不需要大幅甩枪才叫好预瞄。',
    ],
    quizzes: {
      gold: [
        { q: '平时走路时准星最容易犯的低级错误是？', options: ['放太高看天', '垂在地面或敌人肚子高度', '一直开镜', '不停切刀'], answer: 1, tip: '看地板遇到人还要往上抬枪，直接慢半拍。' },
        { q: '清点拉出掩体时，应该按什么方向键？', options: ['W + A 斜着走', '只按 A 或 D 垂直横拉', '按住 Shift 慢慢走', 'S 键后退'], answer: 1, tip: '纯 A/D 横向速度最快，对手最难跟枪。' },
        { q: '地图里最简单的爆头线参照物是？', options: ['天空云朵', '标准箱子顶沿与墙面装饰黑线', '地面裂纹', '小地图边框'], answer: 1, tip: '记住每张图常见箱子的高度，准星自然就在头线上。' },
      ],
      platinum: [
        { q: '当你离掩体较远、对手离掩体较近时，适合哪种预瞄？', options: ['贴墙静步摸', '渐进式预瞄：边横移边平滑咬住拐角外沿', '直接大跳出去', '准星埋进墙里不出来'], answer: 1, tip: '远掩体有视野优势，平滑咬住拐角能先看到对手肩膀。' },
        { q: '在掩体后准备对常规架枪位发起主动对枪时，“提前式预瞄”指什么？', options: ['拉出去再找人', '隔墙先将准星对准目标位，横拉一步到位直接开火', '先丢一颗烟', '对着空气先开两枪'], answer: 1, tip: '提前锁定目标坐标，拉出瞬间零微调直接开枪。' },
        { q: '垂直架枪防对手大拉时，准星离拐角边缘应该留多少距离？', options: ['紧贴墙壁 0 像素', '留 1~2 个身位反应余量，别贴死墙边', '留半个屏幕', '瞄准脚底'], answer: 1, tip: '人眼有 200ms 反应延迟，贴墙必被大拉过头。' },
      ],
      diamond: [
        { q: '面对包点内存在交叉枪线（如包点死角+二楼）时，分段清点的核心原则是？', options: ['大脚步直接冲中间', '利用近掩体挡住二楼视野，先孤立清掉死角再转二楼', '同时左右晃看两边', '等时间归零'], answer: 1, tip: '永远用掩体物理隔绝第二条枪线，把 1v2 拆成两个 1v1。' },
        { q: '对手已锁定你的位置准备架死，此时想 Re-peek 最忌讳？', options: ['换个高低位再拉', '立刻用同样节奏同一高度再拉一次', '先晃身骗一枪', '让队友交闪再拉'], answer: 1, tip: '原高度二次干拉等于把头往对方预瞄点里撞。' },
        { q: '什么是“Poppin Swing（延迟大拉）”的正确使用场景？', options: ['1v1 极近距离', '对手准星锁死常规小身位时，多跑 2 步打破其预瞄再急停反杀', '自己没甲拿手枪时', '静步摸后背时'], answer: 1, tip: '专门用来惩罚只架小身位的稳健架枪手。' },
      ],
    },
  },
  {
    day: 3,
    title: '经济运营与起枪纪律',
    subtitle: '全队同买同存，绝不独狼裸起',
    defaultBv: 'BV1bQggz9EDV',
    ytId: 'CKgZdRCr0IM',
    recommendedGame: 'econ',
    mantra: '赢了拿长枪压制，输了保下局 3900+，绝不单独强起！',
    povType: 'econ',
    povLabel: '第一视角：购买界面经济联动计算',
    keyPoints: [
      '全起标准线：步枪 2900 + 重甲 1000 + 基础技能 ≈ 4200~4500 誉币。',
      '手枪局赢了，第二局必须全队起冲锋枪/长枪+甲（Anti-Eco），别省钱给对面翻盘机会。',
      '手枪局输了，第二局全队 Eco 把下局保底压在 3900 以上，第三局齐装满员打长枪。',
      '鼠标悬停购买界面的“下局最低”数字，它是你买不买半甲/正义的唯一红线。',
    ],
    quizzes: {
      gold: [
        { q: '第 1 局手枪局赢了，第 2 局全队最正确的起枪策略是？', options: ['继续全员用经典省钱', '全队起骇灵/斗牛犬/狂徒+护甲，扩大胜势', '只买重甲不买枪', '买一把大狙'], answer: 1, tip: '手枪局赢了不起枪，等于白送对面 50/50 翻盘局。' },
        { q: '第 1 局手枪局输了且没下包，第 2 局常规应该？', options: ['花光所有钱买半甲+狂怒', '全队 Eco 存钱，确保第 3 局都能起长枪+重甲', '自己买蜂刺单干', '买全技能不买甲'], answer: 1, tip: '整齐存一局，第三局全起长枪胜率最高。' },
        { q: '购买步枪（狂徒/幻象）配重甲，单人最低需要多少誉币？', options: ['2900', '3500', '3900', '5000'], answer: 2, tip: '2900 步枪 + 1000 重甲 = 3900，再加技能约 4300。' },
      ],
      platinum: [
        { q: '全队 4 人只有 2200 决定 Eco，你手里有 4100，此时最合理的选择是？', options: ['自己买狂徒重甲单干', '留够下局满起资金，只买把正义或轻甲跟队一起省', '给队友发两把短管', '挂机等下局'], answer: 1, tip: '孤狼起长枪死了直接掉枪资敌，还导致下局你反而没钱。' },
        { q: '第 3 局“奖励局（Bonus Round）”我方手持上局存活的骇灵，核心目标是什么？', options: ['必须 100% 赢下这局', '尽量换掉对方 2~3 把长枪打伤对面经济，同时不花光存款', '全员卖掉骇灵买狂徒', '躲家里保枪'], answer: 1, tip: '奖励局不强求必赢，核心是消耗对面长枪并保持下局满起。' },
        { q: '连败 2 局后（连败补贴 2400），当前手里 1600，买一把 800 正义后下局最少有多少钱？', options: ['2400', '3200', '3700', '4000'], answer: 1, tip: '剩余 800 + 下局失败补贴 2400（连败3为2900）= 3200~3700，注意看下局最低线。' },
      ],
      diamond: [
        { q: '下半场 11-12 赛点局，全队经济仅 2800 左右，此时应该？', options: ['为了经济继续 Eco', '必须 All-in 强起（半甲+警长/斗牛犬+关键技能），没有下一局了', '全员买短管赌近点', '留 1000 备用'], answer: 1, tip: '赛点局或半场最后一局（第12局）绝不留钱！' },
        { q: '进攻方第 1 局下包但输了，全队每人多了 300 下包钱，此时第 2 局常见高阶策略是？', options: ['依然无脑裸手枪', '可考虑全队半甲+正义/蜂刺强起拼翻盘，或留钱第 3 局满道具', '一人起狂徒四人裸奔', '全买重甲不买枪'], answer: 1, tip: '下包补贴让强起或第三局满道具都有极高战术弹性。' },
        { q: '尚勃勒在全队 Eco 局时，独特的经济运营技巧是？', options: ['把钱全买重甲', '只买 4~6 发猎头者子弹（每发100），保留完整下局满起经济', '卖掉传送锚点', '买冥驹不买甲'], answer: 1, tip: 'Q 技能子弹跨回合保留，低成本就能拿远距离一枪秒杀权。' },
      ],
    },
  },
  {
    day: 4,
    title: '小地图读图与转点时机',
    subtitle: '每 3 秒瞥一眼雷达，比队友报点更快',
    defaultBv: 'BV1nZN5zBETT',
    ytId: '4vfa_5gAY7I',
    recommendedGame: 'radar',
    mantra: '脚下没敌人就看小地图：少人必绕后，露包立刻转！',
    povType: 'radar',
    povLabel: '第一视角：战术雷达信息流与转点判断',
    keyPoints: [
      '把小地图设置成“固定视角 + 显示整张地图”，别让地图跟着你乱转。',
      '每次躲回掩体换弹、转点跑路时，养成顺眼扫一下左上角雷达的习惯。',
      '看到对面 3 人在 A 露头但没看到爆能器，B 点千万别急着全员跑空。',
      '小地图上的白色扇形是队友视野，扇形没覆盖的缺口就是你最该防的绕后位。',
    ],
    quizzes: {
      gold: [
        { q: '新手最推荐的小地图显示设置是？', options: ['居中跟随玩家旋转', '固定地图 + 缩放调小以看到全图', '直接关掉小地图', '透明度拉到 0'], answer: 1, tip: '固定全图能一眼看清另一条线的队友视野和掉包位置。' },
        { q: '防守方在 B 点站岗，小地图看到 A 点同时出现 4 个红点加爆能器图标，应该？', options: ['继续死守 B 点不动', '立刻提刀快速回防 A 点，同时留意中路', '直接保枪', '原地发呆'], answer: 1, tip: '看到爆能器+大部队，立刻转点支援别让队友孤军奋战。' },
        { q: '小地图上队友图标前方的白色扇形区域代表什么？', options: ['技能范围', '队友当前的视野覆盖范围', '脚步声范围', '手雷落点'], answer: 1, tip: '看白色扇形就知道哪条路有队友帮架，哪条路是盲区。' },
      ],
      platinum: [
        { q: '防守方 A 点爆出两颗烟和一颗闪，但小地图只看到 1 个敌人且未见包，B 点单防的你应该？', options: ['立刻全速刀跑去 A', '先收信息控 B 前点，确认见包或 A 队友交火人数后再转', '直接前压到对面家里', '在原地静步转圈'], answer: 1, tip: '铂金局假打极多，不见包不轻易放空整个包点。' },
        { q: '进攻方全队正在打 A，小地图发现中路队友死于敌方绕后，此时你作为二号位应该？', options: ['不管继续冲', '迅速帮队伍架住屁股或提醒留一人断后，防止被前后夹击', '立刻回头单挑中路', '原地换弹'], answer: 1, tip: '小地图第一时间暴露了侧面缺口，及时补防能救全队。' },
        { q: '如何通过小地图上的“问号图标”获取价值？', options: ['问号没用', '问号标记了敌人最后现身位置，用来推算他走到你面前的最短秒数', '问号代表队友掉线', '问号代表掉枪'], answer: 1, tip: '用最后现身时间+距离，就能精准算死对手的 Timing。' },
      ],
      diamond: [
        { q: '残局 2v2，队友在 A 小与敌人交火，小地图未见另一名敌人且距离开局已 50 秒，你的第一直觉是？', options: ['他肯定也在 A 小', '立刻结合地图缺口防 B 转 A 的后路夹击或提前占好交叉点', '直接静步走回出生点', '打字问队友'], answer: 1, tip: '钻石局信息推理看“没出现的人在哪里”。' },
        { q: '进攻方打成 3v3，我方掉包在 A 大但小地图显示敌方哨卫绊线已断在 B，最优决策是？', options: ['强行冲 A 大捡包', '利用 A 假动作牵制，快速拿回包转打已经空虚的 B 点', '全员架死 A 大等时间结束', '各自单走'], answer: 1, tip: '读懂小地图的兵力倾斜，打对手防线最薄弱的一侧。' },
        { q: '小地图视野圆圈（脚步声圈）在残局中最实用的用法是？', options: ['装饰好看', '奔跑时确认白圈边缘不碰到敌方可能藏身位，做到极致提速且不漏音', '判断狙击枪射程', '判断烟雾时间'], answer: 1, tip: '卡着脚步圈边缘跑图，既省时间又完全静音。' },
      ],
    },
  },
  {
    day: 5,
    title: '道具反闪与拉枪破局',
    subtitle: '听声瞬间甩鼠背闪，反手收掉干拉怪',
    defaultBv: 'BV12B26BrEuY',
    ytId: 'Xjs7xdMkLAE',
    recommendedGame: 'antiflash',
    mantra: '听见闪光音效立刻甩头 120°，闪炸瞬间回正反杀！',
    povType: 'antiflash',
    povLabel: '第一视角：瞬爆闪反闪甩头 → 回正爆头',
    keyPoints: [
      '反闪不是靠眼睛看到白屏才转，而是听到“咻/叮”引信声的 0.2 秒内立刻甩鼠。',
      '不要转 180° 转过头，甩开 110°~130° 让闪光离开视野即可，回拉更快。',
      '如果躲在掩体后，直接退一步用墙壁挡住闪光，比原地甩头更安全。',
      '对面交完闪大概率紧接着大脚步干拉，你背掉闪的瞬间就是最爽的反杀窗口。',
    ],
    quizzes: {
      gold: [
        { q: '看到敌方闪光弹飞出拐角，最正确的第一反应是？', options: ['硬扛着闪光疯狂按左键', '立刻甩鼠标背对闪光方向，闪炸后再转回来', '原地跳起来', '切出小刀'], answer: 1, tip: '背闪只吃极短半白，转回来刚好接住干拉的敌人。' },
        { q: '背闪时应该把视角甩多少度最合适？', options: ['转 30 度', '甩 110°~150° 让闪光彻底出画面，别转整整 360 度', '抬头看天 10 度', '低头看脚'], answer: 1, tip: '刚好把闪光甩出视野，回拉准星误差最小。' },
        { q: '如果你本来就站在掩体边上，遇到闪光弹更稳的处理是？', options: ['站外面硬背', '直接缩回掩体后躲掉，听脚步再拉出反打', '往前冲', '原地蹲下'], answer: 1, tip: '掩体物理挡闪 100% 不吃白，还能保住预瞄线。' },
      ],
      platinum: [
        { q: '面对不死鸟（火男）贴墙极速闪光，为什么经常来不及背？', options: ['帧率太低', '站位离拐角太近且没提前留背闪心理预期，应站稍远或贴掩体', '鼠标垫太小', '枪太重'], answer: 1, tip: '对阵火男/夜露/铁臂时，架枪心里要提前挂着“随时背闪”这根弦。' },
        { q: '面对蕾娜的“睥睨（紫眼）”，下面哪种处理方式最赚？', options: ['背过身完全不管', '秒打掉紫眼或立刻退回掩体，千万别盯着眼硬对枪', '往紫眼脚下丢烟', '原地蹲扫紫眼下面'], answer: 1, tip: '紫眼不致盲背身，但近距离极易秒拆，拆完顺手压枪。' },
        { q: '成功背掉敌方一颗进攻闪后，下一秒最该做什么？', options: ['立刻转身跑去另一点', '准星回正到爆头线，准备接住对面跟着闪光冲出来的干拉人', '原地换弹', '发公屏打字'], answer: 1, tip: '对手以为你全白，拉出来往往很随意，是白给的人头。' },
      ],
      diamond: [
        { q: '高分段防守架枪时，什么叫“防闪架点（Anti-Flash Position）”？', options: ['站在点外挂机', '躲在死角贴墙面向墙面，等队友报闪光炸完瞬间拉出打侧身', '背对着门走', '只用霰弹枪'], answer: 1, tip: '不吃第一波闪，等对面冲进点背身全露时一锅端。' },
        { q: '敌方斯凯放鸟侦察闪，你听到鸟叫但没爆闪，这通常意味着？', options: ['对面手滑了', '对面假闪骗你转头，或者拉长距离准备在你回正瞬间爆闪', '鸟自己消失了', '服务器卡顿'], answer: 1, tip: '听清引信爆发声再彻底转头，别被假闪骗丢架枪权。' },
        { q: '作为捷风/尚勃勒，架前点遭遇铁臂隔墙瞬闪时，最优保命连招是？', options: ['硬站着对枪', '瞬按 E（逐风/传送）直接撤出危险区，不赌运气', '起跳开枪', '原地封烟'], answer: 1, tip: '有位移技能绝不硬吃瞬闪，活着就有下一波机会。' },
      ],
    },
  },
  {
    day: 6,
    title: '优势枪位与近大远小',
    subtitle: '远离拐角占视野便宜，多用非常规位',
    defaultBv: 'BV1NhWYzyEMJ',
    ytId: '8lgwinmOFMI',
    recommendedGame: 'strafe',
    mantra: '谁离墙远谁先看到人！别连着两局站同一个死角！',
    povType: 'angle',
    povLabel: '第一视角：几何视角差（近大远小）对比',
    keyPoints: [
      '几何定律：离中间掩体越远，你越早看到对手的肩膀和手肘。',
      '贴着墙角往外探头是最亏的，对面早看到你半个身子你却看不见他。',
      '非常规位（Off-Angle）站在开阔处半步外，专门打乱高手的预瞄记忆。',
      '没有位移技能站非常规位必须一枪收掉，有捷风/尚勃勒位移就能白嫖。',
    ],
    quizzes: {
      gold: [
        { q: '两人隔着同一个墙角对峙，谁会更早看到对方？', options: ['离墙角更近的人', '离墙角更远的人', '同时看到', '看谁皮肤贵'], answer: 1, tip: '这就是“近大远小”几何优势，离拐角远的一方先见人。' },
        { q: '防守方连着 3 局都蹲在同一个角落架枪，最大风险是？', options: ['电脑发烫', '被对手记住习惯，直接提前枪或道具灌死', '子弹变少', '队友不高兴'], answer: 1, tip: '每局换一个站位，让对手永远猜不到你在哪。' },
        { q: '什么时候可以放心站非常规开阔位偷人？', options: ['手里没技能且残血', '你是捷风开着逐风，或尚勃勒脚下踩着传送锚点时', '对面有大狙直架', '自己拿着短管'], answer: 1, tip: '位移英雄能把一次性非常规位变成无伤白嫖位。' },
      ],
      platinum: [
        { q: '进攻方被迫处于“贴近拐角”的劣势位，该如何化解？', options: ['贴墙静步慢慢蹭出来', '用闪光逼退对手，或大脚步横向大拉打破对方预瞄', '原地蹲着挪出去', '直接放弃不打了'], answer: 1, tip: '劣势位慢摸等于送肩膀，必须用速度或道具打破平衡。' },
        { q: '防守方和队友打“交叉火力（Crossfire）”的核心要求是？', options: ['两人站重叠在一起', '两人分站不同角度，敌方看 A 就必须把侧身/背身露给 B', '一人看门一人看墙', '谁先看到谁先跑'], answer: 1, tip: '交叉火力让对手顾此失彼，哪怕换一也能稳吃对面。' },
        { q: '尚勃勒架狙时，为什么偏爱站在非常规斜角而非贴死常规箱子？', options: ['风景好', '对手清点预瞄扫过常规位后准星会放松，正好撞进你的狙线', '子弹飞得快', '传送距离变长'], answer: 1, tip: '反预瞄斜角 + E 瞬间撤离 = 极高容错首杀。' },
      ],
      diamond: [
        { q: '高分段“小缝架枪（Pixel Angle）”最核心的实战作用是？', options: ['追求一枪爆头', '极低风险拿敌方过点信息+蹭伤，绝不贪第二枪', '练习鼠标微调', '拖延队友'], answer: 1, tip: '小缝只负责拿信息与蹭血，看到人立刻撤走变阵。' },
        { q: '与队友打“Contact Play（静默接触）”时，站位间距应保持？', options: ['贴紧 0 米', '1~2 秒内可立刻拉出补枪（Trade）的距离，不隔着半张图', '一左一右跨包点', '一人家里挂机'], answer: 1, tip: '能秒补枪才叫协同，补不到枪就是逐个葫芦娃救爷爷。' },
        { q: '在对手拥有多把大狙的局里，进攻方清常规大狙位最稳的身法是？', options: ['直接大拉对枪', '贴墙跳看（Jump Peek）骗出狙击第一枪，趁拉栓时间抢点', '静步走出去', '蹲着探头'], answer: 1, tip: '跳看骗空枪是破解大狙统治力的低成本神技。' },
      ],
    },
  },
  {
    day: 7,
    title: '劣势局保枪与翻盘运营',
    subtitle: '懂止损才能滚雪球，别做无意义送枪人',
    defaultBv: 'BV1fvxXz8EQb',
    ytId: 'IPODfOQyYiA',
    recommendedGame: 'econ',
    mantra: '1v4 没把握果断保枪，阴掉对面一把长枪比硬拆更赚！',
    povType: 'save',
    povLabel: '第一视角：保枪经济账与蹲点收过路费',
    keyPoints: [
      '1v4 且无大招、时间不足 15 秒时，硬冲回防胜率不到 5%，果断保住 3900 装备。',
      '保枪不是站角落等死：卡在对手转点/搜剿的必经路上，能白嫖 1~2 把长枪血赚。',
      '注意保枪惩罚：防守方保枪存活只拿 1000 誉币，但省下的步枪+重甲值 3900，净赚 2900！',
      '如果对面经济很差，保枪时打掉对方两把长枪能直接打崩对面下局经济。',
    ],
    quizzes: {
      gold: [
        { q: '防守方剩下你 1v4，包已经下了且你没大招，手里拿着狂徒满甲，应该？', options: ['大脚步冲进点一打四', '果断保枪并找机会偷掉追击的敌人，保住下局长枪', '原地把枪扔掉', '等包炸死自己'], answer: 1, tip: '保住狂徒+重甲相当于给全队省下 3900 誉币。' },
        { q: '保枪存活下来后，本局系统给你的回合结束誉币是多少？', options: ['0 誉币', '1000 誉币', '3000 誉币', '5000 誉币'], answer: 1, tip: '保枪存活固定 1000 誉币，但加上手里的 3900 装备依然血赚。' },
        { q: '如果手里只有一把免费经典手枪，1v4 时需要保枪吗？', options: ['必须保住经典', '不需要！冲出去尽量偷人或直接战死，拿到完整失败补贴', '躲角落等时间结束', '去拆包骗自己'], answer: 1, tip: '拿手枪保枪存活只给 1000，战死能拿 1900~2900 失败补贴！' },
      ],
      platinum: [
        { q: '防守方 2v4 决定保枪，看到包点已经快炸了，两名保枪队友应该？', options: ['各跑各的', '双架一个出口，只要对面敢追出来缴枪就稳吃 1~2 人', '冲进包点看烟花', '原地扔技能'], answer: 1, tip: '双人保枪架好交叉位，经常能白嫖对面贪人头的长枪。' },
        { q: '进攻方 1v3 没下包且时间只剩 12 秒，离包点很远，应该？', options: ['直接挂机被时间耗死', '主动寻找安全保枪位（或手里没枪就冲出去战死拿补贴）', '原地空放大招', '把枪扔出地图'], answer: 1, tip: '进攻方超时存活同样只给 1000，要算清楚手里枪值不值。' },
        { q: '什么时候哪怕 1v3 也要硬着头皮拼回防，绝不能保枪？', options: ['第一局', '赛点局（对面 12 分）或上半场第 12 局', '自己心情不好时', '手里拿骇灵时'], answer: 1, tip: '第 12 局换边清空经济，对面赛点输了直接结束，没有保枪的意义！' },
      ],
      diamond: [
        { q: '防守方 1v3 你手里有狂徒，但全队下局经济非常差，此时保枪的最高收益动作是？', options: ['缩在家里一动不动', '算准爆炸前 5 秒去偷外围断后位，打掉对方长枪立刻撤离', '直接冲进包点换一个', '把狂徒换成地上正义'], answer: 1, tip: 'Exit Frag（收过路费）既保自己枪又重创对手经济。' },
        { q: '敌方上局全员保了 3 把长枪，本局我方经济富裕，最该提防什么？', options: ['对面没钱起枪', '对面其实拥有完整长枪+满道具，千万别当成 Eco 局轻敌干拉', '对面会全员挂机', '对面没有护甲'], answer: 1, tip: 'Tab 看清楚对面存活装备，别把保枪翻盘局当成福利局打。' },
        { q: '全队经济只够 2 人起长枪、3 人没钱时，高分段常见的“英雄枪（Hero Rifle）”怎么配？', options: ['给枪法最差的', '给有位移/首杀能力的决斗或尚勃勒起长枪，其余队友配技能+半甲/手枪帮拉扯补枪', '全员买蜂刺', '把钱全存着'], answer: 1, tip: '把唯一长枪集中在最强击杀点，搭配队友技能创造破局。' },
      ],
    },
  },
  {
    day: 8,
    title: '1vX 残局切割与时间博弈',
    subtitle: '把 1v3 拆成三个 1v1，用假拆逼对手露面',
    defaultBv: 'BV1xv4GzwEnK',
    ytId: '4vfa_5gAY7I',
    recommendedGame: 'radar',
    mantra: '残局先想时间再想枪法：拆半包是底牌，绝不主动吃交叉！',
    povType: 'clutch',
    povLabel: '第一视角：1v2 拆半包骗拉 → 孤立反杀',
    keyPoints: [
      '爆能器总倒计时 45 秒，完整拆包 7 秒（每半格 3.5 秒），心里必须有秒表。',
      '残局 1v2 绝不能让两人同时看到你，利用掩体或烟雾先秒掉离你最近的那个。',
      '防守残局“轻点一下假拆”立刻架枪，90% 的黄金/铂金进攻方会忍不住立刻拉出来。',
      '进攻残局下完包别急着对枪！拖够 38 秒后，对方必须强拆，主动权完全在你手里。',
    ],
    quizzes: {
      gold: [
        { q: '无畏契约爆能器完整拆除需要几秒？拆到一半（保存进度）需要几秒？', options: ['10秒 / 5秒', '7秒 / 3.5秒', '5秒 / 2.5秒', '8秒 / 4秒'], answer: 1, tip: '牢记 7 秒和 3.5 秒，包滴滴声变快到高频时就快炸了。' },
        { q: '进攻方 1v1 已经安全下完包，此时最容易翻车的行为是？', options: ['躲在掩体后听拆包声再拉', '主动大脚步跑出去找满血敌人对枪', '丢拖延道具', '捏好准星等对方露头'], answer: 1, tip: '时间是进攻方最好的队友，主动对枪等于放弃优势。' },
        { q: '防守方 1v1 残局，点一下包立刻松手架枪（假拆）的目的是？', options: ['测试键盘好不好用', '骗进攻方急着拉出来阻止你，把主动权抢回来', '让包变慢', '恢复血量'], answer: 1, tip: '假拆能把躲在暗处的进攻方直接钓出来。' },
      ],
      platinum: [
        { q: '防守方 1v1，你点了一下假拆，等了 3 秒对面没拉出来，说明什么？', options: ['对面掉线了', '对面很冷静或者离得远，此时可以直接真拆到一半（3.5秒）再博弈', '包已经坏了', '必须立刻跑路'], answer: 1, tip: '拆到一半声音音调变高，对面听到半包声后心理压力会瞬间拉满。' },
        { q: '防守方 1v2 残局，最关键的破局思路是？', options: ['在包点中间转圈找两个人', '主动提速先抓单干掉离你最近的一人，把 1v2 变成 1v1', '原地静步等到最后 5 秒', '先把所有技能扔完'], answer: 1, tip: '拖得越久对面越容易站好交叉火力，早抓单才能活。' },
        { q: '进攻方 1v1 下包时，为什么尽量要把包下在“开放位（如面朝 A 大）”？', options: ['看起来帅', '方便你撤退到更安全远点架包，不用被迫留在点内近身肉搏', '爆炸范围更大', '下包速度更快'], answer: 1, tip: '好包位等于白送你 30% 残局胜率。' },
      ],
      diamond: [
        { q: '防守方 1v1 混烟强拆时，什么情况值得直接“一拆到底（Stick）”？', options: ['对面满技能且离你 5 米', '已经拆过一半，或你判断对手位置极远/习惯先晃身再开枪，果断咬死 3.5 秒赌心理', '手里没子弹', '刚开局'], answer: 1, tip: '高分段心理博弈：对面以为你会假拆，你反手咬死半包直接拆完！' },
        { q: '爆能器每秒闪光与滴答声频率进入“最快连续蜂鸣”时，大约还剩多久？', options: ['15 秒', '10 秒', '5 秒以内（此时没拆到一半已经绝对来不及了）', '20 秒'], answer: 2, tip: '进入高频连续蜂鸣≈5秒，无半包进度立刻放弃保枪！' },
        { q: '进攻方 1v1 残局，听到对手第一声拆包后，高段位最稳的拉出节奏是？', options: ['0.1 秒立刻大拉', '延迟 1.5~2 秒再小身位晃看，防假拆同时不给对方拆到 3.5 秒半包', '等 5 秒再看', '一直躲着不看'], answer: 1, tip: '卡在 2 秒左右晃看，既不吃假拆陷阱，又能打断半包。' },
      ],
    },
  },
  {
    day: 9,
    title: '捷风 / 尚勃勒核心技能联动',
    subtitle: '技能不是摆设，每次出手都要换来空间或击杀',
    defaultBv: 'BV1DMEtzxEJo',
    ytId: '8lgwinmOFMI',
    recommendedGame: 'antiflash',
    mantra: '捷风烟雾+逐风撕开防线；尚勃勒先放锚点再开第一枪！',
    povType: 'ability',
    povLabel: '第一视角：烟雾逐风进点 / 一枪瞬传撤离',
    keyPoints: [
      '捷风破点铁律：先提前按 E 激活逐风，再丢 C 瞬烟进烟，绝不空身干冲。',
      '捷风大招飓刃：全速移动+跳跃 100% 精准，经济局就是你的免费步枪。',
      '尚勃勒铁律：没放好 E 传送锚点前，绝不站大马路跟人对枪。',
      '尚勃勒绊线（C）放背后防绕后，自己只管专心架正面一条线。',
    ],
    quizzes: {
      gold: [
        { q: '捷风准备用 E（逐风）冲进包点前，最关键的前置操作是？', options: ['先换好小刀', '提前按一次 E 激活充能窗口，再丢烟进烟', '原地起跳三下', '把 Q 用完'], answer: 1, tip: '现按现冲有前摇延迟，提前激活才能无缝位移。' },
        { q: '尚勃勒开局防守架枪前，必须先做什么？', options: ['先开两枪试手感', '先把 E 传送锚点放在掩体安全区，确保自己在传送圈内', '先把 Q 子弹打完', '冲出包点'], answer: 1, tip: '踩在圈里才有免死金牌，出圈等于白板英雄。' },
        { q: '捷风大招“飓刃”左键单发的最大优势是？', options: ['可以穿厚墙', '奔跑和空中跳跃时依然 100% 精准，击杀还能刷新飞镖', '一发打身体必死', '自带透视'], answer: 1, tip: '利用机动性打动态头，别站着不动当活靶。' },
      ],
      platinum: [
        { q: '捷风 C 烟雾 + E 逐风进烟后，在烟里第一秒该看哪？', options: ['盯着烟雾中心发呆', '立刻甩头扫一眼包点死角拿信息，同时顺着烟边缘出烟打侧身', '直接回头跑出包点', '原地换弹'], answer: 1, tip: '进烟的瞬间转视角能帮队友报出大半个包点的站位！' },
        { q: '尚勃勒的 C（商标/绊线）被敌方打掉时，你获得的最高价值是？', options: ['亏了 200 块钱', '立刻确认对手就在该侧摸排，马上转头防绕后或呼叫队友夹击', '说明对面没子弹了', '毫无意义'], answer: 1, tip: '绊线既是减速陷阱，更是全自动防绕后报警器。' },
        { q: '捷风防守方拿着大狙架前点，开完第一枪无论中没中都应该？', options: ['原地等拉栓再开第二枪', '立刻按 E 逐风滑回掩体，绝不贪第二枪', '切手枪往前冲', '原地蹲下'], answer: 1, tip: '打一枪立刻 E 走，把零换一做到极致。' },
      ],
      diamond: [
        { q: '进攻方全队 Eco 局，捷风攒满大招（飓刃），最赚的团队经济打法是？', options: ['依然花 2900 买狂徒', '捷风只买轻甲/重甲用大招当主武器，把省下的钱给队友发枪或存下局', '留着大招不放', '大招右键贴脸乱丢'], answer: 1, tip: '捷风大招=免费 2900 顶级步枪，是全队最强经济引擎。' },
        { q: '尚勃勒大招“贵宾限行（金狙）”相比普通冥驹，最致命的实战优势是？', options: ['子弹更多', '极快拉栓速度 + 击杀地面留减速场，专门用来连杀抱团提速的敌人', '开镜不用花时间', '可以自动瞄准'], answer: 1, tip: '击杀产生的减速场能彻底卡死对面二号位补枪节奏。' },
        { q: '捷风在包点内进烟后，如何防止被对面预判混烟扫死？', options: ['站在烟正中央不动', '落烟瞬间立刻横移到烟雾靠掩体一侧，或 Q 升空上高箱打破高度预瞄', '往烟里疯狂开枪暴露位置', '原地蹲着'], answer: 1, tip: '别蹲烟中心，落烟即偏位或上箱，让对手混烟全打空气。' },
      ],
    },
  },
  {
    day: 10,
    title: '排位实战验收与心态稳盘',
    subtitle: '把 9 天肌肉记忆带进排位，拒绝上头连跪',
    defaultBv: 'BV1ivoLYWE6s',
    ytId: 'kNqMCSb6haM',
    recommendedGame: 'strafe',
    mantra: '连输 2 局立刻停排！每局只盯 1 个小目标，稳扎稳打必上分！',
    povType: 'mental',
    povLabel: '第一视角：完整回合决策流（开局→中期→残局）',
    keyPoints: [
      '开排前必须先打 10 分钟靶场急停 + 1 把死斗，绝不冷手直接进排位。',
      '每局只给自己定“唯一一个要改的坏习惯”，比如“这局绝不秒蹲”。',
      '遇到压力怪队友直接一键屏蔽麦，把精力 100% 留在小地图和准星上。',
      '打完立刻用本营 Tab 3 做 30 秒复盘 + 数据诊断，针对短板去 Tab 4 补练。',
    ],
    quizzes: {
      gold: [
        { q: '排位连输 2 局且已经开始烦躁干拉时，最明智的做法是？', options: ['继续开第三局把分赢回来', '立刻停排休息或去靶场/小游戏冷静，绝不带情绪上分', '换个从没玩过的英雄', '和队友对喷'], answer: 1, tip: '上头连跪是掉段最快的方式，及时止损就是上分。' },
        { q: '进排位前最有效率的热身组合是？', options: ['直接开排位边打边热', '5~10分钟靶场急停爆头线 + 1局专注预瞄的死斗', '打 2 小时乱斗', '看 1 小时集锦'], answer: 1, tip: '短而精的热身能把爆头线和急停手感拉满。' },
        { q: '每场排位赛后做复盘，最高效的方式是？', options: ['写 2000 字检讨', '30 秒内记下主要死因标签 + 下局唯一只改这一件事', '只看自己拿了多少人头', '怪队友太菜'], answer: 1, tip: '一次只改一个具体坏习惯，10 局就能脱胎换骨。' },
      ],
      platinum: [
        { q: '上半场 3-9 落后准备换边，此时团队翻盘最关键的转折点是？', options: ['直接发起投降', '全力拿下下半场手枪局 + 第 14 局，把比分迅速追到 6-9 稳住心态', '各自单走刷数据', '开始玩花活'], answer: 1, tip: '无畏契约攻防极易一边倒，拿下下半场手枪局就能吹响翻盘号角。' },
        { q: '对局中发现自己手感冰凉、对枪总慢半拍时，如何立刻止血？', options: ['继续头铁每局干拉首杀', '主动后撤帮队友拉枪线/打补枪/多交道具，用意识赢下回合', '只买霰弹枪蹲家', '全程挂机'], answer: 1, tip: '枪硬不了就打脑子，帮队友补枪同样能赢排位。' },
        { q: '为什么强调“不要在局内反复看 Tab 战绩面板”？', options: ['会掉帧', '容易产生战绩焦虑，导致为了刷人头做出错误决策', '键盘会坏', '看不到小地图'], answer: 1, tip: '只看 Tab 确认双方经济和大招点数，别被 KDA 绑架心态。' },
      ],
      diamond: [
        { q: '钻石冲超凡阶段，最容易拉开差距的隐形能力是？', options: ['炫酷的转刀动作', '逆风局的情绪稳定 + 简洁精准的 3 秒报点（位置+人数+血量）', '买更多皮肤', '每局都指挥别人怎么玩'], answer: 1, tip: '高质量简短报点（如“A大两人，捷风残80”）比情绪抱怨强十倍。' },
        { q: '当你作为决斗/尚勃勒连续 3 局首杀失利时，高分段该如何调整节奏？', options: ['第四局继续同样套路拼命', '改变开局节奏（改慢摸、换防线、或让先锋先给道具再出），打破对手预判', '原地摆烂', '直接换号'], answer: 1, tip: '对手已经摸透你前 3 局习惯，变奏是打破连死的唯一解。' },
        { q: '10 天特训结束后，保持段位持续上涨的闭环习惯是？', options: ['再也不练枪', '每周用数据诊断查 7 维短板 → 定向刷英雄专项卡 → 排位单点验收', '每天打 15 局排位不复盘', '只玩娱乐模式'], answer: 1, tip: '“数据定位短板 → 专项靶向练习 → 实战验收”才是职业级进步闭环。' },
      ],
    },
  },
];

// 12 Hero Drills (6 Jett + 6 Chamber, 2 入门 / 2 进阶 / 2 高阶 each)
const HERO_DRILLS: HeroDrill[] = [
  // JETT (6 drills)
  {
    id: 'jett-1',
    agent: 'jett',
    tier: '入门',
    title: '瞬烟 + 逐风破点一条龙',
    mantra: '先亮 E 再扔烟，进烟瞬间甩头看全点！',
    defaultBv: 'BV1DMEtzxEJo',
    ytId: '8lgwinmOFMI',
    targetDim: 'comboCompletion',
    what: ['练捷风最核心的进攻破点连招：提前激活 E → 丢 C 烟 → E 进烟。', '解决“冲进去就死”或“按 E 按不出来”的卡手问题。'],
    how: ['自定义亚海悬城 A 点，站在 A 大口提前按 E。', '向包点电箱旁丢 C 烟，烟落地瞬间按 E 滑进烟内并 180° 甩头扫点。', '连续完成 15 次丝滑无停顿即算打卡。'],
  },
  {
    id: 'jett-2',
    agent: 'jett',
    tier: '入门',
    title: '靶场急停 2 连发 + 爆头线校准',
    mantra: '准星锁死机器人眉心，脚停再点两发！',
    defaultBv: 'BV1wx421m7ap',
    ytId: 'UDGxQ1c6t1I',
    targetDim: 'hsRate',
    what: ['强化步枪第一发爆头率，戒掉移动开枪和秒蹲。', '把爆头线刻进手腕肌肉记忆。'],
    how: ['靶场选“中等机器人”+ 开启射击误差图表。', 'A/D 横移一步→急停→2 连发点爆头，全程误差线保持纯蓝。', '打出 22/30 以上（钻石 26/30）完成打卡。'],
  },
  {
    id: 'jett-3',
    agent: 'jett',
    tier: '进阶',
    title: '高机动一枪即撤（大狙/步枪白嫖）',
    mantra: '不管中没中，开枪 0.2 秒内必须按 E 滑走！',
    defaultBv: 'BV1JDPxezEPH',
    ytId: 'Xjs7xdMkLAE',
    targetDim: 'positioning',
    what: ['练防守前压白嫖首杀后零伤撤离，戒掉“贪第二枪被补死”。', '强化非常规站位 + 逐风撤退的肌肉反射。'],
    how: ['靶场/死斗中提前激活 E，拉出掩体只打 1 发（大狙或狂徒点射）。', '枪响瞬间立刻按 A/D + E 撤回掩体，绝不看击杀提示再按。', '连续 10 轮“开枪即撤”无延迟算过关。'],
  },
  {
    id: 'jett-4',
    agent: 'jett',
    tier: '进阶',
    title: '听声反闪 + 瞬烟反制节奏',
    mantra: '闪光进视野前甩头，躲不过就往脚下丢 C 烟！',
    defaultBv: 'BV12B26BrEuY',
    ytId: '4vfa_5gAY7I',
    targetDim: 'reactionMs',
    what: ['缩短遇敌与遇闪反应时间，避免前压吃满全白白给。', '练就“背闪回拉”与“残血脚下烟”保命双保险。'],
    how: ['先在 Tab 2 玩 3 轮“道具反闪转身”把平均反应压进当前段位标准。', '进死斗刻意站在包点前点，听见声音/见人第一时间甩枪或 E 撤。', '记录 1 局死斗遇敌反击顺畅度后打卡。'],
  },
  {
    id: 'jett-5',
    agent: 'jett',
    tier: '高阶',
    title: '飓刃空中拉扯 + 经济局翻盘',
    mantra: '开大别站桩！左右滑步+起跳专点移动头！',
    defaultBv: 'BV12B26BrEuY',
    ytId: 'kNqMCSb6haM',
    targetDim: 'econDecision',
    what: ['练飓刃全速移动精准单点，把大招当成免费步枪盘活全队经济。', '掌握 Q 升空打高打低视野差。'],
    how: ['靶场开启“机器人左右移动”，开飓刃全程不松方向键只用左键点爆头。', '加入 Q 升空在最高点精准点掉 2 个机器人。', '连续刷新飞镖击杀 12 个以上完成打卡。'],
  },
  {
    id: 'jett-6',
    agent: 'jett',
    tier: '高阶',
    title: '1vX 残局封烟切割 + 技能骗位',
    mantra: '丢假烟骗对手架点，走反侧偷袭收割！',
    defaultBv: 'BV1xv4GzwEnK',
    ytId: '4vfa_5gAY7I',
    targetDim: 'clutchWinRate',
    what: ['提升残局 1v2 / 1v3 胜率，学会用 4.5 秒短烟隔断交叉火力。', '练就“半包心理博弈 + 假烟声东击西”。'],
    how: ['进自定义包点模拟：往左侧丢 C 烟制造过点假象，实际静步绕右侧清人。', '排位残局中强制执行“先找单挑，绝不吃双枪线”。', '复盘 1 场残局录像确认执行到位后打卡。'],
  },

  // CHAMBER (6 drills)
  {
    id: 'chamber-1',
    agent: 'chamber',
    tier: '入门',
    title: '猎头者（Q）开镜微调一枪头',
    mantra: 'Q 不是手枪是迷你大狙！稳住准星一枪定乾坤！',
    defaultBv: 'BV1NhWYzyEMJ',
    ytId: 'IPODfOQyYiA',
    targetDim: 'hsRate',
    what: ['练尚勃勒 Q 技能 8 发精准确认爆头，解决经济局没火力的问题。', '戒掉把 Q 当正义连点乱扫的坏习惯。'],
    how: ['靶场只买 Q（猎头者）开启中等机器人。', '每次强制“开右键瞄准 → 确认在头上 → 单点 1 发”，追求 8 发至少 6 爆头。', '打满 3 轮精准单点后完成打卡。'],
  },
  {
    id: 'chamber-2',
    agent: 'chamber',
    tier: '入门',
    title: '锚点选位 + 一枪瞬传肌肉记忆',
    mantra: '脚在圈里心里不慌，枪响瞬间按 E 消失！',
    defaultBv: 'BV1TgG3zbE9x',
    ytId: 'Xjs7xdMkLAE',
    targetDim: 'comboCompletion',
    what: ['掌握传送锚点最远安全摆放位，做到“能白嫖、能瞬撤、不被追死”。', '消除架前点贪第二枪被换掉的通病。'],
    how: ['自定义任意常打地图，在 A/B 前点找 3 个“掩体后放锚点 + 圈边架非常规位”的点位。', '练习开 1 枪立刻按 E 瞬移，落地顺手切刀换点再架。', '每张常打图记住 2 套开局锚点后打卡。'],
  },
  {
    id: 'chamber-3',
    agent: 'chamber',
    tier: '进阶',
    title: '绊线防绕后 + 信息转点联动',
    mantra: '绊线一响或被打，立刻报点转头抓 timing！',
    defaultBv: 'BV1ivoLYWE6s',
    ytId: '4vfa_5gAY7I',
    targetDim: 'skillTiming',
    what: ['练哨卫控图核心：绊线放对位置，既防绕后又能解放自己专心架正面。', '养成绊线被拆立刻看小地图推算敌方位置的反射。'],
    how: ['进攻方开局必放绊线卡中路/后路，绝不忘记放就往前冲。', '防守方绊线卡死一条侧道，自己用锚点架另一条主道形成一人守两点。', '连续 2 场排位保持每回合开局放好绊线即打卡。'],
  },
  {
    id: 'chamber-4',
    agent: 'chamber',
    tier: '进阶',
    title: '非常规斜角大狙/步枪反应架点',
    mantra: '准星离拐角留一指，人影进镜立刻扣扳机！',
    defaultBv: 'BV1NhWYzyEMJ',
    ytId: '8lgwinmOFMI',
    targetDim: 'reactionMs',
    what: ['缩短架枪遇敌反应时间，避免被对手大拉直接过掉准星。', '用非常规斜角打破对方预瞄惯性。'],
    how: ['结合当前段位标准，架枪时准星留出 1~2 身位反应余量。', '死斗模式只用大狙或 Q 练习“静架非常规角 → 见人瞬间击发”。', '连续完成 15 次无甩偏首杀后打卡。'],
  },
  {
    id: 'chamber-5',
    agent: 'chamber',
    tier: '高阶',
    title: 'Eco 局 Q 技能控费 + 金狙雪球运营',
    mantra: 'Eco 只买 4 发 Q，有大招直接给队友发长枪！',
    defaultBv: 'BV1fvxXz8EQb',
    ytId: 'CKgZdRCr0IM',
    targetDim: 'econDecision',
    what: ['把尚勃勒的独特经济优势发挥到极致，帮全队多打出 2~3 个满起回合。', '掌握“大招回合零花费买枪”给队友发枪的运营节奏。'],
    how: ['Eco 局只买 4~5 发 Q 子弹，保证下局最低钱数稳超 3900。', '有大招“贵宾限行”的回合，省下 2900 步枪钱帮缺钱队友发狂徒。', '在 Tab 2 经济算盘连对 8 题 + 排位实践 1 局后打卡。'],
  },
  {
    id: 'chamber-6',
    agent: 'chamber',
    tier: '高阶',
    title: '金狙减速场连杀 + 残局孤立转点',
    mantra: '打掉一人留减速场，立刻瞬传换位架第二条线！',
    defaultBv: 'BV1nZN5zBETT',
    ytId: 'kNqMCSb6haM',
    targetDim: 'clutchWinRate',
    what: ['利用金狙极速拉栓与减速场，在残局中强行拆散对手双人补枪。', '学会传送后利用音效假象打心理差。'],
    how: ['残局提前放好跨掩体锚点：在 A 侧露枪打掉一人，立刻 E 传到 B 侧掩体。', '利用减速场拖住第二人，静步换位完成 1v2 收割。', '复盘 1 次成功残局或完成 10 次靶场金狙极速连杀后打卡。'],
  },
];

// 7-Dimension Practical Verification Checklist (Hero × Rank stratified)
const VERIFICATION_ITEMS: Record<Agent, VerificationItem[]> = {
  jett: [
    {
      id: 'hsRate',
      title: '命中率与爆头线',
      goal: '保持准星常驻头线，减少扫身体换血。',
      steps: ['过拐角前先找箱子/墙线校准高度', '中远距离强制 2~3 发急停短点', '打完看赛后爆头率是否达标'],
      standards: { gold: '爆头率 ≥ 18%', platinum: '爆头率 ≥ 23%', diamond: '爆头率 ≥ 28%' },
      wrongExample: '跑动中准星看地面，见到人先蹲下泼 10 发身体。',
      rightExample: '准星贴墙头线横拉，停脚 2 发点爆头立刻滑步。',
      failPoint: '一紧张就按 Ctrl 秒蹲，子弹全打在对手肚子上。',
      rescueMantra: '抬高一寸！见人先停脚点两发，手指离开 Ctrl！',
    },
    {
      id: 'reactionMs',
      title: '遇敌反应时间',
      goal: '架枪不走神，见人/听闪瞬间做出第一动作。',
      steps: ['架枪准星离墙留 1~2 身位反应余量', '听见闪光引信立刻甩头 120°', '见人先开枪或按 E，绝不发呆'],
      standards: { gold: '遇敌反应 ≤ 290ms', platinum: '遇敌反应 ≤ 250ms', diamond: '遇敌反应 ≤ 215ms' },
      wrongExample: '准星死贴墙边，敌人大拉出来跑过准星才慢半拍开枪。',
      rightExample: '留出反应宽容度，人影刚撞进准星瞬间点射。',
      failPoint: '架枪超过 15 秒注意力涣散，切刀瞬间被拉出来秒。',
      rescueMantra: '别贴墙、别乱切刀！每隔 5 秒微晃准星保持专注！',
    },
    {
      id: 'skillTiming',
      title: '技能使用时机',
      goal: '烟雾和升空用在关键进点/保命节点，绝不捏死。',
      steps: ['进攻先等队友交闪/狗再激活 E 进点', '残血被架死立刻往脚下丢 C 烟断视野', '大招优先在团队经济劣势局开启'],
      standards: { gold: '技能时机评分 ≥ 65', platinum: '技能时机评分 ≥ 75', diamond: '技能时机评分 ≥ 85' },
      wrongExample: '队友还没到点口自己就空身冲进去白给，死时技能全满。',
      rightExample: '配合先锋道具同时进烟破点，撕开防线帮队友拿空间。',
      failPoint: '和队友脱节 5 秒进点，死完队友才刚走到门外。',
      rescueMantra: '看一眼队友位置再冲！烟雾先掩护，逐风别白交！',
    },
    {
      id: 'comboCompletion',
      title: '核心连招完成度',
      goal: '瞬烟+逐风、一枪+逐风撤离丝滑零卡顿。',
      steps: ['破点前提前按 E 激活充能', '丢 C 烟落地瞬间 E 进烟并甩头扫点', '防守架狙开枪 0.2 秒内立刻按 E 撤'],
      standards: { gold: '连招成功率 ≥ 60%', platinum: '连招成功率 ≥ 72%', diamond: '连招成功率 ≥ 84%' },
      wrongExample: '冲到一半才发现 E 没提前激活，原地被集火融化。',
      rightExample: '提前亮 E，丢烟→进烟→扫点报位一气呵成。',
      failPoint: '进烟后站在烟正中间发呆，被对手盲扫混烟带走。',
      rescueMantra: '先亮 E 再丢烟！进烟立刻靠边走，绝不蹲烟心！',
    },
    {
      id: 'clutchWinRate',
      title: '残局处理（1vX）',
      goal: '把 1v2 拆成两个 1v1，善用短烟与时间差。',
      steps: ['先看剩余秒数决定提速还是拖时间', '用 C 烟隔断第二条枪线，先秒最近一人', '防守残局先点一下假拆钓人'],
      standards: { gold: '残局胜率 ≥ 22%', platinum: '残局胜率 ≥ 28%', diamond: '残局胜率 ≥ 35%' },
      wrongExample: '1v2 站大马路同时对枪两个人，瞬间被交叉打死。',
      rightExample: '贴掩体抓单干掉第一人，丢烟换位再打 1v1。',
      failPoint: '进攻下完包太急着找人干架，把稳赢局送成 1v1 对枪。',
      rescueMantra: '先切割再对枪！进攻下包拖时间，防守假拆骗露头！',
    },
    {
      id: 'econDecision',
      title: '经济决策纪律',
      goal: '跟队同买同存，用飓刃为全队省钱翻盘。',
      steps: ['每局开买先看队友经济和“下局最低”', '全队 Eco 时绝不独自强起长枪', '有飓刃时只买护甲，把钱留着发枪'],
      standards: { gold: '经济决策评分 ≥ 70', platinum: '经济决策评分 ≥ 80', diamond: '经济决策评分 ≥ 88' },
      wrongExample: '队友全员 Eco，自己拿 4000 强起狂徒白给还掉枪资敌。',
      rightExample: '同步全队节奏，Eco 局开大招当免费步枪打翻盘。',
      failPoint: '手枪局赢了舍不得买枪，第二局被对面正义翻盘。',
      rescueMantra: '看下局最低 3900！赢了满起压制，输了齐存别独狼！',
    },
    {
      id: 'positioning',
      title: '站位与走位控制',
      goal: '远离拐角吃视野差，绝不连续两局站死角。',
      steps: ['清点只用 A/D 垂直横拉，少按 W', '开着 E 站非常规位白嫖首杀', '每回合主动更换防守站位'],
      standards: { gold: '站位走位评分 ≥ 65', platinum: '站位走位评分 ≥ 75', diamond: '站位走位评分 ≥ 85' },
      wrongExample: '紧贴门框慢吞吞斜着蹭出去，肩膀先露被一枪爆头。',
      rightExample: '远离拐角分段清点，一次只把身位暴露给一个点位。',
      failPoint: '防守一局偷成功就一直站同一个箱子，下局被道具灌死。',
      rescueMantra: '离墙远一点！一局换一个位，贪枪必被补！',
    },
  ],
  chamber: [
    {
      id: 'hsRate',
      title: '命中率与爆头线',
      goal: '步枪与 Q 猎头者稳锁爆头线，追求一枪解决。',
      steps: ['Q 技能养成右键微调习惯，不乱连点', '架点前对准箱子/墙线锁死头高', '优先打准第一发再考虑撤离'],
      standards: { gold: '爆头率 ≥ 20%', platinum: '爆头率 ≥ 25%', diamond: '爆头率 ≥ 30%' },
      wrongExample: '把 Q 猎头者当冲锋枪快速连点，8 发全打歪。',
      rightExample: '开镜稳瞄头线，1~2 发精准收掉立刻按 E 消失。',
      failPoint: '对枪没打中第一枪不肯撤，站原地硬扫被反杀。',
      rescueMantra: 'Q 是迷你大狙！稳住第一发，没中立刻 E 撤！',
    },
    {
      id: 'reactionMs',
      title: '遇敌反应时间',
      goal: '架狙/架点极速击发，人影进镜零犹豫。',
      steps: ['大狙/Q 架点离拐角留 1.5 身位余量', '听到对面脚步提速提前屏息专注', '击发与按 E 形成连贯条件反射'],
      standards: { gold: '遇敌反应 ≤ 280ms', platinum: '遇敌反应 ≤ 240ms', diamond: '遇敌反应 ≤ 205ms' },
      wrongExample: '开镜贴死墙缝，对手大拉过去半秒才开出空枪。',
      rightExample: '留出舒适反应缝，对手撞进准星瞬间秒杀并瞬移。',
      failPoint: '开镜架太久眼睛发直，被对方瞬闪白满。',
      rescueMantra: '留缝架枪不贴墙！手放 E 键上，见闪见人瞬发瞬撤！',
    },
    {
      id: 'skillTiming',
      title: '技能使用时机',
      goal: '开局必放绊线与锚点，绝不裸奔对枪。',
      steps: ['每回合准备期先放好 C 绊线卡侧道/后路', '架枪前确认脚下在 E 传送圈范围内', '绊线被触发或打掉立刻给全队报信息'],
      standards: { gold: '技能时机评分 ≥ 65', platinum: '技能时机评分 ≥ 76', diamond: '技能时机评分 ≥ 86' },
      wrongExample: '走出传送圈外两步去对枪，想按 E 发现灰了当场白给。',
      rightExample: '踩在圈内边缘架非常规角，绊线帮看另一条路。',
      failPoint: '进攻方忘记放后路绊线，全队被对面绕后一锅端。',
      rescueMantra: '先放绊线再架枪！双脚踩圈里，出圈绝不贪！',
    },
    {
      id: 'comboCompletion',
      title: '核心连招完成度',
      goal: '一枪瞬传 + 金狙减速场连杀干净利落。',
      steps: ['打出一枪无论是否命中，立刻按 E 撤回掩体', '传送落地马上换点再架，不原路探头', '金狙击杀触发减速场后迅速预瞄第二个补枪位'],
      standards: { gold: '连招成功率 ≥ 62%', platinum: '连招成功率 ≥ 75%', diamond: '连招成功率 ≥ 85%' },
      wrongExample: '打死一人后兴奋原地接着架，被对面二号位秒补。',
      rightExample: '枪响人没，落点换角，对面冲进减速场再收一个。',
      failPoint: '锚点放得离自己太近，传完还在对面枪线里被追死。',
      rescueMantra: '一枪即撤不恋战！锚点藏深点，落地换新角！',
    },
    {
      id: 'clutchWinRate',
      title: '残局处理（1vX）',
      goal: '用锚点制造假位置，利用减速场切割人数。',
      steps: ['残局提前放好跨掩体锚点再主动找单挑', '打完一枪瞬移换边，让对手猜错你的方位', '利用金狙减速场卡住拆包或补枪路径'],
      standards: { gold: '残局胜率 ≥ 24%', platinum: '残局胜率 ≥ 30%', diamond: '残局胜率 ≥ 36%' },
      wrongExample: '残局把 E 锚点忘在老家，打完一枪无处可退被包夹。',
      rightExample: '在点内放好短距变位锚点，打一枪换一侧彻底打蒙对手。',
      failPoint: '残局为了捡步枪暴露脚步声，丢了先手优势。',
      rescueMantra: '锚点当分身用！打一枪瞬移换边，绝不原地死磕！',
    },
    {
      id: 'econDecision',
      title: '经济决策纪律',
      goal: '发挥 Q 技能与金狙经济红利，全队滚雪球。',
      steps: ['Eco 局只买 4~6 发 Q 子弹，稳保下局 3900+', '有大招金狙时省下步枪钱，主动给队友发枪', '劣势 1v4 果断保住大狙/步枪'],
      standards: { gold: '经济决策评分 ≥ 72', platinum: '经济决策评分 ≥ 82', diamond: '经济决策评分 ≥ 90' },
      wrongExample: 'Eco 局把钱全买满 8 发 Q 加重甲，下局反而起不了长枪。',
      rightExample: '精算 Q 子弹数量，大招回合帮全队省出 2900 翻盘。',
      failPoint: '忘了 Q 子弹可以跨局保留，乱买乱浪费经济。',
      rescueMantra: 'Eco 买 4 发 Q 够用！有金狙直接给队友发枪！',
    },
    {
      id: 'positioning',
      title: '站位与走位控制',
      goal: '专站非常规反预瞄位，每局换点让对面不敢干拉。',
      steps: ['站在常规掩体半步外的非常规斜角架人', '被探出位置后立刻撤退，绝不硬刚第二波', '防守时与队友保持交叉火力而非重叠'],
      standards: { gold: '站位走位评分 ≥ 68', platinum: '站位走位评分 ≥ 78', diamond: '站位走位评分 ≥ 86' },
      wrongExample: '连续 4 局站在 A 大同一个箱子后面架狙，被闪光+炸药包直接抬走。',
      rightExample: 'A 大、中路、B 前点轮流偷人，打得对面每条路都草木皆兵。',
      failPoint: '离墙太近被近大远小先看到枪管暴露位置。',
      rescueMantra: '枪管别露墙外！非常规斜角偷一枪，下局立刻换路！',
    },
  ],
};

// Phased Replay Review Guide
const REPLAY_GUIDE: Record<Agent, Record<'early' | 'mid' | 'late', { title: string; time: string; points: Record<Rank, string[]>; passLine: Record<Rank, string> }>> = {
  jett: {
    early: {
      title: '开局阶段',
      time: '0:00 ~ 0:30',
      points: {
        gold: ['看自己有没有开局前 10 秒就空身干拉白给。', '检查进点前是不是先激活了 E，再丢 C 烟。'],
        platinum: ['检查有没有和先锋/控场对好道具时间再破点。', '防守前压偷枪后，是否在 0.3 秒内交 E 撤回。'],
        diamond: ['复盘开局首杀权争夺：站位是否吃到“近大远小”优势。', '检查进烟瞬间有没有甩头扫完包点关键死角并报点。'],
      },
      passLine: { gold: '开局前 20 秒非换血白给 ≤ 1 次/场', platinum: '首杀参与率 ≥ 25% 且不脱节', diamond: '首杀/首死比 ≥ 1.3，进点必带信息' },
    },
    mid: {
      title: '中期拉扯',
      time: '0:30 ~ 1:15',
      points: {
        gold: ['回看死亡画面：死前 5 秒有没有扫一眼小地图。', '检查遇到敌人时有没有又习惯性秒蹲泼水。'],
        platinum: ['复盘转点时机：见包或确认人数后是否果断提刀转点。', '检查技能冷却刷新后，二次拉扯有没有帮队友拉出枪线。'],
        diamond: ['检查中期默认控图时，是否用假动作/短烟骗出敌方关键防守道具。', '复盘每次击杀后是否立刻换位防对面二号位补枪。'],
      },
      passLine: { gold: '中期被绕后白给 ≤ 1 次/场', platinum: '能稳定跟队友完成补枪（Trade）', diamond: '中期控图零无谓掉点，换位果断' },
    },
    late: {
      title: '残局博弈',
      time: '最后 35 秒',
      points: {
        gold: ['看进攻下包后有没有忍不住跑出去找人打架。', '防守 1v1 有没有先试着点一下假拆再架枪。'],
        platinum: ['复盘 1v2 有没有用 C 烟或掩体隔断第二条枪线。', '1v4 没把握时有没有果断保枪而不是冲进去送长枪。'],
        diamond: ['精确复盘爆能器 7 秒 / 3.5 秒半包心理博弈时机。', '检查残局脚步圈控制，是否在不漏音的前提下抢到最优包位。'],
      },
      passLine: { gold: '进攻残局不主动送对枪', platinum: '1v2 知道先抓单切割，该保就保', diamond: '残局决策零情绪化，时间计算误差 < 1 秒' },
    },
  },
  chamber: {
    early: {
      title: '开局阶段',
      time: '0:00 ~ 0:30',
      points: {
        gold: ['检查每回合开局是不是放好了 C 绊线和 E 锚点。', '看自己架枪时脚有没有不小心走出传送圈外。'],
        platinum: ['检查非常规位是否每局轮换，有没有被提前枪穿死。', '开出第一枪后，有没有因为贪第二枪导致没按出 E。'],
        diamond: ['复盘锚点摆放深度：传走后能否彻底脱离敌方追击道具范围。', '检查开局是否精准利用大狙/Q 逼退敌方中路或主道控图。'],
      },
      passLine: { gold: '每回合绊线+锚点布置率 100%', platinum: '一枪即撤执行率 ≥ 80%', diamond: '开局零白给，首杀威胁迫使对面交 2+ 道具' },
    },
    mid: {
      title: '中期拉扯',
      time: '0:30 ~ 1:15',
      points: {
        gold: ['绊线响了或被打掉后，自己有没有第一时间看小地图并报点。', '中距离对枪有没有稳住 Q 的爆头线，而不是乱点。'],
        platinum: ['复盘转点时有没有顺手回收锚点，避免残局没技能可用。', '检查是否与队友形成交叉火力，而不是缩在角落独自看墙。'],
        diamond: ['复盘单人控图压力：作为哨卫是否成功锁死一条路并解放队友重防另一点。', '检查中期大招金狙出手位置，减速场是否有效打断敌方提速。'],
      },
      passLine: { gold: '绊线报警后 2 秒内做出反应', platinum: '转点记得收锚点，不脱节', diamond: '单防/断后信息完整，零漏人放空' },
    },
    late: {
      title: '残局博弈',
      time: '最后 35 秒',
      points: {
        gold: ['残局大狙/Q 没子弹时，有没有及时切副武器或捡地上的步枪。', '劣势 1v4 拿长枪/大狙时是否果断保枪。'],
        platinum: ['复盘残局有没有重新摆好 E 锚点来打“一枪换边”的心理差。', '检查拆包/守包时是不是站得离拐角太近被先手看到。'],
        diamond: ['复盘金狙减速场在残局的控时价值与双杀切割路线。', '检查 Eco 局保枪收过路费（Exit Frag）的经济收益。'],
      },
      passLine: { gold: '残局保狙意识在线，不白送 4700', platinum: '善用锚点变位打残局信息差', diamond: '残局冷静精准，1v1 胜率 ≥ 55%' },
    },
  },
};

// Economy Calculator Game Scenarios
interface EconScenario {
  title: string;
  myCredits: number;
  teamAvg: number;
  lossBonus: number;
  roundInfo: string;
  options: { id: string; label: string; sub: string }[];
  correct: string;
  reason: string;
  minRank: Rank;
}

const ECON_SCENARIOS: EconScenario[] = [
  {
    title: '第 2 局 · 手枪局刚赢',
    myCredits: 3600,
    teamAvg: 3450,
    lossBonus: 1900,
    roundInfo: '我方刚赢下第 1 局，对面大概率全员手枪 Eco。',
    options: [
      { id: 'anti_eco', label: '全起冲锋枪/斗牛犬 + 重甲', sub: '稳吃装备优势' },
      { id: 'eco', label: '继续用经典省钱', sub: '留钱第3局' },
      { id: 'glass', label: '裸起狂徒不买甲', sub: '赌一枪头' },
      { id: 'util_only', label: '只买全技能+轻甲', sub: '靠技能赢' },
    ],
    correct: 'anti_eco',
    reason: '赢了手枪局必须全队起枪+护甲（Anti-Eco），省钱反而给对面 50/50 翻盘机会！',
    minRank: 'gold',
  },
  {
    title: '第 2 局 · 手枪局输了（未下包）',
    myCredits: 2100,
    teamAvg: 2000,
    lossBonus: 1900,
    roundInfo: '我方第 1 局失利未下包，下局失败保底 2400。',
    options: [
      { id: 'force', label: '花光买蜂刺 + 轻甲', sub: '强行硬拼' },
      { id: 'eco', label: '全队 Eco（留≥1500）', sub: '保证第3局 3900+ 满起' },
      { id: 'sheriff', label: '只买正义不留钱', sub: '赌爆头' },
      { id: 'armor', label: '只买重甲拿经典', sub: '硬抗子弹' },
    ],
    correct: 'eco',
    reason: '手枪局输了且未下包，全队留足 1500+，第 3 局稳拿 3900+ 全起长枪重甲最稳！',
    minRank: 'gold',
  },
  {
    title: '第 5 局 · 全队穷，唯独你有钱',
    myCredits: 4300,
    teamAvg: 2100,
    lossBonus: 1900,
    roundInfo: '4 位队友决定 Eco 存钱打下局，你手里有 4300。',
    options: [
      { id: 'solo_full', label: '自己起狂徒 + 重甲单干', sub: '我能一打五' },
      { id: 'team_eco', label: '买轻甲/正义（保留≥2400）跟队 Eco', sub: '全队同步满起' },
      { id: 'drop_two', label: '给队友买两把骇灵自己裸奔', sub: '强行半起' },
      { id: 'op', label: '攒着等买冥驹', sub: '什么都不买' },
    ],
    correct: 'team_eco',
    reason: '全队 Eco 时独狼起长枪死了直接资敌，留足下局满起资金、顺手买把正义或轻甲跟队最明智！',
    minRank: 'gold',
  },
  {
    title: '第 12 局 · 上半场最后一局',
    myCredits: 2900,
    teamAvg: 2700,
    lossBonus: 2400,
    roundInfo: '下半场换边经济清空，当前比分 5-6。',
    options: [
      { id: 'eco', label: '存钱留给下半场', sub: '稳健运营' },
      { id: 'all_in', label: 'All-in 花光起斗牛犬/骇灵+半甲+技能', sub: '没有下一局可留' },
      { id: 'classic', label: '只买重甲拿手枪', sub: '省着花' },
      { id: 'half_save', label: '留 1000 以防万一', sub: '留余地' },
    ],
    correct: 'all_in',
    reason: '第 12 局打完换边经济直接重置为 800！必须把每一分钱都换成即战力！',
    minRank: 'gold',
  },
  {
    title: '第 3 局 · 奖励局（Bonus Round）',
    myCredits: 3200,
    teamAvg: 3300,
    lossBonus: 1900,
    roundInfo: '你手里拿着第 2 局活下来的骇灵+残甲，对面本局全起长枪。',
    options: [
      { id: 'keep_bonus', label: '保留骇灵只补技能/半甲，留钱下局满起', sub: '消耗对面长枪' },
      { id: 'sell_buy', label: '扔掉骇灵花光买狂徒无甲', sub: '拼火力' },
      { id: 'buy_op', label: '让队友发钱起大狙', sub: '强打' },
      { id: 'hide', label: '开局躲家里直接保骇灵', sub: '不敢打' },
    ],
    correct: 'keep_bonus',
    reason: '奖励局保留上局冲锋枪，核心是抱团换掉对面 2~3 把长枪，同时保证第 4 局全队稳起长枪！',
    minRank: 'platinum',
  },
  {
    title: '第 8 局 · 11-12 敌方赛点',
    myCredits: 3100,
    teamAvg: 2850,
    lossBonus: 2400,
    roundInfo: '输了比赛就结束了，全队只有 2800~3100 誉币。',
    options: [
      { id: 'eco_wait', label: 'Eco 一局等下局翻盘', sub: '留 3900' },
      { id: 'force_all', label: '全员 All-in 强起（斗牛犬/警长+甲+技能）', sub: '背水一战' },
      { id: 'hero_only', label: '只给 1 人发狂徒，4 人裸手枪', sub: '赌单核' },
      { id: 'shorty', label: '全员短管蹲烟', sub: '纯赌命' },
    ],
    correct: 'force_all',
    reason: '赛点局没有“下一局”！绝不留一分钱，全员把装备和技能拉满拼进加时！',
    minRank: 'platinum',
  },
  {
    title: '尚勃勒/捷风大招回合 · 队友缺钱',
    myCredits: 4800,
    teamAvg: 2600,
    lossBonus: 1900,
    roundInfo: '你已攒满大招（飓刃/金狙），2 号位队友只有 2700 买不起步枪。',
    options: [
      { id: 'self_rifle', label: '自己照样买狂徒+重甲，不管队友', sub: '先顾自己' },
      { id: 'drop_ult', label: '自己用大招+重甲，给队友发一把狂徒', sub: '双核满火力' },
      { id: 'both_eco', label: '拉着队友一起 Eco', sub: '浪费大招' },
      { id: 'buy_stinger', label: '发一把蜂刺敷衍一下', sub: '省钱' },
    ],
    correct: 'drop_ult',
    reason: '捷风飓刃与尚勃勒金狙都是顶级“免费主武器”，给缺钱队友发步枪能瞬间多出一位满火力战力！',
    minRank: 'diamond',
  },
  {
    title: '第 9 局 · 尚勃勒全队 Eco 精算',
    myCredits: 2200,
    teamAvg: 1900,
    lossBonus: 2400,
    roundInfo: '全队决定 Eco 存钱，下局失败补贴 2400，你想拿 Q 打点伤害。',
    options: [
      { id: 'buy_q4', label: '买 4 发 Q 子弹（400）+ 留 1800', sub: '下局保底 4200 满起' },
      { id: 'buy_q8_armor', label: '买满 8 发 Q（800）+ 重甲（1000）', sub: '只剩 400' },
      { id: 'buy_nothing', label: '一分不花拿经典', sub: '放弃 Q 优势' },
      { id: 'buy_marshal', label: '花 950 买飞将 + 买满 Q', sub: '下局买不起甲' },
    ],
    correct: 'buy_q4',
    reason: '4 发 Q 仅花 400 誉币且跨局保留，剩余 1800 + 2400 = 4200，既能一枪偷人又稳保下局满起！',
    minRank: 'diamond',
  },
];

// Minimap Radar Callout Spots
interface RadarSpot {
  id: string;
  label: string;
  x: number; // %
  y: number; // %
  hint: string;
}

const RADAR_SPOTS: RadarSpot[] = [
  { id: 'a_main', label: 'A大进攻', x: 20, y: 26, hint: 'A点主通道前压，速架A口或交烟拖延！' },
  { id: 'mid_push', label: '中路夹击', x: 50, y: 46, hint: '中路失守会同时威胁 A/B 两侧，立刻补中路枪线！' },
  { id: 'b_main', label: 'B大提速', x: 80, y: 28, hint: 'B点主道发现红点，B防线交道具，A点随时准备回防！' },
  { id: 'flank', label: '后路绕后', x: 50, y: 82, hint: '屁股后面出红点啦！马上回头清绕后，别被一穿三！' },
];

// ============================================================================
// DEFAULT STATE & HELPERS
// ============================================================================

const DEFAULT_MANUAL_MATCHES: ManualMatchRecord[] = [
  { id: 'm-init-1', label: 'D1 基线', date: 'Day 1', acs: 178, kd: 0.92, hsRate: 16.5, adr: 122, firstBloods: 1, firstDeaths: 3, reactionMs: 305, clutchRate: 15, econRating: 64 },
  { id: 'm-init-2', label: 'D3 进阶', date: 'Day 3', acs: 206, kd: 1.08, hsRate: 20.4, adr: 139, firstBloods: 2, firstDeaths: 2, reactionMs: 272, clutchRate: 25, econRating: 75 },
  { id: 'm-init-3', label: 'D5 突破', date: 'Day 5', acs: 234, kd: 1.24, hsRate: 23.8, adr: 154, firstBloods: 3, firstDeaths: 2, reactionMs: 248, clutchRate: 30, econRating: 82 },
];

function createDefaultState(): PersistedState {
  return {
    schemaVersion: 1,
    currentDay: 1,
    rank: 'gold',
    agent: 'jett',
    videoSource: 'bilibili',
    sens: 0.32,
    dpi: 800,
    customDayBvs: {},
    customDrillBvs: {},
    pregameChecks: {},
    dayCompleted: {},
    quizAnswers: {},
    wrongQuestions: [],
    gameHighScores: { strafe: 0, radar: 0, econ: 0, antiflash: 0 },
    gamePlayCount: { strafe: 0, radar: 0, econ: 0, antiflash: 0 },
    checklistStatus: {},
    diagnosisHistory: [],
    reviewArchives: [],
    manualMatches: DEFAULT_MANUAL_MATCHES,
    drillRecords: {},
  };
}

function loadPersistedState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultState();
    return { ...createDefaultState(), ...parsed };
  } catch {
    return createDefaultState();
  }
}

function extractBvId(input: string): string | null {
  const trimmed = input.trim();
  const match = trimmed.match(/BV[a-zA-Z0-9]{10}/);
  return match ? match[0] : null;
}

function validateImportedJson(raw: string): { ok: true; data: PersistedState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    return { ok: false, error: `JSON 语法解析失败：${e instanceof Error ? e.message : '请检查括号与引号是否闭合'}` };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: '根节点必须是一个 JSON 对象（{ ... }）。' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== 1) {
    return { ok: false, error: '缺少或不支持的 schemaVersion（要求为 1），请确认是本特训营导出的备份文件。' };
  }
  if (!['gold', 'platinum', 'diamond'].includes(String(obj.rank))) {
    return { ok: false, error: `字段 rank 值无效（收到 "${String(obj.rank)}"，应为 gold / platinum / diamond）。` };
  }
  if (!['jett', 'chamber'].includes(String(obj.agent))) {
    return { ok: false, error: `字段 agent 值无效（收到 "${String(obj.agent)}"，应为 jett / chamber）。` };
  }
  if (!['bilibili', 'youtube'].includes(String(obj.videoSource))) {
    return { ok: false, error: `字段 videoSource 值无效（应为 bilibili / youtube）。` };
  }
  if (typeof obj.currentDay !== 'number' || obj.currentDay < 1 || obj.currentDay > 10) {
    return { ok: false, error: '字段 currentDay 必须是 1~10 的数字。' };
  }
  if (!Array.isArray(obj.diagnosisHistory) || !Array.isArray(obj.reviewArchives) || !Array.isArray(obj.manualMatches)) {
    return { ok: false, error: '诊断记录、复盘档案或战绩列表字段类型异常（必须为数组）。' };
  }
  return { ok: true, data: { ...createDefaultState(), ...(obj as Partial<PersistedState>) } };
}

function computeDiagnosis(
  metrics: SevenMetrics,
  rank: Rank,
  agent: Agent,
  day: number,
  sourceLabel: string
): DiagnosisReport {
  const bench = RANK_BENCHMARKS[rank][agent];
  const heroDrills = HERO_DRILLS.filter((d) => d.agent === agent);
  const findDrill = (dim: keyof SevenMetrics) =>
    heroDrills.find((d) => d.targetDim === dim)?.id || heroDrills[0].id;

  const configs: Array<{
    id: keyof SevenMetrics;
    label: string;
    unit: string;
    lowerIsBetter?: boolean;
    cause: string;
    fix: string;
  }> = [
    {
      id: 'hsRate',
      label: '命中率/爆头线',
      unit: '%',
      cause: '预瞄高度偏低或遇敌习惯性秒蹲扫射，首爆命中偏少。',
      fix: '过墙角前瞄准箱子顶沿，强制 2 连发急停，戒掉见面按 Ctrl。',
    },
    {
      id: 'reactionMs',
      label: '遇敌反应时间',
      unit: 'ms',
      lowerIsBetter: true,
      cause: '架枪准星贴死墙边或长时间走神，见到人慢半拍开火。',
      fix: '准星离拐角多留 1.5 身位宽容度，每 5 秒微晃准星保持专注。',
    },
    {
      id: 'skillTiming',
      label: '技能使用时机',
      unit: '分',
      cause: agent === 'jett' ? '烟雾或逐风与队友道具脱节，容易单人空冲白给。' : '绊线漏放或站出锚点传送圈外对枪，白白浪费保命技。',
      fix: agent === 'jett' ? '看一眼队友位置再交 E 进点，残血立刻往脚下丢烟断枪线。' : '开局先放绊线+踩稳锚点再架枪，绊线响了 2 秒内报点。',
    },
    {
      id: 'comboCompletion',
      label: '核心连招完成度',
      unit: '%',
      cause: agent === 'jett' ? '瞬烟+逐风有卡顿，或开枪后贪枪没及时按 E 撤退。' : '架狙/Q 打完第一枪贪第二枪，没做到枪响瞬间按 E 消失。',
      fix: agent === 'jett' ? '提前按 E 亮起再丢烟进点，开完第一枪立刻 E 走绝不恋战。' : '形成“开枪→按 E”肌肉反射，落地马上换新角度再架。',
    },
    {
      id: 'clutchWinRate',
      label: '残局处理',
      unit: '%',
      cause: '1v2 容易同时暴露在两条枪线下，或进攻下包后太急主动对枪。',
      fix: '用掩体/烟雾把 1v2 拆成两个 1v1；进攻拖时间，防守先假拆钓人。',
    },
    {
      id: 'econDecision',
      label: '经济决策',
      unit: '分',
      cause: '偶尔单独强起打乱团队起枪节奏，或大招回合没帮队友省钱。',
      fix: '盯紧购买界面的“下局最低 ≥ 3900”，全队同买同存绝不独狼强起。',
    },
    {
      id: 'positioning',
      label: '站位与走位',
      unit: '分',
      cause: '贴墙探头吃“近大远小”亏，或连着两局站同一个死角被预瞄穿死。',
      fix: '远离掩体用 A/D 垂直分段清点，每回合主动换一个非常规斜角。',
    },
  ];

  const dimensions: DimDiagnosis[] = configs.map((c) => {
    const actual = Number(metrics[c.id]);
    const target = Number(bench[c.id]);
    const diff = c.lowerIsBetter ? target - actual : actual - target;
    const passed = diff >= 0;

    let deltaText = '';
    if (c.lowerIsBetter) {
      deltaText = passed
        ? `达标 快 ${Math.abs(Math.round(diff))}ms`
        : `偏慢 +${Math.abs(Math.round(diff))}ms`;
    } else {
      const val = Math.abs(Number(diff.toFixed(1)));
      deltaText = passed ? `达标 +${val}${c.unit}` : `差标 -${val}${c.unit}`;
    }

    let severity: Severity | 'ok' = 'ok';
    if (!passed) {
      const gapRatio = c.lowerIsBetter
        ? (actual - target) / target
        : (target - actual) / Math.max(target, 1);
      if (gapRatio >= 0.18) severity = 'high';
      else if (gapRatio >= 0.08) severity = 'medium';
      else severity = 'low';
    }

    return {
      id: c.id,
      label: c.label,
      unit: c.unit,
      actual,
      target,
      passed,
      deltaText,
      severity,
      cause: c.cause,
      fix: c.fix,
      recommendedDrillId: findDrill(c.id),
      recommendedAgent: agent,
    };
  });

  const severityOrder: Record<string, number> = { high: 0, medium: 1, low: 2, ok: 3 };
  const issues = dimensions
    .filter((d) => !d.passed)
    .sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const passCount = dimensions.filter((d) => d.passed).length;
  const overallScore = Math.max(
    35,
    Math.min(
      100,
      Math.round(
        (passCount / 7) * 60 +
          dimensions.reduce((acc, d) => {
            const ratio =
              d.id === 'reactionMs'
                ? Math.min(1.15, d.target / Math.max(d.actual, 100))
                : Math.min(1.15, d.actual / Math.max(d.target, 1));
            return acc + (ratio / 7) * 40;
          }, 0)
      )
    )
  );

  return {
    id: `diag-${Date.now()}`,
    createdAt: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }),
    sourceLabel,
    rank,
    agent,
    day,
    metrics,
    overallScore,
    dimensions,
    issues,
  };
}

// Parse JSON / CSV / TXT with exact line + field error reporting
function parseStructuredMatchText(
  raw: string,
  format: 'json' | 'csv' | 'txt'
): { ok: true; metrics: SevenMetrics; summary: string } | { ok: false; error: string } {
  const text = raw.trim();
  if (!text) return { ok: false, error: '内容为空，请粘贴数据或点击「一键填入示例」。' };

  const requiredFields: Array<{ key: keyof SevenMetrics; aliases: string[]; min: number; max: number; label: string }> = [
    { key: 'hsRate', aliases: ['hsrate', 'hs', '爆头率'], min: 0, max: 100, label: '爆头率 (hsRate)' },
    { key: 'reactionMs', aliases: ['reactionms', 'reaction', '反应时间'], min: 100, max: 600, label: '反应时间 (reactionMs)' },
    { key: 'skillTiming', aliases: ['skilltiming', 'skill', '技能时机'], min: 0, max: 100, label: '技能时机 (skillTiming)' },
    { key: 'comboCompletion', aliases: ['combocompletion', 'combo', '连招完成度'], min: 0, max: 100, label: '连招完成度 (comboCompletion)' },
    { key: 'clutchWinRate', aliases: ['clutchwinrate', 'clutch', '残局胜率'], min: 0, max: 100, label: '残局胜率 (clutchWinRate)' },
    { key: 'econDecision', aliases: ['econdecision', 'econ', '经济决策'], min: 0, max: 100, label: '经济决策 (econDecision)' },
    { key: 'positioning', aliases: ['positioning', 'pos', '站位走位'], min: 0, max: 100, label: '站位走位 (positioning)' },
  ];

  const found: Partial<Record<keyof SevenMetrics, { val: number; line: number; rawKey: string }>> = {};

  if (format === 'json') {
    const lines = text.split(/\r?\n/);
    let parsed: Record<string, unknown>;
    try {
      const obj = JSON.parse(text);
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
        return { ok: false, error: '第 1 行：JSON 顶层必须是对象 { ... }，不能是数组或纯文本。' };
      }
      parsed = obj as Record<string, unknown>;
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      const posMatch = msg.match(/position (\d+)/i);
      let lineHint = '格式异常';
      if (posMatch) {
        const pos = Number(posMatch[1]);
        const lineNum = text.slice(0, pos).split(/\r?\n/).length;
        lineHint = `第 ${lineNum} 行附近`;
      }
      return { ok: false, error: `JSON 语法错误（${lineHint}）：请检查引号、逗号或括号。` };
    }

    for (const [k, v] of Object.entries(parsed)) {
      const norm = k.toLowerCase().replace(/[_\s-]/g, '');
      const lineIdx = lines.findIndex((l) => l.includes(`"${k}"`));
      const lineNum = lineIdx >= 0 ? lineIdx + 1 : 1;
      const field = requiredFields.find((f) => f.aliases.includes(norm));
      if (field) {
        const num = Number(v);
        if (v === '' || v === null || Number.isNaN(num)) {
          return { ok: false, error: `第 ${lineNum} 行 · 字段 "${k}"（${field.label}）不是有效数字（当前值：${String(v)}）。` };
        }
        if (num < field.min || num > field.max) {
          return { ok: false, error: `第 ${lineNum} 行 · 字段 "${k}" 数值越界（收到 ${num}，合理范围 ${field.min}~${field.max}）。` };
        }
        found[field.key] = { val: num, line: lineNum, rawKey: k };
      }
    }
  } else if (format === 'csv') {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) {
      return { ok: false, error: '第 2 行缺失：CSV 必须包含第 1 行表头和第 2 行数值。' };
    }
    const headers = lines[0].split(',').map((h) => h.trim());
    const values = lines[1].split(',').map((v) => v.trim());
    if (values.length !== headers.length) {
      return { ok: false, error: `第 2 行列数不匹配：表头有 ${headers.length} 列，但第 2 行只有 ${values.length} 列。` };
    }
    headers.forEach((h, idx) => {
      const norm = h.toLowerCase().replace(/[_\s-]/g, '');
      const field = requiredFields.find((f) => f.aliases.includes(norm));
      if (field) {
        const rawVal = values[idx].replace(/%|ms/gi, '');
        const num = Number(rawVal);
        if (rawVal === '' || Number.isNaN(num)) {
          return;
        }
        found[field.key] = { val: num, line: 2, rawKey: h };
      }
    });
    // Check invalid numeric cells explicitly
    for (let idx = 0; idx < headers.length; idx++) {
      const h = headers[idx];
      const norm = h.toLowerCase().replace(/[_\s-]/g, '');
      const field = requiredFields.find((f) => f.aliases.includes(norm));
      if (field) {
        const rawVal = values[idx].replace(/%|ms/gi, '');
        const num = Number(rawVal);
        if (rawVal === '' || Number.isNaN(num)) {
          return { ok: false, error: `第 2 行 · 第 ${idx + 1} 列字段 "${h}" 不是有效数字（收到 "${values[idx]}"）。` };
        }
        if (num < field.min || num > field.max) {
          return { ok: false, error: `第 2 行 · 字段 "${h}" 数值越界（收到 ${num}，合理范围 ${field.min}~${field.max}）。` };
        }
      }
    }
  } else {
    // TXT key:value or key=value per line
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith('#')) continue;
      const sepMatch = line.match(/^([^:=：]+)[:=：](.+)$/);
      if (!sepMatch) {
        return { ok: false, error: `第 ${i + 1} 行格式错误：请使用 "字段: 数值" 格式（出错内容："${line}"）。` };
      }
      const rawKey = sepMatch[1].trim();
      const rawVal = sepMatch[2].trim().replace(/%|ms|分/gi, '');
      const norm = rawKey.toLowerCase().replace(/[_\s-]/g, '');
      const field = requiredFields.find((f) => f.aliases.includes(norm));
      if (field) {
        const num = Number(rawVal);
        if (rawVal === '' || Number.isNaN(num)) {
          return { ok: false, error: `第 ${i + 1} 行 · 字段 "${rawKey}" 不是有效数字（收到 "${sepMatch[2].trim()}"）。` };
        }
        if (num < field.min || num > field.max) {
          return { ok: false, error: `第 ${i + 1} 行 · 字段 "${rawKey}" 数值越界（收到 ${num}，合理范围 ${field.min}~${field.max}）。` };
        }
        found[field.key] = { val: num, line: i + 1, rawKey };
      }
    }
  }

  const missing = requiredFields.filter((f) => !found[f.key]);
  if (missing.length > 0) {
    return {
      ok: false,
      error: `缺少必填字段：${missing.map((m) => m.label).join('、')}。可点击「一键填入示例」查看标准格式。`,
    };
  }

  const metrics: SevenMetrics = {
    hsRate: found.hsRate!.val,
    reactionMs: found.reactionMs!.val,
    skillTiming: found.skillTiming!.val,
    comboCompletion: found.comboCompletion!.val,
    clutchWinRate: found.clutchWinRate!.val,
    econDecision: found.econDecision!.val,
    positioning: found.positioning!.val,
  };

  return {
    ok: true,
    metrics,
    summary: `已解析 ${format.toUpperCase()} 7 项核心战绩：爆头率 ${metrics.hsRate}% · 反应 ${metrics.reactionMs}ms · 残局 ${metrics.clutchWinRate}%`,
  };
}

// ============================================================================
// SUB-COMPONENT: FIRST-PERSON TACTICAL ANIMATION (POV VIEWPORT)
// ============================================================================

const PovTacticalDemo: React.FC<{ dayData: DayData; agent: Agent; rank: Rank }> = ({ dayData, agent, rank }) => {
  const [playing, setPlaying] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setTick((t) => (t + 1) % 120);
    }, 50);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    setTick(0);
  }, [dayData.day]);

  // Phase 0..1
  const p = tick / 120;
  const phaseStep = tick < 40 ? 1 : tick < 80 ? 2 : 3;

  // Dynamic positions based on povType
  const strafeX = dayData.povType === 'strafe' || dayData.povType === 'angle'
    ? (tick < 30 ? 35 + tick * 0.6 : tick < 55 ? 53 : tick < 90 ? 53 - (tick - 55) * 0.5 : 35)
    : 50;
  const isStopped = dayData.povType === 'strafe' ? (tick >= 30 && tick < 55) || tick >= 90 : true;
  const flashActive = dayData.povType === 'antiflash' && tick >= 45 && tick <= 68;
  const turnedAway = dayData.povType === 'antiflash' && tick >= 52 && tick <= 78;
  const dashActive = dayData.povType === 'ability' && tick >= 50 && tick <= 72;

  const stepDescriptions: Record<DayData['povType'], [string, string, string]> = {
    strafe: ['① A 键横移拉出掩体', '② 松键急停（误差归零）→ 点射 2 发', '③ 立刻 D 键横移重置弹道'],
    headlevel: ['① 准星提前锁死绿箱顶沿（头线）', '② 只按 D 键垂直切出第一扇区', '③ 见敌零微调直接一枪爆头'],
    econ: ['① 扫描全队誉币与连败补贴', '② 核对「下局最低 ≥ 3900」红线', '③ 同步全队满起 / 齐存不独狼'],
    radar: ['① 换弹瞬间扫视左上角固定全图', '② 发现 A 大 3 红点 + 爆能器图标', '③ 立刻提刀转点同时留意中路'],
    antiflash: ['① 听见拐角闪光引信“叮”一声', '② 0.2s 内甩头 120° 完美背闪', '③ 闪炸回正准星反杀干拉怪'],
    angle: ['① 主动远离拐角占“近大远小”优势', '② 先于贴墙对手看到肩膀与枪管', '③ 首杀后立刻换位绝不站死角'],
    save: ['① 1v4 无大招：果断止损保住 3900', '② 卡对手追击出口收过路费', '③ 保枪活到下局全队直接起飞'],
    clutch: ['① 防守 1v2 先轻点一下假拆', '② 钓出第一位进攻方 1v1 秒杀', '③ 换掩体切割第二条枪线稳拆'],
    ability: agent === 'jett'
      ? ['① 提前按 E 激活逐风充能窗口', '② 丢 C 瞬烟落地瞬间 E 进烟', '③ 烟内 180° 甩头扫点帮队友拿空间']
      : ['① 掩体后摆好 E 锚点 + 侧道放绊线', '② 踩在圈内非常规斜角稳瞄一枪', '③ 枪响 0.2s 按 E 瞬传安全撤离'],
    mental: ['① 开局 0:30 稳拿信息不送首死', '② 中期紧跟队友打补枪与交叉', '③ 残局冷静算秒，赛后 30 秒复盘'],
  };

  const steps = stepDescriptions[dayData.povType];

  return (
    <div className="rounded-xl border border-[#2D353C] bg-[#0B1219] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 bg-[#161D24] border-b border-[#2D353C]">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#00E5FF]">
          <Eye className="w-3.5 h-3.5" />
          <span>{dayData.povLabel}</span>
          <span className="px-1.5 py-0.5 rounded bg-[#00E5FF]/10 text-[10px] border border-[#00E5FF]/30">
            {AGENT_META[agent].name} · {RANK_META[rank].label}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPlaying((v) => !v)}
            className="px-2 py-1 rounded bg-[#1F2326] hover:bg-[#2A3138] text-xs text-slate-200 flex items-center gap-1 border border-[#2D353C]"
          >
            {playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            {playing ? '暂停' : '播放'}
          </button>
          <button
            onClick={() => { setTick(0); setPlaying(true); }}
            className="px-2 py-1 rounded bg-[#1F2326] hover:bg-[#2A3138] text-xs text-slate-200 flex items-center gap-1 border border-[#2D353C]"
          >
            <RotateCcw className="w-3 h-3" />
            重播
          </button>
        </div>
      </div>

      {/* Animated POV SVG Viewport */}
      <div className="relative h-48 sm:h-52 w-full bg-gradient-to-b from-[#0E1822] via-[#13202C] to-[#0B1218] overflow-hidden select-none">
        <svg viewBox="0 0 600 220" className="w-full h-full">
          {/* Perspective Floor Grid */}
          <line x1="0" y1="150" x2="600" y2="150" stroke="#1E2B38" strokeWidth="1.5" />
          <line x1="150" y1="150" x2="40" y2="220" stroke="#1A2530" strokeWidth="1" />
          <line x1="300" y1="150" x2="300" y2="220" stroke="#1A2530" strokeWidth="1" />
          <line x1="450" y1="150" x2="560" y2="220" stroke="#1A2530" strokeWidth="1" />

          {/* Left Cover Wall & Standard Radianite Crate (Head-Level Reference) */}
          <rect x="0" y="35" width={turnedAway ? 260 : 145} height="185" fill="#1B242E" stroke="#2F3B47" strokeWidth="2" />
          <rect x="175" y="96" width="68" height="54" fill="#1E3A3A" stroke="#2DD4BF" strokeOpacity="0.45" strokeWidth="1.5" />
          {/* Head-Level Reference Dashed Line */}
          <line x1="145" y1="96" x2="590" y2="96" stroke="#00E5FF" strokeDasharray="5 5" strokeOpacity="0.45" strokeWidth="1.2" />
          <text x="485" y="90" fill="#00E5FF" fontSize="10" opacity="0.8">爆头线参考高度</text>

          {/* Enemy Silhouette */}
          {!turnedAway && (
            <g transform={`translate(${dayData.povType === 'strafe' ? 355 : 340}, 82)`}>
              <circle cx="0" cy="14" r="10" fill={isStopped && phaseStep === 2 ? '#FF4655' : '#94A3B8'} />
              <rect x="-12" y="26" width="24" height="38" rx="4" fill="#475569" />
              {phaseStep === 2 && (dayData.povType === 'strafe' || dayData.povType === 'headlevel' || dayData.povType === 'angle') && (
                <circle cx="0" cy="14" r="16" fill="none" stroke="#FF4655" strokeWidth="2" strokeDasharray="3 3" />
              )}
            </g>
          )}

          {/* Smoke or Chamber Anchor Visual */}
          {dayData.povType === 'ability' && agent === 'jett' && tick >= 35 && (
            <circle cx="310" cy="120" r={dashActive ? 52 : 42} fill="#00E5FF" fillOpacity="0.22" stroke="#00E5FF" strokeWidth="1.5" />
          )}
          {dayData.povType === 'ability' && agent === 'chamber' && (
            <g>
              <ellipse cx="115" cy="195" rx="68" ry="14" fill="#F59E0B" fillOpacity="0.18" stroke="#F59E0B" strokeDasharray="4 3" />
              <text x="80" y="199" fill="#FBBF24" fontSize="10">传送锚点安全圈</text>
            </g>
          )}

          {/* Flash Orb Visual */}
          {flashActive && !turnedAway && (
            <g>
              <circle cx="290" cy="86" r="24" fill="#FEF08A" fillOpacity="0.85" />
              <circle cx="290" cy="86" r="46" fill="#FEF08A" fillOpacity="0.25" />
            </g>
          )}

          {/* Dynamic Crosshair */}
          <g transform={`translate(${turnedAway ? 95 : strafeX * 6 + (dayData.povType === 'strafe' ? 35 : 40)}, ${dayData.povType === 'headlevel' ? 96 : 96 + (isStopped ? 0 : 3)})`}>
            <line x1="-12" y1="0" x2="-4" y2="0" stroke="#00E5FF" strokeWidth="2" />
            <line x1="4" y1="0" x2="12" y2="0" stroke="#00E5FF" strokeWidth="2" />
            <line x1="0" y1="-12" x2="0" y2="-4" stroke="#00E5FF" strokeWidth="2" />
            <line x1="0" y1="4" x2="0" y2="12" stroke="#00E5FF" strokeWidth="2" />
            <circle cx="0" cy="0" r="1.5" fill="#FF4655" />
          </g>

          {/* Tactical Telemetry HUD */}
          <g transform="translate(14, 14)">
            <rect width="142" height="44" rx="6" fill="#0F1923" fillOpacity="0.85" stroke="#2D353C" />
            <text x="10" y="18" fill="#94A3B8" fontSize="10">状态监测 HUD</text>
            <text x="10" y="34" fill={isStopped ? '#00E5FF' : '#FBBF24'} fontSize="11" fontWeight="bold">
              {turnedAway
                ? '背闪成功 · 零全白'
                : dashActive
                ? '逐风/瞬传 位移中'
                : isStopped
                ? '速度 0 · 精准射击窗'
                : '横移拉枪中 · 勿开火'}
            </text>
          </g>

          {/* Minimap Mini-HUD on top right */}
          <g transform="translate(505, 12)">
            <rect width="82" height="58" rx="6" fill="#0F1923" fillOpacity="0.88" stroke="#2D353C" />
            <text x="8" y="14" fill="#64748B" fontSize="9">RADAR</text>
            <circle cx="24" cy="36" r="3.5" fill="#00E5FF" />
            <circle cx={46 + Math.sin(p * Math.PI * 2) * 10} cy="28" r="3.5" fill="#FF4655" />
            <path d="M 24 36 L 44 22 L 44 48 Z" fill="#00E5FF" fillOpacity="0.16" />
          </g>
        </svg>

        {/* Subtle Progress Bar */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1F2326]">
          <div className="h-full bg-[#FF4655] transition-all duration-75" style={{ width: `${(tick / 120) * 100}%` }} />
        </div>
      </div>

      {/* 3-Step Live Sync Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-2.5 bg-[#121A22] border-t border-[#2D353C]">
        {steps.map((s, idx) => {
          const active = phaseStep === idx + 1;
          return (
            <div
              key={idx}
              className={`px-2.5 py-1.5 rounded-lg text-xs transition-all border ${
                active
                  ? 'bg-[#FF4655]/15 border-[#FF4655]/60 text-white font-semibold'
                  : 'bg-[#1A222B] border-transparent text-slate-400'
              }`}
            >
              {s}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadPersistedState());
  const [activeTab, setActiveTab] = useState<TabId>('lesson');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Modals
  const [showResetModal, setShowResetModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Tab 1 UI states
  const [pregameOpen, setPregameOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [lessonVideoLoaded, setLessonVideoLoaded] = useState(false);
  const [editingDayBv, setEditingDayBv] = useState(false);
  const [dayBvInput, setDayBvInput] = useState('');
  const [showWrongBook, setShowWrongBook] = useState(false);

  // Tab 2 Mini-games state
  const [activeGame, setActiveGame] = useState<GameType>('strafe');
  const [activeKeycaps, setActiveKeycaps] = useState<Record<string, boolean>>({});
  const lastKeyTriggerRef = useRef<Record<string, number>>({});

  // Game 1: Counter-Strafe
  const [strafeRunning, setStrafeRunning] = useState(false);
  const [strafeScore, setStrafeScore] = useState(0);
  const [strafeShots, setStrafeShots] = useState(0);
  const [strafeHits, setStrafeHits] = useState(0);
  const [strafeTimeLeft, setStrafeTimeLeft] = useState(30);
  const [strafePlayerX, setStrafePlayerX] = useState(50);
  const [strafeTargetX, setStrafeTargetX] = useState(65);
  const [strafeVel, setStrafeVel] = useState(0); // -1, 0, 1
  const [strafeStopStamp, setStrafeStopStamp] = useState<number>(0);
  const [strafeFeedback, setStrafeFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'warn' } | null>(null);

  // Game 2: Minimap Radar
  const [radarRunning, setRadarRunning] = useState(false);
  const [radarScore, setRadarScore] = useState(0);
  const [radarRound, setRadarRound] = useState(0);
  const [radarCurrentSpot, setRadarCurrentSpot] = useState<RadarSpot | null>(null);
  const [radarVisible, setRadarVisible] = useState(false);
  const [radarFeedback, setRadarFeedback] = useState<{ text: string; tone: 'good' | 'bad' } | null>(null);

  // Game 3: Economy Calculator
  const [econRunning, setEconRunning] = useState(false);
  const [econScore, setEconScore] = useState(0);
  const [econStreak, setEconStreak] = useState(0);
  const [econIdx, setEconIdx] = useState(0);
  const [econTimer, setEconTimer] = useState(12);
  const [econLocked, setEconLocked] = useState(false);
  const [econFeedback, setEconFeedback] = useState<{ text: string; tone: 'good' | 'bad' } | null>(null);

  // Game 4: Anti-Flash
  const [flashRunning, setFlashRunning] = useState(false);
  const [flashPhase, setFlashPhase] = useState<'idle' | 'waiting' | 'flashing' | 'result'>('idle');
  const [flashScore, setFlashScore] = useState(0);
  const [flashRounds, setFlashRounds] = useState(0);
  const [flashStartMs, setFlashStartMs] = useState(0);
  const [flashAvgMs, setFlashAvgMs] = useState<number[]>([]);
  const [flashFeedback, setFlashFeedback] = useState<{ text: string; tone: 'good' | 'bad' | 'warn' } | null>(null);
  const flashWaitTimeoutRef = useRef<number | null>(null);
  const flashFuseTimeoutRef = useRef<number | null>(null);

  // Tab 3: Upload & Diagnosis + Review + Manual 9-Metric
  const [uploadMode, setUploadMode] = useState<'image' | 'text'>('image');
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [imageMetricsDraft, setImageMetricsDraft] = useState<SevenMetrics>({
    hsRate: 21,
    reactionMs: 268,
    skillTiming: 72,
    comboCompletion: 68,
    clutchWinRate: 25,
    econDecision: 78,
    positioning: 70,
  });
  const [textFormat, setTextFormat] = useState<'json' | 'csv' | 'txt'>('json');
  const [rawDataText, setRawDataText] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedPreview, setParsedPreview] = useState<{ metrics: SevenMetrics; summary: string; sourceLabel: string } | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);
  const [activeReport, setActiveReport] = useState<DiagnosisReport | null>(null);

  // Tab 3: Replay phase & Review 30s
  const [replayPhase, setReplayPhase] = useState<'early' | 'mid' | 'late'>('early');
  const [reviewMap, setReviewMap] = useState(MAPS_LIST[0]);
  const [reviewMyScore, setReviewMyScore] = useState(13);
  const [reviewEnemyScore, setReviewEnemyScore] = useState(10);
  const [reviewDeathTags, setReviewDeathTags] = useState<string[]>([]);
  const [reviewOneFix, setReviewOneFix] = useState('');

  // Tab 3: Manual 9 metrics form
  const [manualForm, setManualForm] = useState({
    acs: 215,
    kd: 1.15,
    hsRate: 22.5,
    adr: 145,
    firstBloods: 3,
    firstDeaths: 2,
    reactionMs: 255,
    clutchRate: 28,
    econRating: 78,
  });

  // Tab 4: Hero drills states
  const [heroTabAgent, setHeroTabAgent] = useState<Agent>(state.agent);
  const [expandedDrillVideos, setExpandedDrillVideos] = useState<Record<string, boolean>>({});
  const [highlightedDrillId, setHighlightedDrillId] = useState<string | null>(null);
  const [editingDrillId, setEditingDrillId] = useState<string | null>(null);
  const [drillBvInput, setDrillBvInput] = useState('');
  const drillRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Persist state safely
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in sandbox
    }
  }, [state]);

  // Sync latest diagnosis report into activeReport on load
  useEffect(() => {
    if (!activeReport && state.diagnosisHistory.length > 0) {
      setActiveReport(state.diagnosisHistory[0]);
    }
  }, [state.diagnosisHistory, activeReport]);

  // Sync Tab 2 recommended game when Day changes
  const currentDayData = useMemo(
    () => DAYS_DATA.find((d) => d.day === state.currentDay) || DAYS_DATA[0],
    [state.currentDay]
  );

  useEffect(() => {
    setLessonVideoLoaded(false);
    setEditingDayBv(false);
  }, [state.currentDay, state.videoSource]);

  const showToast = useCallback((msg: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  }, []);

  // Derived eDPI
  const eDPI = Math.round(state.sens * state.dpi);

  // Dynamic Mini-Game Parameters by Rank × Day Theme
  const gameParams = useMemo(() => {
    const isThemeMatch = (g: GameType) => currentDayData.recommendedGame === g;
    const rankMap = {
      gold: { stopWindowMs: 420, targetRadius: 24, radarFlashMs: 1150, flashFuseMs: 650, econSeconds: 15 },
      platinum: { stopWindowMs: 310, targetRadius: 18, radarFlashMs: 850, flashFuseMs: 480, econSeconds: 11 },
      diamond: { stopWindowMs: 220, targetRadius: 13, radarFlashMs: 600, flashFuseMs: 340, econSeconds: 8 },
    }[state.rank];

    return {
      stopWindowMs: isThemeMatch('strafe') ? Math.max(180, rankMap.stopWindowMs - 30) : rankMap.stopWindowMs,
      targetRadius: isThemeMatch('strafe') ? Math.max(11, rankMap.targetRadius - 2) : rankMap.targetRadius,
      radarFlashMs: isThemeMatch('radar') ? Math.max(480, rankMap.radarFlashMs - 100) : rankMap.radarFlashMs,
      flashFuseMs: isThemeMatch('antiflash') ? Math.max(280, rankMap.flashFuseMs - 40) : rankMap.flashFuseMs,
      econSeconds: isThemeMatch('econ') ? Math.max(6, rankMap.econSeconds - 2) : rankMap.econSeconds,
    };
  }, [state.rank, currentDayData]);

  // ============================================================================
  // GLOBAL ACTIONS: AGENT TOGGLE, EXPORT/IMPORT JSON, RESET
  // ============================================================================

  const toggleAgent = useCallback(() => {
    setState((prev) => {
      const next: Agent = prev.agent === 'jett' ? 'chamber' : 'jett';
      setHeroTabAgent(next);
      return { ...prev, agent: next };
    });
  }, []);

  const handleExportJson = () => {
    const payload = JSON.stringify({ ...state, schemaVersion: 1 }, null, 2);
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `valorant-bootcamp-backup-${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('已导出完整进度 JSON 备份！');
  };

  const handleConfirmImport = () => {
    const res = validateImportedJson(importText);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setState(res.data);
    setHeroTabAgent(res.data.agent);
    setActiveReport(res.data.diagnosisHistory[0] || null);
    setImportError(null);
    setImportText('');
    setShowImportModal(false);
    showToast('进度 JSON 校验通过，已完整恢复！');
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result || ''));
      setImportError(null);
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    const fresh = createDefaultState();
    setState(fresh);
    setActiveReport(null);
    setUploadedImageUrl(null);
    setParsedPreview(null);
    setShowResetModal(false);
    showToast('已重置全部特训进度', 'info');
  };

  // ============================================================================
  // KEYBOARD ANTI-MISCLICK HELPER (FOCUS ISOLATION + !repeat + 120ms DEBOUNCE + 150ms HIGHLIGHT)
  // ============================================================================

  const triggerKeycapGlow = useCallback((code: string) => {
    setActiveKeycaps((prev) => ({ ...prev, [code]: true }));
    window.setTimeout(() => {
      setActiveKeycaps((prev) => ({ ...prev, [code]: false }));
    }, 150);
  }, []);

  const canAcceptGameKey = useCallback((e: KeyboardEvent, keyId: string): boolean => {
    const el = document.activeElement as HTMLElement | null;
    if (el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)) {
      return false;
    }
    if (e.repeat) return false;
    const now = performance.now();
    const last = lastKeyTriggerRef.current[keyId] || 0;
    if (now - last < 120) return false;
    lastKeyTriggerRef.current[keyId] = now;
    return true;
  }, []);

  // ============================================================================
  // GAME 1: COUNTER-STRAFE SHOOTING LOGIC
  // ============================================================================

  const startStrafeGame = () => {
    setStrafeRunning(true);
    setStrafeScore(0);
    setStrafeShots(0);
    setStrafeHits(0);
    setStrafeTimeLeft(30);
    setStrafePlayerX(50);
    setStrafeTargetX(Math.floor(20 + Math.random() * 60));
    setStrafeVel(0);
    setStrafeStopStamp(performance.now());
    setStrafeFeedback({ text: '按 A / D 横移，松键急停窗口内按 空格 或点击开火！', tone: 'warn' });
    setState((prev) => ({
      ...prev,
      gamePlayCount: { ...prev.gamePlayCount, strafe: (prev.gamePlayCount.strafe || 0) + 1 },
    }));
  };

  useEffect(() => {
    if (!strafeRunning) return;
    const timer = window.setInterval(() => {
      setStrafeTimeLeft((t) => {
        if (t <= 1) {
          setStrafeRunning(false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [strafeRunning]);

  useEffect(() => {
    if (!strafeRunning && strafeScore > 0) {
      setState((prev) => ({
        ...prev,
        gameHighScores: {
          ...prev.gameHighScores,
          strafe: Math.max(prev.gameHighScores.strafe, strafeScore),
        },
      }));
    }
  }, [strafeRunning, strafeScore]);

  useEffect(() => {
    if (!strafeRunning || strafeVel === 0) return;
    const id = window.setInterval(() => {
      setStrafePlayerX((x) => Math.max(10, Math.min(90, x + strafeVel * 2.4)));
    }, 30);
    return () => window.clearInterval(id);
  }, [strafeRunning, strafeVel]);

  const fireStrafeShot = useCallback(() => {
    if (!strafeRunning) return;
    const now = performance.now();
    const isMoving = strafeVel !== 0;
    const sinceStop = now - strafeStopStamp;
    const inSweetWindow = !isMoving && sinceStop <= gameParams.stopWindowMs + 260;
    const dist = Math.abs(strafePlayerX - strafeTargetX);
    const hitTolerance = gameParams.targetRadius * 0.48;

    setStrafeShots((s) => s + 1);

    if (isMoving) {
      setStrafeScore((sc) => Math.max(0, sc - 5));
      setStrafeFeedback({ text: '❌ 移动开枪（-5分）：脚还没停稳就开火，子弹飘飞了！', tone: 'bad' });
      return;
    }

    if (dist <= hitTolerance) {
      const bonus = inSweetWindow ? 20 : 12;
      setStrafeHits((h) => h + 1);
      setStrafeScore((sc) => sc + bonus);
      setStrafeTargetX(Math.floor(15 + Math.random() * 70));
      setStrafeFeedback({
        text: inSweetWindow
          ? `🎯 完美急停爆头（+${bonus}分）：停脚 ${Math.round(sinceStop)}ms 内精准击发！`
          : `✅ 命中目标（+${bonus}分）：停稳了，下次松键后可以更快开枪！`,
        tone: 'good',
      });
    } else {
      setStrafeScore((sc) => Math.max(0, sc - 3));
      setStrafeFeedback({
        text: `⚠️ 偏离靶心（-3分）：误差 ${dist.toFixed(1)} 格，先用 A/D 把准星对准红靶再松键！`,
        tone: 'warn',
      });
    }
  }, [strafeRunning, strafeVel, strafeStopStamp, strafePlayerX, strafeTargetX, gameParams]);

  // ============================================================================
  // GAME 2: MINIMAP RADAR READ LOGIC
  // ============================================================================

  const spawnRadarRound = useCallback((nextRound: number) => {
    if (nextRound > 8) {
      setRadarRunning(false);
      return;
    }
    const spot = RADAR_SPOTS[Math.floor(Math.random() * RADAR_SPOTS.length)];
    setRadarRound(nextRound);
    setRadarCurrentSpot(spot);
    setRadarVisible(true);
    window.setTimeout(() => {
      setRadarVisible(false);
    }, gameParams.radarFlashMs);
  }, [gameParams.radarFlashMs]);

  const startRadarGame = () => {
    setRadarRunning(true);
    setRadarScore(0);
    setRadarFeedback(null);
    setState((prev) => ({
      ...prev,
      gamePlayCount: { ...prev.gamePlayCount, radar: (prev.gamePlayCount.radar || 0) + 1 },
    }));
    spawnRadarRound(1);
  };

  const answerRadar = (spotId: string) => {
    if (!radarRunning || !radarCurrentSpot) return;
    const ok = spotId === radarCurrentSpot.id;
    const nextScore = ok ? radarScore + 15 : Math.max(0, radarScore - 5);
    setRadarScore(nextScore);
    setRadarFeedback({
      text: ok
        ? `✅ 报点精准（+15分）：${radarCurrentSpot.label} — ${radarCurrentSpot.hint}`
        : `❌ 看偏了（-5分）：红点在「${radarCurrentSpot.label}」，${radarCurrentSpot.hint}`,
      tone: ok ? 'good' : 'bad',
    });
    if (radarRound >= 8) {
      setRadarRunning(false);
      setState((prev) => ({
        ...prev,
        gameHighScores: { ...prev.gameHighScores, radar: Math.max(prev.gameHighScores.radar, nextScore) },
      }));
    } else {
      window.setTimeout(() => spawnRadarRound(radarRound + 1), 1600);
    }
  };

  // ============================================================================
  // GAME 3: ECONOMY CALCULATOR LOGIC (EXTENDED FEEDBACK DURATION)
  // ============================================================================

  const filteredEconScenarios = useMemo(() => {
    if (state.rank === 'gold') return ECON_SCENARIOS.slice(0, 5);
    if (state.rank === 'platinum') return ECON_SCENARIOS.slice(0, 6);
    return ECON_SCENARIOS;
  }, [state.rank]);

  const startEconGame = () => {
    setEconRunning(true);
    setEconScore(0);
    setEconStreak(0);
    setEconIdx(0);
    setEconLocked(false);
    setEconTimer(gameParams.econSeconds);
    setEconFeedback(null);
    setState((prev) => ({
      ...prev,
      gamePlayCount: { ...prev.gamePlayCount, econ: (prev.gamePlayCount.econ || 0) + 1 },
    }));
  };

  const advanceEcon = useCallback(() => {
    setEconIdx((prevIdx) => {
      const next = prevIdx + 1;
      if (next >= filteredEconScenarios.length) {
        setEconRunning(false);
        return prevIdx;
      }
      setEconLocked(false);
      setEconTimer(gameParams.econSeconds);
      return next;
    });
  }, [filteredEconScenarios.length, gameParams.econSeconds]);

  useEffect(() => {
    if (!econRunning || econLocked) return;
    const id = window.setInterval(() => {
      setEconTimer((t) => {
        if (t <= 1) {
          setEconLocked(true);
          setEconStreak(0);
          const sc = filteredEconScenarios[econIdx];
          setEconFeedback({
            text: `⏱️ 购买阶段超时（-5分）！正确策略：${sc.options.find((o) => o.id === sc.correct)?.label}。原因：${sc.reason}`,
            tone: 'bad',
          });
          setEconScore((s) => Math.max(0, s - 5));
          window.setTimeout(advanceEcon, 3500);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [econRunning, econLocked, econIdx, filteredEconScenarios, advanceEcon]);

  const chooseEconOption = (optId: string) => {
    if (!econRunning || econLocked) return;
    setEconLocked(true);
    const sc = filteredEconScenarios[econIdx];
    const ok = optId === sc.correct;
    const nextScore = ok ? econScore + 20 : Math.max(0, econScore - 8);
    setEconScore(nextScore);
    setEconStreak(ok ? econStreak + 1 : 0);
    setEconFeedback({
      text: ok
        ? `✅ 决策满分（+20分）：${sc.reason}`
        : `❌ 买错啦（-8分）！正解是「${sc.options.find((o) => o.id === sc.correct)?.label}」— ${sc.reason}`,
      tone: ok ? 'good' : 'bad',
    });

    setState((prev) => ({
      ...prev,
      gameHighScores: { ...prev.gameHighScores, econ: Math.max(prev.gameHighScores.econ, nextScore) },
    }));

    // Extended feedback display (3.4s) so user can clearly read every reason
    window.setTimeout(advanceEcon, 3400);
  };

  // ============================================================================
  // GAME 4: ANTI-FLASH TURN LOGIC (ZERO PENALTY FOR EARLY PRESS)
  // ============================================================================

  const clearFlashTimers = useCallback(() => {
    if (flashWaitTimeoutRef.current) window.clearTimeout(flashWaitTimeoutRef.current);
    if (flashFuseTimeoutRef.current) window.clearTimeout(flashFuseTimeoutRef.current);
  }, []);

  const triggerNextFlashRound = useCallback(() => {
    clearFlashTimers();
    setFlashPhase('waiting');
    const delay = 1400 + Math.floor(Math.random() * 2000);
    flashWaitTimeoutRef.current = window.setTimeout(() => {
      setFlashPhase('flashing');
      setFlashStartMs(performance.now());
      flashFuseTimeoutRef.current = window.setTimeout(() => {
        setFlashPhase('result');
        setFlashScore((s) => Math.max(0, s - 10));
        setFlashRounds((r) => r + 1);
        setFlashFeedback({
          text: `💥 吃满全白（-10分）：引信仅 ${gameParams.flashFuseMs}ms，听到/看到提示立刻按 Q / E 或空格背闪！`,
          tone: 'bad',
        });
      }, gameParams.flashFuseMs);
    }, delay);
  }, [clearFlashTimers, gameParams.flashFuseMs]);

  const startFlashGame = () => {
    setFlashRunning(true);
    setFlashScore(0);
    setFlashRounds(0);
    setFlashAvgMs([]);
    setFlashFeedback({ text: '紧盯拐角！等黄色闪光弹出现后再按 Q / E / 空格，提前按不扣分~', tone: 'warn' });
    setState((prev) => ({
      ...prev,
      gamePlayCount: { ...prev.gamePlayCount, antiflash: (prev.gamePlayCount.antiflash || 0) + 1 },
    }));
    triggerNextFlashRound();
  };

  const handleAntiFlashTurn = useCallback(() => {
    if (!flashRunning) return;
    if (flashPhase === 'waiting') {
      // Waiting phase misclick: NO point deduction! Only warn "抢跑"
      setFlashFeedback({
        text: '⚡ 抢跑啦（不扣分）：闪光还没出手！稳住准星，等提示亮起再转身~',
        tone: 'warn',
      });
      return;
    }
    if (flashPhase === 'flashing') {
      clearFlashTimers();
      const rt = Math.round(performance.now() - flashStartMs);
      const nextScore = flashScore + 25;
      setFlashPhase('result');
      setFlashScore(nextScore);
      setFlashRounds((r) => r + 1);
      setFlashAvgMs((arr) => [...arr, rt]);
      setFlashFeedback({
        text: `🛡️ 极速背闪成功（+25分）：反应 ${rt}ms（引信上限 ${gameParams.flashFuseMs}ms），完美反杀窗口！`,
        tone: 'good',
      });
      setState((prev) => ({
        ...prev,
        gameHighScores: { ...prev.gameHighScores, antiflash: Math.max(prev.gameHighScores.antiflash, nextScore) },
      }));
    }
  }, [flashRunning, flashPhase, flashStartMs, flashScore, clearFlashTimers, gameParams.flashFuseMs]);

  useEffect(() => {
    return () => clearFlashTimers();
  }, [clearFlashTimers]);

  // Global Keyboard Listener for Tab 2 Mini-Games (with all anti-misclick protections)
  useEffect(() => {
    if (activeTab !== 'games') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (activeGame === 'strafe' && strafeRunning) {
        if (key === 'a' || key === 'd') {
          if (!canAcceptGameKey(e, key)) return;
          triggerKeycapGlow(key);
          setStrafeVel(key === 'a' ? -1 : 1);
        } else if (e.code === 'Space') {
          if (!canAcceptGameKey(e, 'space')) return;
          e.preventDefault();
          triggerKeycapGlow('space');
          fireStrafeShot();
        }
      } else if (activeGame === 'antiflash' && flashRunning) {
        if (key === 'q' || key === 'e' || e.code === 'Space') {
          if (!canAcceptGameKey(e, key === ' ' ? 'space' : key)) return;
          if (e.code === 'Space') e.preventDefault();
          triggerKeycapGlow(e.code === 'Space' ? 'space' : key);
          handleAntiFlashTurn();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (activeGame === 'strafe' && (key === 'a' || key === 'd')) {
        setStrafeVel(0);
        setStrafeStopStamp(performance.now());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [activeTab, activeGame, strafeRunning, flashRunning, canAcceptGameKey, triggerKeycapGlow, fireStrafeShot, handleAntiFlashTurn]);

  // ============================================================================
  // TAB 3: IMAGE PASTE / UPLOAD & STRUCTURED PARSE + DEEP LINK TO TAB 4
  // ============================================================================

  const handleImageFile = useCallback((file: File) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('仅支持 PNG / JPG / WEBP 格式的战绩截图', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setUploadedImageUrl(String(reader.result || ''));
      setUploadMode('image');
      setParseError(null);
      setParsedPreview(null);
      showToast('战绩截图已载入！请在右侧核对 7 项数值后确认诊断');
    };
    reader.readAsDataURL(file);
  }, [showToast]);

  // Support Ctrl+V pasting screenshot directly on Tab 3
  useEffect(() => {
    if (activeTab !== 'verify') return;
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith('image/')) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            handleImageFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [activeTab, handleImageFile]);

  const fillSampleData = (fmt: 'json' | 'csv' | 'txt') => {
    setTextFormat(fmt);
    setParseError(null);
    setParsedPreview(null);
    if (fmt === 'json') {
      setRawDataText(
        JSON.stringify(
          {
            hsRate: 19.5,
            reactionMs: 285,
            skillTiming: 70,
            comboCompletion: 62,
            clutchWinRate: 20,
            econDecision: 82,
            positioning: 66,
          },
          null,
          2
        )
      );
    } else if (fmt === 'csv') {
      setRawDataText(
        'hsRate,reactionMs,skillTiming,comboCompletion,clutchWinRate,econDecision,positioning\n19.5,285,70,62,20,82,66'
      );
    } else {
      setRawDataText(
        'hsRate: 19.5\nreactionMs: 285\nskillTiming: 70\ncomboCompletion: 62\nclutchWinRate: 20\neconDecision: 82\npositioning: 66'
      );
    }
  };

  const downloadTemplate = (fmt: 'json' | 'csv' | 'txt') => {
    const content =
      fmt === 'json'
        ? JSON.stringify({ hsRate: 22, reactionMs: 255, skillTiming: 75, comboCompletion: 70, clutchWinRate: 28, econDecision: 80, positioning: 74 }, null, 2)
        : fmt === 'csv'
        ? 'hsRate,reactionMs,skillTiming,comboCompletion,clutchWinRate,econDecision,positioning\n22,255,75,70,28,80,74'
        : 'hsRate: 22\nreactionMs: 255\nskillTiming: 75\ncomboCompletion: 70\nclutchWinRate: 28\neconDecision: 80\npositioning: 74';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `valorant-match-template.${fmt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleParseTextPreview = () => {
    const res = parseStructuredMatchText(rawDataText, textFormat);
    if (!res.ok) {
      setParseError(res.error);
      setParsedPreview(null);
      return;
    }
    setParseError(null);
    setParsedPreview({
      metrics: res.metrics,
      summary: res.summary,
      sourceLabel: `${textFormat.toUpperCase()} 数据导入`,
    });
  };

  const handleImagePreparePreview = () => {
    setParsedPreview({
      metrics: { ...imageMetricsDraft },
      summary: `截图核对数据：爆头率 ${imageMetricsDraft.hsRate}% · 反应 ${imageMetricsDraft.reactionMs}ms · 残局 ${imageMetricsDraft.clutchWinRate}%`,
      sourceLabel: '战绩截图核对',
    });
  };

  const runConfirmedDiagnosis = () => {
    if (!parsedPreview) return;
    setDiagnosing(true);
    window.setTimeout(() => {
      const report = computeDiagnosis(
        parsedPreview.metrics,
        state.rank,
        state.agent,
        state.currentDay,
        parsedPreview.sourceLabel
      );
      setActiveReport(report);
      setState((prev) => ({
        ...prev,
        diagnosisHistory: [report, ...prev.diagnosisHistory].slice(0, 20),
      }));
      setDiagnosing(false);
      setParsedPreview(null);
      showToast('7 维深度诊断完成，已同步到每日总结与 JSON 备份！');
    }, 550);
  };

  const jumpToDrillCard = (drillId: string, targetAgent: Agent) => {
    setHeroTabAgent(targetAgent);
    setActiveTab('heroes');
    setHighlightedDrillId(drillId);
    setExpandedDrillVideos((prev) => ({ ...prev, [drillId]: true }));
    window.setTimeout(() => {
      const el = drillRefs.current[drillId];
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    window.setTimeout(() => {
      setHighlightedDrillId((curr) => (curr === drillId ? null : curr));
    }, 4500);
  };

  const handleSaveReviewArchive = () => {
    if (!reviewOneFix.trim()) {
      showToast('请先写下「下局唯一只改这一件事」再保存哦', 'error');
      return;
    }
    const item: ReviewArchive = {
      id: `rev-${Date.now()}`,
      date: new Date().toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }),
      map: reviewMap,
      myScore: reviewMyScore,
      enemyScore: reviewEnemyScore,
      agent: state.agent,
      rank: state.rank,
      deathTags: reviewDeathTags.length ? reviewDeathTags : ['常规对枪失误'],
      oneThingToFix: reviewOneFix.trim(),
    };
    setState((prev) => ({
      ...prev,
      reviewArchives: [item, ...prev.reviewArchives].slice(0, 25),
    }));
    setReviewDeathTags([]);
    setReviewOneFix('');
    showToast('30 秒复盘档案卡已保存并纳入 JSON 备份！');
  };

  const handleManualDiagnoseAndLog = () => {
    const record: ManualMatchRecord = {
      id: `m-${Date.now()}`,
      label: `D${state.currentDay} #${state.manualMatches.length + 1}`,
      date: `Day ${state.currentDay}`,
      ...manualForm,
    };
    const mappedMetrics: SevenMetrics = {
      hsRate: manualForm.hsRate,
      reactionMs: manualForm.reactionMs,
      skillTiming: Math.min(100, Math.round(55 + manualForm.acs * 0.12)),
      comboCompletion: Math.min(100, Math.round(52 + manualForm.firstBloods * 8)),
      clutchWinRate: manualForm.clutchRate,
      econDecision: manualForm.econRating,
      positioning: Math.min(100, Math.round(55 + manualForm.kd * 22)),
    };
    const report = computeDiagnosis(mappedMetrics, state.rank, state.agent, state.currentDay, '手填 9 项战绩');
    setActiveReport(report);
    setState((prev) => ({
      ...prev,
      manualMatches: [...prev.manualMatches, record].slice(-12),
      diagnosisHistory: [report, ...prev.diagnosisHistory].slice(0, 20),
    }));
    showToast('已记录本场 9 项数据并更新成长趋势图与诊断报告！');
  };

  // ============================================================================
  // COMPUTED DATA FOR DAILY SUMMARY & PREGAME CHECKLIST
  // ============================================================================

  const pregameSections = useMemo(() => {
    const isJett = state.agent === 'jett';
    return [
      {
        id: 'warmup',
        title: '热身准备',
        items: [
          { key: 'w1', text: '靶场 5 分钟：中等机器人 2 连发急停（看纯蓝误差线）' },
          { key: 'w2', text: '打 1 把死斗：全程不按 Ctrl 蹲，专练爆头线预瞄' },
        ],
      },
      {
        id: 'mantra',
        title: '今日核心口诀',
        items: [
          { key: 'm1', text: `Day ${currentDayData.day} 口诀：${currentDayData.mantra}` },
          { key: 'm2', text: `当前目标段位（${RANK_META[state.rank].label}）：爆头线 ≥ ${RANK_BENCHMARKS[state.rank][state.agent].hsRate}%` },
        ],
      },
      {
        id: 'agent_tips',
        title: `${AGENT_META[state.agent].name} 专属要点`,
        items: isJett
          ? [
              { key: 'a1', text: '进点前先按 E 亮起，丢 C 烟再进烟，绝不空身干冲' },
              { key: 'a2', text: '大招飓刃优先留在团队经济劣势局，省钱帮队翻盘' },
            ]
          : [
              { key: 'a1', text: '每回合开局先放 C 绊线 + 踩稳 E 锚点圈，出圈不贪枪' },
              { key: 'a2', text: '一枪打出 0.2 秒内按 E 瞬撤，Eco 局只买 4~5 发 Q' },
            ],
      },
      {
        id: 'mental',
        title: '心态红线',
        items: [
          { key: 'x1', text: '连输 2 局立刻停排冷静，绝不带情绪强开第三局' },
          { key: 'x2', text: '遇到压力怪 1 秒屏蔽麦，只报简短信息（位置+人数+血量）' },
        ],
      },
    ];
  }, [state.agent, state.rank, currentDayData]);

  const dailySummaryData = useMemo(() => {
    const dayQuizCount = [0, 1, 2].filter(
      (qIdx) => state.quizAnswers[`${state.currentDay}-${state.rank}-${qIdx}`] !== undefined
    ).length;
    const pregameDoneCount = Object.values(state.pregameChecks).filter(Boolean).length;
    const gamesPlayed = Object.values(state.gamePlayCount).reduce((a, b) => a + b, 0);
    const heroChecks = Object.values(state.drillRecords).reduce((a, b) => a + b.count, 0);
    const estMinutes =
      (state.dayCompleted[state.currentDay] ? 15 : 5) +
      dayQuizCount * 2 +
      pregameDoneCount * 2 +
      gamesPlayed * 3 +
      heroChecks * 4;

    const failedDims = VERIFICATION_ITEMS[state.agent]
      .filter((item) => state.checklistStatus[`${state.agent}-${item.id}`] === 'fail')
      .map((i) => i.title);

    const latestDiag = state.diagnosisHistory[0] || null;
    const weakPoints = Array.from(
      new Set([
        ...failedDims,
        ...(latestDiag ? latestDiag.issues.slice(0, 3).map((i) => `${i.label}（${i.deltaText}）`) : []),
      ])
    );

    const nextDay = state.currentDay < 10 ? DAYS_DATA[state.currentDay] : DAYS_DATA[9];

    return {
      dayQuizCount,
      pregameDoneCount,
      gamesPlayed,
      heroChecks,
      estMinutes,
      weakPoints,
      latestDiag,
      nextDay,
    };
  }, [state]);

  // Active Day Video BV
  const currentDayBv = state.customDayBvs[state.currentDay] || currentDayData.defaultBv;

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className="min-h-screen bg-[#0F1923] text-slate-100 font-sans selection:bg-[#FF4655] selection:text-white pb-16">
      {/* TOAST NOTIFICATION */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border shadow-2xl flex items-center gap-2.5 text-sm font-medium backdrop-blur-md transition-all ${
            toast.type === 'error'
              ? 'bg-red-950/90 border-[#FF4655] text-red-100'
              : toast.type === 'info'
              ? 'bg-slate-900/90 border-[#00E5FF] text-cyan-100'
              : 'bg-emerald-950/90 border-emerald-400/70 text-emerald-100'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-[#FF4655] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#00E5FF] shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* TOP BAR: GLOBAL CONTROLS */}
      <header className="z-40 bg-[#0F1923]/95 backdrop-blur-md border-b border-[#25303A] md:sticky md:top-0">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Brand Title */}
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#FF4655] flex items-center justify-center shadow-lg shadow-[#FF4655]/25 shrink-0">
              <Crosshair className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-extrabold tracking-wide text-white leading-tight">
                  VALORANT 10天铁血上分特训营
                </h1>
                <span className="hidden md:inline-block text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FF4655]/20 text-[#FF4655] border border-[#FF4655]/40">
                  全章节已解锁
                </span>
              </div>
              <p className="text-[11px] text-slate-400">短句实操 · 段位联动 · 数据闭环</p>
            </div>
          </div>

          {/* Right Global Controls */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* 3-Rank Selector */}
            <div className="flex items-center bg-[#1F2326] p-0.5 rounded-lg border border-[#2D353C]">
              {(['gold', 'platinum', 'diamond'] as Rank[]).map((r) => {
                const active = state.rank === r;
                return (
                  <button
                    key={r}
                    onClick={() => setState((prev) => ({ ...prev, rank: r }))}
                    className={`px-2 sm:px-2.5 py-1 rounded-md text-xs font-bold transition-all ${
                      active
                        ? `${RANK_META[r].bg} ${RANK_META[r].color} border ${RANK_META[r].border}`
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {RANK_META[r].label}
                  </button>
                );
              })}
            </div>

            {/* Agent One-Click Toggle Badge */}
            <button
              onClick={toggleAgent}
              title="点击一键切换当前特工（联动诊断与赛前清单）"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition-all hover:brightness-110 ${AGENT_META[state.agent].accent} ${AGENT_META[state.agent].color}`}
            >
              {state.agent === 'jett' ? <Zap className="w-3.5 h-3.5" /> : <Shield className="w-3.5 h-3.5" />}
              <span>{AGENT_META[state.agent].name}</span>
              <RefreshCw className="w-3 h-3 opacity-70" />
            </button>

            {/* Video Source Toggle */}
            <button
              onClick={() =>
                setState((prev) => ({
                  ...prev,
                  videoSource: prev.videoSource === 'bilibili' ? 'youtube' : 'bilibili',
                }))
              }
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1F2326] hover:bg-[#272D33] border border-[#2D353C] text-xs font-semibold text-slate-200"
            >
              <Video className="w-3.5 h-3.5 text-[#00E5FF]" />
              <span>{state.videoSource === 'bilibili' ? 'B站源' : 'YT源'}</span>
            </button>

            {/* Export / Import JSON + Reset */}
            <div className="flex items-center gap-1">
              <button
                onClick={handleExportJson}
                title="导出全部进度 JSON"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#1F2326] hover:bg-[#272D33] border border-[#2D353C] text-xs text-slate-200 flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span className="hidden lg:inline">导出JSON</span>
              </button>
              <button
                onClick={() => {
                  setImportError(null);
                  setShowImportModal(true);
                }}
                title="导入进度 JSON"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#1F2326] hover:bg-[#272D33] border border-[#2D353C] text-xs text-slate-200 flex items-center gap-1"
              >
                <Upload className="w-3.5 h-3.5 text-[#00E5FF]" />
                <span className="hidden lg:inline">导入JSON</span>
              </button>
              <button
                onClick={() => setShowResetModal(true)}
                title="重置全部进度"
                className="p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-[#1F2326] hover:bg-[#FF4655]/20 border border-[#2D353C] hover:border-[#FF4655]/50 text-xs text-slate-300 hover:text-[#FF4655] flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">重置</span>
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs + Day 1~10 Quick Strip */}
        <div className="max-w-7xl mx-auto px-3 sm:px-5 pb-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2">
          {/* 4 Main Tabs */}
          <div className="grid grid-cols-4 gap-1 bg-[#161D24] p-1 rounded-xl border border-[#25303A]">
            {[
              { id: 'lesson' as TabId, label: '每日微课', icon: BookOpen },
              { id: 'games' as TabId, label: '训练小游戏', icon: Gamepad2 },
              { id: 'verify' as TabId, label: '实战验收', icon: ClipboardCheck },
              { id: 'heroes' as TabId, label: '英雄专项', icon: Swords },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center justify-center gap-1 sm:gap-1.5 px-1 sm:px-2.5 py-1.5 rounded-lg text-[11px] sm:text-sm font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-[#FF4655] text-white shadow-md shadow-[#FF4655]/25'
                      : 'text-slate-400 hover:text-white hover:bg-[#1F2326]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Day 1~10 Unlocked Pill Selector */}
          <div className="flex items-center gap-1 overflow-x-auto py-0.5">
            {DAYS_DATA.map((d) => {
              const isCurrent = state.currentDay === d.day;
              const isDone = Boolean(state.dayCompleted[d.day]);
              return (
                <button
                  key={d.day}
                  onClick={() => setState((prev) => ({ ...prev, currentDay: d.day }))}
                  className={`relative shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                    isCurrent
                      ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/60'
                      : isDone
                      ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
                      : 'bg-[#1F2326] text-slate-400 border-[#2D353C] hover:text-white'
                  }`}
                >
                  D{d.day}
                  {isDone && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT CONTAINER */}
      <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-5 space-y-5">
        {/* ====================================================================
            TAB 1: 每日微课、赛前清单与每日总结
        ==================================================================== */}
        {activeTab === 'lesson' && (
          <div className="space-y-5">
            {/* Top Collapsible Action Cards: 赛前一键清单 + 每日训练总结 */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {/* 1. 赛前一键清单 */}
              <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] overflow-hidden">
                <button
                  onClick={() => setPregameOpen((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#252B30] transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#00E5FF]/15 text-[#00E5FF] flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4" />
                    </span>
                    <div className="text-left">
                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        赛前一键清单
                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#0F1923] text-[#00E5FF]">
                          {Object.values(state.pregameChecks).filter(Boolean).length}/8 已勾
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        联动 {AGENT_META[state.agent].name} × {RANK_META[state.rank].label} · 开排前 30 秒扫一遍
                      </div>
                    </div>
                  </div>
                  {pregameOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {pregameOpen && (
                  <div className="px-4 pb-4 pt-1 border-t border-[#2D353C] space-y-3">
                    {pregameSections.map((sec) => (
                      <div key={sec.id} className="space-y-1.5">
                        <div className="text-xs font-bold text-[#00E5FF]">{sec.title}</div>
                        {sec.items.map((it) => {
                          const checked = Boolean(state.pregameChecks[it.key]);
                          return (
                            <label
                              key={it.key}
                              className={`flex items-start gap-2.5 p-2 rounded-lg cursor-pointer border transition-all text-xs ${
                                checked
                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-slate-300 line-through'
                                  : 'bg-[#141C24] border-[#25303A] text-slate-200 hover:border-slate-500'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setState((prev) => ({
                                    ...prev,
                                    pregameChecks: { ...prev.pregameChecks, [it.key]: !checked },
                                  }))
                                }
                                className="mt-0.5 accent-[#00E5FF]"
                              />
                              <span>{it.text}</span>
                            </label>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. 每日训练总结 */}
              <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] overflow-hidden">
                <button
                  onClick={() => setSummaryOpen((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between hover:bg-[#252B30] transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-[#FF4655]/15 text-[#FF4655] flex items-center justify-center">
                      <Activity className="w-4 h-4" />
                    </span>
                    <div className="text-left">
                      <div className="text-sm font-bold text-white flex items-center gap-2">
                        每日训练总结
                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#0F1923] text-amber-400">
                          约 {dailySummaryData.estMinutes} 分钟
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        自动汇总今日打卡、薄弱项、诊断重点与明日行动
                      </div>
                    </div>
                  </div>
                  {summaryOpen ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {summaryOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-[#2D353C] space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="p-2.5 rounded-lg bg-[#141C24] border border-[#25303A]">
                        <div className="text-slate-400">今日随堂测</div>
                        <div className="text-base font-extrabold text-white mt-0.5">{dailySummaryData.dayQuizCount} / 3 题</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#141C24] border border-[#25303A]">
                        <div className="text-slate-400">小游戏局数</div>
                        <div className="text-base font-extrabold text-[#00E5FF] mt-0.5">{dailySummaryData.gamesPlayed} 局</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#141C24] border border-[#25303A]">
                        <div className="text-slate-400">英雄专项打卡</div>
                        <div className="text-base font-extrabold text-emerald-400 mt-0.5">{dailySummaryData.heroChecks} 次</div>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#141C24] border border-[#25303A] space-y-1">
                      <div className="font-bold text-[#FF4655]">当前薄弱项 & 诊断重点</div>
                      {dailySummaryData.weakPoints.length > 0 ? (
                        <ul className="list-disc pl-4 space-y-0.5 text-slate-200">
                          {dailySummaryData.weakPoints.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-slate-400">暂无高危短板！去「实战验收」上传一场战绩即可生成 7 维重点。</p>
                      )}
                    </div>

                    <div className="p-2.5 rounded-lg bg-[#00E5FF]/10 border border-[#00E5FF]/30 text-slate-100">
                      <span className="font-bold text-[#00E5FF]">明日行动建议：</span>
                      主攻 Day {dailySummaryData.nextDay.day}《{dailySummaryData.nextDay.title}》，赛前先打 2 局「{GAME_META[dailySummaryData.nextDay.recommendedGame].name}」。
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Day Banner + Complete Check-In */}
            <div className="rounded-2xl bg-gradient-to-r from-[#1F2326] via-[#1B242D] to-[#1F2326] border border-[#2D353C] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-[#FF4655] text-white text-xs font-black tracking-wider">
                    DAY {currentDayData.day}
                  </span>
                  <span className="text-xs font-semibold text-[#00E5FF]">
                    推荐联动游戏：{GAME_META[currentDayData.recommendedGame].name}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-black text-white">{currentDayData.title}</h2>
                <p className="text-sm text-slate-300">{currentDayData.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => {
                    setActiveGame(currentDayData.recommendedGame);
                    setActiveTab('games');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF]/25 text-[#00E5FF] border border-[#00E5FF]/40 text-xs font-bold flex items-center gap-1.5"
                >
                  <Gamepad2 className="w-4 h-4" />
                  去练配套游戏
                </button>
                <button
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      dayCompleted: { ...prev.dayCompleted, [currentDayData.day]: !prev.dayCompleted[currentDayData.day] },
                    }))
                  }
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all ${
                    state.dayCompleted[currentDayData.day]
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-[#FF4655] hover:bg-[#e53d4b] text-white border-transparent'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {state.dayCompleted[currentDayData.day] ? '今日已打卡' : '标记今日完成'}
                </button>
              </div>
            </div>

            {/* Highlighted Mantra Bar */}
            <div className="rounded-xl bg-[#FF4655]/10 border-l-4 border-[#FF4655] px-4 py-3 flex items-center gap-3">
              <Flame className="w-5 h-5 text-[#FF4655] shrink-0" />
              <div className="text-sm sm:text-base font-extrabold text-white">
                今日铁血口诀：<span className="text-[#00E5FF]">{currentDayData.mantra}</span>
              </div>
            </div>

            {/* Video + Bulleted Breakdown + POV Tactical Animation */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left 7 cols: Video Player + Custom BV */}
              <div className="lg:col-span-7 space-y-4">
                <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] overflow-hidden">
                  <div className="px-4 py-2.5 bg-[#161D24] border-b border-[#2D353C] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-white">
                      <Video className="w-4 h-4 text-[#FF4655]" />
                      <span>
                        微课视频（{state.videoSource === 'bilibili' ? `B站 ${currentDayBv}` : `YouTube ${currentDayData.ytId}`}）
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {state.videoSource === 'bilibili' && (
                        <button
                          onClick={() => {
                            setDayBvInput(currentDayBv);
                            setEditingDayBv((v) => !v);
                          }}
                          className="px-2 py-1 rounded bg-[#1F2326] hover:bg-[#2A3138] border border-[#2D353C] text-[11px] text-slate-300 flex items-center gap-1"
                        >
                          <Edit3 className="w-3 h-3" />
                          自定义 BV 号
                        </button>
                      )}
                      <a
                        href={
                          state.videoSource === 'bilibili'
                            ? `https://www.bilibili.com/video/${currentDayBv}/`
                            : `https://www.youtube.com/watch?v=${currentDayData.ytId}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2 py-1 rounded bg-[#00E5FF]/10 hover:bg-[#00E5FF]/20 text-[11px] text-[#00E5FF] flex items-center gap-1"
                      >
                        直达原站 <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  {editingDayBv && state.videoSource === 'bilibili' && (
                    <div className="px-4 py-2.5 bg-[#121920] border-b border-[#2D353C] flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={dayBvInput}
                        onChange={(e) => setDayBvInput(e.target.value)}
                        placeholder="粘贴 B 站链接或 BV 号（区分大小写）"
                        className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
                      />
                      <button
                        onClick={() => {
                          const bv = extractBvId(dayBvInput);
                          if (!bv) {
                            showToast('未识别到有效 BV 号（格式如 BV1wx421m7ap）', 'error');
                            return;
                          }
                          setState((prev) => ({
                            ...prev,
                            customDayBvs: { ...prev.customDayBvs, [currentDayData.day]: bv },
                          }));
                          setEditingDayBv(false);
                          setLessonVideoLoaded(true);
                          showToast(`Day ${currentDayData.day} 已切换为自定义视频 ${bv}`);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#00E5FF] text-[#0F1923] text-xs font-bold"
                      >
                        保存 BV
                      </button>
                    </div>
                  )}

                  {/* Lazy-load Video Container */}
                  <div className="relative aspect-video bg-[#0B1219] flex items-center justify-center">
                    {lessonVideoLoaded ? (
                      <iframe
                        src={
                          state.videoSource === 'bilibili'
                            ? `https://player.bilibili.com/player.html?bvid=${currentDayBv}&page=1&high_quality=1&danmaku=0`
                            : `https://www.youtube.com/embed/${currentDayData.ytId}`
                        }
                        className="w-full h-full border-0"
                        allowFullScreen
                        title={`Day ${currentDayData.day} 教学视频`}
                      />
                    ) : (
                      <div className="text-center space-y-3 p-6">
                        <div className="w-14 h-14 mx-auto rounded-full bg-[#FF4655]/20 border border-[#FF4655] flex items-center justify-center text-[#FF4655]">
                          <Play className="w-7 h-7 ml-0.5" />
                        </div>
                        <div className="text-sm font-bold text-white">
                          Day {currentDayData.day}：{currentDayData.title}
                        </div>
                        <p className="text-xs text-slate-400">
                          按需加载播放器防卡顿 · 当前源：{state.videoSource === 'bilibili' ? `B站 ${currentDayBv}` : `YouTube`}
                        </p>
                        <button
                          onClick={() => setLessonVideoLoaded(true)}
                          className="px-5 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-bold shadow-lg shadow-[#FF4655]/25"
                        >
                          点击加载视频
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* First-Person Tactical Animation */}
                <PovTacticalDemo dayData={currentDayData} agent={state.agent} rank={state.rank} />
              </div>

              {/* Right 5 cols: Short Conversational Breakdown + Rank-Scaled Quiz */}
              <div className="lg:col-span-5 space-y-4">
                {/* Concise Coaching Bullets */}
                <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                    <Sparkles className="w-4 h-4 text-[#00E5FF]" />
                    <span>核心干货（说人话版）</span>
                  </div>
                  <ul className="space-y-2.5">
                    {currentDayData.keyPoints.map((pt, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-200 leading-relaxed">
                        <span className="w-5 h-5 rounded-md bg-[#0F1923] border border-[#2D353C] text-[#00E5FF] text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Rank-Scaled Quiz (3 questions × 3 ranks) */}
                <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-amber-400" />
                      <span className="text-sm font-extrabold text-white">随堂实战小测</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded border ${RANK_META[state.rank].bg} ${RANK_META[state.rank].color} ${RANK_META[state.rank].border}`}>
                        {RANK_META[state.rank].label}难度
                      </span>
                    </div>
                    <button
                      onClick={() => setShowWrongBook((v) => !v)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-[#0F1923] border border-[#2D353C] text-slate-300 hover:text-white flex items-center gap-1"
                    >
                      错题本
                      <span className="px-1.5 rounded bg-[#FF4655] text-white text-[10px] font-bold">
                        {state.wrongQuestions.filter((w) => !w.mastered).length}
                      </span>
                    </button>
                  </div>

                  {showWrongBook ? (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>错题复盘清单（点击可标记已掌握）</span>
                        <button onClick={() => setShowWrongBook(false)} className="text-[#00E5FF] font-semibold">
                          返回今日小测
                        </button>
                      </div>
                      {state.wrongQuestions.length === 0 ? (
                        <div className="p-4 rounded-xl bg-[#141C24] text-center text-xs text-slate-400">
                          目前 0 错题！继续保持稳健发挥。
                        </div>
                      ) : (
                        state.wrongQuestions.map((w) => {
                          const dObj = DAYS_DATA.find((d) => d.day === w.day);
                          const qObj = dObj?.quizzes[w.rank][w.qIdx];
                          if (!qObj) return null;
                          return (
                            <div
                              key={w.key}
                              className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                                w.mastered
                                  ? 'bg-emerald-950/20 border-emerald-500/30 opacity-70'
                                  : 'bg-[#141C24] border-[#FF4655]/40'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-amber-400">
                                  Day {w.day} · {RANK_META[w.rank].label}
                                </span>
                                <button
                                  onClick={() =>
                                    setState((prev) => ({
                                      ...prev,
                                      wrongQuestions: prev.wrongQuestions.map((item) =>
                                        item.key === w.key ? { ...item, mastered: !item.mastered } : item
                                      ),
                                    }))
                                  }
                                  className="px-2 py-0.5 rounded bg-[#1F2326] border border-[#2D353C] text-[11px] text-slate-200"
                                >
                                  {w.mastered ? '已掌握' : '标记掌握'}
                                </button>
                              </div>
                              <div className="text-white font-semibold">{qObj.q}</div>
                              <div className="text-emerald-300">正解：{qObj.options[qObj.answer]}</div>
                              <div className="text-slate-400">要点：{qObj.tip}</div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {currentDayData.quizzes[state.rank].map((qItem, qIdx) => {
                        const qKey = `${currentDayData.day}-${state.rank}-${qIdx}`;
                        const chosen = state.quizAnswers[qKey];
                        const answered = chosen !== undefined;
                        const isRight = chosen === qItem.answer;

                        return (
                          <div key={qKey} className="p-3 rounded-xl bg-[#141C24] border border-[#25303A] space-y-2">
                            <div className="text-xs sm:text-sm font-bold text-white leading-snug">
                              Q{qIdx + 1}. {qItem.q}
                            </div>
                            <div className="space-y-1.5">
                              {qItem.options.map((opt, oIdx) => {
                                let cls = 'bg-[#1F2326] border-[#2D353C] text-slate-200 hover:border-[#00E5FF]/60';
                                if (answered) {
                                  if (oIdx === qItem.answer) {
                                    cls = 'bg-emerald-500/20 border-emerald-400 text-emerald-100 font-semibold';
                                  } else if (oIdx === chosen) {
                                    cls = 'bg-[#FF4655]/20 border-[#FF4655] text-red-100';
                                  } else {
                                    cls = 'bg-[#1A2026] border-[#252C34] text-slate-500';
                                  }
                                }
                                return (
                                  <button
                                    key={oIdx}
                                    onClick={() => {
                                      setState((prev) => {
                                        const nextWrong = [...prev.wrongQuestions];
                                        if (oIdx !== qItem.answer && !nextWrong.some((w) => w.key === qKey)) {
                                          nextWrong.unshift({
                                            key: qKey,
                                            day: currentDayData.day,
                                            rank: prev.rank,
                                            qIdx,
                                            chosen: oIdx,
                                            mastered: false,
                                          });
                                        }
                                        return {
                                          ...prev,
                                          quizAnswers: { ...prev.quizAnswers, [qKey]: oIdx },
                                          wrongQuestions: nextWrong,
                                        };
                                      });
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs transition-all ${cls}`}
                                  >
                                    {String.fromCharCode(65 + oIdx)}. {opt}
                                  </button>
                                );
                              })}
                            </div>
                            {answered && (
                              <div
                                className={`text-xs px-2.5 py-2 rounded-lg ${
                                  isRight ? 'bg-emerald-500/10 text-emerald-300' : 'bg-[#FF4655]/10 text-red-200'
                                }`}
                              >
                                {isRight ? '✅ 答对啦！' : '❌ 已收入错题本！'} {qItem.tip}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
            TAB 2: 训练小游戏（4 款核心游戏，按日主题 + 段位动态调参）
        ==================================================================== */}
        {activeTab === 'games' && (
          <div className="space-y-5">
            {/* Sens / eDPI Persistent Control Bar */}
            <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#00E5FF]/15 border border-[#00E5FF]/40 flex items-center justify-center text-[#00E5FF] shrink-0">
                  <Sliders className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-extrabold text-white">鼠标灵敏度实验室（持久化保存）</div>
                  <div className="text-xs text-slate-400">
                    职业常见 eDPI 区间：200 ~ 400 · 当前状态：
                    <span className="text-[#00E5FF] font-bold ml-1">
                      {eDPI < 200 ? '超低敏稳枪' : eDPI <= 400 ? '黄金稳准区间' : '高敏灵活甩枪'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">DPI</span>
                  <div className="flex bg-[#0F1923] rounded-lg p-0.5 border border-[#2D353C]">
                    {[400, 800, 1600].map((d) => (
                      <button
                        key={d}
                        onClick={() => setState((prev) => ({ ...prev, dpi: d }))}
                        className={`px-2 py-1 rounded text-xs font-bold ${
                          state.dpi === d ? 'bg-[#00E5FF] text-[#0F1923]' : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 min-w-[200px]">
                  <span className="text-xs text-slate-400">Sens</span>
                  <input
                    type="range"
                    min="0.1"
                    max="1.2"
                    step="0.01"
                    value={state.sens}
                    onChange={(e) => setState((prev) => ({ ...prev, sens: Number(e.target.value) }))}
                    className="flex-1 accent-[#FF4655]"
                  />
                  <span className="text-xs font-mono font-bold text-white w-10">{state.sens.toFixed(2)}</span>
                </div>

                <div className="px-3 py-1.5 rounded-xl bg-[#0F1923] border border-[#FF4655]/50 text-center">
                  <div className="text-[10px] text-slate-400">当前 eDPI</div>
                  <div className="text-base font-black text-[#FF4655] leading-none mt-0.5">{eDPI}</div>
                </div>
              </div>
            </div>

            {/* 4 Core Mini-Games Selector */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {(['strafe', 'radar', 'econ', 'antiflash'] as GameType[]).map((g) => {
                const isRec = currentDayData.recommendedGame === g;
                const active = activeGame === g;
                return (
                  <button
                    key={g}
                    onClick={() => setActiveGame(g)}
                    className={`relative p-3.5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'bg-[#FF4655]/15 border-[#FF4655] shadow-lg shadow-[#FF4655]/15'
                        : 'bg-[#1F2326] border-[#2D353C] hover:border-slate-500'
                    }`}
                  >
                    {isRec && (
                      <span className="absolute -top-2 right-3 px-2 py-0.5 rounded-full bg-[#00E5FF] text-[#0F1923] text-[10px] font-black">
                        Day {currentDayData.day} 推荐
                      </span>
                    )}
                    <div className="text-sm font-extrabold text-white">{GAME_META[g].name}</div>
                    <div className="text-xs text-slate-400 mt-1 line-clamp-2">{GAME_META[g].desc}</div>
                    <div className="mt-2.5 flex items-center justify-between text-[11px]">
                      <span className="text-amber-400 font-bold">最高 {state.gameHighScores[g]} 分</span>
                      <span className="text-slate-500">已练 {state.gamePlayCount[g]} 局</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dynamic Difficulty Parameters Banner */}
            <div className="rounded-xl bg-[#161E26] border border-[#2D353C] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-slate-200">
                <Keyboard className="w-4 h-4 text-[#00E5FF]" />
                <span>
                  当前参数联动：<strong className={RANK_META[state.rank].color}>{RANK_META[state.rank].label}</strong> ×{' '}
                  <strong className="text-white">Day {currentDayData.day}</strong>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-slate-400">
                <span>急停窗 <strong className="text-white">{gameParams.stopWindowMs}ms</strong></span>
                <span>靶心 <strong className="text-white">{gameParams.targetRadius}px</strong></span>
                <span>雷达闪现 <strong className="text-white">{gameParams.radarFlashMs}ms</strong></span>
                <span>反闪引信 <strong className="text-white">{gameParams.flashFuseMs}ms</strong></span>
                <span>经济限时 <strong className="text-white">{gameParams.econSeconds}s</strong></span>
              </div>
            </div>

            {/* GAME 1: 急停射击 */}
            {activeGame === 'strafe' && (
              <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-white">急停射击训练场</h3>
                    <p className="text-xs text-slate-400">
                      防误触已开启：输入框隔离 · 屏蔽长按连发 · 120ms 防抖 · 有效按键 150ms 高亮
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      得分 <strong className="text-[#00E5FF] text-sm ml-1">{strafeScore}</strong>
                    </div>
                    <div className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      命中 <strong className="text-emerald-400 text-sm ml-1">{strafeHits}/{strafeShots}</strong>
                    </div>
                    <div className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      倒计时 <strong className="text-[#FF4655] text-sm ml-1">{strafeTimeLeft}s</strong>
                    </div>
                    <button
                      onClick={startStrafeGame}
                      className="px-4 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-bold"
                    >
                      {strafeRunning ? '重新开始' : '开始训练'}
                    </button>
                  </div>
                </div>

                {/* Arena */}
                <div
                  onClick={fireStrafeShot}
                  className="relative h-56 rounded-xl bg-[#0B1219] border border-[#2D353C] overflow-hidden cursor-crosshair select-none"
                >
                  {/* Head-level guide */}
                  <div className="absolute left-0 right-0 top-1/2 border-t border-dashed border-[#00E5FF]/30" />

                  {/* Target */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rounded-full bg-[#FF4655]/25 border-2 border-[#FF4655] flex items-center justify-center transition-all duration-150"
                    style={{
                      left: `${strafeTargetX}%`,
                      width: `${gameParams.targetRadius * 2}px`,
                      height: `${gameParams.targetRadius * 2}px`,
                    }}
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-[#FF4655]" />
                  </div>

                  {/* Player Crosshair */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 pointer-events-none transition-all duration-75"
                    style={{ left: `${strafePlayerX}%` }}
                  >
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center ${strafeVel === 0 ? 'border-[#00E5FF]' : 'border-amber-400 scale-125'}`}>
                      <div className="w-1.5 h-1.5 rounded-full bg-white" />
                    </div>
                    <div className={`text-[10px] text-center mt-1 font-bold ${strafeVel === 0 ? 'text-[#00E5FF]' : 'text-amber-400'}`}>
                      {strafeVel === 0 ? '精准' : '移动中'}
                    </div>
                  </div>
                </div>

                {/* On-Screen Keycaps with 150ms Highlight + Touch Support */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    onMouseDown={() => { triggerKeycapGlow('a'); setStrafeVel(-1); }}
                    onMouseUp={() => { setStrafeVel(0); setStrafeStopStamp(performance.now()); }}
                    onTouchStart={() => { triggerKeycapGlow('a'); setStrafeVel(-1); }}
                    onTouchEnd={() => { setStrafeVel(0); setStrafeStopStamp(performance.now()); }}
                    className={`px-5 py-2.5 rounded-xl border text-xs font-black transition-all ${
                      activeKeycaps['a']
                        ? 'bg-[#00E5FF] text-[#0F1923] border-[#00E5FF] scale-95 shadow-lg shadow-[#00E5FF]/40'
                        : 'bg-[#0F1923] text-slate-200 border-[#2D353C]'
                    }`}
                  >
                    A 左移
                  </button>
                  <button
                    onClick={() => { triggerKeycapGlow('space'); fireStrafeShot(); }}
                    className={`px-7 py-2.5 rounded-xl border text-xs font-black transition-all ${
                      activeKeycaps['space']
                        ? 'bg-[#FF4655] text-white border-[#FF4655] scale-95 shadow-lg shadow-[#FF4655]/40'
                        : 'bg-[#0F1923] text-white border-[#FF4655]/60'
                    }`}
                  >
                    SPACE / 点击开火
                  </button>
                  <button
                    onMouseDown={() => { triggerKeycapGlow('d'); setStrafeVel(1); }}
                    onMouseUp={() => { setStrafeVel(0); setStrafeStopStamp(performance.now()); }}
                    onTouchStart={() => { triggerKeycapGlow('d'); setStrafeVel(1); }}
                    onTouchEnd={() => { setStrafeVel(0); setStrafeStopStamp(performance.now()); }}
                    className={`px-5 py-2.5 rounded-xl border text-xs font-black transition-all ${
                      activeKeycaps['d']
                        ? 'bg-[#00E5FF] text-[#0F1923] border-[#00E5FF] scale-95 shadow-lg shadow-[#00E5FF]/40'
                        : 'bg-[#0F1923] text-slate-200 border-[#2D353C]'
                    }`}
                  >
                    D 右移
                  </button>
                </div>

                {strafeFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold ${
                      strafeFeedback.tone === 'good'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : strafeFeedback.tone === 'bad'
                        ? 'bg-[#FF4655]/15 border-[#FF4655]/50 text-red-200'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    }`}
                  >
                    {strafeFeedback.text}
                  </div>
                )}
              </div>
            )}

            {/* GAME 2: 小地图雷达读图 */}
            {activeGame === 'radar' && (
              <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-white">小地图雷达瞬读（共 8 轮）</h3>
                    <p className="text-xs text-slate-400">
                      敌方红点仅闪现 {gameParams.radarFlashMs}ms，瞬间点击对应方位完成报点！
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      轮次 <strong className="text-white ml-1">{radarRound}/8</strong>
                    </span>
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      得分 <strong className="text-[#00E5FF] ml-1">{radarScore}</strong>
                    </span>
                    <button
                      onClick={startRadarGame}
                      className="px-4 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-bold"
                    >
                      {radarRunning ? '重新开始' : '开始读图'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-center">
                  {/* Tactical Minimap */}
                  <div className="relative mx-auto w-64 h-64 rounded-2xl bg-[#0B1219] border-2 border-[#2D353C] overflow-hidden">
                    <div className="absolute inset-4 border border-[#1E2A36] rounded-lg" />
                    <div className="absolute left-1/2 top-4 bottom-4 border-l border-dashed border-[#1E2A36]" />
                    <div className="absolute top-1/2 left-4 right-4 border-t border-dashed border-[#1E2A36]" />

                    <span className="absolute top-3 left-4 text-[11px] font-black text-slate-500">A SITE</span>
                    <span className="absolute top-3 right-4 text-[11px] font-black text-slate-500">B SITE</span>
                    <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-600">MID</span>
                    <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[10px] font-bold text-slate-600">DEF SPAWN</span>

                    {/* Self Marker */}
                    <div className="absolute left-1/2 top-[65%] -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-[#00E5FF] ring-4 ring-[#00E5FF]/25" />

                    {/* Flashing Enemy Ping */}
                    {radarVisible && radarCurrentSpot && (
                      <div
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#FF4655] animate-ping"
                        style={{ left: `${radarCurrentSpot.x}%`, top: `${radarCurrentSpot.y}%` }}
                      />
                    )}
                    {radarVisible && radarCurrentSpot && (
                      <div
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#FF4655] border-2 border-white"
                        style={{ left: `${radarCurrentSpot.x}%`, top: `${radarCurrentSpot.y}%` }}
                      />
                    )}
                  </div>

                  {/* Callout Buttons */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      {RADAR_SPOTS.map((sp) => (
                        <button
                          key={sp.id}
                          disabled={!radarRunning}
                          onClick={() => answerRadar(sp.id)}
                          className="p-4 rounded-xl bg-[#141C24] hover:bg-[#1E2936] disabled:opacity-40 border border-[#2D353C] hover:border-[#00E5FF] text-sm font-bold text-white transition-all"
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                    {radarFeedback && (
                      <div
                        className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold ${
                          radarFeedback.tone === 'good'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                            : 'bg-[#FF4655]/15 border-[#FF4655]/50 text-red-200'
                        }`}
                      >
                        {radarFeedback.text}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* GAME 3: 经济算盘 */}
            {activeGame === 'econ' && (
              <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-white">经济算盘决策考场</h3>
                    <p className="text-xs text-slate-400">
                      限时 {gameParams.econSeconds} 秒选出最优买枪方案，得/扣分原因将充分停留 3.4 秒方便细看！
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      连对 <strong className="text-amber-400 ml-1">{econStreak}</strong>
                    </span>
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      得分 <strong className="text-[#00E5FF] ml-1">{econScore}</strong>
                    </span>
                    <button
                      onClick={startEconGame}
                      className="px-4 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-bold"
                    >
                      {econRunning ? '重开本轮' : '开始算账'}
                    </button>
                  </div>
                </div>

                {econRunning ? (
                  <div className="space-y-4">
                    {(() => {
                      const sc = filteredEconScenarios[econIdx];
                      return (
                        <>
                          <div className="p-4 rounded-xl bg-[#121A22] border border-[#2D353C] space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-black text-[#00E5FF]">{sc.title}</span>
                              <span className="px-2.5 py-1 rounded-lg bg-[#FF4655]/20 text-[#FF4655] text-xs font-black">
                                剩余 {econTimer}s
                              </span>
                            </div>
                            <p className="text-sm text-slate-200">{sc.roundInfo}</p>
                            <div className="flex flex-wrap gap-3 text-xs pt-1">
                              <span className="px-2.5 py-1 rounded bg-[#1F2326] text-amber-300 font-bold">
                                个人誉币：{sc.myCredits}
                              </span>
                              <span className="px-2.5 py-1 rounded bg-[#1F2326] text-slate-200">
                                全队均钱：{sc.teamAvg}
                              </span>
                              <span className="px-2.5 py-1 rounded bg-[#1F2326] text-slate-300">
                                当前连败补贴：{sc.lossBonus}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {sc.options.map((opt) => (
                              <button
                                key={opt.id}
                                disabled={econLocked}
                                onClick={() => chooseEconOption(opt.id)}
                                className="p-3.5 rounded-xl bg-[#141C24] hover:bg-[#1E2936] disabled:opacity-60 border border-[#2D353C] hover:border-[#00E5FF] text-left transition-all"
                              >
                                <div className="text-sm font-bold text-white">{opt.label}</div>
                                <div className="text-xs text-slate-400 mt-0.5">{opt.sub}</div>
                              </button>
                            ))}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="p-8 rounded-xl bg-[#121A22] border border-[#2D353C] text-center space-y-2">
                    <Coins className="w-8 h-8 text-amber-400 mx-auto" />
                    <div className="text-sm font-bold text-white">点击「开始算账」进入实战经济决策</div>
                    <p className="text-xs text-slate-400">
                      覆盖手枪局后、Bonus 奖励局、赛点局、英雄大招发枪等核心场景
                    </p>
                  </div>
                )}

                {econFeedback && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs sm:text-sm font-semibold leading-relaxed ${
                      econFeedback.tone === 'good'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : 'bg-[#FF4655]/15 border-[#FF4655]/50 text-red-200'
                    }`}
                  >
                    {econFeedback.text}
                  </div>
                )}
              </div>
            )}

            {/* GAME 4: 道具反闪转身 */}
            {activeGame === 'antiflash' && (
              <div className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-black text-white">道具反闪转身反应训练</h3>
                    <p className="text-xs text-slate-400">
                      等待期误按不扣分（仅提示抢跑）· 闪光引信仅 {gameParams.flashFuseMs}ms · 按 Q / E / 空格极速背闪
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      平均反应{' '}
                      <strong className="text-[#00E5FF] ml-1">
                        {flashAvgMs.length
                          ? `${Math.round(flashAvgMs.reduce((a, b) => a + b, 0) / flashAvgMs.length)}ms`
                          : '--'}
                      </strong>
                    </span>
                    <span className="text-xs px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C]">
                      得分 <strong className="text-emerald-400 ml-1">{flashScore}</strong>
                    </span>
                    <button
                      onClick={startFlashGame}
                      className="px-4 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-bold"
                    >
                      {flashRunning ? '重开训练' : '开始反闪'}
                    </button>
                  </div>
                </div>

                {/* Flash Arena */}
                <div
                  className={`relative h-56 rounded-xl border-2 flex flex-col items-center justify-center transition-all select-none ${
                    flashPhase === 'flashing'
                      ? 'bg-amber-200/90 border-amber-300 text-[#0F1923]'
                      : 'bg-[#0B1219] border-[#2D353C] text-white'
                  }`}
                >
                  {flashPhase === 'idle' && (
                    <div className="text-center space-y-2">
                      <Eye className="w-9 h-9 text-[#00E5FF] mx-auto" />
                      <div className="text-sm font-bold">点击「开始反闪」进入架枪视野</div>
                    </div>
                  )}
                  {flashPhase === 'waiting' && (
                    <div className="text-center space-y-2">
                      <Crosshair className="w-10 h-10 text-[#00E5FF] mx-auto animate-pulse" />
                      <div className="text-sm font-bold text-slate-200">架枪盯住拐角中… 等闪光出现再按！</div>
                    </div>
                  )}
                  {flashPhase === 'flashing' && (
                    <div className="text-center space-y-1">
                      <div className="text-3xl font-black tracking-widest">⚡ 闪光弹！立刻背闪！</div>
                      <div className="text-sm font-bold">速按 Q / E / SPACE 或点击下方按钮</div>
                    </div>
                  )}
                  {flashPhase === 'result' && (
                    <div className="text-center space-y-3">
                      <div className="text-sm font-bold text-slate-200">第 {flashRounds} 轮结束</div>
                      <button
                        onClick={triggerNextFlashRound}
                        className="px-5 py-2 rounded-xl bg-[#00E5FF] text-[#0F1923] text-xs font-black"
                      >
                        下一颗闪光 →
                      </button>
                    </div>
                  )}
                </div>

                {/* On-Screen Keycaps (150ms Glow) */}
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {[
                    { code: 'q', label: 'Q 左甩背闪' },
                    { code: 'space', label: 'SPACE 一键转身' },
                    { code: 'e', label: 'E 右甩背闪' },
                  ].map((k) => (
                    <button
                      key={k.code}
                      onClick={() => {
                        triggerKeycapGlow(k.code);
                        handleAntiFlashTurn();
                      }}
                      className={`px-5 py-2.5 rounded-xl border text-xs font-black transition-all ${
                        activeKeycaps[k.code]
                          ? 'bg-[#00E5FF] text-[#0F1923] border-[#00E5FF] scale-95 shadow-lg shadow-[#00E5FF]/40'
                          : 'bg-[#0F1923] text-white border-[#2D353C] hover:border-[#00E5FF]'
                      }`}
                    >
                      {k.label}
                    </button>
                  ))}
                </div>

                {flashFeedback && (
                  <div
                    className={`p-3 rounded-xl border text-xs sm:text-sm font-semibold ${
                      flashFeedback.tone === 'good'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : flashFeedback.tone === 'bad'
                        ? 'bg-[#FF4655]/15 border-[#FF4655]/50 text-red-200'
                        : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    }`}
                  >
                    {flashFeedback.text}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ====================================================================
            TAB 3: 实战验收与多格式/图片数据诊断
        ==================================================================== */}
        {activeTab === 'verify' && (
          <div className="space-y-6">
            {/* Agent Badge Header inside Tab 3 */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#1F2326] border border-[#2D353C] px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  onClick={toggleAgent}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl border font-extrabold text-sm transition-all hover:brightness-110 ${AGENT_META[state.agent].accent} ${AGENT_META[state.agent].color}`}
                >
                  {state.agent === 'jett' ? <Zap className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                  <span>当前验收特工：{AGENT_META[state.agent].name}</span>
                  <RefreshCw className="w-3.5 h-3.5 opacity-80" />
                </button>
                <div className="text-xs text-slate-400 hidden sm:block">
                  {AGENT_META[state.agent].tagline} · 验收标准联动 <strong className={RANK_META[state.rank].color}>{RANK_META[state.rank].label}</strong>
                </div>
              </div>
              <div className="text-xs text-slate-400">
                已完成诊断：<strong className="text-white">{state.diagnosisHistory.length}</strong> 次 · 复盘档案：<strong className="text-white">{state.reviewArchives.length}</strong> 份
              </div>
            </div>

            {/* PROMINENT TOP SECTION: 上传实战数据与智能诊断 */}
            <section className="rounded-2xl bg-gradient-to-br from-[#1F2326] to-[#172029] border-2 border-[#00E5FF]/40 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#00E5FF] text-[#0F1923] text-[10px] font-black">核心引擎</span>
                    <h2 className="text-base sm:text-lg font-black text-white">上传实战数据 & 7 维智能诊断</h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    支持战绩截图（选图 / 拖拽 / Ctrl+V 粘贴）或 JSON / CSV / TXT 导入，生成差值诊断并一键直达专项练习
                  </p>
                </div>
                <div className="flex bg-[#0F1923] p-1 rounded-xl border border-[#2D353C]">
                  <button
                    onClick={() => { setUploadMode('image'); setParseError(null); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                      uploadMode === 'image' ? 'bg-[#00E5FF] text-[#0F1923]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" /> 战绩截图上传
                  </button>
                  <button
                    onClick={() => { setUploadMode('text'); setParseError(null); }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
                      uploadMode === 'text' ? 'bg-[#00E5FF] text-[#0F1923]' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" /> JSON / CSV / TXT
                  </button>
                </div>
              </div>

              {/* MODE A: IMAGE UPLOAD */}
              {uploadMode === 'image' && (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {/* Left: Dropzone / Preview */}
                  <div className="lg:col-span-5">
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const file = e.dataTransfer.files?.[0];
                        if (file) handleImageFile(file);
                      }}
                      className="relative h-full min-h-[220px] rounded-xl border-2 border-dashed border-[#2D353C] hover:border-[#00E5FF] bg-[#0F1923] flex flex-col items-center justify-center p-4 text-center transition-all"
                    >
                      {uploadedImageUrl ? (
                        <div className="space-y-2.5 w-full">
                          <div className="relative group cursor-pointer" onClick={() => setLightboxImage(uploadedImageUrl)}>
                            <img
                              src={uploadedImageUrl}
                              alt="战绩原图预览"
                              className="max-h-52 w-full object-contain rounded-lg border border-[#2D353C]"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold text-white">
                              <Maximize2 className="w-4 h-4" /> 点击全屏放大看图
                            </div>
                          </div>
                          <div className="flex items-center justify-center gap-2">
                            <label className="px-3 py-1 rounded-lg bg-[#1F2326] hover:bg-[#2A3138] border border-[#2D353C] text-xs cursor-pointer">
                              重新选图
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                className="hidden"
                                onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0])}
                              />
                            </label>
                            <button
                              onClick={() => setLightboxImage(uploadedImageUrl)}
                              className="px-3 py-1 rounded-lg bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40 text-xs font-semibold"
                            >
                              全屏放大
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="cursor-pointer space-y-2 w-full h-full flex flex-col items-center justify-center">
                          <ImageIcon className="w-9 h-9 text-[#00E5FF]" />
                          <div className="text-sm font-bold text-white">点击选图 / 拖拽战绩截图到此处</div>
                          <div className="text-xs text-slate-400">
                            支持 PNG / JPG / WEBP · 也可直接按 <kbd className="px-1.5 py-0.5 rounded bg-[#1F2326] border border-[#2D353C] text-slate-200">Ctrl+V</kbd> 粘贴截图
                          </div>
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => e.target.files?.[0] && handleImageFile(e.target.files[0])}
                          />
                        </label>
                      )}
                    </div>
                  </div>

                  {/* Right: 7 Core Metrics Quick Verify & Fine-Tune */}
                  <div className="lg:col-span-7 rounded-xl bg-[#0F1923] border border-[#2D353C] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#00E5FF]">
                        对照原图 · 7 项核心数值快速核对微调
                      </span>
                      <span className="text-[11px] text-slate-400">确认无误后生成摘要预览</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {[
                        { key: 'hsRate' as const, label: '爆头率 (%)', step: 0.5 },
                        { key: 'reactionMs' as const, label: '遇敌反应 (ms)', step: 5 },
                        { key: 'skillTiming' as const, label: '技能时机 (分)', step: 1 },
                        { key: 'comboCompletion' as const, label: '连招完成度 (%)', step: 1 },
                        { key: 'clutchWinRate' as const, label: '残局胜率 (%)', step: 1 },
                        { key: 'econDecision' as const, label: '经济决策 (分)', step: 1 },
                        { key: 'positioning' as const, label: '站位走位 (分)', step: 1 },
                      ].map((f) => (
                        <div key={f.key} className="space-y-1">
                          <label className="text-[11px] text-slate-400 block">{f.label}</label>
                          <input
                            type="number"
                            step={f.step}
                            value={imageMetricsDraft[f.key]}
                            onChange={(e) =>
                              setImageMetricsDraft((prev) => ({ ...prev, [f.key]: Number(e.target.value) }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-[#1F2326] border border-[#2D353C] text-xs font-bold text-white focus:outline-none focus:border-[#00E5FF]"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={handleImagePreparePreview}
                      className="w-full py-2.5 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-black tracking-wide"
                    >
                      核对完成 → 生成解析摘要预览
                    </button>
                  </div>
                </div>
              )}

              {/* MODE B: JSON / CSV / TXT */}
              {uploadMode === 'text' && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {(['json', 'csv', 'txt'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          onClick={() => { setTextFormat(fmt); setParseError(null); }}
                          className={`px-3 py-1 rounded-lg text-xs font-bold uppercase border ${
                            textFormat === fmt
                              ? 'bg-[#FF4655]/20 text-[#FF4655] border-[#FF4655]'
                              : 'bg-[#0F1923] text-slate-400 border-[#2D353C]'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => fillSampleData(textFormat)}
                        className="px-3 py-1 rounded-lg bg-[#00E5FF]/15 text-[#00E5FF] border border-[#00E5FF]/40 text-xs font-bold"
                      >
                        一键填入示例
                      </button>
                      <button
                        onClick={() => downloadTemplate(textFormat)}
                        className="px-3 py-1 rounded-lg bg-[#0F1923] text-slate-200 border border-[#2D353C] text-xs font-semibold flex items-center gap-1"
                      >
                        <Download className="w-3 h-3" /> 下载模板
                      </button>
                      <label className="px-3 py-1 rounded-lg bg-[#0F1923] text-slate-200 border border-[#2D353C] text-xs font-semibold cursor-pointer flex items-center gap-1">
                        <Upload className="w-3 h-3" /> 上传文件
                        <input
                          type="file"
                          accept=".json,.csv,.txt"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const ext = f.name.split('.').pop()?.toLowerCase();
                            if (ext === 'json' || ext === 'csv' || ext === 'txt') setTextFormat(ext);
                            const r = new FileReader();
                            r.onload = () => setRawDataText(String(r.result || ''));
                            r.readAsText(f);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <textarea
                    rows={5}
                    value={rawDataText}
                    onChange={(e) => setRawDataText(e.target.value)}
                    placeholder={`粘贴 ${textFormat.toUpperCase()} 格式战绩数据，或点击上方「一键填入示例」...`}
                    className="w-full p-3 rounded-xl bg-[#0F1923] border border-[#2D353C] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#00E5FF]"
                  />

                  {parseError && (
                    <div className="p-3 rounded-xl bg-[#FF4655]/15 border border-[#FF4655] text-xs text-red-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-[#FF4655] shrink-0 mt-0.5" />
                      <span>{parseError}</span>
                    </div>
                  )}

                  <button
                    onClick={handleParseTextPreview}
                    className="px-5 py-2.5 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-black"
                  >
                    校验格式并生成解析预览
                  </button>
                </div>
              )}

              {/* STEP 1 -> 2: PARSED SUMMARY PREVIEW & CONFIRM */}
              {parsedPreview && (
                <div className="p-4 rounded-xl bg-[#00E5FF]/10 border border-[#00E5FF]/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs sm:text-sm font-extrabold text-[#00E5FF]">
                      ✅ 解析摘要预览（确认后开始 7 维深度诊断）
                    </div>
                    <span className="text-[11px] text-slate-300">来源：{parsedPreview.sourceLabel}</span>
                  </div>
                  <p className="text-xs text-slate-200">{parsedPreview.summary}</p>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={diagnosing}
                      onClick={runConfirmedDiagnosis}
                      className="px-4 py-2 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#0F1923] text-xs font-black flex items-center gap-1.5"
                    >
                      {diagnosing ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" /> 正在比对 {RANK_META[state.rank].label} 标准...
                        </>
                      ) : (
                        <>确认开始智能诊断 →</>
                      )}
                    </button>
                    <button
                      onClick={() => setParsedPreview(null)}
                      className="px-3 py-2 rounded-xl bg-[#1F2326] text-slate-300 text-xs border border-[#2D353C]"
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}

              {/* 7-DIMENSION DEEP DIAGNOSIS REPORT CARD */}
              {activeReport && (
                <div className="rounded-2xl bg-[#0F1923] border border-[#2D353C] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#25303A] pb-3">
                    <div>
                      <div className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                        <span>7 维深度诊断报告</span>
                        <span className="text-xs px-2 py-0.5 rounded bg-[#1F2326] text-[#00E5FF] border border-[#2D353C]">
                          {AGENT_META[activeReport.agent].name} · {RANK_META[activeReport.rank].label}标准
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        来源：{activeReport.sourceLabel} · {activeReport.createdAt} · 已自动同步至每日总结与 JSON 备份
                      </div>
                    </div>
                    <div className="px-4 py-2 rounded-xl bg-[#1F2326] border border-[#2D353C] text-center">
                      <div className="text-[10px] text-slate-400">综合战力分</div>
                      <div className={`text-2xl font-black leading-none mt-0.5 ${activeReport.overallScore >= 80 ? 'text-emerald-400' : activeReport.overallScore >= 65 ? 'text-amber-400' : 'text-[#FF4655]'}`}>
                        {activeReport.overallScore}
                      </div>
                    </div>
                  </div>

                  {/* 7-Dimension Delta Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {activeReport.dimensions.map((d) => (
                      <div
                        key={d.id}
                        className={`p-2.5 rounded-xl border text-center space-y-1 ${
                          d.passed
                            ? 'bg-emerald-500/10 border-emerald-500/30'
                            : d.severity === 'high'
                            ? 'bg-[#FF4655]/15 border-[#FF4655]/60'
                            : d.severity === 'medium'
                            ? 'bg-amber-500/15 border-amber-500/50'
                            : 'bg-sky-500/15 border-sky-500/40'
                        }`}
                      >
                        <div className="text-[11px] text-slate-300 font-semibold truncate">{d.label}</div>
                        <div className="text-base font-black text-white">
                          {d.actual}
                          <span className="text-[10px] font-normal text-slate-400 ml-0.5">{d.unit}</span>
                        </div>
                        <div
                          className={`text-[10px] font-bold ${
                            d.passed
                              ? 'text-emerald-300'
                              : d.severity === 'high'
                              ? 'text-[#FF4655]'
                              : d.severity === 'medium'
                              ? 'text-amber-300'
                              : 'text-sky-300'
                          }`}
                        >
                          {d.deltaText}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Prioritized Issue List: High (Red) -> Medium (Yellow) -> Low (Blue) */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-extrabold text-slate-300">
                      短板优先级清单（点击推荐练习直接跳 Tab 4 展开教学视频）
                    </div>
                    {activeReport.issues.length === 0 ? (
                      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-200 font-bold">
                        🎉 7 项维度全部达到 {RANK_META[activeReport.rank].label} 标准！建议把顶栏段位调高一档挑战更高门槛！
                      </div>
                    ) : (
                      activeReport.issues.map((iss) => {
                        const drillObj = HERO_DRILLS.find((h) => h.id === iss.recommendedDrillId);
                        const sevBadge =
                          iss.severity === 'high'
                            ? { label: '高危', cls: 'bg-[#FF4655] text-white', border: 'border-[#FF4655]/50' }
                            : iss.severity === 'medium'
                            ? { label: '中危', cls: 'bg-amber-400 text-[#0F1923]', border: 'border-amber-500/50' }
                            : { label: '轻度', cls: 'bg-sky-400 text-[#0F1923]', border: 'border-sky-500/50' };

                        return (
                          <div
                            key={iss.id}
                            className={`p-3.5 rounded-xl bg-[#1F2326] border ${sevBadge.border} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
                          >
                            <div className="space-y-1 text-xs">
                              <div className="flex items-center gap-2">
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-black ${sevBadge.cls}`}>
                                  {sevBadge.label}
                                </span>
                                <span className="font-extrabold text-white text-sm">{iss.label}</span>
                                <span className="text-[#FF4655] font-bold">{iss.deltaText}</span>
                              </div>
                              <div className="text-slate-300">
                                <strong className="text-slate-400">原因：</strong>
                                {iss.cause}
                              </div>
                              <div className="text-[#00E5FF]">
                                <strong>改法：</strong>
                                {iss.fix}
                              </div>
                            </div>
                            <button
                              onClick={() => jumpToDrillCard(iss.recommendedDrillId, iss.recommendedAgent)}
                              className="shrink-0 px-3.5 py-2 rounded-xl bg-[#00E5FF]/15 hover:bg-[#00E5FF] text-[#00E5FF] hover:text-[#0F1923] border border-[#00E5FF]/50 text-xs font-black flex items-center gap-1.5 transition-all"
                            >
                              <span>去练：{drillObj?.title.slice(0, 10) || '专项训练'}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* 7-DIMENSION HERO × RANK VERIFICATION CHECKLIST */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-[#FF4655]" />
                  <span>7 大维度实战验收清单（{AGENT_META[state.agent].name} × {RANK_META[state.rank].label}）</span>
                </h2>
                <span className="text-xs text-slate-400">
                  已自检：{VERIFICATION_ITEMS[state.agent].filter((i) => state.checklistStatus[`${state.agent}-${i.id}`]).length}/7
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {VERIFICATION_ITEMS[state.agent].map((item, idx) => {
                  const statusKey = `${state.agent}-${item.id}`;
                  const status = state.checklistStatus[statusKey] || null;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl bg-[#1F2326] border p-4 space-y-3 transition-all ${
                        status === 'pass'
                          ? 'border-emerald-500/60'
                          : status === 'fail'
                          ? 'border-[#FF4655]/70'
                          : 'border-[#2D353C]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded bg-[#0F1923] text-[#00E5FF] text-xs font-black flex items-center justify-center">
                              {idx + 1}
                            </span>
                            <h3 className="text-sm font-black text-white">{item.title}</h3>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">
                            <strong className="text-slate-400">目标：</strong>
                            {item.goal}
                          </p>
                        </div>

                        {/* Self-Check Buttons */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                checklistStatus: {
                                  ...prev.checklistStatus,
                                  [statusKey]: status === 'pass' ? null : 'pass',
                                },
                              }))
                            }
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                              status === 'pass'
                                ? 'bg-emerald-500 text-[#0F1923] border-emerald-400'
                                : 'bg-[#0F1923] text-slate-300 border-[#2D353C] hover:border-emerald-500'
                            }`}
                          >
                            ✅ 做到了
                          </button>
                          <button
                            onClick={() =>
                              setState((prev) => ({
                                ...prev,
                                checklistStatus: {
                                  ...prev.checklistStatus,
                                  [statusKey]: status === 'fail' ? null : 'fail',
                                },
                              }))
                            }
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                              status === 'fail'
                                ? 'bg-[#FF4655] text-white border-[#FF4655]'
                                : 'bg-[#0F1923] text-slate-300 border-[#2D353C] hover:border-[#FF4655]'
                            }`}
                          >
                            ❌ 翻车了
                          </button>
                        </div>
                      </div>

                      {/* Steps */}
                      <ul className="space-y-1 text-xs text-slate-300 bg-[#141C24] p-2.5 rounded-xl border border-[#25303A]">
                        {item.steps.map((st, sIdx) => (
                          <li key={sIdx} className="flex items-start gap-1.5">
                            <span className="text-[#00E5FF] font-bold">•</span>
                            <span>{st}</span>
                          </li>
                        ))}
                      </ul>

                      {/* 3-Tier Rank Benchmark Comparison */}
                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        {(['gold', 'platinum', 'diamond'] as Rank[]).map((r) => (
                          <div
                            key={r}
                            className={`p-1.5 rounded-lg border text-center ${
                              state.rank === r
                                ? `${RANK_META[r].bg} ${RANK_META[r].border} ${RANK_META[r].color} font-bold`
                                : 'bg-[#141C24] border-[#25303A] text-slate-500'
                            }`}
                          >
                            <div>{RANK_META[r].label}</div>
                            <div className="truncate mt-0.5">{item.standards[r]}</div>
                          </div>
                        ))}
                      </div>

                      {/* Wrong vs Right + Fail Point */}
                      <div className="space-y-1.5 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="p-2 rounded-lg bg-[#FF4655]/10 border border-[#FF4655]/30 text-red-200">
                            <span className="font-bold">❌ 错例：</span>
                            {item.wrongExample}
                          </div>
                          <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-200">
                            <span className="font-bold">✅ 正解：</span>
                            {item.rightExample}
                          </div>
                        </div>
                        <div className="text-slate-400">
                          <strong className="text-amber-400">常见翻车点：</strong>
                          {item.failPoint}
                        </div>
                      </div>

                      {/* Highlighted Rescue Mantra */}
                      <div className="px-3 py-2 rounded-xl bg-[#00E5FF]/10 border-l-4 border-[#00E5FF] text-xs font-extrabold text-white">
                        现场自救口诀：<span className="text-[#00E5FF]">{item.rescueMantra}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* PHASED REPLAY REVIEW GUIDE + 30s POST-MATCH ARCHIVE */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Phased Replay Review Guide */}
              <section className="lg:col-span-6 rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-black text-white flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#00E5FF]" />
                    分阶段回放复盘指南
                  </h3>
                  <span className="text-xs text-slate-400">
                    {AGENT_META[state.agent].name} · {RANK_META[state.rank].label}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-1.5 bg-[#0F1923] p-1 rounded-xl border border-[#2D353C]">
                  {(['early', 'mid', 'late'] as const).map((ph) => (
                    <button
                      key={ph}
                      onClick={() => setReplayPhase(ph)}
                      className={`py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                        replayPhase === ph
                          ? 'bg-[#FF4655] text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <div>{REPLAY_GUIDE[state.agent][ph].title}</div>
                      <div className="text-[10px] opacity-80">{REPLAY_GUIDE[state.agent][ph].time}</div>
                    </button>
                  ))}
                </div>

                {(() => {
                  const g = REPLAY_GUIDE[state.agent][replayPhase];
                  return (
                    <div className="space-y-3">
                      <div className="space-y-2">
                        {g.points[state.rank].map((pt, i) => (
                          <div key={i} className="p-3 rounded-xl bg-[#141C24] border border-[#25303A] text-xs sm:text-sm text-slate-200 flex items-start gap-2">
                            <span className="text-[#00E5FF] font-black">{i + 1}.</span>
                            <span>{pt}</span>
                          </div>
                        ))}
                      </div>
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 font-bold">
                        当前段位合格线：{g.passLine[state.rank]}
                      </div>
                    </div>
                  );
                })()}
              </section>

              {/* Post-Match 30s Review Archive Card */}
              <section className="lg:col-span-6 rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4 sm:p-5 space-y-3.5">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#FF4655]" />
                  赛后 30 秒复盘档案卡
                </h3>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">地图</label>
                    <select
                      value={reviewMap}
                      onChange={(e) => setReviewMap(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C] text-xs text-white"
                    >
                      {MAPS_LIST.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">我方比分</label>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={reviewMyScore}
                      onChange={(e) => setReviewMyScore(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C] text-xs text-white font-bold"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">敌方比分</label>
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={reviewEnemyScore}
                      onChange={(e) => setReviewEnemyScore(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C] text-xs text-white font-bold"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-slate-400 block mb-1.5">本场主要死因标签（可多选）</label>
                  <div className="flex flex-wrap gap-1.5">
                    {DEATH_TAGS.map((tag) => {
                      const selected = reviewDeathTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          onClick={() =>
                            setReviewDeathTags((prev) =>
                              selected ? prev.filter((t) => t !== tag) : [...prev, tag]
                            )
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all ${
                            selected
                              ? 'bg-[#FF4655]/20 text-[#FF4655] border-[#FF4655]'
                              : 'bg-[#0F1923] text-slate-400 border-[#2D353C] hover:text-slate-200'
                          }`}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={reviewOneFix}
                    onChange={(e) => setReviewOneFix(e.target.value)}
                    placeholder="下局唯一只改这一件事（如：见人绝不秒蹲）"
                    className="flex-1 px-3 py-2 rounded-xl bg-[#0F1923] border border-[#2D353C] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
                  />
                  <button
                    onClick={handleSaveReviewArchive}
                    className="px-4 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-white text-xs font-black shrink-0"
                  >
                    保存结论卡
                  </button>
                </div>

                {/* Saved Review Conclusion Cards */}
                {state.reviewArchives.length > 0 && (
                  <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                    {state.reviewArchives.map((rev) => (
                      <div key={rev.id} className="p-2.5 rounded-xl bg-[#141C24] border border-[#25303A] text-xs space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">
                            {rev.map} ({rev.myScore}:{rev.enemyScore}) · {AGENT_META[rev.agent].name}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] text-slate-400">{rev.date}</span>
                            <button
                              onClick={() =>
                                setState((prev) => ({
                                  ...prev,
                                  reviewArchives: prev.reviewArchives.filter((r) => r.id !== rev.id),
                                }))
                              }
                              className="text-slate-500 hover:text-[#FF4655]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-400">死因：{rev.deathTags.join(' / ')}</div>
                        <div className="text-[#00E5FF] font-semibold">下局只改：{rev.oneThingToFix}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* MANUAL 9-METRIC ENTRY + RECHARTS GROWTH TREND CHART */}
            <section className="rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-[#00E5FF]" />
                  手填 9 项排位战绩验收 & 成长趋势折线图
                </h3>
                <span className="text-xs text-slate-400">追踪 ACS、爆头率与反应速度走势</span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* 9-Metric Manual Form */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { k: 'acs' as const, label: 'ACS 场均战斗分' },
                      { k: 'kd' as const, label: 'K/D 比', step: 0.05 },
                      { k: 'hsRate' as const, label: '爆头率 %', step: 0.5 },
                      { k: 'adr' as const, label: 'ADR 场均伤害' },
                      { k: 'firstBloods' as const, label: '首杀数' },
                      { k: 'firstDeaths' as const, label: '首死数' },
                      { k: 'reactionMs' as const, label: '反应 ms' },
                      { k: 'clutchRate' as const, label: '残局胜率 %' },
                      { k: 'econRating' as const, label: '经济评分' },
                    ].map((f) => (
                      <div key={f.k}>
                        <label className="text-[11px] text-slate-400 block mb-0.5 truncate">{f.label}</label>
                        <input
                          type="number"
                          step={f.step || 1}
                          value={manualForm[f.k]}
                          onChange={(e) =>
                            setManualForm((prev) => ({ ...prev, [f.k]: Number(e.target.value) }))
                          }
                          className="w-full px-2 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C] text-xs font-bold text-white"
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    onClick={handleManualDiagnoseAndLog}
                    className="w-full py-2.5 rounded-xl bg-[#00E5FF] hover:brightness-110 text-[#0F1923] text-xs font-black"
                  >
                    一键验收诊断 + 写入趋势图
                  </button>
                </div>

                {/* Recharts Line Chart in Fixed-Height Container */}
                <div className="lg:col-span-7 rounded-xl bg-[#0F1923] border border-[#2D353C] p-3">
                  <div className="relative h-72 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={state.manualMatches} margin={{ top: 10, right: 16, left: -12, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                        <XAxis dataKey="label" stroke="#94A3B8" fontSize={11} />
                        <YAxis stroke="#94A3B8" fontSize={11} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#1F2326',
                            borderColor: '#2D353C',
                            borderRadius: '10px',
                            fontSize: '12px',
                            color: '#F8FAFC',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Line type="monotone" dataKey="acs" name="ACS" stroke="#FF4655" strokeWidth={2.5} dot={{ r: 3.5 }} />
                        <Line type="monotone" dataKey="hsRate" name="爆头率(%)" stroke="#00E5FF" strokeWidth={2.5} dot={{ r: 3.5 }} />
                        <Line type="monotone" dataKey="econRating" name="经济评分" stroke="#FBBF24" strokeWidth={2} dot={{ r: 3 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ====================================================================
            TAB 4: 英雄专项训练（捷风 & 尚勃勒，各 6 项分三档）
        ==================================================================== */}
        {activeTab === 'heroes' && (
          <div className="space-y-5">
            {/* Hero Selector Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#1F2326] border border-[#2D353C] p-4">
              <div className="flex items-center gap-2">
                {(['jett', 'chamber'] as Agent[]).map((ag) => {
                  const active = heroTabAgent === ag;
                  return (
                    <button
                      key={ag}
                      onClick={() => setHeroTabAgent(ag)}
                      className={`px-4 py-2 rounded-xl border text-sm font-black flex items-center gap-2 transition-all ${
                        active
                          ? ag === 'jett'
                            ? 'bg-[#00E5FF]/20 text-[#00E5FF] border-[#00E5FF]'
                            : 'bg-amber-500/20 text-amber-400 border-amber-400'
                          : 'bg-[#0F1923] text-slate-400 border-[#2D353C] hover:text-white'
                      }`}
                    >
                      {ag === 'jett' ? <Zap className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                      <span>{AGENT_META[ag].name} ({AGENT_META[ag].en})</span>
                    </button>
                  );
                })}
              </div>
              <div className="text-xs text-slate-400">
                共 6 项专项（入门 2 · 进阶 2 · 高阶 2）· 支持自定义 B 站宝藏 BV 号
              </div>
            </div>

            {/* 3 Tiers: 入门 / 进阶 / 高阶 */}
            {(['入门', '进阶', '高阶'] as DrillTier[]).map((tier) => {
              const drills = HERO_DRILLS.filter((d) => d.agent === heroTabAgent && d.tier === tier);
              const tierBadge =
                tier === '入门'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  : tier === '进阶'
                  ? 'bg-[#00E5FF]/15 text-[#00E5FF] border-[#00E5FF]/40'
                  : 'bg-[#FF4655]/15 text-[#FF4655] border-[#FF4655]/40';

              return (
                <div key={tier} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-black ${tierBadge}`}>
                      {tier}专项
                    </span>
                    <span className="text-xs text-slate-400">
                      {tier === '入门' ? '先打牢基本功与保命肌肉记忆' : tier === '进阶' ? '拉扯提速、信息联动与反制' : '高分段控场经济与残局收割'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {drills.map((drill) => {
                      const activeBv = state.customDrillBvs[drill.id] || drill.defaultBv;
                      const isExpanded = Boolean(expandedDrillVideos[drill.id]);
                      const isHighlighted = highlightedDrillId === drill.id;
                      const rec = state.drillRecords[drill.id];

                      return (
                        <div
                          key={drill.id}
                          ref={(el) => {
                            drillRefs.current[drill.id] = el;
                          }}
                          className={`rounded-2xl bg-[#1F2326] border p-4 space-y-3.5 transition-all ${
                            isHighlighted
                              ? 'border-[#00E5FF] ring-2 ring-[#00E5FF]/50 shadow-xl shadow-[#00E5FF]/20'
                              : 'border-[#2D353C]'
                          }`}
                        >
                          {/* Header */}
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="text-base font-black text-white">{drill.title}</h3>
                                {isHighlighted && (
                                  <span className="px-2 py-0.5 rounded bg-[#00E5FF] text-[#0F1923] text-[10px] font-black">
                                    诊断推荐
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-slate-400 mt-0.5">
                                {rec ? `已打卡 ${rec.count} 次 · 最近 ${rec.lastDone}` : '暂未打卡 · 点击右侧记录'}
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                const today = new Date().toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' });
                                setState((prev) => ({
                                  ...prev,
                                  drillRecords: {
                                    ...prev.drillRecords,
                                    [drill.id]: {
                                      count: (prev.drillRecords[drill.id]?.count || 0) + 1,
                                      lastDone: today,
                                    },
                                  },
                                }));
                                showToast(`已完成「${drill.title}」打卡 +1！`);
                              }}
                              className="shrink-0 px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-[#0F1923] border border-emerald-500/40 text-xs font-black transition-all"
                            >
                              打卡 +1
                            </button>
                          </div>

                          {/* Highlighted Mantra Banner */}
                          <div className="px-3.5 py-2.5 rounded-xl bg-[#FF4655]/12 border-l-4 border-[#FF4655] text-xs sm:text-sm font-extrabold text-white">
                            实战口诀：<span className="text-[#00E5FF]">{drill.mantra}</span>
                          </div>

                          {/* What / How short bullets */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                            <div className="p-3 rounded-xl bg-[#141C24] border border-[#25303A] space-y-1">
                              <div className="font-bold text-[#00E5FF]">练什么</div>
                              {drill.what.map((w, i) => (
                                <p key={i} className="text-slate-300 leading-relaxed">• {w}</p>
                              ))}
                            </div>
                            <div className="p-3 rounded-xl bg-[#141C24] border border-[#25303A] space-y-1">
                              <div className="font-bold text-amber-400">怎么练</div>
                              {drill.how.map((h, i) => (
                                <p key={i} className="text-slate-300 leading-relaxed">{i + 1}. {h}</p>
                              ))}
                            </div>
                          </div>

                          {/* Video Controls + Swap BV */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() =>
                                  setExpandedDrillVideos((prev) => ({
                                    ...prev,
                                    [drill.id]: !isExpanded,
                                  }))
                                }
                                className="px-3 py-1.5 rounded-xl bg-[#0F1923] hover:bg-[#16222E] border border-[#2D353C] text-xs font-bold text-white flex items-center gap-1.5"
                              >
                                <Play className="w-3.5 h-3.5 text-[#FF4655]" />
                                {isExpanded ? '收起教学视频' : '展开教学视频'}
                              </button>
                              <button
                                onClick={() => {
                                  setEditingDrillId(editingDrillId === drill.id ? null : drill.id);
                                  setDrillBvInput(activeBv);
                                }}
                                className="px-2.5 py-1.5 rounded-xl bg-[#0F1923] hover:bg-[#16222E] border border-[#2D353C] text-[11px] font-semibold text-slate-300 flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3 text-[#00E5FF]" />
                                换个 BV 号
                              </button>
                            </div>
                            <a
                              href={
                                state.videoSource === 'bilibili'
                                  ? `https://www.bilibili.com/video/${activeBv}/`
                                  : `https://www.youtube.com/watch?v=${drill.ytId}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[11px] text-[#00E5FF] hover:underline flex items-center gap-1"
                            >
                              {state.videoSource === 'bilibili' ? activeBv : 'YouTube'} <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>

                          {/* Custom BV Input Box */}
                          {editingDrillId === drill.id && (
                            <div className="p-2.5 rounded-xl bg-[#0F1923] border border-[#00E5FF]/40 flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                value={drillBvInput}
                                onChange={(e) => setDrillBvInput(e.target.value)}
                                placeholder="粘贴你的 B 站宝藏视频链接或 BV 号"
                                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-[#1F2326] border border-[#2D353C] text-xs text-white focus:outline-none focus:border-[#00E5FF]"
                              />
                              <button
                                onClick={() => {
                                  const bv = extractBvId(drillBvInput);
                                  if (!bv) {
                                    showToast('请粘贴包含有效 BV 号的内容（如 BV1wx421m7ap）', 'error');
                                    return;
                                  }
                                  setState((prev) => ({
                                    ...prev,
                                    customDrillBvs: { ...prev.customDrillBvs, [drill.id]: bv },
                                  }));
                                  setEditingDrillId(null);
                                  setExpandedDrillVideos((prev) => ({ ...prev, [drill.id]: true }));
                                  showToast(`已替换「${drill.title}」为自定义视频 ${bv}`);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-[#00E5FF] text-[#0F1923] text-xs font-black"
                              >
                                确认替换
                              </button>
                            </div>
                          )}

                          {/* Lazy-Loaded Video Iframe */}
                          {isExpanded && (
                            <div className="aspect-video rounded-xl overflow-hidden bg-[#0B1219] border border-[#2D353C]">
                              <iframe
                                src={
                                  state.videoSource === 'bilibili'
                                    ? `https://player.bilibili.com/player.html?bvid=${activeBv}&page=1&high_quality=1&danmaku=0`
                                    : `https://www.youtube.com/embed/${drill.ytId}`
                                }
                                className="w-full h-full border-0"
                                allowFullScreen
                                title={drill.title}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* ====================================================================
          IN-PAGE MODALS (NO window.alert / window.confirm)
      ==================================================================== */}

      {/* 1. Reset Confirmation Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-[#1F2326] border border-[#FF4655]/60 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#FF4655]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-black text-white">确认重置全部进度？</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              将清空 10 天打卡、错题本、诊断报告、复盘档案和自定义 BV 号。建议先点顶栏「导出 JSON」留一份备份。
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowResetModal(false)}
                className="px-4 py-2 rounded-xl bg-[#0F1923] border border-[#2D353C] text-xs font-bold text-slate-300"
              >
                取消
              </button>
              <button
                onClick={handleResetAll}
                className="px-4 py-2 rounded-xl bg-[#FF4655] hover:bg-[#e53d4b] text-xs font-black text-white"
              >
                确认清空
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Import Progress JSON Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-[#1F2326] border border-[#00E5FF]/50 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Upload className="w-4 h-4 text-[#00E5FF]" />
                导入进度 JSON 备份
              </h3>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              导入时会严格校验 JSON 结构与字段合法性；若格式报错将给出明确原因，绝不覆盖你现有数据。
            </p>

            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F1923] border border-[#2D353C] text-xs font-semibold text-[#00E5FF] cursor-pointer">
              <FileText className="w-3.5 h-3.5" /> 选择本地 .json 备份文件
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleImportFile(e.target.files[0])}
              />
            </label>

            <textarea
              rows={6}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError(null);
              }}
              placeholder="或直接把导出的 JSON 文本粘贴到这里..."
              className="w-full p-3 rounded-xl bg-[#0F1923] border border-[#2D353C] text-xs font-mono text-slate-100 focus:outline-none focus:border-[#00E5FF]"
            />

            {importError && (
              <div className="p-3 rounded-xl bg-[#FF4655]/15 border border-[#FF4655] text-xs text-red-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-[#FF4655] shrink-0 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-xl bg-[#0F1923] border border-[#2D353C] text-xs font-bold text-slate-300"
              >
                取消
              </button>
              <button
                onClick={handleConfirmImport}
                className="px-4 py-2 rounded-xl bg-[#00E5FF] text-[#0F1923] text-xs font-black"
              >
                校验并导入恢复
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Fullscreen Image Lightbox Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
        >
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-5 right-5 p-2 rounded-full bg-[#1F2326] text-white border border-[#2D353C]"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="战绩原图全屏放大"
            className="max-w-full max-h-[90vh] object-contain rounded-xl border border-[#2D353C] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
