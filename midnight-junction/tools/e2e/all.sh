#!/usr/bin/env bash
# Runs every end-to-end script against a built copy: npm run build && npm run preview & bash tools/e2e/all.sh
# Two at a time, because each one drives a software-rendered browser.
cd "$(dirname "$0")/../.."; URL="${URL:-http://127.0.0.1:4173/#test}"; export SHOTS="${SHOTS:-$PWD/dist/shots}"; mkdir -p "$SHOTS"; LOG=$(mktemp -d)
jobs_list=("build 1280 720 1" "system 1000 640 1" "saves 1000 640 1" "opening 1280 720 1" "gateway 1280 720 1" "weather 1280 720 1" "touch 390 844 1 touch" "touch 844 390 1 touch" "touch 1024 768 1 touch")
printf '%s\n' "${jobs_list[@]}" | grep -E "${1:-.}" | xargs -P "${JOBS:-2}" -I{} bash -c 'set -- {}; n="$1-$2x$3"; timeout 110 node tools/e2e/run.cjs "tools/e2e/$1.cjs" "$2" "$3" "$4" "${5:-}" "'"$URL"'" > "'"$LOG"'/$n" 2>&1; c=$?; echo "== $n (exit $c)"; grep -v "^ok" "'"$LOG"'/$n"; ! grep -q "^FAIL\|^SCRIPT\|^PAGEERR" "'"$LOG"'/$n" && [ "$c" = 0 ]'
