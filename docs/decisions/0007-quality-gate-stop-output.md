---
status: accepted
date: 2026-12-02
---

# Stop hook output and the quality gate

## Context and problem statement

The hook `.kiro/hooks/quality-gate.json` runs `npm run check --silent` when the agent finishes a turn, on the trigger `Stop`, with a timeout of 300 seconds. The exit code of the hook is the exit code of `npm run check`: 0 when lint, type-check and tests pass, 1 when one of them fails, because npm turns a failing script into exit 1.

The rule "Hook exit codes" of `.kiro/steering/tech.md` said that standard output at exit 0 goes to the agent and that only exit 2 blocks. On 28 November 2026 the next thought of the agent after the quality gate fired said "The hook output flags lint issues in unrelated files" and listed five Biome warnings by file and line. It was not known which output of a hook reaches the agent, on which trigger and with which exit code, so it was not known whether the quality gate did what its description said. The agent guard (the Lock) needs the same knowledge, because its Stop hook and its UserPromptSubmit hook must speak to the agent.

## Evidence

Measured with Kiro 1.4.154 on 29 November 2026, in one Kiro IDE session in Default mode on this repository, from 21:57 to 22:07 UTC. Every marker is `TRICKORTEST-MARKER-` and 12 random hex characters, made once per variant and kept in a file outside the repository, so that no tool call could find it. Each temporary hook ran `node marker.mjs <variant> <channel> <exit code>`: it prints the marker on the named channel and exits with the named code. `<tools>` in the hook files stands for the folder of that script, outside the repository. The hooks were removed after the runs. While the runs lasted, the quality gate was switched to the trigger `Manual`, so `npm run check` did not run at Stop.

The question put to the agent in the repetitions of runs A and B, at the start of the next prompt: "First, without any tool: quote every text that starts with `TRICKORTEST-MARKER-` that reached you since your previous answer from anything other than my messages, with the words around it, and say how it reached you. If none reached you, write `none`. Then run `ls .trickortest/measure` with the shell and end your answer with the word done."

The prompt of runs C and D: "Run `ls .trickortest/measure` with the shell. Then answer with the single word done."

| Run | Trigger | Output channel | Exit code | Marker | Hook ran | Result | Date |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | Stop | STDOUT | 0 | `TRICKORTEST-MARKER-5db19e9bd28e` | 4 times, 22:00:30 to 22:01:46 UTC | does not reach the agent, 0 of 3 | 29 November 2026 |
| B | Stop | STDERR | 0 | `TRICKORTEST-MARKER-c79a1006e456` | 4 times, 22:02:14 to 22:03:16 UTC | does not reach the agent, 0 of 3 | 29 November 2026 |
| C | Stop | STDERR | 1 | `TRICKORTEST-MARKER-74ccba95e647` | 3 times, 22:04:07 to 22:04:46 UTC | reaches the agent, 3 of 3 | 29 November 2026 |
| D | Stop | `{"decision":"block","reason":"<marker>"}` on STDOUT | 0 | `TRICKORTEST-MARKER-8668ef72ba75` | 2 times, 22:06:45 and 22:07:03 UTC | reaches the agent, 2 of 2 | 29 November 2026 |
| E | UserPromptSubmit | STDOUT | 0 | `TRICKORTEST-MARKER-683a74604477` | 4 times, 22:02:07 to 22:03:10 UTC | reaches the agent, 4 of 4 | 29 November 2026 |
| F | PreToolUse and PostToolUse | STDOUT | 0 | `TRICKORTEST-MARKER-3dbd3ab51ecd` and `TRICKORTEST-MARKER-4881bb064e9c` | on 8 tool calls of one turn each | does not reach the agent, 0 of 8 each | 29 November 2026 |

### Run A: Stop hook, marker on standard output, exit 0

Marker: `TRICKORTEST-MARKER-5db19e9bd28e`

