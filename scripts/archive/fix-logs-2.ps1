$replacements = @{
  "Treasury sebelum:" = "Treasury before:"
  "Treasury yang lu kira:" = "Expected Treasury:"
  "Balance ETH treasury yang lu kira:" = "Expected Treasury ETH Balance:"
  "Ini yang nanti jadi TVL + APY di Vault Finder lu" = "This will be TVL + APY in Vault Finder"
  "CUMA DIRECT YANG ADA:" = "ONLY DIRECT AVAILABLE:"
  "CUMA VIA USDC YANG ADA:" = "ONLY VIA USDC AVAILABLE:"
  "=== SEBELUM ===" = "=== BEFORE ==="
  "Balance sebelum:" = "Balance before:"
  "Total USDC dari Swap 1:" = "Total USDC from Swap 1:"
  "Target lu: 1 WETH -> 1500 USDC -> 800 USDC -> NVDAx, sisa ~700 USDC, no dust" = "Target: 1 WETH -> 1500 USDC -> 800 USDC -> NVDAx, remainder ~700 USDC, no dust"
}

Get-ChildItem scripts/*.ts | ForEach-Object {
  $content = Get-Content $_.FullName -Raw
  foreach ($key in $replacements.Keys) {
    $content = $content.Replace($key, $replacements[$key])
  }
  Set-Content $_.FullName $content
}

Write-Host "Done"