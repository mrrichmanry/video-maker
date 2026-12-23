#!/usr/bin/env bash
# Mac: downloads every new episode to ~/YouTube, checked once an hour while the computer is on. GitHub keeps each one for 2 days.
# Once: install https://cli.github.com, then  gh auth login -h github.com -p https -w
# Install or update:
#   gh api repos/mrrichmanry/video-maker/contents/download/mac.sh -H "Accept: application/vnd.github.raw" | bash
#   for another folder end the line with  | bash -s -- "/path/to/folder"
# Remove:
#   launchctl bootout gui/$(id -u)/video-maker; rm -r ~/.video-maker ~/Library/LaunchAgents/video-maker.plist
set -euo pipefail
own="$HOME/.video-maker"; to="${1:-$HOME/YouTube}"; plist="$HOME/Library/LaunchAgents/video-maker.plist"
gh=$(command -v gh) || { echo "Install https://cli.github.com first"; exit 1; }
"$gh" api repos/mrrichmanry/video-maker --jq .name >/dev/null || { echo "Sign in first: gh auth login -h github.com -p https -w"; exit 1; }
mkdir -p "$own" "$to" "$(dirname "$plist")"
printf 'gh=%q; to=%q; list=%q\n' "$gh" "$to" "$own/done.txt" > "$own/fetch.sh"
cat >> "$own/fetch.sh" <<'EOF'
# fetches finished episodes (kept 2 days on GitHub) that are not in done.txt yet, so episodes you delete or move do not come back
set -euo pipefail
repo=mrrichmanry/video-maker; touch "$list"
for id in $("$gh" api "repos/$repo/actions/artifacts?per_page=100" --jq '.artifacts[] | select((.expired | not) and (.name | startswith("episodes-"))) | .name | ltrimstr("episodes-")'); do
  grep -qxF -- "$id" "$list" && continue
  tmp=$(mktemp -d)
  "$gh" run download "$id" --repo "$repo" --name "episodes-$id" --dir "$tmp/x"
  for d in "$tmp"/x/*/; do
    [ -d "$d" ] || continue
    name=$(basename "$d"); [ -e "$to/$name" ] || mv "$d" "$to/$name"
    osascript -e "display notification \"$name\" with title \"New episode\"" || true
  done
  rm -rf "$tmp"; echo "$id" >> "$list"
done
EOF
cat > "$plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>video-maker</string>
<key>ProgramArguments</key><array><string>/bin/bash</string><string>$own/fetch.sh</string></array>
<key>StartInterval</key><integer>3600</integer>
<key>RunAtLoad</key><true/>
<key>StandardErrorPath</key><string>$own/log.txt</string>
</dict></plist>
EOF
launchctl bootout "gui/$(id -u)/video-maker" 2>/dev/null && sleep 2 || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "Done. New episodes arrive in $to, the first check runs now."
