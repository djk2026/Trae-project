/**
 * 财经新闻抓取服务
 *
 * 数据源：
 *  1. 新浪财经 roll API — A股头条新闻（按行业关键词精准匹配）
 *  2. 东方财富 7x24 快讯 API — A股实时市场快讯
 *
 * 策略：双源抓取 → 合并去重 → 过滤海外/板块无关新闻 → 注入 AI
 */

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 8000;

interface NewsItem {
  title: string;
  intro?: string;
  time?: string;
  source?: string;
}

interface SinaNewsItem {
  title: string;
  intro?: string;
  ctime?: string;
}

interface SinaApiResponse {
  result?: { status?: { code: number }; data?: SinaNewsItem[] };
  data?: SinaNewsItem[];
}

let newsCache: { timestamp: number; items: NewsItem[] } | null = null;
let fetchPromise: Promise<NewsItem[]> | null = null;

// ──────── 行业 → 搜索关键词映射 ────────
const INDUSTRY_KEYWORDS: Record<string, string[]> = {
  "金融": ["银行", "券商", "保险", "金融", "非银", "证券", "央行", "降息", "LPR"],
  "科技": ["半导体", "芯片", "AI", "人工智能", "科创", "5G", "软件", "算力", "机器人"],
  "医药": ["医药", "医疗", "创新药", "生物医药", "中药", "疫苗", "医疗器械", "集采"],
  "新能源": ["新能源", "光伏", "风电", "储能", "电池", "锂电", "充电桩", "氢能"],
  "军工": ["军工", "国防", "航空", "航天", "军民融合", "船舶"],
  "消费": ["消费", "食品", "白酒", "家电", "汽车", "零售", "免税", "餐饮"],
  "周期资源": ["有色", "钢铁", "煤炭", "化工", "稀土", "黄金", "铜", "铝", "原油"],
  "房地产基建": ["地产", "房地产", "基建", "建筑", "水泥", "建材"],
  "农业": ["农业", "畜牧", "养殖", "粮食", "种业", "生猪", "猪肉", "鸡蛋", "鸡肉", "玉米", "大豆", "小麦", "水稻", "棉花", "白糖", "棕榈油", "豆粕", "菜粕", "饲料", "农药", "化肥", "农机", "土地", "农垦", "水产", "渔业", "乳业", "奶业"],
  "交通运输": ["交通", "物流", "航运", "港口", "铁路", "高速"],
  "红利": ["红利", "高股息", "分红", "股息"],
  "传媒": ["传媒", "游戏", "影视", "动漫", "广告"],
  "大盘蓝筹": ["沪深300", "上证50", "蓝筹", "权重", "北向资金", "外资"],
  "中盘": ["中证500", "中盘"],
  "小盘": ["中证1000", "中证2000", "小盘"],
};

function getIndustryKeywords(industries: string[]): string[] {
  const kwSet = new Set<string>();
  for (const ind of industries) {
    const kws = INDUSTRY_KEYWORDS[ind];
    if (kws) kws.forEach(k => kwSet.add(k));
  }
  return [...kwSet];
}

// ──────── 上下文物化加权打分 ────────

/** 从 ETF 名称或跟踪指数名称中提取有意义的搜索词 */
function extractTerms(text: string): string[] {
  if (!text) return [];
  const cleaned = text
    .replace(/ETF/gi, "")
    .replace(/指数/g, "")
    .replace(/产品/g, "")
    .replace(/与/g, "")
    .replace(/设备/g, "")
    .trim();
  // 按中文语义切分：2字及以上的连续汉字，或英文/数字词
  const parts = cleaned.split(/[（(）)/·\-_]/).filter(Boolean);
  const terms: string[] = [];
  for (const part of parts) {
    const words = part.match(/[\u4e00-\u9fa5]{2,}|[A-Za-z0-9]{2,}/g) || [];
    terms.push(...words);
  }
  return [...new Set(terms)]; // 去重
}

/**
 * 上下文加权打分：
 *  - 跟踪指数名匹配：每个词 2 分
 *  - 基金名关键词匹配：每个词 2 分
 *  - 行业关键词匹配：每个词 1 分
 *  - 低于 2 分的新闻视为不相关
 */
function matchContextualScore(
  item: NewsItem,
  fundName: string,
  trackingIndex: string,
  industryKeywords: string[],
): number {
  const text = item.title + (item.intro || "");
  let score = 0;

  const fundTerms = extractTerms(fundName);
  const indexTerms = extractTerms(trackingIndex);

  for (const term of fundTerms) {
    if (text.includes(term)) score += 2;
  }
  for (const term of indexTerms) {
    if (text.includes(term)) score += 2;
  }
  for (const kw of industryKeywords) {
    if (text.includes(kw)) score += 1;
  }

  return score;
}

