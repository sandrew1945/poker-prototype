<# :
@echo off
rem Start file of the Poker APP prototype for Windows 10 and Windows 11 (card POKER-26).
rem
rem A double-click starts a small web server on this computer. The server gives
rem only the file poker-prototype.html of this folder. A phone in the same Wi-Fi
rem network opens the address that the window shows.
rem
rem The file uses only Windows PowerShell 5.1, which is a part of Windows 10 and
rem Windows 11. It needs no administrator rights. It installs no program, gets
rem no file from the network, sends no data to a server, and writes no file.
rem
rem How the file operates: cmd.exe reads the first line as a label and runs
rem these batch lines. PowerShell reads these batch lines as one block comment
rem and runs only the lines after the end of the comment.
setlocal
title Poker APP prototype server
set "POKER_START_FILE=%~f0"
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "Invoke-Expression ([System.IO.File]::ReadAllText($env:POKER_START_FILE))"
if errorlevel 1 (
  echo.
  pause
)
exit /b
#>

# ---- PowerShell part: the web server ----------------------------------------

$ErrorActionPreference = 'Stop'

$PageFile = 'poker-prototype.html'
$FirstPort = 8000
$LastPort = 8099
$ReadTimeoutMs = 2000
$MaxRequestBytes = 8192
$PagePath = Join-Path (Split-Path -Parent $env:POKER_START_FILE) $PageFile

function Stop-WithMessage([string[]] $Lines) {
  Write-Host ''
  foreach ($line in $Lines) { Write-Host $line }
  exit 1
}

# Opens the server on the first free port from 8000. TcpListener needs no
# administrator rights. HttpListener needs them for an address that is not localhost.
function Open-Server {
  for ($port = $FirstPort; $port -le $LastPort; $port++) {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $port)
    $listener.ExclusiveAddressUse = $true
    try {
      $listener.Start()
      return $listener
    } catch [System.Net.Sockets.SocketException] {
      # The port is in use. Try the next port.
      continue
    }
  }
  return $null
}

function Test-HasIPv4Gateway($Interface) {
  foreach ($gateway in $Interface.GetIPProperties().GatewayAddresses) {
    $address = $gateway.Address
    if ($address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $address.ToString() -ne '0.0.0.0') {
      return $true
    }
  }
  return $false
}

