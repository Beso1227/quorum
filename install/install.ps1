# Quorum - universal installer (Windows PowerShell 5.1+, PowerShell 7 on any OS)
# Safe by default: previews paths, backs up existing installs, never touches
# unrelated config. Companion installation is user-controlled and prints each
# companion's official documented integration (no silent downloads).
param(
  [switch]$Local, [switch]$Global, [string]$Agent, [string]$Dest, [switch]$All,
  [string]$Project = (Get-Location).Path,
  [string]$Companions, [switch]$Yes, [switch]$Update, [switch]$Uninstall,
  [switch]$Status, [switch]$CheckUpdate, [switch]$Rollback, [switch]$Offline,
  [switch]$Help,
  [Parameter(ValueFromRemainingArguments=$true)][string[]]$RemainingArgs
)

$ErrorActionPreference = 'Stop'
foreach($unknownOption in $RemainingArgs){ Write-Warning "[Quorum] Unknown option: $unknownOption" }

$Src = Split-Path -Parent $PSScriptRoot
$versionFile = Join-Path $Src 'VERSION'
if(-not (Test-Path $versionFile)){ Write-Error "[Quorum] Missing VERSION file: $versionFile"; exit 1 }
$Version = (Get-Content $versionFile -Raw).Trim()
# Home directory: USERPROFILE on Windows, HOME on macOS/Linux (pwsh), profile fallback.
$HomeDir = $env:USERPROFILE
if(-not $HomeDir){ $HomeDir = $env:HOME }
if(-not $HomeDir){ $HomeDir = [Environment]::GetFolderPath('UserProfile') }
if(-not $HomeDir){ Write-Error "[Quorum] Cannot determine user home directory"; exit 1 }
# Join path segments using the current OS separator (Windows or Unix).
function P {
  param([string]$Base, [Parameter(ValueFromRemainingArguments=$true)][string[]]$Parts)
  $out = $Base
  foreach($part in $Parts){ $out = [System.IO.Path]::Combine($out, $part) }
  return $out
}
function Log($m){ Write-Host "[Quorum] $m" }
function Warn($m){ Write-Warning "[Quorum] $m" }
function Fail($m){ Write-Error "[Quorum] $m"; exit 1 }
function Hr(){ Write-Host ('-' * 46) }

if ($Help) {
@"
Quorum installer v$Version

Usage: install.ps1 [options]
  -Local               Install into the current project only
  -Global              Install into the global user location
  -Agent NAME          Target one agent (see supported list below; any
                       lowercase CLI agent id is accepted via generic fallback)
  -Dest PATH           Custom install directory for any CLI agent (requires
                       -Agent NAME; overrides the computed destination)
  -All                 Target all detected supported agents
  -Project PATH        Project directory for local installs (default: cwd)
  -Companions LIST     plannotator | cloudflare | context7 | codegraph |
                       both | all | none | existing, or a comma-separated
                       list (both = Plannotator + Cloudflare; all = all four)
  -Yes                 Non-interactive: accept detected defaults
  -Update              Back up, then reinstall (keeps the last 3 backups)
  -Status              Show installed versions/paths and latest available
  -CheckUpdate         Compare installed vs latest available (exit 10 if update available)
  -Rollback            Restore the most recent backup for selected agent(s)
  -Offline             With -Status/-CheckUpdate: skip the latest-version check
  -Uninstall           Delegate to uninstall.ps1
  -Help                Show this help

Supported agents (documented destinations):
  opencode codex claude-code cursor windsurf gemini-cli
  github-copilot cline roo-code

Also supported: aider continue sourcegraph-cody tabnine amazon-q
jetbrains-junie kiro trae qwen-code augment-code openhands devin goose zed
void kilo-code crush amp droid replit antigravity codebuddy iflow-cli codebuff
Any other simple id uses a clearly labeled generic fallback path shown for
review. See docs/agent-support.md.

Destinations follow documented conventions and are shown for review before
writing. Companions print official instructions; nothing is downloaded silently.
"@
  exit 0
}

if ($Uninstall) {
  $u = Join-Path $PSScriptRoot 'uninstall.ps1'
  & $u -Agent $Agent -Project $Project -Yes:$Yes -Global:$Global -Local:$Local -Dest $Dest
  exit $LASTEXITCODE
}

