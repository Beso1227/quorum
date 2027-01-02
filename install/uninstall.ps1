# Quorum - safe uninstaller (Windows PowerShell 5.1+, PowerShell 7 on any OS)
# Removes only Quorum-owned files. Never deletes shared parent dirs,
# user-managed skills, or unrelated config. Companions are managed separately.
param(
  [string]$Agent, [string]$Dest, [string]$Project = (Get-Location).Path,
  [switch]$Yes, [switch]$Global, [switch]$Local,
  [Parameter(ValueFromRemainingArguments=$true)][string[]]$RemainingArgs
)

$ErrorActionPreference = 'Stop'
foreach($unknownOption in $RemainingArgs){ Write-Warning "[Quorum] Unknown option: $unknownOption" }
$Src = Split-Path -Parent $PSScriptRoot
function Log($m){ Write-Host "[Quorum] $m" }
function Err($m){ Write-Error "[Quorum] $m" }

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

$scope = 'local'
if($Global){ $scope = 'global' }
if($Dest){
  if($Dest.StartsWith('~/') -or $Dest.StartsWith('~\')){ $Dest = P $HomeDir $Dest.Substring(2) }
  $Dest = [System.IO.Path]::GetFullPath($Dest)
  $destRoot = [System.IO.Path]::GetPathRoot($Dest)
  if($Dest.Length -gt $destRoot.Length){ $Dest = $Dest.TrimEnd([char[]]@('\','/')) }
}
function IsQuorumDir($d){
  $f = Join-Path $d 'SKILL.md'
  if(-not (Test-Path $f)){ return $false }
  try {
    $head = @(Get-Content $f -TotalCount 5 -ErrorAction Stop)
    return [bool]($head -match '^name:\s*quorum\s*$')
  } catch { return $false }
}
$agents = @(
  @{ id='opencode';       global=(P $HomeDir '.config' 'opencode' 'skills') },
  @{ id='codex';          global=(P $HomeDir '.codex' 'skills') },
  @{ id='claude-code';    global=(P $HomeDir '.claude' 'skills') },
  @{ id='cursor';         global=(P $HomeDir '.cursor' 'rules') },
  @{ id='windsurf';       global=(P $HomeDir '.windsurf' 'rules') },
  @{ id='gemini-cli';     global=(P $HomeDir '.gemini' 'skills') },
  @{ id='github-copilot'; global=(P $HomeDir '.config' 'github-copilot' 'skills') },
  @{ id='cline';          global=(P $HomeDir '.cline' 'rules') },
  @{ id='roo-code';       global=(P $HomeDir '.roo' 'rules') }
)
function GlobalFor($id){
  foreach($a in $agents){ if($a.id -eq $id){ return $a.global } }
  return (P $HomeDir '.config' $id 'skills')
}
function DestFor($id,$base,$project,$scope){
  if($scope -eq 'global'){ return Join-Path $base 'quorum' }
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

Log "QUORUM - UNINSTALL"
$targets = New-Object System.Collections.ArrayList
$seen = @{}
function Add-Target($d){
  if((Test-Path $d) -and (-not $seen.ContainsKey($d))){
    $seen[$d] = $true
    [void]$targets.Add($d)
  }
}
if($Dest){
  Add-Target $Dest
} else {
  foreach($a in $agents){
    if($Agent -and $Agent -ne $a.id){ continue }
    $d = DestFor $a.id (GlobalFor $a.id) $Project $scope
    Add-Target $d
  }
  if($Agent){
    $known = $false
    foreach($a in $agents){ if($a.id -eq $Agent){ $known = $true } }
    if(-not $known -and $Agent -match '^[a-z0-9][a-z0-9._-]*$'){
      if($scope -eq 'global'){
        Add-Target (P $HomeDir '.config' $Agent 'skills' 'quorum')
      } else {
        Add-Target (P $Project '.agents' $Agent 'quorum')
      }
    }
  } else {
    # Any agent installed via the generic fallback (extra or custom ids).
    if($scope -ne 'local'){
      $cfg = P $HomeDir '.config'
      if(Test-Path $cfg){
        foreach($g in @(Get-ChildItem $cfg -Directory -ErrorAction SilentlyContinue)){
          Add-Target (P $g.FullName 'skills' 'quorum')
        }
      }
    }
    if($scope -ne 'global'){
      $base = P $Project '.agents'
      if(Test-Path $base){
        foreach($g in @(Get-ChildItem $base -Directory -ErrorAction SilentlyContinue)){
          Add-Target (P $g.FullName 'quorum')
        }
      }
    }
  }
}
# Remove only owned skills manager runtime files; keep skill-vault and user skills.
function Remove-QuorumSkillsRuntime {
  $qh = if($env:QUORUM_HOME){ $env:QUORUM_HOME } else { P $HomeDir '.quorum' }
  $bin = P $qh 'bin' 'quorum-skills.js'
  $rt = P $qh 'lib' 'quorum-skills'
  $removed = $false
  $node = Get-Command node -ErrorAction SilentlyContinue
  if($node -and (Test-Path $bin)){
    & node $bin runtime remove --yes | Out-Null
    if($LASTEXITCODE -eq 0){ $removed = $true }
  }
  if(-not $removed){
    $markers = @('quorum-skills-runtime:owned','quorum-skill-manager:owned','quorum-rules:owned')
    if(Test-Path $bin){
      $t = Get-Content $bin -Raw -ErrorAction SilentlyContinue
      if($t -and $t.Contains('quorum-skills-runtime:owned')){ Remove-Item $bin -Force; $removed = $true }
    }
    if(Test-Path $rt){
      foreach($f in @(Get-ChildItem $rt -Recurse -File -ErrorAction SilentlyContinue)){
        if($f.Name -eq 'runtime.json'){ continue }
        $t = Get-Content $f.FullName -Raw -ErrorAction SilentlyContinue
        if($t){
          foreach($m in $markers){ if($t.Contains($m)){ Remove-Item $f.FullName -Force; $removed = $true; break } }
        }
      }
      $rj = P $rt 'runtime.json'
      if(Test-Path $rj){
        $t = Get-Content $rj -Raw -ErrorAction SilentlyContinue
        if($t -and $t.Contains('quorum-skills-runtime')){ Remove-Item $rj -Force }
      }
      foreach($d in @((P $rt 'skills'), (P $rt 'host'), $rt, (P $qh 'lib'), (P $qh 'bin'))){
        if(Test-Path $d){
          $count = @(Get-ChildItem $d -Force -ErrorAction SilentlyContinue | Measure-Object).Count
          if($count -eq 0){ Remove-Item $d -Force -ErrorAction SilentlyContinue }
        }
      }
    }
  }
  if($removed){ Log "Removed owned skills manager runtime (skill vault and user skills kept)." }
}

if($targets.Count -eq 0){
  Remove-QuorumSkillsRuntime
  Log "No Quorum installation found."; exit 0
}

Log "Will remove (Quorum-owned only):"
foreach($d in $targets){ Log "  - $d" }
if(-not $Yes){
  $ans = Read-Host "Remove these directories? [y/N]"
  if($ans -ne 'y' -and $ans -ne 'Y' -and $ans -ne 'yes' -and $ans -ne 'YES'){ Log "Cancelled."; exit 0 }
}
foreach($d in $targets){
  if(IsQuorumDir $d){
    Remove-Item $d -Recurse -Force
    Log "Removed: $d"
    if($d -match '[\\/]\.codex[\\/]skills[\\/]quorum$'){
      $adir = P (Split-Path -Parent (Split-Path -Parent $d)) 'agents'
      $marker = Join-Path $adir '.quorum-managed-openai-yaml'
      if(Test-Path $marker){
        $yaml = Join-Path $adir 'openai.yaml'
        if(Test-Path $yaml){ Remove-Item $yaml -Force }
        Remove-Item $marker -Force
        Log "Removed managed config: $yaml"
      }
    }
  } else {
    Err "Refusing to remove unrecognized directory: $d"
  }
}
Remove-QuorumSkillsRuntime
Log "Companions are managed separately (Plannotator, Cloudflare Security Audit, Context7, CodeGraph)."
Log "Uninstall complete."
exit 0