# Gives the IPv4 addresses of the network interfaces that are on. An interface
# with a gateway (Wi-Fi or Ethernet) comes before a virtual interface.
function Get-NetworkAddresses {
  $interfaces = @([System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object {
      $_.OperationalStatus -eq [System.Net.NetworkInformation.OperationalStatus]::Up -and
      $_.NetworkInterfaceType -ne [System.Net.NetworkInformation.NetworkInterfaceType]::Loopback
    })
  $withGateway = @($interfaces | Where-Object { Test-HasIPv4Gateway $_ })
  if ($withGateway.Count -gt 0) { $interfaces = $withGateway }
  return @($interfaces |
      ForEach-Object { $_.GetIPProperties().UnicastAddresses } |
      Where-Object { $_.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork } |
      ForEach-Object { $_.Address.ToString() } |
      Where-Object { -not $_.StartsWith('127.') -and -not $_.StartsWith('169.254.') } |
      Select-Object -Unique)
}

function Show-Addresses([int] $Port) {
  try {
    $addresses = @(Get-NetworkAddresses)
  } catch {
    Write-Host ''
    Write-Host 'The start file cannot find the network address of this computer.'
    Write-Host 'Type ipconfig in a Command Prompt window to find the IPv4 address.'
    $addresses = @()
  }
  Write-Host ''
  Write-Host 'Poker APP prototype: the server is on.'
  Write-Host ''
  if ($addresses.Count -gt 0) {
    Write-Host 'Open this address on the phone. The phone must be in the same Wi-Fi network as this computer:'
    foreach ($address in $addresses) { Write-Host "    http://${address}:$Port/" }
  } else {
    Write-Host 'This computer has no network address. A phone cannot open the prototype.'
    Write-Host 'Connect this computer to the Wi-Fi network. Then start this file again.'
  }
  Write-Host ''
  Write-Host 'Open this address on this computer:'
  Write-Host "    http://127.0.0.1:$Port/"
  Write-Host ''
  if ($Port -ne $FirstPort) {
    Write-Host "Note: the port $FirstPort is in use, so the address has the port $Port."
    Write-Host 'The browser keeps the results for each address.'
    Write-Host ''
  }
  Write-Host 'Keep this window open while you use the prototype.'
  Write-Host 'To stop the server, close this window or push Ctrl+C.'
  Write-Host ''
}

# Reads the request line and the headers. A request that sends nothing for 2 seconds gets no answer.
function Read-RequestHead([System.Net.Sockets.NetworkStream] $Stream) {
  $buffer = New-Object byte[] $MaxRequestBytes
  $count = 0
  $Stream.ReadTimeout = $ReadTimeoutMs
  while ($count -lt $MaxRequestBytes) {
    try {
      $read = $Stream.Read($buffer, $count, $MaxRequestBytes - $count)
    } catch [System.IO.IOException] {
      # The time limit is over, or the device closed the connection.
      break
    }
    if ($read -le 0) { break }
    $count += $read
    $text = [System.Text.Encoding]::ASCII.GetString($buffer, 0, $count)
    if ($text -match "\r?\n\r?\n") { return $text }
  }
  return [System.Text.Encoding]::ASCII.GetString($buffer, 0, $count)
}

function Write-Answer {
  param(
    [System.Net.Sockets.NetworkStream] $Stream,
    [string] $Status,
    [byte[]] $Body,
    [string] $ContentType = 'text/plain; charset=utf-8',
    [string[]] $ExtraHeaders = @()
  )
  $headers = @(
    "HTTP/1.1 $Status",
    "Content-Type: $ContentType",
    "Content-Length: $($Body.Length)",
    'Cache-Control: no-store',
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: no-referrer',
    'Connection: close'
  ) + $ExtraHeaders
  $head = [System.Text.Encoding]::ASCII.GetBytes(($headers -join "`r`n") + "`r`n`r`n")
  $Stream.Write($head, 0, $head.Length)
  $Stream.Write($Body, 0, $Body.Length)
  $Stream.Flush()
}

function Get-TextBytes([string] $Text) {
  # The comma keeps the byte array as one object. Without it, PowerShell gives the bytes one by one.
  return , [System.Text.Encoding]::ASCII.GetBytes($Text)
}

function Send-Answer([System.Net.Sockets.TcpClient] $Client) {
  $stream = $Client.GetStream()
  $request = Read-RequestHead $stream
  if ($request -eq '') { return }

  $firstLine = ($request -split "\r?\n", 2)[0]
  # [regex]::Match and -cne compare with case, as HTTP does.
  $requestLine = [regex]::Match($firstLine, '^([A-Z]+) +(\S+) +HTTP/\d\.\d$')
  if (-not $requestLine.Success) {
    Write-Answer -Stream $stream -Status '400 Bad Request' -Body (Get-TextBytes "Bad request`n")
    return
  }
  $method = $requestLine.Groups[1].Value
  $path = ($requestLine.Groups[2].Value -split '[?#]', 2)[0]
  if ($path -cne '/' -and $path -cne "/$PageFile") {
    Write-Answer -Stream $stream -Status '404 Not Found' -Body (Get-TextBytes "Not found`n")
    return
  }
  if ($method -cne 'GET') {
    Write-Answer -Stream $stream -Status '405 Method Not Allowed' -Body (Get-TextBytes "Method not allowed`n") -ExtraHeaders @('Allow: GET')
    return
  }
  if (-not (Test-Path -LiteralPath $PagePath -PathType Leaf)) {
    Write-Answer -Stream $stream -Status '404 Not Found' -Body (Get-TextBytes "The file $PageFile is not in the folder of the start file.`n")
    return
  }
  $page = [System.IO.File]::ReadAllBytes($PagePath)
  Write-Answer -Stream $stream -Status '200 OK' -Body $page -ContentType 'text/html; charset=utf-8'
  Write-Host "$(Get-Date -Format 'HH:mm:ss')  A device opened the prototype."
}

try {
  if (-not (Test-Path -LiteralPath $PagePath -PathType Leaf)) {
    Stop-WithMessage @(
      "The file $PageFile is not in this folder.",
      "Keep start-windows.bat and $PageFile in the same folder.",
      'If the files are in a ZIP file, extract all the files first.'
    )
  }
  $server = Open-Server
  if ($null -eq $server) {
    Stop-WithMessage @(
      "The server cannot start. The ports $FirstPort to $LastPort are in use.",
      'Close the other programs that use these ports. Then start this file again.'
    )
  }
} catch {
  Stop-WithMessage @('The server cannot start. Windows PowerShell stopped the start file.')
}

try {
  Show-Addresses $server.LocalEndpoint.Port
  while ($true) {
    # Pending() does not block, so Ctrl+C stops the server at once.
    if (-not $server.Pending()) {
      Start-Sleep -Milliseconds 100
      continue
    }
    $client = $server.AcceptTcpClient()
    try {
      Send-Answer $client
    } catch {
      Write-Host "$(Get-Date -Format 'HH:mm:ss')  A request failed. The server continues."
    } finally {
      $client.Close()
    }
  }
} finally {
  $server.Stop()
  # After Ctrl+C, PowerShell stops the pipeline. [Console] writes to the window without the pipeline.
  [Console]::WriteLine('')
  [Console]::WriteLine('The server stopped.')
}
