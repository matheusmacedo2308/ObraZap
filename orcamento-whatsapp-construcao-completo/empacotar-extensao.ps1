$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
$pastaExtensao = Join-Path $raiz "extensao"
$pastaDist = Join-Path $raiz "dist"
$arquivoZip = Join-Path $pastaDist "obrazap-extensao.zip"

if (-not (Test-Path $pastaExtensao)) {
  throw "Pasta 'extensao' não encontrada em: $pastaExtensao"
}

if (-not (Test-Path $pastaDist)) {
  New-Item -ItemType Directory -Path $pastaDist | Out-Null
}

if (Test-Path $arquivoZip) {
  Remove-Item $arquivoZip -Force
}

Add-Type -AssemblyName System.IO.Compression.FileSystem
[System.IO.Compression.ZipFile]::CreateFromDirectory(
  $pastaExtensao,
  $arquivoZip,
  [System.IO.Compression.CompressionLevel]::Optimal,
  $false
)
Write-Host "Pacote gerado com sucesso em: $arquivoZip"
