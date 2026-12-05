/**
 * The sample texts of the three export formats: the previews P16-D (TXT),
 * P16-E (JSON), and P16-F (CSV) of "Poker PRD Part 3", section 5.3. The texts
 * are copies of the drafts P16-export-v2-2. The prototype does not make the
 * text of a file from the records, and it saves no file.
 *
 * The drafts are examples from the requirements only (P3-Q13, P3-Q29): the
 * attribute names, the column names, and the layout are not final. A line of
 * the drafts is one item of a list here. The JSON text has the line breaks of
 * the draft, with two spaces for each level.
 */

/** P16-D: the TXT Hand History of the three selected hands #28, #19, and #21. */
const TXT_LINES = [
  '# Poker APP hand history · format 1.0',
  '# [AI] = read by the App from your text, not changed by you',
  '# [calc] = calculated · [check] = not sure · Unknown = no data',
  '',
  'Hand #28 · DRAFT · ADDED LATER (after hand #12)',
  '2026-11-28 MTT NLH · 2026-11-28 · Time: Unknown',
  'Level 3 [check] · Blinds 100/200 · Ante 200 [check]',
  'Players: Unknown · Hero: position Unknown · Stack Unknown',
  'Hole cards: QQ (suits Unknown) [AI]',
  'Pre-flop: Hero raises to 1,000 (5BB [check]) total bet [AI]',
  'Pre-flop: BTN calls 1,000 (5BB [check]) total bet [AI]',
  'Flop: Unknown · Turn: Unknown · River: Unknown',
  'Result: Unknown',
  '',
  'Hand #19 · 2026-11-28 MTT NLH · 2026-11-28 16:01',
  'Level 5 · Blinds 200/400 · Ante 400 · 9 players',
  'Hero: CO · Stack 18,400 (46BB [calc])',
  'Hole cards: As Kd',
  'Pre-flop: Hero raises to 1,000 (2.5BB [calc]) total bet',
  'Pre-flop: BTN calls 1,000 (2.5BB [calc]) total bet',
  'Flop [Kh 7s 2d] · Pot 3,000 (7.5BB) [calc]',
  'Flop: Hero bets 1,200 (3BB [calc]) total bet',
  'Flop: BTN calls 1,200 (3BB [calc]) total bet',
  'Turn [5c] · Pot 5,400 (13.5BB) [calc]',
  'Turn: Hero bets 3,000 (7.5BB [calc]) total bet',
  'Turn: BTN calls 3,000 (7.5BB [calc]) total bet',
  'River [9h] · Pot 11,400 (28.5BB) [calc]',
  'River: Hero checks · BTN checks',
  'Showdown: Hero As Kd · BTN Kc Qc',
  'System decision: Hero wins [calc]',
  'Actual result: Hero +6,200 (+15.5BB) [calc]',
  '',
  'Hand #21 · 2026-11-28 MTT NLH · 2026-11-28 16:04',
  'Level 5 · Blinds 200/400 · Ante 400 · 9 players',
  'Hero: LJ · Stack 24,000 (60BB [calc])',
  'Hole cards: AQs (suits Unknown) [AI]',
  'Pre-flop: Hero raises to 1,000 (2.5BB) total bet [AI]',
  'Pre-flop: BB raises to 3,000 (7.5BB) total bet [check]',
  'Pre-flop: Hero folds [AI] · Pot 4,600 (11.5BB) [check]',
  'Actual result: Hero -1,000 (-2.5BB) [AI]',
];

