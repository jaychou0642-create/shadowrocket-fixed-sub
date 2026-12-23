# Clash 分流配置

| 使用场景 | 文件 | 节点来源 |
| --- | --- | --- |
| Clash Verge Rev、FlClash | [JS 覆写](lazy_group_by_jaychou.js) · [下载脚本](https://raw.githubusercontent.com/jaychou0642-create/shadowrocket-fixed-sub/main/clash/lazy_group_by_jaychou.js) | 客户端当前选中的机场订阅 |
| OpenWrt 上的 Nikki | [主配置](nikki.yaml) · [下载 YAML](https://raw.githubusercontent.com/jaychou0642-create/shadowrocket-fixed-sub/main/clash/nikki.yaml) | 路由器本地覆写提供的两个代理集合 |

## 客户端使用

先备份现有覆写，再导入带有非空 `proxies` 列表的 Clash 订阅。脚本只处理当前订阅，仅含 `proxy-providers` 的配置会原样返回。

- **Clash Verge Rev** 在订阅页打开全局扩展脚本，粘贴完整 JS 并保存。全局脚本会作用于其他符合条件的订阅，检查订阅级覆写是否与它冲突。
- **FlClash** 在对应订阅的“更多 → 覆写”中选择脚本模式，创建脚本、粘贴 JS 并关联该订阅。其他订阅可复用同一脚本。菜单名称可能随版本变化。

在最终配置中检查 `AI → Green → 未送中`、DNS 和排除路由。客户端可能接管部分设置。粘贴的脚本是本地副本，仓库更新后需重新粘贴。要撤销、更换脚本或恢复旧设置，可停用该脚本并还原之前的覆写。

## Nikki 使用

1. 备份现有主配置和本地覆写，将 `nikki.yaml` 导入为本地配置。
2. 在本地覆写中定义 `proxy-providers`。主配置引用 `良心云`、`吹雪云`，节点过滤器分别匹配带有 `[良心云] `、`[吹雪云] ` 前缀的名称（含末尾空格）。更换机场时同步调整 `use`、过滤器和默认节点。订阅地址与凭据只保存在本机。
3. 检查路由器系统 DNS 可用，避免上游回指 Nikki 形成循环。先校验合并后的配置，确认代理集合和分组有节点，再启用。恢复时切回原配置和本地覆写。

主配置未包含私人订阅。节点连接如需优先 IPv6，在本地代理集合的 `override` 中设置 `ip-version: ipv6-prefer`。

## 策略与规则

策略组参考[小火箭分组配置](../configs/lazy_group_by_jaychou.conf)。手动选择可能被客户端记住，优先于默认值。

| 服务 | 默认路径 |
| --- | --- |
| AI、谷歌、Twitter、TikTok、Facebook、Amazon、PayPal | Green → 未送中 |
| YouTube、Telegram、流媒体、游戏、DNS 泄漏检测、苹果代理、GitHub、FINAL | 所有代理 |
| 微软、苹果服务、苹果推送、哔哩哔哩、字节跳动、小红书 | 直连，优先 IPv6 |

“未送中”和“未送中fallback”分别使用 12 个和 11 个指定节点名。JS 按名单顺序取当前订阅的交集，Nikki 按带机场前缀的节点名筛选。名单为空时拒绝连接，可在 Green 手动切换或更新名单。名称匹配不能验证实际出口地区。

两份配置共用 62 条基础规则和 32 个规则集，内核每 24 小时刷新规则集。主要来源为 [blackmatrix7](https://github.com/blackmatrix7/ios_rule_script/tree/master/rule/Clash)、[ProxyRules](https://github.com/iab0x00/ProxyRules)、[AICustom](../rules/AICustom.list) 和 [Other](../rules/Other.list)。Apple、China 使用综合列表。订阅更新、规则集刷新和主配置更新相互独立。

## 网络行为

- **DNS** 两者都采用 Fake-IP。JS 对常规、直连和节点域名使用阿里与腾讯 DoH，内网专用域名可能需要额外解析策略。Nikki 的常规和直连解析依赖路由器系统 DNS，节点使用 DoH。
- **IPv6** 直连优先 IPv6，可回退 IPv4。JS 也为机场节点设置 IPv6 优先。固定 IP 不变，代理服务器连接目标网站时使用的地址族由服务端决定。
- **UDP** 若内核因所选出站不支持 UDP 而跳过该出站，后续拒绝规则防止请求改走其他策略。节点宣称支持 UDP 但实际不可用时，脚本无法检测。
- **QUIC** 按默认分流拒绝代理服务和 FINAL 的 UDP 443，默认直连服务保留原组。手动切换策略不会改变拦截范围。此方法可能影响其他 UDP 443 应用，也无法识别其他端口上的 QUIC。
- **TUN** JS 将 17 个排除网段与已有列表合并，另加网段和网络认证域名直连规则。脚本不主动打开 TUN、系统代理或 PAC。Nikki 的透明代理和路由由路由器管理。

## 离线检查

在仓库根目录使用 Node.js 运行 `node clash/test.cjs`，无需真实订阅。测试覆盖 JS 的策略组、规则顺序、DNS、IPv6、UDP、TUN 排除项和重复执行。实际网络连通性需在设备上另行核实。
