# Builds Aquarium.html — a single self-contained, double-clickable game file.
# Concatenates: template.html + three.min.js (inlined) + src/game/game_*.js (inlined).
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$enc  = New-Object System.Text.UTF8Encoding($false)

$template = [System.IO.File]::ReadAllText("$root\src\template.html")
$three    = [System.IO.File]::ReadAllText("$root\src\three.min.js")
$parts    = Get-ChildItem "$root\src\game" -Filter 'game_*.js' | Sort-Object Name
$game     = ($parts | ForEach-Object { [System.IO.File]::ReadAllText($_.FullName) }) -join "`n`n"

if ($game.Contains('</script>'))  { throw 'game code contains a </script> sequence — would break the HTML' }
if ($three.Contains('</script>')) { throw 'three.min.js contains a </script> sequence' }

$html = $template.Replace('//__THREE_JS__//', $three).Replace('//__GAME_JS__//', $game)
$out  = "$root\Aquarium.html"
[System.IO.File]::WriteAllText($out, $html, $enc)
Write-Host ("Built {0} ({1:N0} KB) from {2} game parts" -f $out, ((Get-Item $out).Length / 1KB), $parts.Count)