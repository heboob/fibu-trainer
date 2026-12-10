# Erzeugt die PNG-Icons der App (T-Konto auf blauem Grund) mit System.Drawing.
#   powershell -File tools/make-icons.ps1
param([string]$Out = "public/icons")

Add-Type -AssemblyName System.Drawing

function RoundRect([System.Drawing.Graphics]$g, [System.Drawing.Brush]$b, [double]$x, [double]$y, [double]$w, [double]$h, [double]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = [float]($r * 2)
  if ($d -gt $w) { $d = [float]$w }
  if ($d -gt $h) { $d = [float]$h }
  $p.AddArc([float]$x, [float]$y, $d, $d, 180, 90)
  $p.AddArc([float]($x + $w - $d), [float]$y, $d, $d, 270, 90)
  $p.AddArc([float]($x + $w - $d), [float]($y + $h - $d), $d, $d, 0, 90)
  $p.AddArc([float]$x, [float]($y + $h - $d), $d, $d, 90, 90)
  $p.CloseFigure()
  $g.FillPath($b, $p)
  $p.Dispose()
}

# size = Kantenlaenge, round = abgerundeter Hintergrund, pad = Anteil Rand (maskable braucht Schutzzone)
function Icon([int]$size, [bool]$round, [double]$pad, [string]$file) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)
  $blue = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 0x33, 0x58, 0xD4))
  $white = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::White)
  $soft = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(140, 255, 255, 255))
  if ($round) { RoundRect $g $blue 0 0 $size $size ($size * 0.25) } else { $g.FillRectangle($blue, 0, 0, $size, $size) }
  # Motiv auf 64er-Raster, skaliert in den Innenbereich
  $inner = $size * (1 - 2 * $pad)
  $o = $size * $pad
  $s = $inner / 64.0
  RoundRect $g $white ($o + 12 * $s) ($o + 15 * $s) (40 * $s) (7 * $s) (3.5 * $s)
  RoundRect $g $white ($o + 28.5 * $s) ($o + 15 * $s) (7 * $s) (35 * $s) (3.5 * $s)
  RoundRect $g $soft ($o + 15 * $s) ($o + 29 * $s) (9 * $s) (4 * $s) (2 * $s)
  RoundRect $g $soft ($o + 15 * $s) ($o + 37 * $s) (6 * $s) (4 * $s) (2 * $s)
  RoundRect $g $soft ($o + 40 * $s) ($o + 29 * $s) (9 * $s) (4 * $s) (2 * $s)
  $bmp.Save((Join-Path $Out $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Item -ItemType Directory -Force $Out | Out-Null
Icon 192 $true 0 'icon-192.png'
Icon 512 $true 0 'icon-512.png'
Icon 512 $false 0.12 'icon-maskable-512.png'
Icon 180 $false 0.06 'apple-touch-icon.png'
Get-ChildItem $Out | Select-Object Name, Length
