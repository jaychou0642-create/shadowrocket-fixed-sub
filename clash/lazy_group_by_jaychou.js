// Verge Rev / FlClash · shadowrocket-fixed-sub/configs/lazy_group_by_jaychou.conf
// Git blob 0e3a3103ab27fc5f4e1216c498f0a0b8b4ab90ad. Only inline subscription nodes are used.
function main(config) {
  if (!Array.isArray(config.proxies) || !config.proxies.length) return config;

  const preferred = [
    "🇯🇵日本高速01|BGP|CUCM",
    "🇯🇵日本高速02|BGP|CUCM",
    "🇯🇵日本高速03|BGP|CUCM",
    "🇯🇵日本高速04|BGP|CUCM",
    "🇯🇵日本高速05|BGP|CUCM",
    "🇯🇵日本专线01|BGP|流媒体",
    "🇯🇵日本•移联01",
    "🇯🇵日本•移联02",
    "🇰🇷韩国•移联01",
    "🇨🇳台湾•移联01",
    "🇸🇬新加坡•移联01",
    "🇸🇬新加坡•移联02"
  ];
  const failover = [
    "🇯🇵日本高速02|BGP|CUCM",
    "🇯🇵日本高速05|BGP|CUCM",
    "🇯🇵日本高速04|BGP|CUCM",
    "🇯🇵日本高速01|BGP|CUCM",
    "🇯🇵日本高速03|BGP|CUCM",
    "🇯🇵日本•移联01",
    "🇯🇵日本•移联02",
    "🇰🇷韩国•移联01",
    "🇨🇳台湾•移联01",
    "🇸🇬新加坡•移联02",
    "🇸🇬新加坡•移联01"
  ];
  const services = [
    ["AI","Green"],
    ["谷歌服务","Green"],
    ["Twitter","Green"],
    ["TikTok","Green"],
    ["Facebook","Green"],
    ["Amazon","Green"],
    ["PayPal","Green"],
    ["YouTube","所有代理"],
    ["Telegram","所有代理"],
    ["流媒体","所有代理"],
    ["游戏平台","所有代理"],
    ["DNS泄漏检测","所有代理"],
    ["苹果代理","所有代理"],
    ["GitHub","所有代理"],
    ["FINAL","所有代理"],
    ["──── 直连服务 ────",null],
    ["微软服务","DIRECT"],
    ["苹果服务","DIRECT"],
    ["苹果推送","DIRECT"],
    ["哔哩哔哩","DIRECT"],
    ["字节跳动","DIRECT"],
    ["小红书","DIRECT"]
  ];
  const info = /官网|网址|导航|群组|频道|客服|订阅|套餐|流量|剩余|到期|过期|重置|更新|Traffic|Expire|Remaining|Reset|Update|Official|Website|Channel|Group|❗/i;
  const hk = /🇭🇰|HK|Hong|港/i;
  // Keep the synthetic direct outbound out of subscription node selectors.
  const direct = "直连-IPv6优先";
  const upstream = config.proxies.filter(p => !(p.name === direct && p.type === "direct"));
  if (upstream.some(p => p.name === direct)) throw new Error("Reserved outbound name: " + direct);
  // Prefer IPv6 when dialing the server hostname. Keep literal IPs unchanged.
  config.proxies = upstream.concat([{name: direct, type: "direct"}])
    .map(node => Object.assign({}, node, {"ip-version": "ipv6-prefer"}));
  const nodes = upstream.map(p => p.name).filter(n => n && !info.test(n));
  const available = list => list.filter(n => nodes.includes(n));
  const groups = [];
  function select(name, proxies, defaultSelected) {
    const choices = proxies.map(p => p === "DIRECT" ? direct : p);
    const group = {name, type: "select", proxies: choices.length ? choices : ["REJECT"]};
    if (defaultSelected) group["default-selected"] = defaultSelected === "DIRECT" ? direct : defaultSelected;
    groups.push(group);
  }
  function divider(name) {
    groups.push({name, type: "select", proxies: ["DIRECT"], hidden: true});
  }
  const choices = ["未送中", "未送中fallback", "非香港", "香港", "DIRECT"];
  // Flatten Shadowrocket's PROXY into the first selector, without a proxy loop.
  select("所有代理", nodes.length ? nodes.concat(choices) : ["REJECT"].concat(choices));
  select("Green", ["所有代理"].concat(choices));
  divider("──── 节点分组 ────");
  select("未送中", available(preferred));
  const pool = available(failover);
  if (pool.length) {
    groups.push({name: "未送中fallback", type: "fallback", proxies: pool,
      url: "https://www.gstatic.com/generate_204", interval: 600, timeout: 5000});
  } else {
    select("未送中fallback", []);
  }
  select("非香港", nodes.filter(n => !hk.test(n)));
  select("香港", nodes.filter(n => hk.test(n)));
  divider("──── 服务分流 ────");
  const targets = ["所有代理", "Green"].concat(choices);
  for (const [name, defaultSelected] of services) {
    if (defaultSelected) select(name, targets, defaultSelected);
    else divider(name);
  }

  // Keep Nikki's Fake-IP exclusions, but clients may have no local SmartDNS.
  const doh = ["https://dns.alidns.com/dns-query", "https://doh.pub/dns-query"];
  config.ipv6 = true;
  config.dns = {
    "enable": true,
    "ipv6": true,
    "cache-algorithm": "lru",
    "prefer-h3": false,
    "use-hosts": true,
    "use-system-hosts": true,
    "respect-rules": false,
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-filter-mode": "blacklist",
    "fake-ip-filter": [
      "*.lan",
      "*.local",
      "*.internal",
      "localhost",
      "captive.apple.com",
      "e.crashlytics.com",
      "sequoia.apple.com",
      "seed-sequoia.siri.apple.com",
      "*.ls.apple.com",
      "+.apple.com",
      "register.appattest.apple.com",
      "+.icloud.com",
      "+.icloud.com.cn",
      "+.icloud-content.com",
      "+.apple-cloudkit.com",
      "+.apzones.com"
    ],
    "default-nameserver": [
      "https://223.5.5.5/dns-query",
      "https://223.6.6.6/dns-query"
    ],
    "nameserver": doh.slice(),
    "proxy-server-nameserver": doh.slice(),
    "direct-nameserver": doh.slice(),
    "direct-nameserver-follow-policy": true
  };

  // Nikki uses classical Apple and China lists without separate domain sets.
  const rules = [
    "DOMAIN,localhost,DIRECT",
    "DOMAIN-SUFFIX,local,DIRECT",
    "DOMAIN-SUFFIX,lan,DIRECT",
    "DOMAIN-SUFFIX,internal,DIRECT",
    "RULE-SET,Lan,DIRECT",
    "DOMAIN-SUFFIX,ccb.com,DIRECT",
    "DOMAIN-SUFFIX,abchina.com.cn,DIRECT",
    "DOMAIN-SUFFIX,psbc.com,DIRECT",
    "DOMAIN-SUFFIX,unionpay.com,DIRECT",
    "DOMAIN-SUFFIX,95516.com,DIRECT",
    "DOMAIN-SUFFIX,95533.com,DIRECT",
    "DOMAIN-SUFFIX,95599.cn,DIRECT",
    "DOMAIN-SUFFIX,dnsleaktest.com,DNS泄漏检测",
    "DOMAIN-SUFFIX,ipleak.net,DNS泄漏检测",
    "DOMAIN-SUFFIX,browserleaks.com,DNS泄漏检测",
    "DOMAIN-SUFFIX,browserleaks.org,DNS泄漏检测",
    "DOMAIN-SUFFIX,browserleaks.net,DNS泄漏检测",
    "DOMAIN-SUFFIX,vpnunlimited.com,DNS泄漏检测",
    "DOMAIN-SUFFIX,whrq.net,DNS泄漏检测",
    "DOMAIN,www.bing.com,微软服务",
    "DOMAIN,c.apple.news,苹果代理",
    "DOMAIN,vod-ap-aoc.tv.apple.com,苹果代理",
    "DOMAIN-SUFFIX,push.apple.com,苹果推送",
    "RULE-SET,Apple,苹果服务",
    "DOMAIN,apple-relay.cloudflare.com,苹果服务",
    "DOMAIN,apple-relay.fastly-edge.com,苹果服务",
    "DOMAIN,cp4.cloudflare.com,苹果服务",
    "RULE-SET,AI,AI",
    "RULE-SET,AICustom,AI",
    "RULE-SET,TikTok,TikTok",
    "RULE-SET,YouTube,YouTube",
    "RULE-SET,Netflix,流媒体",
    "RULE-SET,Disney,流媒体",
    "DOMAIN-SUFFIX,litix.io,流媒体",
    "DOMAIN-SUFFIX,discomax.com,流媒体",
    "DOMAIN-SUFFIX,brightline.tv,流媒体",
    "RULE-SET,HBO,流媒体",
    "RULE-SET,Spotify,流媒体",
    "RULE-SET,Telegram,Telegram",
    "RULE-SET,PayPal,PayPal",
    "RULE-SET,Twitter,Twitter",
    "RULE-SET,Facebook,Facebook",
    "RULE-SET,Whatsapp,Facebook",
    "RULE-SET,Threads,Facebook",
    "RULE-SET,Amazon,Amazon",
    "RULE-SET,GitHub,GitHub",
    "RULE-SET,Sony,游戏平台",
    "RULE-SET,Game,游戏平台",
    "RULE-SET,Microsoft,微软服务",
    "RULE-SET,Google,谷歌服务",
    "RULE-SET,BiliBili,哔哩哔哩",
    "RULE-SET,NetEaseMusic,DIRECT",
    "RULE-SET,Baidu,DIRECT",
    "RULE-SET,WeChat,DIRECT",
    "RULE-SET,Sina,DIRECT",
    "RULE-SET,Zhihu,DIRECT",
    "RULE-SET,XiaoHongShu,小红书",
    "RULE-SET,ByteDance,字节跳动",
    "RULE-SET,Other,DIRECT",
    "RULE-SET,China,DIRECT",
    "GEOIP,CN,DIRECT",
    "MATCH,FINAL"
  ];
  const textSources = {
    "AI": "https://raw.githubusercontent.com/iab0x00/ProxyRules/main/Rule/AI.txt",
    "AICustom": "https://raw.githubusercontent.com/jaychou0642-create/shadowrocket-fixed-sub/main/rules/AICustom.list",
    "Other": "https://raw.githubusercontent.com/jaychou0642-create/shadowrocket-fixed-sub/main/rules/Other.list"
  };
  const providers = {};
  for (const rule of rules) {
    if (!rule.startsWith("RULE-SET,")) continue;
    const key = rule.split(",")[1];
    const suffix = ["Apple", "China", "Netflix"].includes(key)
      ? "_Classical_No_Resolve" : "_No_Resolve";
    providers[key] = {
      type: "http", interval: 86400, behavior: "classical",
      format: textSources[key] ? "text" : "yaml",
      url: textSources[key] || "https://raw.githubusercontent.com/blackmatrix7/ios_rule_script/master/rule/Clash/" +
        key + "/" + key + suffix + ".yaml",
      path: "./jay-rules/" + key
    };
  }
  config["proxy-groups"] = groups;
  config["rule-providers"] = providers;
  // Match IP literals without resolving unrelated domains or changing the TUN device.
  const excluded = [
    "10.0.0.0/8", "127.0.0.0/8", "169.254.0.0/16", "172.16.0.0/12",
    "192.0.0.0/24", "192.0.2.0/24", "192.88.99.0/24", "192.168.0.0/16",
    "198.51.100.0/24", "203.0.113.0/24", "224.0.0.0/4", "255.255.255.255/32",
    "239.255.255.250/32", "::1/128", "fc00::/7", "fe80::/10", "ff00::/8"
  ];
  const tun = config.tun || {};
  const existing = tun["route-exclude-address"] || [];
  config.tun = Object.assign({}, tun, {
    "route-exclude-address": Array.from(new Set(existing.concat(excluded)))
  });
  const bypass = excluded.map(cidr => (cidr.includes(":") ? "IP-CIDR6," : "IP-CIDR,") + cidr + "," + direct + ",no-resolve");
  bypass.push("DOMAIN,captive.apple.com," + direct);
  const routes = rules.map(rule => rule.replace(/,DIRECT$/, "," + direct));

  // Mihomo matches before group selection. Mirror first-match order for UDP/443.
  const directServices = services.filter(pair => pair[1] === "DIRECT").map(pair => pair[0]);
  const udp443 = routes.map(rule => {
    const pos = rule.lastIndexOf(",") + 1;
    const target = rule.slice(pos);
    return target === direct || directServices.includes(target) ? rule : rule.slice(0, pos) + "REJECT";
  });
  // A sub-rule selects one destination. If Mihomo skips that destination
  // for lack of UDP support, reject before any other policy can take over.
  config["sub-rules"] = Object.assign({}, config["sub-rules"], {
    "jay-udp443": udp443,
    "jay-udp": routes.slice()
  });
  const quic = "((NETWORK,UDP),(DST-PORT,443))";
  config.rules = bypass.concat([
    "SUB-RULE,(AND," + quic + "),jay-udp443",
    "AND," + quic + ",REJECT",
    "SUB-RULE,(NETWORK,UDP),jay-udp",
    "NETWORK,UDP,REJECT"
  ], routes);
  config.profile = Object.assign({}, config.profile, {"store-selected": true});
  return config;
}
