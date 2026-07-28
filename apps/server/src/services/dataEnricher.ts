/**
 * 数据增强服务
 *
 * 在 AI 调用前补充行业板块结构化行情数据（涨跌幅、资金流向、商品期货价格），
 * 让 AI 有具体数字可引用，而不是泛泛而谈。
 *
 * 数据源：
 *  1. 东方财富行业板块 API — 行业涨跌幅 + 主力资金净流入
 *  2. 新浪期货行情 API — 碳酸锂、生猪、玉米、豆粕等商品期货价格
 */

const ENRICH_TIMEOUT_MS = 6000;

// ──────── 行业 → 东方财富板块名称 ────────
// 按申万一级行业体系 + ETF 常见主题分类
const INDUSTRY_TO_SECTORS: Record<string, string[]> = {
  "金融": ["银行", "证券", "保险", "多元化金融"],
  "医药": ["医药制造", "医疗器械", "生物制品", "中药", "医疗服务"],
  "科技": ["半导体", "国产芯片", "人工智能", "消费电子", "计算机设备", "通信设备", "软件开发", "机器人概念"],
  "新能源": ["新能源", "光伏设备", "风电设备", "电池", "充电桩", "储能", "氢能", "绿色电力"],
  "军工": ["航天航空", "军工", "船舶制造"],
  "消费": ["食品饮料", "酿酒行业", "家电行业", "汽车整车", "旅游酒店", "商业百货", "纺织服装"],
  "周期资源": ["有色金属", "钢铁行业", "煤炭行业", "化学制品", "贵金属", "石油行业", "天然气", "稀土永磁"],
  "农业": ["农牧饲渔", "农业种植", "转基因", "粮食概念"],
  "房地产基建": ["房地产开发", "房地产服务", "工程建设", "水泥建材", "装修装饰"],
  "交通运输": ["交通运输", "物流行业", "港口水运"],
  "传媒": ["文化传媒", "游戏", "影视概念", "数字阅读"],
  "红利": ["高股息", "中字头"],
  "公用事业": ["电力行业", "公用事业", "燃气"],
  "大盘蓝筹": ["茅指数", "上证50_", "沪深300_", "宁组合"],
  "中盘": ["中证500_"],
  "小盘": ["中证1000_", "中证2000_"],
  "商品": ["贵金属", "黄金概念", "稀缺资源"],
};

// ──────── 商品期货 → 新浪期货代码 ────────
const COMMODITY_FUTURES: Record<string, { code: string; label: string }> = {
  "农业": { code: "nf_LH0", label: "生猪期货" },          // 生猪
  "新能源": { code: "nf_LC0", label: "碳酸锂期货" },      // 碳酸锂
  "周期资源": { code: "nf_CU0", label: "沪铜期货" },       // 铜
  "消费": { code: "nf_M0", label: "豆粕期货" },            // 豆粕（饲料/养殖）
};

interface SectorData {
  name: string;
  code: string;
  changePercent: number;    // 涨跌幅 %
  mainNetInflow: number;    // 主力净流入（万元）
  turnover: number;         // 成交额（万元）
}

interface CommodityData {
  label: string;
  price: number;
  changePercent: number;
}

export interface EnrichedData {
  sectors: SectorData[];
  commodities: CommodityData[];
}

let cache: { timestamp: number; data: EnrichedData } | null = null;
const CACHE_TTL_MS = 3 * 60 * 1000; // 3 分钟缓存

