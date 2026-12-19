# 广播频道

**将你的 Telegram Channel 转为微博客。**

---

## ✨ 特性

- **将 Telegram Channel 转为微博客**
- **SEO 友好** `/sitemap.xml`
- **服务端渲染，少量浏览器脚本支持已读状态、返回顶部和可选评论**
- **提供 RSS、Atom 和 JSON Feed** `/rss.xml` `/atom.xml` `/rss.json`

时间线按发布时间合并多个频道，每页最多 24 条。分页链接最多保留最近 8 页的回退状态，并将游标限制在 2048 个字符内；频道较多时会进一步缩短回退窗口，窗口末端可返回首页。RSS 和站点地图使用独立的查询与游标。

内置静态代理仅访问白名单域名，重定向的每一跳都重新校验。图片、音频和视频保持媒体响应，其他内容（包括 HTML 和 SVG）作为隔离下载返回。

### 多频道浏览

配置多个 `CHANNEL` 后，首页提供“全部频道”和单频道切换。默认仍按时间混合展示；点击频道后从该频道第一页开始，搜索、标签、前后翻页和 RSS 都保留所选频道。入口显示 Telegram 的真实频道名称（包括中文名称），名称缓存并复用已有抓取结果；额外的名称请求最多等待 1 秒，超时或读取失败时优先沿用缓存名称，没有缓存才暂时显示用户名。不需要 Bot、频道管理权限或数据库。

- 单频道首页：`/?channel=channel2`
- 单频道搜索：`/search/result?channel=channel2&q=关键词`
- 单频道订阅：`/rss.xml?channel=channel2`、`/atom.xml?channel=channel2` 或 `/rss.json?channel=channel2`
- 标签与频道组合订阅：`/rss.xml?channel=channel2&tag=标签`

只能选择 `CHANNEL` 中已配置的频道，不支持通过 URL 抓取任意频道。选择频道不会改变文章 ID：主频道继续使用 `/posts/123`，其他频道使用 `/posts/channel2-123`。旧混合时间线、订阅和站点地图继续可用。配置 `GOOGLE_SEARCH_SITE` 时，“全部频道”仍使用 Google 搜索，选择频道后使用站内搜索以确保频道范围准确。

### 自动检查

`main`、`hub` 和 `Notes` 分支的推送及 Pull Request 会运行依赖锁定安装、lint、类型检查、测试和构建。这是独立的检查工作流；托管平台自动部署和 Docker 发布仍按各自的配置执行。

## 🪧 演示

### 真实用户

