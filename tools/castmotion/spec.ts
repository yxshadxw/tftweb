// Hand-authored skill choreography: which real Set 19 clips play, in which order, for every champion's ability.
//
// Grammar (clip names are matched by unique, case-insensitive suffix against the model's own clip list):
//   A > B > C     clips played back to back; a non-final clip is cut once its motion settles
//   A~1.2         play A for exactly 1.2 s (loops when the clip is shorter: channels, spins, held poses)
//   A@0.3         start A 0.3 s in
//   A*            the ability lands during this clip (default: the last clip before the recovery)
//   ... < R       recovery clip, only shown while the champion has nothing else to do
//
// `hit` overrides the measured impact time (seconds inside the starred clip).
// `alt` replaces `main` on every Nth cast (`every`, or `every3` at 3 stars), `cycle` rotates through a list.
export interface CastSpec {
  main?: string;
  cycle?: string[];
  alt?: string;
  every?: number;
  every3?: number;
  hit?: number;
  altHit?: number;
  /** Overrides how long the champion is held (leaps must land before anything may interrupt them). */
  lock?: number;
  altLock?: number;
  /** Jump height while the ability moves the champion. */
  arc?: number;
}

export const CAST_SPEC: Record<string, CastSpec> = {
  ahri_kda3: { main: 'KDA3_Spell', hit: 0.4, alt: 'KDA3Spell2', altHit: 0.4, every: 2 },
  akali_truedamage2: { main: 'Spell1 > Spell4Dash2*', hit: 0.05 },
  akali_kda3: { main: 'Spell3DashSpraycan', hit: 0.2, lock: 0.6 },
  alistar_longhorn: { main: 'spell1' },
  alune_heartsteel: { main: 'SpellCharge > SpellFire*' },
  amumu_emumu: { main: 'spell4' },
  annie_ionicspark: { main: 'Spell2', hit: 0.35 },
  annietibbers_ionicspark: { main: 'Roar', hit: 0.3, lock: 0.85 },
  aphelios_heartsteel2: { main: 'ESpell1', lock: 0.8 },
  ashe_oceansong: { main: 'Spell1IN > Spell1*' },
  aurora_ionicspark: { main: 'Spell2', hit: 0.48, lock: 0.8 },
  bard_jazz: { main: 'Spell4', hit: 0.48, lock: 0.8 },
  baronnashor_yordle: { main: 'Spell1' },
  braum_illbeats: { main: 'Spell4', hit: 0.58 },
  briar_ionicspark: { main: 'Spell4_Dash_Enter~0.5* > Spell4_Dash_Exit', hit: 0.4, lock: 0.85 },
  camille_fiendqueller: { main: 'Spell20 < Spell2toIdle' },
  draven_illbeats: { main: 'Spell' },
  drmundo_corporate: { main: 'Spell4Idle' },
  ekko_truedamage2: { main: 'Damage2Spell', hit: 0.43, lock: 0.7 },
  elise_ionicspark: { main: 'Attack2' },
  evelynn_kda3: { main: 'Spell4 < Spell4OUT', hit: 0.3, lock: 0.93 },
  ezreal_heartsteel2: { main: 'Spell1 > Spell2* < Spell2toIdle' },
  galio_debonair: { main: 'spell1', hit: 0.3, lock: 0.7 },
  garen_demaciavice: { main: 'Attack02' },
  gnar_pentakillactiii: { main: 'Spell1', lock: 0.95 },
  gragas_musicfan: { main: 'Spell2Loop~0.68 > Spell2Winddown*' },
  graves_poolparty: { main: 'Spell3', hit: 0.2 },
  gwen_ionicspark: { main: 'Spell3Dash > Attack1*', hit: 0.38 },
  illaoi_illbeats: { main: 'Spell1' },
  janna_heavenscale: { main: 'GuFengCast', alt: 'UltWindup > UltLoop~0.9* < UltWinddown', every: 4, every3: 1, altHit: 0.1 },
  jax_project: { main: 'Spell1' },
  jhin_classical: { main: 'SpellConductorCast' },
  jinx_ionicspark: { main: 'Spell_Intro > Spell_Loop~1.0* > Spell_Exit', hit: 0.15 },
  kaisa_kda3: { main: 'EWarpAttack01', lock: 0.7 },
  karthus_pentakilliiilostchapter: { main: 'Spell4Short' },
  katarina_prestigemasqueoftheblackrose: { main: 'spell4' },
  kayle_pentakilliiilostchapter: { main: 'spell4 < SpelltoIdle' },
  kayn_heartsteel2: { main: 'Spell2', hit: 0.32, lock: 0.85 },
  kennen_truedamage: { main: 'attack2', hit: 0.45, lock: 0.7 },
  kobuko_glitterbomb: { main: 'Spell_1', hit: 0.33, lock: 1.2 },
  ksante_heartsteel2: { main: 'HEARTSTEEL2_Spell2_Enter > Spell2_Dash~0.45* > Spell1A', hit: 0.05, lock: 1.3 },
  leesin_divineheavenscale: { cycle: ['Spell1 < Spell1toIdle', 'Spell3', 'Spell2 > Spell4*'] },
  leona_kda: { main: 'SpellTFT' },
  lillia_kda: { main: 'Spell2' },
  locke_base: { main: 'Spell1L > Spell3Blink*' },
  lucian_heartseeker: { main: 'Spell2', hit: 0.35, lock: 0.95 },
  lulu_hyperpop: { main: 'Spell4' },
  lux_ionicspark: { main: 'Attack2' },
  malzahar_debonair: { main: 'skin06spell4~2.0', hit: 0.4 },
  mel_rnb: { main: 'RnBSpell', hit: 0.43, lock: 0.9 },
  missfortune_arcade: { main: 'spell1', lock: 0.7 },
  monkeyking_radiant: { main: 'spell2', hit: 0.5, lock: 1.1 },
  mordekaiser_pentakilliiilostchapter: { main: 'Spell3Cast' },
  nasus_archduke: { main: 'Spell3Full', hit: 0.35 },
  neeko_kdasuperfan: { main: 'Attack2' },
  nidalee_lailusin: { main: 'spell1', hit: 0.3, lock: 0.75 },
  nunu_spacegroove: { main: 'Spell2In', hit: 0.9, lock: 1.1 },
  olaf_pentakilliiilostchapter: { main: 'spell3' },
  pyke_fiendqueller: { main: 'Spell4~0.4 > Spell4Fire* < Spell4toIdle1', hit: 0.05, lock: 0.8 },
  qiyana_truedamage2: { main: 'Spell2~0.45* > Spell4@0.35 < Spell4INTOIdle', hit: 0.25, lock: 0.95 },
  rakan_prestigedragonmancer: { main: 'Wdash~0.35 > Wactivate*', hit: 0.15, lock: 1.5 },
  rell_rnb: { main: 'RnBSpell1' },
  renata_masqueoftheblackrose: { main: 'Spell1Activate > Spell1FlingBack < Spell1FlingBackINTOIdle', hit: 0.05, lock: 0.7 },
  renekton_poolparty: { main: 'poolpartyspell4~0.5 > renektonspell1*' },
  samira_masqueoftheblackrose: { main: 'Spell4Start' },
  senna_truedamage2: { main: 'Spell1 < Spell1out' },
  seraphine_kdaalloutindie: { main: 'Spell2passive~2.85 < Spell2passivetoidle', hit: 0.35, lock: 2.85 },
  sett_heartsteel2: { main: 'Spell1A > Spell1B* < Spell1BINTOIdle' },
  shyvana_ionicspark: { main: 'Attack2_start > Attack2hit* < Attack2_to_idle' },
  smeech_jazz: { main: 'SpellAntic > JazzSpell > SpellSpin*', hit: 0.3, lock: 1.4 },
  sona_dj: { main: 'Spell2' },
  swain_fiendqueller: { main: 'DemonWindup', hit: 0.3, lock: 0.9 },
  syndra_poolparty: { main: 'Spell', lock: 1.55 },
  taliyah_poolparty: { main: 'Spell10', alt: 'Spell4toRun > Spell4Run~0.5* > Spell4JumpOffRun', every: 3, every3: 1, altHit: 0.25 },
  taric_poolparty: { main: 'Spell2', hit: 0.38, lock: 0.8 },
  teemo_glitterbomb: { main: 'Spell' },
  thresh_dreamraider: { main: 'Spell4', hit: 0.55, lock: 0.8 },
  tristana_riotgirl: { main: 'Spell3' },
  twistedfate_tango: { main: '2012spell1' },
  varus_fiendqueller: { main: 'Spell3' },
  vayne_demoncursed: { main: 'Spell4', hit: 0.33, lock: 0.7 },
  vi_project: { main: 'ViSpell3', lock: 0.9 },
  viego_dissonanceofpentakill: { main: 'Spell2Dash < Spell2Dashtoidle' },
  vladimir_masqueoftheblackrose: { main: 'spell1', hit: 0.45, lock: 0.8, alt: 'spell3cast', altHit: 0.3, every: 5, every3: 1 },
  xayah_prestigebravephoenix: { main: 'Spell4base < Spell42idle', hit: 0.7, lock: 1.6 },
  yasuo_truedamage2: { main: 'Spell1A', alt: 'Spell1C > spell4*', every: 3, altHit: 0.12, altLock: 1.65 },
  yone_heartsteel2: { main: 'Attack01* > Attack02 > Attack03 > Attack04 < Attack04toIdle01', hit: 0.2, lock: 1.35 },
  yorick_pentakilliiilostchapter: { main: 'PentakillActivation', hit: 0.45, lock: 1.6 },
  yunara_ionicspark: { main: 'Spell1Attack1 < Spell1Attack1toIdle' },
  yuumi_illbeats: { cycle: ['DiscSpell_R', 'DiscSpell_L'] },
  zac_poolparty: { main: 'spell3windup~1.8* > spell3back', hit: 1.78, lock: 2.8, arc: 1.8 },
  zeri_prestigefrightnight: { main: 'AS_Spell3 > Spell1Ult*' },
  ziggs_hyperpop: { main: 'Spell4', hit: 0.5 },
  zoe_poolparty: { main: 'Spell1bbase > Spell1180* < Spell1toIdle' },
};
