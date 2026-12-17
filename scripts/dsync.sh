#!/data/data/com.termux/files/usr/bin/bash
# dsync: pull the newest Dreadspire drop from Downloads and push it.
# Works for a .bundle, or a .zip with a .bundle inside (Hark or Gemini).
set -e
REPO=~/GSTLValt
DL=~/storage/downloads
DONE=~/dreadspire-done
mkdir -p "$DONE"
cd "$REPO"
f=$(ls -t "$DL"/*.bundle "$DL"/*.zip 2>/dev/null | head -1 || true)
[ -z "$f" ] && { echo "No .bundle or .zip in Downloads."; exit 1; }
echo "Using: $(basename "$f")"
b="$f"
if [ "${f##*.}" = "zip" ]; then
  tmp=$(mktemp -d)
  unzip -oq "$f" -d "$tmp"
  b=$(find "$tmp" -name '*.bundle' | head -1)
  [ -z "$b" ] && { echo "No .bundle inside that zip."; exit 1; }
fi
git bundle verify "$b" >/dev/null
ref=$(git bundle list-heads "$b" | awk '/refs\/heads\/main|HEAD/{print $2; exit}')
[ -z "$ref" ] && ref=$(git bundle list-heads "$b" | awk '{print $2; exit}')
git pull --no-edit "$b" "$ref"
git push origin main
mv "$f" "$DONE/"
echo "Done. Pushed $(git log --oneline -1)"
