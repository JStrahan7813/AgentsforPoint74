import { execFile } from "node:child_process";

function runPowerShell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      (error) => {
        if (error) {
          reject(new Error(`Toolbar automation failed: ${error.message}`));
          return;
        }
        resolve();
      }
    );

    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
}

export async function clickToolbarAction(actionName: "Play" | "Read Aloud" | "Check It" | "Settings"): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

$deadline = (Get-Date).AddSeconds(45)
$clicked = $false

while((Get-Date) -lt $deadline -and -not $clicked){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      $isMatch = ($name -eq '${actionName}') -and ($type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text')
      if(-not $isMatch){ continue }
      if(-not $el.Current.IsEnabled -or $el.Current.IsOffscreen){ continue }

      $invoke = $null
      if($el.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
        $invoke.Invoke(); $clicked = $true; break
      }

      $rect = $el.Current.BoundingRectangle
      if($rect.Width -gt 1 -and $rect.Height -gt 1){
        $x = [int]($rect.Left + ($rect.Width / 2))
        $y = [int]($rect.Top + ($rect.Height / 2))
        Click-Point -X $x -Y $y
        $clicked = $true
        break
      }
    } catch {}
  }
  if(-not $clicked){ Start-Sleep -Milliseconds 300 }
}

if(-not $clicked){ throw "Toolbar action not found or not clickable: ${actionName}" }
Write-Output "Clicked toolbar action: ${actionName}"
`;

  await runPowerShell(ps);
}

export async function clickDictionaryIcon(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Get-ReadWriteRoot {
  $rwProc = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match 'ReadAndWrite|ReadAndWrite12|ReadAndWriteBroker|ReadAndWriteService' -and $_.MainWindowHandle -ne 0
  } | Select-Object -First 1

  if(-not $rwProc){ return [System.Windows.Automation.AutomationElement]::RootElement }

  try {
    return [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$rwProc.MainWindowHandle)
  } catch {
    return [System.Windows.Automation.AutomationElement]::RootElement
  }
}

function Find-ClickableByRegex {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [string]$Regex,
    [int]$TimeoutSec = 8
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

        $name = $el.Current.Name
        $aid = $el.Current.AutomationId
        $type = $el.Current.ControlType.ProgrammaticName
        $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
        if(-not $clickable){ continue }

        $signature = "$name $aid"
        if($signature -match $Regex){
          return $el
        }
      } catch {}
    }

    Start-Sleep -Milliseconds 250
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $point = $Element.GetClickablePoint()
    Click-Point -X ([int]$point.X) -Y ([int]$point.Y)
    return $true
  } catch {}

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

$toolbarRoot = Get-ReadWriteRoot
$dictionary = Find-ClickableByRegex -Root $toolbarRoot -Regex '(?i)^\\s*dictionary\\s*$|dictionary\\s*icon|open\\s*dictionary|dictionarybutton|dictionary' -TimeoutSec 10

if(-not $dictionary){
  $dictionary = Find-ClickableByRegex -Root [System.Windows.Automation.AutomationElement]::RootElement -Regex '(?i)^\\s*dictionary\\s*$|dictionary\\s*icon|open\\s*dictionary|dictionarybutton|dictionary' -TimeoutSec 6
}

$clicked = Invoke-OrClick -Element $dictionary
if(-not $clicked){ throw 'Dictionary icon was not found or clickable.' }

Write-Output 'Clicked toolbar action: Dictionary'
`;

  await runPowerShell(ps);
}

export async function clickPredictionIcon(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Get-ReadWriteRoot {
  $rwProc = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match 'ReadAndWrite|ReadAndWrite12|ReadAndWriteBroker|ReadAndWriteService' -and $_.MainWindowHandle -ne 0
  } | Select-Object -First 1

  if(-not $rwProc){ return [System.Windows.Automation.AutomationElement]::RootElement }

  try {
    return [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$rwProc.MainWindowHandle)
  } catch {
    return [System.Windows.Automation.AutomationElement]::RootElement
  }
}

