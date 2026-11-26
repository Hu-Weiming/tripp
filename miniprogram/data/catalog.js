// Entirely synthetic UI fixtures. No real destinations, products, businesses,
// people, contact details or external images are represented by this module.
const NOTICE = '本项目仅演示界面交互；地点、价格、日期、余位和行程均为虚构数据，不提供预订或交易。';
const IMAGES = {
  mountains: '/assets/demo/mountains.svg',
  lake: '/assets/demo/lake.svg',
  city: '/assets/demo/city.svg',
};

function clone(value) { return JSON.parse(JSON.stringify(value)); }

function calendar(now) {
  // Calendar month in UTC+8, independent of the machine running the demo.
  const local = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const key = offset => {
    const first = new Date(Date.UTC(year, month + offset, 1));
    return `${first.getUTCFullYear()}-${String(first.getUTCMonth() + 1).padStart(2, '0')}`;
  };
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const date = (offset, day) => `${key(offset)}-${String(day).padStart(2, '0')}`;
  const monthOptions = Array.from({ length: 12 }, (_, offset) => {
    const value = key(offset);
    const [y, m] = value.split('-').map(Number);
    return { key: value, year: y, month: m, label: `${y}年${m}月`, short: `${String(y).slice(-2)}年${m}月`, cell: `${m}月` };
  });
  return { date, lastDay, monthOptions };
}

function departure(id, date, price, childPrice, seatsLeft, status = 'open') {
  const [year, month, day] = date.split('-').map(Number);
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return { id, date, weekday, price, childPrice, seatsLeft, seatsLabel: status === 'open' ? `演示${seatsLeft}席` : '演示关闭', status };
}

function itineraryDay(day, route, name, image) {
  return {
    day, route,
    spots: [{ name, visitType: '界面示例', duration: '示例 1 小时', desc: '这是完全合成的场景说明，仅用于展示景点卡片的文字层级与排版，没有对应的真实地点。', image, tip: '示例提示：可切换团期观察日期联动。' }],
    localTip: '本段是演示文案，不作为真实出行建议。',
    meals: { b: true, l: false, d: false },
    hotel: '演示住宿占位（无真实酒店）',
  };
}

function finishTour(source, region) {
  const open = source.dates.filter(date => date.status === 'open');
  const minPrice = open.length ? Math.min(...open.map(date => date.price)) : 0;
  const childPrice = open.length ? Math.min(...open.map(date => date.childPrice)) : 0;
  const availableMonths = [...new Set(open.map(date => date.date.slice(0, 7)))].sort();
  const known = new Set(source.dailyItinerary.map(day => day.day));
  const missingDays = Array.from({ length: source.daysCount }, (_, index) => index + 1).filter(day => !known.has(day));
  return {
    ...source,
    demo: true, dataNotice: NOTICE,
    regionId: region.id, regionSlug: region.slug, regionName: region.name,
    nightsCount: source.daysCount - 1,
    daysText: `${source.daysCount}天${source.daysCount - 1}晚`,
    groupSpec: `本地界面演示 · ${source.daysCount}天${source.daysCount - 1}晚 · 不提供预订`,
    departureCity: '示例起点', visaLevel: '演示信息',
    adultPrice: minPrice, minPrice, childPrice, availableMonths,
    coverImage: source.image, shareImage: source.image, gallery: [source.image],
    eyebrow: 'TRIPP · UI DEMO', badge: '虚构演示',
    curatorNote: '这是一条完全合成的界面样例，用于展示卡片、团期切换与行程展开；没有对应的真实地点、住宿或可购买服务。',
    score: 0, reviewCount: 0,
    reviewSummary: { score: 0, count: 0, previewList: [] },
    itineraryComplete: missingDays.length === 0, missingDays,
    highlights: [{ name: '合成场景与自制插画', desc: '所有配图来自项目内的示例插画，不加载远程图片。' }, { name: '日期与行程联动', desc: '切换演示团期，即可查看各天日期及星期的变化。' }],
    feesIncluded: ['【演示内容】仅展示费用清单的标题和段落样式。', '【本地数据】无需账号或网络请求即可浏览本示例。'],
    feesExcluded: ['【交易说明】本项目没有支付、预订或实际服务。'],
    warnings: ['【虚构数据】价格、日期、余位与安排均用于界面演示，不构成产品要约。'],
    precautions: ['【示例提示】插画、场景名称和住宿占位不对应真实地点或商家。'],
    cancellationTable: [{ period: '演示项目', rate: '不适用：不支持预订或交易' }],
  };
}

