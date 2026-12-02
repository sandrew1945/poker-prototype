/**
 * The content of the page P02 (Tournament list): the model that
 * ui/tournament-list-page-view.js shows. P02 has the card of the tournament in
 * progress, the summary with its period, the list of the ended tournaments,
 * "+ New tournament", the selection of the period (P02-C), and the question
 * for a second tournament in progress (P02-F).
 *
 * Sources: "Poker PRD Part 1", M1-01-R8, M1-04, and the drafts
 * P02-tournament-list-v2-1 and -2. All functions are pure.
 */
import {
  currencyHeaderText, endedRowDetailText, endQuestionText, handsRecordedText, inProgressDetailText, LIST_TEXT,
  moneyText, netText, notCountedText, percentText, periodText, roiText,
} from './part1-labels.js';
import { PERIOD_OPTION, tournamentListViewOf } from './part1-views.js';
import { formatBlinds } from './status-bar.js';
import { buildSummary } from './summary.js';
import { CLOCK_STATUS } from './tournament-status.js';
import {
  allTournaments, buyInTotalOf, endedTournaments, handsRecordedOf, isInProgress, netResultOf,
} from './tournaments.js';

/**
 * Builds the content of P02.
 * @param {{ data: object, view: object | null }} input - the session data and the page state (part1-views.js)
 * @returns {object} the model
 */
export function buildTournamentListModel({ data, view }) {
  const listView = tournamentListViewOf(view);
  const tournaments = allTournaments(data);
  const inProgress = tournaments.find(isInProgress) ?? null;
  return {
    title: LIST_TEXT.TITLE,
    empty: tournaments.length === 0 ? { title: LIST_TEXT.NO_TOURNAMENTS, line: LIST_TEXT.NO_TOURNAMENTS_LINE } : null,
    inProgress: inProgress ? buildInProgressCard(inProgress) : null,
    summary: buildSummaryModel(tournaments, listView.period),
    ended: buildEndedList(data),
    newTournament: { label: LIST_TEXT.NEW_TOURNAMENT, isMain: inProgress === null },
    sheet: listView.sheet ? buildSheet(listView.sheet) : null,
    dialog: listView.isSecondDialogOpen && inProgress ? buildSecondDialog(inProgress) : null,
  };
}

/** The card "In progress" (M1-01-R7, M1-04-R1). */
function buildInProgressCard(tournament) {
  const isSynced = tournament.clock && tournament.clock.status !== CLOCK_STATUS.NOT_SYNCED;
  return {
    id: tournament.id,
    label: LIST_TEXT.IN_PROGRESS,
    name: tournament.name,
    detail: inProgressDetailText(tournament.game, isSynced ? tournament.level : null, isSynced ? formatBlinds(tournament.blinds) : null),
    hands: handsRecordedText(handsRecordedOf(tournament)),
    continueText: LIST_TEXT.CONTINUE,
  };
}

/** The summary (M1-04-R3 to R12). Without an ended tournament, P02 shows no summary (M1-04-A6). */
function buildSummaryModel(tournaments, period) {
  const summary = buildSummary(tournaments, period);
  if (!summary.hasEndedTournament) {
    return null;
  }
  return {
    label: LIST_TEXT.SUMMARY,
    periodText: periodText(period),
    isPeriodSet: period !== null,
    counts: [
      { value: String(summary.counted), label: LIST_TEXT.TOURNAMENTS },
      { value: String(summary.cashes), label: LIST_TEXT.CASHES },
      { value: percentText(summary.itmPercent), label: LIST_TEXT.ITM },
      { value: percentText(summary.finalTablePercent), label: LIST_TEXT.FINAL_TABLE },
      { value: percentText(summary.winnerPercent), label: LIST_TEXT.WINNER },
    ],
    currencies: summary.byCurrency.map((group) => ({
      header: currencyHeaderText(group.currency, group.tournaments),
      cells: [
        { value: moneyText(group.currency, group.buyInTotal), label: LIST_TEXT.BUY_IN_TOTAL },
        { value: moneyText(group.currency, group.prizeTotal), label: LIST_TEXT.PRIZE_TOTAL },
        { value: netText(group.currency, group.net), label: LIST_TEXT.NET_RESULT },
        { value: roiText(group.roiPercent), label: LIST_TEXT.ROI },
      ],
    })),
    emptyText: summary.counted === 0 ? LIST_TEXT.NO_TOURNAMENTS_IN_PERIOD : null,
    notCountedText: summary.notCounted > 0 ? notCountedText(summary.notCounted) : null,
  };
}

/** The ended tournaments, the newest first (M1-01-R8). The period does not change the list (M1-04-R10). */
function buildEndedList(data) {
  const rows = endedTournaments(data).map((tournament) => {
    const net = netResultOf(tournament);
    return {
      id: tournament.id,
      name: tournament.name,
      detail: endedRowDetailText(tournament.currency, buyInTotalOf(tournament), tournament.prize),
      net: net === null ? LIST_TEXT.UNKNOWN : netText(tournament.currency, net),
    };
  });
  return rows.length > 0 ? { label: LIST_TEXT.ENDED, rows } : null;
}

/** The selection of the period (P02-C). */
function buildSheet(sheet) {
  const isRange = sheet.option === PERIOD_OPTION.RANGE;
  return {
    title: LIST_TEXT.PERIOD,
    closeText: LIST_TEXT.CLOSE,
    options: [
      { id: PERIOD_OPTION.ALL, label: LIST_TEXT.ALL_TOURNAMENTS, isSelected: !isRange },
      { id: PERIOD_OPTION.RANGE, label: LIST_TEXT.DATE_RANGE, isSelected: isRange },
    ],
    range: isRange ? { fromLabel: LIST_TEXT.FROM, toLabel: LIST_TEXT.TO, fromText: sheet.fromText, toText: sheet.toText } : null,
    errorText: sheet.hasError ? LIST_TEXT.PERIOD_NOT_VALID : null,
    applyText: LIST_TEXT.APPLY,
  };
}

/** The question for a second tournament in progress (P02-F, M1-01-R6). */
function buildSecondDialog(tournament) {
  return {
    title: LIST_TEXT.SECOND_TITLE,
    line: LIST_TEXT.SECOND_LINE,
    question: endQuestionText(tournament.name),
    endText: LIST_TEXT.END_AND_NEW,
    cancelText: LIST_TEXT.CANCEL,
  };
}
