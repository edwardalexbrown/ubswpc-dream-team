#!/usr/bin/env python3
"""Minimal local HTTP server for the UBSWPC Dream Team Dev Sandbox."""

from __future__ import annotations

import argparse
import functools
import http.server
import socket
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class SandboxHandler(http.server.SimpleHTTPRequestHandler):
    """Serve repo files with guaranteed JS/JSON MIME types on Windows."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".html": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".png": "image/png",
    }

    def end_headers(self) -> None:
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def detect_lan_ip() -> str:
    """Best-effort detection of this machine's LAN IPv4 address."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            if ip and not ip.startswith("127."):
                return ip
    except OSError:
        pass
    try:
        ip = socket.gethostbyname(socket.gethostname())
        if ip and not ip.startswith("127."):
            return ip
    except OSError:
        pass
    return "127.0.0.1"


def main() -> None:
    parser = argparse.ArgumentParser(description="Local HTTP server for UBSWPC Dream Team Dev Sandbox.")
    parser.add_argument("port", nargs="?", type=int, default=8000, help="Port to listen on (default: 8000)")
    parser.add_argument("--lan", action="store_true", help="Bind to 0.0.0.0 so phones on the same Wi-Fi can connect")
    args = parser.parse_args()

    host = "0.0.0.0" if args.lan else "127.0.0.1"
    handler = functools.partial(SandboxHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer((host, args.port), handler)

    local_url = f"http://127.0.0.1:{args.port}/src/ui/sandbox.html"
    print(f"UBSWPC Dream Team Dev Sandbox serving {ROOT}")
    print(f"  PC Sandbox:       {local_url}")
    if args.lan:
        lan_ip = detect_lan_ip()
        print(f"  Phone Game (Bo5): http://{lan_ip}:{args.port}/src/ui/sandbox.html?play=1")
        print(f"  Phone Draft:      http://{lan_ip}:{args.port}/src/ui/sandbox.html?play=1&draft=1")
        print(f"  Phone Sandbox:    http://{lan_ip}:{args.port}/src/ui/sandbox.html")
        print("  (Ensure phone is on the same Wi-Fi; allow Python in Windows Firewall if prompted.)")
    print("Press Ctrl+C to stop.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
