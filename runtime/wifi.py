"""Jembatan satu tugas di jaringan pribadi. Pemrosesan pada browser komputer atau Wan 2.2 lokal."""

import argparse
import base64
import subprocess
import sys
import tempfile
import time
import hmac
import json
import secrets
import socket
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from mimetypes import guess_type

ROOT = (Path(__file__).resolve().parents[1] / "docs").resolve()
CODE = secrets.token_hex(6)
HOST = secrets.token_urlsafe(24)
LOCK = threading.Lock()
JOB = {}
PORT = 8765
ALLOWED = set()

WAN_ROOT = None
WAN_WEIGHTS = None
JPEG_PREFIX = "data:image/jpeg;base64,"
GPU_LOCK = threading.Lock()


def reference(data):
    if (
        not isinstance(data, str)
        or not data.startswith(JPEG_PREFIX)
        or len(data) > 2800000
    ):
        raise ValueError()
    jpg = base64.b64decode(data[len(JPEG_PREFIX) :], validate=True)
    if not jpg.startswith(b"\xff\xd8\xff") or not jpg.endswith(b"\xff\xd9"):
        raise ValueError()
    return jpg


def command(payload, output, image=None):
    # Gunakan argumen terpisah. Lokasi program, model, dan hasil ditentukan komputer.
    size = "704*1280" if payload["ratio"] == "9:16" else "1280*704"
    args = [
        sys.executable,
        str(WAN_ROOT / "generate.py"),
        "--task",
        "ti2v-5B",
        "--size",
        size,
        "--ckpt_dir",
        str(WAN_WEIGHTS),
        "--offload_model",
        "True",
        "--convert_model_dtype",
        "--t5_cpu",
        "--base_seed",
        str(payload["seed"]),
        "--frame_num",
        str(24 * payload["duration"] + 1),
        "--sample_steps",
        "22" if payload["quality"] == "draft" else "42",
        "--save_file",
        str(output),
        "--prompt=" + payload["prompt"],
    ]
    if image:
        args.extend(["--image", str(image)])
    return args


def execute_wan(ident, payload):
    with GPU_LOCK:
        try:
            with tempfile.TemporaryDirectory(prefix="racik-") as temp:
                root = Path(temp)
                image = None
                if payload.get("image"):
                    image = root / "reference.jpg"
                    image.write_bytes(reference(payload["image"]))
                out = root / "video.mp4"
                with LOCK:
                    if JOB.get("id") != ident or JOB.get("state") != "busy":
                        return
                start = time.monotonic()
                proc = subprocess.Popen(
                    command(payload, out, image), cwd=WAN_ROOT, stdin=subprocess.DEVNULL
                )
                try:
                    while proc.poll() is None:
                        elapsed = int(time.monotonic() - start)
                        with LOCK:
                            if JOB.get("id") != ident or JOB.get("state") != "busy":
                                return
                            JOB["detail"] = (
                                "Wan 2.2 berjalan di komputer · "
                                + str(elapsed)
                                + " detik"
                            )
                        time.sleep(0.8)
                finally:
                    if proc.poll() is None:
                        proc.terminate()
                        try:
                            proc.wait(6)
                        except subprocess.TimeoutExpired:
                            proc.kill()
                            proc.wait()
                if (
                    proc.returncode
                    or not out.is_file()
                    or out.stat().st_size > 65000000
                ):
                    raise ValueError()
                video = out.read_bytes()
                if video[4:8] != b"ftyp":
                    raise ValueError()
                with LOCK:
                    if JOB.get("id") == ident and JOB.get("state") == "busy":
                        JOB.clear()
                        JOB.update(
                            id=ident,
                            state="done",
                            video=video,
                            detail="Video Wan 2.2 siap.",
                        )
        except Exception as ex:
            print("Wan 2.2 gagal:", type(ex).__name__)
            with LOCK:
                if JOB.get("id") == ident and JOB.get("state") == "busy":
                    JOB.clear()
                    JOB.update(
                        id=ident,
                        state="error",
                        detail="Wan 2.2 gagal. Periksa GPU, model, dan pesan di terminal komputer.",
                    )


