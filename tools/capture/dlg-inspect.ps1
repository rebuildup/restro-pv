# Dump the text and buttons of the visible dialog of a given process.
#
#   powershell -ExecutionPolicy Bypass -File tools/capture/dlg-inspect.ps1 <pid>
#
# The AE start-up crash prompt and the plugin panel are different dialog
# classes; this prints the whole tree so the caller can pick the button
# to click instead of guessing a pixel offset.
param([int]$ProcId = 0)

Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

$root = [System.Windows.Automation.AutomationElement]::RootElement
$wins = $root.FindAll(
  [System.Windows.Automation.TreeScope]::Children,
  [System.Windows.Automation.Condition]::TrueCondition)

foreach ($w in $wins) {
  $pid0 = 0
  try { $pid0 = $w.Current.ProcessId } catch { continue }
  if ($ProcId -ne 0 -and $pid0 -ne $ProcId) { continue }
  $rect = $w.Current.BoundingRectangle
  if ($rect.Width -le 0) { continue }
  "WINDOW pid=$pid0 name='$($w.Current.Name)' cls='$($w.Current.ClassName)' rect=$rect"
  $kids = $w.FindAll(
    [System.Windows.Automation.TreeScope]::Descendants,
    [System.Windows.Automation.Condition]::TrueCondition)
  foreach ($k in $kids) {
    $t = $k.Current.ControlType.ProgrammaticName
    $n = $k.Current.Name
    $r = $k.Current.BoundingRectangle
    if ($t -match "Button|Text|Edit" -and ($n -or $t -match "Text")) {
      "   $t name='$n' rect=$r"
    }
  }
}
