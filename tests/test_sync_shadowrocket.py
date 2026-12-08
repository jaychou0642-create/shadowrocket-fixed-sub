from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from scripts.sync_shadowrocket import generate


def profile(groups, rules):
    return (
        "[General]\ndns-server = system\nipv6 = true\n\n"
        f"[Proxy Group]\n{groups}\n\n[Rule]\n{rules}\n\n"
        "[Host]\nlocalhost = 127.0.0.1\n\n[MITM]\nenable = false\n"
    )


class SyncShadowrocketTests(unittest.TestCase):
    def test_service_defaults_and_node_groups(self):
        source = profile(
            "代理 = select,PROXY,所有节点手动,select=0\n"
            "所有节点手动 = select,Node A,Node B\n"
            "AI = select,代理,DIRECT,policy-select-name=代理\n"
            "苹果服务 = select,代理,DIRECT,policy-select-name=DIRECT",
            "DOMAIN-SUFFIX,ai.example,AI\nDOMAIN-SUFFIX,apple.example,苹果服务\n"
            "DOMAIN-SUFFIX,bank.example,DIRECT\nFINAL,代理",
        )
        result = generate(source)
        self.assertNotIn("[Proxy Group]", result)
        self.assertIn("DOMAIN-SUFFIX,ai.example,PROXY", result)
        self.assertIn("DOMAIN-SUFFIX,apple.example,DIRECT", result)
        self.assertIn("DOMAIN-SUFFIX,bank.example,DIRECT\nFINAL,PROXY", result)
        self.assertNotIn("所有节点手动", result)
        self.assertNotIn("代理 =", result)
        self.assertIn("[General]\ndns-server = system\nipv6 = true\n\n", result)
        self.assertIn("[Host]\nlocalhost = 127.0.0.1\n\n[MITM]\nenable = false\n", result)

    def test_added_services_removed_services_and_rule_options(self):
        result = generate(profile(
            "Old = select,PROXY\nNew = select,PROXY,DIRECT\nDomestic = select,PROXY,DIRECT,select=1",
            "# Keep this comment\nRULE-SET,https://example.com/new.list,New\n"
            "IP-CIDR,10.0.0.0/8,Domestic,no-resolve\nFINAL,PROXY",
        ))
        self.assertNotIn("[Proxy Group]", result)
        self.assertIn("# Keep this comment\nRULE-SET,https://example.com/new.list,PROXY", result)
        self.assertIn("IP-CIDR,10.0.0.0/8,DIRECT,no-resolve", result)

    def test_indirect_direct_default_and_concrete_node_rules(self):
        result = generate(profile(
            "Helper = select,DIRECT,PROXY\nService = select,Helper,PROXY\nAI = select,Node A,DIRECT",
            "DOMAIN,service.example,Service\nDOMAIN,ai.example,AI\nFINAL,Node B",
        ))
        self.assertIn("DOMAIN,service.example,DIRECT", result)
        self.assertIn("DOMAIN,ai.example,PROXY", result)
        self.assertIn("FINAL,PROXY", result)

    def test_reject_rules_are_preserved(self):
        result = generate(profile(
            "Block = select,DIRECT,REJECT-DROP,policy-select-name=REJECT-DROP",
            "DOMAIN,ad.example,REJECT\nDOMAIN,blocked.example,Block\nFINAL,DIRECT",
        ))
        self.assertIn("DOMAIN,ad.example,REJECT", result)
        self.assertIn("DOMAIN,blocked.example,REJECT-DROP", result)

    def test_regex_selected_subscription_node_becomes_proxy(self):
        result = generate(profile(
            "所有节点手动 = select,policy-regex-filter=.*,policy-select-name=🇸🇬新加坡专线04|BGP|流媒体\n"
            "Telegram = select,所有节点手动,DIRECT,policy-select-name=所有节点手动",
            "FINAL,Telegram",
        ))
        self.assertIn("FINAL,PROXY", result)
        self.assertNotIn("新加坡", result)

    def test_profile_with_only_a_node_group(self):
        result = generate(profile("代理 = fallback,Node A,Node B", "FINAL,代理"))
        self.assertNotIn("[Proxy Group]", result)
        self.assertIn("FINAL,PROXY", result)

    def test_new_and_existing_subscription_paths_are_synchronized(self):
        source = profile("AI = select,PROXY,DIRECT", "FINAL,AI")
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            script = root / "scripts/sync_shadowrocket.py"
            script.parent.mkdir()
            original = Path(__file__).resolve().parents[1] / "scripts/sync_shadowrocket.py"
            shutil.copyfile(original, script)
            configs = root / "configs"
            configs.mkdir()
            (configs / "lazy_group_by_jaychou.conf").write_text(source, encoding="utf-8")
            current = configs / "lazy_by_jaychou.conf"
            legacy = configs / "lazy_group_proxy_by_jaychou.conf"
            legacy.write_bytes(generate(source).encode("utf-8"))
            command = [sys.executable, str(script)]

            missing = subprocess.run(command + ["--check"], capture_output=True, text=True)
            self.assertEqual(missing.returncode, 1)
            self.assertIn(current.name, missing.stderr)
            subprocess.run(command, check=True, capture_output=True)
            self.assertEqual(current.read_bytes(), legacy.read_bytes())

            legacy.write_bytes(b"out of date\n")
            stale = subprocess.run(command + ["--check"], capture_output=True, text=True)
            self.assertEqual(stale.returncode, 1)
            self.assertIn(legacy.name, stale.stderr)
            subprocess.run(command, check=True, capture_output=True)
            subprocess.run(command + ["--check"], check=True, capture_output=True)
            self.assertEqual(current.read_bytes(), legacy.read_bytes())

    def test_cycle_invalid_default_and_composite_rules_fail(self):
        fixtures = [
            profile("AI = select,Helper\nHelper = select,AI", "FINAL,AI"),
            profile("AI = select,PROXY,policy-select-name=Missing", "FINAL,AI"),
            profile("AI = select,PROXY,DIRECT,select=4", "FINAL,AI"),
            profile("AI = select,PROXY", "AND,((DOMAIN,a.example),(DOMAIN,b.example)),AI"),
        ]
        for source in fixtures:
            with self.subTest(source=source), self.assertRaises(ValueError):
                generate(source)


if __name__ == "__main__":
    unittest.main()
