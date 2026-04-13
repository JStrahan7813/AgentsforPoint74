import { execFile } from "node:child_process";

type HostApp = "word" | "chrome" | "edge";

function runPowerShell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      (error) => {
        if (error) {
          reject(new Error(`Sign-out helper failed: ${error.message}`));
          return;
        }
        resolve();
      }
    );

    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
}

export async function signOutReadWriteAndCloseHost(hostApp: HostApp): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetForegroundWindow(System.IntPtr hWnd);
"@

function Find-UiElement {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [ScriptBlock]$Predicate,
    [int]$TimeoutSec = 10,
    [int]$PollMs = 300
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    try {
      $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
      foreach($el in $all){ if(& $Predicate $el){ return $el } }
    } catch {}
    Start-Sleep -Milliseconds $PollMs
  }
  return $null
}

function Invoke-UiElement {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke(); return $true
  }

  # Fallback for text/menu items that do not expose invoke patterns.
  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1 -and (-not $Element.Current.IsOffscreen)){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

function Wait-ElementGone {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [ScriptBlock]$Predicate,
    [int]$TimeoutSec = 8,
    [int]$PollMs = 250
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $found = Find-UiElement -Root $Root -Predicate $Predicate -TimeoutSec 1 -PollMs $PollMs
    if(-not $found){ return $true }
    Start-Sleep -Milliseconds $PollMs
  }

  return $false
}

function Click-Point {
  param([int]$X, [int]$Y)

  $LEFTDOWN = 0x0002
  $LEFTUP = 0x0004

  [Win32.NativeMethods]::SetCursorPos($X, $Y) | Out-Null
  Start-Sleep -Milliseconds 80
  [Win32.NativeMethods]::mouse_event($LEFTDOWN, 0, 0, 0, [UIntPtr]::Zero)
  [Win32.NativeMethods]::mouse_event($LEFTUP, 0, 0, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 120
}

function Click-BoundsCenter {
  param([string]$Bounds)

  $parts = $Bounds.Split(',') | ForEach-Object { [int]($_.Trim()) }
  if($parts.Count -ne 4){ return $false }

  $l = $parts[0]; $t = $parts[1]; $r = $parts[2]; $b = $parts[3]
  $x = [int](($l + $r) / 2)
  $y = [int](($t + $b) / 2)

  Click-Point -X $x -Y $y
  return $true
}

function Get-ReadWriteRoot {
  $rwProc = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match 'ReadAndWrite|ReadAndWrite12|ReadAndWriteBroker|ReadAndWriteService' -and $_.MainWindowHandle -ne 0
  } | Select-Object -First 1

  if(-not $rwProc){ return $null }

  try {
    return [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$rwProc.MainWindowHandle)
  } catch {
    return $null
  }
}

function Focus-ReadWriteWindow {
  $rwProc = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match 'ReadAndWrite|ReadAndWrite12|ReadAndWriteBroker|ReadAndWriteService' -and $_.MainWindowHandle -ne 0
  } | Select-Object -First 1

  if(-not $rwProc){ return $false }

  try {
    [void][Win32.NativeMethods]::SetForegroundWindow([IntPtr]$rwProc.MainWindowHandle)
  } catch {}

  try {
    $ws = New-Object -ComObject WScript.Shell
    [void]$ws.AppActivate($rwProc.Id)
  } catch {}

  Start-Sleep -Milliseconds 350
  return $true
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$appHost = '${hostApp}'

