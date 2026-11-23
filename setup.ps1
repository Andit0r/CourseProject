<#
  Подготовка и запуск TypeMaster без прав администратора.

  Запуск (из корня проекта):
    powershell -ExecutionPolicy Bypass -File .\setup.ps1
    powershell -ExecutionPolicy Bypass -File .\setup.ps1 -NodePath "D:\tools\node-v22-win-x64"

  Параметры:
    -NodePath <папка>   папка с portable-версией Node.js (где лежит node.exe)
    -DownloadNode       скачать portable-версию Node.js в папку .node, если Node не найден
    -NoStart            только подготовить (npm install), без запуска сайта

  Нужны: .NET SDK 10 и доступный SQL Server с созданной базой TypeMaster (db/typemaster.sql).
#>
param(
  [string]$NodePath,
  [switch]$DownloadNode,
  [switch]$NoStart
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$nodeVersion = '22.12.0'

function Add-ToPath([string]$dir) {
  $env:PATH = "$dir;$env:PATH"
}

function Find-Node {
  if ($NodePath) {
    $exe = Join-Path $NodePath 'node.exe'
    if (-not (Test-Path $exe)) { throw "В папке $NodePath нет node.exe." }
    Add-ToPath $NodePath
    return
  }
  if (Get-Command node -ErrorAction SilentlyContinue) { return }

  $local = Get-ChildItem (Join-Path $root '.node') -Directory -ErrorAction SilentlyContinue |
    Where-Object { Test-Path (Join-Path $_.FullName 'node.exe') } | Select-Object -First 1
  if ($local) { Add-ToPath $local.FullName; return }

  if ($DownloadNode) {
    $name = "node-v$nodeVersion-win-x64"
    $zip = Join-Path $env:TEMP "$name.zip"
    Write-Host "Скачиваю portable Node.js $nodeVersion ..."
    Invoke-WebRequest "https://nodejs.org/dist/v$nodeVersion/$name.zip" -OutFile $zip
    Expand-Archive $zip -DestinationPath (Join-Path $root '.node') -Force
    Remove-Item $zip
    Add-ToPath (Join-Path $root ".node\$name")
    return
  }

  throw 'Node.js не найден. Укажите папку portable-версии: -NodePath <папка>, положите её в .node\ или запустите с -DownloadNode.'
}

if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) {
  throw '.NET SDK не найден. Установите .NET SDK 10.'
}
Find-Node
Write-Host ("dotnet {0}, node {1}" -f (dotnet --version), (node --version))

Push-Location (Join-Path $root 'web')
try {
  if (-not (Test-Path 'node_modules')) {
    Write-Host 'Устанавливаю зависимости фронта (npm install) ...'
    npm install
    if ($LASTEXITCODE -ne 0) { throw 'npm install завершился с ошибкой.' }
  }
} finally {
  Pop-Location
}

if ($NoStart) {
  Write-Host 'Готово. Запуск вручную: dotnet run --project api  и  cd web; npm run dev'
  return
}

$nodeDir = Split-Path (Get-Command node).Source
Start-Process powershell -ArgumentList '-NoExit', '-Command', "Set-Location '$root'; dotnet run --project api"
Start-Process powershell -ArgumentList '-NoExit', '-Command', "`$env:PATH='$nodeDir;'+`$env:PATH; Set-Location '$root\web'; npm run dev"
Start-Sleep -Seconds 8
Start-Process 'http://127.0.0.1:5173'
Write-Host 'Сайт: http://127.0.0.1:5173 (API: http://127.0.0.1:5166). Окна с серверами закройте, чтобы остановить.'
