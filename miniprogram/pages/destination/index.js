const tourService = require('../../services/tour')
const { showError } = require('../../utils/request')

Page({
  data: { loading: true, error: '', region: null, tours: [], visibleTours: [], subTags: [], selectedTag: '全部', navHeight: 68, heroHeight: 235, navTransparent: true },
  onLoad(options) {
    this._slug = options.slug || ''
    const system = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    this.setData({ navHeight: getApp().globalData.navHeight, heroHeight: system.windowWidth * 10 / 16 })
    wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
    this.loadRegion()
  },
  onShow() { if (this._loaded) this.loadRegion(false) },
  onPullDownRefresh() { return this.loadRegion(false).finally(() => wx.stopPullDownRefresh()) },
  onPageScroll(event) { const transparent = event.scrollTop < this.data.heroHeight - this.data.navHeight; if (transparent !== this.data.navTransparent) this.setData({ navTransparent: transparent }) },
  onUnload() { this._unloaded = true; this._loadSequence = (this._loadSequence || 0) + 1 },
  async loadRegion(showLoading = true) {
    if (!this._slug) { this.setData({ loading: false, error: '未找到示例目的地，请返回首页选择。' }); return }
    const sequence = (this._loadSequence || 0) + 1
    this._loadSequence = sequence
    if (showLoading) this.setData({ loading: true, error: '' })
    try {
      const result = await tourService.getRegion(this._slug)
      if (this._unloaded || sequence !== this._loadSequence) return
      const subTags = ['全部', ...(result.region.subTags || []).filter(tag => tag !== '全部')]
      const selectedTag = subTags.includes(this.data.selectedTag) ? this.data.selectedTag : '全部'
      const tours = result.tours || []
      this.setData({ region: result.region, tours, subTags, selectedTag, visibleTours: this.filterTours(tours, selectedTag), loading: false, error: '' })
      this._loaded = true
    } catch (error) {
      if (this._unloaded || sequence !== this._loadSequence) return
      this.setData({ loading: false, error: this.data.region ? '' : (error.message || '无法加载本地示例。') })
      showError(error)
    }
  },
  retry() { this.loadRegion() },
  filterTours(tours, tag) { return tag === '全部' ? tours : tours.filter(tour => (tour.subTags || []).includes(tag)) },
  selectTag(event) { const tag = event.currentTarget.dataset.tag; if (!this.data.subTags.includes(tag) || tag === this.data.selectedTag) return; this.setData({ selectedTag: tag, visibleTours: this.filterTours(this.data.tours, tag) }) },
  clearTag() { this.setData({ selectedTag: '全部', visibleTours: this.data.tours }) },
  openTour(event) { const slug = event.detail.slug || event.currentTarget.dataset.slug; if (slug) wx.navigateTo({ url: `/pages/tour-detail/index?slug=${encodeURIComponent(slug)}` }) },
  onShareAppMessage() { const region = this.data.region || {}; return { title: region.name ? `${region.name} · tripp 目的地演示` : 'tripp · 目的地演示', path: `/pages/destination/index?slug=${encodeURIComponent(this._slug || '')}` } },
  onShareTimeline() { return { title: this.onShareAppMessage().title, query: `slug=${encodeURIComponent(this._slug || '')}` } },
})