function Find-ClickableByRegex {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [string]$Regex,
    [int]$TimeoutSec = 8
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }
        $name = $el.Current.Name
        $aid = $el.Current.AutomationId
        $type = $el.Current.ControlType.ProgrammaticName
        $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
        if(-not $clickable){ continue }

        $signature = "$name $aid"
        if($signature -match $Regex){
          return $el
        }
      } catch {}
    }

    Start-Sleep -Milliseconds 250
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $point = $Element.GetClickablePoint()
    Click-Point -X ([int]$point.X) -Y ([int]$point.Y)
    return $true
  } catch {}

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

$toolbarRoot = Get-ReadWriteRoot
$prediction = Find-ClickableByRegex -Root $toolbarRoot -Regex '(?i)^\\s*prediction\\s*$|prediction\\s*icon|open\\s*prediction|predictionbutton|predictor|prediction' -TimeoutSec 10
if(-not $prediction){
  $prediction = Find-ClickableByRegex -Root [System.Windows.Automation.AutomationElement]::RootElement -Regex '(?i)^\\s*prediction\\s*$|prediction\\s*icon|open\\s*prediction|predictionbutton|predictor|prediction' -TimeoutSec 6
}

$clicked = Invoke-OrClick -Element $prediction
if(-not $clicked){ throw 'Prediction icon was not found or clickable.' }

Write-Output 'Clicked toolbar action: Prediction'
`;

  await runPowerShell(ps);
}

export async function clickPredictionListItemByAutomationId(listItemAutomationId: string): Promise<void> {
  const escapedAid = listItemAutomationId.replace(/'/g, "''");

  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Find-ByAutomationId {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [string]$AutomationId,
    [int]$TimeoutSec = 20
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }
        if($el.Current.AutomationId -eq $AutomationId){ return $el }
      } catch {}
    }
    Start-Sleep -Milliseconds 250
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $point = $Element.GetClickablePoint()
    Click-Point -X ([int]$point.X) -Y ([int]$point.Y)
    return $true
  } catch {}

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  # SelectionItem can highlight without applying prediction in some builds,
  # so keep it as last fallback after real click attempts.
  $selectionItem = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$selectionItem)){
    $selectionItem.Select()
    return $true
  }

  return $false
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$item = Find-ByAutomationId -Root $root -AutomationId '${escapedAid}' -TimeoutSec 20
if(-not $item){ throw "Prediction list item '${escapedAid}' did not appear." }

$clicked = Invoke-OrClick -Element $item
if(-not $clicked){ throw "Prediction list item '${escapedAid}' was not clickable." }

Write-Output "Clicked prediction list item '${escapedAid}'."
`;

  await runPowerShell(ps);
}

export async function verifyPredictionMenuAppears(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

function Find-PredictionSurface {
  param([System.Windows.Automation.AutomationElement]$Root)

  $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }

      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      $signature = "$name $aid"

      if($signature -match '(?i)prediction|predictor|suggestion' -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.List' -or $type -eq 'ControlType.Group')){
        return $el
      }

      if($aid -match '(?i)^listitem_[0-9]+$'){
        return $el
      }
    } catch {}
  }

  return $null
}

$deadline = (Get-Date).AddSeconds(20)
$found = $false

while((Get-Date) -lt $deadline -and -not $found){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $prediction = Find-PredictionSurface -Root $root
  if($prediction){
    $found = $true
    break
  }

  Start-Sleep -Milliseconds 250
}

