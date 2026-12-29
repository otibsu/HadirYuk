import base64
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from runtime import wifi


class NativeTest(unittest.TestCase):
    def setUp(self):
        wifi.JOB.clear()
        self.job = dict(
            engine="native",
            prompt="Bamboo fence in daylight",
            duration=2,
            ratio="9:16",
            quality="draft",
            seed=917,
            image=wifi.JPEG_PREFIX
            + base64.b64encode(b"\xff\xd8\xffframe\xff\xd9").decode(),
        )

    def tearDown(self):
        wifi.JOB.clear()

    def test_refuses_unconfigured_pc(self):
        self.assertEqual(
            wifi.reply("hp", "push", json.dumps(self.job).encode())[0], 409
        )
        with self.assertRaises(ValueError):
            wifi.reference("data:image/jpeg;base64,invalid")

    def test_start_requires_pc_and_valid_job(self):
        with (
            patch.object(wifi, "WAN_ROOT", Path("Wan")),
            patch.object(wifi, "WAN_WEIGHTS", Path("Wan/model")),
        ):
            status, job = wifi.reply("hp", "push", json.dumps(self.job).encode())
            self.assertEqual(status, 200)
            key = job["id"].encode()
            self.assertEqual(wifi.reply("hp", "native", key)[0], 409)
            self.assertNotIn("payload", wifi.reply("hp", "read", b"")[1])
            with patch.object(wifi.threading, "Thread") as worker:
                self.assertEqual(wifi.reply("pc", "native", key)[0], 200)
                self.assertEqual(wifi.reply("pc", "native", key)[0], 409)
                worker.return_value.start.assert_called_once()
            self.assertEqual(wifi.reply("hp", "stop", key)[0], 200)

    def test_file_handoff_simulated_runner(self):
        # Simulasikan proses Python untuk menguji berkas, tanpa model besar atau GPU.
        class Renderer:
            def __init__(self, args, **kwargs):
                self.returncode = 0
                assert args[args.index("--frame_num") + 1] == "49"
                assert args[args.index("--size") + 1] == "704*1280"
                assert (
                    Path(args[args.index("--image") + 1])
                    .read_bytes()
                    .startswith(b"\xff\xd8\xff")
                )
                Path(args[args.index("--save_file") + 1]).write_bytes(
                    b"\x00\x00\x00\x18ftypisom"
                )

            def poll(self):
                return self.returncode

        with (
            patch.object(wifi, "WAN_ROOT", Path("Wan")),
            patch.object(wifi, "WAN_WEIGHTS", Path("Wan/model")),
            patch.object(wifi.subprocess, "Popen", Renderer),
        ):
            wifi.JOB.update(id="123", state="busy")
            wifi.execute_wan("123", self.job)
            self.assertEqual(wifi.reply("hp", "video", b"123")[0], 200)
            self.assertNotIn("payload", wifi.JOB)
