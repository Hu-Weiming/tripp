const { buildCatalog, clone, tourCard } = require('../data/catalog');

function list(value) {
  const source = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(source.map(item => String(item).trim()).filter(Boolean))];
}

function getTours(params = {}) {
  const page = params.page === undefined ? 1 : Number(params.page);
  const pageSize = params.pageSize === undefined ? 20 : Number(params.pageSize);
  if (!Number.isInteger(page) || page < 1 || page > 1000000 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return Promise.reject(new Error('示例分页参数无效'));
  const regions = list(params.regions);
  const months = list(params.months);
  if (months.some(month => !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))) return Promise.reject(new Error('月份需使用YYYY-MM格式'));
  const scene = String(params.scene || '').trim();
  const subTag = String(params.subTag || '').trim();
  const query = String(params.q || '').trim().toLowerCase();
  const matches = buildCatalog().tours.filter(tour => {
    if (regions.length && !regions.includes(tour.regionSlug)) return false;
    if (months.length && !tour.availableMonths.some(month => months.includes(month))) return false;
    if (scene && !tour.sceneCodes.includes(scene)) return false;
    if (subTag && !tour.subTags.includes(subTag)) return false;
    if (query) {
      const text = [tour.title, tour.shortTitle, tour.subtitle, tour.regionName, ...tour.cities, ...tour.tags, ...tour.subTags].join(' ').toLowerCase();
      if (!text.includes(query)) return false;
    }
    return true;
  });
  const start = (page - 1) * pageSize;
  return Promise.resolve(clone({ total: matches.length, list: matches.slice(start, start + pageSize).map(tourCard), page, pageSize }));
}

function getTour(slug) {
  const tour = buildCatalog().tours.find(item => item.slug === slug);
  if (!tour) return Promise.reject(new Error('这条演示线路不存在'));
  return Promise.resolve(clone(tour));
}

function getRegion(slug) {
  const catalog = buildCatalog();
  const region = catalog.regions.find(item => item.slug === slug);
  if (!region) return Promise.reject(new Error('这个演示目的地不存在'));
  return Promise.resolve(clone({ region, tours: catalog.tours.filter(tour => tour.regionSlug === slug).map(tourCard), relatedArticles: [] }));
}

module.exports = { getTours, getTour, getRegion };
