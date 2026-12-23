# ADR-0029：Cloudflare Worker 与 GitHub Access 私有协作试玩

> 2026-12-23 公开试玩修订。负责人明确要求 GitHub 试玩链接对所有持有链接的人开放。公开版使用独立的 Sites 项目（见 `.openai/hosting.json`），取代下文第 2–6、8 项对公开试玩入口的限制。原有私有 Worker 保留访问策略。发布时从同一主线的玩家、网关、共享包和锁文件构建，在托管端配置百炼密钥和模型，替换旧供应商变量。固定使用负责人确认有免费额度并开启用完即停的 `deepseek-v4.1-flash-1214`，不自动切换。公开访问会共享额度，不能保证并发容量。匿名验收包含首页、静态资源与一次真实开场。浏览器存档按来源隔离，旧地址的本地记录不会自动转入新地址。

- 状态：已接受
- 日期：2026-08-29
- 取代：ADR-0028 中的 Sites 托管与访问控制决定
- 决策来源：项目负责人确认试玩不得公开、不使用 Enterprise Cloud、协作者不再注册额外平台，并同意改用 GitHub 身份门禁

## 背景

Sites 版本能够把玩家静态资源与 AI 网关同源发布，但现有链接只允许项目负责人本人访问。让协作者加入 OpenAI、Cloudflare 或 Enterprise Cloud 会增加新的账号与组织负担；把链接直接公开又会暴露真实 AI 预算和未冻结的数据、限流与服务边界。

协作者已经拥有 GitHub 账号并参与`Longzhongai/long-zhong-chapter`。因此，新的发布路径应复用 GitHub 身份，同时保留 ADR-0028 已确认的同源网关、服务端 secret、真实错误暴露和可回滚发布要求。

## 决定

1. 玩家静态资源与既有 AI 网关发布为同一个 Cloudflare Worker：`/v1/ai/**`先进入现有`createAiGatewayHandler()`，其他路径交给静态资产绑定。浏览器继续只调用当前页面同源网关，不建立第二套 AI 协议。浏览器AI端口必须使用`credentials: 'same-origin'`，使Access会话Cookie只随同源请求到达受保护网关，且不发送给跨域开发网关。
2. `workers.dev`入口必须先经过 Cloudflare Access。未登录访问者、未被允许的 GitHub 身份和直接请求 AI 路由的访问者都不能取得玩家资源或触发供应商调用；不提供公开备用链接。
3. Access 使用 GitHub OAuth 身份提供方和`Longzhongai`组织成员规则，默认只允许该组织中经过 GitHub 验证的成员。协作者使用既有 GitHub 账号登录，不需要 OpenAI、Cloudflare 或 Enterprise Cloud 账号。
4. GitHub 仓库协作者身份不自动等同于 GitHub 组织成员。首次交付前必须确认`xigua925`是`Longzhongai`组织成员；若只是外部仓库协作者，必须由项目负责人明确选择“邀请为组织成员”或另立新的允许规则，不能静默放宽为任意 GitHub 用户或公开访问。
5. GitHub OAuth Client Secret、`DEEPSEEK_API_KEY`、`DEEPSEEK_BASE_URL`与`DEEPSEEK_MODEL`只存在于对应托管端配置。它们不进入 Git、构建产物、浏览器包、普通日志、截图或协作者说明。配置缺失、超时或响应非法时继续明确暂停，不使用 Mock、固定对白或默认动作降级。
6. Access 会话时长为 24 小时。增加组织、团队或其他身份规则属于真实权限变更，必须由项目负责人确认并在部署记录中可追踪；GitHub 用户名不得被推断为邮箱。
7. 发布仍只从通过完整门禁并推送后的`main`提交生成。Worker 版本与提交 SHA 必须可对应；回滚使用 Cloudflare Worker 版本或`git revert`，不改写共享历史。
8. 原 Sites 版本只在新入口完成匿名拒绝、授权访问和一次真实开场验证前保留为负责人回退路径；它不再作为协作者链接，也不得改成公开站点。
9. Worker中的供应商传输必须以无对象接收者的普通函数形式调用环境`fetch`。Node测试必须包含接收者敏感的fetch替身，避免把`workerd`的`Illegal invocation`误分类为外部网络不可用。

## 后果

- 协作者只需点击受限链接并使用 GitHub 登录，额外操作收束为首次 OAuth 授权，不需要接触生产 AI secret。
- Cloudflare Access 成为玩家资源和 AI 调用之前的身份边界；Worker 或 Access 不可用时，试玩不可用，但不会退化为公开访问。
- GitHub 组织成员资格成为授权依据。仓库外部协作者若未加入组织，Access 会正确拒绝；这是需要负责人处理的账号归属问题，不应以宽泛规则绕过。
- 公开流量下的预算、滥用防护、跨实例幂等、数据政策与正式 SLA 仍未冻结，本决定不把私有协作试玩扩大为公开发行。

## 验证

- 契约测试覆盖单 Worker 的静态资源路由、同源 AI 路由、无明文供应商配置和独立构建/部署命令。
- 浏览器传输测试覆盖同源AI请求保留Access凭据，并确认所有生产AI端口没有继续使用`credentials: 'omit'`。
- 供应商适配器测试覆盖接收者敏感的fetch实现，证明出站调用不会把配置对象错误地绑定为Web平台函数的`this`。
- 发布候选运行完整`npm run verify`，并对 Wrangler 构建执行 dry-run。
- 部署后在未登录会话中访问入口与`/v1/ai/**`，两者都必须进入 Access 登录或拒绝，不能返回游戏或供应商响应。
- 使用已允许的 GitHub 组织成员完成一次入口加载和一次真实开场请求；使用不在允许范围内的身份保持拒绝。完整节奏与可玩性仍由项目负责人及真实协作者试玩验收。
