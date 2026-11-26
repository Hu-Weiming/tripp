const BACKDROP_MAX_OPACITY = 0.42;
const DISMISS_DISTANCE_PX = 96;
const DISMISS_VELOCITY_PX_MS = 0.45;
const EXIT_DURATION_MS = 320;

function syncPageTabBar(hidden) {
  const pages = getCurrentPages();
  const current = pages && pages.length ? pages[pages.length - 1] : null;
  if (current && typeof current.getTabBar === 'function') {
    const tabBar = current.getTabBar();
    if (tabBar && typeof tabBar.setData === 'function') {
      tabBar.setData({ hidden: Boolean(hidden) });
    }
  }
}

Component({
  options: { addGlobalClass: true, multipleSlots: true },

  properties: {
    show: {
      type: Boolean,
      value: false,
      observer(next) {
        if (next) {
          this._openSheet();
        } else {
          this._closeSheetVisual();
        }
      }
    },
    title: {
      type: String,
      value: ''
    },
    scrollable: {
      type: Boolean,
      value: true
    },
    closeOnOverlay: {
      type: Boolean,
      value: true
    }
  },

  data: {
    rendered: false,
    visible: false,
    dragging: false,
    dragY: 0,
    backdropOpacity: 0
  },

  lifetimes: {
    attached() {
      this._tabBarLocked = false;
      this._scrollTop = 0;
      this._dragMode = '';
      this._startY = 0;
      this._startX = 0;
      this._lastY = 0;
      this._lastTime = 0;
      this._velocity = 0;
      this._lastFrameTime = 0;
      if (this.data.show) {
        this._openSheet();
      }
    },
    detached() {
      this._clearTimers();
      this._setTabBarLock(false);
    }
  },

  methods: {
    noop() {},

    _clearTimers() {
      if (this._enterTimer) {
        clearTimeout(this._enterTimer);
        this._enterTimer = null;
      }
      if (this._exitTimer) {
        clearTimeout(this._exitTimer);
        this._exitTimer = null;
      }
    },

    _setTabBarLock(locked) {
      const app = getApp();
      if (!app) return;
      if (typeof app._openSheetCount !== 'number') {
        app._openSheetCount = 0;
      }
      if (locked && !this._tabBarLocked) {
        this._tabBarLocked = true;
        app._openSheetCount += 1;
        syncPageTabBar(true);
      } else if (!locked && this._tabBarLocked) {
        this._tabBarLocked = false;
        app._openSheetCount = Math.max(0, app._openSheetCount - 1);
        if (app._openSheetCount === 0) {
          syncPageTabBar(false);
        }
      }
    },

    _openSheet() {
      this._clearTimers();
      this._scrollTop = 0;
      this._dragMode = '';
      this._setTabBarLock(true);

      this.setData({
        rendered: true,
        dragging: false,
        dragY: 0
      });

      this._enterTimer = setTimeout(() => {
        this._enterTimer = null;
        if (!this.data.show) return;
        this.setData({
          visible: true,
          backdropOpacity: BACKDROP_MAX_OPACITY
        });
      }, 24);
    },

    _closeSheetVisual() {
      this._clearTimers();
      this._dragMode = '';
      this._setTabBarLock(false);

      if (!this.data.rendered) return;
      this.setData({
        visible: false,
        dragging: false,
        backdropOpacity: 0
      });

      this._exitTimer = setTimeout(() => {
        this._exitTimer = null;
        if (this.data.show) return;
        this.setData({
          rendered: false,
          dragY: 0
        });
      }, EXIT_DURATION_MS);
    },

    close() {
      if (!this.data.visible && !this.data.show) return;
      this._closeSheetVisual();
      this.triggerEvent('close');
    },

    onBackdropTap() {
      if (!this.data.closeOnOverlay) return;
      this.close();
    },

    onBodyScroll(event) {
      this._scrollTop = event.detail ? event.detail.scrollTop : 0;
    },

    _beginDrag(touch, mode) {
      this._dragMode = mode;
      this._startY = touch.clientY;
      this._startX = touch.clientX;
      this._lastY = touch.clientY;
      this._lastTime = Date.now();
      this._velocity = 0;
      this._lastFrameTime = 0;
    },

    _applyDragOffset(dy) {
      const now = Date.now();
      const dt = Math.max(1, now - this._lastTime);
      const currentY = this._startY + dy;
      this._velocity = (currentY - this._lastY) / dt;
      this._lastY = currentY;
      this._lastTime = now;

      // Throttle rapid JSBridge updates while keeping drag responsive
      if (now - this._lastFrameTime < 12) return;
      this._lastFrameTime = now;

      let dragY = 0;
      let backdropOpacity = BACKDROP_MAX_OPACITY;
      if (dy >= 0) {
        dragY = Math.round(dy);
        backdropOpacity = Number(
          Math.max(0.06, BACKDROP_MAX_OPACITY * (1 - dy / 420)).toFixed(3)
        );
      } else {
        // Apple iOS upward rubber-band resistance
        dragY = -Math.min(18, Math.round(Math.pow(-dy, 0.62)));
      }

      this.setData({
        dragging: true,
        dragY,
        backdropOpacity
      });
    },

    _finishDrag() {
      if (!this.data.dragging) {
        this._dragMode = '';
        return;
      }
      const { dragY } = this.data;
      const shouldDismiss =
        dragY >= DISMISS_DISTANCE_PX ||
        (this._velocity >= DISMISS_VELOCITY_PX_MS && dragY > 24);

      this._dragMode = '';
      if (shouldDismiss) {
        try {
          wx.vibrateShort({ type: 'light' });
        } catch (e) {}
        this.close();
      } else {
        this.setData({
          dragging: false,
          dragY: 0,
          backdropOpacity: BACKDROP_MAX_OPACITY
        });
      }
    },

    // Top grabber + header: always draggable immediately
    onHandleTouchStart(event) {
      const touch = event.touches && event.touches[0];
      if (!touch) return;
      this._beginDrag(touch, 'handle');
    },

    onHandleTouchMove(event) {
      if (this._dragMode !== 'handle') return;
      const touch = event.touches && event.touches[0];
      if (!touch) return;
      const dy = touch.clientY - this._startY;
      this._applyDragOffset(dy);
    },

    onHandleTouchEnd() {
      if (this._dragMode !== 'handle') return;
      this._finishDrag();
    },

    // Body scroll-view: hand off to sheet pull-down when scrolled to top
    onBodyTouchStart(event) {
      const touch = event.touches && event.touches[0];
      if (!touch) return;
      if (this._scrollTop <= 2) {
        this._beginDrag(touch, 'body-candidate');
      } else {
        this._dragMode = '';
      }
    },

    onBodyTouchMove(event) {
      if (this._dragMode !== 'body-candidate' && this._dragMode !== 'body') return;
      const touch = event.touches && event.touches[0];
      if (!touch) return;
      const dy = touch.clientY - this._startY;
      const dx = touch.clientX - this._startX;

      if (this._dragMode === 'body-candidate') {
        if (this._scrollTop > 2 || dy < -4) {
          this._dragMode = '';
          return;
        }
        if (dy > 8 && Math.abs(dy) > Math.abs(dx)) {
          this._dragMode = 'body';
        } else {
          return;
        }
      }

      if (this._dragMode === 'body') {
        this._applyDragOffset(Math.max(0, dy));
      }
    },

    onBodyTouchEnd() {
      if (this._dragMode !== 'body' && this._dragMode !== 'body-candidate') return;
      this._finishDrag();
    }
  }
});
