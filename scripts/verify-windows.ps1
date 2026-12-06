param([Parameter(Mandatory=$true)][string]$Setup,[Parameter(Mandatory=$true)][string]$Scratch)
$ErrorActionPreference='Stop'
$root=(Resolve-Path -LiteralPath $Scratch).Path
$installer=(Resolve-Path -LiteralPath $Setup).Path
$install=Join-Path $root 'verified-install'
$targets='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall','HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall'
$prior=foreach($key in $targets){Get-ItemProperty ($key+'\*') -ErrorAction SilentlyContinue | Where-Object DisplayName -EQ 'Telegram Wrapped'}
$menu=Join-Path ([Environment]::GetFolderPath('Programs')) 'Telegram Wrapped.lnk'
$desktop=Join-Path ([Environment]::GetFolderPath('Desktop')) 'Telegram Wrapped.lnk'
if($prior -or (Test-Path -LiteralPath $install) -or (Test-Path -LiteralPath $menu) -or (Test-Path -LiteralPath $desktop)){
  throw 'A prior installation or shortcut was detected. Use a clean test account.'
}
$process=Start-Process -FilePath $installer -ArgumentList @('/S',('/D='+$install)) -Wait -PassThru -WindowStyle Hidden
if($process.ExitCode -ne 0){throw ('Setup exited with '+$process.ExitCode)}
$exe=Join-Path $install 'TelegramWrapped.exe'
$uninstall=Get-ChildItem -LiteralPath $install -Filter 'Uninstall*.exe' | Select-Object -First 1
if(!(Test-Path -LiteralPath $exe) -or !$uninstall){throw 'Expected installer files were not created.'}
$code=1
try {
  if(!(Test-Path -LiteralPath $menu) -or !(Test-Path -LiteralPath $desktop)){throw 'An installer shortcut is missing.'}
  Write-Output 'Start Menu and Desktop shortcuts verified.'
  $env:WRAPPED_TEST_EXE=$exe
  $env:WRAPPED_TEST_DIR=Join-Path $root 'desktop-installed-release'
  node (Join-Path $PSScriptRoot 'smoke-desktop.mjs')
  $code=$LASTEXITCODE
} finally {
  $un=Start-Process -FilePath $uninstall.FullName -ArgumentList '/S' -Wait -PassThru -WindowStyle Hidden
  if($un.ExitCode -ne 0 -or (Test-Path -LiteralPath $exe) -or (Test-Path -LiteralPath $menu) -or (Test-Path -LiteralPath $desktop)){
    throw 'The uninstaller did not remove the test files and shortcuts.'
  }
  Write-Output 'Uninstallation verified.'
}
exit $code
