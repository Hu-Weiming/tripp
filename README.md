# tripp

A small, offline **native WeChat mini-program frontend** for exploring travel UI patterns. 原生微信小程序旅行界面示例，使用 JavaScript、WXML 和 WXSS，无第三方运行依赖。

包含从一个完整项目中独立整理的公开浏览部分：

- 首页：主推卡片、示例排序、搜索、目的地／月份／场景组合筛选。
- 目的地页：分类标签和线路列表。
- 线路详情：图片浏览、团期选择、逐日行程和费用折叠面板。
- 通用组件：自定义导航、底部抽屉、卡片和筛选器。

所有线路、日期、价格及介绍均为手写的**虚构演示内容**，不对应真实可购买产品。三张风景插画为本仓库自制 SVG；图标同样使用本地 SVG，不请求外部图片。示例不包含账号、支付、咨询留资、运营后台或业务后端。

## 运行

1. 克隆本仓库。
2. 在微信开发者工具中导入 `miniprogram/`。
3. 配置里的 `touristappid` 为占位符；按工具提供的测试模式使用，或填入你自己的测试 AppID。个性化本机设置不要提交。
4. 从 `pages/home/index` 开始预览。数据由本地 service 模块返回，无需启动服务器。

项目采用 750rpx 布局，自定义导航读取运行时胶囊与状态栏尺寸。代码检查与离线编译不能替代不同设备上的安全区、手势、字体及 SVG 兼容性验证。

## 代码结构

```text
miniprogram/
  pages/          home / destination / tour-detail
  components/     导航、抽屉、筛选器、卡片
  data/           合成演示目录
  services/       本地查询、筛选、分页
  assets/         本地 SVG 图标与原创插画
  utils/          日期、价格、错误提示
scripts/          源码完整性检查
tests/            离线行为检查
```

修改 `data/catalog.js` 可更换演示内容，页面通过 `services/home.js` 和 `services/tour.js` 读取。新增服务时请自行实现真实数据校验、授权和错误处理；本示例没有这些业务能力。

## 检查

Node.js 20 或更新版本；这些命令无需安装 npm 依赖：

```sh
npm run check
npm test
```

可选：本机已安装微信编译工具时，将 `WECHAT_COMPILER_DIR` 指向包含 `wcc` / `wcsc` 的目录，再执行 `node scripts/check.cjs --native`。输出默认位于系统临时目录，可用 `TRIPP_CHECK_OUTPUT` 指定；在空间受限的环境中先将 `TEMP` / `TMP` 和输出目录设到合适的磁盘。

## License

[MIT](LICENSE)
