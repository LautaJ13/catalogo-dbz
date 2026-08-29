$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$prefix = "http://127.0.0.1:8766/"
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add($prefix)
$listener.Start()
Write-Host "Serving $root at $prefix"

while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  $rel = [Uri]::UnescapeDataString($ctx.Request.Url.LocalPath)

  if ($rel.StartsWith("/proxy/")) {
    $remote = "https://dragonball-api.com/" + $rel.Substring(7)
    try {
      $req = [System.Net.HttpWebRequest]::Create($remote)
      $req.Method = "GET"
      $req.UserAgent = "catalogo-dbz"
      $req.Timeout = 20000
      $resp = $req.GetResponse()
      $ms = New-Object System.IO.MemoryStream
      $resp.GetResponseStream().CopyTo($ms)
      $bytes = $ms.ToArray()
      $ctx.Response.ContentType = $resp.ContentType
      $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $resp.Close()
    } catch {
      $ctx.Response.StatusCode = 502
    }
    $ctx.Response.Close()
    continue
  }

  if ($rel -eq "/wiki-img") {
    $raw = $ctx.Request.QueryString["u"]
    try {
      $target = [Uri]$raw
      if ($target.Host -ne "static.wikia.nocookie.net") { throw "host" }
      $req = [System.Net.HttpWebRequest]::Create($target)
      $req.Method = "GET"
      $req.UserAgent = "Mozilla/5.0 catalogo-dbz"
      $req.Referer = "https://dragonball.fandom.com/"
      $req.Timeout = 25000
      $resp = $req.GetResponse()
      $ms = New-Object System.IO.MemoryStream
      $resp.GetResponseStream().CopyTo($ms)
      $bytes = $ms.ToArray()
      $ctx.Response.ContentType = $resp.ContentType
      $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
      $ctx.Response.Headers.Add("Cache-Control", "public, max-age=86400")
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $resp.Close()
    } catch {
      $ctx.Response.StatusCode = 502
    }
    $ctx.Response.Close()
    continue
  }

  if ($rel -eq "/") { $rel = "/index.html" }
  $file = Join-Path $root ($rel.TrimStart("/").Replace("/", "\"))
  $full = [IO.Path]::GetFullPath($file)

  if (-not $full.StartsWith($root) -or -not (Test-Path $full -PathType Leaf)) {
    $ctx.Response.StatusCode = 404
    $ctx.Response.Close()
    continue
  }

  $mime = switch ([IO.Path]::GetExtension($full)) {
    ".html" { "text/html; charset=utf-8" }
    ".css"  { "text/css; charset=utf-8" }
    ".js"   { "application/javascript; charset=utf-8" }
    ".mp3"  { "audio/mpeg" }
    ".webp" { "image/webp" }
    ".png"  { "image/png" }
    default { "application/octet-stream" }
  }

  $bytes = [IO.File]::ReadAllBytes($full)
  $ctx.Response.ContentType = $mime
  $ctx.Response.ContentLength64 = $bytes.Length
  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $ctx.Response.Close()
}
