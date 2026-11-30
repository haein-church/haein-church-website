# 백업 폴더의 파일 개수와 용량을 기록하고, 구글 드라이브 복사본과 비교한다.
# 사용법
#   기록:  powershell -ExecutionPolicy Bypass -File .\scripts\backup_manifest.ps1 -Source 'D:\해인교회_백업'
#   비교:  powershell -ExecutionPolicy Bypass -File .\scripts\backup_manifest.ps1 -Source 'D:\해인교회_백업' -Compare 'G:\내 드라이브\해인교회_백업'
# 결과(파일 목록과 용량만, 내용 없음)는 migration\references\ 에 저장한다. Git에는 올리지 않는다.
param(
  [Parameter(Mandatory = $true)][string]$Source,
  [string]$Compare
)

$ErrorActionPreference = 'Stop'

function Get-Summary([string]$root) {
  if (-not (Test-Path -LiteralPath $root -PathType Container)) { throw "폴더가 없습니다: $root" }
  $files = Get-ChildItem -LiteralPath $root -Recurse -File
  $groups = $files | Group-Object { ($_.FullName.Substring($root.Length).TrimStart('\') -split '\\')[0] }
  $rows = foreach ($g in $groups) {
    [pscustomobject]@{
      folder = $g.Name
      files  = $g.Count
      bytes  = ($g.Group | Measure-Object Length -Sum).Sum
    }
  }
  [pscustomobject]@{
    root  = $root
    files = $files.Count
    bytes = ($files | Measure-Object Length -Sum).Sum
    folders = @($rows | Sort-Object folder)
  }
}

$refs = Join-Path $PSScriptRoot '..\migration\references'
New-Item -ItemType Directory -Force -Path $refs | Out-Null

$src = Get-Summary $Source
$out = Join-Path $refs 'backup-manifest.json'
$src | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $out -Encoding utf8
Write-Output ("원본: {0}개 파일, {1:N2} GB -> {2}" -f $src.files, ($src.bytes / 1GB), $out)

if ($Compare) {
  $dst = Get-Summary $Compare
  $ok = ($src.files -eq $dst.files) -and ($src.bytes -eq $dst.bytes)
  Write-Output ("드라이브: {0}개 파일, {1:N2} GB" -f $dst.files, ($dst.bytes / 1GB))
  foreach ($f in $src.folders) {
    $m = $dst.folders | Where-Object folder -eq $f.folder
    if (-not $m -or $m.files -ne $f.files -or $m.bytes -ne $f.bytes) { Write-Output ("차이: {0} (원본 {1}개 / 드라이브 {2}개)" -f $f.folder, $f.files, $m.files); $ok = $false }
  }
  if ($ok) { Write-Output '확인 완료: 파일 개수와 용량이 모두 같습니다.' } else { Write-Output '차이가 있습니다. 위 목록을 확인해 주세요.'; exit 1 }
}
