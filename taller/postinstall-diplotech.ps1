<#
.SYNOPSIS
    DiploTech - Script de puesta a punto posformateo con winget (100 % Software Libre).
.DESCRIPTION
    Instala el paquete básico de software libre recomendado tras un formateo o limpieza:
    Mozilla Firefox (+ uBlock Origin oficial), LibreOffice, 7-Zip, VLC, SumatraPDF y opcionalmente Okular.
    Además activa la visualización de extensiones de archivo en el Explorador (anti-phishing).
.EXAMPLE
    .\postinstall-diplotech.ps1
    .\postinstall-diplotech.ps1 -Perfil Completo -Idioma es
    .\postinstall-diplotech.ps1 -Perfil Ligero -SinPausa
#>
[CmdletBinding()]
param(
    [ValidateSet('Menu', 'Estandar', 'Completo', 'Ligero')]
    [string]$Perfil = 'Menu',

    [ValidateSet('Auto', 'es', 'en')]
    [string]$Idioma = 'Auto',

    [bool]$InstalarUBlock = $true,

    [bool]$MostrarExtensiones = $true,

    [switch]$SinPausa
)

$ErrorActionPreference = 'Stop'

# Auto-elevación a Administrador (necesaria para instalar paquetes y policies.json de Firefox)
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = New-Object Security.Principal.WindowsPrincipal($identity)
$isAdmin = $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin) {
    Write-Host 'Solicitando permisos de Administrador para instalar aplicaciones...' -ForegroundColor Yellow
    $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"")
    foreach ($kv in $PSBoundParameters.GetEnumerator()) {
        if ($kv.Value -is [switch]) {
            if ($kv.Value.IsPresent) {
                $argList += "-$($kv.Key)"
            }
        } elseif ($kv.Value -is [bool]) {
            $argList += "-$($kv.Key):`$$($kv.Value.ToString().ToLower())"
        } else {
            $argList += "-$($kv.Key)"
            $argList += "`"$($kv.Value)`""
        }
    }
    try {
        Start-Process -FilePath 'powershell.exe' -ArgumentList $argList -Verb RunAs
        exit 0
    } catch {
        Write-Host 'Elevación cancelada por el usuario. No se han realizado cambios.' -ForegroundColor Red
        if (-not $SinPausa) { [void](Read-Host 'Pulsa Intro para cerrar') }
        exit 1
    }
}

try {
    [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
} catch { }

function Write-Header {
    Clear-Host
    Write-Host '========================================================================' -ForegroundColor DarkGreen
    Write-Host '  DiploTech · Puesta a punto posformateo (100 % Software Libre)' -ForegroundColor Green
    Write-Host '  Salobreña (Granada) · hola@diplotech.es · +34 687 407 347' -ForegroundColor Gray
    Write-Host '========================================================================' -ForegroundColor DarkGreen
    Write-Host ''
}

Write-Header

# 1. Comprobar / registrar winget (App Installer)
if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host '[!] winget no detectado. Intentando registrar App Installer...' -ForegroundColor Yellow
    try {
        Add-AppxPackage -RegisterByFamilyName -MainPackage 'Microsoft.DesktopAppInstaller_8wekyb3d8bbwe' -ErrorAction SilentlyContinue
    } catch { }
}

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host ''
    Write-Host '[ERROR] No se encontró winget en este equipo.' -ForegroundColor Red
    Write-Host '        Instala "Instalador de aplicación" (App Installer) desde:' -ForegroundColor White
    Write-Host '        https://aka.ms/getwinget' -ForegroundColor Cyan
    Write-Host ''
    if (-not $SinPausa) { [void](Read-Host 'Pulsa Intro para salir') }
    exit 1
}

$wingetVer = (& winget --version 2>$null)
Write-Host "[OK] winget disponible: $wingetVer" -ForegroundColor Green
Write-Host ''

# 2. Selección interactiva de perfil
if ($Perfil -eq 'Menu') {
    Write-Host 'Selecciona el perfil de instalación:' -ForegroundColor White
    Write-Host '  [1] Estándar (Recomendado — pulsar Intro)' -ForegroundColor Green
    Write-Host '      Firefox + uBlock Origin, LibreOffice, 7-Zip, VLC, SumatraPDF' -ForegroundColor Gray
    Write-Host '  [2] Completo (+ Okular para anotar y firmar PDFs)' -ForegroundColor White
    Write-Host '      Todo lo del perfil Estándar + KDE Okular' -ForegroundColor Gray
    Write-Host '  [3] Ligero (sin LibreOffice)' -ForegroundColor White
    Write-Host '      Firefox + uBlock Origin, 7-Zip, VLC, SumatraPDF' -ForegroundColor Gray
    Write-Host '  [Q] Salir' -ForegroundColor DarkGray
    Write-Host ''

    while ($true) {
        $choice = (Read-Host 'Opción [1]').Trim()
        if ($choice -eq '' -or $choice -eq '1') { $Perfil = 'Estandar'; break }
        if ($choice -eq '2') { $Perfil = 'Completo'; break }
        if ($choice -eq '3') { $Perfil = 'Ligero'; break }
        if ($choice -match '^[qQ]$') {
            Write-Host 'Operación cancelada. No se ha instalado nada.' -ForegroundColor Yellow
            exit 0
        }
        Write-Host 'Opción no válida. Escribe 1, 2, 3 o Q.' -ForegroundColor Red
    }
    Write-Host ''
}

# 3. Resolver idioma de Firefox
$useEnglish = $false
if ($Idioma -eq 'en') {
    $useEnglish = $true
} elseif ($Idioma -eq 'Auto') {
    try {
        if ((Get-WinSystemLocale).Name -notlike 'es*') {
            $useEnglish = $true
        }
    } catch { }
}
$firefoxId = if ($useEnglish) { 'Mozilla.Firefox' } else { 'Mozilla.Firefox.es-ES' }
$firefoxLabel = if ($useEnglish) { 'Mozilla Firefox (en-US)' } else { 'Mozilla Firefox (es-ES)' }

# 4. Definir paquetes según perfil
$packages = @(
    [PSCustomObject]@{ Nombre = $firefoxLabel; Id = $firefoxId; Licencia = 'MPL 2.0' }
)

if ($Perfil -in @('Estandar', 'Completo')) {
    $packages += [PSCustomObject]@{ Nombre = 'LibreOffice'; Id = 'TheDocumentFoundation.LibreOffice'; Licencia = 'MPL 2.0' }
}

$packages += @(
    [PSCustomObject]@{ Nombre = '7-Zip'; Id = '7zip.7zip'; Licencia = 'LGPL' },
    [PSCustomObject]@{ Nombre = 'VLC media player'; Id = 'VideoLAN.VLC'; Licencia = 'GPLv2' },
    [PSCustomObject]@{ Nombre = 'SumatraPDF'; Id = 'SumatraPDF.SumatraPDF'; Licencia = 'GPLv3' }
)

if ($Perfil -eq 'Completo') {
    $packages += [PSCustomObject]@{ Nombre = 'KDE Okular'; Id = 'KDE.Okular'; Licencia = 'GPLv3' }
}

Write-Host "Perfil seleccionado: $Perfil ($($packages.Count) aplicaciones)" -ForegroundColor Cyan
Write-Host 'Actualizando catálogo oficial de winget...' -ForegroundColor Gray
$null = & winget source update --name winget --disable-interactivity 2>&1
Write-Host ''

# 5. Instalación silenciosa de cada paquete
$results = @()
$step = 0
foreach ($pkg in $packages) {
    $step++
    Write-Host "[$step/$($packages.Count)] Instalando $($pkg.Nombre) ($($pkg.Id))..." -ForegroundColor Cyan
    & winget install --exact --id $pkg.Id --source winget --silent --accept-package-agreements --accept-source-agreements --disable-interactivity
    $exitCode = $LASTEXITCODE

    if ($exitCode -eq 0) {
        $estado = 'Instalado'
        Write-Host "      -> $estado" -ForegroundColor Green
    } elseif ($exitCode -eq -1978335189) {
        $estado = 'Ya actualizado'
        Write-Host "      -> $estado (0x8A15002B)" -ForegroundColor DarkGreen
    } elseif ($exitCode -eq -1978335135) {
        $estado = 'Ya instalado'
        Write-Host "      -> $estado" -ForegroundColor DarkGreen
    } else {
        $estado = "Error (código $exitCode)"
        Write-Host "      -> $estado" -ForegroundColor Red
    }

    $results += [PSCustomObject]@{
        Aplicacion = $pkg.Nombre
        Paquete    = $pkg.Id
        Licencia   = $pkg.Licencia
        Estado     = $estado
    }
    Write-Host ''
}

# 6. Política oficial de Mozilla Firefox para instalar uBlock Origin automáticamente
$uBlockStatus = 'Omitido'
if ($InstalarUBlock) {
    $ffDir = Join-Path $env:ProgramFiles 'Mozilla Firefox'
    if (Test-Path -LiteralPath $ffDir) {
        try {
            $distDir = Join-Path $ffDir 'distribution'
            if (-not (Test-Path -LiteralPath $distDir)) {
                New-Item -ItemType Directory -Path $distDir -Force | Out-Null
            }
            $policyPath = Join-Path $distDir 'policies.json'
            $policyObj = [ordered]@{
                policies = [ordered]@{
                    ExtensionSettings = [ordered]@{
                        'uBlock0@raymondhill.net' = [ordered]@{
                            installation_mode = 'normal_installed'
                            install_url       = 'https://addons.mozilla.org/firefox/downloads/latest/ublock-origin/latest.xpi'
                        }
                    }
                }
            }
            $json = $policyObj | ConvertTo-Json -Depth 6
            [System.IO.File]::WriteAllText($policyPath, $json, [System.Text.UTF8Encoding]::new($false))
            $uBlockStatus = 'Configurado (se descarga al abrir Firefox)'
            Write-Host "[OK] Política uBlock Origin aplicada en: $policyPath" -ForegroundColor Green
        } catch {
            $uBlockStatus = "Error: $($_.Exception.Message)"
            Write-Host "[!] No se pudo escribir policies.json: $($_.Exception.Message)" -ForegroundColor Yellow
        }
    } else {
        $uBlockStatus = 'Firefox no encontrado en Program Files'
        Write-Host '[!] No se encontró C:\Program Files\Mozilla Firefox; se omite policies.json.' -ForegroundColor Yellow
    }
}

# 7. Mostrar extensiones de archivo en el Explorador de Windows (anti-phishing)
$extStatus = 'Omitido'
if ($MostrarExtensiones) {
    $advKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\Advanced'
    if (Test-Path -LiteralPath $advKey) {
        try {
            Set-ItemProperty -LiteralPath $advKey -Name 'HideFileExt' -Type DWord -Value 0
            $extStatus = 'Activado (HideFileExt = 0)'
            Write-Host '[OK] Extensiones de archivo visibles en el Explorador (.pdf vs .pdf.exe).' -ForegroundColor Green
        } catch {
            $extStatus = "Error: $($_.Exception.Message)"
            Write-Host "[!] No se pudo ajustar HideFileExt: $($_.Exception.Message)" -ForegroundColor Yellow
        }
    }
}

# 8. Resumen final
Write-Host ''
Write-Host '========================================================================' -ForegroundColor DarkGreen
Write-Host '  RESUMEN FINAL — DiploTech' -ForegroundColor Green
Write-Host '========================================================================' -ForegroundColor DarkGreen
$results | Format-Table -AutoSize
Write-Host "uBlock Origin (Firefox) : $uBlockStatus" -ForegroundColor Gray
Write-Host "Extensiones visibles    : $extStatus" -ForegroundColor Gray
Write-Host ''
Write-Host 'Siguiente paso recomendado: abre Firefox una vez con conexión a internet' -ForegroundColor Cyan
Write-Host 'para confirmar que uBlock Origin queda instalado automáticamente.' -ForegroundColor Cyan
Write-Host ''

if (-not $SinPausa) {
    [void](Read-Host 'Pulsa Intro para finalizar')
}
