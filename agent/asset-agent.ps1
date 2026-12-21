param(
  [string]$EnrollUrl = "",
  [string]$EnrollmentToken = "",
  [string]$ServerUrl = "",
  [string]$ConfigPath = "$env:ProgramData\AssetAgent\config.json",
  [switch]$Once,
  [switch]$SnapshotOnly,
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'
$AgentVersion = '1.2.0'
$AgentLogPath = Join-Path $env:ProgramData 'AssetAgent\agent.log'

function Ensure-Dir($path) { $dir = Split-Path -Parent $path; if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null } }
function Read-Config { if (Test-Path -LiteralPath $ConfigPath) { return Get-Content -Raw -LiteralPath $ConfigPath | ConvertFrom-Json } return $null }
function Write-Config($cfg) { Ensure-Dir $ConfigPath; $cfg | ConvertTo-Json -Depth 20 | Set-Content -LiteralPath $ConfigPath -Encoding UTF8 }
function Set-Cfg($obj, [string]$name, $value) {
  if ($null -ne $obj.PSObject.Properties.Match($name).Count -and $obj.PSObject.Properties.Match($name).Count -gt 0) { $obj.$name = $value }
  else { $obj | Add-Member -NotePropertyName $name -NotePropertyValue $value -Force }
}

function Resolve-ServerBase([string]$explicitEnrollUrl, [string]$explicitServerUrl) {
  if ($explicitServerUrl) { return $explicitServerUrl.TrimEnd('/') }
  if ($explicitEnrollUrl) { return ($explicitEnrollUrl -replace '/api/agent/enroll$','').TrimEnd('/') }
  $cfg = Read-Config
  if ($cfg -and $cfg.serverBase) { return [string]$cfg.serverBase }
  throw "Server URL missing. Run the installer command from the Devices page (it includes your server)."
}

function Write-AgentLog($message, $level = 'INFO') {
  try {
    $dir = Split-Path -Parent $AgentLogPath
    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
    Add-Content -LiteralPath $AgentLogPath -Value ("{0} [{1}] {2}" -f (Get-Date).ToString('o'), $level, $message) -Encoding UTF8
  } catch {}
}

function As-Array($value) {
  if ($null -eq $value) { return @() }
  return @($value)
}

function Invoke-Safe($section, [scriptblock]$sb) {
  try { return & $sb } catch {
    $script:invErrors += @{ section = $section; message = $_.Exception.Message }
    Write-AgentLog "Collector section '$section' failed: $($_.Exception.Message)" 'WARN'
    return $null
  }
}

function Update-SelfIfNeeded($serverBase, [bool]$relaunch = $false) {
  if ($env:ASSET_AGENT_NO_SELF_UPDATE) { return }
  if (-not $PSCommandPath -or -not (Test-Path -LiteralPath $PSCommandPath)) { return }
  try {
    $remoteText = [string](Invoke-WebRequest -Uri "$serverBase/api/agent/download/agent.ps1" -UseBasicParsing -TimeoutSec 60).Content
    $remoteMatch = [regex]::Match($remoteText, "AgentVersion\s*=\s*'([0-9]+(\.[0-9]+)+)'")
    if (-not $remoteMatch.Success) { return }
    $localText = Get-Content -Raw -LiteralPath $PSCommandPath
    $localMatch = [regex]::Match($localText, "AgentVersion\s*=\s*'([0-9]+(\.[0-9]+)+)'")
    $localVer = if ($localMatch.Success) { $localMatch.Groups[1].Value } else { '0.0.0' }
    $remoteVer = $remoteMatch.Groups[1].Value
    if (([version]$remoteVer) -le ([version]$localVer)) { return }
    Copy-Item -LiteralPath $PSCommandPath -Destination "$PSCommandPath.bak" -Force -ErrorAction SilentlyContinue
    Set-Content -LiteralPath $PSCommandPath -Value $remoteText -Encoding UTF8
    Write-AgentLog "Self-updated agent $localVer -> $remoteVer"
    if ($relaunch) {
      Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File',"`"$PSCommandPath`"") -WindowStyle Hidden
      exit 0
    }
  } catch { Write-AgentLog "Self-update check failed: $($_.Exception.Message)" 'WARN' }
}

