# Run with pwsh. A owns content edits. B records only its review decision.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidateSet('A','B')][string]$Role,
    [Parameter(Mandatory)][ValidateRange(1,64)][int]$Batch,
    [Parameter(Mandatory)][ValidateSet('start','write','ready','status','return','pass')][string]$Action,
    [string]$Candidate,
    [string]$ExpectedHash,
    [string]$Seal,
    [ValidateRange(1,6)][int]$Line,
    [ValidateSet('當下處境','爻意','今日行動')][string]$Sentence
)
$ErrorActionPreference = 'Stop'
$gitDir = git rev-parse --path-format=absolute --git-common-dir
if ($LASTEXITCODE -ne 0) { throw '請在專案內執行。' }
$dir = Join-Path $gitDir 'asura-batches'
[IO.Directory]::CreateDirectory($dir) | Out-Null
$stateFile = Join-Path $dir "$Batch.json"
function Read-State {
    if (Test-Path -LiteralPath $stateFile) {
        return Get-Content -LiteralPath $stateFile -Raw -Encoding utf8 | ConvertFrom-Json
    }
}
if ($Action -eq 'status') { Read-State; return }
if (($Role -eq 'B') -ne ($Action -in 'pass','return')) { throw '角色不符。' }
# Keep the lock file. Its open handle, not its existence, owns the lock.
$handle = [IO.File]::Open((Join-Path $dir 'writer.lock'), 'OpenOrCreate','ReadWrite','None')
try {
    $state = Read-State
    $before = $state.phase
    $root = git rev-parse --show-toplevel
    $registry = Join-Path $root 'docs/技能戰鬥檔案/鬼魅阿修羅/易經現代解卦話術.json'
    $stamp = $null
    $newSeal = $null
    if ($Action -in 'pass','return') {
        if ($before -ne 'review' -or !$Seal -or $Seal -cne $state.seal) { throw '驗收章已失效。' }
    }
    switch ($Action) {
        'start' {
            if ($before) { throw "批次已有狀態：$before" }
            $phase = 'writing'
        }
        'write' {
            if ($before -notin 'writing','returned') { throw '目前不能寫入。' }
            if (!$ExpectedHash -or (Get-FileHash $registry).Hash -ne $ExpectedHash) { throw '底稿版本不同，請重新讀取。' }
            if (!$Candidate) { throw '缺候選檔。' }
            $argsForEdit = @($registry,$Candidate,$Batch)
            if ($before -eq 'returned') { $argsForEdit += @($state.line,$state.sentence) }
            node (Join-Path $PSScriptRoot 'asura-batch-edit.cjs') @argsForEdit
            if (!$?) { throw '候選檔未通過範圍核對。' }
            if ($before -eq 'writing') { return }
            $phase = 'repaired'
        }
        'ready' {
            if ($before -notin 'writing','repaired') { throw '目前不能交驗。' }
            $entries = (Get-Content -LiteralPath $registry -Raw -Encoding utf8 | ConvertFrom-Json -AsHashtable).entries
            foreach ($n in 1..6) { if (!$entries.Contains("$Batch-$n")) { throw "缺第 $n 爻。" } }
            $stamp = [DateTimeOffset]::UtcNow.ToString('o')
            $newSeal = [guid]::NewGuid().ToString()
            $phase = 'review'
        }
        'return' {
            if ($before -ne 'review' -or !$Line -or [string]::IsNullOrWhiteSpace($Sentence)) { throw '退件須指定驗收批次、爻位與句子。' }
            $phase = 'returned'
        }
        'pass' {
            if ($before -ne 'review') { throw '只有交驗後才能通過。' }
            $phase = 'passed'
        }
    }
    $json = @{batch=$Batch;phase=$phase;line=$Line;sentence=$Sentence;sealedAt=$stamp;seal=$newSeal} | ConvertTo-Json
    $temp = Join-Path $dir ([IO.Path]::GetRandomFileName())
    try {
        [IO.File]::WriteAllText($temp,$json)
        [IO.File]::Move($temp,$stateFile,$true)
    } finally { if ([IO.File]::Exists($temp)) { [IO.File]::Delete($temp) } }
    $phase
} finally { $handle.Dispose() }
