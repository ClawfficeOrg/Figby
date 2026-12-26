#!/usr/bin/env python3
"""One Figby stdio MCP process per context or JSON action list."""

import argparse
import base64
import json
import os
import re
import select
import subprocess
import sys
import time
from pathlib import Path


class Figby:
    def __init__(self, root=".", env=None):
        self.root = Path(root).resolve()
        self.env = dict(os.environ, **(env or {}))
        self.seq = 0

    def __enter__(self):
        server = self.root / "scripts/figby-mcp.py"
        if not server.is_file():
            raise FileNotFoundError(f"No Figby MCP server under {self.root}")
        self.proc = subprocess.Popen(
            [sys.executable, "-u", str(server)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            cwd=self.root,
            env=self.env,
            text=True,
            encoding="utf-8",
        )
        try:
            hello = self.rpc(
                "initialize",
                {
                    "protocolVersion": "2024-11-05",
                    "capabilities": {},
                    "clientInfo": {"name": "figby-skill", "version": "1"},
                },
            )
            if hello["serverInfo"]["name"] != "figby-tui-control":
                raise RuntimeError("Unexpected server identity")
            self.rpc("notifications/initialized", {}, notify=True)
            self.tools = {t["name"]: t for t in self.rpc("tools/list", {})["tools"]}
            return self
        except BaseException:
            self.close()
            raise

    def rpc(self, method, params, notify=False):
        msg = {"jsonrpc": "2.0", "method": method, "params": params}
        if not notify:
            self.seq += 1
            msg["id"] = self.seq
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()
        if notify:
            return
        timeout = 300 if params.get("name") == "record_stop" else 50
        if not select.select([self.proc.stdout], [], [], timeout)[0]:
            raise TimeoutError(method)
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("Figby MCP closed the transport")
        reply = json.loads(line)
        if reply.get("id") != self.seq or "error" in reply:
            raise RuntimeError(reply)
        return reply["result"]

    def call(self, name, **args):
        if name not in self.tools:
            raise ValueError(f"Tool not advertised by Figby: {name}")
        if (
            name == "launch"
            and "record" in args
            and not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,63}", args["record"])
        ):
            raise ValueError("Use a simple recording basename")
        result = self.rpc("tools/call", {"name": name, "arguments": args})
        content = result["content"]
        if result.get("isError"):
            raise RuntimeError(f"{name}: {content[0]['text']}")
        data = json.loads(content[0]["text"])
        for part in content[1:]:
            if part["type"] == "image":
                data["png_base64"] = part["data"]
        return data

    def close(self):
        self.proc.stdin.close()  # EOF lets this server clean up its own tmux session.
        try:
            self.proc.wait(timeout=15)
        except subprocess.TimeoutExpired:
            self.proc.terminate()
            self.proc.wait(timeout=15)
        finally:
            self.proc.stdout.close()

    def __exit__(self, *exc):
        self.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=".", help="Figby checkout")
    parser.add_argument(
        "plan", nargs="?", help="JSON action array or - for stdin. Omit to list tools."
    )
    args = parser.parse_args()
    with Figby(args.root) as app:
        if not args.plan:
            print(json.dumps(list(app.tools.values()), indent=2))
            return
        actions = json.loads(
            sys.stdin.read() if args.plan == "-" else Path(args.plan).read_text()
        )
        for step in actions:
            if "sleep" in step:
                time.sleep(float(step["sleep"]))
                continue
            name = step["tool"]
            data = app.call(name, **step.get("args", {}))
            png = data.pop("png_base64", None)
            if "png" in step:
                if not png:
                    raise ValueError("Only snapshot returns a PNG")
                with open(step["png"], "xb") as out:
                    out.write(base64.b64decode(png, validate=True))
            print(
                json.dumps({"tool": name, "result": data}, ensure_ascii=False),
                flush=True,
            )
            if data.get("found") is False:
                raise RuntimeError(f"Timed out waiting for {step['args']['text']!r}")


if __name__ == "__main__":
    main()
