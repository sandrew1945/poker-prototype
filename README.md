# poker-prototype

A small web page for a test of the pages of the Poker APP. The prototype has all the pages of the three PRD parts: P01 to P06, P08 to P15, and P17 to P19. It also has a test mode for all the tasks of the PRD. P07 (Hand input) is a part of the quick input page P06 (card POKER-66). P16 (Data export) is not in the product (card POKER-47), so it is not in the prototype (see "P16 is not in the product").

The Human and 2 or 3 players use the prototype on a phone. The test measures the time and the user actions of the tasks. The project discards the prototype after the test.

The parent card POKER-24 gives the plan: 12 cards make the full prototype. The documents "Poker PRD", "Poker PRD Part 1 - Tournament and Account", "Poker PRD Part 2 - Hand Record and Chips", and "Poker PRD Part 3 - AI Review, Friends, and Export" give the design of the pages.

## Status

The card POKER-25 made the base of the full prototype:

- The page shell: one route for each page P01 to P19, the back control, the tab bar, and the status bar. The card POKER-53 removed the route of P16.
- The sample data of the three PRD parts in one place, and five sample situations.
- The status bar with the states of the drafts of Part 1. The card POKER-66 replaced SB-6 with SB-9 and SB-7 with SB-11, and added SB-10.
- The prototype tools: the home page, the state list, the conditions, and the results.
- The general test mode. The card POKER-27 added three test tasks to the four test tasks of the card POKER-13. The card POKER-29 added four test tasks: three tasks T10 and the task T11. The card POKER-30 added two test tasks T01. The card POKER-31 added six test tasks of P04. The card POKER-32 added five test tasks of P05 and of the calibration bar. The card POKER-33 added two test tasks T12 and the task T13. The card POKER-34 added a friend request and a text message. The card POKER-35 added T14, T15, and the export of the records. The card POKER-36 added T16 and T17, and put the test tasks of "All tasks" in the order T01 to T17 (see "Test sets"). The card POKER-53 removed the export task. The card POKER-66 removed the test task T10 from the last records. The card POKER-68 added T10 for a hand that is not recorded. The card POKER-71 added T14 after the record of a hand, and T15 with "Copy link".

The card POKER-27 changed the pages P06 and P07 to the revised Part 2. The card POKER-66 replaced the two pages with one page (see "Page P06").

The card POKER-28 added the page P08 (see "Page P08").

The card POKER-29 added the pages P09 and P10, and the notice of a save that failed (see "Pages P09 and P10").

The card POKER-30 added the pages P01, P02, and P03 (see "Pages P01, P02, and P03").

The card POKER-32 added the page P05, the position rules of the table, and the calibration bar SB-5 (see "Page P05").

The card POKER-31 added the page P04 and the local clock of the tournament (see "Page P04"). The scan of the clock and the scan of a structure sheet are simulated.

The card POKER-33 added the pages P11 and P12, and the shared parts of the AI results (see "Pages P11 and P12"). The prototype has no AI service: an AI result is the sample text of a page draft.

The card POKER-34 added the pages P13 and P14, and the hand card as a shared part (see "Pages P13 and P14"). The prototype has no chat server and no second user: the friends, the requests, and the messages of the friends are sample data.

The card POKER-35 added the pages P15, P16, and P17 (see "Pages P15 and P17"). The card POKER-53 removed P16 (see "P16 is not in the product"). The prototype has no server, no real share, and no real file: it shows examples of the system screens.

The card POKER-36 added the pages P18 and P19 after the tournament (see "Pages P18 and P19"), and completed the test of all tasks (see "Test procedure"). This was the last of the 12 cards of the parent card POKER-24. Each page P01 to P19 had its page then: no route shows the text "This page is not in the prototype yet." The section "Pages of the prototype" gives the list of all the pages and their limits.

The card POKER-53 changed the prototype for the decision of the card POKER-47: the App has no export and no import of data, and it syncs the data to the account of the player when the network is available.

- P16 (Data export) is not in the prototype: no route, no link, no state of the tool "State list", and no test task opens it (see "P16 is not in the product").
- P03 and P09 have no control "Export".
- With no network, P06 shows the new text "No network. Records are saved on this phone and sync later."
- The 9 files of P16 stay in the repository, but the App does not use them (decision O4 of POKER-47).
- The prototype has no data sync and no "Sync" or "Upload" control. The new states P01-G (data sync status) and P02-G (restore) of Part 1 are not in the prototype yet.

The card POKER-65 changed the data rules and the sample data for the clarified requirements of the card POKER-55 (see "Data rules"):

- Each record has a fixed internal number and a display number. The kind "Skip" and the control "Skip" are gone.
- The chip change gives the status of a hand: Win, Lose, Fold, or Pending. The App calculates the chip balance.
- Four star tags replace the mark "Important". The type of the Ante is a setting of the tournament.
- The pages changed only for the new data. The cards POKER-66 to POKER-71 make the new layouts.

The card POKER-66 made the quick input page (P06). It replaces the on-site main screen (P06) and the hand input (P07):

- The poker keyboard is always open. The player records one hand after the other with "Save + next" or "Fold" (see "Page P06").
- P07 is not a page: no route, no link, and no state of the tool "State list" opens it. The input is in P06.
- The file `js/pages/p07-hand-input.js` stays in the repository, but the App does not use it.
- P03 has the row of the current hand with "Continue". The card POKER-69 added its section "Review".

The card POKER-67 changed the hand detail (P08) and the AI hand review (P11) to the layouts L5 to L7:

- P08 has a header with the result ("WIN +1,200 (+3BB)") and the four states Record, Parse, Hero, and Chips. The block "Chips" shows how the App calculates the net (see "Page P08").
- A tap on "AI review", "Send to friend", or "Share outside" opens the pop-up "Missing information" if the opponents or the result are missing. It replaces the old question about the end of the hand.
- "Edit context" has the number of players, the start chips with their source, and the choice of this hand or also the later hands.
- The player can change the four tags and the result on P08.
- "Send to friend" and "Share outside" open the page P15.

The card POKER-68 changed the history (P09) and the chips (P10) to the layouts L8, L9, and L13:

- Each row of the history has the status with the number of BB, for example "Win +3BB", and the tags with their texts. The filter selects the hands by their tags (see "Pages P09 and P10").
- "Add a past hand" has two methods: complete a hand that is not recorded, or insert a hand that the player missed, with a preview of the new numbers. The control "Change" on P06 is gone.
- P10 shows the balance and its parts. With a hand that waits, it shows "Pending" and the last confirmed balance.
- After a "Re-buy" with a balance of 0, P10 asks for the new chips. The preset value is the start chips.

The card POKER-69 changed the tournament information (P03), the end of a tournament, and the reviews (P12, P18, P19) to the layouts L4 (c), L10, and L14:

- P03 has the current hand, the section "Review", the row "History", the type of the Ante, and one panel for the Buy-ins and the prize (see "P03 Tournament information").
- After the end of a tournament, the result card (P19) opens. No control opens the quick input of an ended tournament.
- After each "Re-buy", P10 shows first, and then the set-up of the table (P05).
- P12 and P18 show the settled balance, the counts of the hands, and the notable hands with their tags and their status.
- The player can change the message of P19, copy it, and generate it again. The App does not send it.

The card POKER-70 changed the structure (P04) and the table (P05) to the decisions O13 and O14 and the layouts L11 and L12:

- "Skip this level" is gone. The player changes, adds, and deletes Levels. The later Levels get new numbers, and the page shows a preview of the numbers (see "Page P04").
- A change of the structure gives the source "Custom". The clock of the current Level continues.
- The App does not use a scan of the clock that is older than the last input of the player.
- P05 shows the table type and the number of players as two values. A tap on an empty seat opens a panel (see "Page P05").
- A change of the table starts from the next hand or from this hand. A smaller table first asks about each seat that goes away.

The card POKER-71 divided the share into two pages of P15, "Send to friend" and "Share outside" (decision O18, layout L15), and completed the test of all tasks:

- "Send to friend" shows the friends, the hand card, the shown fields, and an optional note. Only "Send to" with the name of the friend sends the card.
- "Share outside" shows the image, the link, the hidden fields, and an optional note, with "Copy link", "Save image", and "Open the system share".
- The page shows one result at a time: "Link copied", "Image saved", "Handed to the system", "Canceled", or "Failed" with "Retry" (see "P15 Share outside").
- "+ Hand" on P14 opens the pop-up "Missing information" for a hand with a missing item.
- The test tasks T14 and T15 use the new pages. "All tasks" has 35 test tasks, and path 4 starts with the record of a hand (see "Test sets").

The card POKER-26 made the start with no prerequisites (decision O1 of POKER-24, method 2):

- A build step that makes one HTML file: `package/poker-prototype.html`.
- The start file `start-windows.bat` for Windows 10 and Windows 11, and the start file `start-macos.command` for macOS.
- The instruction file `HOW-TO-START.txt` for a player.

## Technology

- Use only HTML, CSS, and JavaScript.
- Do not use a package, a framework, server code, or a network call.
- Use only static imports with relative paths between the modules. Do not load a file at run time. All the code gets the browser storage through `js/storage.js`.
- Use only the import and export forms that the build supports (see "Build").
- The unit tests use the built-in test runner of Node.js.
- Only the developer needs Node.js, for the build and the tests. A person who uses the prototype needs no program.

## Commands

| Command | Value |
|---|---|
| Build | `node tools/build.js`. It makes `package/poker-prototype.html`. |
| Lint | No command |
| Test | `node --test` |
| Run one test | `node --test <file>`, for example `node --test tests/status-bar.test.js` |
| Start | Double-click `package/poker-prototype.html`, or a start file in `package/`. See "Start procedure". |

The tests are in the folder `tests`. They use Node.js 22 or a newer version.

## Build

The build puts `index.html`, `css/style.css`, and all the modules of `js/` into one HTML file. Then the prototype opens from a `file://` address, with no web server.

1. Change the source files.
2. Run the build command: `node tools/build.js`.
3. Run the tests: `node --test`.
4. Commit the source files and `package/poker-prototype.html` together.

Rules of the build:

- The build starts at `js/app.js` and follows each static import. A new module is in the build when a module imports it. Do not change the build script for a new module.
- Each module becomes one function scope. The modules run in the order of the ES module rules: each module after the modules that it imports.
- The build supports these forms: `import { a, b as c } from './file.js';`, `import * as name from './file.js';`, `import './file.js';`, `export function`, `export async function`, `export class`, `export const name = ...`, and `export { a, b as c };`.
- Start each import and each export statement at the beginning of a line.
- The build stops with a message for a different form, for example a default export, `export let`, a dynamic import, or a circular import.
- The file has no date and no random value. The same source gives the same file.
- The file has a content security policy that blocks each network request.
- The unit test `tests/build.test.js` fails if the committed file is not the same as a new build. The message tells you to run the build command.

## Files

