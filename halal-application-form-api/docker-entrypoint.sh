#!/bin/sh
set -e
# The container rootfs is read-only; only /tmp is writable (tmpfs).
# Uploaded files are stored in MongoDB (FILE_STORAGE=gridfs, the default) —
# /tmp is in-memory, wiped on every deploy and not shared between servers.
# Allow `docker run <image> node dist/scripts/seed-bootstrap.js` etc.
if [ "$#" -gt 0 ]; then
  exec "$@"
fi
exec node dist/server.js
