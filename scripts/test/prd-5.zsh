#!/usr/bin/env zsh
set -e
ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
exec zsh "$ROOT_DIR/scripts/test/run.zsh" --scope prd5 "$@"
