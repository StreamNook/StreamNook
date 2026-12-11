// The label under the secret "Nice" accolade's medallion for a meme member number: #69 "Nice",
// #420 "Blaze It", #167 "Six Seven-ish". The accolade id stays `nice`.
// Names live in accolades.catalog.json (`member_number_names`); the streamnook.app member page
// keeps its own copy (functions/utils/profile/memberNumberNames.ts) and the shared accolade cases
// check both. Numbers the chat badge also treats as memes use the badge's words (StreamNookBadge.tsx EASTER_EGGS).
import { CATALOG } from './accoladeCatalogData';

const EXACT = CATALOG.member_number_names.exact;

/** Close enough to 67 to count: any other number ending in 67. */
const SIX_SEVEN_ISH = CATALOG.member_number_names.ends_in_67;

export const memberNumberName = (n: number | null): string | null => {
  if (n === null || !Number.isInteger(n) || n <= 0) return null;
  const exact = EXACT[String(n)];
  if (exact) return exact;
  if (n % 100 === 67) return SIX_SEVEN_ISH;
  return null;
};
