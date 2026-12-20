#!/usr/bin/env python3
"""Small first-party server for the Casal no Mundo page and anonymous reports."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from datetime import date
from pathlib import Path
import json
import base64
import os
import threading
import uuid
from urllib.parse import unquote, urlparse
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
DATA_FILE = ROOT / "conteudo.json"
ANALYTICS_FILE = ROOT / "analytics.json"
LOCK = threading.Lock()
# Same policy as vercel.json, without upgrade-insecure-requests (local HTTP).
CSP = ("default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; "
       "img-src 'self' data: blob: https:; media-src 'self' blob: https:; "
       "connect-src 'self' https://*.supabase.co wss://*.supabase.co; worker-src 'self'; manifest-src 'self'; "
       "frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'")

for env_file in (ROOT / ".env.local", ROOT / ".env"):
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


def read_analytics():
    try:
        return json.loads(ANALYTICS_FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"visits": {}, "clicks": {}, "locations": {}}


def public_config():
    key = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "")
    allowed = key.startswith("sb_publishable_") and len(key) > len("sb_publishable_")
    if key.startswith("eyJ"):
        try:
            payload = key.split(".")[1]
            claims = json.loads(base64.urlsafe_b64decode(payload + "=" * (-len(payload) % 4)))
            allowed = isinstance(claims, dict) and claims.get("role") == "anon"
        except (ValueError, IndexError, UnicodeDecodeError):
            allowed = False
    return {"supabaseUrl": os.environ.get("SUPABASE_URL", "") if allowed else "",
            "supabasePublishableKey": key if allowed else ""}


def supabase_content():
    """With Supabase configured, /api/content mirrors the production endpoint."""
    config = public_config()
    if not config["supabaseUrl"]:
        return None
    try:
        request = Request(config["supabaseUrl"].rstrip("/") + "/rest/v1/site_content?id=eq.1&select=payload",
                          headers={"apikey": config["supabasePublishableKey"], "Accept": "application/json"})
        with urlopen(request, timeout=6) as response:
            rows = json.loads(response.read().decode("utf-8"))
        payload = rows[0].get("payload") if isinstance(rows, list) and rows else None
        return payload if isinstance(payload, dict) else None
    except (OSError, ValueError):
        return None


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, *_args):
        # Do not write visitor IP addresses to the server log.
        pass

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", CSP)
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_head(self):
        # SimpleHTTPRequestHandler otherwise exposes dotfiles, SQL and directories.
        route = unquote(urlparse(self.path).path)
        parts = Path(route.lstrip("/")).parts
        target = (ROOT / route.lstrip("/")).resolve()
        try:
            resolved_parts = target.relative_to(ROOT.resolve()).parts
        except ValueError:
            self.send_error(404)
            return None
        private = {"api", "lib", "supabase", "tests", "node_modules"}
        extensions = {".html", ".js", ".css", ".webmanifest", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".mp4", ".webm", ".woff2"}
        if (any(part.startswith(".") for part in (*parts, *resolved_parts))
                or any(part in private for part in (*parts, *resolved_parts))
                or (route != "/" and (not target.is_file() or
                    (target.suffix.lower() not in extensions and route != "/conteudo.json" and not (parts and parts[0] == "assets" and target.suffix == ".json"))))):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, _path):
        self.send_error(404)
        return None

    def allow_local_write(self):
        if os.environ.get("SUPABASE_URL") or os.environ.get("SUPABASE_PUBLISHABLE_KEY"):
            self.send_json({"error": "use authenticated Supabase endpoints"}, 403)
            return False
        host = self.headers.get("Host", "")
        origin = urlparse(self.headers.get("Origin", ""))
        if (urlparse("//" + host).hostname not in {"localhost", "127.0.0.1", "::1"}
                or origin.scheme not in {"http", "https"} or origin.netloc != host
                or self.headers.get("Sec-Fetch-Site") == "cross-site"):
            self.send_json({"error": "invalid origin"}, 403)
            return False
        return True

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_body(self, max_size=100_000):
        size = int(self.headers.get("Content-Length", "0"))
        if size < 1 or size > max_size:
            raise ValueError("invalid body size")
        return json.loads(self.rfile.read(size).decode("utf-8"))

    def do_GET(self):
        route = urlparse(self.path).path
        if route in ("/painel", "/painel.html", "/admin/"):
            self.send_response(302)
            self.send_header("Location", "/admin")
            self.end_headers()
            return
        if route in ("/site", "/site/"):
            self.path = "/site.html"
            super().do_GET()
            return
        if route in ("/redefinir-senha", "/redefinir-senha/"):
            self.path = "/redefinir-senha.html"
            super().do_GET()
            return
        if route == "/admin":
            self.path = "/painel.html"
            super().do_GET()
            return
        if route == "/api/config":
            self.send_json(public_config())
            return
        if route == "/api/content":
            remote = supabase_content()
            if remote is not None:
                self.send_json(remote)
                return
            try:
                self.send_json(json.loads(DATA_FILE.read_text(encoding="utf-8")))
            except (OSError, json.JSONDecodeError):
                self.send_json({"error": "content unavailable"}, 500)
            return
        if route == "/api/analytics":
            if os.environ.get("SUPABASE_URL") or os.environ.get("SUPABASE_PUBLISHABLE_KEY"):
                self.send_json({"error": "use authenticated Supabase reports"}, 403)
                return
            with LOCK:
                data = read_analytics()
            clicks = data.get("clicks", {})
            visits = data.get("visits", {})
            sections = data.get("sections", {})
            locations = list(data.get("locations", {}).values())
            self.send_json({
                "totalVisits": sum(visits.values()),
                "visitsByDay": visits,
                "sitePages": list(data.get("site_visits", {}).values()),
                "totalClicks": sum(item.get("count", 0) for item in clicks.values()),
                "clicks": sorted(clicks.values(), key=lambda x: x.get("count", 0), reverse=True),
                "sections": sorted(sections.values(), key=lambda x: x.get("count", 0), reverse=True),
                "locations": locations,
            })
            return
        if route == "/api/health":
            self.send_json({"status": "ok"})
            return
        super().do_GET()

    def upload_image(self, video=False):
        # This fallback is available only without Supabase on the loopback server.
        if not self.allow_local_write():
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_json({"error": "invalid size"}, 400)
            return
        max_size = (25 if video else 15) * 1024 * 1024
        if not 0 < size <= max_size:
            self.send_json({"error": "file exceeds size limit"}, 413)
            return
        content_type = self.headers.get("Content-Type", "").split(";")[0]
        extensions = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif"}
        if video:
            extensions = {"video/mp4": "mp4", "video/webm": "webm"}
        if content_type not in extensions:
            self.send_json({"error": "unsupported image format"}, 415)
            return
        body = self.rfile.read(size)
        valid = {
            "image/jpeg": body.startswith(b"\xff\xd8\xff"),
            "image/png": body.startswith(b"\x89PNG\r\n\x1a\n"),
            "image/webp": body[:4] == b"RIFF" and body[8:12] == b"WEBP",
            "image/gif": body[:6] in (b"GIF87a", b"GIF89a"),
        }
        if video:
            valid = {"video/mp4": body[4:8] == b"ftyp" and any(brand in body[8:4096] for brand in (b"isom", b"iso2", b"iso3", b"iso4", b"iso5", b"iso6", b"avc1", b"mp41", b"mp42", b"M4V ", b"dash", b"cmfc", b"MSNV")), "video/webm": body.startswith(b"\x1a\x45\xdf\xa3") and b"webm" in body[:4096]}
        if len(body) != size or not valid[content_type]:
            self.send_json({"error": "invalid image"}, 415)
            return
        filename = f"{uuid.uuid4().hex}.{extensions[content_type]}"
        folder = ROOT / "uploads"
        folder.mkdir(exist_ok=True)
        (folder / filename).write_bytes(body)
        self.send_json({"url": f"/uploads/{filename}"}, 201)

    def do_POST(self):
        route = urlparse(self.path).path
        if route == "/api/media":
            self.upload_image(video=True)
            return
        if route == "/api/uploads":
            self.upload_image()
            return
        try:
            payload = self.read_body(4_000)
            if not isinstance(payload, dict):
                raise ValueError("invalid payload")
        except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
            self.send_json({"error": "invalid request"}, 400)
            return
        if route in ("/api/track", "/api/location") and (os.environ.get("SUPABASE_URL") or os.environ.get("SUPABASE_PUBLISHABLE_KEY")):
            # Local previews never write to the production reports.
            self.send_json({"ok": True, "recorded": False}, 202)
            return
        if route == "/api/track" and payload.get("type") == "location":
            route = "/api/location"
        today = date.today().isoformat()
        with LOCK:
            data = read_analytics()
            if route == "/api/track":
                event_type = payload.get("type")
                if event_type == "visit":
                    event_id = str(payload.get("id", ""))[:80]
                    if event_id.startswith("site:visit:"):
                        pages = data.setdefault("site_visits", {})
                        page = pages.setdefault(event_id, {"id": event_id, "label": str(payload.get("label", "Página do Site"))[:120], "count": 0})
                        page["count"] += 1
                    else:
                        visits = data.setdefault("visits", {})
                        visits[today] = visits.get(today, 0) + 1
                elif event_type == "click":
                    event_id = str(payload.get("id", ""))[:80]
                    if not event_id:
                        self.send_json({"error": "missing id"}, 400)
                        return
                    clicks = data.setdefault("clicks", {})
                    item = clicks.setdefault(event_id, {"id": event_id, "label": str(payload.get("label", "Link"))[:120], "count": 0, "days": {}})
                    item["label"] = str(payload.get("label", item.get("label", "Link")))[:120]
                    item["count"] = item.get("count", 0) + 1
                    days = item.setdefault("days", {})
                    days[today] = days.get(today, 0) + 1
                elif event_type == "section":
                    section_id = str(payload.get("id", ""))[:80]
                    if not section_id:
                        self.send_json({"error": "missing section id"}, 400)
                        return
                    sections = data.setdefault("sections", {})
                    item = sections.setdefault(section_id, {"id": section_id, "label": str(payload.get("label", "Seção"))[:120], "count": 0, "days": {}})
                    item["label"] = str(payload.get("label", item.get("label", "Seção")))[:120]
                    item["count"] = item.get("count", 0) + 1
                    days = item.setdefault("days", {})
                    days[today] = days.get(today, 0) + 1
                else:
                    self.send_json({"error": "unsupported event"}, 400)
                    return
            elif route == "/api/location":
                try:
                    lat, lon = float(payload["lat"]), float(payload["lon"])
                except (KeyError, TypeError, ValueError):
                    self.send_json({"error": "invalid coordinates"}, 400)
                    return
                if not (-90 <= lat <= 90 and -180 <= lon <= 180):
                    self.send_json({"error": "invalid coordinates"}, 400)
                    return
                # Coordinates arrive rounded to one decimal by the page (~10 km).
                key = f"{lat:.1f},{lon:.1f}"
                locations = data.setdefault("locations", {})
                item = locations.setdefault(key, {"lat": round(lat, 1), "lon": round(lon, 1), "count": 0})
                item["count"] = item.get("count", 0) + 1
                item["lastSeen"] = today
            else:
                self.send_json({"error": "not found"}, 404)
                return
            ANALYTICS_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        self.send_json({"ok": True}, 201)

    def do_PUT(self):
        if urlparse(self.path).path != "/api/content":
            self.send_json({"error": "not found"}, 404)
            return
        if not self.allow_local_write():
            return
        try:
            content = self.read_body(2_000_000)
            if not isinstance(content, dict) or not isinstance(content.get("profile"), dict):
                raise ValueError("invalid content")
            serialized = json.dumps(content, ensure_ascii=False, indent=2) + "\n"
            with LOCK:
                DATA_FILE.write_text(serialized, encoding="utf-8")
                # Keep local-file fallback in sync for the project preview.
                fallback = "window.CNM_DEFAULT_DATA = " + json.dumps(content, ensure_ascii=False, indent=2) + ";\n"
                (ROOT / "defaults.js").write_text(fallback, encoding="utf-8")
            self.send_json({"ok": True})
        except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
            self.send_json({"error": "invalid content"}, 400)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Casal no Mundo local: http://127.0.0.1:{port}/admin", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
