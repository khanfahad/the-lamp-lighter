#!/usr/bin/env bash
# geometry -> light samples -> light -> pictures.   bake/all.sh <samples> [atlas size] [quality, lower is better]
# On a Mac this uses the graphics chip (bake.swift). Elsewhere it uses the processor (bake.cpp, needs Embree 4).
set -e; cd "$(dirname "$0")/.."; B=${LAMP_TMP:-/tmp/lamplighter-bake}; mkdir -p "$B"
if command -v swiftc >/dev/null; then [ "$B/baker" -nt bake/bake.swift ] || swiftc -O bake/bake.swift -o "$B/baker"
else [ "$B/baker" -nt bake/bake.cpp ] || g++ -O3 -march=native -std=c++17 bake/bake.cpp -o "$B/baker" -lembree4 -lpthread; fi
node bake/export.mjs "$B" ${2:-2048}; "$B/baker" "$B" ${1:-256} 6; node --max-old-space-size=12000 bake/pack.mjs "$B" baked ${3:-24}
