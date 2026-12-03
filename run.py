import functools
import http.server
import pathlib
import threading
import webbrowser

folder = pathlib.Path(__file__).resolve().parent / 'dist'
address = 'http://127.0.0.1:8765'
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(folder))
try:
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 8765), handler)
except OSError:
    print('8765 端口已被占用，请关闭先前的服务后重试。')
    raise SystemExit(1)
threading.Timer(.8, lambda: webbrowser.open(address)).start()
print('空气吉他已启动：' + address)
print('保持窗口开启。按 Ctrl+C 或关闭窗口停止服务。')
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
