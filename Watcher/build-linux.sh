#!/bin/sh
# Build a single-file Linux binary: ./build-linux.sh  ->  dist/Watcher
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
    echo "[ERROR] Node.js is not installed. Install Node.js 22 LTS first." >&2
    exit 1
fi

echo "[1/4] Installing dependencies..."
npm install --no-audit --no-fund

echo "[2/4] Bundling..."
npm run bundle

echo "[3/4] Creating the SEA blob..."
node --experimental-sea-config sea-config.json

echo "[4/4] Building dist/Watcher..."
mkdir -p dist
cp "$(command -v node)" dist/Watcher
npx postject dist/Watcher NODE_SEA_BLOB dist/sea-prep.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
chmod +x dist/Watcher

echo "Done! Run it with: ./dist/Watcher   (it still needs the MySQL database and config.js values to be valid)"
