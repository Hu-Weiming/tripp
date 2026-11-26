// Display-only feedback. The demo has no transport or backend configuration.
function showError(error) {
  wx.showToast({ title: error && error.message || '暂时无法展示，请重试', icon: 'none', duration: 2600 });
}
module.exports = { showError };