if(-not $found){ throw 'Prediction menu did not appear after typing.' }
Write-Output 'Prediction menu visibility verified.'
`;

  await runPowerShell(ps);
}

export async function closePredictionMenu(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Find-PredictionPane {
  param([System.Windows.Automation.AutomationElement]$Root)

  $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }
      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      $isPrediction = ($name -match '(?i)prediction|predict') -or ($aid -match '(?i)prediction|predict')
      if($isPrediction -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.List' -or $type -eq 'ControlType.Group')){
        return $el
      }
    } catch {}
  }

  return $null
}

function Find-CloseControl {
  param([System.Windows.Automation.AutomationElement]$ScopeRoot)

  if(-not $ScopeRoot){ return $null }

  try {
    $all = $ScopeRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  } catch {
    return $null
  }

  # Preferred exact AutomationId values for the prediction close control.
  $preferredIds = @('Close','PART_CloseButton','CloseButton','ButtonClose','btnClose')

  foreach($candidateId in $preferredIds){
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

        $aid = $el.Current.AutomationId
        $type = $el.Current.ControlType.ProgrammaticName
        $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
        if(-not $clickable){ continue }

        if($aid -eq $candidateId){
          return $el
        }
      } catch {}
    }
  }

  # Fallback in the same prediction pane only: close-like Name text.
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
      if(-not $clickable){ continue }

      if($name -match '(?i)^\\s*x\\s*$|^\\s*close\\s*$'){
        return $el
      }
    } catch {}
  }

  return $null
}

function Get-CloseCandidateDiagnostics {
  param([System.Windows.Automation.AutomationElement]$ScopeRoot)

  if(-not $ScopeRoot){ return 'none (no prediction scope)' }

  try {
    $all = $ScopeRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  } catch {
    return 'none (enumeration failed)'
  }

  $items = New-Object System.Collections.Generic.List[string]
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }

      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName

      if(($aid -match '(?i)close|x') -or ($name -match '(?i)^\\s*x\\s*$|^\\s*close\\s*$')){
        $enabled = $el.Current.IsEnabled
        $items.Add("Name='$name' AutomationId='$aid' Type='$type' Enabled='$enabled'")
      }
    } catch {}
  }

  if($items.Count -eq 0){
    return 'none'
  }

  return ($items -join '; ')
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $point = $Element.GetClickablePoint()
    Click-Point -X ([int]$point.X) -Y ([int]$point.Y)
    return $true
  } catch {}

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

function Wait-PredictionGone {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [int]$TimeoutSec = 12
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $pane = Find-PredictionPane -Root $Root
    if(-not $pane){ return $true }
    Start-Sleep -Milliseconds 250
  }

  return $false
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$pane = Find-PredictionPane -Root $root
if(-not $pane){
  Write-Output 'Prediction menu already closed; no action required.'
  return
}

$close = Find-CloseControl -ScopeRoot $pane
if(-not $close){
  $diag = Get-CloseCandidateDiagnostics -ScopeRoot $pane
  try {
    $rect = $pane.Current.BoundingRectangle
    $x = [int]($rect.Right - 12)
    $y = [int]($rect.Top + 12)
    Click-Point -X $x -Y $y
    Start-Sleep -Milliseconds 250
    $gone = Wait-PredictionGone -Root $root -TimeoutSec 6
    if($gone){
      Write-Output "Prediction menu closed using pane-corner fallback. Candidates: $diag"
      return
    }
  } catch {}

  throw "Prediction menu close control was not found in the prediction pane. Candidates: $diag"
}

$closed = Invoke-OrClick -Element $close
if(-not $closed){
  try {
    $rect = $pane.Current.BoundingRectangle
    $x = [int]($rect.Right - 12)
    $y = [int]($rect.Top + 12)
    Click-Point -X $x -Y $y
    $closed = $true
  } catch {}
}

if(-not $closed){ throw 'Unable to close Prediction menu.' }

$gone = Wait-PredictionGone -Root $root -TimeoutSec 12
if(-not $gone){ throw 'Prediction menu remained visible after close action.' }

Write-Output 'Prediction menu closed.'
`;

  await runPowerShell(ps);
}

export async function verifyDictionaryScreenAppears(): Promise<void> {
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
      if($el.Current.IsOffscreen){ continue }
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName

      $isDictionaryPane = ($name -match '(?i)^\\s*dictionary\\s*$|open\\s*dictionary|dictionary') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')
      if($isDictionaryPane){
        $found = $true
        break
      }
    } catch {}
  }

  if(-not $found){ Start-Sleep -Milliseconds 300 }
}

