# Asset Agent

`asset-agent.ps1` is the Windows collector/agent. It collects identity (hostname/domain/user, serial, SMBIOS UUID, manufacturer/model), OS, CPU, RAM modules, disks/volumes, GPUs, NICs/IP/MAC, USB/serial ports, installed apps, and hotfixes.

## No-URL install (recommended)
1. In the app open **Devices** > Generate enrollment token > **Download installer (.cmd)**.
2. On the target Windows machine, right-click `Install-AssetAgent.cmd` > **Run as administrator**.
3. The installer downloads the agent from the server, enrolls the device, installs to `%ProgramData%\AssetAgent`, registers a SYSTEM startup task (`AssetAgent`), and sends the first snapshot. No URL/token typing.

## MSI (proper installer)
Source: `agent/installer/Product.wxs` (WiX v4). Build on a machine with WiX installed:
```powershell
dotnet tool install --global wix
wix build .\agent\installer\Product.wxs -o .\agent\installer\AssetAgent.msi
```
Install per device using the token from the Devices page:
```powershell
msiexec /i AssetAgent.msi SERVER_URL="https://your-server" ENROLL_TOKEN="<TOKEN_FROM_DEVICES_PAGE>"
```
Run as Administrator. Sign the MSI for production (`signtool`).

## Manual
```powershell
powershell -ExecutionPolicy Bypass -File .\agent\asset-agent.ps1 -ServerUrl "http://localhost:5000" -EnrollmentToken "<TOKEN>" -Once
```
Config/device key: `%ProgramData%\AssetAgent\config.json`. Uninstall: `asset-agent.ps1 -Uninstall` (as Admin).