# Host-specific close path first.
if($appHost -eq 'word'){
  $wordApp = $null
  try {
    $wordApp = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
  } catch {
    $wordApp = $null
  }

  if($wordApp){
    try {
      # Disable prompts and force no-save close to avoid Save Changes popup entirely.
      $wordApp.DisplayAlerts = 0
      foreach($doc in @($wordApp.Documents)){
        try {
          $doc.Saved = $true
          $doc.Close(0)
        } catch {}
      }
      $wordApp.Quit(0)
    } catch {}
  } else {
    $targets = Get-Process WINWORD -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 }
    foreach($p in $targets){
      try {
        [void]$p.CloseMainWindow()
        Start-Sleep -Milliseconds 450
      } catch {}
    }
  }

  $wordDeadline = (Get-Date).AddSeconds(12)
  while((Get-Date) -lt $wordDeadline){
    $stillRunning = Get-Process WINWORD -ErrorAction SilentlyContinue
    if(-not $stillRunning){ break }
    Start-Sleep -Milliseconds 250
  }

  # Final fallback to prevent teardown hangs if Word is still alive.
  $stillRunning = Get-Process WINWORD -ErrorAction SilentlyContinue
  if($stillRunning){
    try {
      $stillRunning | Stop-Process -Force -ErrorAction SilentlyContinue
    } catch {}
  }
} elseif($appHost -eq 'chrome'){
  $targets = Get-Process chrome -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '(?i)ReadWrite Chrome Validation|Sign In - Read.?&?Write|auth\.texthelp\.com'
  }
  foreach($p in $targets){
    try {
      [void]$p.CloseMainWindow()
      Start-Sleep -Milliseconds 350
    } catch {}
  }
} else {
  $targets = Get-Process msedge -ErrorAction SilentlyContinue | Where-Object {
    $_.MainWindowHandle -ne 0 -and $_.MainWindowTitle -match '(?i)ReadWrite Edge Validation|Sign In - Read.?&?Write|auth\.texthelp\.com'
  }
  foreach($p in $targets){
    try {
      [void]$p.CloseMainWindow()
      Start-Sleep -Milliseconds 350
    } catch {}
  }
}

# Shared toolbar sign-out path.
$toolbarRoot = Get-ReadWriteRoot
if(-not $toolbarRoot){ $toolbarRoot = $root }
[void](Focus-ReadWriteWindow)

$step1 = 'not started'
$step2 = 'not started'
$step3 = 'not started'
$step4 = 'not started'
$step5 = 'not started'
$step6 = 'not started'

