/**
 * Effects of augments whose text is not covered by the description parser in data.ts:
 * economy over time, delayed rewards, and combat stat bonuses.
 */
import { CHAMPIONS, ITEMS } from './data';
import { onManagerHex } from './rules';
import type { AugmentDef, OwnedUnit } from './types';

/** Items handed over after a number of finished player combats. */
export const DELAYED_ITEM_AUGMENTS: Record<string, { combats: number; items: string[] }> = {
  DA_CasterApprentice: { combats: 3, items: ['DA_Component_NeedlesslyLargeRod'] },
  DA_FighterApprentice: { combats: 3, items: ['DA_Component_ChainVest'] },
  DA_MarksmanApprentice: { combats: 3, items: ['DA_Component_BFSword'] },
  DA_BandOfThievesII: { combats: 5, items: ['DA_ThiefsGloves'] },
  DA_BandOfThievesIIPlus: { combats: 5, items: ['DA_ThiefsGloves'] },
  DA_BandOfThievesIIPlusPlus: { combats: 3, items: ['DA_ThiefsGloves'] },
  DA_TankApprentice: { combats: 3, items: ['DA_Component_NegatronCloak'] },
  DA_TeamBuilding: { combats: 5, items: ['DA_Consumable_LesserDuplicator'] },
  DA_SpreadingRoots: { combats: 3, items: ['emblem'] },
  DA_SalvageBin: { combats: 8, items: ['component'] },
  DA_SalvageBinPlus: { combats: 4, items: ['component'] },
};

/** Items handed over once a team-wide combat total is reached. */
export const THRESHOLD_AUGMENTS: Record<string, { stat: 'attacks' | 'damageTaken' | 'manaSpent'; goal: number; items: string[] }> = {
  DA_BackupBows: { stat: 'attacks', goal: 1000, items: ['DA_Component_RecurveBow', 'DA_Component_RecurveBow'] },
  DA_ExtraBuckles: { stat: 'damageTaken', goal: 75000, items: ['DA_Component_GiantsBelt', 'DA_Component_GiantsBelt'] },
  DA_FlowingTears: { stat: 'manaSpent', goal: 7000, items: ['DA_Component_TearOfTheGoddess', 'DA_Component_TearOfTheGoddess'] },
};

export interface AugmentStatBonus {
  flatHp: number;
  hpPct: number;
  adPct: number;
  apPct: number;
  asPct: number;
  dmgAmp: number;
  durability: number;
  critChance: number;
  manaRegen: number;
}

/** Static combat stats one augment gives one unit. Player rows run from 4 (front) to 7 (back). */
export function augmentStatBonus(
  augmentId: string,
  unit: OwnedUnit,
  boardUnits: OwnedUnit[],
  unlockable: ReadonlySet<string>,
): Partial<AugmentStatBonus> {
  const cost = CHAMPIONS[unit.champId]?.cost ?? 0;
  const itemized = unit.items.length > 0;
  switch (augmentId) {
    case 'DA_GlassCannon_Silver':
      return unit.row >= 7 ? { dmgAmp: 0.16 } : {};
    case 'DA_GlassCannon_Gold':
      return unit.row >= 7 ? { dmgAmp: 0.25 } : {};
    case 'DA_FindYourCenter':
      return unit.row === 4 && unit.col === 3 ? { dmgAmp: 0.15, hpPct: 0.25 } : {};
    case 'DA_CritQuintessence':
    case 'DA_CritQuintessencePlus':
      return { critChance: 0.01 };
    case 'DA_CyberneticImplants_Gold':
      return itemized ? { flatHp: 100, adPct: 0.15 } : {};
    case 'DA_CyberneticUplink_Gold':
      return itemized ? { flatHp: 100, manaRegen: 2 } : {};
    case 'DA_CryMeARiver':
      return { manaRegen: 1 };
    case 'DA_ThatsThatEspresso':
      return { asPct: 0.1 };
    case 'DA_GildedSteel':
      return cost <= 4 && boardUnits.some((u) => CHAMPIONS[u.champId]?.cost === 5) ? { durability: 0.08 } : {};
    case 'DA_LegionOfThrees':
      return cost === 3 || unit.items.some((i) => ITEMS[i]?.isEmblem) ? { flatHp: 150, asPct: 0.12 } : {};
    case 'DA_19_RareCollection': {
      const count = new Set(boardUnits.filter((u) => unlockable.has(u.champId)).map((u) => u.champId)).size;
      return { flatHp: 40 * count, asPct: 0.03 * count };
    }
    case 'DA_Augment19_Heartsteel_SmallSquad':
    case 'DA_Augment19_Heartsteel_BigSolo': {
      if (!CHAMPIONS[unit.champId]?.traits.includes('HEARTSTEEL')) return {};
      const small = new Set(boardUnits.filter((u) => CHAMPIONS[u.champId]?.traits.includes('HEARTSTEEL')).map((u) => u.champId)).size <= 3;
      if (augmentId.endsWith('SmallSquad')) return small ? { flatHp: 150, adPct: 0.14, apPct: 0.14 } : {};
      return { flatHp: 200, adPct: 0.15, apPct: 0.15 };
    }
    case 'DA_Jazz19_DigOnThis':
      return CHAMPIONS[unit.champId]?.traits.includes('재즈') ? { hpPct: 0.22, dmgAmp: 0.11 } : {};
    case 'DA_PrecisionandGrace':
      return { asPct: 0.2 };
    case 'DA_FighterFlight':
      return (CHAMPIONS[unit.champId]?.range ?? 9) <= 1 ? { asPct: 0.1 } : {};
    case 'DA_FighterFlightII':
      return (CHAMPIONS[unit.champId]?.range ?? 9) <= 1 ? { asPct: 0.18 } : {};
    case 'DA_ItsMeBaby':
      return unit.row === 7 && unit.col === 6 ? { dmgAmp: 0.15, asPct: 0.15 } : {};
    case 'DA_URF':
      return unit.items.some((i) => i === 'DA_Component_Spatula' || i === 'DA_Component_FryingPan') ? { asPct: 0.2, manaRegen: 3 } : {};
    case 'DA_Augment19_Manager_StakeholderMeeting':
    case 'DA_Augment19_Manager_StakeholderMeetingLate':
      return CHAMPIONS[unit.champId]?.traits.includes('매니저') && onManagerHex(unit) ? { hpPct: 0.1 } : {};
    case 'DA_TheGoldenDragon':
      return unit.items.includes('DA_Artifact_MogulsMail') ? { flatHp: 600, durability: 0.15 } : {};
    case 'DA_SoloPlate':
      return unit.items.some((i) => i.startsWith('DA_GargoyleStoneplate')) && !boardUnits.some((u) => u.uid !== unit.uid && u.row === unit.row)
        ? { hpPct: 0.17 }
        : {};
    case 'DA_PromisedProtection':
      return unit.items.some((i) => i.startsWith('DA_ProtectorsVow')) ? { flatHp: 175 } : {};
    case 'DA_DemonVision19_RockAllNite':
      return CHAMPIONS[unit.champId]?.traits.includes('락') ? { adPct: 0.1, apPct: 0.1 } : {};
    case 'DA_IonicSpark19_ForeverBurningBrighter':
      return CHAMPIONS[unit.champId]?.traits.includes('Ionic Spark') ? { adPct: 0.05, apPct: 0.05 } : {};
    case 'DA_LateGameScaling':
      return cost === 5 ? { hpPct: 0.12, asPct: 0.12 } : {};
    default:
      return {};
  }
}
