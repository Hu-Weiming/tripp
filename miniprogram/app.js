const home = require('./services/home');
App({
  globalData: { bootstrap: null, navHeight: 68, statusBarHeight: 24, navBodyHeight: 44, capsuleWidth: 88 },
  onLaunch() {
    const window = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
    const status = window.statusBarHeight || 24;
    const menu = wx.getMenuButtonBoundingClientRect ? wx.getMenuButtonBoundingClientRect() : null;
    const body = menu && menu.height ? (menu.top - status) * 2 + menu.height : 44;
    Object.assign(this.globalData, { statusBarHeight: status, navBodyHeight: body, navHeight: status + body, capsuleWidth: menu ? window.windowWidth - menu.left + 8 : 96 });
  },
  loadBootstrap(force = false) {
    if (!force && this.globalData.bootstrap) return Promise.resolve(this.globalData.bootstrap);
    if (!force && this.bootstrapPromise) return this.bootstrapPromise;
    this.bootstrapPromise = home.getBootstrap().then(data => { this.globalData.bootstrap = data; return data; }).finally(() => { this.bootstrapPromise = null; });
    return this.bootstrapPromise;
  }
});
