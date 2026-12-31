/**
 * Yaku helpers for the live table.
 *
 * Checks and the mutable `YAKU` table now live in `@hanafuda/rules` so
 * CollectionArea, CPU rating, and lucky-hand checks all score through the
 * same package. Turn pacing and stores are unchanged.
 */

export {
  applyViewingsOption,
  checkAll,
  checkForTeyaku,
  checkForWin,
  getCompleted,
  getProgress,
  teyaku,
  updateTsukiFuda,
  viewingYaku,
  YAKU,
  YAKU_NAMES,
  type CompletedYaku,
  type Yaku,
  type YakuName,
  type YakuProgress,
} from '@hanafuda/rules'
