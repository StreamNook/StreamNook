$script:MemberCountPlatforms = @('windows', 'macos', 'linux', 'android', 'ios')

function Test-JsonBool {
    param($Node)
    Set-StrictMode -Version Latest
    if ($null -eq $Node) { return $false }
    if ($Node -isnot [System.Text.Json.Nodes.JsonValue]) { return $false }
    $kind = $Node.GetValueKind()
    return ($kind -eq [System.Text.Json.JsonValueKind]::True) -or ($kind -eq [System.Text.Json.JsonValueKind]::False)
}

function Test-MemberCountsSwitch {
    param($Node)
    Set-StrictMode -Version Latest
    if (Test-JsonBool $Node) { return $true }
    if ($Node -isnot [System.Text.Json.Nodes.JsonObject]) { return $false }
    foreach ($entry in $Node) {
        if ($script:MemberCountPlatforms -notcontains $entry.Key) { return $false }
        if (-not (Test-JsonBool $entry.Value)) { return $false }
    }
    return $true
}

function Test-MemberCountsList {
    param($Node)
    Set-StrictMode -Version Latest
    if ($Node -isnot [System.Text.Json.Nodes.JsonArray]) { return $false }
    foreach ($item in $Node) {
        if ($null -eq $item -or $item -isnot [System.Text.Json.Nodes.JsonValue]) { return $false }
        if ($item.GetValueKind() -ne [System.Text.Json.JsonValueKind]::String) { return $false }
        if ($item.GetValue[string]() -notmatch '^[0-9]{1,15}$') { return $false }
    }
    return $true
}

function Get-ClientConfigCarry {
    param([Parameter(Mandatory)][string]$ManifestText)
    Set-StrictMode -Version Latest
    $root = [System.Text.Json.Nodes.JsonNode]::Parse($ManifestText)
    if ($root -isnot [System.Text.Json.Nodes.JsonObject]) { throw 'the published manifest is not a JSON object' }
    $parts = [System.Collections.Generic.List[string]]::new()
    $write = 'false'
    $switch = $null
    $list = $null
    if ($root.ContainsKey('client_config')) {
        $block = $root['client_config']
        if ($block -isnot [System.Text.Json.Nodes.JsonObject]) { throw 'client_config in the published manifest is not an object' }
        if ($block.ContainsKey('write_via_api')) {
            if (-not (Test-JsonBool $block['write_via_api'])) { throw 'client_config.write_via_api is not true or false' }
            $write = $block['write_via_api'].ToJsonString()
        }
        if ($block.ContainsKey('member_counts_via_api')) {
            if (-not (Test-MemberCountsSwitch $block['member_counts_via_api'])) { throw 'client_config.member_counts_via_api is not true, false or an object of windows, macos, linux, android and ios booleans' }
            $switch = $block['member_counts_via_api'].ToJsonString()
        }
        if ($block.ContainsKey('member_counts_via_api_for')) {
            if (-not (Test-MemberCountsList $block['member_counts_via_api_for'])) { throw 'client_config.member_counts_via_api_for is not a list of Twitch user id strings' }
            $list = $block['member_counts_via_api_for'].ToJsonString()
        }
    }
    $parts.Add('"write_via_api":' + $write)
    $parts.Add('"min_supported_version":"0.0.0"')
    if ($null -ne $switch) { $parts.Add('"member_counts_via_api":' + $switch) }
    if ($null -ne $list) { $parts.Add('"member_counts_via_api_for":' + $list) }
    return '{' + ($parts -join ',') + '}'
}

function Get-KeptClientConfigBlock {
    param([Parameter(Mandatory)][string]$Path)
    Set-StrictMode -Version Latest
    if (Test-Path -LiteralPath $Path) {
        $text = (Get-Content -LiteralPath $Path -Raw).Trim()
        if ($text) { return $text }
    }
    Write-Warning "$Path is missing; the manifest keeps the default client_config"
    return '{"write_via_api":false,"min_supported_version":"0.0.0"}'
}

function Get-FreshClientConfigBlock {
    param([Parameter(Mandatory)][string]$FreshPath, [Parameter(Mandatory)][string]$KeptBlock)
    Set-StrictMode -Version Latest
    try {
        if (-not (Test-Path -LiteralPath $FreshPath) -or (Get-Item -LiteralPath $FreshPath).Length -eq 0) {
            Write-Warning 'the published manifest could not be read again; the validated client_config is kept'
            return $KeptBlock
        }
        return Get-ClientConfigCarry -ManifestText (Get-Content -LiteralPath $FreshPath -Raw)
    } catch {
        Write-Warning "the published client_config is not usable now ($($_.Exception.Message)); the validated one is kept"
        return $KeptBlock
    }
}

function Write-ManifestClientConfig {
    param([Parameter(Mandatory)][string]$ManifestPath, [Parameter(Mandatory)][string]$BlockJson)
    Set-StrictMode -Version Latest
    $root = [System.Text.Json.Nodes.JsonNode]::Parse((Get-Content -LiteralPath $ManifestPath -Raw))
    $root['client_config'] = [System.Text.Json.Nodes.JsonNode]::Parse($BlockJson)
    $options = [System.Text.Json.JsonSerializerOptions]::new()
    $options.WriteIndented = $true
    $options.Encoder = [System.Text.Encodings.Web.JavaScriptEncoder]::UnsafeRelaxedJsonEscaping
    [System.IO.File]::WriteAllText((Resolve-Path -LiteralPath $ManifestPath).Path, $root.ToJsonString($options), [System.Text.UTF8Encoding]::new($false))
}
