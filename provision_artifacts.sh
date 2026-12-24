#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

validate() {
    python -c 'from app import app; raise SystemExit(app.test_client().get("/healthz").status_code != 200)'
}

if [[ -z ${MOODSORT_ARTIFACT_REPO:-} ]]; then
    validate
    exit
fi

: "${MOODSORT_ARTIFACT_TOKEN:?Set a read-only GitHub token for the artifact repository}"
: "${MOODSORT_MODEL_ASSET_ID:?Set the GitHub release asset ID for moodsort.joblib}"
: "${MOODSORT_REPORT_ASSET_ID:?Set the GitHub release asset ID for report.json}"
: "${MOODSORT_MODEL_SHA256:?Set the SHA-256 of moodsort.joblib}"
: "${MOODSORT_REPORT_SHA256:?Set the SHA-256 of report.json}"

mkdir -p models
staging=$(mktemp -d models/.artifacts.XXXXXX)
trap 'rm -rf "$staging"' EXIT

download() {
    local name=$1 asset_id=$2
    printf 'Downloading %s\n' "$name"
    curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
        --connect-timeout 10 --max-time 120 --retry 3 \
        --header 'Accept: application/octet-stream' \
        --header "Authorization: Bearer $MOODSORT_ARTIFACT_TOKEN" \
        --output "$staging/$name" \
        "https://api.github.com/repos/$MOODSORT_ARTIFACT_REPO/releases/assets/$asset_id"
}

download moodsort.joblib "$MOODSORT_MODEL_ASSET_ID"
download report.json "$MOODSORT_REPORT_ASSET_ID"
(
    cd "$staging"
    printf '%s  moodsort.joblib\n%s  report.json\n' "$MOODSORT_MODEL_SHA256" "$MOODSORT_REPORT_SHA256" |
        sha256sum --check --strict
)
mv "$staging/moodsort.joblib" "$staging/report.json" models/
validate
