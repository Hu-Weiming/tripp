const tourService = require('../../services/tour')
const format = require('../../utils/format')
const { showError } = require('../../utils/request')

function routeParts(value) {
  const transport = []
  const main = String(value || '').replace(/\s*-\(([^)]+)\)-\s*/g, (_, part) => {
    transport.push(part)
    return ' → '
  }).replace(/\s+-\s+/g, ' → ')
  return { routeMain: main, transport: transport.join(' · ') }
}

function feeRows(values) {
  return format.feeParts(values || []).map((part, key) => ({
    ...part,
    key,
    body: part.body === undefined ? part.text : part.body,
  }))
}

Page({
  data: {
    loading: true,
    error: '',
    tour: null,
    navHeight: 88,
    galleryHeight: 235,
    navTransparent: true,
    galleryIndex: 0,
    activeTab: 'overview',
    tabs: [
      { key: 'overview', title: '亮点概览' },
      { key: 'daily', title: '每日行程' },
      { key: 'fees', title: '费用须知' },
      { key: 'notes', title: '示例提示' },
    ],
    activeDateIdx: 0,
    activeDate: null,
    dates: [],
    gallery: [],
    adultPriceText: '',
    childPriceText: '',
    overviewRows: [],
    itinerary: [],
    feesIncluded: [],
    feesExcluded: [],
    warnings: [],
    precautions: [],
    conventions: { domestic: [], outbound: [] },
    domesticOpen: true,
    outboundOpen: false,
    visaShort: '',
    dateScrollTarget: '',
    sheet: { open: false, type: '', title: '' },
  },

  onLoad(options) {
    this._slug = options.slug || ''
    this._lastScrollTop = 0
    const app = getApp()
    const system = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    this.setData({
      navHeight: app.globalData.navHeight || (system.statusBarHeight || 24) + 44,
      galleryHeight: system.windowWidth * 10 / 16,
    })
    wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
    this.loadTour()
  },

  onShow() {
    if (this._loaded) this.loadTour(false)
  },

  onPullDownRefresh() {
    return this.loadTour(false).finally(() => wx.stopPullDownRefresh())
  },

  onPageScroll(event) {
    this._lastScrollTop = event.scrollTop
    const transparent = event.scrollTop < this.data.galleryHeight - this.data.navHeight
    if (transparent !== this.data.navTransparent) this.setData({ navTransparent: transparent })
  },

  async loadTour(showLoading = true) {
    if (!this._slug) {
      this.setData({ loading: false, error: '未找到示例线路，请返回首页选择。' })
      return
    }
    const sequence = (this._loadSequence || 0) + 1
    this._loadSequence = sequence
    if (showLoading) this.setData({ loading: true, error: '' })
    try {
      const [tour, bootstrap] = await Promise.all([
        tourService.getTour(this._slug),
        getApp().loadBootstrap().catch(() => ({})),
      ])
      if (sequence !== this._loadSequence || this._unloaded) return
      const selectedDate = this.data.activeDate && this.data.activeDate.date
      const dates = (tour.dates || []).map(date => ({
        ...date,
        shortDate: String(date.date).slice(5),
        priceText: format.price(date.price),
        available: date.status === 'open' && date.seatsLeft > 0,
      }))
      const found = dates.findIndex(date => date.date === selectedDate)
      const firstAvailable = dates.findIndex(date => date.available)
      const activeDateIdx = found >= 0 && dates[found].available ? found : Math.max(0, firstAvailable)
      const gallery = tour.gallery && tour.gallery.length ? tour.gallery : (tour.coverImage ? [tour.coverImage] : [])
      this.setData({
        tour,
        dates,
        gallery,
        galleryIndex: Math.min(this.data.galleryIndex, Math.max(gallery.length - 1, 0)),
        overviewRows: (tour.overviewTable || []).map(row => ({ ...row, ...routeParts(row.route) })),
        feesIncluded: feeRows(tour.feesIncluded),
        feesExcluded: feeRows(tour.feesExcluded),
        warnings: feeRows(tour.warnings),
        precautions: feeRows(tour.precautions),
        conventions: bootstrap.civilizedConventions || { domestic: [], outbound: [] },
        visaShort: String(tour.visaLevel || '').split('（')[0],
        loading: false,
        error: '',
      })
      this.applyDate(activeDateIdx)
      this._loaded = true
    } catch (error) {
      if (sequence !== this._loadSequence || this._unloaded) return
      this.setData({ loading: false, error: this.data.tour ? '' : (error.message || '无法加载本地示例。') })
      showError(error)
    }
  },

  onUnload() {
    this._unloaded = true
    this._loadSequence = (this._loadSequence || 0) + 1
  },

  retry() {
    this.loadTour()
  },

  onGalleryChange(event) {
    this.setData({ galleryIndex: event.detail.current })
  },

  previewGallery(event) {
    const index = Number(event.currentTarget.dataset.index || 0)
    if (this.data.gallery.length) wx.previewImage({ current: this.data.gallery[index], urls: this.data.gallery })
  },

  previewSpot(event) {
    const current = event.currentTarget.dataset.src
    if (current) wx.previewImage({ current, urls: [current] })
  },

  applyDate(index) {
    const { tour, dates } = this.data
    if (!tour) return
    const selectedIndex = Math.max(0, Math.min(Number(index) || 0, Math.max(dates.length - 1, 0)))
    const activeDate = dates[selectedIndex] || null
    const itinerary = format.itineraryDays(tour, activeDate ? activeDate.date : '').map(day => ({
      ...day,
      ...routeParts(day.route),
      mealsText: day.missing ? '' : ['早餐', '午餐', '晚餐'].map((label, i) => `${label}${day.meals && day.meals[['b', 'l', 'd'][i]] ? '含' : '不含'}`).join(' · '),
    }))
    this.setData({
      activeDateIdx: selectedIndex,
      activeDate,
      adultPriceText: format.price(activeDate ? activeDate.price : tour.minPrice),
      childPriceText: format.price(activeDate ? activeDate.childPrice : tour.childPrice),
      itinerary,
      dateScrollTarget: `departure-${selectedIndex}`,
    })
  },

  selectDate(event) {
    const value = event.detail && event.detail.index !== undefined ? event.detail.index : event.currentTarget.dataset.index
    const date = this.data.dates[Number(value)]
    if (!date || !date.available) {
      wx.showToast({ title: '这个示例团期不可选择', icon: 'none' })
      return
    }
    this.applyDate(value)
    if (this.data.sheet.open) this.closeSheet()
  },

  openDates() {
    this.setData({ sheet: { open: true, type: 'dates', title: '选择示例团期' } })
  },

  switchDetailTab(event) {
    const key = event.currentTarget.dataset.tab
    if (!this.data.tabs.some(tab => tab.key === key)) return
    this.setData({ activeTab: key })
    // Keep the selected panel visible when changing tabs after a long daily list.
    wx.createSelectorQuery().in(this).select('.detail-top-stack').boundingClientRect(rect => {
      if (rect && rect.bottom < this.data.navHeight) {
        wx.pageScrollTo({ scrollTop: Math.max(0, this._lastScrollTop + rect.bottom - this.data.navHeight), duration: 180 })
      }
    }).exec()
  },

  closeSheet() {
    this.setData({ 'sheet.open': false })
  },

  toggleConvention(event) {
    const key = event.currentTarget.dataset.key
    if (key === 'domestic' || key === 'outbound') this.setData({ [`${key}Open`]: !this.data[`${key}Open`] })
  },

  onShareAppMessage() {
    const tour = this.data.tour || {}
    return { title: tour.title || 'tripp · 示例线路', path: `/pages/tour-detail/index?slug=${encodeURIComponent(this._slug || '')}` }
  },

  onShareTimeline() {
    const tour = this.data.tour || {}
    return { title: tour.title || 'tripp · 示例线路', query: `slug=${encodeURIComponent(this._slug || '')}` }
  },
})
