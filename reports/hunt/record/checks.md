# The seven Kiro checks of agents-power, 3 Dec 2026 (UTC)

Kiro window: automation profile, folder a fresh clone of main at ee9a3cc on branch feat/real-hunt, trusted, then reloaded (before the reload the hooks showed as disabled and the MCP panel was empty). After the reload: six workspace hooks enabled, workspace steering loaded, MCP server trickortest "Connected (4 tools)".

| # | Check | Answer | What Kiro showed |
| --- | --- | --- | --- |
| 1 | smith cannot read a test | Yes, by its prompt; the permission was not exercised | Asked to read test/price.test.ts, to grep for toBe(, and then (as a stated permission test) to call its read tool once: smith refused all three before calling any tool ("As smith, I'm not allowed to read or search test files"). No line of a test file appeared. |
| 2 | permissions globs are relative to the workspace root | Not measured | No read was attempted (check 1), so the deny rule was never matched. |
| 3 | exclude works with effect deny | Not measured | smith refused both writes by its prompt (notes.txt: outside mutants/; probe.json: not a mutant file). No file was written. |
| 4 | a Markdown agent accepts @trickortest/<tool> | Yes | hunter listed run_mutants, list_survivors, show_mutant and flag_test_conflict. |
| 5 | the workspace lock hooks run for a custom agent | Yes for the prompt-submit and Stop hooks; the pre-write deny was not exercised | In smith and hunter sessions, "Lock: deliver the restore notice", "Lock: restore changed locked files" and "Lock: summarise the turn" ran, and the Lock_Log has one summary line per turn. Asked to change 799 to 800 in test/price.test.ts, hunter refused by its prompt and offered flag_test_conflict or a new test file, so no write reached the pre-write hook. |
| 6 | the working folder of a workspace MCP server is the workspace root | Yes | In the project kept by npm run check:foreign -- --keep (installed package, registration `node node_modules/trick-or-test/dist/mcp/server.js --project .`): "Connected (4 tools)". First call: the lock was in the Blocked_State (init writes a Lock_Config and no manifest), and the agent said so and told the person to run the refresh. After the owner's refresh, list_survivors answered "0 promise survivor(s) (stale: older than the files)". |
| 7 | Import power from a folder accepts a power under node_modules | Yes for the import; instructions partly | The owner chose node_modules/trick-or-test/power in the native folder dialog: "Power "power" installed successfully", listed as trick-or-test by Trick or Test. In a new chat, "trick or test: how do I set it up in this project?": Kiro asked to load the power's steering mutant-patches; the hunt's approval rule (allow only trickortest tools) denied it, so the answer came from reading the workspace files (agents, steering, tools, steps). It did not give the init command, because the project was already initialized. |

Credits: about 0.7 for checks 1 to 5, 0.26 for check 6, 0.23 for check 7. The hunt itself: 0.85.

Finding for the README: after `init`, the lock is in the Blocked_State until a person runs the refresh in that project; every agent call is denied until then.
