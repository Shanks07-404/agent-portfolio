"""Local labelling page for the fit-check ranker.

    python ml/label/serve.py            # then open http://127.0.0.1:8765

Binds to 127.0.0.1 only. Job descriptions are stored on this machine in
ml/data/raw/ and ml/data/labels/ (both gitignored); nothing is sent anywhere.
Pre-labels come from the site's own rules (scripts/ml-export.ts via tsx), so
they match exactly what /fit does today.

Standard library only, so it runs without the ML requirements installed.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from fitdata import (  # noqa: E402
    EVIDENCE_PATH,
    LABELS,
    LEVELS,
    LABEL_DIR,
    RAW_DIR,
    REPO,
    load_evidence,
    split_for,
)

PAGE = Path(__file__).with_name("index.html")
MAX_BODY = 200_000
SLUG = re.compile(r"[^a-z0-9]+")
META = {"region": {"uae", "gcc", "global"}, "family": {"ml", "data", "ai", "swe", "backend"}, "seniority": {"intern", "junior", "mid+"}}


def tsx(*args: str, stdin: str | None = None) -> str:
    cmd = ["npx", "--no-install", "tsx", "scripts/ml-export.ts", *args]
    res = subprocess.run(cmd, cwd=REPO, input=stdin, capture_output=True, text=True, timeout=120)
    if res.returncode:
        raise RuntimeError(res.stderr.strip() or "ml-export failed")
    return res.stdout


def refresh_evidence() -> None:
    """Rebuild the evidence catalogue if knowledge/ changed since it was written."""
    newest = max(p.stat().st_mtime for p in (REPO / "knowledge").glob("*.json"))
    if not EVIDENCE_PATH.exists() or EVIDENCE_PATH.stat().st_mtime < newest:
        EVIDENCE_PATH.write_text(tsx("evidence"))


def jd_path(jd_id: str) -> Path:
    if not re.fullmatch(r"[a-z0-9-]{1,80}", jd_id):
        raise ValueError("bad jd id")
    return LABEL_DIR / f"{jd_id}.json"


def new_id(company: str, title: str) -> str:
    base = SLUG.sub("-", f"{company} {title}".lower()).strip("-")[:60] or "jd"
    jd_id, n = base, 2
    while (LABEL_DIR / f"{jd_id}.json").exists():
        jd_id, n = f"{base}-{n}", n + 1
    return jd_id


def create(body: dict) -> dict:
    text = str(body.get("text", "")).strip()
    if len(text) < 40:
        raise ValueError("paste the full job description")
    meta = {k: str(body.get(k, "")).strip() for k in ("title", "company", "region", "family", "seniority", "source")}
    for k, ok in META.items():
        if meta[k] not in ok:
            raise ValueError(f"{k} must be one of {sorted(ok)}")
    jd_id = new_id(meta["company"], meta["title"])
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    (RAW_DIR / f"{jd_id}.txt").write_text(text + "\n")
    rows = [json.loads(r) for r in tsx("prelabel", stdin=json.dumps({"jd_id": jd_id, "text": text})).splitlines() if r.strip()]
    lines = [{"line_no": r["line_no"], "text": r["text"], "pre_label": r["pre_label"], "label": None, "hits": r["hits"]} for r in rows]
    reqs = [
        {
            "line_no": r["line_no"],
            "span": h["span"],
            "evidence_ids": h["ids"] if h["level"] != "gap" else [],
            "level": h["level"],
            # what the rules said, kept so edits below don't erase the baseline
            "rule": {"key": h["key"], "ids": h["ids"], "level": h["level"]},
            "checked": False,
        }
        for r in rows
        for h in r["hits"]
    ]
    doc = {"jd_id": jd_id, **meta, "split": split_for(jd_id), "added": date.today().isoformat(), "lines": lines, "requirements": reqs, "score": None}
    save(jd_id, doc)
    return doc


def validate(doc: dict, evidence_ids: set[str]) -> None:
    for ln in doc["lines"]:
        if ln["label"] not in (None, *LABELS):
            raise ValueError(f"line {ln['line_no']}: bad label {ln['label']!r}")
    n = len(doc["lines"])
    for r in doc["requirements"]:
        if not (0 <= r["line_no"] < n) or r["level"] not in LEVELS:
            raise ValueError(f"bad requirement {r}")
        unknown = [e for e in r["evidence_ids"] if e not in evidence_ids]
        if unknown:
            raise ValueError(f"not in knowledge/: {unknown}")
        if r["level"] == "gap" and r["evidence_ids"]:
            raise ValueError(f"'{r['span']}': a gap has no evidence")
    s = doc.get("score")
    if s is not None and not (0 <= int(s["value"]) <= 100):
        raise ValueError("score must be 0–100")


def save(jd_id: str, doc: dict) -> None:
    LABEL_DIR.mkdir(parents=True, exist_ok=True)
    tmp = jd_path(jd_id).with_suffix(".tmp")
    tmp.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + "\n")
    tmp.replace(jd_path(jd_id))


def summary(doc: dict) -> dict:
    lines = doc["lines"]
    return {
        "jd_id": doc["jd_id"],
        "title": doc["title"],
        "company": doc["company"],
        "split": doc["split"],
        "lines": len(lines),
        "labelled": sum(ln["label"] is not None for ln in lines),
        "reqs_checked": sum(r["checked"] for r in doc["requirements"]),
        "score": doc["score"]["value"] if doc.get("score") else None,
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "fit-label/1"

    def log_message(self, *_):  # keep job-description text out of the terminal
        pass

    def send(self, code: int, body: bytes, ctype: str = "application/json") -> None:
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'")
        self.end_headers()
        self.wfile.write(body)

    def json(self, obj, code: int = 200) -> None:
        self.send(code, json.dumps(obj, ensure_ascii=False).encode())

    def body(self) -> dict:
        n = int(self.headers.get("Content-Length", 0))
        if n > MAX_BODY:
            raise ValueError("too large")
        return json.loads(self.rfile.read(n) or b"{}")

    def guard(self) -> bool:
        # Only this page may write: blocks other sites in the browser posting to localhost.
        host = self.headers.get("Host", "")
        origin = self.headers.get("Origin")
        if not host.startswith(("127.0.0.1:", "localhost:")) or (origin and origin != f"http://{host}"):
            self.json({"error": "forbidden"}, 403)
            return False
        return True

    def do_GET(self):
        if not self.guard():
            return
        try:
            if self.path == "/":
                return self.send(200, PAGE.read_bytes(), "text/html; charset=utf-8")
            if self.path == "/favicon.ico":
                return self.send(204, b"", "image/x-icon")
            if self.path == "/api/evidence":
                return self.json(load_evidence())
            if self.path == "/api/jds":
                docs = [json.loads(p.read_text()) for p in sorted(LABEL_DIR.glob("*.json"))]
                return self.json([summary(d) for d in sorted(docs, key=lambda d: d.get("added", ""), reverse=True)])
            m = re.fullmatch(r"/api/jd/([a-z0-9-]+)", self.path)
            if m:
                return self.json(json.loads(jd_path(m[1]).read_text()))
            self.json({"error": "not found"}, 404)
        except FileNotFoundError:
            self.json({"error": "not found"}, 404)

    def do_POST(self):
        if not self.guard():
            return
        try:
            if self.path != "/api/jd":
                return self.json({"error": "not found"}, 404)
            self.json(create(self.body()), 201)
        except (ValueError, RuntimeError) as e:
            self.json({"error": str(e)}, 400)

    def do_PUT(self):
        if not self.guard():
            return
        m = re.fullmatch(r"/api/jd/([a-z0-9-]+)", self.path)
        if not m:
            return self.json({"error": "not found"}, 404)
        try:
            doc = self.body()
            old = json.loads(jd_path(m[1]).read_text())
            # text, ids and split are fixed once created; only labels change
            for k in ("jd_id", "split", "added"):
                doc[k] = old[k]
            for a, b in zip(doc["lines"], old["lines"], strict=True):
                a["text"], a["pre_label"], a["hits"] = b["text"], b["pre_label"], b["hits"]
            validate(doc, {e["id"] for e in load_evidence()})
            save(m[1], doc)
            self.json(summary(doc))
        except FileNotFoundError:
            self.json({"error": "not found"}, 404)
        except (ValueError, KeyError, TypeError) as e:
            self.json({"error": str(e)}, 400)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--port", type=int, default=8765)
    args = ap.parse_args()
    refresh_evidence()
    LABEL_DIR.mkdir(parents=True, exist_ok=True)
    print(f"Labelling page: http://127.0.0.1:{args.port}  (Ctrl+C to stop)")
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
