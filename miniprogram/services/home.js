const { buildCatalog, clone, tourCard } = require('../data/catalog');

function getBootstrap() {
  const catalog = buildCatalog();
  return Promise.resolve(clone({ demo: true, dataNotice: catalog.dataNotice, monthOptions: catalog.monthOptions, promises: catalog.promises, civilizedConventions: catalog.civilizedConventions }));
}

function getHome() {
  const catalog = buildCatalog();
  const ranked = catalog.tours.slice().sort((a, b) => a.rankOrder - b.rankOrder || a.id - b.id);
  return Promise.resolve(clone({ demo: true, dataNotice: catalog.dataNotice, heroTours: ranked.slice(0, 2).map(tourCard), rankedTop3: ranked.slice(0, 3).map(tourCard), regions: catalog.regions, scenes: catalog.scenes, featuredReviews: [], promises: catalog.promises }));
}

function getRankings(limit = 5) {
  const size = Number(limit);
  if (!Number.isInteger(size) || size < 1 || size > 100) return Promise.reject(new Error('示例榜单数量应为1–100'));
  const tours = buildCatalog().tours.slice().sort((a, b) => a.rankOrder - b.rankOrder || a.id - b.id);
  return Promise.resolve(clone(tours.slice(0, size).map(tourCard)));
}

module.exports = { getBootstrap, getHome, getRankings };
