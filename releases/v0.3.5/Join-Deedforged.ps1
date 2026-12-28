$ErrorActionPreference = 'Stop'
$base = Split-Path -Parent $MyInvocation.MyCommand.Path
$name = 'deedforged-system-v0.3.5.zip'
$out = Join-Path $base $name
if (Test-Path $out) { throw "Output already exists. Rename it first." }
$parts = 0..3 | ForEach-Object { Join-Path $base ($name + '.part' + ('{0:D2}' -f $_)) }
foreach ($part in $parts) { if (!(Test-Path $part)) { throw "Missing $part" } }
$stream = [System.IO.File]::Create($out)
try { foreach ($part in $parts) { $source = [System.IO.File]::OpenRead($part); try { $source.CopyTo($stream) } finally { $source.Dispose() } } } finally { $stream.Dispose() }
$hash = (Get-FileHash -Algorithm SHA256 $out).Hash.ToLowerInvariant()
if ($hash -ne 'cfe02759698ea0392f1e71cb1b236a902c298bcd752d7cca23f466d1d92126bc') { throw "Checksum mismatch. Do not install this ZIP." }
Write-Host "Verified $out. Extract it and follow the release installation instructions."
