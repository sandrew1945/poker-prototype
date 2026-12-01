# poker-prototype

A small web page for a test of the pages of the Poker APP. The prototype will have all the pages P01 to P19 of the three PRD parts, and a test mode for the tasks of the PRD.

The Human and 2 or 3 players use the prototype on a phone. The test measures the time and the user actions of the tasks. The project discards the prototype after the test.

The parent card POKER-24 gives the plan: 12 cards make the full prototype. The documents "Poker PRD", "Poker PRD Part 1 - Tournament and Account", "Poker PRD Part 2 - Hand Record and Chips", and "Poker PRD Part 3 - AI Review, Friends, and Export" give the design of the pages.

## Status

The card POKER-25 made the base of the full prototype:

- The page shell: one route for each page P01 to P19, the back control, the tab bar, and the status bar.
- The sample data of the three PRD parts in one place, and five sample situations.
- The status bar with the states SB-1, SB-2, SB-5, SB-6, SB-7, and SB-8 of the new drafts of Part 1.
- The prototype tools: the home page, the state list, the conditions, and the results.
- The general test mode. At this time it has the four test tasks of the card POKER-13.

The pages P06 and P07 operate as in the card POKER-13. Their text is still in Chinese. The card POKER-27 changes them to the revised PRD. Each other page shows its page ID, its name, and the text "This page is not in the prototype yet." The later cards add these pages.

## Technology

- Use only HTML, CSS, and JavaScript.
- Do not use a package, a framework, server code, or a network call.
- Use only static imports with relative paths between the modules. Do not load a file at run time. All the code gets the browser storage through `js/storage.js`.
- The unit tests use the built-in test runner of Node.js.

## Commands

| Command | Value |
|---|---|
| Build | No build step. The card POKER-26 adds the build of one HTML file. |
| Lint | No command |
| Test | `node --test` |
| Run one test | `node --test <file>`, for example `node --test tests/status-bar.test.js` |
| Start | `python3 -m http.server 8000` in the root folder of this repository. The card POKER-26 replaces this procedure. |

The tests are in the folder `tests`. They use Node.js 22 or a newer version.

## Files

| File or folder | Content |
|---|---|
| `index.html` | The page shell: the test banner, the strip of the tools, the status bar, the sections of P06 and P07, and the tab bar |
| `css/style.css` | The styles |
| `js/app.js` | The entry: it keeps the state, mirrors the trail of the pages in the browser history, and shows the current page |
| `js/app-state.js` | The state transitions: navigation, free mode, test mode, P06, P07, and the interruption rules |
| `js/navigation.js` | The routes (for example `#/P08/19`) and the trail of the pages |
| `js/page-map.js` | The page map: the names of P01 to P19, the parent pages, the status bar, the tab bar, and the page relations |
| `js/sample-data/` | The sample data of the three PRD parts. `records.js` has the records that the drafts do not give. |
| `js/situations.js` | The five sample situations and the session copy of the sample data |
| `js/structure.js` | The Levels, the breaks, and the clock times |
| `js/status-bar.js` | The content of the status bar and of the bars below it |
| `js/conditions.js` | The simulated conditions, for example "Network" |
| `js/state-list.js` | The states of the tool "State list" |
| `js/session-plan.js` | The test tasks and the test sets |
| `js/app-events.js` | The events that the pages report |
| `js/measurement.js`, `js/results.js` | The measurement and the result rows |
| `js/keyboard.js`, `js/tournament.js`, `js/positions.js`, `js/amount.js`, `js/labels.js` | The logic and the text of P06 and P07 |
| `js/storage.js` | The browser storage |
| `js/pages/` | The App pages. One file for each page, and `index.js` with the list of the pages. |
| `js/tools/` | The pages of the prototype tools |
| `js/ui/` | The code that shows the parts of the pages |
| `tests/` | The unit tests |

### Add a page, a state, a test task, or a condition

- Page: add a file in `js/pages/` and one line in `js/pages/index.js`. The page makes its section with `context.ensureSection()`.
- State of the state list: add one entry in `STATE_LIST` of `js/state-list.js`.
- Test task: add one entry in `TEST_TASKS` of `js/session-plan.js`. If the page reports a new event, add it in `js/app-events.js` and call `reportEvent()` from the page.
- Condition: add one entry in `CONDITIONS` of `js/conditions.js`.

## Start procedure

The phone and the computer must be in the same Wi-Fi network. The prototype must not be on an Internet host.

1. On the computer, open a terminal in the root folder of this repository.
2. Start the local web server: `python3 -m http.server 8000`.
3. Find the IP address of the computer. On a Mac, use the command `ipconfig getifaddr en0`.
4. On the phone, open Safari (iOS) or Chrome (Android).
5. Open the address `http://<IP address>:8000/`, for example `http://192.168.1.20:8000/`.
6. Hold the phone in portrait.

Notes:

