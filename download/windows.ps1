# Windows: downloads every new episode to the folder YouTube in your user folder, checked once an hour while you are signed in. GitHub keeps each one for 2 days.
# Once: install https://cli.github.com, open a new PowerShell window, then  gh auth login -h github.com -p https -w
# Install or update, in PowerShell:
#   gh api repos/mrrichmanry/video-maker/contents/download/windows.ps1 -H "Accept: application/vnd.github.raw" | Out-String | iex
# Remove:
#   Unregister-ScheduledTask video-maker -Confirm:$false; Remove-Item -Recurse "$HOME\.video-maker"
$ErrorActionPreference = 'Stop'
if (-not (Get-Command gh -ErrorAction SilentlyContinue)) { throw 'Install https://cli.github.com first and open a new window' }
gh api repos/mrrichmanry/video-maker --jq .name | Out-Null
if ($LASTEXITCODE) { throw 'Sign in first: gh auth login -h github.com -p https -w' }
$own = Join-Path $HOME '.video-maker'; New-Item -ItemType Directory -Force $own | Out-Null
$file = Join-Path $own 'fetch.ps1'
@'
# fetches finished episodes (kept 2 days on GitHub) that are not in done.txt yet, so episodes you delete or move do not come back
$ErrorActionPreference = 'Stop'
$repo = 'mrrichmanry/video-maker'; $to = Join-Path $HOME 'YouTube'; $list = Join-Path $PSScriptRoot 'done.txt'
New-Item -ItemType Directory -Force $to | Out-Null
if (-not (Test-Path $list)) { New-Item -ItemType File $list | Out-Null }
$ids = gh api "repos/$repo/actions/artifacts?per_page=100" --jq '.artifacts[] | select((.expired | not) and (.name | startswith("episodes-"))) | .name | ltrimstr("episodes-")'
if ($LASTEXITCODE) { exit 1 }
foreach ($id in $ids) {
  if (@(Get-Content $list) -contains $id) { continue }
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("video-maker-" + $id)
  if (Test-Path $tmp) { Remove-Item -Recurse -Force $tmp }
  gh run download $id --repo $repo --name "episodes-$id" --dir (Join-Path $tmp 'x')
  if ($LASTEXITCODE) { exit 1 }
  foreach ($d in Get-ChildItem -Directory (Join-Path $tmp 'x')) {
    $dest = Join-Path $to $d.Name
    if (-not (Test-Path $dest)) { Move-Item $d.FullName $dest }
    (New-Object -ComObject WScript.Shell).Popup("New episode: $($d.Name)", 60, 'video-maker') | Out-Null
  }
  Remove-Item -Recurse -Force $tmp
  Add-Content $list $id
}
'@ | Set-Content $file
$action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$file`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Hours 2)
Register-ScheduledTask -TaskName video-maker -Action $action -Trigger $trigger -Settings $settings -Force | Out-Null
Start-ScheduledTask video-maker
"Done. New episodes arrive in $(Join-Path $HOME 'YouTube'), the first check runs now."