| File or folder | Content |
|---|---|
| `index.html` | The page shell: the test banner, the strip of the tools, the status bar with its strip, the section of P06, and the tab bar |
| `css/style.css` | The styles |
| `js/app.js` | The entry: it keeps the state, mirrors the trail of the pages in the browser history, and shows the current page |
| `js/app-state.js` | The state transitions: navigation, free mode, test mode, the clock tick, and the reload |
| `js/navigation.js` | The routes (for example `#/P08/19`) and the trail of the pages |
| `js/page-map.js` | The page map: the names of the 17 pages, the parent pages, the status bar, the tab bar, and the page relations. It has no P07 and no P16. |
| `js/sample-data/` | The sample data of the three PRD parts. `records.js` has the hands #1 to #27 of the card POKER-61 and the later hands of the ended tournament. `standard-records.js` has the standard records of the sample hands (P08). `export-files.js` has the sample texts of the three export formats of P16. The App does not use it (see "P16 is not in the product"). |
| `js/situations.js` | The five sample situations and the session copy of the sample data |
| `js/structure.js` | The Levels, the breaks, the duration of each Level, and the clock times |
| `js/clock.js` | The local clock: the countdown, the automatic change of the Level, "Next level" and its undo, and the result of a clock sync |
| `js/milestones.js`, `js/change-log.js` | The milestones (the close of the registration, "In the money") and the change log of the structure |
| `js/clock-sync.js` | The simulated scan of the clock, the fields of the result, and the rules of the manual input |
| `js/structure-edit.js`, `js/structure-sheet.js` | The changes of the structure with the new numbers of the Levels, the change of the Ante type, the replacement with a structure sheet or a past structure, and the rows of a structure sheet |
| `js/clock-view.js` | The page state of P04, the simulated readings, and the reading that continues after "Enter manually" |
| `js/clock-page-state.js`, `js/structure-page-state.js` | The transitions of the controls of P04: the segment "Clock sync" (and "Undo" of the status bar) and the segment "Structure" |
| `js/clock-page-model.js`, `js/structure-page-model.js`, `js/clock-labels.js` | The content of P04 and its English texts |
| `js/state-list-clock.js` | The 26 states of P04 and the entry "L5 with 5 seconds left" for the tool "State list" |
| `js/table-rules.js` | The position rules of the table: the seat states, the rotation, the Button and the blinds of the next hand (TDA Dead Button rules), Hero's position, the move of the Button after a hand, the calibration, and the seats of the current hand while a change waits for the next hand |
| `js/table-events.js` | The table events: bust, sit-out, left (empty), seat filled, back in seat, change of Hero's seat, and change of the table type; the hand from which an event starts; the undo, the edit, and the delete of an event; the earlier tables after a move |
| `js/table-view.js`, `js/table-page-state.js` | The page state of P05 and the transitions of its controls and of the calibration strip SB-5 |
| `js/table-type-change.js`, `js/table-type-state.js` | The questions of a change to a smaller table, and the transitions of the change of the table type on P05 |
| `js/table-page-model.js`, `js/table-labels.js` | The content of P05 and its English texts |
| `js/state-list-table.js` | The 14 states of P05 for the tool "State list" |
| `js/ai-request.js`, `js/ai-result-labels.js` | The shared parts of an AI result (P11, P12, and later P18 and P19): the request, the simulated wait, the result states, the rating, and their English texts |
| `js/hand-review.js` | The AI hand reviews of a tournament: the request of each hand, the saved review, the change of the record, the rating, and the state of the key "AI review" of P08 |
| `js/hand-review-model.js`, `js/hand-review-labels.js`, `js/hand-review-state.js` | P11: the content of the page, its English texts, and the transitions of its controls |
| `js/stage-data.js` | The stages of the stage review (the nodes of M6-02-R18) and the data of a stage: Levels, records, snapshots, intervals, the balance, next Level, notable hands, and the chip curve |
| `js/notable-hands.js` | The marks (tags, "All-in", "Draft") and the status of a notable hand on P12, P18, and P19 |
| `js/stage-bounds.js` | The bounds of a stage by the internal number of a hand, and their move after a delete or an undo |
| `js/stage-review.js` | The saved stage reviews, the request of a stage review, the review that P12 shows for a stage, and "New data" |
| `js/stage-view.js`, `js/stage-review-model.js`, `js/stage-review-labels.js`, `js/stage-review-state.js` | P12: the page state (the stage and the sheet), the content of the page, its English texts, and the transitions of its controls |
| `js/state-list-ai.js` | The 26 states of P11 and P12 for the tool "State list" |
| `js/social-data.js`, `js/sample-data/social.js` | The friends and the chats of a session ("social" in the session data), and their sample data |
| `js/friends.js` | The friends: the search, the friend requests, "Accept", "Decline", the block, "Unblock", the report, the notification control, and the number on the entry "Friends" |
| `js/chat.js` | The chats: the messages and their states, the queue without a network, the unread messages, the text that the player did not send, and "Mute messages" |
| `js/hand-card.js`, `js/hand-card-model.js`, `js/hand-card-labels.js` | The hand card (shared by P14, P15, and P17): the copy of a hand at the time of the send, its stage, the content of the compact card, of the full record, and of the card of a share, and their English texts |
| `js/share-route.js` | The two share channels, "Send to friend" and "Share outside", and the parameter of the route of P15 (`26` or `26-outside`) |
| `js/share-outside.js` | The three methods of "Share outside", the progress of the link, and the five results |
| `js/share-fields.js` | The 10 shown fields of a share (M7-07): the default, the switches, and the copy of a hand card with only the shown fields |
| `js/share-data.js` | The share data of a session ("share" in the session data): the last selection of each channel, the friends that got a hand card, the notes that the player did not send, and the share links |
| `js/share-view.js`, `js/share-state.js` | The page state of P15 (the selection, the friend, the panels, the result, and the result strip on P08), and the transitions of the controls of the two pages |
| `js/share-model.js`, `js/share-labels.js` | The content of P15 and of the result strip on P08, and the English texts of P15 and P17 |
| `js/shared-hand-model.js` | The content of P17: the shared hand, "Sharing has stopped", and the link preview in a chat application (P17-D) |
| `js/export-data.js` | The App does not use this file (card POKER-53). The facts of an export (M8-02 to M8-06): the records of a range, the missing fields, the fields to check, the rows of the list, and the names of the files |
| `js/export-view.js`, `js/export-state.js` | The App does not use these files (card POKER-53). The page state of P16 and the transitions of its controls |
| `js/export-model.js`, `js/export-labels.js` | The App does not use these files (card POKER-53). The content of P16 and its English texts |
| `js/state-list-share.js` | The 26 states of P15 and P17 for the tool "State list" |
| `js/tournament-facts.js` | The facts of a full ended tournament for P18 and P19: the counts, the coverage, the duration, the Levels played, the snapshots with their BB, the milestones, the last clock sync, the notable hands, the unexplained difference, the chip trend, the balance at the end, the important stages, and the basis of an AI result (the records at the time of the result) |
| `js/post-tournament-ai.js` | The AI summary of P18 and the message of P19 of a tournament ("tournamentSummary", "postMessage"): the request, the saved result, the changed text of the message, the change of the records, and the rating |
| `js/post-message.js` | The text of the message of P19 from the known facts of the tournament |
| `js/sample-ended-records.js` | The rule for the AI texts of the drafts of P18 and P19: they apply only while the records of the sample ended tournament do not change |
| `js/post-tournament-route.js` | The routes of P18 and P19 (for example `#/P18/tournament-2026-11-28` and `#/P18/tournament-2026-11-28__review-1`), the ended tournament of a route, and the page state of P18 and P19 (the scroll of a listed state, the question "Replace your text?", and the result of "Copy") |
| `js/post-tournament-model.js`, `js/post-tournament-labels.js` | The parts that P18 and P19 share (the chip curve, the notable hands, and the AI part with its request states) and the English texts of P18 and P19 |
| `js/tournament-review-model.js`, `js/result-card-model.js` | The content of P18 (and of a saved stage review, P18-P) and of P19 |
| `js/post-tournament-state.js` | The transitions of the controls of P18 and P19 |
| `js/state-list-post.js` | The 25 states of P18 and P19 for the tool "State list" |
| `js/social-view.js` | The page state of P13 and P14 (the method of "+ Add friend", the search, and the panels), and the routes of their screens |
| `js/friends-model.js`, `js/friends-state.js` | P13: the content of the page and the transitions of its controls |
| `js/chat-model.js`, `js/chat-state.js` | P14: the content of the page and the transitions of its controls |
| `js/social-sheets-model.js`, `js/social-state.js`, `js/social-labels.js` | The panels and the dialogs that P13 and P14 share (menu, block, report), their transitions, and the English texts of P13 and P14 |
| `js/qr-pattern.js` | The sample pattern of a QR code (not a real QR code) |
| `js/state-list-social.js` | The 26 states of P13 and P14 for the tool "State list" |
| `js/status-bar.js` | The content of the status bar and of the one strip below it (undo of "Next level", calibration, and set-up) |
| `js/quick-strip.js` | The one strip of P06, with the order of the strips |
| `js/conditions.js` | The simulated conditions, for example "Network" |
| `js/state-list.js` | The list of the tool "State list" and its data changes. It adds the states of `js/state-list-quick-input.js` (the status bar and P06), of `js/state-list-tournaments.js` (P01, P02, P03), of `js/state-list-clock.js` (P04), of `js/state-list-table.js` (P05), of `js/state-list-hand-detail.js` (P08), of `js/state-list-hands-chips.js` (P09, P10, and the save-failed notice), of `js/state-list-ai.js` (P11, P12), of `js/state-list-social.js` (P13, P14), of `js/state-list-share.js` (P15, P17), and of `js/state-list-post.js` (P18, P19). |
| `js/session-plan.js` | The test tasks and the test sets |
| `js/app-events.js` | The events that the pages report |
| `js/measurement.js`, `js/results.js` | The measurement and the result rows |
| `js/quick-input.js` | The input of a hand on P06: the text, the tags, and the context. The input of the current hand is in the tournament. It also gives the current Draft and the last hand. |
| `js/quick-input-state.js` | The transitions of P06: the keys, "Save + next", "Fold", "Undo", the tags, the card keys, the exit to P03, "Continue", and "Save" of a different hand |
| `js/quick-input-model.js` | The content of P06 |
| `js/keyboard.js`, `js/card-keys.js`, `js/tournament.js`, `js/positions.js`, `js/amount.js`, `js/labels.js` | The logic and the text of P06: the poker keyboard, the card keys, the records and their counts, the positions, the amounts, and the English texts |
| `js/hand-numbers.js` | The internal number and the display number of a hand, and the display numbers in a saved AI text |
| `js/tags.js` | The four star tags of a hand |
| `js/forced-bets.js` | The type of the Ante, and the blind and the ante that Hero pays |
| `js/settlement.js`, `js/hand-status-labels.js` | The settlement of one hand (the net, the status, and the missing data), and the texts of the status |
| `js/chip-balance.js` | The settlement of all the hands of a tournament: the balance, the start chips of a hand with their source, the start chips that the player typed, and the pending hands |
| `js/settled-record.js` | The standard record of a hand with the net of its settlement, for P08, P11, and the hand cards |
| `js/state-list-records.js` | The sample tournament with one changed, inserted, or deleted hand, for the listed states and for some test tasks |
| `js/tournament-status.js` | The status values of a tournament and of its clock |
| `js/cards.js` | The notation of a card: "A♠", "A" (no suit), or "?" (unknown card) |
| `js/hand-record.js` | The standard record of a hand and the changes of the player, and the missing items |
| `js/hand-ended.js` | The rule for a hand that is over (Part 3, M6-01-R20): only the current Draft can be a hand that is not over |
| `js/missing-information.js` | The rows of the missing items for P08, the pop-up "Missing information", and P11 |
| `js/hand-actions.js` | The kinds of an action, the calculated amounts (a call, and the total bet of a "Raise by"), and the folds that decide a hand |
| `js/hand-detail-model.js`, `js/hand-detail-labels.js` | The content of P08 and its English texts |
| `js/hand-detail-header.js` | The header of P08 (the result and the four states) and the block "Chips" |
| `js/hand-detail-panels.js` | The panels and the pop-ups of P08: the readings, an action, a card, the context, the result, the tags, the missing information, and the delete |
| `js/hand-detail-view.js`, `js/hand-detail-state.js` | The open panel of P08, and the transitions of its controls |
| `js/hand-request-state.js` | The missing items that the player adds, and the requests "AI review", "Send to friend", and "Share outside" |
| `js/record-facts.js` | The facts of a record: the content, the missing items, and the parse with the sample data |
| `js/hand-list-model.js`, `js/hand-list-labels.js` | The content of P09: the statistics, the segments, the filter, and the rows; and the English texts of P09 |
| `js/hand-list-panels.js` | The panels of P09: the filter, "Add a past hand" with the preview of the new numbers, and the list for "After hand" |
| `js/hand-list-view.js`, `js/hand-list-state.js` | The page state of P09, and the transitions of the filter, of "Add a past hand", and of the back control |
| `js/chips.js` | The logic of P10: the typed value, the snapshots, the snapshot after a Re-buy, the BB depth, the reconciliation, and the chip curve |
| `js/balance-parts.js` | The parts of the balance on P10: the hands after the last snapshot, or the hands after the last confirmed balance |
| `js/chips-labels.js`, `js/chips-model.js` | The English texts of P10 and the content of P10, of its result strip, and of the question after a snapshot of 0 |
| `js/chips-view.js`, `js/chips-state.js` | The page state of P10 and of its notice, and the transitions of the controls of P10 |
| `js/account.js`, `js/account-model.js`, `js/account-state.js` | P01: the nickname rule, the content of the page, and the transitions of its controls |
| `js/tournaments.js` | The tournaments of the player: new tournament, end, open again, delete, Buy-ins, prize, and the typed values of P03 |
| `js/summary.js` | The summary of P02 (M1-04): the counted tournaments, ITM%, FT%, Winner%, the amounts of each currency, and the period |
| `js/tournament-list-model.js`, `js/tournament-list-state.js` | P02: the content of the page and the transitions of its controls |
| `js/tournament-info-model.js`, `js/tournament-info-state.js` | P03: the content of the page and the transitions of its controls, and the amount of a Re-buy (P03-I) |
| `js/part1-views.js`, `js/part1-labels.js` | The page states of P01, P02, and P03, and their English texts and formats |
| `js/state-list-tournaments.js` | The 24 states of P01, P02, and P03 for the tool "State list" |
| `js/storage.js` | The browser storage. If the browser does not keep a value, the value stays in memory until the page closes. |
| `js/pages/` | The App pages. One file for each page, and `index.js` with the list of the pages. `social-sheets.js` connects the panels that P13 and P14 share. The list does not have `p07-hand-input.js` (card POKER-66) and `p16-data-export.js` (card POKER-53): the App does not use these files. |
| `js/tools/` | The pages of the prototype tools |
| `js/ui/` | The code that shows the parts of the pages. `live-view.js` shows P06, and `input-view.js` gives its box and its poker keyboard. `tag-sheet-view.js` gives the stars and the tag panel of P06 and P08. `missing-items-view.js` gives the rows of the missing items of P08 and P11. `key-press.js` gives the keys that act at the touch start. `notice-view.js` gives the notice with the mark "!". `part1-view.js` gives the parts that P01, P02, and P03 share. `clock-page-view.js` and `structure-page-view.js` show P04. `table-page-view.js` shows P05, and `press-hold.js` gives the press and hold on a seat. `ai-result-view.js` gives the parts that each AI result shares. `hand-review-view.js` shows P11, and `stage-review-view.js` shows P12. `friends-page-view.js` shows P13, `chat-page-view.js` shows P14, `social-sheets-view.js` gives their panels, and `hand-card-view.js` gives the hand card. `share-page-view.js` shows P15, `share-strip-view.js` the result strip on P08, and `shared-hand-view.js` P17. The App does not use `export-page-view.js` (P16). `tournament-review-view.js` shows P18, `result-card-view.js` shows P19, and `post-tournament-view.js` gives their chip curve (an SVG line chart), their key hands, and their AI part. |
| `tools/build.js` | The build command |
| `tools/single-file-build.js` | The build: it joins the page, the styles, and the modules into one HTML file |
| `package/poker-prototype.html` | The one HTML file. The build makes it. Do not change it by hand. |
| `package/start-windows.bat` | The start file for Windows: a local web server with Windows PowerShell 5.1 |
| `package/start-macos.command` | The start file for macOS: a local web server with `/usr/bin/perl` |
| `package/HOW-TO-START.txt` | The instructions for a player |
| `.gitattributes` | The line ends of the package files: CRLF for the batch file, LF for the other files |
| `tests/` | The unit tests |

### Add a page, a state, a test task, or a condition

- Page: add a file in `js/pages/` and one line in `js/pages/index.js`. The page makes its section with `context.ensureSection()`. A page can hide the status bar or the tab bar in a state with `shellBars()`, for example P03 of an ended tournament. A page can give its own strip below the status bar with `strip()`, as P06 does.
- State of the state list: add one entry in `STATE_LIST` of `js/state-list.js`. A state of P01, P02, or P03 can have `accountView`, `tournamentListView`, or `tournamentInfoView` (`js/part1-views.js`). A state of P05 or P06 can have `input` (the current hand), and a state of P06 can have `otherInput` (a different hand), with a kind of `LISTED_INPUT_KIND` (`js/state-list-records.js`). A state of P08 can have `detail`: the panel or the dialog (`js/hand-detail-view.js`). A state of P09 can have `handList` (the segment, the filter, the list, and the panel; `js/hand-list-view.js`), and a state of P10 can have `chipsInput` (the input) and `chipNotice` (the notice after "Save snapshot"). A state of P04 can have `clockView` (`js/clock-view.js`). A state of P05 can have `tableView` (`js/table-view.js`). A state of P12 can have `stageView` (`js/stage-view.js`). A state of P13 or P14 can have `socialView` (`js/social-view.js`). A state of P18 or P19 can have `postView` (`js/post-tournament-route.js`). A state of P15 can have `shareView` (`js/share-view.js`). A state of P18 can have `postView`: the part of the page at the top when it opens (P18-C). A data change can set a field (`{ path, value }`), add an item to a list (`{ path, insertAt, value }`), or remove one (`{ path, removeAt }`).
- AI result: use the shared parts of `js/ai-request.js`, `js/ai-result-labels.js`, and `js/ui/ai-result-view.js`. Keep the requests in the tournament, and advance them in `tickAppState()` of `js/app-state.js`, as P11, P12, P18, and P19 do.
- Test task: add one entry in `TEST_TASKS` of `js/session-plan.js`. If the page reports a new event, add it in `js/app-events.js` and call `reportEvent()` from the page. A test task can have `startHandList`: the segment that P09 showed last at the start of the task. It can also have `startChanges`: data changes of its sample situation, with the form of the tool "State list".
- Condition: add one entry in `CONDITIONS` of `js/conditions.js`.

After each change, run the build command and commit the new `package/poker-prototype.html` (see "Build").

## Start procedure

The folder `package/` has all the files for a start. The Human gets the folder with a copy of this repository, and sends the folder to a player. No build and no program are necessary. The prototype must not be on an Internet host.

The file `package/HOW-TO-START.txt` gives the same procedure to a player. It also says what to do when the computer asks a question.

### Way 1: on a computer

1. Double-click `package/poker-prototype.html`.
2. The browser shows the prototype from a `file://` address.

### Way 2: on a phone

The phone and the computer must be in the same Wi-Fi network.

1. On the computer, double-click the start file: `start-windows.bat` on Windows, or `start-macos.command` on macOS.
2. A window opens. It shows the address for the phone and the address for the same computer.
3. On the phone, open Safari (iOS) or Chrome (Android).
4. Open the address for the phone, for example `http://192.168.1.20:8000/`.
5. Hold the phone in portrait.
6. To stop the server, close the window or push Ctrl+C.

The start file starts a local web server on the port 8000. If the port is in use, it uses the next free port. The server gives only `poker-prototype.html`, for a GET request of `/` or `/poker-prototype.html`. Each other path gets the status 404. The server writes no file and keeps no log.

### Start for development

1. Run the build command: `node tools/build.js`.
2. Open `package/poker-prototype.html` with a double-click, or use a start file.

### Limits

- At the first start, Windows and macOS can ask for an approval of the start file, because it came from the Internet and has no paid signature.
- Windows can ask for an approval of the connections from the phone. To give it, Windows can ask for an administrator password. Without the approval, only way 1 operates.
- On Windows, the Wi-Fi network must have the network profile "Private". Else the firewall can block the phone.
- The browser keeps the data and the results for each address. A `file://` address, the address of the computer, and a different port each have their own data.
- Some browsers do not let a `file://` page keep data. The prototype then shows one notice. The data stay only until the page closes.
- When the start file runs on a different port, for example 8001, the phone does not show the results of the port 8000.
- The server answers one request at a time. A connection that sends nothing can delay the next request by 2 seconds.
- The start file for macOS uses `/usr/bin/perl`. A later macOS version can remove this program. Then use way 1.
- The start file for Windows had no run on Windows before the first test of the Human. See "First test on Windows".
- After the page loads, the prototype operates with no network. It sends no data to a server.

### First test on Windows

Do this test one time on a Windows 10 or Windows 11 computer, with a user that has no administrator rights if possible.

1. Copy the folder `package/` to the Windows computer.
2. Double-click `poker-prototype.html`. Make sure that the browser shows the home page of the prototype.
3. Double-click `start-windows.bat`.
4. If Windows shows "Windows protected your PC", click "More info". Then click "Run anyway".
5. Make sure that the window shows an address for the phone and the address `http://127.0.0.1:8000/`.
6. If the firewall asks for approval, select "Private networks" and click "Allow access".
7. On the same computer, open `http://127.0.0.1:8000/` in a browser. Make sure that the prototype shows.
8. Open `http://127.0.0.1:8000/start-windows.bat`. Make sure that the browser shows "Not found".
9. On a phone in the same Wi-Fi network, open the address for the phone. Make sure that the prototype shows.
10. Double-click `start-windows.bat` a second time. Make sure that the second window shows the port 8001.
11. Push Ctrl+C in each window. Make sure that the window shows "The server stopped."
12. Move `poker-prototype.html` to a different folder. Double-click `start-windows.bat`.
13. Make sure that the window shows a message about the missing file, and stays open.
14. Write the result of each step in a comment on the card POKER-26.

## Pages of the prototype

The prototype has all the pages of the page map (section 8 of the main page "Poker PRD"): 17 pages. P07 is a part of P06 (card POKER-66). P16 is not in the product (card POKER-47). Each page section of this file gives the full limits. The table gives the most important limits.

| Page | Name | Section | Main limits of the prototype |
|---|---|---|---|
| P01 | Account | "Pages P01, P02, and P03" | No account server. No sign-in method, no "Sign out", and no "Delete account". |
| P02 | Tournament list | "Pages P01, P02, and P03" | The ended sample tournaments have no records. |
| P03 | Tournament information | "Pages P01, P02, and P03" | The date fields use the date control of the browser. |
| P04 | Clock and structure | "Page P04" | No camera and no recognition service: each scan gives the sample result. |
| P05 | Table and position | "Page P05" | No time rule for "to calibrate". No parse of the position in the text of a hand. |
| P06 | Quick input | "Page P06" | No AI parse: only the sample texts have a standard record. The clock of the phone gives the time of a record. |
| P08 | Hand detail | "Page P08" | No hand evaluator: the pots and the Showdown decisions are sample data. |
| P09 | History | "Pages P09 and P10" | The time of a new record is the time of the phone. |
| P10 | Chips | "Pages P09 and P10" | No photo of the chips. |
| P11 | AI hand review | "Pages P11 and P12" | No AI service: a review is the sample text of a draft, after a wait of 3 seconds. |
| P12 | Stage review | "Pages P11 and P12" | No AI service. An earlier review shows the data of now. |
| P13 | Friends | "Pages P13 and P14" | No chat server and no second user. |
| P14 | Chat | "Pages P13 and P14" | Nobody answers. A card that waits for the parse stays in the queue. |
| P15 | Hand card and share | "Pages P15 and P17" | No server: a card goes to no one, and a link is not on the Internet. |
| P17 | Read-only share page | "Pages P15 and P17" | A route of the one HTML file, not a web page on a host. |
| P18 | Tournament review | "Pages P18 and P19" | No AI service. Only the sample tournament has a sample summary. |
| P19 | Result card and message | "Pages P18 and P19" | No AI service. Only the sample tournament has a sample message. |

