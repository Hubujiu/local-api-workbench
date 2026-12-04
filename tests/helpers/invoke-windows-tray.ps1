# Activate the actual Explorer notification icon in an interactive Windows session.
param([switch]$ListExisting, [string]$ExcludeIds = '')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient
$element = [System.Windows.Automation.AutomationElement]
$scope = [System.Windows.Automation.TreeScope]
$desktop = $element::RootElement
function Find-Class($root, $name) {
    $root.FindFirst($scope::Children, [System.Windows.Automation.PropertyCondition]::new($element::ClassNameProperty, $name))
}
function Find-Icon($root, $name) {
    if ($root) {
        $root.FindAll($scope::Descendants, [System.Windows.Automation.Condition]::TrueCondition) |
            Where-Object { $_.Current.Name.Trim() -ceq $name -and -not $_.Current.IsOffscreen }
    }
}
function Open-Icon($icon) {
    $icon.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
}
$bar = Find-Class $desktop 'Shell_TrayWnd'
if (-not $bar) { throw 'Explorer taskbar unavailable' }
$chevron = $null
$openedOverflow = $false
$excluded = $ExcludeIds.Split(',')
try {
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
        $icons = @(
            Find-Icon $bar 'Local API Workbench'
            foreach ($class in 'TopLevelWindowForOverflowXamlIsland', 'NotifyIconOverflowWindow') {
                Find-Icon (Find-Class $desktop $class) 'Local API Workbench'
            }
        )
        if ($ListExisting -and $attempt -ge 4) {
            $icons | ForEach-Object { $_.GetRuntimeId() -join '.' }
            return
        }
        $icons = @($icons | Where-Object { ($_.GetRuntimeId() -join '.') -notin $excluded })
        if (-not $ListExisting -and $icons.Count -gt 1) { throw 'Multiple new Workbench notification icons' }
        if (-not $ListExisting -and $icons.Count -eq 1) {
            Open-Icon $icons[0]
            return
        }
        $visiblePopup = @('TopLevelWindowForOverflowXamlIsland', 'NotifyIconOverflowWindow') |
            ForEach-Object { Find-Class $desktop $_ } | Where-Object { $_ -and -not $_.Current.IsOffscreen }
        if (-not $visiblePopup -and -not $openedOverflow -and $attempt -eq 2) {
            $chevron = @('显示隐藏的图标', 'Show hidden icons', 'Hidden icon menu') |
                ForEach-Object { Find-Icon $bar $_ } | Select-Object -First 1
            if ($chevron) {
                Open-Icon $chevron
                $openedOverflow = $true
            }
        }
        Start-Sleep -Milliseconds 150
    }
    throw 'Workbench icon unavailable in the Windows notification area'
} finally {
    if ($openedOverflow) {
        foreach ($class in 'TopLevelWindowForOverflowXamlIsland', 'NotifyIconOverflowWindow') {
            $popup = Find-Class $desktop $class
            if ($popup -and -not $popup.Current.IsOffscreen) {
                Open-Icon $chevron
                break
            }
        }
    }
}
