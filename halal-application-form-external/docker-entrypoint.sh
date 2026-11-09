#!/bin/sh
set -e
# Container rootfs is read-only; only /tmp is writable (tmpfs).
mkdir -p /tmp/next-cache
# server.js listens on PORT/HOSTNAME. Docker sets HOSTNAME to the container id,
# so it's forced to all interfaces here.
export PORT="${PORT:-3000}" HOSTNAME=0.0.0.0
exec node server.js
