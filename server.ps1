param([int]$Port = 0, [switch]$OpenBrowser, [switch]$Lan)

$root = [IO.Path]::GetFullPath($PSScriptRoot)
$rootPrefix = $root.TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'
    '.svg' = 'image/svg+xml'
    '.png' = 'image/png'
    '.jpg' = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.ttf' = 'font/ttf'
    '.otf' = 'font/otf'
}

function Send-Response($stream, [int]$status, [string]$contentType, [byte[]]$body) {
    $reason = switch ($status) { 200 { 'OK' } 403 { 'Forbidden' } 404 { 'Not Found' } default { 'Bad Request' } }
    $headers = "HTTP/1.1 $status $reason`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nCache-Control: no-store`r`nConnection: close`r`n`r`n"
    $headerBytes = [Text.Encoding]::ASCII.GetBytes($headers)
    $stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($body.Length) { $stream.Write($body, 0, $body.Length) }
    $stream.Flush()
}

$listenAddress = if ($Lan) { [Net.IPAddress]::Any } else { [Net.IPAddress]::Loopback }
$listener = [Net.Sockets.TcpListener]::new($listenAddress, $Port)
$listener.Start()
$Port = ([Net.IPEndPoint]$listener.LocalEndpoint).Port
$pageUrl = "http://127.0.0.1:$Port/special-offers.html"
Write-Host "Спецпредложения: $pageUrl"
Write-Host 'Press Ctrl+C to stop.'
if ($Lan) {
    $addresses = [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
        Where-Object { $_.OperationalStatus -eq 'Up' -and $_.NetworkInterfaceType -in @('Wireless80211', 'Ethernet') } |
        ForEach-Object {
            $interface = $_
            $interface.GetIPProperties().UnicastAddresses |
                Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and -not $_.Address.ToString().StartsWith('169.254.') } |
                ForEach-Object { [pscustomobject]@{ Name = $interface.Name; Address = $_.Address.ToString() } }
        }
    if ($addresses) {
        Write-Host 'Open one of these addresses on a phone connected to the same Wi-Fi:'
        foreach ($address in $addresses) { Write-Host "  $($address.Name): http://$($address.Address):$Port/special-offers.html" }
    } else {
        Write-Host 'No local network address found. Check that the computer is connected to Wi-Fi.'
    }
    Write-Host 'If Windows Firewall asks, allow access on private networks.'
}
if ($OpenBrowser) {
    try { Start-Process -FilePath $pageUrl }
    catch { Write-Host "Could not open the browser automatically. Open the URL above manually." }
}

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $stream = $client.GetStream()
            $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            if (-not $requestLine) { continue }
            while ($true) {
                $line = $reader.ReadLine()
                if ($null -eq $line -or $line.Length -eq 0) { break }
            }
            $parts = $requestLine.Split(' ')
            if ($parts.Length -lt 2 -or $parts[0] -notin @('GET', 'HEAD')) {
                Send-Response $stream 400 'text/plain; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes('Bad request'))
                continue
            }
            $route = [Uri]::UnescapeDataString($parts[1].Split('?')[0])
            if ($route -eq '/') { $route = '/index.html' }
            $relative = $route.TrimStart('/').Replace('/', [IO.Path]::DirectorySeparatorChar)
            $file = [IO.Path]::GetFullPath([IO.Path]::Combine($root, $relative))
            if (-not $file.StartsWith($rootPrefix, [StringComparison]::OrdinalIgnoreCase)) {
                Send-Response $stream 403 'text/plain; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes('Forbidden'))
                continue
            }
            if (-not [IO.File]::Exists($file)) {
                Send-Response $stream 404 'text/plain; charset=utf-8' ([Text.Encoding]::UTF8.GetBytes('Not found'))
                continue
            }
            $extension = [IO.Path]::GetExtension($file).ToLowerInvariant()
            $contentType = if ($mimeTypes.ContainsKey($extension)) { $mimeTypes[$extension] } else { 'application/octet-stream' }
            $body = if ($parts[0] -eq 'HEAD') { [byte[]]@() } else { [IO.File]::ReadAllBytes($file) }
            Send-Response $stream 200 $contentType $body
        } catch {
            Write-Warning $_.Exception.Message
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
