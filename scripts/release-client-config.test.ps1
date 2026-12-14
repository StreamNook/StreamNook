$ErrorActionPreference = 'Stop'
. "$PSScriptRoot/release-client-config.ps1"
$work = Join-Path ([System.IO.Path]::GetTempPath()) ('release-client-config-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Force -Path $work | Out-Null
$fail = 0
function Check($name, $got, $want) { if ($got -ceq $want) { Write-Host "ok   $name" } else { Write-Host "FAIL $name`n  got  $got`n  want $want"; $script:fail++ } }
function Manifest($cc) { $c = if ($null -eq $cc) { '' } else { ',"client_config":' + $cc }; '{"version":"9.0.0","notes":"a \"q\" <b> é 😀","platforms":{"x":{"a":1}},"min_supported":"0.0.0"' + $c + ',"published_at":"2026-12-11T00:00:00Z"}' }
$good = @(
  @('live manifest', '{"write_via_api":false,"min_supported_version":"0.0.0"}', '{"write_via_api":false,"min_supported_version":"0.0.0"}'),
  @('true', '{"write_via_api":true,"min_supported_version":"0.0.0","member_counts_via_api":true}', '{"write_via_api":true,"min_supported_version":"0.0.0","member_counts_via_api":true}'),
  @('object', '{"write_via_api":false,"member_counts_via_api":{"windows":true}}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api":{"windows":true}}'),
  @('object all', '{"member_counts_via_api":{"windows":true,"macos":false,"linux":false,"android":true,"ios":false}}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api":{"windows":true,"macos":false,"linux":false,"android":true,"ios":false}}'),
  @('empty object', '{"member_counts_via_api":{}}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api":{}}'),
  @('one id', '{"member_counts_via_api_for":["1"]}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api_for":["1"]}'),
  @('two ids', '{"member_counts_via_api_for":["1","247942662"]}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api_for":["1","247942662"]}'),
  @('empty list', '{"member_counts_via_api_for":[]}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api_for":[]}'),
  @('both', '{"member_counts_via_api":false,"member_counts_via_api_for":["1"]}', '{"write_via_api":false,"min_supported_version":"0.0.0","member_counts_via_api":false,"member_counts_via_api_for":["1"]}'),
  @('keys absent', '{"write_via_api":true}', '{"write_via_api":true,"min_supported_version":"0.0.0"}'),
  @('block absent', $null, '{"write_via_api":false,"min_supported_version":"0.0.0"}')
)
foreach ($c in $good) {
  $carry = Get-ClientConfigCarry -ManifestText (Manifest $c[1])
  Check "carry $($c[0])" $carry $c[2]
  $path = Join-Path $work 'latest.json'
  Set-Content -LiteralPath $path -Value (Manifest '{"write_via_api":false,"min_supported_version":"0.0.0"}') -NoNewline
  Write-ManifestClientConfig -ManifestPath $path -BlockJson $carry
  $back = [System.Text.Json.Nodes.JsonNode]::Parse((Get-Content -LiteralPath $path -Raw))
  Check "splice $($c[0])" $back['client_config'].ToJsonString() $c[2]
  Check "splice keeps notes $($c[0])" ($back['notes'].GetValue[string]()) (([System.Text.Json.Nodes.JsonNode]::Parse((Manifest $null))['notes']).GetValue[string]())
  Check "splice keeps version $($c[0])" ($back['version'].GetValue[string]()) '9.0.0'
}
$bad = @(
  @('write string', '{"write_via_api":"true"}'),
  @('write null', '{"write_via_api":null}'),
  @('switch string', '{"member_counts_via_api":"yes"}'),
  @('switch null', '{"member_counts_via_api":null}'),
  @('switch number', '{"member_counts_via_api":1}'),
  @('switch array', '{"member_counts_via_api":[true]}'),
  @('platform typo', '{"member_counts_via_api":{"windwos":true}}'),
  @('platform string', '{"member_counts_via_api":{"windows":"true"}}'),
  @('platform null', '{"member_counts_via_api":{"windows":null}}'),
  @('list string', '{"member_counts_via_api_for":"123"}'),
  @('list number', '{"member_counts_via_api_for":[123]}'),
  @('list name', '{"member_counts_via_api_for":["br_winters"]}'),
  @('list long', '{"member_counts_via_api_for":["1234567890123456"]}'),
  @('list null item', '{"member_counts_via_api_for":[null]}'),
  @('list null', '{"member_counts_via_api_for":null}'),
  @('list object', '{"member_counts_via_api_for":{"1":true}}'),
  @('block array', '[]'),
  @('block string', '"x"'),
  @('duplicate key', '{"member_counts_via_api":true,"member_counts_via_api":false}')
)
foreach ($c in $bad) {
  $threw = $false
  try { Get-ClientConfigCarry -ManifestText (Manifest $c[1]) | Out-Null } catch { $threw = $true }
  Check "bad shape fails $($c[0])" $threw $true
}
$threw = $false
try { Get-ClientConfigCarry -ManifestText '[1]' | Out-Null } catch { $threw = $true }
Check 'a manifest that is not an object fails' $threw $true
$kept = '{"write_via_api":true,"min_supported_version":"0.0.0","member_counts_via_api":{"windows":true}}'
$freshPath = Join-Path $work 'fresh.json'
Set-Content -LiteralPath $freshPath -Value (Manifest '{"write_via_api":true,"member_counts_via_api":true}') -NoNewline
Check 'fresh valid copy wins' (Get-FreshClientConfigBlock -FreshPath $freshPath -KeptBlock $kept) '{"write_via_api":true,"min_supported_version":"0.0.0","member_counts_via_api":true}'
Set-Content -LiteralPath $freshPath -Value (Manifest '{"member_counts_via_api":"oops"}') -NoNewline
Check 'fresh bad copy keeps the validated one' (Get-FreshClientConfigBlock -FreshPath $freshPath -KeptBlock $kept 3>$null) $kept
Set-Content -LiteralPath $freshPath -Value 'not json' -NoNewline
Check 'fresh unparsable copy keeps the validated one' (Get-FreshClientConfigBlock -FreshPath $freshPath -KeptBlock $kept 3>$null) $kept
Remove-Item $freshPath
Check 'fresh missing file keeps the validated one' (Get-FreshClientConfigBlock -FreshPath $freshPath -KeptBlock $kept 3>$null) $kept
Set-Content -LiteralPath $freshPath -Value '' -NoNewline
Check 'fresh empty file keeps the validated one' (Get-FreshClientConfigBlock -FreshPath $freshPath -KeptBlock $kept 3>$null) $kept
Remove-Item -LiteralPath $work -Recurse -Force
if ($fail -gt 0) { Write-Host "$fail failed"; exit 1 }
Write-Host 'all passed'
