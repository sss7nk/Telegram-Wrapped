$ErrorActionPreference = 'Stop'
$runtime = Get-AppxPackage 'OpenAI.CodexPrimaryRuntime*' | Sort-Object Version -Descending | Select-Object -First 1
if ($runtime) {
  $node = Get-ChildItem (Join-Path $runtime.InstallLocation 'dependencies') -Recurse -Filter node.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($node) {
    & $node.FullName (Join-Path $PSScriptRoot 'serve.mjs')
    exit $LASTEXITCODE
  }
}
Write-Host 'Node.js 22.13 or newer is required for the local server. https://nodejs.org/'
exit 1