function buildCatalog(now = new Date()) {
  const dates = calendar(now);
  const regions = [
    { id: 1, slug: 'coast-demo', name: '山海小境', subtitle: '折线山岗与弧光海湾', intro: '这是一个没有真实地理位置的虚构目的地，用来演示山海主题的专馆、标签和线路列表。', season: '四季布局示例', visaSummary: '虚构目的地，无出入境信息', pace: '舒缓节奏示例', coverImage: IMAGES.mountains, subTags: ['山景', '海湾', '慢步'] },
    { id: 2, slug: 'lake-demo', name: '湖畔慢游', subtitle: '圆弧湖面与纸上小径', intro: '这是完全合成的湖泊主题界面样例；名称、路线和配图仅用于测试交互，不是可购买的旅游产品。', season: '湖光配色示例', visaSummary: '不涉及真实签证政策', pace: '短程布局示例', coverImage: IMAGES.lake, subTags: ['湖景', '慢步'] },
    { id: 3, slug: 'city-demo', name: '光影小城', subtitle: '方格街区与留白广场', intro: '这座小城只存在于演示数据中，用来展示城市主题卡片和两日行程的排版。', season: '城市主题示例', visaSummary: '不涉及真实签证政策', pace: '步行布局示例', coverImage: IMAGES.city, subTags: ['街区', '展览'] },
  ];
  const tours = [
    finishTour({ id: 1, slug: 'ridge-coast-3d', title: '山岗与海湾 3日（演示）', shortTitle: '山岗与海湾（演示）', subtitle: '虚构山海场景 · 三日排版与待补状态示例', daysCount: 3, image: IMAGES.mountains, cities: ['示例起点', '折线山岗', '弧光海湾'], tags: ['合成数据', '山海示例'], subTags: ['山景', '海湾'], sceneCodes: ['nature', 'easy'], rankOrder: 1, rankHighlightTag: '三日结构演示',
      dates: [departure(101, dates.date(0, dates.lastDay), 1680, 980, 8), departure(102, dates.date(1, 12), 1780, 1080, 6), departure(103, dates.date(3, 8), 1880, 1180, 10)],
      dailyItinerary: [itineraryDay(1, '示例起点 → 折线山岗', '折线山岗（虚构）', IMAGES.mountains), itineraryDay(3, '弧光海湾 → 示例终点', '弧光海湾（虚构）', IMAGES.mountains)],
      overviewTable: [{ day: 'D1', route: '示例起点 → 折线山岗', spots: '虚构山景卡片演示', b: '含', l: '自理', d: '自理' }, { day: 'D2', route: '待补状态演示', spots: '此天明细刻意留空，用于展示缺失内容提示', b: '/', l: '/', d: '/' }, { day: 'D3', route: '弧光海湾 → 示例终点', spots: '虚构海湾卡片演示', b: '含', l: '自理', d: '自理' }],
    }, regions[0]),
    finishTour({ id: 2, slug: 'lake-loop-2d', title: '圆弧湖畔 2日（演示）', shortTitle: '圆弧湖畔（演示）', subtitle: '虚构湖泊场景 · 完整两日行程示例', daysCount: 2, image: IMAGES.lake, cities: ['纸上小径', '圆弧湖畔'], tags: ['合成数据', '湖景示例'], subTags: ['湖景', '慢步'], sceneCodes: ['nature', 'easy'], rankOrder: 2, rankHighlightTag: '两日湖景布局',
      dates: [departure(201, dates.date(1, 6), 960, 660, 12), departure(202, dates.date(2, 18), 1060, 720, 8), departure(203, dates.date(3, 3), 900, 600, 0, 'closed')],
      dailyItinerary: [itineraryDay(1, '纸上小径 → 圆弧湖畔', '圆弧湖面（虚构）', IMAGES.lake), itineraryDay(2, '湖畔留白区 → 示例终点', '留白小径（虚构）', IMAGES.lake)],
      overviewTable: [{ day: 'D1', route: '纸上小径 → 圆弧湖畔', spots: '湖面插画与说明布局', b: '含', l: '自理', d: '自理' }, { day: 'D2', route: '湖畔留白区 → 示例终点', spots: '小径插画与说明布局', b: '含', l: '自理', d: '自理' }],
    }, regions[1]),
    finishTour({ id: 3, slug: 'city-walk-2d', title: '光影街区 2日（演示）', shortTitle: '光影街区（演示）', subtitle: '虚构城市场景 · 街区与展览卡片示例', daysCount: 2, image: IMAGES.city, cities: ['方格街区', '留白广场'], tags: ['合成数据', '城市示例'], subTags: ['街区', '展览'], sceneCodes: ['culture', 'easy'], rankOrder: 3, rankHighlightTag: '城市主题布局',
      dates: [departure(301, dates.date(0, dates.lastDay), 680, 380, 10), departure(302, dates.date(2, 10), 780, 480, 6)],
      dailyItinerary: [itineraryDay(1, '方格街区 → 留白广场', '方格街区（虚构）', IMAGES.city), itineraryDay(2, '线条展厅 → 示例终点', '线条展厅（虚构）', IMAGES.city)],
      overviewTable: [{ day: 'D1', route: '方格街区 → 留白广场', spots: '城市色块与步行说明示例', b: '含', l: '自理', d: '自理' }, { day: 'D2', route: '线条展厅 → 示例终点', spots: '虚构展览与图文说明示例', b: '含', l: '自理', d: '自理' }],
    }, regions[2]),
    finishTour({ id: 4, slug: 'coast-slow-2d', title: '海湾慢步 2日（演示）', shortTitle: '海湾慢步（演示）', subtitle: '虚构海湾场景 · 同一目的地的标签对比示例', daysCount: 2, image: IMAGES.mountains, cities: ['弧光海湾', '纸上栈道'], tags: ['合成数据', '慢步示例'], subTags: ['海湾', '慢步'], sceneCodes: ['easy'], rankOrder: 4, rankHighlightTag: '细分标签演示',
      dates: [departure(401, dates.date(1, 22), 1280, 780, 8), departure(402, dates.date(4, 8), 1180, 680, 10)],
      dailyItinerary: [itineraryDay(1, '弧光海湾 → 纸上栈道', '纸上栈道（虚构）', IMAGES.mountains), itineraryDay(2, '色块岸线 → 示例终点', '色块岸线（虚构）', IMAGES.mountains)],
      overviewTable: [{ day: 'D1', route: '弧光海湾 → 纸上栈道', spots: '海湾主题卡片示例', b: '含', l: '自理', d: '自理' }, { day: 'D2', route: '色块岸线 → 示例终点', spots: '岸线插画与慢步说明示例', b: '含', l: '自理', d: '自理' }],
    }, regions[0]),
  ];
  const regionCards = regions.map(region => {
    const matches = tours.filter(tour => tour.regionSlug === region.slug);
    const prices = matches.filter(tour => tour.minPrice > 0).map(tour => tour.minPrice);
    return { ...region, tourCount: matches.length, minPrice: prices.length ? Math.min(...prices) : 0 };
  });
  const scenes = [
    { id: 1, code: 'nature', title: '自然场景', description: '山景与湖景的筛选示例', iconKey: 'island' },
    { id: 2, code: 'easy', title: '慢步场景', description: '短程与舒缓节奏示例', iconKey: 'parents' },
    { id: 3, code: 'culture', title: '城市场景', description: '街区与展览的筛选示例', iconKey: 'value' },
  ].map(scene => ({ ...scene, tourCount: tours.filter(tour => tour.sceneCodes.includes(scene.code)).length }));
  const promises = [
    { id: 1, code: 'demo-data', iconKey: 'platform', shortTitle: '合成示例', title: '全部数据仅用于演示', lead: NOTICE, points: ['所有场景、金额、日期和安排均由项目合成。', '页面不对应真实产品，不支持预订或交易。'], ctaText: '查看示例线路', ctaAction: 'tours' },
    { id: 2, code: 'local-state', iconKey: 'pdf', shortTitle: '本地浏览', title: '无需账号即可浏览', lead: '用本地服务演示查询、筛选和分页。', points: ['线路内容来自项目中的合成数据文件。', '浏览页面不请求远程业务接口。'], ctaText: '查看示例线路', ctaAction: 'tours' },
    { id: 3, code: 'sample-layout', iconKey: 'curator', shortTitle: '交互示例', title: '观察布局与状态变化', lead: '通过示例数据了解界面的不同展示状态。', points: ['可组合目的地、月份和场景条件。', '可切换日期，查看完整行程及待补状态。'], ctaText: '查看示例线路', ctaAction: 'tours' },
  ];
  return {
    demo: true, dataNotice: NOTICE, monthOptions: dates.monthOptions,
    regions: regionCards, scenes, tours, promises,
    civilizedConventions: { domestic: ['示例条目：在共享空间轻声交流。', '示例条目：让随身物品保持整齐。'], outbound: ['示例条目：尊重不同场景中的交流习惯。', '示例条目：按公开标识有序参观。'] },
  };
}

function tourCard(tour) {
  const keys = ['id', 'slug', 'demo', 'dataNotice', 'regionId', 'regionSlug', 'regionName', 'title', 'shortTitle', 'subtitle', 'eyebrow', 'badge', 'daysText', 'daysCount', 'departureCity', 'visaLevel', 'minPrice', 'childPrice', 'coverImage', 'shareImage', 'tags', 'subTags', 'availableMonths', 'rankHighlightTag', 'score', 'reviewCount'];
  const result = {};
  keys.forEach(key => { result[key] = tour[key]; });
  return result;
}

module.exports = { buildCatalog, clone, tourCard };