// ──────── 拉取东方财富行业板块数据 ────────
async function fetchSectorData(): Promise<SectorData[]> {
  const url =
    "https://push2.eastmoney.com/api/qt/clist/get?pn=1&pz=200&po=1&np=1&ut=bd1d9ddb04089700cf9c27f6f7426281&fltt=2&invt=2&fid=f3&fs=m:90+t:2&fields=f2,f3,f4,f12,f14,f62,f66,f184";

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), ENRICH_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://quote.eastmoney.com/",
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn(`[DataEnricher] Sector API returned ${response.status}`);
      return [];
    }

    const data = await response.json();
    const items = data?.data?.diff;
    if (!Array.isArray(items) || items.length === 0) {
      return [];
    }

    return items
      .filter((item: any) => item.f3 != null)
      .map((item: any) => ({
        name: item.f14 || "",
        code: item.f12 || "",
        changePercent: item.f3 || 0,           // 涨跌幅
        mainNetInflow: item.f62 || 0,           // 主力净流入（元）
        turnover: item.f66 ? (item.f66 / 10000) : 0,  // 成交额
      }));
  } catch (err) {
    console.warn("[DataEnricher] Sector fetch failed:", (err as Error).message);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

// ──────── 拉取新浪期货行情 ────────
async function fetchCommodityData(
  industry: string
): Promise<CommodityData | null> {
  const commodity = COMMODITY_FUTURES[industry];
  if (!commodity) return null;

  const url = `https://hq.sinajs.cn/list=${commodity.code}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4000);

  try {
    const response = await fetch(url, {
      headers: {
        Referer: "https://finance.sina.com.cn/",
      },
      signal: controller.signal,
    });

    const text = await response.text();
    const match = text.match(/"(.+)"/);
    if (!match) return null;

    const parts = match[1].split(",");
    // 新浪期货格式: 名称,价格,昨收,开盘,最高,最低,...涨跌,涨跌幅
    if (parts.length < 10) return null;

    const price = parseFloat(parts[8]);           // 最新价
    const changePercent = parseFloat(parts[9]);    // 涨跌幅（可能为百分比数字）

    if (isNaN(price)) return null;

    return {
      label: commodity.label,
      price,
      changePercent: isNaN(changePercent) ? 0 : changePercent,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

// ──────── 按行业匹配板块数据 ────────
function matchSectors(
  allSectors: SectorData[],
  industries: string[]
): SectorData[] {
  const matched: SectorData[] = [];
  const seen = new Set<string>();

  for (const industry of industries) {
    const targetNames = INDUSTRY_TO_SECTORS[industry];
    if (!targetNames) continue;

    for (const sector of allSectors) {
      if (seen.has(sector.name)) continue;
      for (const target of targetNames) {
        if (target.endsWith("_")) {
          // 以 _ 结尾的表示前缀匹配（如上证50_ 匹配"上证50"）
          if (sector.name.startsWith(target.slice(0, -1))) {
            matched.push(sector);
            seen.add(sector.name);
            break;
          }
        } else if (sector.name === target || sector.name.includes(target)) {
          matched.push(sector);
          seen.add(sector.name);
          break;
        }
      }
    }
  }

  // 按涨跌幅绝对值排序，最极端的排前面（AI 更关注极端波动）
  return matched
    .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
    .slice(0, 10);
}

// ──────── 格式化数据供 AI Prompt 使用 ────────
export function formatEnrichedDataForPrompt(data: EnrichedData): string {
  const lines: string[] = [];

  if (data.sectors.length > 0) {
    lines.push("【今日行业板块行情数据】");
    for (const s of data.sectors) {
      const sign = s.changePercent >= 0 ? "+" : "";
      const inflow =
        s.mainNetInflow !== 0
          ? ` | 主力资金 ${s.mainNetInflow > 0 ? "净流入" : "净流出"}${s.mainNetInflow > 0 ? "+" : ""}${(Math.abs(s.mainNetInflow) / 10000).toFixed(2)}亿元`
          : "";
      lines.push(
        `- ${s.name}: ${sign}${s.changePercent.toFixed(2)}%${inflow}`
      );
    }
  }

  if (data.commodities.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push("【相关商品期货行情数据】");
    for (const c of data.commodities) {
      const sign = c.changePercent >= 0 ? "+" : "";
      lines.push(
        `- ${c.label}: 现价${c.price} | ${sign}${c.changePercent.toFixed(2)}%`
      );
    }
  }

  return lines.join("\n");
}

// ──────── 主入口 ────────
export async function getEnrichedData(
  industries: string[]
): Promise<EnrichedData> {
  const now = Date.now();

  // 检查缓存
  if (cache && now - cache.timestamp < CACHE_TTL_MS) {
    const relevantSectors = matchSectors(cache.data.sectors, industries);
    const commodities = await Promise.all(
      industries.map((ind) => fetchCommodityData(ind))
    );
    const validCommodities = commodities.filter(
      (c): c is CommodityData => c !== null
    );
    return { sectors: relevantSectors, commodities: validCommodities };
  }

  // 拉取全量板块数据
  const allSectors = await fetchSectorData();
  const relevantSectors = matchSectors(allSectors, industries);

  // 拉取商品期货数据
  const commodityPromises = industries.map((ind) => fetchCommodityData(ind));
  const commodities = (await Promise.all(commodityPromises)).filter(
    (c): c is CommodityData => c !== null
  );

  const enriched: EnrichedData = { sectors: relevantSectors, commodities };

  // 缓存全量板块数据（3 分钟），后续请求只需过滤 + 重新拉期货
  cache = { timestamp: now, data: { sectors: allSectors, commodities: [] } };

  console.log(
    `[DataEnricher] Matched ${relevantSectors.length} sectors, ${commodities.length} commodities for ${industries.join(", ")}`
  );

  return enriched;
}