function Get-InstalledApps {
  $paths = @(
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*'
  )
  $apps = foreach ($p in $paths) {
    if (Test-Path $p) {
      Get-ItemProperty -Path $p -ErrorAction SilentlyContinue |
        Where-Object { $_.DisplayName } |
        Select-Object @{n='name';e={$_.DisplayName}}, @{n='version';e={$_.DisplayVersion}}, @{n='publisher';e={$_.Publisher}}, @{n='installDate';e={$_.InstallDate}}
    }
  }
  $apps | Sort-Object name -Unique
}

function Safe-DateStr($v) {
  if ($null -eq $v) { return $null }
  try { if ($v -is [DateTime]) { return $v.ToString('o') } return ([Management.ManagementDateTimeConverter]::ToDateTime([string]$v)).ToString('o') } catch { return ([string]$v).Trim() }
}

function Get-Inventory {
  $script:invErrors = @()
  $cs = Get-CimInstance Win32_ComputerSystem -ErrorAction SilentlyContinue
  $bios = Get-CimInstance Win32_BIOS -ErrorAction SilentlyContinue
  $product = Get-CimInstance Win32_ComputerSystemProduct -ErrorAction SilentlyContinue
  $baseboard = Get-CimInstance Win32_BaseBoard -ErrorAction SilentlyContinue
  $chassis = Get-CimInstance Win32_SystemEnclosure -ErrorAction SilentlyContinue | Select-Object -First 1
  $os = Get-CimInstance Win32_OperatingSystem -ErrorAction SilentlyContinue
  $cpu = Get-CimInstance Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1
  $tz = Get-CimInstance Win32_TimeZone -ErrorAction SilentlyContinue

  $ramMods = Get-CimInstance Win32_PhysicalMemory -ErrorAction SilentlyContinue | ForEach-Object {
    [pscustomobject]@{ manufacturer=$_.Manufacturer; partNumber=([string]$_.PartNumber).Trim(); serialNumber=([string]$_.SerialNumber).Trim(); capacityGb=[math]::Round(($_.Capacity/1GB),2); speedMhz=$_.Speed; deviceLocator=$_.DeviceLocator; formFactor=$_.FormFactor; memoryType=$_.SMBIOSMemoryType }
  }
  $ramArrays = Get-CimInstance Win32_PhysicalMemoryArray -ErrorAction SilentlyContinue | Select-Object -First 1

  $physDisks = @{}
  try { Get-PhysicalDisk -ErrorAction SilentlyContinue | ForEach-Object { $physDisks[$_.FriendlyName] = $_ } } catch {}
  $disks = Get-CimInstance Win32_DiskDrive -ErrorAction SilentlyContinue | ForEach-Object {
    $pd = $null; foreach($k in $physDisks.Keys){ if($_.Model -and $k -and $_.Model -like "*$k*") { $pd = $physDisks[$k]; break } }
    [pscustomobject]@{ model=$_.Model; serialNumber=(([string]$_.SerialNumber) -replace '\s',''); sizeGb=[math]::Round(($_.Size/1GB),2); mediaType=$_.MediaType; interfaceType=$_.InterfaceType; busType=$_.BusType; firmware=$_.FirmwareRevision; partitions=$_.Partitions; status=$_.Status; healthStatus=$(if($pd){ [string]$pd.HealthStatus } else { $null }) }
  }
  $vols = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3" -ErrorAction SilentlyContinue | ForEach-Object {
    [pscustomobject]@{ drive=$_.DeviceID; fileSystem=$_.FileSystem; sizeGb=[math]::Round(($_.Size/1GB),2); freeGb=[math]::Round(($_.FreeSpace/1GB),2); volumeName=$_.VolumeName }
  }
  $bitlocker = @()
  try {
    $bitlocker = @(Get-BitLockerVolume -ErrorAction SilentlyContinue | ForEach-Object {
      [pscustomobject]@{ mountPoint=$_.MountPoint; protectionStatus=[string]$_.ProtectionStatus; volumeStatus=[string]$_.VolumeStatus; encryptionMethod=[string]$_.EncryptionMethod; lockStatus=[string]$_.LockStatus }
    })
  } catch { $script:invErrors += @{ section='bitlocker'; message=$_.Exception.Message } }

  $gpus = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | ForEach-Object {
    $ramGb = $null; if ($_.AdapterRAM -gt 0) { $ramGb = [math]::Round(($_.AdapterRAM/1GB),2) }
    [pscustomobject]@{ name=$_.Name; driverVersion=$_.DriverVersion; driverDate=(Safe-DateStr $_.DriverDate); ramGb=$ramGb; videoProcessor=$_.VideoProcessor; currentHorizontalResolution=$_.CurrentHorizontalResolution; currentVerticalResolution=$_.CurrentVerticalResolution; refreshRate=$_.CurrentRefreshRate }
  }
  $monitors = @(Get-CimInstance Win32_DesktopMonitor -ErrorAction SilentlyContinue | Where-Object { $_.Name -or $_.PNPDeviceID } | Select-Object -First 10 | ForEach-Object {
    [pscustomobject]@{ name=$_.Name; manufacturer=$_.MonitorManufacturer; screenWidth=$_.ScreenWidth; screenHeight=$_.ScreenHeight; pnpDeviceId=$_.PNPDeviceID }
  })
  $monitorIdentities = As-Array (Invoke-Safe 'monitor-identities' {
    Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorID -ErrorAction Stop | Select-Object -First 10 | ForEach-Object {
      [pscustomobject]@{
        manufacturer=((@($_.ManufacturerName) | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join '').Trim()
        name=((@($_.UserFriendlyName) | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join '').Trim()
        serialNumber=((@($_.SerialNumberID) | Where-Object { $_ -gt 0 } | ForEach-Object { [char]$_ }) -join '').Trim()
        year=$_.YearOfManufacture; week=$_.WeekOfManufacture
      }
    }
  })

  $nics = Get-CimInstance Win32_NetworkAdapterConfiguration -Filter "IPEnabled=True" -ErrorAction SilentlyContinue | ForEach-Object {
    [pscustomobject]@{ name=$_.Description; mac=$_.MACAddress; ipAddresses=@($_.IPAddress); gateways=@($_.DefaultIPGateway); dns=@($_.DNSServerSearchOrder); dhcpEnabled=$_.DHCPEnabled; dhcpServer=$_.DHCPServer }
  }
  $adapters = @(Get-NetAdapter -ErrorAction SilentlyContinue | Select-Object -First 20 | ForEach-Object {
    [pscustomobject]@{ name=$_.Name; interfaceDescription=$_.InterfaceDescription; status=[string]$_.Status; mac=$_.MacAddress; linkSpeed=$_.LinkSpeed }
  })

  $ports = @(Get-CimInstance Win32_SerialPort -ErrorAction SilentlyContinue | ForEach-Object { [pscustomobject]@{ type='serial'; name=$_.Name; deviceId=$_.DeviceID } })
  $usb = @(Get-PnpDevice -Class USB -PresentOnly -ErrorAction SilentlyContinue | Select-Object -First 50 | ForEach-Object { [pscustomobject]@{ type='usb'; name=$_.FriendlyName; status=$_.Status; instanceId=$_.InstanceId } })
  $printers = @(Get-CimInstance Win32_Printer -ErrorAction SilentlyContinue | Select-Object -First 20 | ForEach-Object {
    [pscustomobject]@{ name=$_.Name; driverName=$_.DriverName; portName=$_.PortName; default=$_.Default; status=$_.Status; network=$_.Network }
  })
  $hotfixes = @(Get-HotFix -ErrorAction SilentlyContinue | Select-Object -First 80 | ForEach-Object { [pscustomobject]@{ id=$_.HotFixID; installedOn=($_.InstalledOn | Out-String).Trim(); description=$_.Description } })

  $defender = $null
  try {
    $mp = Get-MpComputerStatus -ErrorAction SilentlyContinue
    if ($mp) { $defender = @{ antivirusEnabled=$mp.AntivirusEnabled; realTimeProtectionEnabled=$mp.RealTimeProtectionEnabled; antispywareEnabled=$mp.AntispywareEnabled; behaviorMonitorEnabled=$mp.BehaviorMonitorEnabled; ioavProtectionEnabled=$mp.IoavProtectionEnabled; nisEnabled=$mp.NISEnabled; signatureLastUpdated=(Safe-DateStr $mp.AntivirusSignatureLastUpdated); quickScanAgeDays=$mp.QuickScanAge; fullScanAgeDays=$mp.FullScanAge } }
  } catch { $script:invErrors += @{ section='defender'; message=$_.Exception.Message } }
  $avProducts = @()
  try { $avProducts = @(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction SilentlyContinue | ForEach-Object { [pscustomobject]@{ name=$_.displayName; path=$_.pathToSignedProductExe; state=$_.productState } }) } catch { $script:invErrors += @{ section='antivirus'; message=$_.Exception.Message } }

  $firewall = @()
  try { $firewall = @(Get-NetFirewallProfile -ErrorAction SilentlyContinue | ForEach-Object { [pscustomobject]@{ name=$_.Name; enabled=($_.Enabled -eq 1 -or $_.Enabled -eq $true -or [string]$_.Enabled -eq 'True'); defaultInboundAction=[string]$_.DefaultInboundAction; defaultOutboundAction=[string]$_.DefaultOutboundAction } }) } catch { $script:invErrors += @{ section='firewall'; message=$_.Exception.Message } }

  $tpm = $null
  try { $t = Get-Tpm -ErrorAction SilentlyContinue; if ($t) { $tpm = @{ present=$t.TpmPresent; ready=$t.TpmReady; enabled=$t.TpmEnabled; activated=$t.TpmActivated; specVersion=($t.SpecVersion -split ',')[0] } } } catch { $script:invErrors += @{ section='tpm'; message=$_.Exception.Message } }
  $secureBoot = $null
  try { $secureBoot = Confirm-SecureBootUEFI -ErrorAction Stop } catch { $secureBoot = $null }

  $localAdmins = @()
  try { $localAdmins = @(Get-LocalGroupMember -Group 'Administrators' -ErrorAction SilentlyContinue | Select-Object -First 30 | ForEach-Object { [pscustomobject]@{ name=$_.Name; objectClass=[string]$_.ObjectClass; principalSource=[string]$_.PrincipalSource } }) } catch { $script:invErrors += @{ section='local-admins'; message=$_.Exception.Message } }
  $localUsers = @()
  try { $localUsers = @(Get-LocalUser -ErrorAction SilentlyContinue | Select-Object -First 50 | ForEach-Object { [pscustomobject]@{ name=$_.Name; enabled=$_.Enabled; lastLogon=(Safe-DateStr $_.LastLogon); description=$_.Description } }) } catch { $script:invErrors += @{ section='local-users'; message=$_.Exception.Message } }

  $penTouch = $null
  try {
    if (-not ('AgentNative.WinMetrics' -as [type])) {
      Add-Type -MemberDefinition '[DllImport("user32.dll")] public static extern int GetSystemMetrics(int nIndex);' -Name 'WinMetrics' -Namespace 'AgentNative' | Out-Null
    }
    $dig = [AgentNative.WinMetrics]::GetSystemMetrics(0x5F)
    $penTouch = @{ digitizerFlags=$dig; pen=[bool]($dig -band 0x01); touch=[bool]($dig -band 0x02); ready=[bool]($dig -band 0x40) }
  } catch { $penTouch = $null; $script:invErrors += @{ section='pen-touch'; message=$_.Exception.Message } }

  $battery = $null
  try {
    $bat = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($bat) {
      $full = Get-CimInstance -Namespace root\wmi -ClassName BatteryFullChargedCapacity -ErrorAction SilentlyContinue | Select-Object -First 1
      $design = Get-CimInstance -Namespace root\wmi -ClassName BatteryStaticData -ErrorAction SilentlyContinue | Select-Object -First 1
      $battery = @{
        name=$bat.Name; status=$bat.BatteryStatus; chargePercent=$bat.EstimatedChargeRemaining
        designCapacityMwh=$design.DesignedCapacity; fullChargeCapacityMwh=$full.FullChargedCapacity
        healthPercent=$(if($design.DesignedCapacity -and $full.FullChargedCapacity){ [math]::Round(100*$full.FullChargedCapacity/$design.DesignedCapacity,1) } else { $null })
      }
    }
  } catch { $script:invErrors += @{ section='battery'; message=$_.Exception.Message } }

  $activation = $null
  try {
    $lic = Get-CimInstance -ClassName SoftwareLicensingProduct -Filter "PartialProductKey is not null and ApplicationID='55c92734-d682-4d71-983e-d6ec3f16059f'" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($lic) {
      $statusText = switch ([int]$lic.LicenseStatus) { 0 {'Unlicensed'} 1 {'Licensed'} 2 {'OOB grace'} 3 {'OOT grace'} 4 {'Non-genuine grace'} 5 {'Notification'} 6 {'Extended grace'} default {"Status $($lic.LicenseStatus)"} }
      $activation = @{ name=$lic.Name; licenseStatus=[int]$lic.LicenseStatus; status=$statusText; description=$lic.Description }
    }
  } catch { $script:invErrors += @{ section='activation'; message=$_.Exception.Message } }

  $profiles = @()
  try {
    $profiles = @(Get-CimInstance Win32_UserProfile -ErrorAction SilentlyContinue | Where-Object { -not $_.Special } | Select-Object -First 50 | ForEach-Object { [pscustomobject]@{ sid=$_.SID; localPath=$_.LocalPath; lastUseTime=(Safe-DateStr $_.LastUseTime); loaded=$_.Loaded } })
  } catch { $script:invErrors += @{ section='profiles'; message=$_.Exception.Message } }

  $bootMode = $null
  try {
    $pf = (Get-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control' -Name 'PEFirmwareType' -ErrorAction Stop).PEFirmwareType
    $bootMode = switch ([int]$pf) { 1 {'BIOS'} 2 {'UEFI'} default { $null } }
  } catch {
    $bootMode = if (Test-Path 'HKLM:\SYSTEM\CurrentControlSet\Control\SecureBoot') { 'UEFI' } elseif (Test-Path 'C:\Windows\Boot\EFI') { 'UEFI' } else { 'BIOS' }
  }

  $isVirtual = [bool]($cs.Model -match 'Virtual|VMware|VirtualBox|KVM|Hyper-V|QEMU' -or $cs.Manufacturer -match 'VMware|VirtualBox|innotek|QEMU|Xen|Parallels')

  $totalGb = $null; if ($cs.TotalPhysicalMemory) { $totalGb = [math]::Round(($cs.TotalPhysicalMemory/1GB),2) }
  $uptime = $null
  if ($os.LastBootUpTime) {
    try {
      $boot = $os.LastBootUpTime
      $bootDt = if ($boot -is [DateTime]) { $boot } else { [Management.ManagementDateTimeConverter]::ToDateTime([string]$boot) }
      $uptime = [int]((Get-Date) - $bootDt).TotalSeconds
    } catch { $uptime = $null }
  }

  [pscustomobject]@{
    agent = @{ version = $AgentVersion; collectedAt = (Get-Date).ToString('o') }
    identity = @{ hostname=$env:COMPUTERNAME; domain=$cs.Domain; currentUser=$env:USERNAME; loggedOnUser=$cs.UserName; serialNumber=$bios.SerialNumber; smbiosUuid=$product.UUID; domainRole=$cs.DomainRole; partOfDomain=$cs.PartOfDomain; workgroup=$cs.Workgroup }
    hardware = @{ manufacturer=$cs.Manufacturer; model=$cs.Model; systemType=$cs.SystemType; chassisType=[string]$chassis.ChassisTypes; assetTag=$(if (([string]$chassis.SMBIOSAssetTag).Trim() -match '^(no asset tag|default string|none|n/a|unknown)$') { $null } else { ([string]$chassis.SMBIOSAssetTag).Trim() }); bootMode=$bootMode; isVirtual=$isVirtual; totalPhysicalMemoryGb=$totalGb }
    bios = @{ manufacturer=$bios.Manufacturer; version=$bios.SMBIOSBIOSVersion; biosVersion=($bios.BIOSVersion -join '; '); serialNumber=$bios.SerialNumber; releaseDate=(Safe-DateStr $bios.ReleaseDate) }
    baseboard = @{ manufacturer=$baseboard.Manufacturer; product=$baseboard.Product; serialNumber=$baseboard.SerialNumber; version=$baseboard.Version }
    os = @{ name=$os.Caption; caption=$os.Caption; version=$os.Version; build=$os.BuildNumber; architecture=$os.OSArchitecture; installDate=(Safe-DateStr $os.InstallDate); lastBoot=(Safe-DateStr $os.LastBootUpTime); uptimeSeconds=$uptime; serialNumber=$os.SerialNumber; registeredUser=$os.RegisteredUser; organization=$os.Organization; timeZone=$tz.Caption }
    cpu = @{ name=$cpu.Name; manufacturer=$cpu.Manufacturer; cores=$cpu.NumberOfCores; logicalProcessors=$cpu.NumberOfLogicalProcessors; maxClockMhz=$cpu.MaxClockSpeed; socket=$cpu.SocketDesignation; virtualizationEnabled=$cpu.VirtualizationFirmwareEnabled; l2CacheKb=$cpu.L2CacheSize; l3CacheKb=$cpu.L3CacheSize }
    memory = @{ totalGb=$totalGb; installedGb=$(if(@($ramMods).Count){ [math]::Round((@($ramMods) | Measure-Object -Property capacityGb -Sum).Sum,2) } else { $null }); modules=@($ramMods); maxCapacityGb=$(if($ramArrays -and $ramArrays.MaxCapacity){ [math]::Round(($ramArrays.MaxCapacity/1MB),2) } else { $null }); slots=$ramArrays.MemoryDevices }
    disks = @($disks)
    volumes = @($vols)
    bitlocker = @($bitlocker)
    gpus = @($gpus)
    monitors = @($monitors)
    nics = @($nics)
    adapters = @($adapters)
    ports = @($ports + $usb)
    printers = @($printers)
    installedApps = @(Get-InstalledApps)
    hotfixes = @($hotfixes)
    security = @{ defender=$defender; antivirusProducts=@($avProducts); firewall=@($firewall); tpm=$tpm; secureBoot=$secureBoot; localAdmins=@($localAdmins); localUsers=@($localUsers) }
    activation = $activation
    profiles = @($profiles)
    monitorIdentities = @($monitorIdentities)
    battery = $battery
    penTouch = $penTouch
    errors = @($script:invErrors)
  }
}

function Invoke-AgentPost($url, $body, $deviceKey, $maxAttempts = 3) {
  $headers = @{ 'Content-Type' = 'application/json' }
  if ($deviceKey) { $headers['x-device-key'] = $deviceKey }
  $json = $body | ConvertTo-Json -Depth 30 -Compress
  for ($attempt = 1; $attempt -le $maxAttempts; $attempt++) {
    try {
      return Invoke-RestMethod -Method Post -Uri $url -Headers $headers -Body $json -TimeoutSec 60
    } catch {
      $code = Get-StatusCodeFromError $_
      if ($code -eq 400 -or $code -eq 401 -or $code -eq 409 -or $attempt -ge $maxAttempts) { throw }
      Write-AgentLog "POST $url failed (attempt $attempt/$maxAttempts): $($_.Exception.Message)" 'WARN'
      Start-Sleep -Seconds (5 * $attempt)
    }
  }
}

function Get-StatusCodeFromError($err) {
  try { if ($err.Exception.Response -and $err.Exception.Response.StatusCode) { return [int]$err.Exception.Response.StatusCode.value__ } } catch {}
  return $null
}

function Do-Enroll($cfg) {
  $inv = Get-Inventory
  $payload = @{
    enrollmentToken = $cfg.enrollmentToken
    device = @{
      hostname=$inv.identity.hostname; domain=$inv.identity.domain; serialNumber=$inv.identity.serialNumber; smbiosUuid=$inv.identity.smbiosUuid;
      manufacturer=$inv.hardware.manufacturer; model=$inv.hardware.model; osName=$inv.os.name; osVersion=$inv.os.version; architecture=$inv.os.architecture;
      agentVersion=$inv.agent.version; lastUser=$inv.identity.currentUser
    }
  }
  $res = Invoke-AgentPost -url "$($cfg.serverBase)/api/agent/enroll" -body $payload -deviceKey $null
  Set-Cfg $cfg 'deviceKey' $res.deviceKey
  Set-Cfg $cfg 'deviceId' $res.device.id
  Set-Cfg $cfg 'enrollmentToken' $null
  Set-Cfg $cfg 'heartbeatIntervalSeconds' $res.config.heartbeatIntervalSeconds
  Set-Cfg $cfg 'snapshotIntervalSeconds' $res.config.snapshotIntervalSeconds
  Write-Config $cfg
  return $cfg
}

function Send-Heartbeat($cfg) {
  $body = @{ hostname=$env:COMPUTERNAME; agentVersion=$AgentVersion; lastUser=$env:USERNAME }
  Invoke-AgentPost -url ("$($cfg.serverBase)/api/agent/heartbeat") -body $body -deviceKey $cfg.deviceKey | Out-Null
}

function Send-Snapshot($cfg) {
  $inv = Get-Inventory
  $body = @{ collectedAt=(Get-Date).ToString('o'); schemaVersion=1; inventory=$inv }
  Invoke-AgentPost -url ("$($cfg.serverBase)/api/agent/snapshot") -body $body -deviceKey $cfg.deviceKey | Out-Null
}

function Install-AgentTask($scriptPath, $serverBase) {
  $installDir = Join-Path $env:ProgramData 'AssetAgent'
  Ensure-Dir (Join-Path $installDir 'config.json')
  $dest = Join-Path $installDir 'asset-agent.ps1'
  Copy-Item -LiteralPath $scriptPath -Destination $dest -Force
  $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$dest`" -ServerUrl `"$serverBase`""
  $trigger = New-ScheduledTaskTrigger -AtStartup
  $principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  Register-ScheduledTask -TaskName 'AssetAgent' -Action $action -Trigger $trigger -Principal $principal -Force | Out-Null
  return $dest
}

if ($Uninstall) {
  Unregister-ScheduledTask -TaskName 'AssetAgent' -Confirm:$false -ErrorAction SilentlyContinue
  Remove-Item -LiteralPath (Join-Path $env:ProgramData 'AssetAgent') -Recurse -Force -ErrorAction SilentlyContinue
  Write-Host 'AssetAgent removed.'
  exit 0
}

$cfg = Read-Config
if (-not $cfg) { $cfg = [pscustomobject]@{} }
Set-Cfg $cfg 'serverBase' (Resolve-ServerBase -explicitEnrollUrl $EnrollUrl -explicitServerUrl $ServerUrl)
if ($EnrollmentToken) { Set-Cfg $cfg 'enrollmentToken' $EnrollmentToken }

Update-SelfIfNeeded -serverBase $cfg.serverBase -relaunch (-not ($Once -or $SnapshotOnly))

if (-not $cfg.deviceKey) {
  if (-not $cfg.enrollmentToken) { throw "Enrollment token required. Use the Install command from the Devices page." }
  try { $cfg = Do-Enroll $cfg } catch { throw "Enrollment failed ($($_.Exception.Message)). Download a fresh installer from the Devices page and run it as Administrator." }
  Write-Host "Enrolled device $($cfg.deviceId)"
}

$installedPath = Install-AgentTask -scriptPath $PSCommandPath -serverBase $cfg.serverBase
try {
  Send-Snapshot $cfg
} catch {
  $code = Get-StatusCodeFromError $_
  if ($code -eq 401 -and $cfg.enrollmentToken) {
    $oldKey = $cfg.deviceKey; $oldId = $cfg.deviceId
    Write-Host "Saved device key was rejected; trying the installer's enrollment token..."
    Set-Cfg $cfg 'deviceKey' $null
    Set-Cfg $cfg 'deviceId' $null
    try {
      $cfg = Do-Enroll $cfg
      Write-Host "Re-enrolled device $($cfg.deviceId)"
      Send-Snapshot $cfg
    } catch {
      Set-Cfg $cfg 'deviceKey' $oldKey
      Set-Cfg $cfg 'deviceId' $oldId
      Write-Config $cfg
      throw "Re-enrollment failed ($($_.Exception.Message)). Existing device credentials were kept. Download a fresh installer from the Devices page if this device was revoked."
    }
  } else { throw }
}
Write-Host "Asset Agent installed ($installedPath) and first snapshot sent. It will run automatically at startup."
Write-AgentLog "Agent $AgentVersion installed for $($cfg.deviceId) at $installedPath"
if ($SnapshotOnly -or $Once) { exit 0 }

$hb = if ($cfg.heartbeatIntervalSeconds) { [int]$cfg.heartbeatIntervalSeconds } else { 300 }
$snap = if ($cfg.snapshotIntervalSeconds) { [int]$cfg.snapshotIntervalSeconds } else { 86400 }
$lastSnap = Get-Date
while ($true) {
  Start-Sleep -Seconds $hb
  try { Send-Heartbeat $cfg } catch { Write-Warning "Heartbeat failed: $($_.Exception.Message)"; Write-AgentLog "Heartbeat failed: $($_.Exception.Message)" 'WARN' }
  if (((Get-Date) - $lastSnap).TotalSeconds -ge $snap) {
    Update-SelfIfNeeded -serverBase $cfg.serverBase -relaunch $true
    try { Send-Snapshot $cfg; $lastSnap = Get-Date; Write-AgentLog 'Scheduled snapshot sent' } catch { Write-Warning "Snapshot failed: $($_.Exception.Message)"; Write-AgentLog "Snapshot failed: $($_.Exception.Message)" 'ERROR' }
  }
}
