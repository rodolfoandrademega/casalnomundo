import base64
import importlib.util
import io
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('cnm_security_server', Path(__file__).resolve().parents[1] / 'server.py')
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)


class Socket:
    def __init__(self, request):
        self.request = io.BytesIO(request)
        self.output = bytearray()

    def makefile(self, *_args):
        return self.request

    def sendall(self, data):
        self.output.extend(data)


class SecurityTests(unittest.TestCase):
    def request(self, path, method='GET', body=b'', origin='http://localhost:8000', host='localhost:8000'):
        wire = (f'{method} {path} HTTP/1.0\r\nHost: {host}\r\nContent-Length: {len(body)}\r\n' +
                (f'Origin: {origin}\r\n' if origin else '') + '\r\n').encode() + body
        connection = Socket(wire)
        server.Handler(connection, ('127.0.0.1', 1), object())
        return bytes(connection.output)

    def test_private_files_traversal_symlinks_and_directory_listing_are_blocked(self):
        with TemporaryDirectory() as folder, TemporaryDirectory() as outside, patch.object(server, 'ROOT', Path(folder)):
            root = Path(folder)
            for name in ['.env.local', '.git/config', 'supabase/access.sql', 'api/config.js', 'lib/member-input.js', 'tests/sample.js', 'server.py']:
                target = root / name
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_text('PRIVATE_SENTINEL')
            (root / 'assets').mkdir()
            (root / 'assets' / 'safe.css').write_text('body{}')
            (root / 'alias.js').symlink_to(root / '.env.local')
            (Path(outside) / 'secret.js').write_text('PRIVATE_SENTINEL')
            (root / 'external.js').symlink_to(Path(outside) / 'secret.js')
            for method in ['GET', 'HEAD']:
                for path in ['/.env.local', '/%2eenv.local', '/.git/config', '/supabase/access.sql', '/api/config.js', '/lib/member-input.js', '/tests/sample.js', '/server.py', '/assets/', '/', '/alias.js', '/external.js', '/assets/%2e%2e/.env.local']:
                    response = self.request(path, method)
                    self.assertIn(b' 404 ', response.split(b'\r\n')[0], (method, path))
                    self.assertNotIn(b'PRIVATE_SENTINEL', response)
            self.assertIn(b' 200 ', self.request('/assets/safe.css').split(b'\r\n')[0])

    def test_local_content_write_requires_matching_origin_and_no_supabase(self):
        with TemporaryDirectory() as folder, patch.object(server, 'ROOT', Path(folder)), patch.object(server, 'DATA_FILE', Path(folder) / 'content.json'):
            target = Path(folder) / 'content.json'
            body = json.dumps({'profile': {'name': 'Test'}}).encode()
            for env in [{'SUPABASE_URL': 'https://project.supabase.co', 'SUPABASE_PUBLISHABLE_KEY': ''}, {'SUPABASE_URL': '', 'SUPABASE_PUBLISHABLE_KEY': 'configured'}]:
                with patch.dict(os.environ, env):
                    self.assertIn(b' 403 ', self.request('/api/content', 'PUT', body).split(b'\r\n')[0])
            with patch.dict(os.environ, {'SUPABASE_URL': '', 'SUPABASE_PUBLISHABLE_KEY': ''}):
                for origin, host in [(None, 'localhost:8000'), ('https://other.example', 'localhost:8000'), ('http://attacker.example:8000', 'attacker.example:8000')]:
                    self.assertIn(b' 403 ', self.request('/api/content', 'PUT', body, origin, host).split(b'\r\n')[0])
                self.assertFalse(target.exists())
                self.assertIn(b' 200 ', self.request('/api/content', 'PUT', body).split(b'\r\n')[0])
                self.assertEqual(json.loads(target.read_text())['profile']['name'], 'Test')

    def test_recovery_route_and_security_headers(self):
        response = self.request('/redefinir-senha')
        self.assertIn(b' 200 ', response.split(b'\r\n')[0])
        self.assertIn(b'id="recovery-password"', response)
        for header in [b'Cache-Control: no-store', b'X-Frame-Options: DENY', b'Referrer-Policy: no-referrer']:
            self.assertIn(header, response)

    def test_public_config_never_returns_server_credentials(self):
        token = lambda role: 'eyJhbGciOiJIUzI1NiJ9.' + base64.urlsafe_b64encode(json.dumps({'role': role}).encode()).decode().rstrip('=') + '.synthetic'
        for key in ['sb_secret_SYNTHETIC', token('service_role'), 'eyJ.malformed.token', 'unknown']:
            with patch.dict(os.environ, {'SUPABASE_URL': 'https://project.supabase.co', 'SUPABASE_PUBLISHABLE_KEY': key}):
                self.assertEqual(server.public_config(), {'supabaseUrl': '', 'supabasePublishableKey': ''})
        for key in ['sb_publishable_SYNTHETIC', token('anon')]:
            with patch.dict(os.environ, {'SUPABASE_PUBLISHABLE_KEY': key}):
                self.assertEqual(server.public_config()['supabasePublishableKey'], key)


if __name__ == '__main__':
    unittest.main()
