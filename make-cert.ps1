# Maakt een lokaal vertrouwd HTTPS-certificaat met mkcert voor gebruik op je iPhone.
# Vereist: mkcert  (installeer met:  winget install FiloSottile.mkcert)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command mkcert -ErrorAction SilentlyContinue)) {
  Write-Host "[X] mkcert niet gevonden. Installeer met: winget install FiloSottile.mkcert  (en open daarna een nieuw venster)" -ForegroundColor Red; exit 1
}
$ips = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' }).IPAddress
$name = $env:COMPUTERNAME.ToLower() + '.local'
New-Item -ItemType Directory -Force certs | Out-Null
mkcert -install
mkcert -cert-file certs/cert.pem -key-file certs/key.pem localhost 127.0.0.1 $name @ips
Copy-Item (Join-Path (mkcert -CAROOT) 'rootCA.pem') certs/rootCA.pem -Force
Write-Host "`n[OK] Certificaat gemaakt voor: localhost $name $($ips -join ' ')" -ForegroundColor Green
Write-Host "Start nu start-https.bat en open op je iPhone eerst http://<ip>:8080 om het rootcertificaat te installeren."
