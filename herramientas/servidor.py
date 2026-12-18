"""Sirve web/ en http://localhost:8000 sin caché, para ver siempre la última versión de app.js al recargar.
Uso: python herramientas/servidor.py [puerto]"""
import functools, http.server, os, sys

WEB = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'web')


class SinCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(SinCache, directory=WEB)).serve_forever()
