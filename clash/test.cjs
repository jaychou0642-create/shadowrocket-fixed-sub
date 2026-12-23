const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const main = vm.runInNewContext(fs.readFileSync(__dirname + '/lazy_group_by_jaychou.js', 'utf8') + '\nmain');
const jp = n => '🇯🇵日本高速0' + n + '|BGP|CUCM';
const cfg = {proxies:[jp(5), '香港', '剩余流量', jp(2), jp(1), 'US'].map(name => ({name})),
  rules:['MATCH,DIRECT'], ipv6:false, dns:{enable:false, fallback:['old'], 'nameserver-policy':{'+.apple.com':'system'}, listen:'127.0.0.1:1053'}, tun:{enable:true,stack:'mixed','route-exclude-address':['10.0.0.0/8','100.64.0.0/10']}, profile:{'store-fake-ip':true}};
cfg.proxies[0].server = 'example.com';
Object.assign(cfg.proxies[1], {server:'192.0.2.1', 'ip-version':'ipv4'});
const original = cfg.proxies;
const expected = original.map(node => ({...node, 'ip-version':'ipv6-prefer'}));
const out = main(cfg);
const groups = Object.fromEntries(out['proxy-groups'].map(g=>[g.name, g]));
assert.equal(Object.keys(groups).length,30);
assert.equal(JSON.stringify(out.proxies.slice(0,-1)),JSON.stringify(expected));
assert.equal(original[0]['ip-version'],undefined);
assert.equal(original[1]['ip-version'],'ipv4');
assert.equal(out.rules.length,84);
assert.equal(Object.keys(out['rule-providers']).length,32);
assert.equal(out.rules.at(-1),'MATCH,FINAL');
assert.ok(out.rules.indexOf('DOMAIN,apple-relay.fastly-edge.com,苹果服务') >= 0);
assert.ok(out.rules.indexOf('DOMAIN,apple-relay.fastly-edge.com,苹果服务') < out.rules.indexOf('RULE-SET,AI,AI'));
assert.deepEqual([...groups['未送中'].proxies],[jp(1),jp(2),jp(5)]);
assert.deepEqual([...groups['未送中fallback'].proxies],[jp(2),jp(5),jp(1)]);
assert.deepEqual([...groups['香港'].proxies],['香港']);
assert.deepEqual([...groups['非香港'].proxies],[jp(5),jp(2),jp(1),'US']);
assert.equal(groups.AI.proxies[0],'Green');
assert.equal(groups.Green.proxies[0],'未送中');
assert.equal(groups['苹果服务'].proxies[0],'直连-IPv6优先');
assert.ok(out.dns.enable && out.profile['store-fake-ip'] && out.profile['store-selected']);
assert.ok(out.ipv6 && out.dns.ipv6 && out.tun.enable);
assert.ok(!('listen' in out.dns) && !('fallback' in out.dns));
assert.equal(out.dns['enhanced-mode'], 'fake-ip');
assert.equal(out.dns['fake-ip-filter'].length, 16);
assert.ok(!('nameserver-policy' in out.dns));
assert.ok(!JSON.stringify(out.dns).includes('"system"'));
assert.ok(out.dns['fake-ip-filter'].includes('+.apple.com'));
for (const key of ['nameserver','direct-nameserver','proxy-server-nameserver']) {
  assert.deepEqual([...out.dns[key]], ['https://dns.alidns.com/dns-query','https://doh.pub/dns-query']);
}
assert.deepEqual([...out.dns['default-nameserver']], ['https://223.5.5.5/dns-query','https://223.6.6.6/dns-query']);
const providers = out['rule-providers'];
assert.deepEqual(out.rules.filter(r => r.startsWith('RULE-SET,')).map(r => r.split(',')[1]).join(','), Object.keys(providers).join(','));
for (const p of Object.values(providers)) assert.equal(p.behavior,'classical');
for (const name of ['Apple','China','Netflix']) assert.ok(providers[name].url.endsWith(name + '_Classical_No_Resolve.yaml'));
const direct = out.proxies.at(-1);
assert.equal(direct.type,'direct');
assert.equal(direct['ip-version'],'ipv6-prefer');
assert.ok(!groups['非香港'].proxies.includes(direct.name));
assert.equal(out.rules[18],'SUB-RULE,(AND,((NETWORK,UDP),(DST-PORT,443))),jay-udp443');
assert.ok(out.rules.includes('IP-CIDR,192.168.0.0/16,直连-IPv6优先,no-resolve'));
assert.ok(out.rules.includes('IP-CIDR6,fe80::/10,直连-IPv6优先,no-resolve'));
assert.ok(out.rules.includes('DOMAIN,captive.apple.com,直连-IPv6优先'));
const udp = out['sub-rules']['jay-udp443'];
assert.equal(udp.length,62);
assert.ok(udp.includes('RULE-SET,AI,REJECT'));
assert.ok(udp.includes('RULE-SET,Apple,苹果服务'));
assert.ok(udp.includes('RULE-SET,China,直连-IPv6优先'));
assert.equal(udp.at(-1),'MATCH,REJECT');
assert.equal(udp.map(r=>r.slice(0,r.lastIndexOf(','))).join('|'),out.rules.slice(22).map(r=>r.slice(0,r.lastIndexOf(','))).join('|'));
assert.equal(out.tun.stack,'mixed');
const excluded = out.tun['route-exclude-address'];
assert.equal(excluded.length,18);
assert.ok(excluded.includes('100.64.0.0/10'));
assert.ok(out.rules.slice(0,17).every(r => excluded.includes(r.split(',')[1])));
assert.deepEqual([...out.rules.slice(19,22)],[
  'AND,((NETWORK,UDP),(DST-PORT,443)),REJECT',
  'SUB-RULE,(NETWORK,UDP),jay-udp','NETWORK,UDP,REJECT'
]);
assert.deepEqual([...out['sub-rules']['jay-udp']], [...out.rules.slice(22)]);
const snapshot = JSON.stringify(out);
assert.equal(JSON.stringify(main(out)),snapshot);
const empty = main({proxies:[{name:'US'}]});
assert.equal(empty.tun.enable,undefined);
assert.equal(empty.tun['route-exclude-address'].length,17);
assert.equal(main({proxies:[{name:'x'}],tun:{enable:false}}).tun.enable,false);
for (const g of empty['proxy-groups'].filter(g=>['未送中','未送中fallback','香港'].includes(g.name))) {
  assert.deepEqual([...g.proxies],['REJECT']);
}
const providerOnly = {'proxy-providers':{a:{}}};
assert.equal(main(providerOnly),providerOnly);
console.log('OK');
