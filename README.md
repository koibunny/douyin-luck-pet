# 今日好运宠物屋

每日抽签 + 宠物养成的抖音兴趣卡，包含兴趣卡、兴趣卡落地页和服务端。

公开源码包含真机兼容性与命名内容安全修复：宠物始终留在画面中央，抽签、喂养、陪玩、换装四个入口固定在底部，常用操作无需上下滑动。

<p>
  <img src="docs/images/pet-room.png" width="280" alt="单屏宠物屋实际预览">
  <img src="docs/images/pet-naming.png" width="280" alt="宠物命名实际预览">
</p>

## 已实现玩法

- 五种伙伴：猫、狗、兔子、恐龙、青蛙。
- 独立命名：首次领养时输入 1–8 个汉字、字母或数字，之后可以免费改名，每只宠物保存自己的名字。领养和改名通过平台文字检测后保存，旧名字展示前也需检测。
- 每日抽签：随机娱乐祝福，当日结果固定，首次抽取获得 20 好运值；可以查看历史签册。
- 喂养：每日免费主粮、背包饼干与布丁，显示进食表情、食碗、爱心及实际亲密增量。
- 陪玩：在原场景中进行 10 秒接星小游戏，每日首次达标获得 10 好运值。
- 换装：点选即时试穿，用好运值兑换头饰、领饰和专属玩具，已拥有物品可反复使用。
- 成长：饱腹、亲密与成长阶段随照料变化，按北京时间重置每日额度。
- 分享封面：固定主题图与固定文案，提供横版和5:4适配版，不带玩家名字。图片与文案已完成平台检测；好友聊天里的最终呈现仍需抖音真机核验。
- 存档：账号维度保存宠物、名字、积分和物品，写操作有幂等收据及事务保护。

祝福仅用于娱乐。好运值是游戏内积分，不能充值、交易或兑换现金。当前版本的抽签通过点击触发，分享不发放积分。

## 目录

| 路径 | 内容 |
| --- | --- |
| `opencard/` | 兴趣卡界面、运行适配与数据类型 |
| `src/` | 兴趣卡落地页、单屏布局和交互控制 |
| `server/src/game/` | 游戏规则、目录、存档、动作接口 |
| `server/src/card-data/` | 统一展示数据接口 |
| `server/sql/` | 数据库表结构，不含玩家数据 |
| `closed-domain-server/` | 平台模板中的配套服务 |
| `feed/` | 平台外壳及发布配置 |
| `test/game-rules.mjs` | 20 项实际游戏规则测试 |
| `test/*.json` | 平台浏览器交互与截图步骤 |
| `assets/` | 宠物、小屋与反应姿态源素材 |
| `artifacts/design-v2/` | 已确认的设计稿及交互方案 |
| `docs/` | 部署说明与实际页面截图 |

## 开发与运行

项目使用 React、TypeScript、Taro、NestJS 和 MySQL，运行依赖抖音兴趣卡 SDK、平台登录与数据库环境。

1. 在抖音创作者中心创建自己的兴趣卡工程，用官方 `interest-card-cli` 拉取到本地。
2. 将本仓库业务源码合入自己的平台工程，保留该工程生成的连接信息和应用配置。
3. 配置自己的应用 ID、落地页地址、素材和数据库。公开版 `feed/feed-card.json` 的 `AppID`、`CardAppID`、`PageURL` 已清空，需要由自己的平台工程回填。
4. 在自己的平台工程目录同步、校验并生成真机预览：

```sh
interest-card-cli upgrade --check --json
interest-card-cli push --message "更新好运宠物屋" --caller-agent=other --json
interest-card-cli verify --full --json
interest-card-cli preview --no-vconsole --json
```

不要把平台连接文件、登录状态或数据库密码提交到仓库。环境变量字段见 [`.env.example`](.env.example)，详细说明见 [部署说明](docs/DEPLOYMENT.md)。

## 游戏规则测试

使用 Node.js 24，在仓库根目录执行，无需安装依赖：

```sh
node --experimental-vm-modules test/game-rules.mjs
node --experimental-vm-modules test/pet-name-compatibility.mjs
node --experimental-vm-modules --test test/content-safety.mjs
```

测试直接加载游戏引擎源文件，覆盖每日奖励、兑换、喂食额度、跨宠物限制、陪玩计时、独立命名、旧存档兼容和取消会话等规则。界面与平台登录需要在平台预览中另外验证。

命名兼容性测试覆盖两端的中文、稀有汉字、全角字符、长度和非法输入，并对照服务端规则验证。前端使用字符码点判断，避免部分真机不支持 Unicode 属性正则而在加载页面时白屏。

37项测试涵盖原玩法、命名兼容与内容安全边界。实际接口与页面验证见[内容安全修复记录](docs/content-safety-repair.md)。本轮修复未提交审核，送审需要创作者另行确认。

## 源码与素材

本仓库为包含真机兼容性与命名内容安全修复的公开源码，公开导出时清除了项目绑定配置与本机连接信息。游戏规则与存档结构保持原版本；截图为开发预览中的演示状态。

宠物与场景素材为项目制作的 AI 生成素材；第三方 SDK、依赖和平台提供的音频等资源遵循各自条款。仓库暂未指定开源许可证。


## 主题分享封面

<img src="assets/share/luck-pet-share-cover-v1.png" width="720" alt="今日好运宠物屋主题分享封面">

生成提示词、尺寸适配与图片检测记录见[封面说明](assets/share/share-cover-notes.md)。