def reply(role, op, raw):
    with LOCK:
        if role == "hp" and op == "push":
            if JOB.get("state") in ("ready", "busy"):
                return 409, {
                    "error": "Masih ada satu tugas aktif. Periksa di komputer."
                }
            body = json.loads(raw)
            if (
                not isinstance(body, dict)
                or not isinstance(body.get("prompt"), str)
                or not 0 < len(body["prompt"]) <= 1550
            ):
                raise ValueError()
            if (
                body.get("ratio") not in ["9:16", "16:9", "1:1"]
                or body.get("duration") not in [2, 3, 5]
                or body.get("quality") not in ["draft", "detail"]
            ):
                raise ValueError()
            if (
                type(body.get("seed")) is not int
                or not 0 <= body["seed"] <= 999999
                or not body["prompt"].strip()
            ):
                raise ValueError()
            engine = body.get("engine", "browser")
            if engine not in ["browser", "native"]:
                raise ValueError()
            if engine == "native" and (not WAN_ROOT or body["ratio"] == "1:1"):
                return 409, {
                    "error": "Aktifkan Wan 2.2 di komputer dan pilih rasio vertikal atau horizontal."
                }
            if body.get("image"):
                if engine != "native":
                    raise ValueError()
                reference(body["image"])
            body = {
                k: body[k]
                for k in [
                    "prompt",
                    "ratio",
                    "duration",
                    "seed",
                    "quality",
                    "engine",
                    "image",
                ]
                if k in body
            }
            JOB.clear()
            JOB.update(
                id=secrets.token_hex(8),
                state="ready",
                payload=body,
                detail="Menunggu persetujuan komputer.",
            )
            return 200, {"id": JOB["id"]}
        if (
            role == "pc"
            and op == "native"
            and JOB.get("state") == "ready"
            and raw.decode() == JOB.get("id")
            and JOB["payload"].get("engine") == "native"
            and WAN_ROOT
        ):
            JOB.update(state="busy", detail="Menyiapkan Wan 2.2 di komputer…")
            threading.Thread(
                target=execute_wan, args=(JOB["id"], JOB["payload"]), daemon=True
            ).start()
            return 200, {"ok": True}
        if op == "read":
            view = {k: JOB[k] for k in ["id", "state", "detail"] if k in JOB}
            if role == "pc" and JOB.get("state") == "ready":
                view["payload"] = JOB["payload"]
            view["native"] = bool(WAN_ROOT)
            return 200, view
        if (
            role == "hp"
            and op == "video"
            and JOB.get("state") == "done"
            and raw.decode() == JOB["id"]
        ):
            return 200, JOB["video"]
        if (
            op == "stop"
            and raw.decode() == JOB.get("id")
            and JOB.get("state") in ("ready", "busy")
        ):
            JOB.pop("payload", None)
            JOB.update(state="stop", detail="Proses dibatalkan.")
            return 200, {"ok": True}
        if role == "pc" and JOB.get("state") in ("ready", "busy"):
            if (
                op == "finish"
                and JOB["state"] == "busy"
                and raw[16 + 4 : 16 + 8] == b"ftyp"
                and raw[:16].decode() == JOB["id"]
            ):
                JOB.update(state="done", video=raw[16:], detail="MP4 siap.")
                return 200, {"ok": True}
            if op == "update":
                payload = json.loads(raw)
                if payload.get("id") == JOB["id"] and payload.get("state") in (
                    "busy",
                    "error",
                ):
                    JOB.update(
                        state=payload["state"],
                        detail=str(payload.get("detail", ""))[:240],
                    )
                    return 200, {"ok": True}
        return 409, {"error": "Tugas telah berakhir atau belum siap."}


