param([switch]$Installer,[switch]$Tests,[string]$MakeNSIS="makensis.exe")
$ErrorActionPreference="Stop"
Push-Location $PSScriptRoot
try {
    $env:CARGO_TARGET_DIR = Join-Path $PSScriptRoot "target"
    if ($Tests) {
        node check-presence.cjs
        if ($LASTEXITCODE) {throw "JS tests failed"}
        cargo test --release --locked
        if ($LASTEXITCODE) {throw "Rust tests failed"}
    }
    cargo build --release --locked --bin luma-113
    if ($LASTEXITCODE) {throw "Build failed"}
    New-Item -ItemType Directory -Force dist | Out-Null
    Copy-Item target/release/luma-113.exe dist/Luma.exe -Force
    if ($Installer) {
        & $MakeNSIS /V2 setup.nsi
        if ($LASTEXITCODE) {throw "Installer build failed"}
    }
    Get-ChildItem dist
} finally {
    Pop-Location
}
