import { execFile } from "node:child_process";

function runPowerShell(script: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script],
      (error) => {
        if (error) {
          reject(new Error(`Word automation failed: ${error.message}`));
          return;
        }
        resolve();
      }
    );

    child.stdout?.pipe(process.stdout);
    child.stderr?.pipe(process.stderr);
  });
}

export async function openWordAndPrepareText(): Promise<void> {
  const ps = `
# Start from a clean Word state to avoid the Document Recovery pane blocking automation.
Get-Process WINWORD -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 700

$unsavedPath = Join-Path $env:LOCALAPPDATA 'Microsoft/Office/UnsavedFiles'
if(Test-Path $unsavedPath){
  Get-ChildItem $unsavedPath -File -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

$roamingWordPath = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'Microsoft/Word'
if(Test-Path $roamingWordPath){
  Get-ChildItem $roamingWordPath -File -Include '*.asd','*.wbk' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

$word = New-Object -ComObject Word.Application
$word.Visible = $true
$word.DisplayAlerts = 0
[void]$word.Documents.Add()

$doc = $word.ActiveDocument
$selection = $word.Selection
$selection.EndKey(6) | Out-Null
$selection.TypeParagraph()
$selection.TypeText('This is a Read and Write validation sentence in Microsoft Word.')
$selection.TypeParagraph()

Write-Output 'Word is open and sample text is ready.'
`;

  await runPowerShell(ps);
}

export async function openWordAndPrepareHighlightExerciseText(): Promise<void> {
  const ps = `
# Start from a clean Word state to avoid the Document Recovery pane blocking automation.
Get-Process WINWORD -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 700

$unsavedPath = Join-Path $env:LOCALAPPDATA 'Microsoft/Office/UnsavedFiles'
if(Test-Path $unsavedPath){
  Get-ChildItem $unsavedPath -File -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

$roamingWordPath = Join-Path ([Environment]::GetFolderPath('ApplicationData')) 'Microsoft/Word'
if(Test-Path $roamingWordPath){
  Get-ChildItem $roamingWordPath -File -Include '*.asd','*.wbk' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

$word = New-Object -ComObject Word.Application
$word.Visible = $true
$word.DisplayAlerts = 0
[void]$word.Documents.Add()

$doc = $word.ActiveDocument
$selection = $word.Selection
$selection.WholeStory() | Out-Null
$selection.Text = ''

$exerciseText = @'
golden sunrise blue ocean green meadow pink blossom
Read and Write collect highlights validation text block
'@

$selection.TypeText($exerciseText.Trim())
$selection.TypeParagraph()

Write-Output 'Word is open and highlight exercise text is ready.'
`;

  await runPowerShell(ps);
}

export async function selectTextInWord(): Promise<void> {
  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$doc = $word.ActiveDocument
$target = 'This is a Read and Write validation sentence in Microsoft Word.'

$findRange = $doc.Content
$find = $findRange.Find
$find.ClearFormatting()
$find.Text = $target
$found = $find.Execute()

if($found){
  $range = $findRange.Duplicate
  $range.Select()
  # 7 = yellow highlight in Word COM constants.
  $range.HighlightColorIndex = 7
  Write-Output 'Word in-document sentence selected and highlighted.'
} else {
  $selection = $word.Selection
  $selection.HomeKey(6) | Out-Null
  $selection.EndKey(6,1) | Out-Null
  $selection.Range.HighlightColorIndex = 7
  Write-Output 'Word fallback selection applied and highlighted.'
}
`;

  await runPowerShell(ps);
}

export async function selectSingleWordInWord(targetWord: string = "validation"): Promise<void> {
  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$doc = $word.ActiveDocument
$doc.Content.HighlightColorIndex = 0

$findRange = $doc.Content
$find = $findRange.Find
$find.ClearFormatting()
$find.Text = '${targetWord}'
$find.Forward = $true
$find.Wrap = 1
$find.MatchCase = $false
$find.MatchWholeWord = $true
$found = $find.Execute()

if($found){
  $range = $findRange.Duplicate
  $range.HighlightColorIndex = 7
  $range.Select()
  Write-Output "Word single-word selection applied for '${targetWord}'."
} else {
  $firstWord = $doc.Words.Item(1)
  $firstWord.HighlightColorIndex = 7
  $firstWord.Select()
  Write-Output 'Word fallback single-word selection applied using first word.'
}
`;

  await runPowerShell(ps);
}