- [面条实验室](https://memo.miantiao.me/)
- [Find Blog👁发现博客](https://broadcastchannel.pages.dev/)
- [Memos 广场 🎪](https://now.memobbs.app/)
- [APPDO 数字生活指南](https://mini.appdo.xyz/)
- [85.60×53.98卡粉订阅/提醒](https://tg.docofcard.com/)
- [新闻在花频道](https://tg.istore.app/)
- [ALL About RSS](https://blog.rss.tips/)
- [Charles Chin's Whisper](https://memo.eallion.com/)
- [PlayStation 新闻转发](https://playstationnews.pages.dev)
- [Yu's Life](https://daily.pseudoyu.com/)
- [Leslie 和朋友们](https://tg.imlg.co/)
- [OKHK 分享](https://tg.okhk.net/)
- [gledos 的微型博客](https://microblogging.gledos.science)
- [Steve Studio](https://tgc.surgeee.me/)
- [LiFePO4:沙雕吐槽](https://lifepo4.top)
- [Hotspot Hourly](https://hourly.top/)
- [大河马中文财经新闻分享](https://a.xiaomi318.com/)
- [\_My. Tricks 🎩 Collection](https://channel.mykeyvans.com)
- [小报童专栏精选](https://xiaobaotong.genaiprism.site/)
- [Fake news](https://fake-news.csgo.ovh/)
- [miyi23's Geekhub资源分享](https://gh.miyi23.top/)
- [Magazine｜期刊杂志｜财新周刊](https://themagazine.top)
- [Remote Jobs & Cooperation](https://share-remote-jobs.vercel.app/)
- [甬哥侃侃侃--频道发布](https://ygkkktg.pages.dev)
- [Fugoou.log](https://fugoou.xyz)
- [Bboysoul的博客](https://tg.bboy.app/)
- [MakerHunter](https://share.makerhunter.com/)
- [ChatGPT/AI新闻聚合](https://g4f.icu/)
- [Abner's memos](https://memos.abnerz6.top/)
- [小众软件的发现](https://talk.appinn.net/)
- [小报童优惠与排行榜](https://youhui.xiaobaoto.com/)
- [热干面拌 10 号土豆泥](https://memo.moran.im/)
- [万事屋工程部](https://t.wanshiwu.fyi/)

### 平台

1. [Cloudflare](https://broadcast-channel.pages.dev/)
2. [Netlify](https://broadcast-channel.netlify.app/)
3. [Vercel](https://broadcast-channel.vercel.app/)

广播频道支持部署在 Cloudflare Pages、Netlify、Vercel 等支持 Node.js SSR 的无服务器平台或者 VPS。
具体教程见[部署你的 Astro 站点](https://docs.astro.build/zh-cn/guides/deploy/)。

## 🧱 技术栈

- 框架：[Astro](https://astro.build/)
- 内容管理系统：[Telegram Channels](https://telegram.org/tour/channels)
- 模板: [Sepia](https://github.com/Planetable/SiteTemplateSepia)

## 🏗️ 部署

### Docker

镜像使用 Node 22，与项目 CI 保持一致；构建时从 `package.json` 的 `packageManager` 字段读取并安装指定版本的 pnpm，不依赖基础镜像预装 Corepack。

1. `docker pull ghcr.io/miantiao-me/broadcastchannel:main`
2. `docker run -d --name broadcastchannel -p 4321:4321 -e CHANNEL=miantiao_me ghcr.io/miantiao-me/broadcastchannel:main`

### Serverless

1. [Fork](https://github.com/miantiao-me/BroadcastChannel/fork) 此项目到你 GitHub
2. 在 Cloudflare Pages/Netlify/Vercel 创建项目
3. 选择 `BroadcastChannel` 项目和 `Astro` 框架
4. 配置环境变量 `CHANNEL` 为你的频道名称。此为最小化配置，更多配置见下面的配置项
5. 保存并部署
6. 绑定域名（可选）。
7. 更新代码，参考 GitHub 官方文档 [从 Web UI 同步分叉分支](https://docs.github.com/zh/pull-requests/collaborating-with-pull-requests/working-with-forks/syncing-a-fork#syncing-a-fork-branch-from-the-web-ui)。

### Cloudflare Pages

Cloudflare Pages 部署使用 Astro 5 和 `@astrojs/cloudflare` v12 的 Pages SSR 适配器。构建命令填写 `pnpm build`，构建输出目录填写 `dist`，并在 Pages 环境变量中配置 `CHANNEL` 等变量。

Cloudflare 专用 Worker 入口会使用 `caches.default` 缓存公开页面、RSS 和站点地图。缓存命中发生在 Astro 路由和渲染之前；缓存键保留完整 URL（包含频道、搜索、标签与分页参数），每次构建自动更换命名空间。HTML 的边缘 TTL 为 30 分钟，订阅沿用各路由的 TTL。Cache API 不执行 `stale-while-revalidate`，过期后由下次请求重新生成；不同数据中心的缓存也不共享。

带 Cookie、Authorization、Range 或强制重新验证指令的请求绕过缓存；错误、重定向、`Set-Cookie`、`Vary`、私有或禁止缓存的响应不会写入。公开响应可用 `X-Response-Cache: MISS/HIT/BYPASS` 检查缓存路径，Cookie 等在入口直接绕过的请求没有该响应头。缓存未命中时，对没有 ETag 的响应读取正文并计算 SHA-256 弱 ETag；内容相同则重新填充后仍保持一致。命中时直接使用已保存的 ETag，条件 GET/HEAD 可返回 304，不重新读取或散列正文。

代码块由服务端输出经过转义的 `<pre><code>`，保留缩进、换行和语言标注。浏览器在代码块接近视口时，通过一个 Web Worker 按需加载 Prism 及对应语法恢复着色；没有语言标注时才加载 flourite 识别。高亮不在 Cloudflare 请求路径执行，也不占用浏览器主线程做识别和分词。禁用 JavaScript、Worker 加载失败、未知语言或超过 100,000 个字符的代码块仍显示纯文本。没有代码块的页面不会加载高亮 Worker 和语法库；订阅保持经过清洗的可读代码文本。

Telegram 解析结果按源页面复用，进程内缓存只保存只读对象，以约 8 MiB 的估算预算和 256 条目双重限制代替整页 JSON 序列化记账；该预算不是 Worker 总堆内存的保证。Cloudflare 入口为兼容 Astro 5 与 Workers 的流式输出问题而缓冲完整响应，缓存填充时的内容哈希也需要读取正文，因此冷请求仍有额外的首字节延迟和内存成本，详见验证记录。

性能测量、Cloudflare 本地验证及上线验收步骤见 [Cloudflare CPU 优化验证](docs/cloudflare-cpu.md)。免费套餐的 10ms CPU 限制仍适用于缓存未命中的请求，本地基准不能替代部署后的 CPU 分位数和错误统计。

## ⚒️ 配置

```env
## Telegram 频道用户名，必须配置。 t.me/ 后面那串字符
## 支持配置多个频道，使用英文逗号分割，例如：channel1,channel2
## 注意：配置在第一个位置的是“主频道”，主频道发布的内容 URL 和 RSS 不会带频道前缀（如 /posts/123），以保证老链接向下兼容
## 后续的其他频道会带上频道前缀（如 /posts/channel2-123）
CHANNEL=miantiao_me

## 语言和时区设置，使用 Intl/BCP 47 语言代码，例如 zh-CN 或 en
LOCALE=zh-CN
TIMEZONE=Asia/Shanghai

## 站点品牌信息，留空时使用 Telegram 频道信息
SITE_NAME=茉灵智库
SITE_LOGO=https://example.com/logo.png
SITE_DESCRIPTION=聚合 Telegram 频道内容的微型知识库

## 社交媒体用户名
TELEGRAM=miantiao-me
TWITTER=miantiao-me
GITHUB=miantiao-me
MASTODON=mastodon.social/@Mastodon
BLUESKY=bsky.app

## 下面两个社交媒体需要为 URL
DISCORD=https://DISCORD.com
PODCAST=https://PODCAST.com
## 兼容旧变量名 PODCASRT，建议新部署使用 PODCAST
PODCASRT=https://PODCAST.com

## 头部尾部代码注入，支持 HTML
FOOTER_INJECT=
HEADER_INJECT=

## 顶部公告横幅
SHOW_BANNER=true
BANNER_TEXT=请确保网络环境可正常访问订阅链接。部分链接需代理环境下导入，请自行筛选可用节点，可以点击评论区查看其中分享的节点是否可用！请勿相信网站中的任何广告！

## SEO 配置项，可不让搜索引擎索引内容
NOFOLLOW=false
NOINDEX=false

## 隐藏 Telegram 频道简介
HIDE_DESCRIPTION=false

## Telegram 主机名称和静态资源代理，不建议修改
# 默认使用 telegram.me；可按需覆盖为 telegram.dog
TELEGRAM_HOST=telegram.dog
STATIC_PROXY=

## 启用谷歌站内搜索
GOOGLE_SEARCH_SITE=memo.miantiao.me

## 启用标签页, 标签使用英文逗号分割
TAGS=标签A,标签B,标签C

## 展示评论
COMMENTS=true

## 展示 Reactions
REACTIONS=true

## 链接页面中的超链接, 使用英文逗号和分号分割
LINKS=Title1,URL1;Title2,URL3;Title3,URL3;

## 侧边栏导航项, 使用英文逗号和分号分割
NAVS=Title1,URL1;Title2,URL3;Title3,URL3;

## 启用 RSS 美化
RSS_BEAUTIFY=true

## 过滤所有包含图片的帖子（常用于过滤广告）
FILTER_IMAGES=true

## 过滤 Telegram 文件消息
FILTER_FILES=true

## 过滤包含特定关键词的帖子，使用英文逗号分割
AD_KEYWORDS=广告,推广,赞助
```

## 站点地址与 SEO

本仓库的部署分支已在各自的 `astro.config.mjs` 中设置正式站点地址：

| 远程分支                | 正式站点地址                 |
| ----------------------- | ---------------------------- |
| `main`                  | `https://clash.88lin.eu.org` |
| `hub`                   | `https://hub.88lin.eu.org`   |
| `Notes`（本地 `notes`） | `https://learn.88lin.eu.org` |

分支间同步代码时，请保留各自的 `site` 值。更换域名或部署自己的站点时，修改该配置，或在构建命令中覆盖地址；本地 preview 可覆盖为 `http://127.0.0.1:4321`：

```sh
pnpm build --site https://example.com
```

该地址用于 canonical、Open Graph、RSS 和站点地图中的绝对链接。当前 Node 适配器会校验请求主机；未配置站点地址时，Node 部署或本地 preview 中的绝对链接可能回落到 `http://localhost`。`SITE_NAME` 只设置显示名称，不能代替 `site`。修改站点地址后需要重新构建。

`SERVER_ADAPTER` 可覆盖构建平台检测，支持 `node`、`vercel`、`cloudflare_pages`、`netlify`、`edgeone`。容器构建可设置 `DOCKER=true` 来启用 SSR 依赖打包；其他场景请保持未设置，当前实现中字符串 `false` 也会启用该选项。这两项由 Astro 配置直接读取构建进程的环境变量，请在托管平台或 shell 中设置，仅写入 `.env` 不会自动生效。站点地址仍需使用上面的 `site` 配置或 `--site` 参数，项目没有把 `.env` 中的 `SITE` / `SITE_URL` 映射到该配置。

## 品牌自定义

默认情况下，站点标题和 logo 会从 Telegram 主频道读取。如果你不想使用频道名称和频道头像，可以配置站点品牌信息：

```env
SITE_NAME=茉灵智库
SITE_LOGO=https://example.com/logo.png
SITE_DESCRIPTION=聚合 Telegram 频道内容的微型知识库
```

- `SITE_NAME` 会覆盖导航标题、SEO 标题、RSS 标题和 manifest 名称。
- `SITE_LOGO` 会覆盖导航 logo、单篇页 breadcrumb logo、分享图和 manifest 图标。支持完整 URL，也支持站内路径，例如 `/logo.png`。
- `SITE_DESCRIPTION` 会覆盖 SEO 描述和 RSS 描述。
- `HIDE_DESCRIPTION` 保持原行为，只控制是否展示 Telegram 频道简介；它不会被 `SITE_DESCRIPTION` 替代。

## 🙋🏻 常问问题

1. 为什么部署后内容为空？
   - 检查频道是否是公开的，必须是公开的
   - 频道用户名是字符串，不是数字
   - 关闭频道 Restricting Saving Content 设置项
   - 修改完环境变量后需要重新部署
   - Telegram 会屏蔽一些敏感频道的公开展示， 可以通过访问 `https://t.me/s/频道用户名` 确认
