#!/bin/bash
# Builds only the epic, after a small change. Takes seconds if the land is as it was.
cd "$(dirname "$0")/../.." && (npx vite build --config vite.epic.config.ts && npx tsx scripts/bake.ts dist/epic/world.bin) 2>&1 | tail -2
