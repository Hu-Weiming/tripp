const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { buildCatalog } = require('../miniprogram/data/catalog');
const home = require('../miniprogram/services/home');
const tour = require('../miniprogram/services/tour');

test('the twelve-month calendar uses UTC+8 and crosses the year boundary', () => {
  const before = buildCatalog(new Date('2026-12-31T15:59:59Z'));
  const after = buildCatalog(new Date('2026-12-31T16:00:00Z'));
  assert.equal(before.monthOptions[0].key, '2026-12');
  assert.equal(before.monthOptions[11].key, '2027-11');
  assert.equal(after.monthOptions[0].key, '2027-01');
  assert.equal(after.monthOptions[11].key, '2027-12');
  assert.equal(after.monthOptions.length, 12);
  assert.equal(new Set(after.monthOptions.map(month => month.key)).size, 12);
  assert.deepEqual(after.monthOptions.map(month => month.month), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('generated departures are valid dates and never precede the current UTC+8 day', () => {
  for (const [instant, today] of [
    ['2027-01-01T00:00:00Z', '2027-01-01'],
    ['2027-01-31T15:59:59Z', '2027-01-31'],
    ['2028-02-28T16:00:00Z', '2028-02-29'],
    ['2026-12-31T16:00:00Z', '2027-01-01'],
  ]) {
    const catalog = buildCatalog(new Date(instant));
    for (const item of catalog.tours) {
      for (const departure of item.dates) {
        assert.match(departure.date, /^\d{4}-\d{2}-\d{2}$/);
        assert.equal(new Date(`${departure.date}T00:00:00Z`).toISOString().slice(0, 10), departure.date);
        assert.ok(departure.date >= today, 'a generated departure is in the past');
        assert.ok(catalog.monthOptions.some(month => departure.date.startsWith(month.key)));
      }
    }
  }
});

test('prices, months and destination totals derive from open departures', () => {
  const catalog = buildCatalog(new Date('2027-01-10T00:00:00Z'));
  assert.equal(catalog.regions.length, 3);
  assert.equal(catalog.tours.length, 4);
  for (const item of catalog.tours) {
    const open = item.dates.filter(departure => departure.status === 'open');
    assert.equal(item.minPrice, Math.min(...open.map(departure => departure.price)));
    assert.deepEqual(item.availableMonths, [...new Set(open.map(departure => departure.date.slice(0, 7)))].sort());
    assert.equal(item.score, 0);
    assert.equal(item.reviewCount, 0);
    assert.deepEqual(item.reviewSummary.previewList, []);
  }
  for (const region of catalog.regions) {
    const matching = catalog.tours.filter(item => item.regionSlug === region.slug);
    assert.equal(region.tourCount, matching.length);
    assert.equal(region.minPrice, Math.min(...matching.map(item => item.minPrice)));
  }
  const lake = catalog.tours.find(item => item.slug === 'lake-loop-2d');
  assert.ok(lake.dates.some(departure => departure.status === 'closed' && departure.price < lake.minPrice));
});

test('region, month, scene and search combine with AND while selections use OR', async () => {
  const lake = await tour.getTour('lake-loop-2d');
  const month = lake.availableMonths[0];
  const filters = { regions: ['lake-demo'], months: [month], scene: 'nature', q: '圆弧' };
  assert.deepEqual((await tour.getTours(filters)).list.map(item => item.slug), ['lake-loop-2d']);
  for (const conflicting of [
    { regions: ['city-demo'] },
    { months: [lake.dates.find(departure => departure.status === 'closed').date.slice(0, 7)] },
    { scene: 'culture' },
    { q: '不存在的示例内容' },
  ]) assert.equal((await tour.getTours({ ...filters, ...conflicting })).total, 0);
  const alternatives = await tour.getTours({ regions: 'lake-demo,coast-demo,lake-demo', months: month, scene: 'nature' });
  assert.deepEqual(alternatives.list.map(item => item.slug), ['ridge-coast-3d', 'lake-loop-2d']);
  const multipleMonths = await tour.getTours({ regions: ['lake-demo'], months: ['2000-01', month, month] });
  assert.deepEqual(multipleMonths.list.map(item => item.slug), ['lake-loop-2d']);
  assert.equal((await tour.getTours({ regions: 'coast-demo', subTag: '山景' })).total, 1);
});

test('pagination has stable nonoverlapping pages and rejects invalid boundaries', async () => {
  const first = await tour.getTours({ page: 1, pageSize: 2 });
  const second = await tour.getTours({ page: '2', pageSize: '2' });
  const empty = await tour.getTours({ page: 3, pageSize: 2 });
  assert.equal(first.total, 4);
  assert.equal(first.list.length, 2);
  assert.equal(second.list.length, 2);
  assert.equal(new Set(first.list.concat(second.list).map(item => item.slug)).size, 4);
  assert.equal(empty.total, 4);
  assert.deepEqual(empty.list, []);
  for (const invalid of [{ page: 0 }, { page: 1.5 }, { pageSize: 0 }, { pageSize: 101 }, { months: '2027-13' }]) await assert.rejects(tour.getTours(invalid));
  await assert.rejects(home.getRankings(0));
  await assert.rejects(tour.getTour('missing-demo'));
  await assert.rejects(tour.getRegion('missing-demo'));
});

test('service results are independent deep copies', async () => {
  const first = await tour.getTour('lake-loop-2d');
  const originalName = first.dailyItinerary[0].spots[0].name;
  first.dailyItinerary[0].spots[0].name = 'changed';
  first.dates[0].price = 1;
  const second = await tour.getTour(first.slug);
  assert.equal(second.dailyItinerary[0].spots[0].name, originalName);
  assert.notEqual(second.dates[0].price, 1);
  const discovery = await home.getHome();
  discovery.heroTours[0].tags.push('changed');
  discovery.promises[0].points.push('changed');
  const nextDiscovery = await home.getHome();
  assert.ok(!nextDiscovery.heroTours[0].tags.includes('changed'));
  assert.ok(!nextDiscovery.promises[0].points.includes('changed'));
  const region = await tour.getRegion('coast-demo');
  region.region.subTags.push('changed');
  assert.ok(!(await tour.getRegion('coast-demo')).region.subTags.includes('changed'));
  assert.equal(nextDiscovery.rankedTop3.length, 3);
  assert.equal((await home.getRankings(5)).length, 4);
  assert.equal((await home.getBootstrap()).monthOptions.length, 12);
});

test('the incomplete sample has a missing day instead of generated arrangements', () => {
  const catalog = buildCatalog();
  let known = 0;
  let missing = 0;
  for (const item of catalog.tours) {
    assert.equal(item.dailyItinerary.length + item.missingDays.length, item.daysCount);
    assert.equal(item.itineraryComplete, item.missingDays.length === 0);
    for (const day of item.missingDays) assert.ok(!item.dailyItinerary.some(entry => entry.day === day));
    known += item.dailyItinerary.length;
    missing += item.missingDays.length;
  }
  assert.equal(known, 8);
  assert.equal(missing, 1);
  assert.deepEqual(catalog.tours.find(item => item.slug === 'ridge-coast-3d').missingDays, [2]);
});

test('every fixture image is one of the existing self-contained local SVG assets', () => {
  const catalog = buildCatalog();
  const allowed = new Set(['/assets/demo/mountains.svg', '/assets/demo/lake.svg', '/assets/demo/city.svg']);
  const media = catalog.regions.map(region => region.coverImage);
  for (const item of catalog.tours) {
    media.push(item.coverImage, item.shareImage, ...item.gallery);
    item.dailyItinerary.forEach(day => day.spots.forEach(spot => media.push(spot.image)));
  }
  for (const image of new Set(media)) {
    assert.ok(allowed.has(image));
    const file = path.join(__dirname, '../miniprogram', image.slice(1));
    assert.ok(fs.statSync(file).isFile());
    const source = fs.readFileSync(file, 'utf8');
    assert.match(source, /<svg[\s>]/);
    assert.ok(!/(?:href|src)\s*=\s*["'](?:https?:)?\/\//i.test(source), 'demo SVG references a remote asset');
  }
});
