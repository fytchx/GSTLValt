#!/bin/sh
# After a Pages build: code strings like '/assets/x.png' point at the domain root.
# Prefix them with the Pages base so they resolve under /GSTLValt/.
set -e
BASE="${PAGES_BASE:-/GSTLValt/}"
for f in dist/assets/*.js dist/assets/*.css; do
  sed -i "s#\([\"'\`(]\)/assets/#\1${BASE}assets/#g" "$f"
done
# Vite already prefixed its own chunk paths; undo any double prefix.
for f in dist/assets/*.js dist/assets/*.css dist/index.html; do
  sed -i "s#${BASE}${BASE#/}#${BASE}#g" "$f"
done