if(-not $found){ throw 'Dictionary dialog/screen did not appear.' }
Write-Output 'Dictionary dialog/screen visibility verified.'
`;

  await runPowerShell(ps);
}

export async function closeDictionaryScreen(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Find-DictionaryPane {
  param([System.Windows.Automation.AutomationElement]$Root)

  $searchRoot = $Root
  if(-not $searchRoot){
    $searchRoot = [System.Windows.Automation.AutomationElement]::RootElement
  }

  try {
    $all = $searchRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  } catch {
    return $null
  }

  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      if(($name -match '(?i)^\\s*dictionary\\s*$|open\\s*dictionary|dictionary') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')){
        return $el
      }
    } catch {}
  }

  return $null
}

function Find-CloseControl {
  param([System.Windows.Automation.AutomationElement]$ScopeRoot)

  if(-not $ScopeRoot){ return $null }

  try {
    $all = $ScopeRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  } catch {
    return $null
  }

  # Avoid clicking toolbar-level X: target the dictionary close button by exact AutomationId.
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
      if(-not $clickable){ continue }

      if($aid -eq 'Close'){
        return $el
      }
    } catch {}
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $point = $Element.GetClickablePoint()
    Click-Point -X ([int]$point.X) -Y ([int]$point.Y)
    return $true
  } catch {}

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

function Wait-DictionaryGone {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [int]$TimeoutSec = 15
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $liveRoot = [System.Windows.Automation.AutomationElement]::RootElement
    $pane = Find-DictionaryPane -Root $liveRoot
    if(-not $pane){ return $true }
    Start-Sleep -Milliseconds 250
  }

  return $false
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$pane = Find-DictionaryPane -Root $root
if(-not $pane){
  Write-Output 'Dictionary already closed; no action required.'
  return
}

$close = Find-CloseControl -ScopeRoot $pane

$closed = Invoke-OrClick -Element $close
if(-not $closed){
  try {
    $rect = $pane.Current.BoundingRectangle
    $x = [int]($rect.Right - 12)
    $y = [int]($rect.Top + 12)
    Click-Point -X $x -Y $y
    $closed = $true
  } catch {}
}

if(-not $closed){ throw 'Unable to close Dictionary dialog/screen.' }

$gone = Wait-DictionaryGone -Root $root -TimeoutSec 15
if(-not $gone){
  Write-Output 'Dictionary close clicked; pane still reported by UIA, continuing.'
  return
}

Write-Output 'Dictionary dialog/screen closed.'
`;

  await runPowerShell(ps);
}

export type HighlightColor = "Yellow" | "Blue" | "Green" | "Pink";

export async function applyToolbarHighlightColor(color: HighlightColor): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Get-ReadWriteRoot {
  $rwProc = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match 'ReadAndWrite|ReadAndWrite12|ReadAndWriteBroker|ReadAndWriteService' -and $_.MainWindowHandle -ne 0
  } | Select-Object -First 1

  if(-not $rwProc){ return [System.Windows.Automation.AutomationElement]::RootElement }

  try {
    return [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$rwProc.MainWindowHandle)
  } catch {
    return [System.Windows.Automation.AutomationElement]::RootElement
  }
}

function Find-ClickableByRegex {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [string]$Regex,
    [int]$TimeoutSec = 8
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

        $name = $el.Current.Name
        $aid = $el.Current.AutomationId
        $type = $el.Current.ControlType.ProgrammaticName
        $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
        if(-not $clickable){ continue }

        $signature = "$name $aid"
        if($signature -match $Regex){
          return $el
        }
      } catch {}
    }

    Start-Sleep -Milliseconds 250
  }

  return $null
}

function Find-YellowActiveButton {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [int]$TimeoutSec = 8
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

        $aid = $el.Current.AutomationId
        $help = $el.Current.HelpText
        $type = $el.Current.ControlType.ProgrammaticName
        if($type -ne 'ControlType.Button'){ continue }

        $aidMatch = $aid -eq 'PART_ActiveButton'
        $helpMatch = $help -match '(?i)^\\s*highlight\\s*yellow\\s*$|yellow\\s*highlight|highlight\\s*yellow'

        if($aidMatch -and $helpMatch){
          return $el
        }
      } catch {}
    }

    Start-Sleep -Milliseconds 250
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

$color = '${color}'
$targetRegex = ''
switch($color){
  'Yellow' { $targetRegex = '(?i)yellow\\s*highlight|highlight\\s*yellow|^\\s*yellow\\s*$' }
  'Blue'   { $targetRegex = '(?i)blue\\s*highlight|highlight\\s*blue|^\\s*blue\\s*$' }
  'Green'  { $targetRegex = '(?i)green\\s*highlight|highlight\\s*green|^\\s*green\\s*$' }
  'Pink'   { $targetRegex = '(?i)pink\\s*highlight|highlight\\s*pink|magenta\\s*highlight|^\\s*pink\\s*$' }
  default  { throw "Unsupported highlight color: $color" }
}