/** P16-E: the JSON file of the same three hands. */
const JSON_LINES = [
  '{',
  '  "format_version": "1.0",',
  '  "mark_values": ["fact", "calc", "ai", "unknown"],',
  '  "tournament": { "name": "2026-11-28 MTT NLH",',
  '    "date": "2026-11-28", "currency": "USD" },',
  '  "hands": [',
  '    { "hand_no": 28,',
  '      "draft": true,',
  '      "added_later": true, "after_hand_no": 12,',
  '      "text": "QQ r1k BTN c",',
  '      "level": { "value": 3, "mark": "calc", "check": true },',
  '      "bb": { "value": 200, "mark": "calc", "check": true },',
  '      "hero_position": { "mark": "unknown" },',
  '      "hero_stack": { "mark": "unknown" },',
  '      "hero_cards": { "value": "QQ", "suits": "unknown",',
  '        "mark": "ai", "check": false },',
  '      "actions": [',
  '        { "street": "preflop", "player": "Hero",',
  '          "action": "raise", "amount": 1000,',
  '          "unit": "chips", "meaning": "total_bet",',
  '          "bb_at_hand": 200, "amount_bb": 5,',
  '          "mark": "ai", "check": false },',
  '        { "street": "preflop", "player": "BTN",',
  '          "action": "call", "amount": 1000,',
  '          "unit": "chips", "meaning": "total_bet",',
  '          "bb_at_hand": 200, "amount_bb": 5,',
  '          "mark": "ai", "check": false } ],',
  '      "board": { "mark": "unknown" },',
  '      "system_decision": { "mark": "unknown" },',
  '      "actual_result": { "mark": "unknown" } },',
  '    { "hand_no": 19, "draft": false,',
  '      "added_later": false,',
  '      "text": "AsKd r1k BTN c / Kh7s2d b1200 BTN c / …",',
  '      "system_decision": { "value": "hero_wins",',
  '        "mark": "calc" },',
  '      "actual_result": { "value": 6200, "unit": "chips",',
  '        "mark": "calc" }, … },',
  '    { "hand_no": 21, … } ]',
  '}',
];

/** P16-F: the CSV file of the full tournament: the columns, two tables with a part of the columns, and the text. */
const CSV = {
  summary: '1 row of column names · 28 rows of data',
  columnsTitle: 'Columns (22)',
  columns:
    'tournament, date, hand_no, time, kind, level, sb, bb, ante, players, hero_position, hero_cards, hero_stack, ' +
    'bb_depth, draft, added_later, result, net_chips, to_calibrate, missing_fields, ai_fields, check_fields',
  rowsTitle: 'Rows (part of the columns)',
  tables: [
    {
      head: ['hand_no', 'kind', 'level', 'bb', 'hero_cards', 'hero_stack', 'net_chips'],
      rows: [
        ['28', 'hand', '3', '200', 'QQ', '', ''],
        ['27', 'fold', '5', '400', '', '24000', ''],
        ['26', 'hand', '5', '400', 'AKo', '24000', ''],
        ['25', 'skip', '5', '400', '', '24000', ''],
        ['21', 'hand', '5', '400', 'AQs', '24000', '-1000'],
        ['19', 'hand', '5', '400', 'AsKd', '18400', '6200'],
      ],
    },
    {
      head: ['hand_no', 'draft', 'added_later', 'missing_fields', 'ai_fields', 'check_fields'],
      rows: [
        ['28', 'yes', 'yes', 'position; …', 'cards; actions', 'level; bb'],
        ['27', 'no', 'no', 'cards; net', '', ''],
        ['26', 'yes', 'no', 'board; …', 'cards; actions', ''],
        ['25', 'no', 'no', '', '', ''],
        ['21', 'no', 'no', '', 'cards; actions', 'raise; pot'],
        ['19', 'no', 'no', '', '', ''],
      ],
    },
  ],
  textTitle: 'Text of the file (column names and hand 26)',
  textLines: [
    'tournament,date,hand_no,time,kind,level,sb,bb,ante,players,',
    'hero_position,hero_cards,hero_stack,bb_depth,draft,added_later,',
    'result,net_chips,to_calibrate,missing_fields,ai_fields,check_fields',
    '2026-11-28 MTT NLH,2026-11-28,26,16:13,hand,5,200,400,400,9,',
    'SB,AKo,24000,60,yes,no,,,,"board; result; net_chips",',
    '"hero_cards; actions",',
  ],
};

export const EXPORT_FILES = {
  txtLines: TXT_LINES,
  jsonLines: JSON_LINES,
  csv: CSV,
  /** The place of the saved files in the example of the system file page (draft P16-G). */
  saveLocation: 'On My iPhone › Poker APP',
};
