#!/usr/bin/env python3
"""Minimal local HTTP server for the UBSWPC Dream Team Dev Sandbox."""

from __future__ import annotations

import argparse
import functools
import http.server
import json
import re
import socket
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TIER_ORDER = (
    "Career",
    "Prime",
    "Talisman",
    "EUSA",
    "Immortal",
    "Debut",
    "Hattrick Hero",
    "Iron Man",
    "Fresher",
    "Anchor",
    "Wall",
)


def sync_card_designs() -> None:
    """Sync updated CL2|... codes from CARD_DESIGN_NOTES.md into src/ui/card-designs.js."""
    notes_path = ROOT / "CARD_DESIGN_NOTES.md"
    designs_path = ROOT / "src" / "ui" / "card-designs.js"
    if not notes_path.exists() or not designs_path.exists():
        return

    notes_codes: dict[str, str] = {}
    current_tier: str | None = None
    for raw_line in notes_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if line.startswith("## "):
            heading = line[3:].strip()
            current_tier = heading if heading in TIER_ORDER else None
            continue
        if current_tier and current_tier not in notes_codes and line.startswith("CL2|"):
            notes_codes[current_tier] = line

    if not notes_codes:
        return

    designs_text = designs_path.read_text(encoding="utf-8")
    block_match = re.search(
        r"export const DEFAULT_TIER_CODES = \{.*?\r?\n\};",
        designs_text,
        flags=re.DOTALL,
    )
    if not block_match:
        return

    block = block_match.group(0)
    current_codes: dict[str, str] = {}
    for tier in TIER_ORDER:
        tier_match = re.search(
            rf'^\s*(?:"{re.escape(tier)}"|{re.escape(tier)}):\s*\r?\n\s*"([^"]*)"',
            block,
            flags=re.MULTILINE,
        )
        if tier_match:
            current_codes[tier] = tier_match.group(1)

    updated: list[str] = []
    merged_codes: dict[str, str] = {}
    for tier in TIER_ORDER:
        existing = current_codes.get(tier, "")
        candidate = notes_codes.get(tier, "")
        if candidate and candidate != existing:
            merged_codes[tier] = candidate
            updated.append(tier)
        else:
            merged_codes[tier] = existing

    if not updated:
        return

    newline = "\r\n" if "\r\n" in designs_text else "\n"
    entries = [
        f"  {tier if re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', tier) else json.dumps(tier)}:{newline}    {json.dumps(merged_codes[tier])},"
        for tier in TIER_ORDER
    ]
    new_block = (
        f"export const DEFAULT_TIER_CODES = {{{newline}"
        + newline.join(entries)
        + f"{newline}}};"
    )
    new_text = (
        designs_text[: block_match.start()]
        + new_block
        + designs_text[block_match.end() :]
    )
    designs_path.write_text(new_text, encoding="utf-8", newline="")
    print(f"Synced card designs from CARD_DESIGN_NOTES.md (updated: {', '.join(updated)})")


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
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".ttf": "font/ttf",
        ".otf": "font/otf",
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
    sync_card_designs()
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