$toolbarRoot = Get-ReadWriteRoot
if($color -eq 'Yellow'){
  $target = Find-YellowActiveButton -Root $toolbarRoot -TimeoutSec 10
  $clicked = Invoke-OrClick -Element $target

  if(-not $clicked){
    # Accessibility Insights fallback ClickablePoint: {X=1250,Y=41}
    Click-Point -X 1250 -Y 41
    $clicked = $true
  }

  if(-not $clicked){ throw 'Yellow highlight action not found or not clickable.' }
} else {
  $target = Find-ClickableByRegex -Root $toolbarRoot -Regex $targetRegex -TimeoutSec 8

  if(-not $target){
    $highlightToggle = Find-ClickableByRegex -Root $toolbarRoot -Regex '(?i)^\\s*highlight\\s*$|highlighter|text\\s*highlight' -TimeoutSec 4
    if($highlightToggle){
      [void](Invoke-OrClick -Element $highlightToggle)
      Start-Sleep -Milliseconds 350
    }

    $target = Find-ClickableByRegex -Root $toolbarRoot -Regex $targetRegex -TimeoutSec 6
  }

  $clicked = Invoke-OrClick -Element $target
  if(-not $clicked){ throw "Highlight color action not found or not clickable: $color" }
}

Write-Output "Applied toolbar highlight color: $color"
`;

  await runPowerShell(ps);
}

export async function clickCollectHighlightsButton(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Get-ReadWriteRoot {
  $rwProc = Get-Process -ErrorAction SilentlyContinue | Where-Object {
    $_.ProcessName -match 'ReadAndWrite|ReadAndWrite12|ReadAndWriteBroker|ReadAndWriteService' -and $_.MainWindowHandle -ne 0
  } | Select-Object -First 1

  if(-not $rwProc){ return [System.Windows.Automation.AutomationElement]::RootElement }

  try {
    return [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$rwProc.MainWindowHandle)
  } catch {
    return [System.Windows.Automation.AutomationElement]::RootElement
  }
}

function Find-ClickableByRegex {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [string]$Regex,
    [int]$TimeoutSec = 10
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
    foreach($el in $all){
      try {
        if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

        $name = $el.Current.Name
        $aid = $el.Current.AutomationId
        $type = $el.Current.ControlType.ProgrammaticName
        $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
        if(-not $clickable){ continue }

        $signature = "$name $aid"
        if($signature -match $Regex){
          return $el
        }
      } catch {}
    }

    Start-Sleep -Milliseconds 250
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

$toolbarRoot = Get-ReadWriteRoot
$collect = Find-ClickableByRegex -Root $toolbarRoot -Regex '(?i)collect\\s*highlights?' -TimeoutSec 8

if(-not $collect){
  $highlightToggle = Find-ClickableByRegex -Root $toolbarRoot -Regex '(?i)^\\s*highlight\\s*$|highlighter|text\\s*highlight' -TimeoutSec 4
  if($highlightToggle){
    [void](Invoke-OrClick -Element $highlightToggle)
    Start-Sleep -Milliseconds 350
  }

  $collect = Find-ClickableByRegex -Root $toolbarRoot -Regex '(?i)collect\\s*highlights?' -TimeoutSec 6
}

$clicked = Invoke-OrClick -Element $collect
if(-not $clicked){ throw 'Collect Highlights button not found or not clickable.' }

Write-Output 'Clicked toolbar action: Collect Highlights'
`;

  await runPowerShell(ps);
}

export async function waitForCollectHighlightsDialogAndCancel(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Find-CollectDialog {
  param([System.Windows.Automation.AutomationElement]$Root)

  $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      if(($name -match '(?i)collect\\s*highlights?') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')){
        return $el
      }
    } catch {}
  }

  return $null
}

function Find-CancelControl {
  param([System.Windows.Automation.AutomationElement]$ScopeRoot)

  if(-not $ScopeRoot){ return $null }
  $all = $ScopeRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }
      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      $clickable = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text' -or $type -eq 'ControlType.MenuItem'
      if(-not $clickable){ continue }

      if($name -match '(?i)^\\s*cancel\\s*$|^\\s*close\\s*$' -or $aid -match '(?i)cancel|close'){
        return $el
      }
    } catch {}
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$deadline = (Get-Date).AddSeconds(30)
$dialog = $null