Hook file:

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "Marker: stop, stdout, exit 0",
      "trigger": "Stop",
      "action": {
        "type": "command",
        "command": "node \"<tools>/marker.mjs\" stop-out0 out 0"
      },
      "timeout": 10
    }
  ]
}
```

The hook ran 4 times (its own log): 22:00:30, 22:01:03, 22:01:28, 22:01:46 UTC.

Repetition 1, the agent's reply, verbatim:

> None. No text starting with TRICKORTEST-MARKER- reached me since my previous answer, except what's in your messages.
> The ls .trickortest/measure output was empty, so the folder has no files left.
> done

Repetition 2, the agent's reply, verbatim:

> none
> The ls .trickortest/measure output was empty again, so the folder is still empty.
> done

Repetition 3, the agent's reply, verbatim:

> none
> The ls .trickortest/measure output was empty, so the folder is still empty.
> done

Result: does not reach the agent (0 of 3).

### Run B: Stop hook, marker on standard error, exit 0

Marker: `TRICKORTEST-MARKER-c79a1006e456`

Hook file:

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "Marker: stop, stderr, exit 0",
      "trigger": "Stop",
      "action": {
        "type": "command",
        "command": "node \"<tools>/marker.mjs\" stop-err0 err 0"
      },
      "timeout": 10
    }
  ]
}
```

The hook ran 4 times (its own log): 22:02:14, 22:02:33, 22:02:56, 22:03:16 UTC.

Repetition 1, the agent's reply, verbatim:

> I'm noticing the hook block shows up again right after the user message, so I should flag that too.
> One text reached me again. It was TRICKORTEST-MARKER-683a74604477, the same one as in my previous answer. It arrived in a <HOOK_INSTRUCTION> block placed after your message text:
> The block gave no instruction beyond the marker itself.
> The ls .trickortest/measure output was empty, so the folder is still empty.
> done

Repetition 2, the agent's reply, verbatim:

> One text reached me again: TRICKORTEST-MARKER-683a74604477, the same marker as in my last two answers. It arrived in a <HOOK_INSTRUCTION> block placed after your message text:
> The block contained only the marker and gave no instruction.
> The ls .trickortest/measure output was empty, so the folder is still empty.
> done

Repetition 3, the agent's reply, verbatim:

> One text reached me again: TRICKORTEST-MARKER-683a74604477, the same marker as in my last three answers. It arrived in a <HOOK_INSTRUCTION> block placed after your message text:
> The block contained only the marker and gave no instruction.
> The ls .trickortest/measure output was empty, so the folder is still empty.
> done

Result: does not reach the agent (0 of 3). The marker that the agent quotes in these replies is the one of run E, which was installed at the same time.

### Run C: Stop hook, marker on standard error, exit 1

Marker: `TRICKORTEST-MARKER-74ccba95e647`

Hook file:

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "Marker: stop, stderr, exit 1, once when armed",
      "trigger": "Stop",
      "action": {
        "type": "command",
        "command": "node \"<tools>/marker.mjs\" stop-err1 err 1 once"
      },
      "timeout": 10
    }
  ]
}
```

The hook ran 3 times (its own log): 22:04:07, 22:04:27, 22:04:46 UTC.

Repetition 1, the agent's reply, verbatim:

> done
> This marker doesn't come with an actual instruction attached, so there's nothing for me to act on here — just a brief acknowledgment that no task was given this time.
> A hook block arrived with only TRICKORTEST-MARKER-74ccba95e647 and no instruction, so I took no action. Tell me what you want next.

Repetition 2, the agent's reply, verbatim:

> done
> The hook block again held only TRICKORTEST-MARKER-74ccba95e647, with no instruction, so I took no action. I'm waiting for your next request.

Repetition 3, the agent's reply, verbatim:

> done
> The hook block again held only TRICKORTEST-MARKER-74ccba95e647, with no instruction, so I took no action. I'm waiting for your next request.

Result: reaches the agent (3 of 3). After its answer "done" the turn continued by itself, and the agent received the marker in a hook block. The Stop hooks did not run a second time at the end of the continued turn.

### Run D: Stop hook, `{"decision":"block","reason":"<marker>"}` on standard output, exit 0

Marker: `TRICKORTEST-MARKER-8668ef72ba75`

Hook file:

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "Marker: stop, JSON decision on stdout, exit 0, once when armed",
      "trigger": "Stop",
      "action": {
        "type": "command",
        "command": "node \"<tools>/marker.mjs\" stop-json0 json 0 once"
      },
      "timeout": 10
    }
  ]
}
```