## Data rules

The rules come from "Poker PRD Part 2" (M4-04, M4-10 to M4-12, M5-01 to M5-05) and "Poker PRD Part 1" (M1-01-R20, M3-03). They are in modules with no user interface. All the functions are pure.

### Hand numbers

- Each record has a fixed internal number (`id`). It never changes, and no other record gets it. The routes, the hand cards, the share links, the table events, the snapshots, and the AI results use it.
- The display number (`handNumber`) comes from the order of the hands. An insert moves the later numbers up. A delete moves them down.
- The current hand has an internal number before its save. After "Undo", the hand keeps that number.
- A snapshot after a hand that goes away ("Undo" or "Delete") is then after the hand before it. The same rule applies to the start and the end of a saved stage review.
- A sent hand card keeps the display number of the send. A saved AI text shows the display numbers of now. For a deleted hand, it shows "a deleted hand".

### Fold and tags

- A "Fold" with no input is "not recorded". It keeps its number, and the player can complete it later. A "Fold" with an input is a usual fold. P06 has one key "Fold" for the two (see "Page P06").
- A usual fold keeps the text and "Hero folds". The player does not write "f". The fold is after the last action of the text. Thus the hand has no missing item, and after the parse it is a "Fold" or a "Lose" ("AKo r2.5bb BB c" in CO: "Lose -2.5BB").
- The tags are "Key hand" (gold), "Turning point" (orange), "Question" (blue), and "Review later" (purple). Only the gold star has the functions of the old mark "Important": the order of the queue, and the selection of the key hands.
- P06 and P08 have the same panel with the four stars. On P08, each star saves at once. The lists show the texts of all the tags.

### Settlement and balance

- Net = pot won + bet not called − total paid in. The total paid in includes the blind and the ante of Hero. Thus a blind or an ante counts one time only.
- A net above 0 or a split pot is a "Win". A net below 0 is a "Lose". No chip change is a "Fold". If the App cannot calculate the net, the hand is "Pending".
- A call with no amount gets the last bet or raise before it, or the BB. Thus a new amount of a bet also changes the calls after it, the net, and the balance. Example: in hand 26, the raise 1,000 in the place of 800 gives "Call 1,000", the net +1,400, and the balance 24,600. An amount that the text or the player gives for a call stays.
- A fold decides a hand with no showdown. If Hero folded, the hand shows "Hero folded" and no winner. If each opponent of the record folded, Hero wins.
- The blind and the ante come from the position, the Level, and the type of the Ante. With the BB Ante (the preset value), only the BB pays the Ante. With an Ante for each player, each player pays it. They need no network.
- The balance is the last snapshot and the chip changes of the later hands. The App calculates it again each time. It does not keep a stored value, thus a second settlement of the same hand changes nothing.
- A pending hand stops the balance. The status bar then shows the last confirmed balance with "Pending". A new snapshot removes "Pending".
- A net that the player types replaces the calculated net. The result of the player has priority over the system decision.
- After a new result of the player, the App calculates the net for that result. Example: "Lose" in hand 26 gives -800 (-2BB) and the balance 22,400. If the App cannot calculate the net, the hand is "Pending: amount" until the player types it. Examples: a win for a "Fold" with no input, and a different result for a named hand of P18.
- An all-in of Hero with no amount uses the start chips of the hand. An all-in with three or more players waits for the player, because a side pot is possible.
- After a change of an action to "Fold" on P08, the App ignores the later actions of the same player. They show again when the player changes the fold back. Example: in hand 19, "Fold" of Hero on the flop gives "LOSE -1,000 (-2.5BB)".
- The start chips of a hand are the balance before the hand. If an earlier hand is pending, they are empty. A value that the player types on P08 does not change when an earlier hand settles later.
- "This hand and the start chips of later hands" makes the typed value the new base of the later hands and of the balance, until the next snapshot. The start chips that the player typed for a later hand stay. An empty value applies to this hand only.
- The opponents that the player adds with "+ Add" have no amounts. Thus a win or a loss against them stays "Pending: amount" until the player types the net result.
- The text "V" with no position in the hand stays "V". The net is then "Pending: position of V", because V can be the player of a blind.

### Limits of the data rules

- The prototype has no parse. The actions of a hand come from its standard record. A text with no standard record stays "Pending".
- The control of the "Ante type" is in the edit of P03. A change applies to the hands that start after it. With "Each player", the Antes that come from the preset "Ante = BB" are not known in the current Level and the later Levels. With "BB Ante", an Ante that is not known is the BB again. An Ante that the player typed does not change (M2-04-R9).
- A start chips value that the player typed for a hand and the later hands is not a chip change of a hand. The reconciliation thus puts its difference in the unexplained difference.
- An inserted hand goes directly after the selected hand. If a snapshot has its place after the selected hand, the inserted hand is after the snapshot.

## Page P06

The page uses the revised "Poker PRD Part 2" (M4-01, M4-02, M4-04, M4-08, M4-09, and sections 4.1 to 4.3) and its new drafts `P06-quick-input-v2-1` to `-6` (card POKER-61). The text of the page comes from the tables of the texts below the drafts.

### P06 Quick input

- Entries: "Continue" on P02 and P03, "Start tournament", and "Back to quick input" on P11 and P12. The page opens in the input state, with the poker keyboard and the caret at the end of the text. The first tap on a key writes text. A reload also opens the page in this way.
- The parts from top to bottom: the status bar, the strip (only when it is necessary), the last-hand strip, the title and the context line of the current hand, the box, the conversion bar, the poker keyboard, and the keys "Fold" and "Save + next".
- The full page shows with no scroll. The box takes the free height. On 360 × 640 pixels, the box has a minimum of about one line.
- The poker keyboard has the rows K1 to K6. The position keys use the number of players of the hand. The key of Hero has the mark "Hero". The keys H (Hero) and V (the main opponent) put their text into the box with no change to "ABC".
- "ABC" opens the system keyboard. Then a row with "Poker keys", "Fold", and "Save + next" shows above it. After the save, the poker keyboard shows again. The back control of a tool page (P04, P05, P09, P10) keeps the keyboard and the caret of the player.
- The context line shows the position, the players, and the chips, for example "CO - 9 players - 24,400 (61BB)". It also shows the Level when the hand started in a different Level. While an earlier hand is pending, it shows the last confirmed chips with "Pending".

### The end of a hand

A hand starts at its first key. At that moment, the App takes the Level, the blinds, the position, and the players of the hand. If the player deletes the full text, the next key takes them again. A calibration of the position always changes the current hand.

| Control | Result |
|---|---|
| "Save + next" | Saves the hand with its tags and prepares the next hand: a new number, an empty box, and no tags. The keyboard stays open. With no text, it is not available. |
| "Fold" with no text | One tap records the hand as "not recorded". The hand keeps its tags. |
| "Fold" with a text | Saves the text as a usual fold. The small text on the key gives the result: "not recorded" or "save as a fold". |
| The back control | Opens P03. A text becomes one Draft, and the Button moves. An empty box makes no record: the number and the tags stay. |
| "Undo" | Cancels only the last "Fold". A fold with a text gives the text and the tags back, so it has "Undo" only while the box is empty. A text of the next hand stays after the undo of a fold with no text. |
| The status bar, "History", and "Check" | P04, P05, P10, P09, and P08 do not end the hand. The number, the text, and the tags stay. A reload of the page also keeps them. |

- The Draft of an exit is the current Draft. "Continue" opens it with its text and its tags. If the player emptied the box, the text of the Draft shows again. "Save + next" and "Fold" then end the Draft, and the Button does not move again.
- P08 of the current Draft shows the newest text. "Complete" on that page opens the current Draft, as "Continue" does.
- With the condition "Phone storage: Full", "Save + next", "Fold", and the exit to P03 fail. The page shows "Not saved: the phone storage is full". The number, the text, and the tags stay. A retry makes one record.
- The end of a tournament keeps a text of the current hand as a Draft (Part 1, M1-01-R23). "End tournament" of the question P10-G also keeps the text of a different hand that is open on P06.

### Last hand, tags, and strips

- The last-hand strip shows the number, the status, and the text of the last hand, for example "#26 Win +3BB". A hand that waits for the parse shows "Saved" and "Pending". "Check" shows after the settlement and opens P08. "History 27" opens P09 with the segment that P09 showed last.
- "+ Add cards" opens the card keys in the place of the strip: the 13 ranks, "s", "o", and the delete key. Each key saves the cards at once, for example "72o f". "Done", or a tap on a different control, closes the card keys. A save closes them also when it fails. The input of the current hand does not change.
- "Tags" opens the panel with the four stars. Each star has a color and a text. The panel does not change the input, and it saves nothing.
- One strip shows at a time, in this order: a save that failed, the undo of "Next level" (SB-11), "Chips 0", a new snapshot, the calibration of the position, the set-up before the start, no network, and the break.
- The strip "Chips 0" shows when a settled hand makes the balance 0. "End tournament" opens the end panel of P03. "Re-buy" adds a Buy-in and opens P10 with the start chips in the box (P10-N). "Not now" closes the strip for this hand. A snapshot of 0 has its own question (P10-G).
- The strip of a break shows the countdown and "To complete 2". It opens the segment "To complete" of P09.

### A hand of the history and a missed hand

- "Complete" and "Edit text" on P08 open P06 with the text of that hand (`#/P06/22`, draft P06-X). A tap on a hand of the list "Not recorded" of P09 opens P06 in the same way. "Insert and write" on P09 opens P06 for a missed hand (`#/P06/past-hand`, draft P06-Y).
- The page then has only the key "Save", and no last-hand strip. "Save" goes back to P08, or to P09 for a missed hand. The Button does not move.
- The input of the current hand stays. The two inputs do not change each other.
- The back control keeps a typed text in the record of that hand. A missed hand with a text becomes a Draft. With no text, the App makes no record.
- The player selects the place of a missed hand on P09, before P06 opens (draft P09-J).

### Limits of P06

- The control "+ Add cards" shows only for a fold with no input. A different hand with no hole cards is not possible in the sample data, because each parsed text of a hand that Hero played has hole cards.
- Four sample texts have "H" or "V": `AKo r2.5bb V c / K72 b1200 V f`, `AKo r2.5bb BTN c / K72 b1200 V f`, `AKo r1k BTN c BB c / K72 b1200 V f`, and `AQs BTN r2.5bb H c`. A different text with "H" or "V" stays "Pending".
- After the "Re-buy" of the strip, P10 shows first, and then the set-up of the table (Part 1, M1-01-R11). "Set up later" and the back control of the set-up show P06 and keep the table, because the seat of Hero did not change.
- After the end of a tournament, P06 does not show. Thus "Complete" on P08 is not available then.

### Records without a parse

- The prototype has no AI parse. A hand that the player saved has the mark "To parse". With a network, the prototype then looks for the standard record of the text in the sample data. If it finds the record, the mark goes, and the hand settles. A hand with a missing item becomes a Draft.
- A hand that the App kept at the exit to P03 is a Draft. It counts as a hand "To complete".
- A text that the sample data do not have keeps the mark "To parse", and the hand stays "Pending".
- P08 shows the standard records of the sample hands (see "Page P08").

## Page P08

The page uses the revised "Poker PRD Part 2" and its new drafts `P08-hand-detail-v2-1` to `-10`. The drafts `-7` to `-10` (card POKER-61) give the title, the context, the header, and the controls of all the states. The text of the page comes from the tables of the texts below the drafts. The route has the internal number of the hand, for example `#/P08/19`.

### P08 Hand detail

- Entries: "Check" on P06, a row of P09, "View full record" of an own hand card on P14, "Send to Mika" on P15 (with the result strip), the back control of P15, and the links of P12, P18, and P19.
- The title shows the hand number, the marks "Draft" and "Added later", and the tags. One tag shows its star and its text. Two or more tags show their stars and the number, for example "Tags 2". With no tag, the control is "Tags".
- The context has the time, the Level, the blinds, the position, and the number of players, and then the start chips. Start chips that are not known show as "—".
- The header shows the result: "WIN", "LOSE", "FOLD", or "PENDING" with the chip change in chips and in BB. Below it, the four states show how far the hand is. They are not a verification state.

| State | Values |
|---|---|
| Record | "Saved", "Draft", or "Not recorded" |
| Parse | "Done", "Pending", "Failed", or "—" for a hand with no text |
| Hero | "In to end", "Folded", "Not in" (Hero did not play), or "Unknown" (before the parse, or when the App is not sure who did an action) |
| Chips | "Settled", or "Pending" with the necessary data, for example "Pending: result" |

- The body shows the text of the player ("Your text") and the standard record by street: Pre-flop, Flop, Turn, River. Each street has its cards, its pot, and its actions with the chips, the BB, and "total bet" or "added".
- A card has three shapes: rank and suit; rank only, with a dashed line; and an unknown card, with a dashed frame and "?". A fuzzy hand has "o" or "s" next to its cards.
- A field that is not sure has a background color and an underline, and the legend "Check this" shows. A value that comes from it also has them. The page does not show the names of the kinds of data (M4-11-R14). The page has no completeness level and no control to confirm all.
- The showdown shows the board, the cards of each player, the hand names, "Winner", "1st" to "3rd", or "Tie", and the system decision. "Your result" shows the result of the player with "Differs from the system decision", if necessary.
- The block "Chips" shows "Pot won", "Bet not called", "Total paid in", and "Net". A net that the player typed shows with the calculated net below it. A pending hand shows the blind and the Ante that Hero paid, and the data that the App needs.
- If each opponent folded, the row "Result" shows "Hero wins, no showdown". If Hero folded, it shows "Hero folded" and no winner.
- The box "Missing items" lists only the items that are missing: "Opponents still in the hand" and "Result: win / lose / split". A Draft also has "Stop completing".

### Controls of P08

Each control saves at once. Each tap is one user action.

| Control | Result |
|---|---|
| The tags of the title | The tag panel. A tap on a star saves it. "Done" closes the panel. |
| "Edit context", or a tap on a highlighted Level | The panel of P08-X: Level, SB, BB, Ante, players, position, and start chips. It shows the source of the start chips, for example "From: balance after hand 25". The box is empty if the App has no basis for them ("Hand 26 is pending."). "This hand only" is the preset option. "This hand and the start chips of later hands" also changes the later hands and the balance. |
| "Edit" of the result | The panel of P08-Z: "Win", "Lose", or "Split pot", and the net result. While the player types no net, the box and the line "Calculated" show the net that the App calculates for the selected result. The box is empty if the App cannot calculate it. A net that the player typed stays, and "Win" and "Lose" give its sign. "Save" with an empty box, or with the calculated value, gives the calculation back to the App. |
| The back control of the page or of the phone | An open pop-up, dialog, or panel closes, and P08 stays. With nothing open, the page before P08 shows. |
| A tap on a highlighted field | The readings (P08-E). A tap on a reading saves it and removes the highlight. "Enter a different value" opens the edit panel. For an action of "V" with two possible opponents, the panel lists the opponents (P08-AC). |
| A tap on an action | The edit panel (P08-F): the kind of the action, the amount in chips or in BB, and "Done". An empty amount is "Unknown". For a call, an empty amount means that the App calculates it. "Done" with no change of a calculated value saves nothing. |
| A tap on a card | The card panel: rank keys, suit keys, and "Done" (P2-Q34). A second tap on the selected suit removes it. |
| "+ Add" | The values of the item in place. The result has "Win", "Lose", and "Split pot". The opponents have the position keys. A tap on a value saves it. A tap on the saved opponents opens the keys again, for one more opponent. |
| "Complete" or "Edit text" | P06 with the text of the hand and the caret at the end. "Save" goes back to P08. "Complete" shows for a Draft and for a hand that is not recorded. The other hands have "Edit text". |
| "Type your net result" and "Save" | Only for a hand that the App does not settle, for example a side pot ("Needs your check", P08-J). The box opens the text keyboard of the phone, because the number pad of Safari on iOS has no minus sign. |
| "Stop completing" | The hand leaves the queue "To complete". The content does not change. |
| "Retry" (P08-H) | The failure goes. The page then shows what the sample data give for the text. |
| "Delete" | The confirmation (P08-P). "Delete" removes the record and shows P09. The display numbers of the later hands move down. |
| "AI review" | P11. It starts the review of a hand that has none (see "Pages P11 and P12"). |
| "Send to friend", "Share outside" | The two pages of P15. Each page has its own preview (see "Pages P15 and P17"). |

### Missing information

