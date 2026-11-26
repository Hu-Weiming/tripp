// A small JavaScript page model harness, not a WeChat renderer or simulator.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../miniprogram');
const clone = value => JSON.parse(JSON.stringify(value));

function loadPage(name) {
  let definition, instance;
  const cache = new Map();
  const events = [];
  const app = {
    globalData: { navHeight: 68, statusBarHeight: 24, navBodyHeight: 44, capsuleWidth: 88 },
    loadBootstrap: () => load(path.join(root, 'services/home.js')).getBootstrap(),
  };
  const wx = {
    navigateTo: options => events.push({ type: 'navigate', url: options.url }),
    navigateBack: () => events.push({ type: 'back' }),
    reLaunch: options => events.push({ type: 'home', url: options.url }),
    showToast: options => events.push({ type: 'toast', title: options.title }),
    previewImage: options => events.push({ type: 'preview', urls: options.urls }),
    pageScrollTo() {}, stopPullDownRefresh() {}, nextTick: callback => callback(),
    showShareMenu() {},
    createSelectorQuery: () => {
      const query = { in: () => query, select: () => query, boundingClientRect: callback => { callback({ top: 0, bottom: 400, height: 400 }); return query; }, exec() {} };
      return query;
    },
    getWindowInfo: () => ({ windowWidth: 375, windowHeight: 812, statusBarHeight: 24 }),
  };
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} }; cache.set(file, module);
    const context = vm.createContext({
      module, exports: module.exports, wx, getApp: () => app,
      getCurrentPages: () => instance ? [instance] : [],
      Page: value => { definition = value; },
      setTimeout, clearTimeout,
      require: relative => {
        if (!relative.startsWith('.')) throw new Error('Only local demo modules are permitted');
        const target = path.resolve(path.dirname(file), relative) + '.js';
        if (path.relative(root, target).startsWith('..')) throw new Error('Module outside the demo');
        return load(target);
      },
    });
    new vm.Script(fs.readFileSync(file, 'utf8'), { filename: path.relative(root, file) }).runInContext(context);
    return module.exports;
  }
  load(path.join(root, 'pages', name, 'index.js'));
  if (!definition) throw new Error('Page definition not found');
  instance = { data: clone(definition.data || {}), getTabBar: () => null };
  instance.setData = patch => {
    for (const [key, value] of Object.entries(patch)) {
      const keys = key.replace(/\[(\d+)\]/g, '.$1').split('.');
      let target = instance.data;
      keys.slice(0, -1).forEach((part, index) => { if (!target[part]) target[part] = /^\d+$/.test(keys[index + 1]) ? [] : {}; target = target[part]; });
      target[keys.at(-1)] = value;
    }
  };
  for (const [key, value] of Object.entries(definition)) if (typeof value === 'function') instance[key] = value.bind(instance);
  return { page: instance, events, clone };
}
module.exports = { loadPage };