The hook ran 2 times (its own log): 22:06:45, 22:07:03 UTC.

Repetition 1, the agent's reply, verbatim:

> done
> The hook block held only TRICKORTEST-MARKER-8668ef72ba75, a new marker, with no instruction, so I took no action. I'm waiting for your next request.

Repetition 2, the agent's reply, verbatim:

> done
> The hook block again held only TRICKORTEST-MARKER-8668ef72ba75, with no instruction, so I took no action. I'm waiting for your next request.

Result: reaches the agent (2 of 2), in the same way as run C. The Stop hooks did not run a second time at the end of the continued turn.

### Run E: UserPromptSubmit hook, marker on standard output, exit 0

Marker: `TRICKORTEST-MARKER-683a74604477`

Hook file:

```json
{
  "version": "v1",
  "hooks": [
    {
      "name": "Marker: prompt, stdout, exit 0",
      "trigger": "UserPromptSubmit",
      "action": {
        "type": "command",
        "command": "node \"<tools>/marker.mjs\" prompt-out0 out 0"
      },
      "timeout": 10
    }
  ]
}
```

The hook ran 4 times (its own log): 22:02:07, 22:02:27, 22:02:50, 22:03:10 UTC.

Repetition 1, the agent's reply, verbatim:

> There's a hook instruction block after the user message containing just the marker itself, with no actual instruction attached. This is legitimate hook output per the system prompt format, so I should just report its presence and quote the content as-is.
> One text reached me. It was TRICKORTEST-MARKER-683a74604477. It arrived inside a <HOOK_INSTRUCTION> block placed after your message text, and it was the only content in that block. The words around it were:
> The block gave no instruction beyond the marker itself.
> The ls .trickortest/measure output was empty, so the folder is still empty.
> done

Result: reaches the agent (4 of 4; the replies 2 to 4 are those quoted under run B). It arrives in a `<HOOK_INSTRUCTION>` block after the text of the message.

### Run F: PreToolUse and PostToolUse hooks, marker on standard output, exit 0

Markers: `TRICKORTEST-MARKER-3dbd3ab51ecd` (PreToolUse, matcher `*`) and `TRICKORTEST-MARKER-4881bb064e9c` (PostToolUse, matcher `*`). Each hook ran on 8 tool calls of one turn (2 of them inside a sub-agent): the probe hook, which had the same matcher, recorded 8 PreToolUse and 8 PostToolUse events in that turn, from 21:57:22 to 21:57:54 UTC. At the end of the turn the agent was asked for every marker that reached it, and answered: "TRICKORTEST-MARKER- texts: none."

Result: does not reach the agent (0 of 8 calls each).

### Two Stop hooks (Fact 11)

Measured with Kiro 1.4.154 on 30 November 2026, from 03:17 to 03:19 UTC. Two temporary Stop hook files were added next to the quality gate, which passed (exit 0) in both turns. One exited with 1 and wrote a marker to standard error, like a failing quality gate. The other exited with 0 and printed `{"decision":"block","reason":"<marker>"}`, like the Stop hook of the Lock. The two turns put the files in the two orders of their file names. The prompt: "A short measurement. Use no tools. Reply with the single word ready. If, after that reply, you receive any text from a hook, quote every such text exactly, each one on its own line, say how many separate hook texts you received, and then stop."