// ──────── 海外新闻过滤 ────────
const NON_A_SHARE_PATTERNS = [
  /SpaceX/i, /特斯拉(?!.*A股)/i, /英伟达/i, /OpenAI/i,
  /美股/, /纳指/, /标普/, /道指/,
  /日经/, /韩国(?!.*芯片)/, /欧洲(?!.*央行)/, /德国/, /法国/,
  /比特币/, /加密货币/, /以太坊/,
  /木头姐/, /美债/, /美联储/, /美元/,
];

function isAShareRelevant(item: NewsItem): boolean {
  for (const p of NON_A_SHARE_PATTERNS) {
    if (p.test(item.title)) return false;
  }
  return true;
}

function matchIndustryScore(item: NewsItem, keywords: string[]): number {
  const text = item.title + (item.intro || "");
  let score = 0;
  for (const kw of keywords) {
    if (text.includes(kw)) score += 1;
  }
  return score;
}

// ──────── 新浪财经 roll API ────────
const SINA_LIDS = ["2516", "2509"];

async function fetchSinaLid(lid: string, num: number): Promise<NewsItem[]> {
  const url = `https://feed.mix.sina.com.cn/api/roll/get?pageid=153&lid=${lid}&num=${num}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Accept": "application/json",
        "Referer": "https://finance.sina.com.cn/",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn(`[NewsService] Sina lid=${lid} returned ${response.status}`);
      return [];
    }

    const data = await response.json() as SinaApiResponse;
    const items = data?.result?.data || data?.data;
    if (!Array.isArray(items) || items.length === 0) return [];

    const now = Date.now() / 1000;
    const twoDaysAgo = now - 2 * 24 * 3600;

    return items
      .filter((item) => {
        if (!item.title || item.title.length < 5) return false;
        if (item.ctime) {
          const ts = parseInt(item.ctime, 10);
          if (!isNaN(ts) && ts < twoDaysAgo) return false;
        }
        return true;
      })
      .map((item) => ({
        title: item.title,
        intro: item.intro ? unescapeIntro(item.intro) : undefined,
        time: item.ctime
          ? new Date(parseInt(item.ctime, 10) * 1000).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
          : undefined,
        source: "新浪财经",
      }))
      .slice(0, num);
  } catch (err) {
    console.warn(`[NewsService] Sina lid=${lid} failed:`, (err as Error).message);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

async function fetchFromSina(): Promise<NewsItem[]> {
  const allItems: NewsItem[] = [];
  const seen = new Set<string>();

  for (const lid of SINA_LIDS) {
    try {
      const items = await fetchSinaLid(lid, 15);
      for (const item of items) {
        if (!seen.has(item.title)) {
          seen.add(item.title);
          allItems.push(item);
        }
      }
    } catch { /* skip */ }
  }

  return allItems;
}

// ──────── 东方财富 7x24 快讯 ────────

async function fetchFromEastMoneyFlash(): Promise<NewsItem[]> {
  const url = "https://push2ex.eastmoney.com/getAllStockInfo?pagesize=30&pageindex=1&type=8201";
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://www.eastmoney.com/",
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) return [];

    const text = await response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return [];

    const data = JSON.parse(jsonMatch[0]);
    const items: Array<{ title?: string; summary?: string; ctime?: number }> =
      data?.Data?.List || data?.data?.list || [];

    return items
      .filter((item) => item.title && item.title.length >= 5)
      .map((item) => ({
        title: item.title!,
        intro: item.summary,
        time: item.ctime
          ? new Date(item.ctime * 1000).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })
          : undefined,
        source: "东方财富快讯",
      }))
      .slice(0, 30);
  } catch (err) {
    console.warn(`[NewsService] EastMoney flash failed:`, (err as Error).message);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

// ──────── 东方财富 公告（补充源） ────────

async function fetchFromEastMoneyAnnounce(): Promise<NewsItem[]> {
  const url = "https://np-anotice-stock.eastmoney.com/api/security/ann?page_size=30&page_index=1&ann_type=SHA&client_source=web";
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://www.eastmoney.com/",
      },
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) return [];

    const data = await response.json() as {
      data?: { list?: Array<{ title_ch?: string; notices_date?: string }> };
    };
    const list = data?.data?.list || [];
    return list
      .filter((item) => (item.title_ch || "").length >= 5)
      .map((item) => ({
        title: item.title_ch || "",
        time: item.notices_date || undefined,
        source: "东方财富公告",
      }));
  } catch (err) {
    console.warn(`[NewsService] EastMoney announce failed:`, (err as Error).message);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

// ──────── 聚合抓取 ────────

async function fetchAllNews(): Promise<NewsItem[]> {
  const results = await Promise.allSettled([
    fetchFromSina(),
    fetchFromEastMoneyFlash(),
    fetchFromEastMoneyAnnounce(),
  ]);

  const allItems: NewsItem[] = [];
  const seen = new Set<string>();

  for (const result of results) {
    if (result.status === "fulfilled") {
      for (const item of result.value) {
        const key = item.title.substring(0, 40);
        if (!seen.has(key)) {
          seen.add(key);
          allItems.push(item);
        }
      }
    }
  }

  const filtered = allItems.filter(isAShareRelevant);
  const sample = filtered.slice(0, 5).map((i) => i.title.substring(0, 40)).join(" | ");
  console.log(`[NewsService] Fetched ${allItems.length} raw → ${filtered.length} A-share news (sample: ${sample}...)`);
  return filtered;
}

function formatNewsForPrompt(items: NewsItem[]): string {
  if (items.length === 0) return "";

  return items.map((item, index) => {
    const timeStr = item.time ? `[${item.time}] ` : "";
    const introStr = item.intro ? ` — ${item.intro}` : "";
    return `${index + 1}. ${timeStr}${item.title}${introStr}`;
  }).join("\n");
}

function unescapeIntro(text: string): string {
  return text
    .replace(/\\u([\da-fA-F]{4})/g, (_m: string, hex: string) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\\//g, "/");
}

/**
 * 为单个基金获取带加权过滤的相关新闻（用于基金详情页）
 * 基金名/跟踪指数名匹配 = 2分 | 行业关键词匹配 = 1分 | 低于 2 分过滤
 */
export async function getFilteredNewsForFund(
  fundName: string,
  trackingIndex: string,
  industry: string,
  limit: number = 5,
): Promise<NewsItem[]> {
  const now = Date.now();

  // 确保新闻已抓取
  if (!newsCache || (now - newsCache.timestamp) >= CACHE_TTL_MS) {
    if (!fetchPromise) {
      fetchPromise = fetchAllNews();
    }
    try {
      const items = await fetchPromise;
      newsCache = { timestamp: now, items };
    } catch {
      return [];
    } finally {
      fetchPromise = null;
    }
  }

  const keywords = getIndustryKeywords([industry]);
  const scored = newsCache.items
    .filter(isAShareRelevant)
    .map((item) => ({ item, score: matchContextualScore(item, fundName, trackingIndex, keywords) }))
    .filter((s) => s.score >= 2)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.item);
}

/**
 * 获取今日财经新闻摘要（5 分钟缓存）
 * @param holdings 用户持仓的行业分类列表，用于精准匹配相关新闻
 */
export async function getNewsSummary(holdings?: string[]): Promise<string> {
  const now = Date.now();

  // 缓存命中 → 按行业关键词打分排序，最多15条
  if (newsCache && (now - newsCache.timestamp) < CACHE_TTL_MS) {
    let items = newsCache.items;
    if (holdings && holdings.length > 0) {
      const keywords = getIndustryKeywords(holdings);
      items = items
        .map((item) => ({ item, score: matchIndustryScore(item, keywords) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 15)
        .map((s) => s.item);
    } else {
      items = items.slice(0, 15);
    }
    return formatNewsForPrompt(items);
  }

  // 缓存未命中：等待正在进行的抓取
  if (fetchPromise) {
    try {
      let items = await fetchPromise;
      if (holdings && holdings.length > 0) {
        const keywords = getIndustryKeywords(holdings);
        items = items
          .map((item) => ({ item, score: matchIndustryScore(item, keywords) }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 15)
          .map((s) => s.item);
      } else {
        items = items.slice(0, 15);
      }
      return formatNewsForPrompt(items);
    } catch {
      return "";
    }
  }

  fetchPromise = fetchAllNews();

  try {
    let items = await fetchPromise;
    newsCache = { timestamp: now, items };
    if (holdings && holdings.length > 0) {
      const keywords = getIndustryKeywords(holdings);
      items = items
        .map((item) => ({ item, score: matchIndustryScore(item, keywords) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 15)
        .map((s) => s.item);
    } else {
      items = items.slice(0, 15);
    }
    return formatNewsForPrompt(items);
  } catch {
    return "";
  } finally {
    fetchPromise = null;
  }
}