- If the hand has a missing item, "AI review", "Send to friend", and "Share outside" open the pop-up "Missing information" first (P08-U, P08-V). It lists only the missing items of this hand. The App never opens it at a save.
- For the AI review, the keys are "Cancel" and "Add now". The review waits for the items. For a share, the keys are "Add now" and "Share anyway". "Share anyway" opens P15, and the card shows the items as "Unknown".
- "+ Add" adds an item in place. After the last item, the App closes the pop-up and continues with the request of the player. "Add now" opens P06 with the text of the hand. After "Save", the App shows P08.
- A tap outside the pop-up or the back control of the phone closes it, and P08 stays. The items that the player added stay.
- Before the parse, the App does not know which items are missing. Thus no pop-up shows. P11 lists the items after the parse (P11-O).
- A review that waits or is ready opens at once, with no pop-up.

These hands have controls that are not available. A line above the controls gives the reason:

| Hand | Controls that are not available | Line |
|---|---|---|
| The current Draft, with no fold of Hero, no showdown, and no result in its record | "AI review" and the two shares | "Save this hand first" |
| A hand that Hero did not play | "AI review" | "AI review needs a hand that you played." |
| A hand that is not recorded | The two shares. "AI review" opens P11 with "Not enough data". | "No record to share" |
| A hand with a failed parse | "AI review" | None: the box "Parse failed" has "Retry". |

With no network, the three requests stay available. P11 and P15 show what waits for the network.

### Standard records of the sample hands

- The prototype has no AI parse and no hand evaluator. The file `js/sample-data/standard-records.js` has the standard record of each text that the drafts of P08 show, of the example hands 1, 2, and 3 of section 4.3, of the completed Draft #26 (M4-10-A5), of "72o f", of each recorded hand of #1 to #27, of the current Draft "AKo r2.5bb" (P11-P), of the texts with "H" and "V" (P08-AC), and of hand 29 (a hand that Hero did not play, P11-Q).
- A hand whose text is in the file shows its standard record. Example: the hand that a player saves with the text of example hand 1 shows the standard record of example hand 1.
- The standard records of the named hands of P18 and P19 are not for a typed text. They apply only to their sample records (see "Sample data of P18 and P19").
- A hand whose text is not in the file shows the page of P08-AA with "Parse: Pending". With a network, the line "The prototype has no parse for this text." takes the place of the network text.
- Without network, a hand that waits for the parse shows the page of P08-AA.
- The drafts P08-J to P08-N use the hands #15, #9, #17, #10, and #7 with showdowns. In the sample data these hands are other records. The tool "State list" puts the records of the drafts in their place only for these states. It does the same for the earlier hands #21 (P08-D, P08-E) and #26 (P15-C). The drafts P08-R to P08-AC replace P08-B, P08-C, P08-G, P08-O, and P08-Q.
- The net has a maximum of one digit after the point in BB, as the status on P06 and P09, for example "+8.8BB".
- The draft P08-L shows the net +2,550. The formula gives +2,625: the pot of 4,650 minus 2,025. The prototype shows the calculated value. A split pot (P08-K) also has a calculated net.

### Limits of P08

- The pot and the Showdown decision are sample data. After a change, the prototype does not calculate them again. The calls, the net, and the missing items are calculations: a new amount, a new kind of an action, or a new result changes them. Example: a new suit of the BTN cards in P08-M does not change the system decision.
- A change of a fold can decide the hand. Then the showdown, the result, and the net of the sample data do not apply. If no fold decides a hand with no showdown after the change, the result is missing, and the hand is a Draft.
- After a change of the text on P06, the page shows the standard record of the new text, if the file has one. The changes of the player stay for the fields that the new record also has.
- After "Send to Mika" on P15, P08 shows the strip "Sent to Mika" with "Go to chat" above the buttons (P15-AD). A different page removes the strip. After "Share outside" there is no strip: the result shows on P15.
- No draft gives the panel for the opponents, the source texts "From: chip snapshot at 16:08", "You typed this value.", and "No chip count before this hand.", and the line "The App needs: amount.". They are of the prototype.
- P11-P shows no box "Missing items" for the current Draft. The prototype shows it, because P08 must list the missing items (M4-10-R5).
- "+ Hand" on P14 opens the same pop-up "Missing information" for a hand with a missing item.
- The key "AI review" shows the state of the review of the hand: "AI review", "AI review · in progress" with a spinner (P11-J), or "AI review · ready" with a check mark (P11-K). After a failure or a time-out, the key is "AI review" again (M6-01-R22).
- After the end of the tournament, "Complete" and "Edit text" show "This control is not in the prototype yet.", because P06 shows only during a tournament.

## Pages P09 and P10

The pages use the revised "Poker PRD Part 2" and its new drafts `P09-hand-list-v2-1` to `-5`, and `P10-chips-v2-1` to `-5`. The drafts of the card POKER-61 (`P09-hand-list-v2-3` to `-5`, `P10-chips-v2-4` and `-5`) replace the earlier states with the same content. The save-failed notice uses the draft `M8-01-save-failed-v2-1` of "Poker PRD Part 3". The text of the pages comes from the tables of the texts below the drafts.

### P09 History

- Entries: "History" on P06 opens the segment that P09 showed last. "To complete" on the strip of a break opens the segment "To complete".
- The statistics and the segments stay at the top. The list scrolls below them. "Add a past hand" stays at the bottom.
- The statistics count the records (M5-04): coverage = recorded hands ÷ all hands, and completeness = recorded hands with no missing items ÷ recorded hands. With no record, the two values show "—".
- A recorded hand has a text or hole cards. A "Fold" with no input is not recorded. After "Stop completing", a hand counts as complete only when it gets its last missing item.
- "All" shows all the hands, the newest first. "To complete" shows all Drafts, the Drafts with the gold star first (M4-10-R1, R2). A hand that is not recorded is not in the queue. A row of the queue also shows the Level and the missing items.
- A row has two lines: the number, the time, the position, and the status ("Win +3BB", "Lose -2BB", "Fold", or "Pending"); then the text or "not recorded", the marks, and the tag. The marks are "Added later", "Draft", "To parse", and "To calibrate". Two or more tags have their own line. Each star has its text.
- A tap on a row opens P08. P09 has no "Export": the export is not in the product (card POKER-47).
- "Filter" opens the panel with the four tags (P09-I). With one or more tags, the list shows the hands that have one of them. The filter does not change the numbers, the statistics, and the queue "To complete". Thus a tap on a tag shows the segment "All", and the segment "To complete" removes the filter. The filter stays after P08. A new entry of P09 shows all the hands.
- "Delete" on P08 removes the record and shows P09 with the new statistics.

"Add a past hand" opens a panel with two methods (P09-J):

| Method | What occurs |
|---|---|
| "Complete a hand that is not recorded" | P09 shows only the hands that are not recorded (P09-K). A tap on a hand opens P06 with the key "Save". After "Save", P08 shows the hand. The number, the time, and the context stay. |
| "Insert a hand that I missed" | "After hand" gives the place of the new hand. The preset place is after the last hand. The preview shows the new numbers. "Insert and write" opens P06 (P06-Y). After "Save", P09 shows the new row (P09-L). |

- The preview changes no data. The numbers move only at "Save". "Cancel" and the back control with no input change nothing.
- The preview does a real insert on a copy of the data. Thus it always agrees with the numbers after "Save".
- An inserted hand has the marks "Added later" and "Draft", and the Level and the blinds of the hand before it. The Level has a highlight, because it is not sure. The row shows no time and "position unknown".
- The tags, the shares, and the AI reviews stay with their hand. A sent card keeps its number.
- With no hand, the panel opens, but the two methods are not available, because a missed hand goes after a hand.

### P10 Chips

- Entries: the chip zone of the status bar on each on-site page, each "Re-buy", and "Record chips" on P12. P06 has no other entry (O3).
- P10 opens with the balance at the top, "Correct the balance" in the input state, and the number pad: 1 to 9, 0, ".", "k ×1000", and the delete key. A key acts at the touch start, as the keys of P06.
- "Balance now" shows the balance and its parts (P10-J): the last snapshot, then each later hand with its number, its kind, and its chip change, for example "#25 blind and ante -800 (-2BB)". The hands with no chip change are one line, for example "#24, #27 fold 0". The sum of the lines is the balance.
- Start chips that the player typed on P08 for a hand and the later hands are one more line, for example "#26 start chips, typed +300 (+0.8BB)". With no snapshot, they are the first line, for example "#26 start chips, typed 23,200 (58BB)".
- With a hand that waits, the page shows "Pending" (P10-K): the last confirmed balance and its last hand, the blind and the ante that Hero already paid in the later hands, and each hand that waits with the missing data. "Open" opens the hand on P08. A balance below 0 also shows "Pending" and asks for a snapshot (M5-05-R12).
- A highlight shows a line and a balance that come from a field that is not sure (M5-05-R7).
- A new Level changes only the number of BB of the balance. Each line keeps the BB of its hand.
- During the input, the page shows the chips and the BB depth of the value ("= 24,400 (61BB)"), the difference to the balance ("From the balance now: 0"), and the change from the last snapshot ("From the last snapshot: +400 (+1BB)"). With no snapshot, the second line does not show. While a hand waits, the first line uses the last confirmed balance.
- A value that is not a number shows "Not a number. The App did not save it.", and "Save snapshot" is not available (P10-E).
- "Save snapshot" saves the snapshot and goes back to the page before P10. The snapshot is then the balance, and "Pending" goes. The difference goes into the unexplained difference. That page shows the result strip. P06 shows it as its one strip (draft P10-L). It goes at the next key, at the next record, or at the next page.
- An earlier hand that settles after the snapshot changes only the reconciliation, not the balance (M5-05-A8).
- The status bar shows the chip balance and the BB depth now (see "Data rules"). With no snapshot, it shows "--".
- A snapshot of 0 shows the question "You are out of chips" on the page before P10 (P10-G). "Re-buy" adds a Buy-in with the amount of the last Buy-in and opens P10. "End tournament" opens the end panel of P03. The close control keeps only the snapshot.
- After a "Re-buy", the box has the start chips and the mark "Re-buy" (P10-N). The player can change them. After "Save snapshot" or the back control, the set-up of the table shows (Part 1, M1-01-R11). The mark stays until the next snapshot. That snapshot has the mark "Re-buy" in the list, and the reconciliation has no interval between it and the snapshot before it.
- After the delete of the snapshot of a "Re-buy", the snapshot after it gets the mark "Re-buy". With no later snapshot, P10 asks for the new chips again.
- The back control makes no snapshot. A typed value stays. At the next entry, P10 shows it with the note "Not saved last time" (P10-H). The note goes at the next key press.
- "Curve, reconciliation, snapshots" shows the second part of the page (P10-M): the chip curve, the reconciliation table, and the snapshot list. "Record chips" goes back to the input.
- The chip curve is a line chart of SVG elements. It has one column for each Level from the first snapshot to now, and one point for each snapshot. It uses only the snapshots.
- The reconciliation table has one row for each interval between two snapshots, the newest first: measured change, ledger change, and unexplained difference, in chips and in BB. The BB of an interval is the BB of the later snapshot (P2-Q26).
- The ledger change is the sum of the chip changes of the settled hands in the interval. It includes the blinds and the antes. A row gives the settled hands ("known") and the pending hands. A highlight shows a ledger that comes from a field that is not sure (M5-03-R7).
- "Edit" opens the edit panel of a snapshot (P10-D): "Save" changes the chips, and "Delete snapshot" deletes it with no confirmation.

### Save-failed notice (SF-1, SF-2)

- The tool "Conditions" has the condition "Phone storage" with the values "Available" and "Full".
- With "Full", the saves of P06 and "Save snapshot" on P10 show the notice "Not saved: the phone storage is full". The input stays, and the control stays available. With "Available", the next tap saves.

### Sample data of P09 and P10