$agents = @(
  @{ id='opencode';       name='OpenCode';       global=(P $HomeDir '.config' 'opencode' 'skills') },
  @{ id='codex';          name='OpenAI Codex';   global=(P $HomeDir '.codex' 'skills') },
  @{ id='claude-code';    name='Claude Code';    global=(P $HomeDir '.claude' 'skills') },
  @{ id='cursor';         name='Cursor';         global=(P $HomeDir '.cursor' 'rules') },
  @{ id='windsurf';       name='Windsurf';       global=(P $HomeDir '.windsurf' 'rules') },
  @{ id='gemini-cli';     name='Gemini CLI';     global=(P $HomeDir '.gemini' 'skills') },
  @{ id='github-copilot'; name='GitHub Copilot'; global=(P $HomeDir '.config' 'github-copilot' 'skills') },
  @{ id='cline';          name='Cline';          global=(P $HomeDir '.cline' 'rules') },
  @{ id='roo-code';       name='Roo Code';       global=(P $HomeDir '.roo' 'rules') }
)

# Broad coverage. id|detection-command (best effort). Unlisted ids with a
# simple name use a clearly labeled generic fallback path shown for review.
$extraAgents = @(
  @{ id='aider'; cmd='aider' }, @{ id='continue'; cmd='continue' },
  @{ id='sourcegraph-cody'; cmd='cody' }, @{ id='tabnine'; cmd='tabnine' },
  @{ id='amazon-q'; cmd='q' }, @{ id='jetbrains-junie'; cmd='junie' },
  @{ id='kiro'; cmd='kiro' }, @{ id='trae'; cmd='trae' },
  @{ id='qwen-code'; cmd='qwen' }, @{ id='augment-code'; cmd='auggie' },
  @{ id='openhands'; cmd='openhands' }, @{ id='devin'; cmd='devin' },
  @{ id='goose'; cmd='goose' }, @{ id='zed'; cmd='zed' },
  @{ id='void'; cmd='void' }, @{ id='kilo-code'; cmd='kilo' },
  @{ id='crush'; cmd='crush' }, @{ id='amp'; cmd='amp' },
  @{ id='droid'; cmd='droid' }, @{ id='replit'; cmd='replit' },
  @{ id='antigravity'; cmd='antigravity' }, @{ id='codebuddy'; cmd='codebuddy' },
  @{ id='iflow-cli'; cmd='iflow' }, @{ id='codebuff'; cmd='codebuff' }
)
function IsCatalogAgent($id){
  foreach($a in $agents){ if($a.id -eq $id){ return $true } }
  foreach($a in $extraAgents){ if($a.id -eq $id){ return $true } }
  return $false
}
function IsValidAgent($id){
  if(IsCatalogAgent $id){ return $true }
  foreach($a in $extraAgents){ if($a.id -eq $id){ return $true } }
  return ($id -match '^[a-z0-9][a-z0-9._-]*$')
}
function IsQuorumDir($d){
  $f = Join-Path $d 'SKILL.md'
  if(-not (Test-Path $f)){ return $false }
  try {
    $head = @(Get-Content $f -TotalCount 5 -ErrorAction Stop)
    return [bool]($head -match '^name:\s*quorum\s*$')
  } catch { return $false }
}
# Any existing directory may only be replaced/removed when its SKILL.md is ours.
if($Dest){
  if($Dest.StartsWith('~/') -or $Dest.StartsWith('~\')){ $Dest = P $HomeDir $Dest.Substring(2) }
  $Dest = [System.IO.Path]::GetFullPath($Dest)
  $destRoot = [System.IO.Path]::GetPathRoot($Dest)
  if($Dest.Length -gt $destRoot.Length){ $Dest = $Dest.TrimEnd([char[]]@('\','/')) }
  if($All){ Fail "-Dest cannot be combined with -All" }
  if(-not $Agent){ Fail "-Dest requires -Agent NAME" }
  if(-not (IsValidAgent $Agent)){ Fail "Unsupported agent: $Agent" }
}
function ExtraCmdFor($id){
  foreach($a in $extraAgents){ if($a.id -eq $id){ return $a.cmd } }
  return $null
}

# Companion detection: global and project-local locations.
function Detect-Cloudflare {
  $h = $HomeDir
  $dirs = @(
    (P $h '.agents' 'skills' 'security-audit'),
    (P $h '.config' 'opencode' 'skills' 'security-audit'),
    (P $h '.claude' 'skills' 'security-audit'),
    (P $h '.codex' 'skills' 'security-audit'),
    (P $h '.gemini' 'skills' 'security-audit'),
    (P $h '.opencode' 'skills' 'security-audit'),
    (P $Project '.agents' 'skills' 'security-audit'),
    (P $Project '.claude' 'skills' 'security-audit'),
    (P $Project '.codex' 'skills' 'security-audit'),
    (P $Project '.opencode' 'skills' 'security-audit')
  )
  foreach($d in $dirs){ if(Test-Path (Join-Path $d 'SKILL.md')){ return $d } }
  return $null
}
function Detect-Plannotator {
  $c = Get-Command plannotator -CommandType Application -ErrorAction SilentlyContinue
  if($c){ return $c.Source }
  $h = $HomeDir
  $dirs = @((P $h '.plannotator'), (P $Project '.plannotator'), (P $h '.config' 'plannotator'), (P $Project '.config' 'plannotator'))
  foreach($d in $dirs){ if(Test-Path $d){ return $d } }
  return $null
}
function Detect-Context7 {
  $h = $HomeDir
  $files = @(
    (P $h '.config' 'opencode' 'opencode.json'), (P $h '.config' 'opencode' 'opencode.jsonc'),
    (P $h '.codex' 'config.toml'), (P $h '.cursor' 'mcp.json'),
    (P $h '.claude.json'), (P $h '.mcp.json'),
    (P $Project '.mcp.json'), (P $Project '.cursor' 'mcp.json'),
    (P $Project '.vscode' 'mcp.json'), (P $Project 'opencode.json'),
    (P $Project 'opencode.jsonc'), (P $Project '.opencode' 'opencode.json'),
    (P $Project '.opencode' 'opencode.jsonc'), (P $Project '.codex' 'config.toml')
  )
  foreach($f in $files){
    if((Test-Path $f -PathType Leaf) -and (Select-String -Path $f -Pattern 'context7' -SimpleMatch -Quiet -ErrorAction SilentlyContinue)){
      return $f
    }
  }
  return $null
}
function Detect-CodeGraph {
  $c = Get-Command codegraph -CommandType Application -ErrorAction SilentlyContinue
  if($c){ return $c.Source }
  $h = $HomeDir
  $dirs = @((P $Project '.codegraph'), (P $h '.codegraph'))
  foreach($d in $dirs){ if(Test-Path $d){ return $d } }
  return $null
}
function C7-Guidance {
  Log "Context7: https://github.com/upstash/context7  docs: https://context7.com/docs"
  Log "MCP endpoint: https://mcp.context7.com/mcp (or official ctx7 setup; API key optional/recommended)."
  Log "Configure with its official integration; Quorum never edits MCP config or installs it silently."
}
function Cg-Guidance {
  Log "CodeGraph: https://github.com/colbymchenry/codegraph  docs: https://colbymchenry.github.io/codegraph/"
  Log "Official CLI: @colbymchenry/codegraph; wire agents with its installer, then codegraph init per project."
  Log "Builds a local .codegraph/ index; Quorum never installs, configures, or indexes silently."
}
function Pl-Guidance {
  Log "Plannotator: https://plannotator.ai/  docs: https://docs.plannotator.ai/"
  Log "Install using its official documented integration; not downloaded automatically."
}
function Cf-Guidance {
  Log "Cloudflare Security Audit: https://github.com/cloudflare/security-audit-skill"
  Log "Official skill dir: .../tree/main/skills/security-audit (id: security-audit)"
  Log "Verify source, preserve MIT license and notices, record upstream commit."
  Log "Do not replace an existing user-owned security-audit without permission."
}
function Normalize-Companions($raw){
  if(-not $raw){ return @() }
  $r = $raw.ToLowerInvariant()
  if($r -eq 'none'){ return @() }
  if($r -eq 'existing'){ return @('existing') }
  if($r -eq 'both'){ return @('plannotator','cloudflare') }
  if($r -eq 'all'){ return @('plannotator','cloudflare','context7','codegraph') }
  $out = New-Object System.Collections.Generic.List[string]
  foreach($item in ($r -split ',')){
    $t = $item.Trim()
    if(-not $t){ continue }
    if($t -in @('plannotator','cloudflare','context7','codegraph')){
      if($out -notcontains $t){ [void]$out.Add($t) }
    } else {
      Warn "Unknown companion: $t"
    }
  }
  return @($out.ToArray())
}

function DisplayFor($id){
  foreach($a in $agents){ if($a.id -eq $id){ return $a.name } }
  return $id
}
function GlobalFor($id){
  foreach($a in $agents){ if($a.id -eq $id){ return $a.global } }
  return (P $HomeDir '.config' $id 'skills')
}
function DestFor($id, $scope, $project){
  if($Dest){ return $Dest }
  if($scope -eq 'global'){ return Join-Path (GlobalFor $id) 'quorum' }
  if($id -eq 'opencode')       { return P $project '.opencode' 'skills' 'quorum' }
  if($id -eq 'codex')          { return P $project '.codex' 'skills' 'quorum' }
  if($id -eq 'claude-code')    { return P $project '.claude' 'skills' 'quorum' }
  if($id -eq 'cursor')         { return P $project '.cursor' 'rules' 'quorum' }
  if($id -eq 'windsurf')       { return P $project '.windsurf' 'rules' 'quorum' }
  if($id -eq 'gemini-cli')     { return P $project '.gemini' 'skills' 'quorum' }
  if($id -eq 'github-copilot') { return P $project '.github' 'skills' 'quorum' }
  if($id -eq 'cline')          { return P $project '.cline' 'rules' 'quorum' }
  if($id -eq 'roo-code')       { return P $project '.roo' 'rules' 'quorum' }
  return P $project '.agents' $id 'quorum'
}
function DetectAgents{
  $found = @()
  foreach($a in $agents){
    $cmd = $null
    if($a.id -eq 'opencode')       { $cmd = 'opencode' }
    elseif($a.id -eq 'codex')      { $cmd = 'codex' }
    elseif($a.id -eq 'claude-code'){ $cmd = 'claude' }
    elseif($a.id -eq 'cursor')     { $cmd = 'cursor' }
    elseif($a.id -eq 'gemini-cli') { $cmd = 'gemini' }
    elseif($a.id -eq 'github-copilot'){ $cmd = 'copilot' }
    if($cmd -and (Get-Command $cmd -CommandType Application -ErrorAction SilentlyContinue)){ $found += $a.id }
    elseif(Test-Path $a.global){ $found += $a.id }
    elseif(Test-Path (Split-Path -Parent $a.global)){ $found += $a.id }
  }
  foreach($a in $extraAgents){
    if(Get-Command $a.cmd -CommandType Application -ErrorAction SilentlyContinue){ $found += $a.id }
  }
  return $found
}

# ---- update system helpers --------------------------------------------------
function Get-ManifestVersion($dir){
  $f = Join-Path $dir '.quorum-manifest.json'
  if(-not (Test-Path $f)){ return $null }
  try {
    $m = Get-Content $f -Raw | ConvertFrom-Json
    if($m.version){ return [string]$m.version }
  } catch { }
  return $null
}
function Write-Manifest($id, $dest){
  $obj = [ordered]@{
    product = 'quorum'
    version = $Version
    installed_at = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    scope = $scope
    agent = $id
    origin = $Src
  }
  $json = $obj | ConvertTo-Json
  $path = Join-Path $dest '.quorum-manifest.json'
  [System.IO.File]::WriteAllText($path, $json, (New-Object System.Text.UTF8Encoding($false)))
}
function Get-BackupRoot {
  return (P $HomeDir '.quorum' 'backups')
}
function Get-DestKey($id, $dest, $sc){
  # Stable per-destination key so backups live outside agent skill dirs.
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($dest)
    $hash = ($sha.ComputeHash($bytes) | ForEach-Object { $_.ToString('x2') }) -join ''
  } finally { $sha.Dispose() }
  return ("{0}-{1}-{2}" -f $id, $sc, $hash.Substring(0, 12))
}
function Get-Backups($id, $dest, $sc){
  $dir = Join-Path (Get-BackupRoot) (Get-DestKey $id $dest $sc)
  if(-not (Test-Path $dir)){ return @() }
  $items = @(Get-ChildItem -Path $dir -Directory -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending)
  return $items
}
function Remove-OldBackups($id, $dest, $sc, $keep = 3){
  $baks = @(Get-Backups $id $dest $sc)
  if($baks.Count -gt $keep){
    foreach($b in $baks[$keep..($baks.Count - 1)]){
      Remove-Item $b.FullName -Recurse -Force -ErrorAction SilentlyContinue
      Log "  Pruned old backup: $($b.FullName)"
    }
  }
}
function Get-GitHubLatestVersion {
  try {
    $ProgressPreference = 'SilentlyContinue'
    $resp = Invoke-WebRequest -UseBasicParsing -Uri 'https://raw.githubusercontent.com/Beso1227/quorum/main/VERSION' -TimeoutSec 8
    $v = (($resp.Content | Out-String) -replace '\s', '')
    if($v -match '^[0-9]+\.[0-9]+\.[0-9]+([-+][0-9A-Za-z.-]+)?$'){ return $v }
  } catch { }
  return $null
}
function Get-NpmLatestVersion {
  if(-not (Get-Command npm -ErrorAction SilentlyContinue)){ return $null }
  try {
    $v = (& npm view quorum version --fetch-timeout=5000 --fetch-retries=0 2>$null | Out-String)
    $v = ($v -replace '\s', '')
    if(-not $v){ return $null }
    # Only trust the npm package when it actually belongs to this repository.
    # The bare `quorum` name is currently held by an unrelated package.
    $repo = (& npm view quorum repository.url --fetch-timeout=5000 --fetch-retries=0 2>$null | Out-String)
    if($repo -match 'Beso1227/quorum'){ return $v }
  } catch { }
  return $null
}
function Get-LatestVersion {
  $v = Get-GitHubLatestVersion
  if($v){ return $v }
  return (Get-NpmLatestVersion)
}
function Add-InstallTo($list, $seen, $s, $id, $d){
  if((Test-Path $d -PathType Container) -and (-not $seen.ContainsKey($d))){
    $seen[$d] = $true
    [void]$list.Add([pscustomobject]@{ Scope = $s; Agent = $id; Path = $d })
  }
}
function Collect-Installs($wantScope, $wantAgent, $project){
  $list = New-Object System.Collections.ArrayList
  $seen = @{}
  if($Dest){
    # -Dest overrides every computed destination: exactly one target.
    $entryScope = if($Global){ 'global' } elseif($Local){ 'local' } else { 'local' }
    Add-InstallTo $list $seen $entryScope $wantAgent $Dest
    return $list
  }
  if($wantScope -ne 'local'){
    foreach($a in $agents){
      if($wantAgent -and $wantAgent -ne $a.id){ continue }
      Add-InstallTo $list $seen 'global' $a.id (Join-Path $a.global 'quorum')
    }
    foreach($a in $extraAgents){
      if($wantAgent -and $wantAgent -ne $a.id){ continue }
      $d = P $HomeDir '.config' $a.id 'skills' 'quorum'
      Add-InstallTo $list $seen 'global' $a.id $d
    }
    if(-not $wantAgent){
      $cfg = P $HomeDir '.config'
      if(Test-Path $cfg){
        foreach($g in @(Get-ChildItem $cfg -Directory -ErrorAction SilentlyContinue)){
          Add-InstallTo $list $seen 'global' $g.Name (P $g.FullName 'skills' 'quorum')
        }
      }
    }
  }
  if($wantScope -ne 'global'){
    foreach($a in $agents){
      if($wantAgent -and $wantAgent -ne $a.id){ continue }
      Add-InstallTo $list $seen 'local' $a.id (DestFor $a.id 'local' $project)
    }
    foreach($a in $extraAgents){
      if($wantAgent -and $wantAgent -ne $a.id){ continue }
      Add-InstallTo $list $seen 'local' $a.id (DestFor $a.id 'local' $project)
    }
    if(-not $wantAgent){
      $base = Join-Path $project '.agents'
      if(Test-Path $base){
        foreach($g in @(Get-ChildItem $base -Directory -ErrorAction SilentlyContinue)){
          Add-InstallTo $list $seen 'local' $g.Name (Join-Path $g.FullName 'quorum')
        }
      }
    }
  }
  if($wantAgent -and (-not (IsCatalogAgent $wantAgent))){
    # Arbitrary/custom agent ids use the generic fallback destinations.
    if($wantScope -ne 'local'){
      $gd = P $HomeDir '.config' $wantAgent 'skills' 'quorum'
      Add-InstallTo $list $seen 'global' $wantAgent $gd
    }
    if($wantScope -ne 'global'){
      Add-InstallTo $list $seen 'local' $wantAgent (DestFor $wantAgent 'local' $project)
    }
  }
  return $list
}

# ---- status / check-update / rollback (no installation changes) ------------
if($Status){
  Hr; Log "QUORUM - STATUS (CLI v$Version)"; Hr
  $wantScope = 'all'
  if($Global){ $wantScope = 'global' } elseif($Local){ $wantScope = 'local' }
  $installs = @(Collect-Installs $wantScope $Agent $Project)
  $latest = $null
  if(-not $Offline){ $latest = Get-LatestVersion }
  if($installs.Count -eq 0){
    Log "No Quorum installations found."
  } else {
    foreach($i in $installs){
      $v = Get-ManifestVersion $i.Path
      $note = ''
      if(-not $v){
        $v = 'unknown (pre-manifest install; reinstall with --update)'
      } elseif($latest){
        if($v -eq $latest){ $note = ' [up to date]' } else { $note = " [update available: $latest]" }
      }
      Log ("  {0}  {1}  v{2}  {3}{4}" -f $i.Scope, $i.Agent, $v, $i.Path, $note)
    }
  }
  if($Offline){ Log "Latest available: skipped (-Offline)" }
  elseif($latest){ Log "Latest available: $latest" }
  else { Log "Latest available: unavailable (offline or could not reach GitHub/npm)" }
  exit 0
}

if($CheckUpdate){
  Hr; Log "QUORUM - CHECK FOR UPDATES"; Hr
  $wantScope = 'all'
  if($Global){ $wantScope = 'global' } elseif($Local){ $wantScope = 'local' }
  $installs = @(Collect-Installs $wantScope $Agent $Project)
  if($installs.Count -eq 0){ Log "No Quorum installations found."; exit 0 }
  $latest = Get-LatestVersion
  if(-not $latest){
    [Console]::Error.WriteLine("[Quorum] ERROR: Could not determine latest available version (offline or could not reach GitHub/npm).")
    exit 1
  }
  $pending = $false
  foreach($i in $installs){
    $v = Get-ManifestVersion $i.Path
    if(-not $v){
      Log ("  {0}: installed version unknown (reinstall with --update) - update recommended" -f $i.Path)
      $pending = $true
    } elseif($v -eq $latest){
      Log ("  {0}: installed {1}, latest {2} - up to date" -f $i.Path, $v, $latest)
    } else {
      Log ("  {0}: installed {1}, latest {2} - update available" -f $i.Path, $v, $latest)
      $pending = $true
    }
  }
  if($pending){
    Log "Update with: npx --yes --allow-git=all github:Beso1227/quorum --update --yes"
    exit 10
  }
  Log "All installations are up to date."
  exit 0
}

if($Rollback){
  Hr; Log "QUORUM - ROLLBACK"; Hr
  $scope = ''
  if($Global){ $scope = 'global' } elseif($Local){ $scope = 'local' }
  $targets = @()
  if($All){ $targets = @(DetectAgents) }
  elseif($Agent){
    if(-not (IsValidAgent $Agent)){ Fail "Unsupported agent: $Agent" }
    $targets = @($Agent)
  } elseif($Yes){ $targets = @(DetectAgents) }
  else {
    $raw = Read-Host "Agent id(s) to roll back (space separated)"
    $targets = $raw -split '\s+' | Where-Object { $_ }
    if(-not $scope){
      $c = Read-Host "Scope [1] Project-Local  [2] Global"
      if($c -eq '2'){ $scope = 'global' } else { $scope = 'local' }
    }
  }
  if(-not $scope){ $scope = 'local' }
  if($targets.Count -eq 0){ Fail "No agents selected" }
  foreach($id in $targets){
    if(-not (IsValidAgent $id)){ Warn "Skipping unsupported agent: $id"; continue }
    $dest = DestFor $id $scope $Project
    $baks = @(Get-Backups $id $dest $scope)
    if($baks.Count -eq 0){ Warn "No backup found for $(DisplayFor $id) at $dest"; continue }
    $bak = $baks[0].FullName
    $curV = Get-ManifestVersion $dest; if(-not $curV){ $curV = 'unknown' }
    $bakV = Get-ManifestVersion $bak; if(-not $bakV){ $bakV = 'unknown' }
    Log "Rollback $(DisplayFor $id): $dest"
    Log "  Current: v$curV -> Backup: $bak (v$bakV)"
    if(-not $Yes){
      $ans = Read-Host "Restore this backup? [y/N]"
      if($ans -ne 'y' -and $ans -ne 'Y' -and $ans -ne 'yes' -and $ans -ne 'YES'){ Log "Skipped."; continue }
    }
    if(Test-Path $dest){
      if(-not (IsQuorumDir $dest)){
        Warn "Refusing to replace unrecognized directory (not a Quorum install): $dest"
        continue
      }
      $tmp = "$dest.quorum-rollback-tmp.$PID"
      Move-Item $dest $tmp
      try {
        Move-Item $bak $dest
        Remove-Item $tmp -Recurse -Force
        $keyDir = Split-Path -Parent $bak
        if((Test-Path $keyDir) -and (@(Get-ChildItem $keyDir -Force -ErrorAction SilentlyContinue).Count -eq 0)){
          Remove-Item $keyDir -Force -ErrorAction SilentlyContinue
        }
        Log "  Restored v$bakV from backup."
      } catch {
        if(-not (Test-Path $dest)){ Move-Item $tmp $dest -ErrorAction SilentlyContinue }
        Warn "Could not restore backup; current install left in place."
      }
    } else {
      Move-Item $bak $dest
      $keyDir = Split-Path -Parent $bak
      if((Test-Path $keyDir) -and (@(Get-ChildItem $keyDir -Force -ErrorAction SilentlyContinue).Count -eq 0)){
        Remove-Item $keyDir -Force -ErrorAction SilentlyContinue
      }
      Log "  Restored v$bakV from backup."
    }
  }
  exit 0
}

Hr; Log "QUORUM - UNIVERSAL INSTALLER v$Version"; Hr

$scope = ''
if($Global){ $scope = 'global' } elseif($Local){ $scope = 'local' }
$targets = @()
if($All){
  $targets = @(DetectAgents)
} elseif($Agent){
  if(-not (IsValidAgent $Agent)){ Fail "Unsupported agent: $Agent" }
  $targets = @($Agent)
} elseif($Yes){
  $targets = @(DetectAgents)
  if($targets.Count -eq 0){ Fail "No agents detected; use -Agent NAME" }
} else {
  Write-Host "STEP 1 - SELECT CODING AGENT"
  Write-Host " [1] Detect installed agents   [2] Select manually   [3] All detected"
  $c = Read-Host "Choice"
  if($c -eq '1' -or $c -eq '3'){ $targets = @(DetectAgents) }
  elseif($c -eq '2'){
    $raw = Read-Host "Agent id(s), space separated"
    $targets = $raw -split '\s+' | Where-Object { $_ }
  } else { Fail "Invalid choice" }
  Write-Host "STEP 2 - INSTALLATION SCOPE"
  $c = Read-Host " [1] Project-Local  [2] Global"
  if($c -eq '2'){ $scope = 'global' } else { $scope = 'local' }
  Write-Host "STEP 3 - COMPANIONS"
  Write-Host " [1] Plannotator  [2] Cloudflare Security Audit  [3] Context7  [4] CodeGraph"
  Write-Host " [5] All four  [6] Skip  [7] Already installed (detect and reuse, global or local)"
  $c = Read-Host "Choice"
  if($c -eq '1'){ $Companions = 'plannotator' }
  elseif($c -eq '2'){ $Companions = 'cloudflare' }
  elseif($c -eq '3'){ $Companions = 'context7' }
  elseif($c -eq '4'){ $Companions = 'codegraph' }
  elseif($c -eq '5'){ $Companions = 'all' }
  elseif($c -eq '7'){ $Companions = 'existing' }
  else { $Companions = 'none' }
}
if(-not $scope){ $scope = 'local' }
if($targets.Count -eq 0){ Fail "No agents selected" }
if(-not $Companions){ $Companions = 'none' }
$companionList = @(Normalize-Companions $Companions)
$isExistingCompanions = ($companionList.Count -eq 1 -and $companionList[0] -eq 'existing')
$shownCompanions = if($companionList.Count -eq 0){ 'none' } else { $companionList -join ',' }

Hr; Log "STEP 5 - INSTALLATION REVIEW"
Log "Source:      $Src"; Log "Scope:       $scope"; Log "Companions:  $shownCompanions"
Log "Auto-invoke: strongest documented mechanism (see adapters/)"; Log "Targets:"
foreach($id in $targets){
  if(-not (IsValidAgent $id)){ Warn "Skipping unsupported agent: $id"; continue }
  Log "  - $(DisplayFor $id) -> $(DestFor $id $scope $Project)"
  if(-not (IsCatalogAgent $id)){ Log "      (generic fallback - verify against this agent's docs)" }
}
Hr
if(-not $Yes){
  $ans = Read-Host "Confirm installation? [y/N]"
  if($ans -ne 'y' -and $ans -ne 'Y' -and $ans -ne 'yes' -and $ans -ne 'YES'){ Log "Cancelled."; exit 0 }
}

foreach($id in $targets){
  if(-not (IsValidAgent $id)){ continue }
  $dest = DestFor $id $scope $Project
  Log "Installing Quorum for $(DisplayFor $id) -> $dest"
  if(-not (IsCatalogAgent $id)){ Warn "Generic fallback path - verify against the agent's docs." }
  if(Test-Path $dest){
    if(-not (IsQuorumDir $dest)){
      Warn "Refusing to replace unrecognized directory (not a Quorum install): $dest"
      continue
    }
    $oldV = Get-ManifestVersion $dest
    $bakRoot = Join-Path (Get-BackupRoot) (Get-DestKey $id $dest $scope)
    New-Item -ItemType Directory -Force -Path $bakRoot | Out-Null
    $bak = Join-Path $bakRoot (Get-Date -Format yyyyMMddHHmmss)
    if(Test-Path $bak){ $bak = "$bak.$PID" }
    Move-Item $dest $bak; Log "  Backup: $bak"
    if($Update){
      if($oldV){ Log "  Updating from v$oldV to v$Version" }
      else { Log "  Updating (previous version unknown) to v$Version" }
    } else {
      Warn "Existing installation backed up; use -Update for explicit updates."
    }
  }
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  Copy-Item (Join-Path $Src 'SKILL.md') (Join-Path $dest 'SKILL.md') -Force
  foreach($d in @('references','adapters','integrations','assets')){
    Copy-Item (Join-Path $Src $d) (Join-Path $dest $d) -Recurse -Force
  }
  $licSrc = Join-Path $Src 'LICENSE'
  if(Test-Path $licSrc){ Copy-Item $licSrc (Join-Path $dest 'LICENSE') -Force }
  if($id -eq 'codex'){
    $codexBase = Split-Path -Parent (Split-Path -Parent $dest)
    $adir = Join-Path $codexBase 'agents'
    $yaml = Join-Path $adir 'openai.yaml'
    $marker = Join-Path $adir '.quorum-managed-openai-yaml'
    if(Test-Path $yaml){
      Warn "Existing agents/openai.yaml preserved; implicit invocation needs manual config."
    } else {
      New-Item -ItemType Directory -Force -Path $adir | Out-Null
      Copy-Item (P $Src 'config' 'agents' 'openai.yaml') $yaml -Force
      Set-Content -Path $marker -Value 'quorum' -Encoding ascii
      Log "  Implicit invocation enabled via agents/openai.yaml"
    }
  }
  Write-Manifest $id $dest
  Remove-OldBackups $id $dest $scope 3
  Log "  Done."
}

# ---- owned skills manager runtime -------------------------------------------
function Install-QuorumSkillsRuntime {
  $node = Get-Command node -ErrorAction SilentlyContinue
  if(-not $node){
    Warn "Node.js not found; skills manager runtime not copied to ~/.quorum (manager CLI requires Node.js 22+)."
    return
  }
  $entry = P $Src 'bin' 'quorum-skills.js'
  if(-not (Test-Path $entry)){
    Warn "Skills manager runtime source missing: $entry"
    return
  }
  & node $entry runtime install --source $Src --yes | Out-Null
  if($LASTEXITCODE -eq 0){
    $qh = if($env:QUORUM_HOME){ $env:QUORUM_HOME } else { P $HomeDir '.quorum' }
    Log "Skills manager runtime installed under $(P $qh 'bin') and $(P $qh 'lib')"
  } else {
    Warn "Skills manager runtime was not updated; run: node `"$entry`" runtime install --source `"$Src`" --yes"
  }
}
Install-QuorumSkillsRuntime

if($isExistingCompanions){
  Hr; Log "COMPANIONS - detecting existing installations (global and local)"
  $cf = Detect-Cloudflare; $pl = Detect-Plannotator
  $c7 = Detect-Context7; $cg = Detect-CodeGraph
  if($cf){ Log "Cloudflare Security Audit: found at $cf - reusing" }
  else { Log "Cloudflare Security Audit: not detected"; Cf-Guidance }
  if($pl){ Log "Plannotator: found at $pl - reusing" }
  else { Log "Plannotator: not detected"; Pl-Guidance }
  if($c7){ Log "Context7: configured in $c7 - reusing" }
  else { Log "Context7: not detected"; C7-Guidance }
  if($cg){ Log "CodeGraph: found at $cg - reusing" }
  else { Log "CodeGraph: not detected"; Cg-Guidance }
  Hr
} elseif($companionList.Count -gt 0){
  Hr; Log "COMPANIONS - official installation guidance"
  if($companionList -contains 'plannotator'){ Pl-Guidance }
  if($companionList -contains 'cloudflare'){ Cf-Guidance }
  if($companionList -contains 'context7'){ C7-Guidance }
  if($companionList -contains 'codegraph'){ Cg-Guidance }
  Hr
}
Log "Installation complete. Verify discovery with tests/prompts.json and record"
Log "results in docs/compatibility-matrix.md."
exit 0
