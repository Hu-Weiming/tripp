function price(value) { return Number(value || 0).toLocaleString('en-US'); }
function itineraryDate(value, day = 1) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || ''); if (!match) return '';
  const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3] + Number(day) - 1));
  return String(date.getUTCMonth() + 1).padStart(2, '0') + '-' + String(date.getUTCDate()).padStart(2, '0') + ' ' + ['周日','周一','周二','周三','周四','周五','周六'][date.getUTCDay()];
}
function itineraryDays(tour, date) {
  const known = {}; (tour.dailyItinerary || []).forEach(day => { known[day.day] = day; });
  return Array.from({ length: tour.daysCount || 0 }, (_, index) => Object.assign({ day: index + 1, missing: !known[index + 1], dateLabel: itineraryDate(date, index + 1) }, known[index + 1] || {}));
}
function feeParts(items) { return (items || []).map(value => { const match = /^【([^】]+)】(.*)$/.exec(value); return { label: match ? match[1] : '', text: match ? match[2] : value }; }); }
module.exports = { price, itineraryDate, itineraryDays, feeParts };
