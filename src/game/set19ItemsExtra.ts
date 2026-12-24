// Real TFT Set 19 (Prismatic Tour) Radiant, Artifact, Support and Consumable items
// scraped from lolchess.gg /items/set19 (Patch 19.1). Do not hand-edit values.
export const SET19_EXTRA_ITEMS = [
 {
  "apiName": "DA_Artifact_AegisOfDawn",
  "name": "새벽의 방패",
  "desc": "2.5초마다 1칸 내 적의 방어력을 3 훔치고 장착 유닛 방어력의 ?만큼 체력 회복\n황혼의 방패도 장착하고 있을 경우 이 아이템의 효과가 대신 1.25초마다 발동됨\n스테이지에 비례해 체력 회복량 증가",
  "fromDesc": "%i:scaleHealth% +400\n%i:scaleArmor% +50",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AegisOfDawn_1777375383-tft_item_artifact_aegisofdawn_tft_set16_bordered.png",
  "kind": "artifact",
  "lolchessKey": "AegisOfDawn"
 },
 {
  "apiName": "DA_Artifact_AegisOfDusk",
  "name": "황혼의 방패",
  "desc": "2.5초마다 1칸 내 적의 마법 저항력을 3 훔치고 장착 유닛 마법 저항력의 18%만큼 마법 피해를 입힘\n새벽의 방패도 장착하고 있을 경우 이 아이템의 효과가 대신 1.25초마다 발동됨\n스테이지에 비례해 피해량 증가",
  "fromDesc": "%i:scaleHealth% +400\n%i:scaleMR% +70",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AegisOfDusk_1777375357-tft_item_artifact_aegisofdusk_tft_set16_bordered.png",
  "kind": "artifact",
  "lolchessKey": "AegisOfDusk"
 },
 {
  "apiName": "DA_Artifact_BlightingJewel",
  "name": "역병의 보석",
  "desc": "마법 피해를 입히면 대상의 마법 저항력 2 감소. 대상의 마법 저항력이 0이면 대신 장착 유닛이 마나 2 획득\n지속 피해 효과는 적 하나당 0.5초마다 한 번만 발동됩니다.",
  "fromDesc": "%i:scaleAP% +20%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BlightingJewel_1714029927-tft_item_artifact_blightingjewel.png",
  "kind": "artifact",
  "lolchessKey": "BlightingJewel"
 },
 {
  "apiName": "DA_Artifact_CappaJuice",
  "name": "카파 주스",
  "desc": "장착 유닛이 처치에 관여할 때마다 모자 착용. 장착 유닛이 모자 하나당 공격력 및 주문력 1% 획득. 사망 시 모든 모자의 20% 상실\n현재 모자 개수: ?",
  "fromDesc": "%i:scaleAD% +25%\n%i:scaleAP% +25%\n%i:scaleAS% +25%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CappaJuice_1777375350-tft16_artifact_kappajuice_tft_set16_bordered.png",
  "kind": "artifact",
  "lolchessKey": "CappaJuice"
 },
 {
  "apiName": "DA_CrownguardRadiant",
  "name": "찬란한 크라운가드",
  "desc": "전투 시작: 8초 동안 최대 체력의 30%에 해당하는 보호막 획득\n장착 유닛에게 적용되는 체력 회복 및 보호막 효과 50% 증가",
  "fromDesc": "%i:scaleHealth% +200\n%i:scaleAP% +10%\n%i:scaleArmor% +20",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CrownguardRadiant_1693376378-crownguard_radiant.png",
  "kind": "radiant",
  "baseKey": "Crownguard",
  "lolchessKey": "CrownguardRadiant"
 },
 {
  "apiName": "DA_Artifact_Dawncore",
  "name": "새벽심장",
  "desc": "장착 유닛 스킬 사용 시 마나 소모량 10 감소. 이후 다음 스킬 사용 시 마나 소모량 5% 감소 (최소 15)",
  "fromDesc": "%i:scaleAD% +20%\n%i:scaleAP% +20%\n%i:TFTManaRegen% +1",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEDawncore_1752038401-Dawncore.png",
  "kind": "artifact",
  "lolchessKey": "Dawncore"
 },
 {
  "apiName": "DA_Artifact_EternalPact",
  "name": "영원한 서약",
  "desc": "전투당 한 번, 최대 체력이 가장 많은 아군 챔피언과 결속. 해당 아군 사망 시 마나 재생 10, 주문력 40% 획득.\n해당 아군이 스킬 사용 시 마나 10 획득. 6초마다 해당 아군에게 장착 유닛 주문력의 200%에 해당하는 보호막 부여",
  "fromDesc": "%i:scaleAP% +35%\n%i:TFTManaRegen% +1",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/EternalPact_1777375398-tft16_artifact_eternalpact_tft_set16_bordered.png",
  "kind": "artifact",
  "lolchessKey": "EternalPact"
 },
 {
  "apiName": "DA_EvenshroudRadiant",
  "name": "찬란한 저녁갑주",
  "desc": "3칸 내에 있는 적 30% 파열. 전투 시작 후 20초 동안 방어력과 마법 저항력 50 증가\n파열: 방어력 감소",
  "fromDesc": "%i:scaleHealth% +500\n%i:scaleMR% +40",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/EvenshroudRadiant_1693376501-evenshroud_radiant.png",
  "kind": "radiant",
  "baseKey": "Evenshroud",
  "lolchessKey": "EvenshroudRadiant"
 },
 {
  "apiName": "DA_ProtectorsVowRadiant",
  "name": "찬란한 수호자의 맹세",
  "desc": "전투 시작: 마나 40 획득\n체력이 40%일 때 마나 30 및 최대 체력의 50%에 해당하는 보호막 획득",
  "fromDesc": "%i:scaleArmor% +50\n%i:scaleMR% +50\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FimbulwinterRadiant_1662688928-fimbulwinter_radiant.png",
  "kind": "radiant",
  "baseKey": "Fimbulwinter",
  "lolchessKey": "FimbulwinterRadiant"
 },
 {
  "apiName": "DA_Artifact_Fishbones",
  "name": "생선대가리",
  "desc": "기본 공격 시 무작위 적을 대상으로 지정. 공격 사거리 +2 증가",
  "fromDesc": "%i:scaleAD% +35%\n%i:scaleAS% +25%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Fishbones_1714028339-tft_item_artifact_fishbones.png",
  "kind": "artifact",
  "lolchessKey": "Fishbones"
 },
 {
  "apiName": "DA_Artifact_NavoriFlickerblade",
  "name": "명멸검",
  "desc": "기본 공격 시 중첩되는 공격 속도 4% 획득. 또한 기본 공격 3회마다 공격력 2%, 주문력 2% 획득",
  "fromDesc": "%i:scaleAP% +10%\n%i:scaleAS% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Flickerblade_1748484851-명멸검.jpg",
  "kind": "artifact",
  "lolchessKey": "Flickerblade"
 },
 {
  "apiName": "DA_Artifact_ForbiddenIdol",
  "name": "금지된 우상",
  "desc": "보호막 흡수량의 50%가 최대 체력으로 전환됩니다.",
  "fromDesc": "%i:scaleHealth% +500\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ForbiddenIdol_1714030179-tft_item_artifact_forbiddenidol.png",
  "kind": "artifact",
  "lolchessKey": "ForbiddenIdol"
 },
 {
  "apiName": "DA_Artifact_GamblersBlade",
  "name": "도박꾼의 칼날",
  "desc": "보유한 골드마다 추가 공격 속도 1% 획득. (최대 30골드)\n기본 공격할 때마다 6% 확률로 1골드 획득\n이번 게임에서 획득한 골드: ?\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleAS% +55%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GamblersBlade_1699930369-tft10_gamblersblade.tft_set10%20(1).png",
  "kind": "artifact",
  "lolchessKey": "GamblersBlade"
 },
 {
  "apiName": "DA_Artifact_HellfireHatchet",
  "name": "지옥불 손도끼",
  "desc": "기본 공격 시 장착 유닛 최대 체력의 3%만큼 추가 물리 피해를 입힘. 잃은 체력 1%당 공격 속도 1.5% 획득",
  "fromDesc": "%i:scaleHealth% +400\n%i:scaleSV% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HellfireHatchet_1777375329-tft_item_artifact_hellfirehatchet_tft_set16_bordered.png",
  "kind": "artifact",
  "lolchessKey": "HellfireHatchet"
 },
 {
  "apiName": "DA_Artifact_HorizonFocus",
  "name": "지평선의 초점",
  "desc": "적을 기절시키면 벼락을 떨어뜨려 대상 최대 체력의 30%에 해당하는 마법 피해를 입힙니다.",
  "fromDesc": "%i:scaleHealth% +250\n%i:scaleArmor% +20\n%i:scaleMR% +20\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HorizonFocus_1714029051-tft_item_artifact_horizonfocus.png",
  "kind": "artifact",
  "lolchessKey": "HorizonFocus"
 },
 {
  "apiName": "DA_Artifact_Hullcrusher",
  "name": "선체분쇄자",
  "desc": "전투 시작: 인접한 아군이 없다면 체력 500, 공격력 15%, 주문력 15% 획득",
  "fromDesc": "%i:scaleArmor% +60\n%i:scaleMR% +60",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Hullcrusher_1710227062-tft9_ornnitem_hullbreaker.png",
  "kind": "artifact",
  "lolchessKey": "Hullcrusher"
 },
 {
  "apiName": "DA_Artifact_TheIndomitable",
  "name": "불굴",
  "desc": "장착 시 이동 속도 대폭 감소\n최대 체력 15% 획득 및 저지 불가 상태가 되고 현재 대상을 근접 공격 사거리로 끌어당김\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleHealth% +500\n%i:scaleArmor% +20\n%i:scaleMR% +20",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IndomitableGauntlet_1748484841-불굴.jpg",
  "kind": "artifact",
  "lolchessKey": "IndomitableGauntlet"
 },
 {
  "apiName": "DA_AdaptiveHelm_Radiant",
  "name": "찬란한 적응형 투구",
  "desc": "모든 요소로부터 얻는 마나 30% 증가. 장착 시 역할군에 따라 추가 효과 획득\n탱커 및 전사: 방어력 및 마법 저항력 85 획득\n기타 역할군: 공격력 및 주문력 35% 획득",
  "fromDesc": "%i:scaleMR% +40\n%i:TFTManaRegen% +6",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/JakshotheProtean_1693364692-adaptive_helm_radiant.png",
  "kind": "radiant",
  "baseKey": "JakshotheProtean",
  "lolchessKey": "JakshotheProtean"
 },
 {
  "apiName": "DA_Artifact_LichBane",
  "name": "리치베인",
  "desc": "스킬을 사용한 후 첫 번째 기본 공격 시 ?의 추가 마법 피해를 입힘\n스테이지에 비례해 피해량 증가",
  "fromDesc": "%i:scaleAP% +55%\n%i:scaleAS% +10%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LichBane_1714030255-tft_item_artifact_lichbane.png",
  "kind": "artifact",
  "lolchessKey": "LichBane"
 },
 {
  "apiName": "DA_Artifact_LightshieldCrest",
  "name": "라이트실드 문장",
  "desc": "3초마다 체력 비율이 가장 낮은 아군에게 5초 동안 방어력과 마법 저항력을 합한 수치의 70%만큼 피해를 흡수하는 보호막을 씌움\n사망 시 모든 아군에게 이 보호막 부여",
  "fromDesc": "%i:scaleArmor% +55\n%i:scaleMR% +55",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LightshieldCrest_1714030338-tft_item_artifact_lightshieldcrest.png",
  "kind": "artifact",
  "lolchessKey": "LightshieldCrest"
 },
 {
  "apiName": "DA_Artifact_LudensTempest",
  "name": "루덴의 폭풍",
  "desc": "대상 처치 후 남는 피해량의 100%+130에 해당하는 마법 피해를 대상과 가장 가까운 적 두 명에게 입힙니다.",
  "fromDesc": "%i:scaleAD% +55%\n%i:scaleAP% +55%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LudensTempest_1714029478-tft_item_artifact_ludenstempest.png",
  "kind": "artifact",
  "lolchessKey": "LudensTempest"
 },
 {
  "apiName": "DA_Artifact_Mittens",
  "name": "방한 장갑",
  "desc": "착용자의 몸집이 줄고 이동 속도가 증가하며 둔화, 화상, 상처 효과에 면역이 됨\n둔화: 공격 속도 감소\n화상: 매초 대상 최대 체력의 일정 비율만큼 고정 피해\n상처: 체력 회복량 감소",
  "fromDesc": "%i:scaleAS% +65%\n%i:scaleDA% +15%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Mittens_1714029155-tft_item_artifact_mittens.png",
  "kind": "artifact",
  "lolchessKey": "Mittens"
 },
 {
  "apiName": "DA_Artifact_MogulsMail",
  "name": "거물의 갑옷",
  "desc": "피해를 입으면 방어력 1, 마법 저항력 1, 체력 3 획득. (최대 35회 중첩)\n최대 중첩 시 %i:goldCoins% 1골드 획득. 이후 11초마다 %i:goldCoins% 1골드 획득\n이번 게임에서 획득한 골드: ?\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleHealth% +300",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MogulsMail_1693364912-moguls_mail.png",
  "kind": "artifact",
  "lolchessKey": "MogulsMail"
 },
 {
  "apiName": "DA_NashorsToothRadiant",
  "name": "찬란한 내셔의 이빨",
  "desc": "기본 공격 시 추가 마나 4 획득. 치명타 적중 시 추가 마나 획득",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleAP% +30%\n%i:scaleAS% +20%\n%i:scaleCrit% +40%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NashorsToothRadiant_1693376535-nashors_tooth_radiant.png",
  "kind": "radiant",
  "baseKey": "NashorsTooth",
  "lolchessKey": "NashorsToothRadiant"
 },
 {
  "apiName": "DA_Artifact_DeathsDefiance",
  "name": "죽음의 저항",
  "desc": "받는 피해량의 50%를 4초 동안 치명적이지 않은 피해로 받음\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleAD% +25%\n%i:scaleArmor% +40\n%i:scaleAS% +15%\n%i:scaleSV% +25%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemDeathsDance_1644815852.png",
  "kind": "artifact",
  "lolchessKey": "OrnnItemDeathsDance"
 },
 {
  "apiName": "DA_Artifact_Manazane",
  "name": "마나자네",
  "desc": "전투 중 처음으로 스킬을 사용하면 5초 동안 마나 110 획득",
  "fromDesc": "%i:scaleAD% +15%\n%i:scaleAP% +15%\n%i:TFTManaRegen% +1",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemMuramana_1644815872.png",
  "kind": "artifact",
  "lolchessKey": "OrnnItemMuramana"
 },
 {
  "apiName": "DA_Artifact_GoldCollector",
  "name": "황금 징수의 총",
  "desc": "기본 공격 및 스킬로 최대 체력의 12%보다 체력이 낮은 적을 처형. 챔피언 처형 시 25% 확률로 1골드를 떨어뜨림\n골드 획득량: ?\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleAD% +35%\n%i:scaleCrit% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemTheCollector_1644815905.png",
  "kind": "artifact",
  "lolchessKey": "OrnnItemTheCollector"
 },
 {
  "apiName": "DA_Artifact_InfinityForce",
  "name": "무한한 삼위일체",
  "desc": "없는 게 없습니다!",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleArmor% +30\n%i:scaleMR% +30\n%i:scaleAS% +30%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemTrinityForce_1644815912.png",
  "kind": "artifact",
  "lolchessKey": "OrnnItemTrinityForce"
 },
 {
  "apiName": "DA_Artifact_ZhonyasParadox",
  "name": "존야의 역설",
  "desc": "전투당 한 번, 체력이 40%일 때 3초 동안 대상으로 지정할 수 없는 저지 불가 및 무적 상태 진입\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleAP% +25%\n%i:scaleArmor% +25\n%i:scaleMR% +25",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemZhonyasHourglass_1644815918.png",
  "kind": "artifact",
  "lolchessKey": "OrnnItemZhonyasHourglass"
 },
 {
  "apiName": "DA_ArchangelsStaffRadiant",
  "name": "찬란한 대천사의 지팡이",
  "desc": "전투 중 5초마다 주문력 40% 증가",
  "fromDesc": "%i:scaleAP% +60%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientArchangelsStaff_1651209951.png",
  "kind": "radiant",
  "baseKey": "RadientArchangelsStaff",
  "lolchessKey": "RadientArchangelsStaff"
 },
 {
  "apiName": "DA_BloodthirsterRadiant",
  "name": "찬란한 피바라기",
  "desc": "전투당 한 번, 체력이 50%일 때 최대 체력의 50%에 해당하는 보호막 획득. 이 효과가 발동된 후 전투가 끝날 때까지 모든 피해 흡혈 30% 획득",
  "fromDesc": "%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleMR% +40\n%i:scaleSV% +40%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientBloodthirster_1651209965.png",
  "kind": "radiant",
  "baseKey": "RadientBloodthirster",
  "lolchessKey": "RadientBloodthirster"
 },
 {
  "apiName": "DA_BlueBuffRadiant",
  "name": "찬란한 푸른 파수꾼",
  "desc": "전투 시작: 마나 20 획득",
  "fromDesc": "%i:scaleAD% +40%\n%i:scaleAP% +40%\n%i:TFTManaRegen% +12",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientBlueBuff_1651209972.png",
  "kind": "radiant",
  "baseKey": "RadientBlueBuff",
  "lolchessKey": "RadientBlueBuff"
 },
 {
  "apiName": "DA_BrambleVestRadiant",
  "name": "찬란한 덤불 조끼",
  "desc": "최대 체력 12% 획득\n기본 공격으로 받는 피해 10% 감소. 기본 공격에 맞을 경우 인접한 모든 적에게 200의 마법 피해를 입힘\n재사용 대기시간: 2초",
  "fromDesc": "%i:scaleArmor% +100",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientBrambleVest_1651209978.png",
  "kind": "radiant",
  "baseKey": "RadientBrambleVest",
  "lolchessKey": "RadientBrambleVest"
 },
 {
  "apiName": "DA_DeathbladeRadiant",
  "name": "찬란한 죽음의 검",
  "desc": "모든 요소로부터 얻는 공격력 30% 증가?",
  "fromDesc": "%i:scaleAD% +100%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientDeathblade_1651209988.png",
  "kind": "radiant",
  "baseKey": "RadientDeathblade",
  "lolchessKey": "RadientDeathblade"
 },
 {
  "apiName": "DA_DragonsClawRadiant",
  "name": "찬란한 용의 발톱",
  "desc": "최대 체력 28% 획득.\n2초마다 최대 체력의 5%만큼 체력 회복",
  "fromDesc": "%i:scaleMR% +120",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientDragonsClaw_1651209994.png",
  "kind": "radiant",
  "baseKey": "RadientDragonsClaw",
  "lolchessKey": "RadientDragonsClaw"
 },
 {
  "apiName": "DA_EdgeOfNightRadiant",
  "name": "찬란한 밤의 끝자락",
  "desc": "체력이 40%일 때 잠시 대상으로 지정할 수 없게 되며 해로운 효과 제거 및 전체 잃은 체력 회복",
  "fromDesc": "%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleArmor% +40\n%i:scaleAS% +30%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientEdgeofNight_1651209999.png",
  "kind": "radiant",
  "baseKey": "RadientEdgeofNight",
  "lolchessKey": "RadientEdgeofNight"
 },
 {
  "apiName": "DA_GargoyleStoneplate_Radiant",
  "name": "찬란한 가고일 돌갑옷",
  "desc": "적의 공격 대상이 되면 방어력이 20, 마법 저항력이 20 증가. 공격하는 적이 늘어나면 중첩되어 적용",
  "fromDesc": "%i:scaleHealth% +400\n%i:scaleArmor% +50\n%i:scaleMR% +50",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientGargoyleStoneplate_1651210010.png",
  "kind": "radiant",
  "baseKey": "RadientGargoyleStoneplate",
  "lolchessKey": "RadientGargoyleStoneplate"
 },
 {
  "apiName": "DA_GiantSlayer_Radiant",
  "name": "찬란한 거인 학살자",
  "desc": "탱커를 상대로 추가 피해 증폭 30% 획득",
  "fromDesc": "%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleAS% +30%\n%i:scaleDA% +30%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientGiantSlayer_1651210017.png",
  "kind": "radiant",
  "baseKey": "RadientGiantSlayer",
  "lolchessKey": "RadientGiantSlayer"
 },
 {
  "apiName": "DA_GuinsoosRagebladeRadiant",
  "name": "찬란한 구인수의 격노검",
  "desc": "매초 공격 속도 16% 획득 (중첩 가능)",
  "fromDesc": "%i:scaleAP% +20%\n%i:scaleAS% +25%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientGuinsoosRageblade_1651210023.png",
  "kind": "radiant",
  "baseKey": "RadientGuinsoosRageblade",
  "lolchessKey": "RadientGuinsoosRageblade"
 },
 {
  "apiName": "DA_HandOfJusticeRadiant",
  "name": "찬란한 정의의 손길",
  "desc": "2가지 효과 획득:\n• 공격력 35%, 주문력 35%\n• 모든 피해 흡혈 25%\n체력이 50%를 넘을 때 공격력 및 주문력 두 배로 증가. 체력이 50% 아래일 때 모든 피해 흡혈 두 배로 증가",
  "fromDesc": "%i:scaleCrit% +40%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientHandofJustice_1651210027.png",
  "kind": "radiant",
  "baseKey": "RadientHandofJustice",
  "lolchessKey": "RadientHandofJustice"
 },
 {
  "apiName": "DA_HextechGunbladeRadiant",
  "name": "찬란한 마법공학 총검",
  "desc": "입힌 피해량의 40%만큼 체력 비율이 가장 낮은 아군의 체력 회복\n아군 체력 회복량: ?",
  "fromDesc": "%i:scaleAD% +40%\n%i:scaleAP% +40%\n%i:scaleSV% +30%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientHextechGunblade_1651210032.png",
  "kind": "radiant",
  "baseKey": "RadientHextechGunblade",
  "lolchessKey": "RadientHextechGunblade"
 },
 {
  "apiName": "DA_InfinityEdgeRadiant",
  "name": "찬란한 무한의 대검",
  "desc": "정밀을 얻습니다.\n정밀: 스킬 피해에 치명타가 적용될 수 있습니다. 추가 정밀 획득 시 치명타 피해량이 10% 증가합니다.",
  "fromDesc": "%i:scaleAD% +75%\n%i:scaleCrit% +75%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientInfinityEdge_1651210037.png",
  "kind": "radiant",
  "baseKey": "RadientInfinityEdge",
  "lolchessKey": "RadientInfinityEdge"
 },
 {
  "apiName": "DA_IonicSparkRadiant",
  "name": "찬란한 이온 충격기",
  "desc": "2칸 내 적에게 파쇄 30% 적용. 해당 적은 스킬 사용 시 사용한 마나의 300%에 해당하는 마법 피해를 입음\n파쇄: 마법 저항력 감소",
  "fromDesc": "%i:scaleHealth% +700\n%i:scaleAP% +30%\n%i:scaleMR% +70",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientIonicSpark_1651210041.png",
  "kind": "radiant",
  "baseKey": "RadientIonicSpark",
  "lolchessKey": "RadientIonicSpark"
 },
 {
  "apiName": "DA_JeweledGauntletRadiant",
  "name": "찬란한 보석 건틀릿",
  "desc": "정밀 획득\n정밀: 스킬 피해에 치명타가 적용될 수 있습니다. 추가 정밀 획득 시 치명타 피해량이 10% 증가합니다.",
  "fromDesc": "%i:scaleAP% +75%\n%i:scaleCrit% +75%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientJeweledGauntlet_1651210047.png",
  "kind": "radiant",
  "baseKey": "RadientJeweledGauntlet",
  "lolchessKey": "RadientJeweledGauntlet"
 },
 {
  "apiName": "DA_LastWhisperRadiant",
  "name": "찬란한 최후의 속삭임",
  "desc": "기본 공격 및 스킬로 피해를 입힐 경우 전투가 끝날 때까지 파열 30% 적용. 이 효과는 중첩되지 않음\n파열: 방어력 감소",
  "fromDesc": "%i:scaleAD% +45%\n%i:scaleAS% +40%\n%i:scaleCrit% +40%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientLastWhisper_1651210053.png",
  "kind": "radiant",
  "baseKey": "RadientLastWhisper",
  "lolchessKey": "RadientLastWhisper"
 },
 {
  "apiName": "DA_MorellonomiconRadiant",
  "name": "찬란한 모렐로노미콘",
  "desc": "기본 공격 및 스킬로 피해를 입힐 경우 10초 동안 적에게 화상을 2%, 상처를 33% 적용\n화상: 매초 대상 최대 체력의 일정 비율만큼 고정 피해\n상처: 체력 회복량 감소",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleAP% +35%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientMorellonomicon_1651210062.png",
  "kind": "radiant",
  "baseKey": "RadientMorellonomicon",
  "lolchessKey": "RadientMorellonomicon"
 },
 {
  "apiName": "DA_QuicksilverRadiant",
  "name": "찬란한 수은",
  "desc": "전투 시작 후 45초 동안 저지 불가 상태가 됨.\n매초 공격 속도 6% 획득 (중첩 가능)",
  "fromDesc": "%i:scaleMR% +40\n%i:scaleAS% +40%\n%i:scaleCrit% +40%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientQuicksilver_1651210070.png",
  "kind": "radiant",
  "baseKey": "RadientQuicksilver",
  "lolchessKey": "RadientQuicksilver"
 },
 {
  "apiName": "DA_RabadonsDeathcap_Radiant",
  "name": "찬란한 라바돈의 죽음모자",
  "desc": "모든 요소로부터 얻는 주문력 30% 증가?",
  "fromDesc": "%i:scaleAP% +115%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRabadonsDeathcap_1651210075.png",
  "kind": "radiant",
  "baseKey": "RadientRabadonsDeathcap",
  "lolchessKey": "RadientRabadonsDeathcap"
 },
 {
  "apiName": "DA_RedBuffRadiant",
  "name": "찬란한 붉은 덩굴정령",
  "desc": "기본 공격 및 스킬이 5초 동안 적에게 화상을 2%, 상처를 33% 적용\n화상: 매초 대상 최대 체력의 일정 비율만큼 고정 피해\n상처: 체력 회복량 감소",
  "fromDesc": "%i:scaleAS% +80%\n%i:scaleDA% +6%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRedBuff_1699258675-RadiantCrestofCinders.png",
  "kind": "radiant",
  "baseKey": "RadientRedBuff",
  "lolchessKey": "RadientRedBuff"
 },
 {
  "apiName": "DA_SpiritVisage_Radiant",
  "name": "찬란한 정령의 형상",
  "desc": "매초 잃은 체력의 4%만큼 체력 회복",
  "fromDesc": "%i:scaleHealth% +700\n%i:scaleDR% +18%\n%i:TFTManaRegen% +4",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRedemption_1748484766-정령의%20형상.jpg",
  "kind": "radiant",
  "baseKey": "RadientRedemption",
  "lolchessKey": "RadientRedemption"
 },
 {
  "apiName": "DA_KrakensFury_Radiant",
  "name": "찬란한 크라켄의 분노",
  "desc": "기본 공격 시 공격력 7% 획득. (최대 15회 중첩) 기본 공격 15회 후, 공격 속도 30% 획득",
  "fromDesc": "%i:scaleAD% +20%\n%i:scaleMR% +40\n%i:scaleAS% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRunaansHurricane_1748484792-크라켄.jpg",
  "kind": "radiant",
  "baseKey": "RadientRunaansHurricane",
  "lolchessKey": "RadientRunaansHurricane"
 },
 {
  "apiName": "DA_SpearOfShojinRadiant",
  "name": "찬란한 쇼진의 창",
  "desc": "기본 공격 시 추가 마나 10 획득",
  "fromDesc": "%i:scaleAD% +35%\n%i:scaleAP% +35%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientSpearofShojin_1670373892-spear_of_shojin_radiant.png",
  "kind": "radiant",
  "baseKey": "RadientSpearofShojin",
  "lolchessKey": "RadientSpearofShojin"
 },
 {
  "apiName": "DA_VoidStaffRadiant",
  "name": "찬란한 공허의 지팡이",
  "desc": "기본 공격 및 스킬로 피해를 입힐 경우 전투가 끝날 때까지 파쇄 30% 적용. (중첩 불가)\n파쇄: 마법 저항력 감소",
  "fromDesc": "%i:scaleAP% +75%\n%i:scaleAS% +30%\n%i:TFTManaRegen% +2",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientStatikkShiv_1748484780-공허의지팡이.jpg",
  "kind": "radiant",
  "baseKey": "RadientStatikkShiv",
  "lolchessKey": "RadientStatikkShiv"
 },
 {
  "apiName": "DA_SteadfastHeartRadiant",
  "name": "찬란한 굳건한 심장",
  "desc": "내구력 10% 획득. 체력이 50%를 넘으면 대신 내구력 30% 획득",
  "fromDesc": "%i:scaleArmor% +40\n%i:scaleCrit% +40%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientSteadfastHeart_1699383911-legacy-of-the-colossus.png",
  "kind": "radiant",
  "baseKey": "RadientSteadfastHeart",
  "lolchessKey": "RadientSteadfastHeart"
 },
 {
  "apiName": "DA_StrikersFlailRadiant",
  "name": "찬란한 타격대의 철퇴",
  "desc": "치명타 적중 시 5초 동안 피해 증폭 10% 획득 (최대 4회 중첩)",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleAS% +20%\n%i:scaleCrit% +40%\n%i:scaleDA% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Stridebreaker_1670373984-stridebreaker-radiant.png",
  "kind": "radiant",
  "baseKey": "RadientStridebreaker",
  "lolchessKey": "RadientStridebreaker"
 },
 {
  "apiName": "DA_SunfireCape_Radiant",
  "name": "찬란한 태양불꽃 망토",
  "desc": "최대 체력 16% 획득\n2초마다 2칸 내에 있는 적 하나에게 10초 동안 화상을 2%, 상처를 33% 적용\n화상: 매초 대상 최대 체력의 일정 비율만큼 고정 피해\n상처: 체력 회복량 감소",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleArmor% +40",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientSunfireCape_1651210116.png",
  "kind": "radiant",
  "baseKey": "RadientSunfireCape",
  "lolchessKey": "RadientSunfireCape"
 },
 {
  "apiName": "DA_ThiefsGlovesRadiant",
  "name": "찬란한 도적의 장갑",
  "desc": "매 라운드: 무작위 찬란한 아이템 2개 장착\n[아이템 슬롯 3개 차지]",
  "fromDesc": "%i:scaleHealth% +150\n%i:scaleCrit% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientThiefsGloves_1651210121.png",
  "kind": "radiant",
  "baseKey": "RadientThiefsGloves",
  "lolchessKey": "RadientThiefsGloves"
 },
 {
  "apiName": "DA_TitansResolve_Radiant",
  "name": "찬란한 거인의 결의",
  "desc": "공격하거나 피해를 받으면 공격력 및 주문력 4% 증가 (최대 25회 중첩)\n최대 중첩 시 최대 체력 30% 획득 및 저지 불가 상태가 됨",
  "fromDesc": "%i:scaleArmor% +40\n%i:scaleAS% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientTitansResolve_1651210127.png",
  "kind": "radiant",
  "baseKey": "RadientTitansResolve",
  "lolchessKey": "RadientTitansResolve"
 },
 {
  "apiName": "DA_WarmogsArmorRadiant",
  "name": "찬란한 워모그의 갑옷",
  "desc": "최대 체력을 36% 얻습니다.",
  "fromDesc": "%i:scaleHealth% +1300",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientWarmogsArmor_1651210131.png",
  "kind": "radiant",
  "baseKey": "RadientWarmogsArmor",
  "lolchessKey": "RadientWarmogsArmor"
 },
 {
  "apiName": "DA_Artifact_RapidFireCannon",
  "name": "고속 연사포",
  "desc": "공격 사거리가 +1 증가하며 적을 처치할 때마다 1씩 증가합니다.",
  "fromDesc": "%i:scaleAS% +55%\n%i:scaleDA% +8%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RapidFirecannon_1714029325-tft_item_artifact_rapidfirecannon.png",
  "kind": "artifact",
  "lolchessKey": "RapidFirecannon"
 },
 {
  "apiName": "DA_Artifact_SeekersArmguard",
  "name": "추적자의 팔목 보호대",
  "desc": "처치 관여 시 장착 유닛의 방어력, 마법 저항력, 주문력 20 증가",
  "fromDesc": "%i:scaleAP% +25%\n%i:scaleArmor% +15\n%i:scaleMR% +15\n%i:scaleSV% +25%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SeekersArmguard_1714030423-tft_item_artifact_seekersarmguard.png",
  "kind": "artifact",
  "lolchessKey": "SeekersArmguard"
 },
 {
  "apiName": "DA_Artifact_SilvermereDawn",
  "name": "은빛 여명",
  "desc": "기절에 면역이 되며 기본 공격 시 대상을 0.8초 동안 기절시킴\n장착 유닛의 공격 속도는 0.5에서 고정",
  "fromDesc": "%i:scaleAD% +150%\n%i:scaleArmor% +30\n%i:scaleMR% +30\n%i:scaleSV% +30%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SilvermereDawn_1714029565-tft_item_artifact_silvermeredawn.png",
  "kind": "artifact",
  "lolchessKey": "SilvermereDawn"
 },
 {
  "apiName": "DA_Artifact_StatikkShiv",
  "name": "스태틱의 단검",
  "desc": "기본 공격 3회마다 6명의 적에게 15+장착 유닛 주문력의 35%만큼 추가 마법 피해를 입힘",
  "fromDesc": "%i:scaleAP% +25%\n%i:scaleAS% +40%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StatikkShiv_1748484859-스태틱.jpg",
  "kind": "artifact",
  "lolchessKey": "StatikkShiv"
 },
 {
  "apiName": "DA_SteraksGageRadiant",
  "name": "찬란한 스테락의 도전",
  "desc": "체력이 60%일 때, 장착 유닛 최대 체력의 80%에 해당하는 보호막 획득. 보호막은 6초에 걸쳐 빠르게 사라짐",
  "fromDesc": "%i:scaleHealth% +600\n%i:scaleAD% +90%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SteraksMegashield_1693365188-steraks_gage_radiant.png",
  "kind": "radiant",
  "baseKey": "SteraksMegashield",
  "lolchessKey": "SteraksMegashield"
 },
 {
  "apiName": "DA_Item_Artifact_TalismanOfAscension",
  "name": "승천의 부적",
  "desc": "22초 후 전투가 끝날 때까지 최대 체력 100%, 마나 재생 12, 피해 증폭 120% 획득",
  "fromDesc": "%i:scaleHealth% +450\n%i:scaleAD% +20%\n%i:scaleAP% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TalismanOfAscension_1714028034-tft_item_artifact_talismanofascension.png",
  "kind": "artifact",
  "lolchessKey": "TalismanOfAscension"
 },
 {
  "apiName": "DA_Artifact_TitanicHydra",
  "name": "거대한 히드라",
  "desc": "기본 공격 시 대상 및 인접한 적에게 장착 유닛 최대 체력의 2%+공격력의 4%만큼 추가 물리 피해를 입힘",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleAD% +20%\n%i:scaleAS% +20%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TitanicHydra_1748484828-거대한히드라.jpg",
  "kind": "artifact",
  "lolchessKey": "TitanicHydra"
 },
 {
  "apiName": "DA_Artifact_VoidGauntlet",
  "name": "공허 건틀릿",
  "desc": "최대 체력의 30% 및 매초 2.5% 추가 저장. 사망 시 4칸 내 적에게 저장한 체력만큼의 마법 피해를 나누어 입힘\n고유 - 중복 적용 불가",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleDR% +10%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/VoidGauntlet_1777375000-tft16_artifact_voidgauntlet_tft_set16_bordered.png",
  "kind": "artifact",
  "lolchessKey": "VoidGauntlet"
 },
 {
  "apiName": "DA_Artifact_WitsEnd",
  "name": "마법사의 최후",
  "desc": "기본 공격 시 ?의 추가 마법 피해를 입힘\n입히는 모든 마법 피해량의 25%만큼 장착 유닛이 체력 회복\n스테이지에 비례해 피해량 증가",
  "fromDesc": "%i:scaleHealth% +300\n%i:scaleArmor% +20\n%i:scaleMR% +20\n%i:scaleAS% +25%",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WitsEnd_1714029999-tft_item_artifact_witsend.png",
  "kind": "artifact",
  "lolchessKey": "WitsEnd"
 },
 {
  "apiName": "DA_ChaliceOfPower",
  "name": "힘의 성배",
  "desc": "장착 유닛과 2칸 내에 있는 같은 열의 아군이 25%의 주문력과 1의 마나 재생 획득",
  "fromDesc": "%i:scaleHealth% +150",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Chalice_1693365587-chalice_of_power.png",
  "kind": "support",
  "lolchessKey": "Chalice"
 },
 {
  "apiName": "DA_RanduinsOmen",
  "name": "란두인의 예언",
  "desc": "이 아이템은 장착 유닛과 1칸 이내 아군에게 방어력 및 마법 저항력을 40 부여합니다.",
  "fromDesc": "%i:scaleHealth% +150",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemRanduinsOmen_1693365512-randuins_sanctum_support.png",
  "kind": "support",
  "lolchessKey": "OrnnItemRanduinsOmen"
 },
 {
  "apiName": "DA_ZekesHerald",
  "name": "지크의 전령",
  "desc": "장착 유닛과 2칸 내에 있는 같은 열의 아군이 공격 속도 33% 획득",
  "fromDesc": "%i:scaleHealth% +150",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ZekesHerald_1693365559-zekes_herald.png",
  "kind": "support",
  "lolchessKey": "ZekesHerald"
 },
 {
  "apiName": "DA_ZZRotPortal",
  "name": "즈롯 차원문",
  "desc": "대형 공허 생물 소환. 공허 생물은 스테이지마다 더 강해짐.",
  "fromDesc": "%i:scaleHealth% +150",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ZzRotPortal_1693365550-zzrot_portal.png",
  "kind": "support",
  "lolchessKey": "ZzRotPortal"
 },
 {
  "apiName": "DA_Bard19_UniqueItem",
  "name": "바드의 여행자 나팔",
  "desc": "바드의 스킬을 정령 소환 스킬로 변경합니다. 정령을 판매해 경험치를 얻을 수 있습니다. 이 스킬 사용 시 마나 소모량이 130 증가합니다.\n이 아이템은 바드만 장착할 수 있습니다. 제거하려면 바드를 대기석에 놓으세요! 몬스터 라운드 및 연장전에서 스킬을 사용한 후에는 일시적으로 작동하지 않습니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Bard19UniqueItem_1794995859-T_Bard19_UniqueItemIcon.jpg",
  "kind": "consumable",
  "lolchessKey": "Bard19UniqueItem"
 },
 {
  "apiName": "DA_Consumable_GoldenItemRemover",
  "name": "황금 아이템 제거기",
  "desc": "챔피언에게 사용하면 모든 아이템 장착을 해제합니다. 몇 번이든 사용 가능합니다. 이후 모든 자석 제거기를 재조합기로 변환합니다.\n전투 중인 챔피언에게는 사용할 수 없습니다. 사용해도 사라지지 않습니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoldenItemRemover_1794996079-T_Consumable_GoldenItemRemover.jpg",
  "kind": "consumable",
  "lolchessKey": "GoldenItemRemover"
 },
 {
  "apiName": "DA_Consumable_ItemRemover",
  "name": "아이템 제거기",
  "desc": "챔피언에게 사용하면 모든 아이템 장착을 해제합니다.\n전투 중인 챔피언에게는 사용할 수 없습니다.\n소모품: 이 아이템은 사용하면 사라집니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ItemRemover_1794996150-T_Consumable_ItemRemover.jpg",
  "kind": "consumable",
  "lolchessKey": "ItemRemover"
 },
 {
  "apiName": "DA_LuckyItemChest",
  "name": "행운의 아이템 상자",
  "desc": "챔피언에게 사용하면 어울리는 아이템 무기고를 엽니다.\n아이템은 챔피언의 추천 아이템에 따라 제시됩니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LuckyItemChest_1794996286-T_LuckyItemChest.jpg",
  "kind": "consumable",
  "lolchessKey": "LuckyItemChest"
 },
 {
  "apiName": "DA_MasterworkUpgrade",
  "name": "걸작 업그레이드",
  "desc": "챔피언에게 사용하면 해당 챔피언의 제작 가능한 완성 아이템의 찬란한 형태를 선택합니다. 선택한 아이템을 찬란한 아이템으로 업그레이드한 다음 장착을 해제합니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MasterworkUpgrade_1794996303-T_MasterworkUpgrade.jpg",
  "kind": "consumable",
  "lolchessKey": "MasterworkUpgrade"
 },
 {
  "apiName": "DA_RadiantLuckyItemChest",
  "name": "찬란한 행운의 아이템 상자",
  "desc": "챔피언에게 사용하면 어울리는 아이템 무기고를 엽니다.\n아이템은 챔피언의 추천 아이템에 따라 제시됩니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadiantLuckyItemChest_1794996371-T_LuckyItemChest.jpg",
  "kind": "consumable",
  "lolchessKey": "RadiantLuckyItemChest"
 },
 {
  "apiName": "DA_Reforger",
  "name": "재조합기",
  "desc": "챔피언이 장착한 모든 아이템을 해제하고 유형과 등급이 비슷한 아이템으로 변경합니다.\n전투 중인 챔피언에게는 사용할 수 없습니다.\n소모품: 이 아이템은 사용하면 사라집니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Reforger_1794996388-T_Reforger.jpg",
  "kind": "consumable",
  "lolchessKey": "Reforger"
 },
 {
  "apiName": "DA_ScissorSalvager",
  "name": "재활용 전문가",
  "desc": "챔피언에게 사용하면 장착한 모든 아이템이 제거되고 조합 아이템으로 분해됩니다.\n전략가의 아이템과 상징은 분해할 수 없습니다.\n전투 중인 챔피언에게는 사용할 수 없습니다.\n소모품: 이 아이템은 사용하면 사라집니다.",
  "fromDesc": "",
  "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ScissorSalvager_1794996408-T_ScissorSalvager.jpg",
  "kind": "scissor",
  "lolchessKey": "ScissorSalvager"
 }
] as const;