- The hands #1 to #27 and the 4 snapshots come from the card POKER-61. The statistics give the numbers of the layout L8: 9 recorded, 18 not recorded, 2 Drafts, coverage 33%, and completeness 78%.
- The balance is 24,400 (61BB), as in the layout L13: 24,000 − 800 (#25) + 1,200 (#26).
- The reconciliation gives the numbers of the draft P10-M.
- The states P09-G to P09-N and P10-J to P10-N have the numbers of their drafts. The states of the earlier drafts that still apply (P09-F, and P10-D to P10-I) have the numbers of the new sample data.

### Limits of P09 and P10

- The prototype has no parse. The missing items of a Draft come from its standard record. Else the row shows "Missing: shows after the parse".
- A new record and a new snapshot get the clock time of the phone. The reconciliation puts a record in an interval by the order of the records, not by the time.
- On a small phone, a long list of parts scrolls in the upper part of P10. The input is always visible.
- A save that failed applies only to the saves of P06 ("Save + next", "Fold", "Save", and the back control with a text) and to "Save snapshot" on P10. The other saves do not fail.

## Pages P01, P02, and P03

The pages use the revised "Poker PRD Part 1" and its new drafts `P01-account-v2-1` and `-2`, `P02-tournament-list-v2-1` and `-2`, and `P03-tournament-info-v2-1` to `-5`. The drafts of the card POKER-58 (`P03-tournament-info-v2-4` and `-5`) replace the states P03-B, P03-C, and P03-F, and most of P03-H. The text of the pages comes from the tables of the texts below the drafts. The route of P03 has the ID of the tournament, for example `#/P03/tournament-2026-11-28`. The route `#/P03/new` is the new tournament (P03-A).

### P01 Account

- Without an account, P01 shows "Sign up" or "Sign in" (P01-A, P01-C). The box "Sign-in method" has no control, because the sign-in method has no decision.
- The prototype has no account server. The account is only the nickname, and it stays in the browser. P01 asks for no personal data.
- A nickname has 2 to 16 characters: letters and digits (the hint of the drafts). The nicknames of the sample friends of Part 3 are taken, for example "Leo88". The page then shows "This nickname is taken. Use a different one." (P01-E).
- After the sign-up or the sign-in, the App shows P02 (M10-01-R3). The sign-in gives the sample account "Jay".
- With the condition "Network: Off", "Sign up" and "Sign in" are not available (P01-F). With the condition "Sign-in: Fails", "Sign in" shows "Sign-in failed" (P01-C).
- With an account, P01 is the profile (P01-B): the third entry of the tab bar. "Edit" opens the edit of the nickname (P01-D). After a message, "Save" is not available until the text changes (P01-E). Without a network, the nickname does not change.
- "Privacy notice" shows a short message of the prototype, because the PRD gives no text for it.
- P01 has no "Sign out" and no "Delete account". They have no decision.

### P02 Tournament list

- The card "In progress" shows the name, the game, the Level, the blinds, and the number of hands. This number includes the hands that are not recorded. "Continue" opens P06 with the current Draft or the current hand (O8). A tap on the card opens P03 of the tournament.
- The summary counts the ended tournaments with a recorded prize (M1-04). It shows the tournaments, the cashes, ITM%, FT%, Winner%, and one group of amounts for each currency. It does not add amounts of different currencies. It shows the number of ended tournaments that it does not count.
- The selector of the period opens P02-C: "All tournaments" or "Date range" with "From" and "To". "Apply" changes only the summary. The list does not change. Dates that are not valid show a message.
- "Ended" lists the ended tournaments, the newest first. A row shows the Buy-in, the prize, and the net result with the currency. A row opens P03.
- "+ New tournament" opens P03-A. With a tournament in progress, it shows the question P02-F first. "End it and start a new one" shows the panel of the end (P03-M) of that tournament, then P03-A (P1-Q31). "Cancel" changes nothing.
- With no tournament, P02 shows "No tournaments" (P02-B). With no ended tournament, P02 shows no summary.

### P03 Tournament information

- P03-A: the name ("2026-12-02 MTT NLH" for a tournament of today), the date of today, the game "NLH MTT", the currency of the newest tournament, the optional Buy-in, and the optional starting chips. "Start tournament" saves the tournament and shows P06. The back control of P06 then opens P03. The new tournament has the default structure. Its clock is not synced and its table is not set (SB-2).
- The starting chips make the first chip snapshot "Starting chips" (M5-01-R14). A Buy-in that is negative or not a number shows a message, and the App makes no tournament.
- P03 of the tournament in progress shows the status bar. P03-A, the edit, and an ended tournament do not show it.
- A tournament in progress has the row of the current hand at the top: "Hand 28", the mark "Draft" and the text of the current Draft, and "Continue" (P03-J, P03-K; M1-01-R17). "Continue" opens P06, the same as "Continue" of P02.
- The section "Review" (M1-01-R18) has three rows in progress. "Stage review" shows the default stage, for example "L4 to now", and opens P12. "Tournament review" and "Result card" show "after the end", and a tap does nothing. After the end, the section has "Tournament review" (P18) and "Result card" (P19).
- "History" shows the number of the hands, for example "27 hands", and opens P09. The row of an ended tournament that is not the tournament of the session has no tap (see "Limits of P01, P02, and P03").
- "Basic record" shows the date and the game, the status, the start time, the entries, the starting chips, the type of the Ante, and the total of the Buy-ins. "Entries" shows only when the tournament has a value.
- "Edit", "Starting chips", and "Ante type" open the edit (P03-N): the name, the date, the starting chips, the currency, and the type of the Ante. The list of the currencies has USD, EUR, and CNY (P03-H). A change of the currency does not convert the amounts.
- The type of the Ante is "BB Ante" (the default) or "Each player" (M1-01-R20). A change applies to the hands that start after it. The earlier hands and their net do not change.
- "Buy-ins" opens the panel "Buy-ins and prize" (P03-L): the Buy-ins with their times, "+ Add a Buy-in", the prize, and the financial summary. A Buy-in opens the panel P03-D: "Delete this Buy-in" (no confirmation) and "Save". "+ Add a Buy-in" opens the same panel with no delete key. A new Buy-in has the time of the save. The close control of P03-D goes back to P03-L.
- "End tournament" opens P03-M: the prize, the result ("No final table" is the default), "Skip", and "End tournament". An empty prize is "not recorded". "Skip" ends the tournament with no prize and no result: P03 shows "Not recorded", and P18 and P19 show "Unknown". The player can add the two values later on P03.
- After "End tournament" or "Skip", the clock and the quick input stop, and the result card (P19) opens (M1-01-R21). The back control of P19 opens P03. No control and no route opens P06 of the ended tournament.
- The strip "Chips 0" of P06 opens the same panel (see "Page P06").
- A tournament in progress has "End tournament" and "Delete tournament". An ended tournament (P03-O) has "Open again" and "Delete tournament". P03 has no "Export" (card POKER-47).
- "Open again" sets the tournament in progress. Its data do not change. If a different tournament is in progress, the App shows "Only one tournament can be in progress." and nothing changes.
- "Delete tournament" shows the confirmation P03-G with the number of hands. "Delete" removes the tournament and shows P02 with the new list and the new summary.
- The question "You are out of chips" after a bust (P03-E) is the question of P10-G. Its close control says "Close this window to undo the bust." When the tournament has no Buy-in, "Re-buy" asks for the amount (P03-I): "Skip" closes the question, and "Save" adds the Buy-in. Then P10 shows, and after it the set-up P05-A (M1-01-R11).

### Sample data of P01, P02, and P03

- Each situation with an account has 14 ended sample tournaments. The 6 tournaments of the drafts are in November. The draft gives no date for "Side Event": the prototype uses 2026-11-14.
- 8 more tournaments are in September and October (`earlierTournaments` in `js/sample-data/part1.js`). With them, the summary of all tournaments gives the numbers of the draft P02-A in the situation "In progress": 13 counted, 1 not counted, 3 cashes, ITM% 23%, FT% 8%, and Winner% 0%.
- The period 2026-11-01 to 2026-11-30 gives the numbers of the draft P02-D: 5 counted, 2 cashes, 40%, 20%, and 0%.
- In the situation "Ended", the tournament "2026-11-28 MTT NLH" is also ended with a prize of USD 2,400. Thus the summary counts 14 tournaments.
- The states P02-D and P02-E remove the tournament in progress, because the drafts show no card "In progress".
- An ended sample tournament has no records in the prototype: "History" shows "0 hands". After "Open again", it has no records.

### Limits of P01, P02, and P03

- A new tournament has no "Entries" until a scan of the clock gives them (P04).
- The date fields use the date control of the browser. The browser shows the date in its own format.
- P08, P09, and P10 show only the records of the tournament of the session. After a new tournament starts, the App keeps the records of the tournament that ended, but the row "History" of that tournament has no tap. "Open again" makes it the tournament of the session again, if no other tournament is in progress.

## Page P04

The page uses the revised "Poker PRD Part 1" and its new drafts `P04-clock-sync-v2-1` to `-4`, `P04-structure-v2-1` to `-6`, and `SB-status-bar-v2-2`. The text of the page comes from the tables of the texts below the drafts.

### Local clock

- The tournament keeps the end time of the current Level or break. The countdown of the status bar comes from it, so a reload of the page does not stop the clock (M2-07-R3).
- A sample situation and a listed state start their countdown when the page shows them first.
- At 0, the App goes to the next Level or break of the structure with no question and no reminder (M2-08-R1, R8). After a reload, it goes directly to the item of the present time (R9).
- After the last Level, the Level and its blinds stay, the countdown shows "--:--", and the clock zone shows "Structure ended" (SB-8, R13). The App does not guess the next blinds. P04 then opens with the next Level and the focus in the empty box of the SB (P04-AB, M2-08-A12).
- A time left that is not known shows "--:--", and the App does not change the Level (M2-03-R7).
- A hand keeps the Level and the blinds of the time of its record. A change of the clock or of the structure does not change the records.
- The registration closes automatically at the end of the item of "Registration closes", if the player did not record it (M2-08-R16). The setting follows its Level or its break when the numbers change. After a delete of its Level, it goes to the item before it.

### P04 Clock and structure

- Entries: the clock zone of the status bar, and "Scan clock" and "Enter manually" of the bar before the start (SB-2). Both keys open P04-A.
- "Clock sync" shows the scan and the manual input as two options (P04-A). The camera area is a gray block. The prototype does not ask for the camera permission.
- The shutter key shows "Reading the clock…" (P04-F) for a short time, then the result (P04-B). "Enter manually" shows the manual input at once.
- The result shows all its fields. A tap on a field changes it in place (P04-J). An Ante that is not on the photo comes from the structure ("From structure"). With an unknown BB, "Confirm and start timer" is not available until the player types the BB (P04-K).
- The result obeys the rules of a Level (M2-05-R5). The SB and the BB must be more than 0. If the BB is less than the SB, the BB has the mark "Check" (M2-01-R5). The page then shows "BB must not be less than SB.", and "Confirm and start timer" is not available until the player types a correct value. The next blinds obey the same rules.
- "Confirm and start timer" and its message change while the player types in the box of a field. After the player types the missing BB or a correct value, one tap on the key confirms (M2-02-R2). A typed text that is not a correct value does not stop the key. The tap then shows the message of that value.
- "Confirm and start timer" saves the values, starts the countdown from the time of the photo, and goes back to the page before P04. Other values of a Level of the structure change that Level from this time (M2-02-R7). The structure then has the source "Custom". If the values agree with the structure, the change log gets no entry.
- "Enter manually" during a reading does not stop the reading. If the player then confirms a Level or taps "Next level", the result is older than this input. The App does not use the result (M2-09-R7).
- At the next opening of "Clock sync", P04 shows "The scan is older than your input." and "The App did not use it." (P04-AA). The message goes when the player leaves P04.
- The manual input: "–" and "+" select the Level. A Level of the structure fills in its blinds and its full duration. For a Level that is not in the structure, the player types the SB: the BB shows 2 × SB, and the Ante shows the BB, with a dashed box (P04-L). The current Level shows the time left at the opening of the page; if the player keeps the Level and this time, the countdown continues. With the Ante type "Each player", the App gives no Ante: the page shows "Each player: type the Ante." (P04-AC). An empty Ante is not known, and the status bar shows "—".
- "Next level" saves at once and goes back to the page before. That page shows the strip "Now in L6" with "Undo" for 10 seconds (SB-11). After the last Level, "Next level" opens the manual input of the next Level (P04-L).
- "Structure" shows the source of the structure, the Levels and the breaks, the milestones, and the change log (P04-C, P04-U). A Level that is over is gray. The current Level has the mark "Now". A tap on the row of a later Level opens its edit (P04-V). A tap on a later break opens its duration and "Delete this break".
- A tap on the current Level opens "Confirm the Level now" (P04-W): the Level, the time left, and the blinds. "Confirm" starts the clock with these values and goes back to the page before P04. "Cancel" changes nothing (M2-05-R4).
- The edit of a Level shows the message of a value that is not correct, and "Save" is not available (P04-Q).
- The edit has "Add a level before", "Delete this level", and "Delete this level and all later levels". They have no confirmation (P1-Q32). The page shows a preview of the new numbers, for example "L8 becomes L7" (P04-V, P04-Y).
- After a delete of L7, the old L8 is the new L7 and keeps its blinds and its duration (P04-X). A break keeps its place. The clock of the current Level continues, and the records keep their Level.
- The preview, the list, the status bar, "Next level", and the automatic change read the same Levels (`tournament.structure`).
- "+ Level" adds a Level after the last Level. "+ Break" adds a break (P04-O). "Same duration" changes all later Levels (P04-P). Each change adds an entry to the change log (P04-Z). An entry shows the numbers from before the change.
- "Registration closes" opens a list of the Levels and the breaks. "Registration closed" and "In the money" save the time of the tap. "Edit" changes the time.
- "Scan sheet" and "Choose image" open a simulated camera or photo library (a prototype tool). The App then shows "Reading the structure sheet…" (P04-R) and the result (P04-E). The player can change a value, add a row, delete a row, and add an image. "Use this structure" changes the source to "Structure sheet".
- The scan of a structure sheet stays when the player leaves P04. The segment "Structure" shows it again.
- "Use a past structure" shows the list of P04-T. A tap copies the structure of that tournament, and the source changes to "Past tournament". The past tournament does not change.
- With the condition "Network: Off", the scan of the clock (P04-G) and the scan of a structure sheet (P04-S) are not available. The manual input and the other controls operate.
- The condition "Clock scan" gives the result of a scan: "Result", "Result with unknown BB", "Scan failed" (P04-H), or "No camera access" (P04-I).
- After a failed scan, the manual input gets the values that the App found: L5, 200/400/400, and an empty time left (M2-01-R8, P04-H). The player can scan again, or change the values and confirm.

### Sample data of P04

- The scan result is the sample state of Part 1: L5, 12:34, 200/400, next blinds 300/600/600, average stack 31,200, 148 players left, 412 entries, 54 places paid, next break 42:34.
- In the situation "In progress", "now" is 16:17:26 of the sample day: L5 with 12:34 left, from the start at 14:00. The change log has the entry "Default structure used", and the registration closed at the end of L4 (16:00). The draft shows 15:32.
- The structure sheet has two sample images: L1 to L10 with the break after L6, and L9 to L12.
- Three ended tournaments have a structure for "Use a past structure": "Main Event Day 1" (structure sheet), "2026-11-09 MTT NLH" (custom structure), and "Deep Stack" (structure sheet).

### Limits of P04

- The prototype has no camera and no recognition service. Each scan gives the sample result of the drafts.
- The scan of a structure sheet always succeeds. The prototype has no state for a failed scan of a sheet (M2-10-R10).
- The App does not save the start and the end of each Level and break for the stage review (M2-08-R15). The card for P12 uses them.
- The time of the clock comes from the clock of the phone. The sample records keep the times of the drafts.

## Page P05

The page uses the revised "Poker PRD Part 1" and its new drafts `P05-table-position-v2-1` to `-6` and `SB-status-bar-v2-1`. The text of the page comes from the tables of the texts below the drafts.

### Position rules

- A seat has three states: occupied, empty, and sit-out. A sit-out seat is in the rotation. An empty seat is not in the rotation (M3-02-R5).
- The position of Hero comes from the Button seat and from the seats in the rotation (M3-03). The names come from the table in section 4.3 of Part 1. The status bar shows "MP" for UTG+1 to UTG+3. The option lists show MP1 to MP3.
- The Button moves after each record of a hand or a fold. The undo of a fold moves it back. A delete of a record and a past hand do not move the Button.
- The table keeps the SB seat and the BB seat of the last hand. The next hand comes from them with the TDA Dead Button rules (M3-03-R11 to R13): the BB moves to the next player in the rotation, the SB is the BB seat of the last hand, and the Button is the SB seat of the last hand. An empty seat there gives a Dead SB or a Dead Button.
- With a Dead SB or a Dead Button, the players before the Button get the names CO, HJ, LJ, and so on, from the Button backwards. Part 1 gives no names for this case.
- After a change to a smaller table, a seat of the last hand can be gone. The rules use it as an empty seat after the last seat. The Button then stays on the last seat of the table.
- The position keys of P06 (K1) use the number of players in the rotation (P06-V, P06-W).
- The unit tests in `tests/table-rules.test.js` use the acceptance examples A1, A2, A3, and A10 to A13 of section 4.3. The tests in `tests/table-type-change.test.js` use A12 to A16 of section 4.2.

### P05 Table and position

- Entries: the position zone of the status bar, and "Set up table" of the bar before the start (SB-2). If the table is not set, P05 shows the set-up (P05-Q).
- The page shows the table type, for example "9-max", and "Players now: 8" as two values (P05-I, M3-01-R9). The App calculates the players from the seats: a sit-out player counts, an empty seat does not. The player does not type this number.
- Set-up: the table type (6-max to 10-max, default 9-max), and the three steps "1 Your seat", "2 Button seat", and "3 Seat states". After a tap on a seat in step 1 or 2, the page goes to the next step. A tap on a step goes back to it. In step 3, a tap on a seat changes its state: occupied, empty, sit-out.
- "Button not known? Choose your position:" shows after the player selects the seat of Hero. A position gives the Button seat (P05-C, M3-01-A2).
- The set-up keeps the position that the player selects (M3-01-R4):
  - After each change of a seat state, of the seat of Hero, or of the table type, the set-up calculates the Button seat again from the seat of Hero and the position. Example: seat 5, "BB", and seat 4 empty give the Button in seat 2.
  - The set-up keeps the name of the table of positions. Thus "MP1" at 9 players stays UTG+1, and the status bar shows "MP" at 8 players.
  - If the new number of players does not have the position, the set-up has no position and no Button seat. "Done" is not available until the player selects a position or a Button seat.
  - A tap on a Button seat in step 2 removes the kept position.
- "Done" saves the table and goes back to the page before. "Set up later" saves no table: the position is "—" (unknown).
- After "Move table" or "Re-buy", "Done" and "Set up later" keep the earlier table in the data of the tournament (M3-02-R7). The earlier table keeps its seats and its events, with the time and the next hand of the move. P05 does not show the earlier tables. The new table starts with no events.
- Table events (P05-K): a tap on an occupied seat shows "Bust", "Sit out", and "Left (empty)". A tap on an event saves at once, and the page stays on P05. A tap on a sit-out seat records "back in seat" at once (M3-02-R12).
- A tap on an empty seat opens a panel with "Seat filled" and "Cancel" (P05-J). The tap on the seat and "Cancel" change nothing (M3-02-R13).
- "Starts from" shows after the first key of the current hand (M3-02-R14). It is in the menu of a seat, in the panel of an empty seat, in "Change seat", and in the list of the table types.
  - "next hand" is the default value. The current hand keeps its number of players and its position. The next hand uses the new seats.
  - "this hand" also changes the number of players and the position of the current hand. The input stays.
  - Before the first key of the current hand, a change applies to the current hand at once.
  - The table shows the new seats at once. "My position now" always belongs to the current hand (M3-04-R5).
- Press and hold on a seat shows all the events of the seat (P05-F). A sit-out seat shows "Back in seat" and "Bust". The menu of the browser does not open. A second tap on the seat of an open menu closes the menu.
- "Recent events" is below the positions and shows the events, the newest first. The newest row has "Undo" (P05-I). A tap on a row opens the edit (P05-G): "Time" and "Before hand". "Save" is not available while a value is not correct. "Delete event" has no confirmation (P1-Q32).
- A tap on the table type opens the list of the five types (P05-L). A larger table gets empty seats. The other seats, Hero, and the Button stay (M3-02-R15).
- A smaller table loses its last seats (M3-02-R16). If they are empty and have neither Hero nor the Button, the table changes at once. Else the page asks one question at a time:
  - For a player: "Choose a new seat" or "Player left" (P05-M, P05-N). For Hero: only "Choose a new seat". If the smaller table has no empty seat, "Choose a new seat" is not available.
  - For the Button: a tap on its new seat, or the position of Hero now (P05-O).
  - The table type changes after the last answer (P05-P). "Cancel" and the back control keep the table type and all the seats.
- The change of the table type is one event, for example "9-max to 8-max". "Undo" gives the table type, the seats, and the Button back (P1-Q50).
- An event changes the table from its hand. The hands that the player ended before do not change.
- The menu of the Hero seat (P05-D): "Move table" opens the set-up with the same table type. "Change seat" shows P05-H: a tap on an empty seat is the new seat of Hero, and the old seat becomes empty. "Bust" shows the question of P03-E.
- After a bust of Hero: "Re-buy" adds a Buy-in with the amount of the last Buy-in. Then P10 shows, and after it the set-up (P05-Q). With no earlier Buy-in, the amount of P03-I comes first. "End tournament" shows the end panel of P03-M. The close control removes the report of the bust: the table and the Buy-ins do not change.
- Calibration: a tap on a position below "My position now" saves it and goes back to the page before (M3-04-A2). In the calibration strip SB-5, a tap on a position saves it at once, and the strip goes (M3-04-A1).

### Sample data of P05

- The sample table of POKER-20: 9 seats, Hero in seat 5, the Button in seat 6, and seat 3 sit-out. At the set-up, seat 7 was empty. The two table events are "14:40 - Before hand 5 - Seat 7 seat filled" and "15:02 - Before hand 8 - Seat 3 sit-out".
- The states P05-I to P05-N and P05-H have the event of the drafts "16:16 - Before hand 28 - Seat 4 bust". In the states P05-J to P05-N and P05-P, hand 28 has an input, so "Starts from" shows in the panels.
- The state P05-O is at hand 31, after three folds with no input. The Button is then on seat 9.
- The states P05-Q and P05-C use the situation "Before the start". Its clock is not synced, so the status bar shows SB-2. The drafts show a status bar with L1.

### Limits of P05

- Part 1 gives no time after which the position becomes "to calibrate" (P1-Q9). The prototype has no time rule. The state SB-5 and the test task T07 with the bar set the mark.
- A position in the text of a hand does not calibrate the table (M3-03-R10). The prototype has no parse of the position.
- A new player between the SB and the Button is not a case of the rules. The player calibrates the position (M3-03-R13, P1-Q29).
- "Move table" and "Set up later" do not have "Starts from". After "Move table" during a hand, the new table applies at once, and the current hand keeps its position.

## Pages P11 and P12

The pages use the revised "Poker PRD Part 3" and its new drafts `P11-ai-hand-review-v2-1` to `-6` and `P12-stage-review-v2-1` to `-4`. The text of the pages comes from the tables of the texts below the drafts. The route of P11 has the internal number of the hand, for example `#/P11/19`. The route of an earlier stage review has its ID, for example `#/P12/review-1`.

### AI results in the prototype

- The prototype has no AI service, and it makes no network call. An AI result is the sample text of a draft, with no change.
- The App makes an AI result only at a tap of the player: "AI review" on P08, or "Generate review" on P12 (M6-01-R9, M6-02-R12).
- After the tap, the page shows the wait for 3 seconds. Then it shows the result. The wait continues on each page: the player can record a hand on P06 or record chips on P10, and the result is ready after that.
- The tool "Conditions" has the condition "AI result": "Result", "Not sufficient data", "Failure", and "Time-out". "Not sufficient data" shows its state at once. The other values give their state at the end of the wait.
- Limit of the prototype: the limit of the wait in the App is 60 seconds (M6-01-R22). The prototype does not wait 60 seconds. With "Time-out", it shows "Timed out" after the wait of 3 seconds.
- With "Network: Off", a request waits and the page shows "Needs network" (P11-D, P12-G). The network that goes off during the wait also keeps the request. When the network is on again, the wait starts again and the result comes. No tap is necessary.
- With "Network: Off", "AI review" on P08 and "Generate review" on P12 stay available. Before the tap, the AI part of P12 shows "Needs network" and "The data above do not need the network." above "Generate review". Without a tap, the App makes no result when the network is on again (P3-C11).
- "Retry" after a failure or a time-out makes a new request. The App does not try again by itself. A failure shows no internal error text.
- A result has "Conditions" and "Limits", the time "Generated hh:mm", and the question "Was this useful?" with "Useful" and "Not useful". It has no fixed statement (P3-C2). A new result gets the clock time of the phone.
- The rating is one tap. A tap on the other value changes it. The browser keeps the rating with the data of the free mode.
- A saved result shows again at once, with its time. The prototype makes no new result by itself.

### P11 AI hand review

- Entry: "AI review" on P08. A hand with no missing item opens P11 at once. A hand with a missing item shows the pop-up "Missing information" on P08 first (P11-L, M6-01-R23).
- P11 shows the summary of the hand: the hole cards, the number and the time, the context with the start chips, the board, and the status with the chip change ("Win +1,200 (+3BB)").
- The wait (P11-M) shows "Generating review…" and the data that the review will use.
- The player can ask for a review before the parse, with no network. The summary then shows unknown cards and the text of the hand, with no board and no status. If the parse then shows a missing item, P11 lists the items with "Cancel" and "Add now" (P11-O). The App makes no review. After the player adds the last item in place, the review starts. "Cancel" shows P08.
- The sample data have the reviews of hand 19, of hand 26 (P11-N), and of hand 28 "AKo r2.5bb BB c" after the player added the result. For a different hand, the result area shows "The prototype has no sample review for this hand.". The conditions of that hand come from its record, and the limits name a Draft, a position to calibrate, or a past hand.
- A record with no hole cards and no actions, for example a hand that is not recorded, shows "Not enough data" with "Complete" (P11-E). "Complete" opens P06 with the text of the hand.
- After a change of the record on P08 or P06, P11 shows "Record changed" with "Review again" (P11-H). The earlier review stays on the page until the tap. The App keeps only the newest review. A change of the number of players or of the typed start chips is also a change of the record, also when the player leaves the start chips empty. If a missing item stops "Review again", P11 lists the items, and the earlier review stays.
- "Back to quick input" opens P06, and "Back to hand" opens P08. The two keys stay at the bottom of the page. After the end of the tournament, "Back to quick input" is not available.

### P12 Stage review

- Entry: "Stage review" in the section "Review" of P03 of a tournament in progress (O3). P06 has no entry of P12.
- The data part shows at once (M6-02-R5; P12-M): the chip curve of the stage, "Balance now", "Blinds", "Next level", "Hands", "Completeness", "Unexplained", "Players", "Avg stack", and the notable hands. The prototype calculates these values from its records and its chip snapshots, as P09 and P10 do.
- "Balance now" is the settled balance of P10. While a hand is pending, the row shows the last confirmed balance, the hand of that balance, and the hands that wait (P12-P). "Next level" uses the same balance.
- "Hands" shows the recorded hands, the hands that are not recorded, and the coverage. "Completeness" shows the percentage and the number of hands to complete.
- "Notable hands" has a maximum of 5 hands: the gold stars first, then the all-ins, then the hand with the largest chip change (recommended answer of P3-Q58). The newest hand shows first. A row shows the number, the cards, the position, the tags with their colors, "All-in", "Draft", and the status, for example "Win +1,200 (+3BB)" or "Pending". A row opens P08.
- The AI part shows "Not made yet" with "Generate review" until the player asks. The AI summary and the advice come together after one wait (P12-N, P12-O).
- The chip curve and the data are compact, as in the drafts. On a screen of 390 × 844, "Generate review", "Retry", and the wait show with no scroll.
- The chip curve has one column for each Level of the stage. A stage to now during a break has one more column "Break". A snapshot of the break has the Level after the break, as on P10. It is a point in the column "Break", at its time in the break. A stage with no column "Break" gets the columns of the later Levels of its snapshots, as P10.
- The stage control has "Since last review" (the default), "Tournament so far", and "Other stage". "Other stage" opens the sheet "Select a stage": each Level until now, "Since last break", the stages of the registration and of ITM, and "Tournament so far". A node with a time that is not known gives no option (P12-D, P12-E).
- "Since last review" starts after the newest saved review. A review of this stage that the player made at the current Level or break shows again. After new records, new chip snapshots, or the settlement of a hand that was pending, it shows "New data" with "Regenerate" (P12-Q).
- A stage with no hands, or with only hands that are not recorded, shows "No hands to analyze" and has no "Generate review" (P12-R).
- "Record chips" opens P10. "To complete 2" opens the segment "To complete" of P09. "View" opens an earlier review as a page that the player cannot change (P12-K). The back control goes back to the stage. "Back to quick input" opens P06.
- After the end of the structure, the advice shows "Next level: unknown". A stage with no chip snapshot shows the last snapshot and "Record chips" (P12-L).

### Sample data of P11 and P12

- The situations "In progress" and "Break" have the first stage review of 15:30 for L1 to L3, and the clock sync of 15:58 (148 of 412 players left, 54 places paid, average stack 31,200).
- In the situation "Break", the default stage is L4 to L6 (hands #19 to #27). "Generate review" gives a sample text that the Developer of POKER-65 made from the draft P12-O. In the situation "In progress", the stage is L4 to L5, and the text is the text of P12-O.
- The states P12-M to P12-R (six states) use the situation "In progress" in L5, as their drafts. P12-E and P12-L use a later time. The other states of P12 use the break after L6.
- The prototype finds the sample of a stage by its start time and its Levels.
- The states P12-E (21:20, L14) and P12-L (19:16, L10) use the records and the chip snapshots of the situation "Ended" until that time.

### Limits of P11 and P12

- A record of the prototype gets the clock time of the phone. A stage that starts at a review uses the order of the records and of the snapshots. A stage that starts at a different node, for example "After registration closed", uses the clock times.
- An earlier review (P12-K) shows the balance of the time of the review ("Balance then"). The prototype calculates its other data now for its stage.
- The state P12-P has the condition "Network: Off": with a network, the parse of the pending hand comes at once. Thus its AI part also shows "Needs network".
- The states P11-D to P11-H, P11-J, and P11-K use hand 19, as their drafts. The drafts P11-L to P11-N replace P11-A, P11-B, P11-C, and P11-I.
- A hand that waits for the parse with a network, and whose text is not in the sample data, gets the line for a hand with no sample review. The prototype has no parse for it.

## Pages P13 and P14

The pages use the revised "Poker PRD Part 3" and its new drafts `P13-friends-v2-1` to `-6` and `P14-chat-v2-1` to `-3`. The text of the pages comes from the tables of the texts below the drafts.

The prototype has no chat server and no second user. The friends, the friend requests, the messages of the friends, and their hand cards are sample data. Nobody answers a request or a message of the player. The browser keeps the messages of the player with the data of the free mode. "Reset data" deletes them.

### P13 Friends

- Entry: the tab "Friends" (a first-level page). The tab shows the number of the new friend requests and the unread messages, for example 1 + 2 = 3 (M7-01-R13, M7-02-R7). P13 has no status bar.
- The routes: `#/P13` is the friend list, `#/P13/add` is "+ Add friend", `#/P13/scan` is the scan of a QR code, and `#/P13/blocked` is the block list. The tab bar shows only on the friend list, and not while a panel covers it.
- The friend list (P13-A): the requests with "Accept", "Decline", and the key with three dots; the friends with the last message, the time, the unread count, and "Muted"; the two switches; and "Block list". A tap on a friend opens the chat. The chat of the newest message is at the top.
- Press and hold on a friend, or the key with three dots of a request, opens the menu "Block" and "Report" (P13-C; P3-Q33). The menu of the browser does not open. "Block" asks first (P13-D). The person goes to the block list. The App does not tell the person.
- "Report" opens the reasons and the details (P13-M). "Send report" needs a reason. The App then shows "Report received" and asks about a block (P13-N). The prototype has no operator: the report stays in the browser.
- The block list (P13-O): "Unblock" gives the relation back. A friend goes back to the place in the friend list that the time of the last message gives (M7-01-R9). Dan77 was a friend before the block and has no chat, so he goes back to the end of the friend list. A blocked request goes back to the requests.
- "+ Add friend" has the tabs "Nickname", "QR code", and "Invite link". "Find" finds a player only with the full nickname (M7-01-R3). Upper and lower case letters are the same. The sample player is Nina_P. "Nina", Dan77, and RiverKid give "No player has this nickname" (P13-E). The own nickname gives the message of P13-F. A friend gives "Leo88 is your friend already" (M7-01-R10).
- "Send friend request" changes to "Request sent", and the key is not available. Nina_P does not accept in the prototype.
- "QR code" shows the own code (P13-G). The code is a sample pattern, not a real QR code. "Scan a QR code" opens the scan view with a sample picture (P13-H). A tap on the picture simulates the scan: the panel of P13-J shows Nina_P with "Send friend request". The prototype does not use the camera and does not ask for the permission.
- The condition "Camera access: None" of the prototype tools: "Scan a QR code" shows "No camera permission" on the tab (P13-I). "Open settings" shows "This control is not in the prototype yet."
- "Make invite link and share" opens an example of the system share sheet with the mark "System screen (example)". A target closes the sheet. The prototype sends nothing.
- The two switches "All message notifications" and "Silent during a tournament" save at once. The prototype sends no notification.
- With the condition "Network: Off", the page shows "No network" (P13-L). The friend list stays. "Accept", "Decline", "Send friend request", "Make invite link and share", "Block", "Report", "Unblock", and the switches are not available (M7-01-R12, M7-08-R14).
- P13-P (the lock screen of the phone) and P13-Q (notifications off in the settings of the phone) open only from the tool "State list". They have the mark "System screen (example)". A tap on a notification of P13-P opens the chat of Mika (M7-02-R8), or the friend list for the request.

### P14 Chat

- Entries: a row of a friend on P13, and a notification of P13-P. The route has the nickname, for example `#/P14/Mika`. The chat opens with its messages read.
- The page shows the status bar while a tournament is in progress. With no tournament in progress, it shows no status bar (P14-I, M7-02-R9).
- The messages of the friend are at the left, and the own messages at the right. A time shows below the last message of a group of the same sender at the same time. An own message shows "Sent".
- "Send" adds the text of the player with the state "Sent". The chat goes to the top of the friend list. An empty box sends nothing. A message has a maximum of 500 characters. The text goes into the page only as text.
- With the condition "Network: Off", the page shows "No network. Messages go when the network is back." A new message has the state "Queued" with "Cancel" (M7-02-R5). When the network is on again, the message changes to "Sent" with no tap (M7-02-A3).
- A message that was not sent shows "Not sent" with "Send again" (M7-02-R4). The state P14-C shows it. "Send again" sends the message, or puts it in the queue without a network.
- A text that the player typed and did not send stays in the box of the chat when the player leaves the page (M7-02-R10).
- The key with three dots opens the menu: the switch "Mute messages", "Block", and "Report" (P14-B). "Block" asks first (P14-H). After the block, the App shows the friend list.
- Press and hold on a message of the friend opens "Report this message" (P14-G; P3-Q37). The menu of the browser does not open.
- "+ Hand" opens "Recent hands" (P14-D): the records that the player can share, the newest first. Hands that are not recorded are not in the list (M7-03-R10). A hand with a missing item first shows the pop-up "Missing information" with "Add now" and "Share anyway" (M7-03-R16). Else a tap on a hand opens "Send to friend" (`#/P15/26`) with the friend of the chat selected (M7-04-R10). The chat is the page before it in the trail, and "Send to" goes back to the chat.

### Hand card

- The hand card is a shared part for P14, P15, and P17 (`js/hand-card.js`, `js/hand-card-model.js`, `js/ui/hand-card-view.js`). It uses the card shapes and the texts of P08 in the compact layout of the drafts (POKER-22, F28).
- The card in the chat shows the name of the tournament, the hole cards, the position, the Level and the blinds, the chips with the BB, the board, the result, and "View full record" (M7-04-R6). A hidden field "Tournament name and date" does not show (P14-C, M7-04-R6).
- A card is a copy of the hand at the time of the send. A later change of the record does not change the card (M7-03-R9).
- The stage of a card comes from the last clock sync before the hand and from the close of the registration and ITM (M7-03-R13). The order of the times is also correct for a tournament that continues after midnight. An item with no data does not show.
- "View full record" of an own card opens the own P08 (M7-04-R8). If the player deleted the record, the App shows the card as the player sent it, with "Record deleted" (P14-F, M7-03-R14). In the chat with Mika, the route of the card of hand 19 is `#/P14/card-Mika-4`. In the state P14-F, it is `#/P14/card-Mika-2`.
- "View full record" of a card of a friend opens the full record that the player cannot change (P14-E, M7-04-R7). It has no control. On this card, "Hero" is the friend. The chat with Mika starts with a card of Mika: its route is `#/P14/card-Mika-2`.
- A card of a hand that waits for the parse shows only the context and "Parsing…", with "Queued · goes automatically" and "Cancel" (P14-A, M7-04-R9).

### Sample data of P13 and P14

- The friends Mika, Leo88, Ana_R, and TomK, the request of RiverKid, and the blocked Dan77 come from the card POKER-22. The search finds Nina_P.
- The drafts P13-A and P14-A give different chats with Mika. The chat of the sample data ends with the last message of P13-A ("I like the turn bet. Why no bet on the river?", 16:20, 2 unread). The tool "State list" puts the chats of P14-A, P14-B, P14-C, and P14-I in the place of the chat with Mika for these states.
- The chat of the sample data starts with the card of Mika of P14-B ("I lost a big one. Look:" and the card). The draft gives 16:24, after the last message of P13-A. The chat has 16:10, because the messages show in the order of the time (M7-02-R3). Thus the player can open the card of a friend (P14-E) with no tool.
- Leo88 has the card of hand 15 (P13-A: "You: Hand #15 · UTG · L4"). In the sample records, #15 is not recorded. The card uses the side-pot hand of P08-J and P08-L as the record at the time of the send.
- The friend card of Mika is QQ with no suits, all-in pre-flop, the board unknown, and a loss of 14,000 (35BB), in "City Open Day 1".

### Limits of P13 and P14

- The prototype has no second user: no new message, no new request, and no answer arrive. The unread counts and the time of a message of a friend are sample data.
- The cards of P14 show the names of the position keys, for example "MP2", as P08 and the drafts do. The list "Recent hands" shows "MP" for UTG+1 to UTG+3, as the status bar does (decisions.md, POKER-16, P1-C17).
- The hand card of P14-A stays "Queued": the sample data have no parse of its text.
- The sample cards of the chats show all fields; the card of hand 19 in P14-C hides "Tournament name and date". A card that the player sends from P15 shows only the shown fields (see "Pages P15 and P17").
- The situation "New player" has no friends. A new account and the sample sign-in "Jay" start with an empty friend list.
- The hand cards of the sample chats are copies of the records of the situation "In progress". In the situation "Before the start", the tournament has no records, so "View full record" of an own card shows "Record deleted".
- A system notification (P13-P), the settings of the phone, and the share sheet are examples. The prototype sends no notification and opens no system page.

## Pages P15 and P17

The pages use the revised "Poker PRD Part 3" and its new drafts `P15-card-share-v2-1` to `-10` and `P17-share-page-v2-1` and `-2`. The text of the pages comes from the tables of the texts below the drafts.

The prototype has no server. It makes no real share link, copies nothing, saves no image, and puts no page on an Internet host. The system share sheet and the chat application of P17-D are examples with the mark "System screen (example)". The two pages of P15 mark each simulated action. "Send to friend" always shows "Simulated: no message goes to a person." above the send button, also for a hand from P14. "Share outside" shows "Simulated: no real link, image, or share." with each result. A tap on an example of a system screen is not a user action of the App.

P15 has two pages. The two controls of P08 open them:

| Page | Route | Control that sends |
|---|---|---|
| "Send to friend" | `#/P15/19` | "Send to Mika" |
| "Share outside" | `#/P15/19-outside` | "Copy link", "Save image", "Open the system share" |

### P15 Rules of the two pages

- For a hand with a missing item, the pop-up "Missing information" of P08 shows first (P15-P, the same as P08-V). After "Share anyway", the card shows the missing items as "Unknown" (P15-R). P15 shows the status bar while a tournament is in progress.
- The preview is the card that the other person gets (M7-03-R7). It shows the stage of the hand (M7-03-R13), the cards that the opponents showed, and the result. A field that is not sure has the highlight.
- The card shows the status of Hero with the chip change: Win, Lose, or Fold. A hand with no settlement shows "Status unknown". If the result is not known, the card shows "Unknown" and no status (P15-R). A hand that Hero did not play has no Win and no Lose (P15-AA). An all-in with no amount shows as "All-in, amount unknown".
- The lines "Shown" and "Hidden" show the selection. "Edit" opens the 10 switches in the lower half (P15-Z). Each switch changes the card at once. "Done" closes the panel.
- The first share shows all fields but "Notes" and "My nickname" (M7-07-R2). Each page keeps its own selection. Only a complete share keeps the selection as the default of the next share of that page (M7-07-R3). When the player goes back with no share, the App does not keep the change. The note stays for the hand and the page.
- A hidden field is not in the card: not as a value and not as "Unknown". Hero's position and the number of players go with "Actions and amounts" (M7-07-R10). The cards that an opponent showed go with "Result". The name of a hand does not show when "Board" is hidden (P3-Q38). With "Level and SB/BB/Ante" hidden, the card has no BB, so the amounts show in chips only.
- The same rules apply to the card in the chat and to its full record ("View full record"; M7-04-R6, R7). With "Board" hidden, the card in the chat has no board line. With "Result" hidden, the card and the full record have no result. In the full record, a street with no shown part does not show.
- With no hole cards, no board, and no actions, the page shows "Nothing to send" with "Edit the shown fields" (P15-H).

### P15 Send to friend

- Entries: "Send to friend" on P08, and a hand of "Recent hands" after "+ Hand" on P14.
- "To:" shows the friends that got a hand card, the newest card first, then the other friends. The App selects the friend that got the last card (Mika). From "+ Hand" of P14, the App selects the friend of the chat. "All friends" opens the list (P15-F). A tap on a friend only selects the friend.
- "Send to Mika" is the only control that sends. It puts the card into the chat with Mika. Then the note goes as a text message (a maximum of 200 characters) directly after the card (M7-04-R5). While the card waits in the queue, the note also waits (M7-04-A5).
- After the send, the App goes back to the page before P15. P08 shows "Sent to Mika" with "Go to chat" (P15-AD). A later change of the record does not change the card (M7-03-R9).
- With no friends, the page shows "Add friend" (P15-AB). "Add friend" opens "+ Add friend" of P13.
- With the condition "Network: Off", the card waits in the queue (P15-AC).
- A hand that waits for the parse, or whose parse failed, shows only the context and "Parsing…" (P15-E). Its card waits in the chat. After the parse, the card gets the content of the hand and goes, with no action of the player (M7-03-R11, A14). It keeps the text, the context, and the shown fields of the send.

### P15 Share outside

- The page shows the image, the link, the hidden fields, and the note before the player selects a method (P15-S). The note goes with the system share only.
- "Copy link" and "Open the system share" make the link. The page shows "Making the image and the link…" with "Cancel" for 1.5 seconds (P15-J). "Open the system share" then opens the example of the system share sheet (P15-K). "Save image" makes no link.
- The page shows one result at a time, and the player stays on the page:

| Result | Cause | State |
|---|---|---|
| "Link copied" | "Copy link" | P15-T |
| "Image saved" | "Save image" | P15-U |
| "Handed to the system" | A target of the example of the system share sheet. It does not tell that the other person got the hand. | P15-V |
| "Canceled" | "Cancel" of the progress, or the close control of the system share sheet | P15-W |
| "Failed" with the reason and "Retry" | The condition "Share outside: Fails", or the network goes off during the progress | P15-X |

- A hand with an active link shows the link and "Stop sharing". "Stop sharing" asks first (P15-M). Then all the links of the hand stop, and the status of the last share goes away.
- "Open the link (share page P17)" is a control of the prototype. It opens P17 of the newest link.
- With the condition "Network: Off", only "Save image" is available (P15-Y).

### P17 Read-only share page

- P17 is a browser page, not a page of the App. In the prototype it is a route of the one HTML file: `#/P17/<ID of the link>`. It has no status bar, no tab bar, and no control of the App. A strip of the prototype tools gives "Back".
- The page shows the address of the link, "Poker APP" and "Shared hand", the card of the share, the legend of the highlight, and "Read-only page. It shows one shared hand." Below the card, the part about the App shows "Get the app". The page shows no window that asks for an installation.
- The page shows only the fields that the player did not hide. A hidden value is not in the elements of the page. "My nickname" shows as "Shared by Jay".
- "Get the app" has no target in the PRD (P3-Q10). It shows a short message of the prototype.
- After "Stop sharing", after the delete of the hand or of its tournament, or for a link that is not correct, the page shows "Sharing has stopped" (P17-B).
- In a window of 720 pixels or wider, the page uses the full width and the layout of the desktop browser (P17-C).
- P17-D (link preview in a chat application) opens only from the tool "State list". A tap on the preview opens the link.

### Sample data of P15 and P17

- Hand 19 and Mika come from the card POKER-22. The sample share link of hand 19 is `share.example/h/7Fq2x9`, made at 16:21.
- Mika and Leo88 got hand cards in the sample chats. Mika is the friend of the last card.
- P15-D and P17-C use hand 10 of P08-M, as Part 3 says. The draft P15-D shows "Check" on the flop and the turn, but P08-M of Part 2 has bets. The prototype uses the record of P08-M. P17-C hides "Tournament name and date" and "Hero stack and BB depth", and shows "My nickname".
- A new link has a random ID of 6 letters and digits. The time of the link is the time of the phone.

### Limits of P15 and P17

- The prototype has no server and no second user. A card goes to no one, a link is not on the Internet, and nobody opens it.
- The sample records have no notes. The switch "Notes" changes nothing on the card.
- A card of a hand whose text is not in the sample data stays in the queue, because the prototype has no parse for it. Its note also stays in the queue. If the player cancels the card, the note waits only for the network.
- P17 is not a web page on a host, so it does not ask the search engines to leave it out (M7-06-R7).
- The examples of the system screens are not the real screens of iOS or Android.

## P16 is not in the product

The App has no export and no import of data (card POKER-47, decision O2). Thus the page P16 (Data export) and the control "Export" on P03 and P09 are not in the prototype. The card POKER-53 removed them:

- The page map has no P16. The address `#/P16/<tournament ID>` is not a route: the prototype stays on the current page.
- P03 and P09 have no "Export". The tool "State list" has no state P16-A to P16-H.
- "All tasks" has no export task. The App has no events of P16.
- The state of the prototype has no page state of P16. The state version is 18 (card POKER-69). A state of an earlier version is not used: the prototype starts at its home page. The results of earlier test sessions stay.

The 9 files of P16 stay in the repository (decision O4 of POKER-47). No module of the App imports them. Thus the build does not put them into the one HTML file:

- `js/export-data.js`, `js/export-labels.js`, `js/export-model.js`, `js/export-state.js`, and `js/export-view.js`
- `js/pages/p16-data-export.js` and `js/ui/export-page-view.js`
- `js/sample-data/export-files.js`
- `tests/export-page.test.js`: its tests are skipped with the reason "P16 is not in the product (POKER-47)".

The styles of P16 stay in `css/style.css`. No element of the App uses them.


## Pages P18 and P19

The pages use the revised "Poker PRD Part 3" and its new drafts `P18-tournament-review-v2-1` to `-6` and `P19-result-card-v2-1` to `-6`. The drafts of the card POKER-63 (P18-K to P18-P, and P19-J to P19-R) replace the earlier states with the same content. The text of the pages comes from the tables of the texts below the drafts. P18 and P19 are pages after the tournament: they have no status bar and no tab bar (M6-04-R12, M6-05-R8).

The route has the ID of the ended tournament, for example `#/P18/tournament-2026-11-28` and `#/P19/tournament-2026-11-28`. A saved stage review has the route `#/P18/tournament-2026-11-28__review-1` (P18-P). A tournament in progress has no P18 and no P19 (M6-04-A3, M6-07-A7).

### P18 Tournament review

- Entry: "Tournament review" on P03 of an ended tournament (P03-O). The data show at once, with no AI and no network (M6-04-R3).
- The data (P18-K, P18-L): the result, the duration, and the Levels; the balance at the end; the counts of the hands, the coverage, and the completeness; the chip curve with the BB depth of each snapshot and the dashed lines "Reg. closed" and "ITM"; the unexplained difference (the total, the number of intervals, and the largest interval; P3-Q40); the milestones; the last clock sync; and the notable hands.
- "Balance at the end" is the settled balance after the last hand. If a hand is still pending, the row shows the last confirmed balance and its hand, for example "Last confirmed 0 (0BB), after #84".
- The chip curve is a line chart of SVG elements, with no chart package. A point is a chip snapshot at its time, from the start to the end of the tournament.
- The notable hands use the rule of P12 (M6-02-R6): a maximum of 5 hands (P3-Q21). A row shows the hole cards as card graphics, the number, the time, the Level, the position, the tags with their colors, "All-in", "Draft", and the status, for example "Lose -310,000 (-19.4BB)" or "Pending". A row opens P08.
- While the tournament has no saved summary, "Generate review" is in a fixed bar at the bottom of the page (P3-Q39). The AI part below the data shows "No AI summary yet".
- After "Generate review", the page shows the AI part with "Generating review…". The page shows the lower part of the data and the AI part, as the drafts P18-D to P18-G do. A saved summary shows when the page opens again, with its time (M6-04-A9).
- The AI summary has three stages, "Repeated problem", "For the next tournament", "Conditions", "Limits", and "Was this useful?" (M6-04-R5, R7). It has no fixed statement (P3-C2).
- "Timed out", "Review not made", and "Needs network" come from the condition "AI result" and from the condition "Network", as on P11 and P12. "Retry" makes a new request.
- After a change of the records, the page shows "Record changed" with "Regenerate" above the saved summary (P18-I). The line names the records that changed, for example "The summary below is from the old records. #68 changed." A new display number alone is not a change.
- A tournament with no recorded hand shows "No hands to analyze" and has no "Generate review" (M6-04-R9, P18-O).
- After "Skip" on the end panel, the result is "Unknown", and the AI summary does not name it (P18-N).
- "Stage reviews of this tournament" lists the stage reviews of the tournament, the newest first. A row opens the review as a page that the player cannot change (P18-P): the saved data with "Balance then", the AI summary, the advice, the conditions, the limits, and "Your rating". The back control goes back to P18.
- "Result card" in the header opens P19.

### P19 Result card and message

- Entries: the card opens after the end of a tournament ("End tournament" or "Skip" on P03-M; M6-05-R1). Then "Result card" on P03, and "Result card" in the header of P18.
- The card shows the name and the date, the result, the entries, the duration, the Levels, the recorded hands, all hands, the coverage, the chip trend (the curve, "Start", "Highest", and "End"), the important stages, and the notable hands (M6-05-R2). "End" is the settled balance at the end, with the BB of the Level of the clock at the end. It is the same BB as in the status bar and on P10. "Levels" goes from the first Level to that Level. Before the first clock sync, the Level is not known: "Levels" shows "Unknown", and the BB depth shows "—". A value that the tournament does not have shows "Unknown" or "—" (P19-C, P19-H, P19-P).
- The card has no place, no Buy-in, no prize, and no share control (M6-05-R3, R5, R7).
- The important stages are the known milestones with the balance before each of them. The BB is the BB of the status bar when the App saved the milestone. After a change of the time of a milestone ("Edit"), the known BB before and after the new time give the BB. If they are different, the row shows "—".
- A row of a notable hand opens P08.
- "Generate message" makes the message (M6-07-R1). The message has its time, the conditions ("Based on 32 recorded hands, 12 chip snapshots, and the balance at the end, 0 (0BB)."), the line "Hands with no record are not in this message.", and "Was this useful?" (M6-07-R7, R10).
- The message is a draft in a text box (P19-K). The player can change it (P19-M; M6-07-R11). The App saves each change at once, also with no network. The change does not change the card or the records.
- "Copy" copies only the text of the box (P19-N; M6-07-R12). "Copied" shows until the next change. "Copy" is not available when the box is empty. The App does not send the message: it has no share control and no chat control for it.
- "Generate again" makes a new message (M6-07-R13). If the player changed the text, the App asks "Replace your text?" one time (P19-O). The old text stays until the new message is complete. During the wait, the player cannot change the text.
- If a new message fails, the page shows "New message not made", "Your text did not change.", and "Retry" (P19-Q). If the first message fails, it shows "Message not made" and "Retry" (P19-L). "Timed out" and "Needs network" are the same as on P18.
- After a change of the records, "Record changed" shows above the text (P19-R). "Generate again" makes the message only from the records of now. After a change of the records of the sample tournament, the sentences of the draft P19-K do not apply. The new message has short sentences from the facts of the tournament (`js/post-message.js`).
- The message names the result only if the player recorded it (M6-07-R14). It has no rank, no Buy-in, and no prize.
- A tournament with no recorded hand and no chip snapshot shows "No data for a message" and has no "Generate message" (M6-07-R8).
- "Tournament review" below the message opens P18.

### Sample data of P18 and P19

- The situation "Ended" has the tournament "2026-11-28 MTT NLH" of the drafts: 14:00 to 23:20, L1 to L18, hands #1 to #87 (32 recorded, 55 not recorded, 10 Drafts; card POKER-63), 12 chip snapshots, registration closed at 16:00 (end of L4), ITM at 21:10 (L14), the last clock sync of 23:02 (412 entries, 54 places paid, 9 players left, average stack 915,556), and the stage reviews of 15:30 and 16:17. The balance at the end is 0.
- The AI summary (23:41) and the message (23:44) are the texts of the drafts P18-M and P19-K with no change. The conditions come from the data. After "Skip", the message has no sentence about the result.
- The hands #87, #81, and #68 have a standard record with the hole cards, the all-in, and the net of the drafts. Each other value of these records is "Unknown". The hands #59 and #85 have a full record with no amounts, and the net of the drafts.
- The notable hands #81 and #77 of "Main Event Day 1" have a standard record with the nets of the draft P19-C.
- These standard records have a sample reference (`js/sample-data/sample-refs.js`). They apply only to their sample record, while its text does not change. A hand that the player types with the same text, for example "JJ", gets no values of a notable hand. It waits for the parse, as each text with no standard record.
- The notable hands are #87, #81, #68, #26, and #20: the three gold stars first, then the newest all-ins (recommended answer of P3-Q58).
- The drafts give an unexplained difference of -38,400 in 11 intervals for this tournament. Most late sample records have no known net, so the reconciliation of P10 gives a different total. P18 shows the values of the drafts while the chip snapshots of the sample tournament do not change (the card POKER-36: the values of the data part of this tournament are sample data).
- "2026-11-20 MTT NLH" (P18-O, P19-H) and "Main Event Day 1" (P19-C) have the values of their drafts only in their listed states. In these states, the other tournament is the tournament of the session, so that its notable hands open P08. The list of P02 still has "2026-11-28 MTT NLH".
- A different ended tournament shows the values that the prototype has. A past sample tournament has no records: P18 shows "No hands to analyze" ("This tournament has no records."), and P19 shows "No data for a message". A tournament that the player ends in the free mode has records: P18 shows "The prototype has no sample review for this tournament.", and the message of P19 has short sentences from the facts of the tournament (`js/post-message.js`).

### Limits of P18 and P19

- The prototype has no AI service. A result is a sample text after the wait of 3 seconds. "Regenerate" and "Generate again" give the same text with a new time, if the records did not change.
- The sample summary names the records of the draft P18-M. After a change of the records or of the chip snapshots, "Regenerate" shows "The prototype has no sample review for this tournament."
- The line "Record changed" names the records that changed, but not the time of the change: the prototype keeps no time of a change. The old draft P18-I shows "#71 changed at 23:52."
- The hand numbers in a message of the App move with an inserted hand. The numbers in a text that the player changed do not move (O12).
- The copy uses the clipboard of the browser. If the browser does not copy the text, the page shows "Not copied. Select the text to copy it." This text is not in a draft.
- The notable hands of a past sample tournament do not open P08: P08 shows only the records of the tournament of the session. The past sample tournaments have no records. The same limit applies to a tournament that the player ended, after a new tournament starts.
- A record that the player adds in a sample situation has the time of the phone. The sample records have the times of the drafts. Thus the balance of an important stage can leave out a new record.
- P18-L (the lower part of the page) opens from the tool "State list" at the lower part. P18-K and P18-L are the same page.
- The prototype makes no ICM calculation and no luck score (M6-04-R6, R8).

## Prototype tools

The prototype tools are not pages of the App. Each tool has the mark "Prototype tool", an amber color, and a dashed border.

| Tool | Use |
|---|---|
| Home page | Select a sample situation for the free mode, or a test set for the test mode. Open the other tools. |
| Strip "Tools" | In the free mode, the strip at the top of each App page has the control "Tools". It opens the home page. |
| State list | A tap on a state opens its page in that state, with a new copy of the sample data. |
| Conditions | Set a simulated condition of the free mode: "Network" ("On" or "Off"), "Phone storage" ("Available" or "Full"), "Sign-in" ("Succeeds" or "Fails"), "Clock scan" ("Result", "Result with unknown BB", "Scan failed", or "No camera access"), "AI result" ("Result", "Not sufficient data", "Failure", or "Time-out"), "Camera access" ("Allowed" or "None"), and "Share outside" ("Succeeds" or "Fails"). |
| Results | The results of the test sessions. |

### Sample situations

| Situation | Data | Start page |
|---|---|---|
| New player | No account and no tournament | P01 |
| Before the start | Account "Jay", new tournament "2026-11-28 MTT NLH", clock not synced, table not set, no record | P06 |
| In progress (default) | L5, 12:34, 200/400/400, CO, 24,400 (61BB), hands #1 to #27. The clock runs from the time the situation shows. | P06 |
| Break | The break after L6, with 09:58 left. The first stage review of 15:30 (L1 to L3) is saved. | P06 |
| Ended | The tournament is ended, hands #1 to #87, result "Final table", ITM at 21:10, the last clock sync of 23:02, and two stage reviews. No tournament is in progress. | P02 |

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
| All tasks | T01 to T17, then each test task with an ID of the prototype | Yes: 35 test tasks |
| Path 1 | T01, T02, T05, T09 | Yes: T01 with the default values, T02, T05, and T09 with example hand 1 |
| Path 2 | T08, T09 | Yes: T08 and T09 with example hand 1 |
| Path 3 | T02, T04 | Yes: T02 and T04 with "Next level" |
| Path 4 | T14, T15 | Yes: T14 after the record of a hand, and T15 with the system share |

A path has only the test tasks of section 4.3 of Part 2: T09 with example hand 1. Path 1 has T01 with the default values. Path 3 has T02 and T04 with "Next level". Path 4 has T14 after the record of a hand and T15 with the system share. A test task with an ID of the prototype, the task T01 with a Buy-in and starting chips, the two T03 tasks, T04 after the end of the structure, T12 with the question, T14 from P08, and T15 with "Copy link" are only in "All tasks". The tasks T03, T06, T07, T10 to T13, T16, and T17 are in no path.

"All tasks" has a test task for each PRD task T01 to T17, in the order of the task numbers. The automatic change of the Level (T04) has no test task. The test tasks with an ID of the prototype come after T17.

The 35 test tasks:

| No. | Test task | Flow | User actions / typed fields / key presses | Time limit |
|---|---|---|---|---|
| 1 | T01: make a tournament and open the quick input page | On P02 of the situation "Ended": "+ New tournament", "Start tournament". | 2 / 0 / 0 | None |
| 2 | T01, with a Buy-in and starting chips | "+ New tournament", type the Buy-in 500, type the starting chips 20000, "Start tournament". | 4 / 2 / 8 | None |
| 3 | T02: sync the clock with a photo | In the situation "Before the start": the clock zone or "Scan clock", the shutter key, "Confirm and start timer". | 3 / 0 / 0 | None |
| 4 | T03: a Level of the structure | Before the start: the clock zone or "Enter manually", "+" to L2, "Confirm and start timer". | 3 / 0 / 0 | None |
| 5 | T03: a Level that is not in the structure | In progress at L11, a Level that is not in the structure: the clock zone, type the SB 1200, "Confirm and start timer". | 3 / 1 / 4 | None |
| 6 | T04: change the Level with "Next level" | In progress (L5): the clock zone, "Next level". | 2 / 0 / 0 | None |
| 7 | T04: after the end of the structure | L10, the last Level, ended: the clock zone, type the SB 1000, "Confirm and start timer" (M2-08-A12). | 3 / 1 / 4 | None |
| 8 | T05: set up the table | Before the start: the position zone or "Set up table", seat 5 (your seat), seat 3 (the Button seat), "Done" (M3-01-A1). | 4 / 0 / 0 | None |
| 9 | T06: report a bust | In progress: the position zone, seat 4, "Bust" (M3-02-A1). | 3 / 0 / 0 | None |
| 10 | T06: report a seat filled | In progress, seat 7 empty: the position zone, seat 7, "Seat filled" (M3-02-A9). | 3 / 0 / 0 | None |
| 11 | T07: calibrate with the strip | In progress, position to calibrate ("CO ?"): "CO" in the strip "Tap your position now:" (M3-04-A1). | 1 / 0 / 0 | None |
| 12 | T07: calibrate on P05 | In progress: the position zone, "BTN" below "My position now" (M3-04-A2). | 2 / 0 / 0 | None |
| 13 | T08: record a fold | Tap "Fold" with no input. | 1 / 0 / 0 | None |
| 14 | T09: quick record of a hand and save | Type example hand 1 `AKo r2.5bb BB c`, "Save + next". | 2 / 1 / 10 | 30 seconds |
| 15 | T09 | Example hand 2: `AQs r BB c / Q72 BB x b1200 BB f` | 2 / 1 / 19 | 30 seconds (data only) |
| 16 | T09 | Example hand 3: `A♠K♦ r1k BTN c / K♥7♠2♦ b1200 BTN c / 5♣ b3k BTN c / 9♥ x BTN x / BTN K♣Q♣` | 2 / 1 / 43 | 30 seconds (data only) |
| 17 | T10: complete the current Draft, from "Continue" | Preparation: type `AKo r2.5bb`, back control. Measured part: "Continue" on P03, type `BB c`, "Save + next" (M4-09-A9). | 3 / 1 / 2 (measured part) | None |
| 18 | T10: complete one item in place | "History 27", the Draft #26 in "To complete", "+ Add" of the result, "Lose" (M4-10-A4). | 4 / 0 / 0 | None |
| 19 | T10: complete a hand with shorthand | "History 27", the Draft #26, "Complete", type `/ K72 x BB b1200 f`, "Save" (M4-10-A5). | 5 / 1 / 12 | None |
| 20 | T10: insert a missed hand | "History 27", "Add a past hand", "Insert and write", type `QQ r1k BTN c`, "Save" (M4-10-A12). | 5 / 1 / 7 | None |
| 21 | T10: complete a hand that is not recorded | "History 27", "Add a past hand", "Complete a hand that is not recorded", hand 25, type `72o f`, "Save" (M4-10-R14). | 6 / 1 / 4 | None |
| 22 | T11: record a chip snapshot | The chip zone of the status bar, type `21.3k`, "Save snapshot" (M5-01-A2). | 3 / 1 / 5 | 30 seconds |
| 23 | T12: view the AI review of a hand | In progress, on P08 of hand 19: "AI review". The task ends when the review shows (M6-01-A1). | 1 / 0 / 0 | None |
| 24 | T12 with missing information | In progress, hand 28 "AKo r2.5bb BB c" has no result: on P08 of hand 28, "AI review", "+ Add", "Lose" (M6-01-A17). | 3 / 0 / 0 | None |
| 25 | T13: view the stage review and the advice | Break: the back control of P06, "Stage review" on P03, "Generate review". The task ends when the AI summary shows (M6-02-A13). | 3 / 0 / 0 | None |
| 26 | T14: send a hand to a friend | In progress, on P08 of hand 19: "Send to friend", "Send to Mika" (M7-04-A1). | 2 / 0 / 0 | 30 seconds |
| 27 | T14 after the record of a hand (path 4) | In progress, on P06: type `AKo r2.5bb BB c`, "Save + next", "History 28", hand 28, "Send to friend", "Share anyway", "Send to Mika". The hand has no result, so the pop-up shows. | 7 / 1 / 10 | None |
| 28 | T15: share a hand outside the App | In progress, on P08 of hand 19: "Share outside", "Open the system share", then a target of the example of the system share sheet (M7-05-A1). The task ends when P15 shows "Handed to the system". | 2 / 0 / 0 in the App | None |
| 29 | T15 with the link | In progress, on P08 of hand 19: "Share outside", "Copy link". The task ends when P15 shows "Link copied". | 2 / 0 / 0 | None |
| 30 | T16: view the tournament review | Ended, on P03 of "2026-11-28 MTT NLH": "Tournament review", "Generate review". The task ends when the AI summary shows (M6-04-A4). | 2 / 0 / 0 | None |
| 31 | T17: view the result card and the post-tournament message | Ended, on P03 of "2026-11-28 MTT NLH": "Result card", "Generate message". The task ends when the message shows (M6-07-A1). From the card that opens after the end, it is 1 user action. | 2 / 0 / 0 | None |
| 32 | M2-10-sheet (ID of the prototype): use a structure sheet | Before the start: the clock zone, "Structure", "Scan sheet", the shutter key, "Use this structure". | 5 / 0 / 0 | None |
| 33 | M7-01-nickname (ID of the prototype): add a friend by nickname | On P02 of the situation "Ended": the tab "Friends", "+ Add friend", type `Nina_P`, "Find", "Send friend request" (M7-01-A1). | 5 / 1 / 6 | None |
| 34 | M7-02-message (ID of the prototype): send a text message | In progress, on P13: the row of Mika, type `I was afraid of a better king.`, "Send" (M7-02-A1). | 3 / 1 / 30 | None |
| 35 | T08-cards (ID of the prototype): record a fold and add the hole cards | Tap "Fold", tap "+ Add cards", press 7, 2, o (M4-04-A9). | 3 / 1 / 3 | None |

- The tasks T05 to T07 have the numbers of section 7.2 of Part 1, with the values of its acceptance examples. They have no time limit.
- The tasks T01 to T04 and M2-10-sheet have the numbers of sections 7.2 and 3.10 of Part 1. A tap in a box to type is not a user action: the typed field is the user action. Part 1 gives no number of key presses.
- The automatic change of the Level (T04) has 0 user actions and no test task. The entry "L5 with 5 seconds left" of the tool "State list" shows it.
- The numbers of T08-cards are the fold (1 / 0 / 0) and the option of section 4.3 of Part 2 (2 / 1 / 3).
- The preparation of T10 from "Continue" is not measured. The time and the counts start at the tap on "Continue".
- The tasks T12 and T13 have the numbers of section 5.2 of Part 3. They have no time limit. The time of the simulated wait of the prototype is a part of the task time.
- The tasks T14 and T15 from P08 have the numbers of section 5.2 of Part 3 (M7-04-A1, M7-05-A1). Hand 19 has no missing item, so the pop-up "Missing information" does not show. T14 from P08 has the time limit of 30 seconds (D8, M7-04-R12). T14 after the record of a hand has no time limit, because it includes the input of the hand. T15 has no time limit. The tap on a target of the example of the system share sheet is not a user action of the App. The time of the progress "Making the image and the link…" is a part of the task time.
- The card POKER-35 added the export task "M8-02-export". The card POKER-53 removed it, because the export is not in the product (card POKER-47). The results of an earlier session can still show it.
- Part 3 gives no task number and no numbers for a friend request and a text message (card POKER-34). They have IDs of the prototype, so they come after T17 in "All tasks". They have no time limit. The tap on the tab "Friends" is a user action. The results show "Message to Mika (30 characters)": the results keep no text of a chat (M7-02-R12).
- At the start of the tasks T10 with the Draft #26, hand 26 is the earlier Draft "AKo r2.5bb BB c" (`EARLIER_SAMPLE_HANDS` in `js/sample-data/records.js`). In the sample data, hand 26 is a complete hand.
- T10 in place: at the start of the task, "To complete" is the segment that P09 showed last. Thus "History 27" opens "To complete", and the player taps the Draft #26 in the queue. Part 2 (section 4.3) gives 1 more tap when the player changes the segment.
- The tasks T10 have the numbers of section 4.3 of Part 2. The preset place of the missed hand is after hand 27. The selection of a different hand adds 2 user actions.
- The card POKER-66 removed the test task T10 from the last records, because P06 shows only the last hand (O2, O3). T09 has 2 user actions, because the player does not tap "Record hand".
- The tasks T16 and T17 have the numbers of section 5.2 of Part 3 (M6-04-A4, M6-07-A1): they start on P03 of the ended tournament. They are tasks after the tournament, with no time limit. The time of the simulated wait of the prototype is a part of the task time. The results show "AI summary of 2026-11-28 MTT NLH" and "Message of 2026-11-28 MTT NLH".
- Order of "All tasks" (card POKER-36): the test tasks of T01 to T17 in the order of the task numbers, then the test tasks with an ID of the prototype (M2-10-sheet, M7-01-nickname, M7-02-message, and T08-cards).

Each test task starts with a new copy of the data of its sample situation.

### Procedure for each player

The procedure starts with the folder `package/` (see "Start procedure"): the one HTML file `poker-prototype.html` on a computer (way 1), or a start file for a phone (way 2). The test of the PRD tasks uses a phone in portrait.

1. Open the prototype on the phone (see "Start procedure", way 2). If no phone is available, open the one HTML file on a computer with a narrow browser window (way 1).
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

- The time of a task starts when the start page shows (T08 and T08-cards), at the first user action (T01 to T07, M2-10-sheet, T09, T11, T13, and each T10 task that starts on P06 with a tap), or at the tap on "Continue" (T10 from "Continue"). The first user action of T09 is the first key press.
- The time of the friend request and of the text message starts at the first user action. It stops at "Send friend request" (P13) or at "Send" (P14).
- The time of T14 from P08 starts at the tap on "Send to friend". The time of T14 after the record of a hand starts at the first key press. The two stop at the tap on "Send to Mika" on P15. The time of T15 starts at the tap on "Share outside". It stops when P15 shows "Handed to the system" or "Link copied".
- If the player leaves P15 before a send or a complete share, T14 and T15 get the result "stopped" (Part 3, section 5.2, G1). After "Canceled" or "Failed" on P15, the task continues, and the player can try again.
- The time stops at the end of the task: "Start tournament" on P03-A (T01), "Confirm and start timer" or "Next level" on P04 (T02 to T04), "Use this structure" (M2-10-sheet), "Done" on P05 (T05), a table event on P05 (T06), a calibration on P05 or in the strip SB-5 (T07), "Fold", "Save + next", or "Save" on P06, the complete hole cards of the card keys (T08-cards), a value of "+ Result" on P08 (T10 in place), or "Save snapshot" on P10 (T11).
- If the player leaves P04 with the back control before the end, a task of P04 gets the result "stopped".
- If the player leaves P05 with the back control or "Set up later" before the end, a task of P05 gets the result "stopped".
- If the player leaves P03-A before "Start tournament", the task T01 gets the result "stopped".
- If the player leaves P10 before "Save snapshot", the task T11 gets the result "stopped".
- The time of T12 and T13 starts at the first user action. It stops when the review shows on P11 (T12), or when the AI summary shows on P12 (T13), after the simulated wait.
- The time of T16 and T17 starts at the first user action ("Tournament review" or "Result card" on P03). It stops when the AI summary shows on P18 (T16), or when the message shows on P19 (T17), after the simulated wait.
- If the player leaves P18 or P19 with the back control while the AI part waits, T16 or T17 gets the result "stopped" (Part 3, section 5.2, G1). A key hand, "Result card", and "Tournament review" do not stop the task: the request continues.
- If the player leaves P11 before the review shows (the back control, "Back to hand", or "Back to quick input"), the task T12 gets the result "stopped". "Cancel" in the pop-up "Missing information", a tap outside it, and the back control while it shows have the same result. If the player leaves P12 with the back control or "Back to quick input" while the AI part waits, the task T13 gets the result "stopped". "Record chips", "Complete", and a key hand do not stop T13 (M6-02-A9).
- One user action is one tap, or one typed field (Part 1, section 1.2).
- One key press is one press of a key in a typed field. This includes the shortcut keys and the delete key.
- If the player goes from P06 to P03 with a text in the box, a task that records a hand gets the result "stopped". An exit with an empty box and a visit to a tool page do not stop the task. If the player leaves a hand of the history before "Save", the task gets the result "stopped". The prototype keeps the input as Part 2 says.
- "Fold" with the reference text also completes T09 (Part 2, section 4.3).
- The back control of the browser is the same as the back control of the page. It is one user action.

### Pass condition

- T08 passes with 1 user action (decision D8, decisions.md: "The task T08 keeps 1 tap").
- The test passes only if each of these tasks has a time of 30 seconds or less (decision D8):
  - The task T09 for example hand 1.
  - The task T11.
  - The task T14 (decisions.md, POKER-6, O8; M7-04-R12).
- The results compare the time of each of these tasks with the limit.
- For example hands 2 and 3, the results show the time and the comparison with the limit. These results are data for the Human. They are not a pass condition.
- The T10 tasks have no time limit (P2-C22). The tasks T02 to T04 and M2-10-sheet have no time limit (Part 1, section 7.2). T12, T13, T15, T16, and T17 have no time limit (Part 3, section 5.2).
- The times of all the other tasks are data for the Human. They are not pass conditions. T08 is 1 user action (decision D8): the results show the number of user actions of each task.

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
