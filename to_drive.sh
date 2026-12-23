#!/usr/bin/env bash
# bash to_drive.sh NAME   copies out/NAME to the folder "YouTube" in Google Drive. Does nothing without the secret RCLONE_CONF.
set -euo pipefail
cd "$(dirname "$0")"
[ -n "${RCLONE_CONF:-}" ] || { echo "no Google Drive connected, the episode is only in Releases"; exit 0; }
conf=$(mktemp); trap 'rm -f "$conf"' EXIT; chmod 600 "$conf"; printf '%s\n' "$RCLONE_CONF" > "$conf"
rclone --config "$conf" copy "out/$1" "drive:YouTube/$1" --retries 5
rclone --config "$conf" check "out/$1" "drive:YouTube/$1" --one-way
echo "copied to Google Drive: YouTube/$1"
