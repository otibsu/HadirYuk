"""Uji alur dan batas tugas Wi-Fi. Tidak memerlukan koneksi, port, atau GPU."""

import json
import unittest
from runtime import wifi


def encode(data):
    return json.dumps(data).encode()


class LocalStationTest(unittest.TestCase):
    def setUp(self):
        wifi.JOB.clear()
        self.request = dict(
            prompt="A cup of coffee on a table.",
            ratio="9:16",
            duration=3,
            seed=207,
            quality="draft",
        )

    def tearDown(self):
        wifi.JOB.clear()

    def submit(self):
        status, result = wifi.reply("hp", "push", encode(self.request))
        self.assertEqual(status, 200)
        return result["id"]

    def test_submit_accept_and_fetch(self):
        ident = self.submit()
        self.assertEqual(wifi.reply("hp", "push", encode(self.request))[0], 409)
        self.assertNotIn("payload", wifi.reply("hp", "read", b"")[1])
        self.assertEqual(wifi.reply("pc", "read", b"")[1]["payload"], self.request)
        update = encode(dict(id=ident, state="busy", detail="Memproses"))
        self.assertEqual(wifi.reply("hp", "update", update)[0], 409)
        self.assertEqual(wifi.reply("pc", "update", update)[0], 200)
        self.assertEqual(
            wifi.reply("pc", "finish", ident.encode() + b"invalid!")[0], 409
        )
        sample = b"\x00\x00\x00\x18ftypisom"
        self.assertEqual(wifi.reply("pc", "finish", ident.encode() + sample)[0], 200)
        self.assertEqual(wifi.reply("hp", "video", b"salah")[0], 409)
        self.assertEqual(wifi.reply("hp", "video", ident.encode()), (200, sample))
        self.assertNotIn("video", wifi.reply("hp", "read", b"")[1])

    def test_invalid_request(self):
        for k, v in [
            ("duration", 100),
            ("prompt", ""),
            ("prompt", "a" * 1551),
            ("quality", {}),
            ("ratio", []),
            ("seed", True),
        ]:
            with self.assertRaises(ValueError):
                wifi.reply("hp", "push", encode({**self.request, k: v}))
        self.assertEqual(wifi.JOB, {})

    def test_cancel_and_old_job(self):
        ident = self.submit()
        self.assertEqual(wifi.reply("pc", "stop", ident.encode())[0], 200)
        self.assertEqual(wifi.reply("hp", "read", b"")[1]["state"], "stop")
        next_id = self.submit()
        self.assertNotEqual(ident, next_id)
        self.assertEqual(wifi.reply("hp", "stop", ident.encode())[0], 409)
        self.assertEqual(wifi.reply("hp", "stop", next_id.encode())[0], 200)


if __name__ == "__main__":
    unittest.main()