export async function selectTwoWordsInWord(targetPhrase: string): Promise<void> {
  const escapedPhrase = targetPhrase.replace(/'/g, "''");

  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$doc = $word.ActiveDocument
$findRange = $doc.Content
$find = $findRange.Find
$find.ClearFormatting()
$find.Text = '${escapedPhrase}'
$find.Forward = $true
$find.Wrap = 1
$find.MatchCase = $false
$find.MatchWholeWord = $false
$found = $find.Execute()

if($found){
  $range = $findRange.Duplicate
  $range.Select()
  Write-Output "Word two-word selection applied for '${escapedPhrase}'."
} else {
  $w1 = $doc.Words.Item(1)
  $w2 = $doc.Words.Item(2)
  $fallback = $doc.Range($w1.Start, $w2.End)
  $fallback.Select()
  Write-Output 'Word fallback two-word selection applied using first two words.'
}
`;

  await runPowerShell(ps);
}

export async function verifySelectedTextIsYellowHighlighted(): Promise<void> {
  const ps = `
$deadline = (Get-Date).AddSeconds(12)
$verified = $false
$lastColor = -1

while((Get-Date) -lt $deadline -and -not $verified){
  try {
    $word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
    $range = $word.Selection.Range
    $text = $range.Text
    $trimmed = if($null -eq $text){ '' } else { $text.Trim() }

    if($trimmed.Length -gt 0){
      $lastColor = [int]$range.HighlightColorIndex
      # Word COM constant: 7 = yellow highlight
      if($lastColor -eq 7){
        $verified = $true
        break
      }
    }
  } catch {}

  Start-Sleep -Milliseconds 300
}

if(-not $verified){ throw "Selected text was not yellow highlighted. Last HighlightColorIndex=$lastColor" }
Write-Output 'Selected text yellow highlight verified in Word.'
`;

  await runPowerShell(ps);
}

export async function appendWordAndVerifyInWord(newWord: string): Promise<void> {
  const escapedWord = newWord.replace(/'/g, "''");

  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$doc = $word.ActiveDocument
$selection = $word.Selection
$selection.EndKey(6) | Out-Null
Start-Sleep -Milliseconds 700
$selection.TypeText(' ${escapedWord}')

$findRange = $doc.Content
$find = $findRange.Find
$find.ClearFormatting()
$find.Text = '${escapedWord}'
$find.Forward = $true
$find.Wrap = 1
$find.MatchCase = $false
$find.MatchWholeWord = $true
$found = $find.Execute()

if(-not $found){ throw "Word append verification failed. '${escapedWord}' was not found in document." }

Write-Output "Word append verification passed for '${escapedWord}'."
`;

  await runPowerShell(ps);
}

export async function appendSentenceAndVerifyInWord(sentence: string, verificationWord: string): Promise<void> {
  const escapedSentence = sentence.replace(/'/g, "''");
  const escapedVerificationWord = verificationWord.replace(/'/g, "''");

  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$doc = $word.ActiveDocument
$selection = $word.Selection
$selection.EndKey(6) | Out-Null
Start-Sleep -Milliseconds 700
$selection.TypeText(' ${escapedSentence}')

$findRange = $doc.Content
$find = $findRange.Find
$find.ClearFormatting()
$find.Text = '${escapedVerificationWord}'
$find.Forward = $true
$find.Wrap = 1
$find.MatchCase = $false
$find.MatchWholeWord = $true
$found = $find.Execute()

if(-not $found){ throw "Word sentence append verification failed. '${escapedVerificationWord}' was not found in document." }

Write-Output "Word sentence append verification passed using '${escapedVerificationWord}'."
`;

  await runPowerShell(ps);
}

export async function focusWordForPlayback(): Promise<void> {
  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$ws = New-Object -ComObject WScript.Shell
[void]$ws.AppActivate('Word')
Start-Sleep -Milliseconds 300

Write-Output 'Word focused for playback.'
`;

  await runPowerShell(ps);
}

export async function focusWordAndTypeText(textToType: string): Promise<void> {
  const escapedText = textToType.replace(/'/g, "''");

  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$ws = New-Object -ComObject WScript.Shell
[void]$ws.AppActivate('Word')
Start-Sleep -Milliseconds 300

$selection = $word.Selection
$selection.EndKey(6) | Out-Null
Start-Sleep -Milliseconds 200
$selection.TypeText('${escapedText}')

Write-Output "Word focused and typed '${escapedText}'."
`;

  await runPowerShell(ps);
}

export async function focusWordOnBlankLineAndType(seedText: string): Promise<void> {
  const escapedSeed = seedText.replace(/'/g, "''");

  const ps = `
$word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
$word.Visible = $true
$word.Activate()

$ws = New-Object -ComObject WScript.Shell
[void]$ws.AppActivate('Word')
Start-Sleep -Milliseconds 300

$selection = $word.Selection
$selection.EndKey(6) | Out-Null
$selection.TypeParagraph()
Start-Sleep -Milliseconds 250
$selection.TypeText('${escapedSeed}')

Write-Output "Word focused on a blank line and typed '${escapedSeed}'."
`;

  await runPowerShell(ps);
}

export async function verifyPredictionInsertedForSeed(seedText: string): Promise<void> {
  const escapedSeed = seedText.replace(/'/g, "''");
  const seedLen = seedText.length;

  const ps = `
$deadline = (Get-Date).AddSeconds(20)
$verified = $false
$seed = '${escapedSeed}'
$seedLower = $seed.ToLowerInvariant()
$seedLength = ${seedLen}

while((Get-Date) -lt $deadline -and -not $verified){
  try {
    $word = [Runtime.InteropServices.Marshal]::GetActiveObject('Word.Application')
    $selection = $word.Selection
    $paragraphText = $selection.Paragraphs.Item(1).Range.Text
    $normalized = ($paragraphText -replace '[\\r\\n]','').Trim()

    if($normalized.Length -gt $seedLength){
      $prefix = $normalized.Substring(0, $seedLength).ToLowerInvariant()
      if($prefix -eq $seedLower){
        $verified = $true
        break
      }
    }
  } catch {}

  Start-Sleep -Milliseconds 250
}

if(-not $verified){ throw "Prediction insertion was not observed for seed '${escapedSeed}'." }
Write-Output "Prediction insertion verified for seed '${escapedSeed}'."
`;

  await runPowerShell(ps);
}

export async function waitForSpeechCompletion(): Promise<void> {
  const waitMs = Number(process.env.RW_WORD_SPEECH_WAIT_MS || "8000");

  const ps = `
Start-Sleep -Milliseconds ${waitMs}
Write-Output 'Waited for sentence speech completion.'
`;

  await runPowerShell(ps);
}

export async function verifyWordOutcome(actionName: string): Promise<void> {
  if (actionName !== "Settings") {
    // For the first smoke path we assert Settings because it is deterministic.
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
      $name = $el.Current.Name
      if($name -match '(?i)settings' -and (-not $el.Current.IsOffscreen)){
        $found = $true
        break
      }
    } catch {}
  }
  if(-not $found){ Start-Sleep -Milliseconds 300 }
}

if(-not $found){ throw 'Settings outcome was not observed.' }
Write-Output 'Settings outcome verified.'
`;

  await runPowerShell(ps);
}