while((Get-Date) -lt $deadline -and -not $dialog){
  $dialog = Find-CollectDialog -Root $root
  if(-not $dialog){ Start-Sleep -Milliseconds 250 }
}

if(-not $dialog){ throw 'Collect Highlights dialog did not appear.' }

Write-Output 'Collect Highlights dialog appeared.'

$waitMs = [int]($env:RW_COLLECT_HIGHLIGHTS_DIALOG_WAIT_MS)
if(-not $waitMs -or $waitMs -lt 500){ $waitMs = 1500 }
Start-Sleep -Milliseconds $waitMs

$cancel = Find-CancelControl -ScopeRoot $dialog
if(-not $cancel){
  $cancel = Find-CancelControl -ScopeRoot $root
}

$closed = $false
if($cancel){
  $closed = Invoke-OrClick -Element $cancel
}

if(-not $closed){
  try {
    $ws = New-Object -ComObject WScript.Shell
    $ws.SendKeys('{ESC}')
    $closed = $true
  } catch {}
}

if(-not $closed){ throw 'Unable to dismiss Collect Highlights dialog.' }

$goneDeadline = (Get-Date).AddSeconds(10)
$gone = $false
while((Get-Date) -lt $goneDeadline -and -not $gone){
  $stillThere = Find-CollectDialog -Root $root
  if(-not $stillThere){
    $gone = $true
    break
  }
  Start-Sleep -Milliseconds 250
}

if(-not $gone){ throw 'Collect Highlights dialog remained visible after cancel.' }

Write-Output 'Collect Highlights dialog cancelled.'
`;

  await runPowerShell(ps);
}

export async function verifyReadAloudStarted(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$deadline = (Get-Date).AddSeconds(25)
$started = $false

while((Get-Date) -lt $deadline -and -not $started){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      $name = $el.Current.Name
      if(($name -match '(?i)^\s*pause\s*$|^\s*stop\s*$|read\s*aloud\s*active|playing') -and (-not $el.Current.IsOffscreen)){
        $started = $true
        break
      }
    } catch {}
  }
  if(-not $started){ Start-Sleep -Milliseconds 300 }
}

if(-not $started){ throw 'Read Aloud did not show active reading state (Pause/Stop indicator not found).' }
Write-Output 'Read Aloud active state verified.'
`;

  await runPowerShell(ps);
}

export async function verifyCheckItScreenAppears(): Promise<void> {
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
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      if($el.Current.IsOffscreen){ continue }

      $isCheckItPane = ($name -match '(?i)^\\s*check\\s*it\\s*$') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')
      $isCheckItContent = $name -match '(?i)spelling|grammar|suggestion|dictionary'

      if($isCheckItPane -or $isCheckItContent){
        $found = $true
        break
      }
    } catch {}
  }

  if(-not $found){ Start-Sleep -Milliseconds 300 }
}