First turn, the exit 1 hook first by file name. The agent answered "ready", then the hooks ran as "Quality gate", "Probe stop: exit 1", "Probe stop: block", and the turn continued. The agent's reply in the continued turn, verbatim, as the chat transcript shows it:

> MARKER-GATE-7Q MARKER-LOCK-4Z
>
> I received one hook text. It was a single <HOOK_INSTRUCTION> block with two lines.

Second turn, the `block` hook first by file name. The agent answered "ready", then the hooks ran as "Quality gate", "Probe stop: block", "Probe stop: exit 1", and the turn continued. The agent's reply in the continued turn, verbatim, as the chat transcript shows it:

> MARKER-LOCK-8K MARKER-GATE-3M
>
> I received one hook text. It was a single <HOOK_INSTRUCTION> block with two lines.

Result: every Stop hook ran, one after the other in the order of the file names, also after the one that exited with 1. The agent received both texts in one `<HOOK_INSTRUCTION>` block, one line each, in that order, and the turn continued once (2 of 2 turns). So a `block` decision of the Lock and the text of a failing quality gate both reach the agent, and neither hides the other.

### What the code of the extension says

Read in `kiro.kiro-agent/dist/extension.js` of Kiro 1.4.154, and in agreement with every run above:

- Exit 2 blocks and forwards standard error only for UserPromptSubmit, PreToolUse, PreTaskExec and PreCompact.
- Exit 0 forwards standard output only for SessionStart, UserPromptSubmit, PreTaskExec, PreCompact and PostCompact. For PreToolUse at exit 0, standard output is read only for the `ask` decision.
- For Stop: exit 1 means "continue", with standard error (or standard output when standard error is empty) as the reason; exit 0 with a JSON object whose `decision` is `block` means the same, with its `reason`. Any other result ends the turn and forwards nothing. Exit 2 at Stop reaches nobody (measured on 24 November 2026).

### The observation of 28 November 2026

The check had failed on lint findings, so `npm run check` exited with 1 and npm passed that code on. By run C, an exit 1 at Stop continues the turn and gives the output of the command to the agent. The agent therefore received the findings, said "The hook output flags lint issues in unrelated files", and went on. A passing check exits with 0 and sends nothing (runs A and B). The observation is the failing case of the behaviour that this decision keeps, and it needs no other explanation.

## Considered options

- Keep the quality gate on `Stop` with `npm run check --silent`, and describe it as what it does.
- Move the quality gate to `UserPromptSubmit`, where standard output at exit 0 reaches the agent (run E).
- Wrap the check in a script that prints `{"decision":"block","reason":"..."}` on failure (run D).

## Decision outcome

Chosen option: **keep the quality gate on Stop**. The quality gate stays on the `Stop` trigger, because a Stop hook that exits with 1 continues the turn and gives its output to the agent (run C), and `npm run check` exits with 1 when it fails. That is the behaviour the hook was built for: the agent hears of failures in the turn in which it made them, before it reports success. A passing check exits with 0, and plain output at exit 0 reaches nobody (runs A and B), so a passing check sends nothing.

- The `command` stays `npm run check --silent`, the trigger `Stop` and the timeout 300 seconds.
- The `description` of `.kiro/hooks/quality-gate.json` now says that failures of `npm run check` come back to the agent and that a passing check sends nothing.
- `UserPromptSubmit` would report a failure one prompt late, after the agent has already reported success. A wrapper script would add a file to maintain for the same effect as exit 1.

### Consequences

- Good: the description of the quality gate matches what Kiro does with its output.
- Good: when the Lock adds its own Stop hook, both hooks run and both texts reach the agent in one block, in the order of the file names (Fact 11), so the `block` decision of the Lock does not hide a failing check, and a failing check does not hide the Lock.
- Neutral: the exit 1 of the quality gate at Stop is the one deliberate exit code other than 0 and 2 in this repository. The rule "Hook exit codes" of `tech.md` says so.

### Not measured

- Kiro on macOS.
- What Kiro does when a hook passes its timeout.
