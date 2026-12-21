import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../..');
const buildScript = path.resolve(repoRoot, 'agent/installer/build-msi.ps1');

function run(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { windowsHide: true, ...opts });
    let out = '';
    p.stdout.on('data', (d) => { out += d.toString(); });
    p.stderr.on('data', (d) => { out += d.toString(); });
    p.on('error', reject);
    p.on('close', (code) => code === 0 ? resolve(out) : reject(new Error(out.slice(-1200) || `${cmd} failed (${code})`)));
  });
}

export async function buildPersonalizedMsi({ serverUrl, enrollToken, outName }) {
  await fs.access(buildScript);
  const outDir = path.resolve(repoRoot, 'server/.tmp-msi');
  await fs.mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, outName);

  await new Promise((resolve, reject) => {
    const ps = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', buildScript, '-ServerUrl', serverUrl, '-EnrollToken', enrollToken, '-OutFile', outFile], {
      cwd: repoRoot,
      windowsHide: true,
    });
    let err = '';
    ps.stderr.on('data', (d) => { err += d.toString(); });
    ps.stdout.on('data', (d) => { err += d.toString(); });
    ps.on('error', reject);
    ps.on('close', (code) => {
      if (code === 0) return resolve();
      const msg = err || `MSI build failed (${code})`;
      if (/Application Control policy has blocked|0x800711C7/i.test(msg)) {
        const e = new Error('WiX is installed but blocked by Windows Application Control on this host. Ask IT to allow WiX (dotnet tool "wix"), or build the MSI on an allowed build machine/CI and place it for download.');
        e.code = 'WIX_BLOCKED';
        return reject(e);
      }
      if (/WiX not installed|not recognized as the name of a cmdlet|Cannot find a tool/i.test(msg)) {
        const e = new Error('WiX not installed. Install .NET SDK + `dotnet tool install --global wix` on the server host, then restart the API.');
        e.code = 'WIX_MISSING';
        return reject(e);
      }
      reject(new Error(msg.slice(-1000)));
    });
  });

  return outFile;
}

export async function buildPersonalizedExe({ serverUrl, enrollToken, outName }) {
  const csc = 'C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe';
  await fs.access(csc);
  const outDir = path.resolve(repoRoot, 'server/.tmp-msi');
  await fs.mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, outName);
  const srcFile = path.join(outDir, `${outName}.cs`);
  const safeServer = String(serverUrl).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const safeToken = String(enrollToken).replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  const source = `using System; using System.Diagnostics; using System.IO; using System.Security.Principal;
class I {
 static bool IsAdmin(){ try { var id=WindowsIdentity.GetCurrent(); return new WindowsPrincipal(id).IsInRole(WindowsBuiltInRole.Administrator);} catch { return false; } }
 static int Run(string f,string a,out string output){ output=""; try{ var p=new Process(); p.StartInfo=new ProcessStartInfo(f,a){UseShellExecute=false,CreateNoWindow=true,RedirectStandardOutput=true,RedirectStandardError=true}; p.Start(); output=p.StandardOutput.ReadToEnd()+p.StandardError.ReadToEnd(); p.WaitForExit(); return p.ExitCode;} catch(Exception e){ output=e.Message; return 1; } }
 static void Main(){
  string server="${safeServer}"; string token="${safeToken}";
  if(!IsAdmin()){ try{ Process.Start(new ProcessStartInfo(Environment.GetCommandLineArgs()[0]){Verb="runas",UseShellExecute=true}); } catch { Console.WriteLine("Administrator access required."); Console.ReadLine(); } return; }
  string dest=Path.Combine(Path.GetTempPath(),"asset-agent.ps1");
  Console.WriteLine("Downloading Asset Agent...");
  string o1; int r1=Run("powershell.exe","-NoProfile -ExecutionPolicy Bypass -Command \\\"Invoke-WebRequest -Uri '"+server+"/api/agent/download/agent.ps1' -OutFile '"+dest+"' -UseBasicParsing\\\"", out o1);
  if(r1!=0){ Console.WriteLine("Download failed. Check server: "+server); Console.WriteLine(o1); Console.WriteLine("Press Enter to exit."); Console.ReadLine(); return; }
  Console.WriteLine("Installing Asset Agent...");
  string o2; int r2=Run("powershell.exe","-NoProfile -ExecutionPolicy Bypass -File \\\""+dest+"\\\" -ServerUrl \\\""+server+"\\\" -EnrollmentToken \\\""+token+"\\\" -Once", out o2);
  Console.WriteLine(o2);
  if(r2==0) Console.WriteLine("Done. This device is now enrolled and will report to AssetFlow.");
  else { Console.WriteLine("Install failed (code "+r2+"). Run as Administrator and check connectivity to: "+server); }
  Console.WriteLine("Press Enter to exit."); Console.ReadLine();
 }
}`;
  await fs.writeFile(srcFile, source, 'utf8');
  try {
    await run(csc, ['/nologo', '/target:exe', `/out:${outFile}`, srcFile]);
  } finally {
    await fs.unlink(srcFile).catch(() => {});
  }
  return outFile;
}