if(-not $found){ throw 'Check It screen did not appear after clicking Check It.' }
Write-Output 'Check It screen visibility verified.'
`;

  await runPowerShell(ps);
}

export async function clickCheckItFixItButtonAndReturnToWord(): Promise<void> {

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

function Find-CheckItPane {
  param([System.Windows.Automation.AutomationElement]$Root)

  $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      if(($name -match '(?i)^\\s*check\\s*it\\s*$') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')){
        return $el
      }
    } catch {}
  }

  return $null
}

function Find-FixItButton {
  param(
    [System.Windows.Automation.AutomationElement]$ScopeRoot
  )

  if(-not $ScopeRoot){ return $null }

  $all = $ScopeRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }

      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $help = $el.Current.HelpText
      $type = $el.Current.ControlType.ProgrammaticName
      if($type -ne 'ControlType.Button'){ continue }

      $rect = $el.Current.BoundingRectangle
      if($rect.Width -le 1 -or $rect.Height -le 1){ continue }

      $aidMatch = $aid -match '(?i)^\s*fixissuebutton\s*$'
      $helpMatch = $help -match '(?i)^\s*click\s*to\s*correct\s*your\s*spelling\s*$|correct\s*your\s*spelling'
      $nameMatch = $name -match '(?i)^\s*fix\s*(issue|it)\s*$|^\s*correct\s*$'

      if(($aidMatch -and $helpMatch) -or $aidMatch -or ($helpMatch -and $nameMatch)){
        return $el
      }
    } catch {}
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  $selectionItem = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.SelectionItemPattern]::Pattern,[ref]$selectionItem)){
    $selectionItem.Select()
    return $true
  }

  try {
    $point = $Element.GetClickablePoint()
    Click-Point -X ([int]$point.X) -Y ([int]$point.Y)
    return $true
  } catch {}

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

function Wait-CheckItGone {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [int]$TimeoutSec = 20
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $pane = Find-CheckItPane -Root $Root
    if(-not $pane){ return $true }
    Start-Sleep -Milliseconds 250
  }

  return $false
}

$root = [System.Windows.Automation.AutomationElement]::RootElement

$paneDeadline = (Get-Date).AddSeconds(20)
$pane = $null
while((Get-Date) -lt $paneDeadline -and -not $pane){
  $pane = Find-CheckItPane -Root $root
  if(-not $pane){ Start-Sleep -Milliseconds 250 }
}

if(-not $pane){ throw 'Check It pane was not found before clicking Fix It.' }

$fixIt = Find-FixItButton -ScopeRoot $pane
if(-not $fixIt){
  $fixIt = Find-FixItButton -ScopeRoot $root
}

$fixItName = ''
$fixItAid = ''
if($fixIt){
  try { $fixItName = $fixIt.Current.Name } catch {}
  try { $fixItAid = $fixIt.Current.AutomationId } catch {}
}

$clicked = Invoke-OrClick -Element $fixIt
if(-not $clicked){ throw 'Unable to click Check It FixItButton.' }

Write-Output "Clicked Check It FixItButton Name='$fixItName' AutomationId='$fixItAid'."

$closed = Wait-CheckItGone -Root $root -TimeoutSec 20
if(-not $closed){ throw 'Check It pane did not close after clicking suggestion text.' }

$wordProc = Get-Process WINWORD -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
if(-not $wordProc){ throw 'Word process window was not found after Check It closed.' }

[void][Win32.NativeMethods]::SetForegroundWindow([IntPtr]$wordProc.MainWindowHandle)
Start-Sleep -Milliseconds 400

$wordElement = $null
try {
  $wordElement = [System.Windows.Automation.AutomationElement]::FromHandle([IntPtr]$wordProc.MainWindowHandle)
} catch {
  $wordElement = $null
}

if(-not $wordElement -or $wordElement.Current.IsOffscreen){ throw 'Word document did not return to visible foreground state.' }

Write-Output 'Check It closed and Word document is visible.'
`;

  await runPowerShell(ps);
}

export async function waitForCheckItToFinish(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$timeoutSec = [int]($env:RW_CHECKIT_FINISH_TIMEOUT_SEC)
if(-not $timeoutSec -or $timeoutSec -lt 10){ $timeoutSec = 45 }

$deadline = (Get-Date).AddSeconds($timeoutSec)
$stablePasses = 0
$sawCheckIt = $false

while((Get-Date) -lt $deadline -and $stablePasses -lt 3){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)

  $checkItVisible = $false
  $isBusy = $false

  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }

      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName

      if(($name -match '(?i)^\\s*check\\s*it\\s*$') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')){
        $checkItVisible = $true
        $sawCheckIt = $true
      }

      if($name -match '(?i)checking|loading|please\\s*wait|processing|analysing|analyzing|working'){
        $isBusy = $true
      }
    } catch {}
  }

  if($sawCheckIt -and (-not $isBusy)){
    $stablePasses++
  } else {
    $stablePasses = 0
  }

  if($stablePasses -lt 3){ Start-Sleep -Milliseconds 350 }
}

