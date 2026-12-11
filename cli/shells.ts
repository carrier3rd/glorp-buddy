// The shell hooks: a few lines for your shell profile that append one line to glorp's event log as each command
// starts (`start<TAB>pid<TAB>command`) and ends (`end<TAB>pid<TAB>exit`). They are plain shell, never start Node, and
// swallow every error, so a missing or locked log can't break your prompt. `glorp hook <shell>` prints them.

export const SHELLS = ['powershell', 'bash', 'zsh', 'fish'] as const
export type Shell = (typeof SHELLS)[number]

const sq = (s: string) => `'${s.replace(/'/g, `'\\''`)}'` // POSIX single quotes
const psq = (s: string) => `'${s.replace(/'/g, "''")}'` // PowerShell single quotes

export const hookFor = (shell: Shell, log: string): string => {
  const posix = log.replace(/\\/g, '/')
  const dir = posix.replace(/\/[^/]*$/, '')
  switch (shell) {
    // PowerShell has no preexec: the Enter key handler (PSReadLine) logs the line as it's accepted, and a wrapper
    // round your prompt function logs how it ended ($? first, before anything else can change it)
    case 'powershell':
      return `# glorp terminal buddy (glorp hook powershell). Keep this after any prompt theme (oh-my-posh, starship).
$global:__glorpLog = ${psq(log)}
try { [void][IO.Directory]::CreateDirectory((Split-Path $global:__glorpLog)) } catch {}
$global:__glorpRan = $false
if (Get-Module PSReadLine) {
  Set-PSReadLineKeyHandler -Key Enter -BriefDescription glorp -ScriptBlock {
    $line = $null; $cursor = $null
    [Microsoft.PowerShell.PSConsoleReadLine]::GetBufferState([ref]$line, [ref]$cursor)
    if ($line.Trim()) {
      try { [IO.File]::AppendAllText($global:__glorpLog, "start\`t$PID\`t$($line -replace '[\\t\\r\\n]+', ' ')\`n") } catch {}
      $global:__glorpRan = $true
    }
    [Microsoft.PowerShell.PSConsoleReadLine]::AcceptLine()
  }
}
if (-not $global:__glorpPrompt) { $global:__glorpPrompt = $function:prompt }
function global:prompt {
  $ok = $?; $code = $global:LASTEXITCODE
  if ($global:__glorpRan) {
    $global:__glorpRan = $false
    $exit = if ($ok) { 0 } elseif ($code) { $code } else { 1 }
    try { [IO.File]::AppendAllText($global:__glorpLog, "end\`t$PID\`t$exit\`n") } catch {}
  }
  & $global:__glorpPrompt
}
`
    // bash: a DEBUG trap stands in for preexec (armed once per prompt, so a pipeline logs once), PROMPT_COMMAND for
    // precmd. The command's text comes from history.
    case 'bash':
      return `# glorp terminal buddy (glorp hook bash)
__glorp_log=${sq(posix)}
mkdir -p ${sq(dir)} 2>/dev/null
__glorp_ready=0; __glorp_ran=0
__glorp_histno() { # sets __glorp_n and __glorp_cmd from the newest history entry
  local h; h=$(HISTTIMEFORMAT= builtin history 1 2>/dev/null); h=\${h//[$'\\n\\t']/ }
  if [[ $h =~ ^\\ *([0-9]+)[*\\ ]\\ *(.*)$ ]]; then __glorp_n=\${BASH_REMATCH[1]}; __glorp_cmd=\${BASH_REMATCH[2]}
  else __glorp_n=; __glorp_cmd=; fi
}
__glorp_histno; __glorp_last=$__glorp_n
# a typed command is a new history entry; commands other tools put in PROMPT_COMMAND aren't, so they're skipped
__glorp_preexec() {
  [ "$__glorp_ready" = 1 ] && [ "$BASH_SUBSHELL" = 0 ] || return 0
  case "$BASH_COMMAND" in __glorp_*) return 0 ;; esac
  __glorp_histno
  [ -n "$__glorp_n" ] && [ "$__glorp_n" != "$__glorp_last" ] || return 0
  __glorp_ready=0; __glorp_ran=1; __glorp_last=$__glorp_n
  printf 'start\\t%s\\t%s\\n' "$$" "$__glorp_cmd" >> "$__glorp_log" 2>/dev/null
  return 0
}
__glorp_precmd() {
  local e=$?
  if [ "$__glorp_ran" != 1 ]; then
    # a command with no simple command at the top, like (exit 3), never reached preexec: log it now
    __glorp_histno
    if [ -n "$__glorp_n" ] && [ "$__glorp_n" != "$__glorp_last" ]; then
      __glorp_last=$__glorp_n; __glorp_ran=1
      printf 'start\\t%s\\t%s\\n' "$$" "$__glorp_cmd" >> "$__glorp_log" 2>/dev/null
    fi
  fi
  [ "$__glorp_ran" = 1 ] && printf 'end\\t%s\\t%s\\n' "$$" "$e" >> "$__glorp_log" 2>/dev/null
  __glorp_ran=0; __glorp_ready=1
  return $e
}
trap '__glorp_preexec' DEBUG
PROMPT_COMMAND="__glorp_precmd\${PROMPT_COMMAND:+;$PROMPT_COMMAND}"
`
    case 'zsh':
      return `# glorp terminal buddy (glorp hook zsh)
__glorp_log=${sq(posix)}
mkdir -p ${sq(dir)} 2>/dev/null
__glorp_ran=0
__glorp_preexec() {
  __glorp_ran=1
  print -r -- "start"$'\\t'"$$"$'\\t'"\${1//$'\\t'/ }" >> "$__glorp_log" 2>/dev/null
}
__glorp_precmd() {
  local e=$?
  [[ $__glorp_ran == 1 ]] && print -r -- "end"$'\\t'"$$"$'\\t'"$e" >> "$__glorp_log" 2>/dev/null
  __glorp_ran=0
}
autoload -Uz add-zsh-hook
add-zsh-hook preexec __glorp_preexec
add-zsh-hook precmd __glorp_precmd
`
    case 'fish':
      return `# glorp terminal buddy (glorp hook fish)
set -g __glorp_log ${sq(posix)}
mkdir -p ${sq(dir)} 2>/dev/null
function __glorp_preexec --on-event fish_preexec
  printf 'start\\t%s\\t%s\\n' $fish_pid (string replace -a \\t ' ' -- $argv[1]) >> $__glorp_log 2>/dev/null
end
function __glorp_postexec --on-event fish_postexec
  printf 'end\\t%s\\t%s\\n' $fish_pid $status >> $__glorp_log 2>/dev/null
end
`
  }
}
