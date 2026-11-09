#!/bin/sh
set -e
mkdir -p /tmp/next-cache
exec node_modules/.bin/next start -p "${PORT:-3000}" -H "${HOSTNAME:-0.0.0.0}"