class Station(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def respond(self, status, data, mime="application/json"):
        if not isinstance(data, bytes):
            data = json.dumps(data).encode()
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") not in ALLOWED:
            return self.respond(403, {})
        path = unquote(urlsplit(self.path).path).lstrip("/") or "index.html"
        file = (ROOT / path).resolve()
        if not file.is_relative_to(ROOT) or not file.is_file():
            return self.respond(404, {})
        mime = {
            ".js": "text/javascript",
            ".mjs": "text/javascript",
            ".wasm": "application/wasm",
            ".webmanifest": "application/manifest+json",
        }.get(file.suffix, guess_type(str(file))[0] or "application/octet-stream")
        self.respond(200, file.read_bytes(), mime)

    def do_POST(self):
        host = self.headers.get("Host")
        if (
            host not in ALLOWED
            or self.headers.get("Origin") != "http://" + host
            or not self.path.startswith("/studio/")
        ):
            return self.respond(403, {"error": "Asal permintaan ditolak."})
        key = self.headers.get("X-Pair", "")
        role = (
            "pc"
            if self.client_address[0] == "127.0.0.1" and hmac.compare_digest(HOST, key)
            else "hp"
            if hmac.compare_digest(CODE, key)
            else ""
        )
        if not role:
            return self.respond(
                403, {"error": "Kode Wi-Fi tidak sesuai. Lihat terminal komputer."}
            )
        try:
            self.connection.settimeout(30)
            n = int(self.headers.get("Content-Length", 0))
            op = self.path[8:]
            if (
                not 0
                <= n
                <= (
                    25000000
                    if role == "pc" and op == "finish"
                    else 2840000
                    if role == "hp" and op == "push"
                    else 15000
                )
            ):
                raise ValueError()
            status, data = reply(role, op, self.rfile.read(n))
        except (ValueError, TypeError, KeyError, AttributeError, OSError):
            return self.respond(400, {"error": "Data tugas tidak valid."})
        self.respond(
            status, data, "video/mp4" if isinstance(data, bytes) else "application/json"
        )


def main():
    if not (ROOT / "index.html").exists():
        raise SystemExit(
            "Folder docs belum lengkap. Jalankan npm run build terlebih dahulu."
        )
    global WAN_ROOT, WAN_WEIGHTS
    parser = argparse.ArgumentParser()
    parser.add_argument("--wan", type=Path, help="Direktori repositori resmi Wan2.2")
    parser.add_argument("--weights", type=Path, help="Direktori bobot Wan2.2-TI2V-5B")
    args = parser.parse_args()
    if args.wan:
        WAN_ROOT = args.wan.resolve()
        WAN_WEIGHTS = (args.weights or WAN_ROOT / "Wan2.2-TI2V-5B").resolve()
        if not (WAN_ROOT / "generate.py").is_file() or not list(
            WAN_WEIGHTS.glob("*.safetensors")
        ):
            raise SystemExit(
                "Periksa folder Wan2.2 dan Wan2.2-TI2V-5B. Baca README.md."
            )
        print("Mode Wan 2.2 diaktifkan. Pastikan dependensi dan GPU siap.")
    import ipaddress

    ips = sorted(
        {
            s[4][0]
            for s in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
            if ipaddress.ip_address(s[4][0]).is_private
            and not s[4][0].startswith("127.")
        }
    )
    if not ips:
        print("Masukkan IPv4 komputer pada jaringan Wi-Fi pribadi.")
        ip = ipaddress.IPv4Address(input("IPv4 > ").strip())
        if not ip.is_private or ip.is_loopback:
            raise SystemExit("Pilih jaringan lokal.")
        ips = [str(ip)]
    for ip in ips + ["127.0.0.1", "localhost"]:
        ALLOWED.add(ip + ":" + str(PORT))
    with ThreadingHTTPServer(("0.0.0.0", PORT), Station) as httpd:
        print(
            "Gunakan hanya di Wi-Fi pribadi. Jangan buka akses internet atau teruskan port."
        )
        print("Buka di HP, pilih alamat sesuai Wi-Fi:")
        for ip in ips:
            print("  http://" + ip + ":" + str(PORT) + "/#hp")
        print("Kode sementara HP:", CODE)
        url = "http://127.0.0.1:" + str(PORT) + "/#pc=" + HOST
        print("Buka hanya di komputer:", url)
        print("Tutup dengan Ctrl+C saat selesai.")
        webbrowser.open(url)
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            with LOCK:
                JOB.clear()
            with GPU_LOCK:
                pass


if __name__ == "__main__":
    main()
