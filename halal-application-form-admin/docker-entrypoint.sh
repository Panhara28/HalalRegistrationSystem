#!/bin/sh
set -e
# Container rootfs is read-only; only /tmp is writable (tmpfs).
mkdir -p /tmp/next-cache
exec node server.js