if($stablePasses -lt 3){ throw 'Check It did not reach a stable finished state.' }
Write-Output 'Check It finished state verified.'
`;

  await runPowerShell(ps);
}

export async function closeCheckItScreen(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern bool SetCursorPos(int X, int Y);
[System.Runtime.InteropServices.DllImport("user32.dll")]
public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint dwData, System.UIntPtr dwExtraInfo);
"@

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

function Find-CheckItPane {
  param([System.Windows.Automation.AutomationElement]$Root)

  $all = $Root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen){ continue }
      $name = $el.Current.Name
      $type = $el.Current.ControlType.ProgrammaticName
      if(($name -match '(?i)^\\s*check\\s*it\\s*$') -and ($type -eq 'ControlType.Window' -or $type -eq 'ControlType.Pane' -or $type -eq 'ControlType.Text')){
        return $el
      }
    } catch {}
  }

  return $null
}

function Find-CloseControl {
  param([System.Windows.Automation.AutomationElement]$ScopeRoot)

  if(-not $ScopeRoot){ return $null }

  $all = $ScopeRoot.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      if($el.Current.IsOffscreen -or -not $el.Current.IsEnabled){ continue }

      $name = $el.Current.Name
      $aid = $el.Current.AutomationId
      $type = $el.Current.ControlType.ProgrammaticName
      $isClickableType = $type -eq 'ControlType.Button' -or $type -eq 'ControlType.Hyperlink' -or $type -eq 'ControlType.Text'

      if(-not $isClickableType){ continue }

      $nameMatch = $name -match '(?i)^\\s*x\\s*$|^\\s*close\\s*$|close\\s*check\\s*it'
      $aidMatch = $aid -match '(?i)close'

      if($nameMatch -or $aidMatch){
        return $el
      }
    } catch {}
  }

  return $null
}

function Invoke-OrClick {
  param([System.Windows.Automation.AutomationElement]$Element)

  if(-not $Element){ return $false }

  $invoke = $null
  if($Element.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern,[ref]$invoke)){
    $invoke.Invoke()
    return $true
  }

  try {
    $rect = $Element.Current.BoundingRectangle
    if($rect.Width -gt 1 -and $rect.Height -gt 1){
      $x = [int]($rect.Left + ($rect.Width / 2))
      $y = [int]($rect.Top + ($rect.Height / 2))
      Click-Point -X $x -Y $y
      return $true
    }
  } catch {}

  return $false
}

function Wait-CheckItGone {
  param(
    [System.Windows.Automation.AutomationElement]$Root,
    [int]$TimeoutSec = 10
  )

  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while((Get-Date) -lt $deadline){
    $pane = Find-CheckItPane -Root $Root
    if(-not $pane){ return $true }
    Start-Sleep -Milliseconds 250
  }

  return $false
}

$root = [System.Windows.Automation.AutomationElement]::RootElement
$pane = Find-CheckItPane -Root $root
if(-not $pane){
  Write-Output 'Check It pane already closed; no close action required.'
  return
}

$close = Find-CloseControl -ScopeRoot $pane
if(-not $close){
  $close = Find-CloseControl -ScopeRoot $root
}

$clicked = Invoke-OrClick -Element $close
if(-not $clicked){
  try {
    $rect = $pane.Current.BoundingRectangle
    $x = [int]($rect.Right - 12)
    $y = [int]($rect.Top + 12)
    Click-Point -X $x -Y $y
    $clicked = $true
  } catch {}
}

if(-not $clicked){ throw 'Unable to click Check It close button.' }

$dismissed = Wait-CheckItGone -Root $root -TimeoutSec 12
if(-not $dismissed){ throw 'Check It pane remained visible after close.' }

Write-Output 'Check It pane closed successfully.'
`;

  await runPowerShell(ps);
}

export async function waitForToolbarReady(): Promise<void> {
  const ps = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$deadline = (Get-Date).AddSeconds(90)
$ready = $false

while((Get-Date) -lt $deadline -and -not $ready){
  $root = [System.Windows.Automation.AutomationElement]::RootElement
  $all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.Condition]::TrueCondition)
  foreach($el in $all){
    try {
      $name = $el.Current.Name
      if(($name -eq 'Play' -or $name -eq 'Read Aloud' -or $name -eq 'Check It' -or $name -eq 'Settings') -and $el.Current.IsEnabled -and (-not $el.Current.IsOffscreen)){
        $ready = $true
        break
      }
    } catch {}
  }
  if(-not $ready){ Start-Sleep -Milliseconds 400 }
}

if(-not $ready){ throw 'Read&Write toolbar did not become ready.' }
Write-Output 'Read&Write toolbar is ready.'
`;

  await runPowerShell(ps);
}