- After the page loads, the prototype operates with no network. It sends no data to a server.
- If the phone does not open the page, make sure that the firewall of the computer accepts connections to Python.
- To stop the server, push Ctrl+C in the terminal.
- The card POKER-26 replaces this procedure with one HTML file and two start files.

## Prototype tools

The prototype tools are not pages of the App. Each tool has the mark "Prototype tool", an amber color, and a dashed border.

| Tool | Use |
|---|---|
| Home page | Select a sample situation for the free mode, or a test set for the test mode. Open the other tools. |
| Strip "Tools" | In the free mode, the strip at the top of each App page has the control "Tools". It opens the home page. |
| State list | A tap on a state opens its page in that state, with a new copy of the sample data. |
| Conditions | Set a simulated condition of the free mode, for example "Network: On" or "Off". |
| Results | The results of the test sessions. |

### Sample situations

| Situation | Data | Start page |
|---|---|---|
| New player | No account and no tournament | P01 |
| Before the start | Account "Jay", new tournament "2026-11-28 MTT NLH", clock not synced, table not set, no record | P06 |
| In progress (default) | L5, 12:34, 200/400/400, CO, 24,000 (60BB), records #1 to #27 | P06 |
| Break | The break after L6 | P06 |
| Ended | The tournament is ended, records #1 to #102, result "Final table" | P02 |

### Free mode

1. On the home page, select a sample situation.
2. Tap "Start free mode". The prototype shows the start page of the situation.
3. To go back to the tools, tap "Tools" in the strip at the top.
4. To continue in the App, tap "Back to the App" on the home page.
5. To set the data back to the sample data, tap "Reset data" on the home page.

The data of the free mode stay in the browser. A reload of the page does not lose them.

## Test procedure

The Human and 2 or 3 players do the test. Each player uses the same phone or a phone of their own.

### Test sets

A test set shows on the home page when the prototype has its test tasks.

| Set | PRD tasks | Shows now |
|---|---|---|
| All tasks | Each test task of the prototype | Yes: 4 test tasks |
| Path 1 | T01, T02, T05, T09 | No |
| Path 2 | T08, T09 | Yes: 4 test tasks |
| Path 3 | T02, T04 | No |
| Path 4 | T14, T15 | No |

The four test tasks at this time:

| No. | Test task | Test hand |
|---|---|---|
| 1 | T08: record a fold or skip a hand | A fold with unknown hole cards |
| 2 | T09: quick record of a hand and save | Example hand 1: `AKo r2.5bb BB c` |
| 3 | T09 | Example hand 2: `AQs r BB c / Q72 BB x b1200 BB f` |
| 4 | T09 | Example hand 3: `A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣` |

Each test task starts with a new copy of the data of its sample situation.

### Procedure for each player

1. Open the prototype on the phone.
2. On the home page, select a test set, for example "Path 2".
3. Write a label in the field "Session label", for example "Player A practice". Do not write a name or other personal data.
4. Tap "Start test".
5. Read the instruction on the task card.
6. Tap "Start". The prototype shows the start page of the task. The instruction stays at the top of the screen.
7. Do the task.
8. Do steps 5 to 7 for each task. After the last task, the prototype shows the results page.

Do one practice session before the measured session:

1. Do a full session with a label that ends with "practice".
2. Tap "Back to the prototype home".
3. Do a second session with a label that ends with "measured".

### Measurement

- The time of a task starts when the start page shows (T08), or at the first user action (T09).
- The time stops at the end of the task: a record on P06, or "保存" (Save) on P07.
- One user action is one tap, or one typed field (Part 1, section 1.2).
- One key press is one press of a key in a typed field. This includes the shortcut keys and the delete key.
- If the player leaves P07 before the save, the task gets the result "stopped". The prototype keeps the input as Part 2 says.
- The back control of the browser is the same as the back control of the page. It is one user action.

### Pass condition

- The test passes if the time of the task T09 for example hand 1 is 30 seconds or less (decision D8).
- For example hands 2 and 3, the results show the time and the comparison with the limit. These results are data for the Human. They are not a pass condition.

### Copy the results

1. On the home page, tap "Results". Or use the results page after the last task.
2. Tap "Copy all results". The prototype copies the results of all sessions as text.
3. If the copy does not work, touch and hold the text in the box "Results text". Then select all the text and copy it.
4. Paste the text into a comment on the parent card POKER-24 in Notion.

The results stay in the browser of the phone until you delete them. To delete them, tap "Delete all results" on the results page. The results of the old version (card POKER-13) stay in the browser, but this version does not show them.

## Branches

| Branch | Content | Made from | Merges into |
|---|---|---|---|
| `master` | The stable version | - | - |
| `dev` | The development version | `master` | `master` |
| `develop/<Task ID>` | One new feature | `dev` | `dev`, through a pull request |
| `hotfix/<Task ID>` | One fix of a bug in the stable version | `master` | `master` and `dev`, through two pull requests |

Do not commit directly to `master` or `dev`. The file `CLAUDE.md` in the workspace folder (the parent folder of this repository) gives the full rules.
