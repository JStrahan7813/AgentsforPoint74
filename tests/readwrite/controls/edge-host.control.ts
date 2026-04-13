import { execFile } from "node:child_process";

function runPowerShell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      (error) => {
        if (error) {
          reject(new Error(`Edge automation failed: ${error.message}`));
          return;
        }
        resolve();
      }
    );

    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
}

export async function openEdgeAndPrepareText(): Promise<void> {
  const ps = `
$title = 'ReadWrite Edge Validation'
$html = '<html><head><title>' + $title + '</title></head><body><h1>ReadWrite Edge Validation</h1><p>This text is used for Read and Write toolbar testing in Edge.</p></body></html>'
$url = 'data:text/html,' + [uri]::EscapeDataString($html)
Start-Process 'msedge.exe' $url | Out-Null
Start-Sleep -Seconds 2

$ws = New-Object -ComObject WScript.Shell
[void]$ws.AppActivate($title)
Start-Sleep -Milliseconds 400
Write-Output 'Edge opened with validation page.'
`;

  await runPowerShell(ps);
}

export async function selectTextInEdge(): Promise<void> {
  const ps = `
$title = 'ReadWrite Edge Validation'
$ws = New-Object -ComObject WScript.Shell
if(-not $ws.AppActivate($title)){ throw 'Could not activate Edge validation page.' }
Start-Sleep -Milliseconds 300
$ws.SendKeys('^a')
Start-Sleep -Milliseconds 300
Write-Output 'Selected text in Edge.'
`;

  await runPowerShell(ps);
}

export async function verifyEdgeOutcome(actionName: string): Promise<void> {
  if (actionName !== "Settings") {
    return;
  }

  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$deadline = (Get-Date).AddSeconds(30)
$found = $false

while((Get-Date) -lt $deadline -and -not $found){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.Name -match '(?i)settings' -and (-not $el.Current.IsOffscreen)){
        $found = $true
        break
      }
    } catch {}
  }
  if(-not $found){ Start-Sleep -Milliseconds 300 }
}

if(-not $found){ throw 'Settings outcome was not observed for Edge scenario.' }
Write-Output 'Edge scenario: settings outcome verified.'
`;

  await runPowerShell(ps);
}
