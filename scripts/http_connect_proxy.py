#!/usr/bin/env python3
"""HTTP CONNECT helper for ssh ProxyCommand: host port [proxy_host] [proxy_port]"""
import os, select, socket, sys

def main():
    if len(sys.argv) < 3:
        sys.stderr.write("usage: http_connect_proxy.py host port [proxy_host] [proxy_port]\n")
        return 2
    host, port = sys.argv[1], sys.argv[2]
    ph, pp = "127.0.0.1", 8791
    if len(sys.argv) >= 5:
        ph, pp = sys.argv[3], int(sys.argv[4])
    s = socket.create_connection((ph, int(pp)), timeout=20)
    req = f"CONNECT {host}:{port} HTTP/1.1\r\nHost: {host}:{port}\r\n\r\n"
    s.sendall(req.encode())
    buf = b""
    while b"\r\n\r\n" not in buf:
        chunk = s.recv(4096)
        if not chunk:
            break
        buf += chunk
    header, _, rest = buf.partition(b"\r\n\r\n")
    first = header.split(b"\r\n", 1)[0].decode("latin1", "replace")
    if " 200 " not in first and not first.endswith(" 200"):
        sys.stderr.write(header.decode("latin1", "replace") + "\n")
        return 1
    if rest:
        os.write(1, rest)
    s.settimeout(None)
    stdin = sys.stdin.fileno()
    try:
        while True:
            r, _, _ = select.select([s, stdin], [], [])
            if stdin in r:
                data = os.read(stdin, 65536)
                if not data:
                    break
                s.sendall(data)
            if s in r:
                data = s.recv(65536)
                if not data:
                    break
                os.write(1, data)
    except (BrokenPipeError, ConnectionResetError):
        pass
    finally:
        s.close()
    return 0

if __name__ == "__main__":
    sys.exit(main())
