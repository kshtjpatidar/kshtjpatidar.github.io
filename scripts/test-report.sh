#!/usr/bin/env bash
set -uo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUTPUT_DIR="$ROOT_DIR/docs/test-output"
REPORT_PATH="$ROOT_DIR/docs/TEST_REPORT.md"
BACKEND_OUTPUT="$OUTPUT_DIR/backend.txt"
FRONTEND_OUTPUT="$OUTPUT_DIR/frontend.txt"

mkdir -p "$OUTPUT_DIR"

REPORT_DATE="$(date -u +%Y-%m-%d)"
NODE_VERSION="$(node --version)"

BACKEND_STATUS=0
if (cd "$ROOT_DIR/backend" && NO_COLOR=1 FORCE_COLOR=0 npm_config_color=false npm run test:coverage) >"$BACKEND_OUTPUT" 2>&1; then
  BACKEND_RESULT="passed"
else
  BACKEND_STATUS=$?
  BACKEND_RESULT="failed"
fi

FRONTEND_STATUS=0
if (cd "$ROOT_DIR/frontend" && NO_COLOR=1 FORCE_COLOR=0 npm_config_color=false npm run test:coverage) >"$FRONTEND_OUTPUT" 2>&1; then
  FRONTEND_RESULT="passed"
else
  FRONTEND_STATUS=$?
  FRONTEND_RESULT="failed"
fi

# Vitest pads coverage table columns; trim trailing padding in the captured artifacts.
trim_trailing_padding() {
  local output_path="$1"
  awk '{ sub(/[[:blank:]]+$/, ""); print }' "$output_path" >"$output_path.tmp"
  mv "$output_path.tmp" "$output_path"
}
trim_trailing_padding "$BACKEND_OUTPUT"
trim_trailing_padding "$FRONTEND_OUTPUT"

format_counts() {
  local output_path="$1"
  local section="$2"

  awk -v section="$section" '
    {
      gsub(/\033\[[0-9;]*m/, "", $0)
      if ((section == "files" && $1 == "Test" && $2 == "Files") ||
          (section == "tests" && $1 == "Tests")) {
        passed = ""
        failed = ""
        skipped = ""
        total = ""
        for (field = 1; field <= NF; field++) {
          if ($field == "passed") passed = $(field - 1)
          if ($field == "failed") failed = $(field - 1)
          if ($field == "skipped") skipped = $(field - 1)
        }
        if ($NF ~ /^\([0-9]+\)$/) {
          total = $NF
          gsub(/[()]/, "", total)
        }
        if (passed != "" && total != "") {
          if (skipped == "") skipped = 0
          if (failed == "") failed = total - passed - skipped
          printf "%s passed, %s failed", passed, failed
          if (skipped > 0) printf ", %s skipped", skipped
          printf " (%s total)\n", total
          found = 1
        }
      }
    }
    END {
      if (!found) print "Summary unavailable in captured output."
    }
  ' "$output_path"
}

coverage_table() {
  awk '
    /Coverage report from/ { capturing = 1 }
    capturing {
      print
      if (index($0, "|") > 0 && $0 !~ /[[:alnum:]%]/) {
        separators++
        if (separators == 3) exit
      }
    }
  ' "$1"
}

BACKEND_FILES="$(format_counts "$BACKEND_OUTPUT" files)"
BACKEND_TESTS="$(format_counts "$BACKEND_OUTPUT" tests)"
FRONTEND_FILES="$(format_counts "$FRONTEND_OUTPUT" files)"
FRONTEND_TESTS="$(format_counts "$FRONTEND_OUTPUT" tests)"
BACKEND_COVERAGE="$(coverage_table "$BACKEND_OUTPUT")"
FRONTEND_COVERAGE="$(coverage_table "$FRONTEND_OUTPUT")"

if [[ -z "$BACKEND_COVERAGE" ]]; then
  BACKEND_COVERAGE="Coverage table unavailable in captured output."
fi
if [[ -z "$FRONTEND_COVERAGE" ]]; then
  FRONTEND_COVERAGE="Coverage table unavailable in captured output."
fi

{
  printf '# Test Report\n\n'
  printf '%s\n' "- Date (UTC): $REPORT_DATE" "- Node.js: $NODE_VERSION"
  printf '\n'
  printf '## Commands\n\n'
  printf '%s\n' '- Backend (working directory: `backend`): `NO_COLOR=1 FORCE_COLOR=0 npm_config_color=false npm run test:coverage`' '- Frontend (working directory: `frontend`): `NO_COLOR=1 FORCE_COLOR=0 npm_config_color=false npm run test:coverage`'
  printf '\n## Results\n\n'
  printf '### Backend\n\n'
  printf '%s\n' "- Test files: $BACKEND_FILES" "- Tests: $BACKEND_TESTS" "- Command status: $BACKEND_RESULT"
  printf '\n### Frontend\n\n'
  printf '%s\n' "- Test files: $FRONTEND_FILES" "- Tests: $FRONTEND_TESTS" "- Command status: $FRONTEND_RESULT"
  printf '\n## Backend coverage summary\n\n```text\n%s\n```\n' "$BACKEND_COVERAGE"
  printf '\n## Frontend coverage summary\n\n```text\n%s\n```\n' "$FRONTEND_COVERAGE"
} >"$REPORT_PATH"

cat "$REPORT_PATH"

if (( BACKEND_STATUS != 0 || FRONTEND_STATUS != 0 )); then
  exit 1
fi
