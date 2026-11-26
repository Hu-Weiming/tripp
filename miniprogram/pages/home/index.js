const home = require('../../services/home')
const tour = require('../../services/tour')
const { price } = require('../../utils/format')
const { showError } = require('../../utils/request')

Page({
  data: { navHeight: 68, loading: true, loadError: '', home: null, routes: [], total: 0, loadingRoutes: false, page: 1, pageSize: 20, hasMore: false, searchOpen: false, query: '', heroIndex: 0, filters: { regions: [], months: [], scene: '' }, chips: [], monthOptions: [], sheet: { open: false, type: '', title: '' }, rankings: [], selectedPromise: null },
  onLoad() { this.setData({ navHeight: getApp().globalData.navHeight }); this.routeRequest = 0; this.load() },
  onShow() { if (this.loadedOnce) this.refreshHome() },
  onUnload() { clearTimeout(this.searchTimer); this.routeRequest++; this._unloaded = true },
  async load() {
    this.setData({ loading: true, loadError: '' })
    try {
      const [data, bootstrap] = await Promise.all([home.getHome(), getApp().loadBootstrap(true)])
      if (this._unloaded) return
      this.setData({ home: this.decorateHome(data), monthOptions: bootstrap.monthOptions })
      this.loadedOnce = true
      await this.loadRoutes(true)
    } catch (error) { if (!this._unloaded) this.setData({ loadError: error.message }) }
    finally { if (!this._unloaded) this.setData({ loading: false }) }
  },
  async refreshHome() {
    try {
      const data = await home.getHome()
      if (this._unloaded) return
      this.setData({ home: this.decorateHome(data), heroIndex: Math.min(this.data.heroIndex, Math.max(0, data.heroTours.length - 1)) })
      await this.loadRoutes(true)
    } catch (error) { showError(error) }
  },
  decorateHome(data) { return Object.assign({}, data, { heroTours: data.heroTours.map(item => Object.assign({}, item, { priceText: price(item.minPrice) })), regions: data.regions.map(item => Object.assign({}, item, { priceText: price(item.minPrice) })) }) },
  async onPullDownRefresh() { try { await this.load() } finally { wx.stopPullDownRefresh() } },
  onReachBottom() { if (this.data.hasMore && !this.data.loadingRoutes) this.loadRoutes(false) },
  async loadRoutes(reset = true) {
    const requestID = ++this.routeRequest
    const page = reset ? 1 : this.data.page + 1
    this.setData({ loadingRoutes: true, routesError: '' })
    try {
      const result = await tour.getTours(Object.assign({}, this.data.filters, { q: this.data.query.trim(), page, pageSize: this.data.pageSize }))
      if (requestID !== this.routeRequest || this._unloaded) return
      const routes = reset ? result.list : this.data.routes.concat(result.list)
      this.setData({ routes, total: result.total, page, hasMore: routes.length < result.total })
    } catch (error) { if (requestID === this.routeRequest && !this._unloaded) this.setData({ routesError: error.message }) }
    finally { if (requestID === this.routeRequest && !this._unloaded) this.setData({ loadingRoutes: false }) }
  },
  toggleSearch() { const open = !this.data.searchOpen; this.setData({ searchOpen: open }); if (!open && this.data.query) { clearTimeout(this.searchTimer); this.setData({ query: '' }); this.loadRoutes(true) } },
  inputSearch(event) { clearTimeout(this.searchTimer); this.setData({ query: event.detail.value }); this.searchTimer = setTimeout(() => this.loadRoutes(true), 300) },
  clearSearch() { clearTimeout(this.searchTimer); this.setData({ query: '' }); this.loadRoutes(true) },
  heroChange(event) { this.setData({ heroIndex: event.detail.current }) },
  openTour(event) { const slug = event.detail.slug || event.currentTarget.dataset.slug; if (!slug) return; this.closeSheet(); wx.navigateTo({ url: '/pages/tour-detail/index?slug=' + encodeURIComponent(slug) }) },
  openDestination(event) { wx.navigateTo({ url: '/pages/destination/index?slug=' + encodeURIComponent(event.currentTarget.dataset.slug) }) },
  selectScene(event) { const code = event.currentTarget.dataset.code; const filters = Object.assign({}, this.data.filters, { scene: this.data.filters.scene === code ? '' : code }); this.setData({ filters }); this.updateChips(); this.loadRoutes(true) },
  openRegions() { this.setData({ sheet: { open: true, type: 'regions', title: '选择示例目的地' } }) },
  openMonths() { this.setData({ sheet: { open: true, type: 'months', title: '选择示例月份' } }) },
  applyRegions(event) { this.setData({ 'filters.regions': event.detail.selection }); this.updateChips(); this.closeSheet(); this.loadRoutes(true) },
  applyMonths(event) { this.setData({ 'filters.months': event.detail.selection }); this.updateChips(); this.closeSheet(); this.loadRoutes(true) },
  updateChips() {
    const data = this.data
    const chips = []
    data.filters.regions.forEach(value => { const region = data.home.regions.find(item => item.slug === value); chips.push({ type: 'regions', value, label: region ? region.name : value }) })
    data.filters.months.forEach(value => chips.push({ type: 'months', value, label: value.replace('-', '年') + '月' }))
    if (data.filters.scene) { const scene = data.home.scenes.find(item => item.code === data.filters.scene); chips.push({ type: 'scene', value: data.filters.scene, label: scene ? scene.title : data.filters.scene }) }
    this.setData({ chips })
  },
  removeChip(event) { const chip = this.data.chips[Number(event.currentTarget.dataset.index)]; const filters = Object.assign({}, this.data.filters); if (chip.type === 'scene') filters.scene = ''; else filters[chip.type] = filters[chip.type].filter(value => value !== chip.value); this.setData({ filters }); this.updateChips(); this.loadRoutes(true) },
  clearFilters() { this.setData({ filters: { regions: [], months: [], scene: '' }, chips: [], query: '' }); this.loadRoutes(true) },
  async openRankings() { this.setData({ sheet: { open: true, type: 'rankings', title: '示例线路排序' } }); try { const rankings = await home.getRankings(5); if (!this._unloaded) this.setData({ rankings }) } catch (error) { showError(error) } },
  openPromise(event) { const promise = this.data.home.promises[Number(event.currentTarget.dataset.index)]; this.setData({ selectedPromise: promise, sheet: { open: true, type: 'promise', title: promise.title } }) },
  promiseAction() { this.closeSheet(); wx.pageScrollTo({ selector: '#all-routes', duration: 250, offsetTop: -this.data.navHeight - 12 }) },
  closeSheet() { this.setData({ 'sheet.open': false }) },
  retryRoutes() { this.loadRoutes(true) },
  onShareAppMessage() { return { title: 'tripp · 旅行界面演示', path: '/pages/home/index' } },
  onShareTimeline() { return { title: 'tripp · 旅行界面演示' } },
})