$menuBtn = Find-UiElement -Root $toolbarRoot -TimeoutSec 8 -Predicate {
  param($el)
  $aid = $el.Current.AutomationId
  $type = $el.Current.ControlType.ProgrammaticName
  ($aid -eq 'SettingsButton') -and ($type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text') -and $el.Current.IsEnabled -and (-not $el.Current.IsOffscreen)
}
if($menuBtn){
  [void](Invoke-UiElement -Element $menuBtn)
  $step1 = 'ok - menu clicked'
  # Added settle time so About is present before step 2 starts.
  Start-Sleep -Milliseconds 1100
} else {
  $step1 = 'no action - menu not found'
}

$aboutBtn = Find-UiElement -Root $toolbarRoot -TimeoutSec 8 -Predicate {
  param($el)
  $name = $el.Current.Name
  $type = $el.Current.ControlType.ProgrammaticName
  ($name -match '(?i)^\s*about\s*$') -and ($type -eq 'ControlType.Text') -and $el.Current.IsEnabled -and (-not $el.Current.IsOffscreen)
}
if($aboutBtn){
  [void](Invoke-UiElement -Element $aboutBtn)
  $step2 = 'ok - about clicked'
  Start-Sleep -Milliseconds 900
} else {
  $step2 = 'no action - about not found'
}

# Wait for About surface/sign-out area to appear, then click Sign Out.
[void](Focus-ReadWriteWindow)
$signOutBtn = Find-UiElement -Root $toolbarRoot -TimeoutSec 20 -Predicate {
  param($el)
  $name = $el.Current.Name
  $type = $el.Current.ControlType.ProgrammaticName
  ($name -match '(?i)^\s*sign\s*out\s*$') -and ($type -eq 'ControlType.Button')
}
if($signOutBtn){
  [void](Invoke-UiElement -Element $signOutBtn)
  Start-Sleep -Milliseconds 900

  $signOutGone = Wait-ElementGone -Root $toolbarRoot -TimeoutSec 4 -Predicate {
    param($el)
    $name = $el.Current.Name
    $type = $el.Current.ControlType.ProgrammaticName
    ($name -match '(?i)^\s*sign\s*out\s*$') -and ($type -eq 'ControlType.Button')
  }

  if($signOutGone){
    $step3 = 'ok - sign out clicked (element path)'
  } else {
    # Accessibility Insights fallback:
    # ClickablePoint {X=1341,Y=377}, BoundingRectangle [l=1274,t=353,r=1408,b=401]
    Click-Point -X 1341 -Y 377
    Start-Sleep -Milliseconds 900
    $signOutGoneAfterPoint = Wait-ElementGone -Root $toolbarRoot -TimeoutSec 4 -Predicate {
      param($el)
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      ($name -match '(?i)^\s*sign\s*out\s*$') -and ($type -eq 'ControlType.Button')
    }

    if($signOutGoneAfterPoint){
      $step3 = 'ok - sign out clicked (clickable point fallback)'
    } else {
      $step3 = 'no action - sign out remained visible after both clicks'
    }
  }
} else {
  Click-Point -X 1341 -Y 377
  Start-Sleep -Milliseconds 700

  $signOutGoneAfterPoint = Wait-ElementGone -Root $toolbarRoot -TimeoutSec 4 -Predicate {
    param($el)
    $name = $el.Current.Name
    $type = $el.Current.ControlType.ProgrammaticName
    ($name -match '(?i)^\s*sign\s*out\s*$') -and ($type -eq 'ControlType.Button')
  }

  if($signOutGoneAfterPoint){
    $step3 = 'ok - sign out clicked (point-only path)'
  } else {
    $step3 = 'no action - sign out not found and point click had no effect'
  }
}

# Wait for top-right Show Read&Write icon to appear after sign-out.
$showIcon = Find-UiElement -Root $toolbarRoot -TimeoutSec 12 -Predicate {
  param($el)
  $name = $el.Current.Name
  $aid = $el.Current.AutomationId
  (($aid -and $aid -match '(?i)show.*read.*write|UnknownUserShowButton') -or ($name -and $name -match '(?i)^\s*show\s*read\s*&?\s*write\s*$')) -and $el.Current.IsEnabled -and (-not $el.Current.IsOffscreen)
}

if($showIcon){
  $step4 = 'ok - show icon appeared'
} else {
  $step4 = 'no action - show icon not found'
}

# Only click X; do nothing else if X cannot be located.
$closeBtn = $null
if($showIcon){
  $iconRect = $showIcon.Current.BoundingRectangle
  $all = $toolbarRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      if(-not ($type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text')){ continue }
      if(-not ($name -match '(?i)^\s*x\s*$|^\s*close\s*$|hide\s*read.?&?write|close\s*read.?&?write' -or $aid -match '(?i)close|hide')){ continue }
      if(-not $el.Current.IsEnabled -or $el.Current.IsOffscreen){ continue }

      $rect = $el.Current.BoundingRectangle
      $dx = [Math]::Abs($rect.Left - $iconRect.Left)
      $dy = [Math]::Abs($rect.Top - $iconRect.Top)
      if($dx -le 450 -and $dy -le 220){
        $closeBtn = $el
        break
      }
    } catch {}
  }
}

if($closeBtn){
  [void](Invoke-UiElement -Element $closeBtn)
  Start-Sleep -Milliseconds 500
  $step5 = 'ok - close X clicked'
  $step6 = 'ok - toolbar close sequence complete'
  Write-Output 'Toolbar close X clicked.'
} else {
  $step5 = 'no action - close X not found'
  $step6 = 'stopped - no further action by design'
  Write-Output 'Show icon and/or close X not found after sign-out. No further action taken.'
}

Write-Output ('Teardown step 1 (menu): ' + $step1)
Write-Output ('Teardown step 2 (about): ' + $step2)
Write-Output ('Teardown step 3 (sign out): ' + $step3)
Write-Output ('Teardown step 4 (wait show icon): ' + $step4)
Write-Output ('Teardown step 5 (close X): ' + $step5)
Write-Output ('Teardown step 6 (end state): ' + $step6)
Write-Output ('Sign-out helper finished for host=' + $appHost)
`;

  await runPowerShell(ps);
}
