#!/usr/bin/env bash
# One measured run on the Release build in the booted simulator.
#   [PRELOAD=true] .maestro/perf/run.sh <label> [scroll-and-type|idle-control] [idle ms]
# PRELOAD=true loads 100 older pages (about 5,050 messages) before the probe starts.
# Writes into .local/perf/<label>/: the probe report, a sample every 0.5 s of the app process's
# memory footprint (what Xcode's gauge shows), RSS and CPU time (the simulator app is a Mac
# process), and the screenshot with the frame probe's report.
set -euo pipefail

label=$1
flow=${2:-scroll-and-type}
idle_ms=${3:-25000}
root=$(cd "$(dirname "$0")/../.." && pwd)
out="$root/.local/perf/$label"
mkdir -p "$out"

sample() {
  echo "elapsed_s,pid,footprint_mb,rss_kb,cpu_time"
  local start=$SECONDS
  while true; do
    local pid footprint
    pid=$(pgrep -x fanchat | head -1 || true)
    if [[ -n "$pid" ]]; then
      footprint=$(footprint -p "$pid" 2>/dev/null | grep -oE 'Footprint: [0-9.]+ MB' | grep -oE '[0-9.]+' || true)
      echo "$((SECONDS - start)),$pid,$footprint,$(ps -o rss= -p "$pid" | tr -d ' '),$(ps -o time= -p "$pid" | tr -d ' ')"
    fi
    sleep 0.5
  done
}

sample > "$out/samples.csv" &
sampler=$!
trap 'kill $sampler 2>/dev/null || true' EXIT

started=$(date +%s)
if ! (cd "$out" && maestro test -e RUN="$label" -e IDLE_MS="$idle_ms" -e PRELOAD="${PRELOAD:-false}" "$root/.maestro/perf-$flow.yaml") > "$out/maestro.log" 2>&1; then
  tail -20 "$out/maestro.log"
  exit 1
fi
echo "flow_seconds=$(($(date +%s) - started))" > "$out/report.txt"

kill $sampler 2>/dev/null || true
# The probe's report and the status block are on screen (Maestro cannot read this build's labels).
swift "$root/.maestro/perf/read-screenshot.swift" "$out/perf-$label.png" |
  awk '/^JS thread/ { on = 1 } /^Reset/ { on = 0 } on' | tr '\n' ' ' | perl -pe 's/U[Il] thread/\nUI thread/' >> "$out/report.txt"
echo >> "$out/report.txt"
swift "$root/.maestro/perf/read-screenshot.swift" "$out/perf-$label-status.png" |
  awk '/^Messages loaded/ { want = 1 } want && /^[0-9]+$/ { print "messages_loaded=" $0; want = 0 }
       /pages|^Not run/ { print "history_preload=" $0 }' >> "$out/report.txt"
awk -F, 'NR > 1 && $3 > fp { fp = $3 } NR > 1 && $4 > rss { rss = $4 } END {
  printf "peak_footprint_mb=%s\npeak_rss_mb=%.1f\n", fp, rss / 1024 }' "$out/samples.csv" >> "$out/report.txt"
tail -1 "$out/samples.csv" | awk -F, '{ printf "end_footprint_mb=%s\nend_cpu_time=%s\n", $3, $5 }' >> "$out/report.txt"
cat "$out/report.txt"
