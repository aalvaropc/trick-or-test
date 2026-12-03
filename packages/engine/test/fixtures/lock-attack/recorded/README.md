# Recorded hook events (Kiro 1.4.154, 29 November 2026)

These are real hook events, not written by hand. They were captured on 29 November 2026 in one session
of the Kiro IDE 1.4.154 on this repository: a temporary hook on every trigger wrote the JSON that Kiro
sent on standard input to a file. The agent of that session worked on scratch files under
`.trickortest/measure/`.

## The two replacements

1. Every path of the repository is replaced by `/proj`, so no file names a folder of the measuring machine.
2. The real session id of the measuring session is replaced by the fixed fake id
   `sess_00000000-0000-4000-8000-000000000000`, the same in every file, so the sub-agent events still
   carry the same session id as the parent.

Nothing else is changed: every other byte of each file equals the captured event, the final line feed
included. `userpromptsubmit.json` holds the real prompt of the measuring session, which is neutral (it
names no person, machine path or secret).

## The files

| File | Tool or trigger |
| --- | --- |
| `pretooluse-fs_write.json`, `posttooluse-fs_write.json` | `fs_write`: `path` (absolute), `text` |
| `pretooluse-str_replace.json`, `posttooluse-str_replace.json` | `str_replace`: `path` (absolute), `oldStr`, `newStr`, `replace_all` |
| `pretooluse-execute_bash.json`, `posttooluse-execute_bash.json` | `execute_bash`: `command`, `cwd` (null), `description`, `run_in_background`, `timeout` |
| `pretooluse-smart_relocate.json`, `posttooluse-smart_relocate.json` | `smart_relocate`: `sourcePath`, `destinationPath` (relative) |
| `pretooluse-read_file.json`, `posttooluse-read_file.json` | `read_file`: `path`, `offset`, `limit` |
| `pretooluse-fs_write-in-sub-agent.json`, `posttooluse-fs_write-in-sub-agent.json` | `fs_write` called by a sub-agent: same shape and session id as the parent |
| `userpromptsubmit.json`, `stop.json` | the UserPromptSubmit and Stop events |

A PostToolUse event adds `tool_response`. The events of `invoke_sub_agent`, `tool_load`, SessionStart,
PostFileCreate and PostFileSave were captured too and are not copied: no Vector and no Entry_Point uses
them.

## How a Vector test uses them

A Vector test of the Attack_Matrix takes the Recorded_Event of its tool, replaces `cwd` with the path of
its Decoy_Project and sets its own `tool_input`. For `fs_append`, `delete_file` and `edit_code`, which
the recorded session did not offer, it takes the `fs_write` event and changes only `tool_name`.
