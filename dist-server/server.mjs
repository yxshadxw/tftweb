// server.ts
import "dotenv/config";
import crypto2 from "crypto";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

// src/server/multiplayer.ts
import crypto from "crypto";
import { WebSocket, WebSocketServer } from "ws";

// src/game/set19Raw.ts
var SET19_RAW = { "patchVersion": "Set 19 (Prismatic Tour)", "setNumber": "19", "setName": "\uD504\uB9AC\uC998 \uD22C\uC5B4 (Prismatic Tour)", "champions": [{ "apiName": "DA_19_Ahri", "name": "\uC544\uB9AC", "cost": 4, "traits": ["\uC548\uBB34\uAC00", "K/DA"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 30, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC804\uBD80 \uBD88\uD0DC\uC6CC", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC5EC\uC6B0\uBD88 6\uAC1C\uB97C \uBCF4\uC720\uD55C \uC0C1\uD0DC\uB85C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uACE0 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC 2/2/4\uAC1C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. (\uCD5C\uB300 14\uAC1C) \uC774\uD6C4 \uD750\uB984 \uC0C1\uD0DC\uC5D0 \uB3CC\uC785\uD574 \uC774\uB3D9 \uC18D\uB3C4\uAC00 \uC99D\uAC00\uD558\uACE0 \uB2E4\uC74C \uC2A4\uD0AC\uC744 \uAC15\uD654\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uB300\uC0C1\uC5D0\uAC8C \uBAA8\uB4E0 \uC5EC\uC6B0\uBD88\uC744 \uB0A0\uB824 \uAC01\uAC01 27/40/400()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD750\uB984 \uC0C1\uD0DC\uC77C \uACBD\uC6B0 \uB300\uC2E0 \uB300\uC0C1\uC5D0\uAC8C \uD558\uD2B8\uB97C \uB0A0\uB824 235/350/2000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0, \uB300\uC0C1 \uC8FC\uBCC0 2\uCE78 \uB0B4 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C \uC5EC\uC6B0\uBD88\uC744 \uB098\uB204\uC5B4 \uBC1C\uC0AC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Ahri_1794972942-T_Ahri19_Ability.jpg", "archetype": "AOE_BLAST", "baseDamage": [27, 40, 400], "baseShieldOrHeal": [27, 40, 400], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Ahri_1794577294-ahri.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Ahri_1794577294-ahri.jpg" }, { "apiName": "DA_Akali_TrueDamage19", "name": "\uC544\uCE7C\uB9AC", "cost": 5, "traits": ["\uD504\uB9AC\uC2A4\uD0C0\uC77C", "True Damage"], "stats": { "hp": 1200, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 50, "attackSpeed": 0.9, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB3C4\uBBF8\uB178\uCC98\uB7FC \uC4F0\uB7EC\uB728\uB824", "desc": "B\uBA74 \uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uCC98\uCE58 \uAD00\uC5EC 4\uD68C\uB9C8\uB2E4 \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825\uC744 1/1/10 \uC5BB\uC2B5\uB2C8\uB2E4. (/4)\n\n\uC0AC\uC6A9 \uC2DC: \uD604\uC7AC \uB300\uC0C1\uC744 \uBE60\uB974\uAC8C \uBCA0\uC5B4 550/835/9999()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD0F1\uCEE4 \uC0C1\uB300\uB85C \uD53C\uD574\uB7C9\uC774 50% \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC2A4\uD0AC \uC0AC\uC6A9 \uC911 \uB0B4\uAD6C\uB825\uC744 30% \uC5BB\uACE0 \uAE30\uBCF8 \uACF5\uACA9 \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uB294 \uC0C1\uD0DC\uAC00 \uB429\uB2C8\uB2E4.\n\n\uC774\uD6C4 \uB300\uC0C1\uC744 \uB118\uC5B4 \uC21C\uAC04\uC774\uB3D9\uD558\uBA70 \uD3ED\uD0C4\uC744 \uB358\uC838 2/2/8\uCE78 \uB0B4 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 560/875/9999()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Akali_1794972952-T_Akali_TrueDamage19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [550, 835, 9999], "baseShieldOrHeal": [550, 835, 9999], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Akali_1794577301-akali-truedamage.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Akali_1794577301-akali-truedamage.jpg" }, { "apiName": "DA_AkaliKDA19", "name": "\uC544\uCE7C\uB9AC", "cost": 5, "traits": ["K/DA"], "stats": { "hp": 1200, "mana": 70, "initialMana": 0, "armor": 60, "magicResist": 60, "damage": 60, "attackSpeed": 0.85, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC2A4\uCF00\uC774\uD130 \uAC78", "desc": "\uD398\uC778\uD2B8\uCE60\uB418\uC9C0 \uC54A\uC740 \uC801\uC774 \uAC00\uC7A5 \uB9CE\uC740 \uC77C\uC9C1\uC120 \uBC29\uD5A5\uC73C\uB85C \uC2A4\uCF00\uC774\uD2B8\uBCF4\uB4DC\uB97C \uD0C0\uACE0 \uC9C8\uC8FC\uD558\uBA70 \uC801\uC911\uD55C \uC801\uC5D0\uAC8C 80/120/5999()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uD574\uB2F9 \uC801 \uBC0F \uACBD\uB85C\uC0C1\uC758 \uBAA8\uB4E0 \uCE78\uC744 \uD398\uC778\uD2B8\uCE60\uD569\uB2C8\uB2E4. \uD398\uC778\uD2B8\uCE60\uB41C \uC801 \uB610\uB294 \uD398\uC778\uD2B8\uCE60\uB41C \uCE78\uC5D0 \uC788\uB294 \uC801\uC740 8% \uCDE8\uC57D\uC774 \uC801\uC6A9\uB429\uB2C8\uB2E4.\n\n\uC2A4\uD0AC 3\uD68C \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uD398\uC778\uD2B8\uC5D0 \uBD88\uC744 \uBD99\uC5EC \uD398\uC778\uD2B8\uCE60\uB41C \uC801 \uB610\uB294 \uD398\uC778\uD2B8\uCE60\uB41C \uCE78\uC5D0 \uC788\uB294 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 260/390/19497()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uCDE8\uC57D: \uBC1B\uB294 \uD53C\uD574 \uC99D\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/AkaliAP_1794972959-T_Akali_KDA19_SpellIcon.jpg", "archetype": "LINE_SKILLSHOT", "baseDamage": [80, 120, 5999], "baseShieldOrHeal": [80, 120, 5999], "aoeRadius": 1, "damageType": "physical", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/AkaliAP_1794577306-akali-kda.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/AkaliAP_1794577306-akali-kda.jpg" }, { "apiName": "DA_Alistar19", "name": "\uC54C\uB9AC\uC2A4\uD0C0", "cost": 4, "traits": ["\uCEE8\uD2B8\uB9AC"], "stats": { "hp": 1400, "mana": 70, "initialMana": 70, "armor": 60, "magicResist": 60, "damage": 60, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBE57\uC18D\uC5D0\uC11C \uC6B0\uB294 \uD478\uB978 \uC18C", "desc": "285/320/2000()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uCCB4\uB825 \uD68C\uBCF5\uB7C9\uC740 \uC783\uC740 \uCCB4\uB825\uC5D0 \uBE44\uB840\uD574 100%\uAE4C\uC9C0 \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uB300\uC0C1\uC744 \uB0B4\uB9AC\uCCD0 3\uCE78 \uB0B4\uC758 \uC801\uC744 1.5/1.75/8\uCD08 \uB3D9\uC548 \uACF5\uC911\uC5D0 \uB744\uC6B0\uACE0 \uC801\uC911\uD55C \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 100/150/2500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Alistar_1794972966-T_Alistar19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [285, 320, 2e3], "baseShieldOrHeal": [285, 320, 2e3], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1400, 2520, 4536], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Alistar_1794577318-alistar.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Alistar_1794577318-alistar.jpg" }, { "apiName": "DA_Alune19", "name": "\uC54C\uB8EC", "cost": 4, "traits": ["HEARTSTEEL", "\uB9E4\uB2C8\uC800", "\uC2E0\uB3D9"], "stats": { "hp": 800, "mana": 70, "initialMana": 20, "armor": 40, "magicResist": 40, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC2A4\uD3EC\uD2B8\uB77C\uC774\uD2B8", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uC2A4\uD3EC\uD2B8\uB77C\uC774\uD2B8\uB97C \uBE44\uCDB0 315/475/2250()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB300\uC0C1 \uC8FC\uBCC0 2\uCE78 \uB0B4 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 340/510/2750()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4. \uB300\uC0C1\uC774 \uC0AC\uB9DD\uD558\uBA74 \uCD08\uACFC \uD53C\uD574\uB7C9\uC744 \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 2\uBA85\uC5D0\uAC8C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: \uB300\uC0C1\uC5D0\uAC8C \uD22C\uC0AC\uCCB4 5\uAC1C\uB97C \uB0A0\uB82435/52/72()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Alune_1794972974-T_Alune19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [315, 475, 2250], "baseShieldOrHeal": [315, 475, 2250], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [800, 1440, 2592], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Alune_1794577323-alune.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Alune_1794577323-alune.jpg" }, { "apiName": "DA_Amumu19", "name": "\uC544\uBB34\uBB34", "cost": 3, "traits": ["\uC774\uBAA8\uCF54\uC5B4"], "stats": { "hp": 1200, "mana": 70, "initialMana": 60, "armor": 60, "magicResist": 60, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB108\uBB34\uB098 \uC2AC\uD504\uACE0 \uACE0\uB3C5\uD574", "desc": "450/575/725()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 4\uBA85\uC5D0\uAC8C \uBD95\uB300\uB97C \uB358\uC838 100/150/240()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 1.25/1.5/1.75\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Amumu_1794972982-T_Amumu19_AbilityIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [450, 575, 725], "baseShieldOrHeal": [450, 575, 725], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Amumu_1794577327-amumu.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Amumu_1794577327-amumu.jpg" }, { "apiName": "DA_Annie19", "name": "\uC560\uB2C8", "cost": 2, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "Ionic Spark", "\uC804\uC7C1\uAE30\uACC4"], "stats": { "hp": 900, "mana": 70, "initialMana": 20, "armor": 45, "magicResist": 45, "damage": 50, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC6B0\uB9AC\uAC00 \uBD88 \uC9C0\uB978 \uAC70 \uB9DE\uC544", "desc": "4\uCD08 \uB3D9\uC548 300/350/475()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC6D0\uBFD4 \uBC94\uC704\uC5D0 \uBD88\uC744 \uB0B4\uBFDC\uC5B4 \uC801\uC5D0\uAC8C 80/120/180()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. 4\uCD08 \uB3D9\uC548 1% \uD654\uC0C1 \uBC0F \uC0C1\uCC98\uB97C \uC801\uC6A9\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Annie_1794972989-T_Annie19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [300, 350, 475], "baseShieldOrHeal": [300, 350, 475], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Annie_1794577331-annie.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Annie_1794577331-annie.jpg" }, { "apiName": "DA_Aphelios19", "name": "\uC544\uD3A0\uB9AC\uC624\uC2A4", "cost": 5, "traits": ["HEARTSTEEL"], "stats": { "hp": 900, "mana": 70, "initialMana": 50, "armor": 45, "magicResist": 45, "damage": 60, "attackSpeed": 0.8, "range": 5, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBC45\uBC45\uBC45 \uBE75\uC57C", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 4\uD68C\uB9C8\uB2E4 \uD22C\uCC99 \uBB34\uAE30 1\uAC1C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. (\uCD5C\uB300 15\uAC1C) \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uC7A5\uCC29\uD55C \uD22C\uCC99 \uBB34\uAE30 \uD558\uB098\uB2F9 9/14/200()\uC758 \uCD94\uAC00 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD22C\uCC99 \uBB34\uAE30 15\uAC1C\uB97C \uBAA8\uC73C\uBA74 \uACF5\uACA9\uB825\uC744 30%/30%/500% \uC5BB\uACE0 \uC0AC\uAC70\uB9AC \uC81C\uD55C\uC774 \uC5C6\uC5B4\uC9D1\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 3\uBA85\uC5D0\uAC8C \uD0C4\uD658\uC744 \uBC1C\uC0AC\uD574 375/565/8300()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC774\uD6C4 \uD0C4\uD658\uC740 16\uAC1C\uB85C \uAC08\uB77C\uC838 \uACBD\uB85C\uC0C1\uC758 \uC801\uC744 \uAD00\uD1B5\uD558\uBA70 56/85/8300()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. 4\uCD08 \uB3D9\uC548 \uACF5\uACA9 \uC18D\uB3C4\uB97C 75% \uC5BB\uC2B5\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: \uD22C\uCC99 \uBB34\uAE30 5\uAC1C\uB97C \uC7A5\uCC29\uD55C \uC0C1\uD0DC\uB85C \uC804\uD22C\uB97C \uC2DC\uC791\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Aphelios_1794972996-T_Aphelios19_AbilityIcon.jpg", "archetype": "LINE_SKILLSHOT", "baseDamage": [375, 565, 3300], "baseShieldOrHeal": [375, 565, 3300], "aoeRadius": 1, "damageType": "physical", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [65, 98, 146] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Aphelios_1794577335-aphelios.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Aphelios_1794577335-aphelios.jpg" }, { "apiName": "DA_Ashe19", "name": "\uC560\uC26C", "cost": 2, "traits": ["\uBE44\uCE58 \uD31D", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 550, "mana": 70, "initialMana": 20, "armor": 30, "magicResist": 30, "damage": 50, "attackSpeed": 0.75, "range": 5, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB290\uB08C\uB300\uB85C \uC0F7 \uC0F7 \uC0F7", "desc": "\uB2E4\uC74C 6\uD68C\uC758 \uAE30\uBCF8 \uACF5\uACA9\uC774 \uACF5\uACA9 \uC18D\uB3C4\uB97C 50%() \uC5BB\uACE0 \uD37C\uBD93\uB294 \uD654\uC0B4 3\uAC1C\uB85C \uB300\uCCB4\uB429\uB2C8\uB2E4. \uD654\uC0B4 \uD558\uB098\uB2F9 35/53/80()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Ashe_1794973004-T_Ashe19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [35, 53, 80], "baseShieldOrHeal": [35, 53, 80], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Ashe_1794577340-ashe.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Ashe_1794577340-ashe.jpg" }, { "apiName": "DA_Aurora19", "name": "\uC624\uB85C\uB77C", "cost": 4, "traits": ["Ionic Spark", "\uBB34\uBC95\uC790"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 35, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC138\uACC4\uC758 \uACBD\uACC4 \uB108\uBA38\uB85C", "desc": "\uC810\uBA78\uB85C \uBA40\uC5B4\uC9C0\uBA70 \uCD5C\uC801\uC758 \uC77C\uC9C1\uC120\uC0C1\uC5D0 \uD3ED\uBC1C\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4. \uD3ED\uBC1C\uC740 \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB9CE\uC740 \uC801 2\uBA85\uC5D0\uAC8C 320/480/2000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0, \uB098\uBA38\uC9C0 \uC801\uC5D0\uAC8C\uB294 95/145/1500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC774\uD6C4 \uB2E4\uC2DC \uC810\uBA78\uD574 \uB3CC\uC544\uC635\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Aurora_1794973011-T_Aurora19_AbilityIcon.jpg", "archetype": "LINE_SKILLSHOT", "baseDamage": [320, 480, 2e3], "baseShieldOrHeal": [320, 480, 2e3], "aoeRadius": 1, "damageType": "magic", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [35, 53, 79] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Aurora_1794577345-aurora.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Aurora_1794577345-aurora.jpg" }, { "apiName": "DA_Bard19", "name": "\uBC14\uB4DC", "cost": 3, "traits": ["\uC7AC\uC988", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 650, "mana": 70, "initialMana": 20, "armor": 35, "magicResist": 35, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD568\uAED8 \uACE0\uB300\uC758 \uC885\uC744 \uBAA8\uC544\uC694", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC5EC\uD589\uC790 \uB098\uD314\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29\uD55C \uC0C1\uD0DC\uC5D0\uC11C \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uACBD\uD5D8\uCE58\uB97C \uC5BB\uACE0 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCD94\uAC00 \uB9C8\uB098\uB97C \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uC815\uB839 \uBB34\uB9AC\uB97C \uC18C\uD658\uD574 \uC801\uC911\uD55C \uC801\uC5D0\uAC8C 265/400/690()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD53C\uD574\uB7C9\uC740 \uAD00\uD1B5\uD55C \uC720\uB2DB \uD558\uB098\uB2F9 30% \uAC10\uC18C\uD569\uB2C8\uB2E4. (\uCD5C\uC18C 25%)", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Bard_1794973035-T_Bard19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [265, 400, 690], "baseShieldOrHeal": [265, 400, 690], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Bard_1794577349-bard.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Bard_1794577349-bard.jpg" }, { "apiName": "DA_BaronNashor19", "name": "\uB0B4\uC154 \uB0A8\uC791", "cost": 7, "traits": ["\uC6D0 \uBAAC\uC2A4\uD130 \uBC34\uB4DC"], "stats": { "hp": 2500, "mana": 70, "initialMana": 80, "armor": 80, "magicResist": 80, "damage": 140, "attackSpeed": 0.55, "range": 2, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC559\uC0C1\uBE14 \uC9D1\uD569", "desc": "8\uC778\uC870 \uC624\uCF00\uC2A4\uD2B8\uB77C\uC640 \uD611\uC8FC\uC758 \uC804\uB839\uC744 \uC18C\uD658\uD574 \uBAA8\uB4E0 \uC801\uC744 1\uCD08 \uB3D9\uC548 \uACF5\uC911\uC5D0 \uB744\uC6C1\uB2C8\uB2E4. \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 550/825/2475()\uC758 \uBB3C\uB9AC \uD53C\uD574\uC640 650/1000/3000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4.\n\n\uAC01 \uD558\uC218\uC778\uC740 4\uD68C \uACF5\uACA9\uD558\uBA70, \uACF5\uACA9\uB9C8\uB2E4 35/55/250()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/BaronNashor_1794982486-T_BaronNashor19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [550, 825, 2475], "baseShieldOrHeal": [550, 825, 2475], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [2500, 4500, 8100], "adByStar": [140, 210, 315] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/BaronNashor_1794577353-baron.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/BaronNashor_1794577353-baron.jpg", "isUnlockable": true, "unlockCondition": { "id": "unlock_DA_BaronNashor19", "title": "\uB0B4\uC154 \uB0A8\uC791 \uD574\uAE08: \uC2DC\uB108\uC9C0 \uB9C8\uC2A4\uD130", "desc": "\uC6D0 \uBAAC\uC2A4\uD130 \uBC34\uB4DC \uD2B9\uC131\uC744 \uD65C\uC131\uD654\uD55C \uC0C1\uD0DC\uB85C \uC804\uD22C 3\uB77C\uC6B4\uB4DC \uC644\uB8CC", "type": "TRAIT_ROUNDS", "targetTrait": "\uC6D0 \uBAAC\uC2A4\uD130 \uBC34\uB4DC", "targetValue": 3 } }, { "apiName": "DA_Braum19", "name": "\uBE0C\uB77C\uC6C0", "cost": 3, "traits": ["\uC77C\uB958 \uBE44\uD2B8", "\uC804\uC7C1\uAE30\uACC4"], "stats": { "hp": 1100, "mana": 70, "initialMana": 75, "armor": 50, "magicResist": 50, "damage": 55, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB9AC\uB4EC \uAC15\uD0C0", "desc": "4\uCD08 \uB3D9\uC548 385/523/731()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC774\uD6C4 \uC9C0\uBA74\uC744 \uAC15\uD0C0\uD574 \uC778\uC811\uD55C \uC801\uC5D0\uAC8C 120/180/300()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 1\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Braum_1794982575-T_Braum19_Spellnew.jpg", "archetype": "SELF_SHIELD_BUFF", "baseDamage": [385, 523, 731], "baseShieldOrHeal": [385, 523, 731], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Braum_1794577357-braum.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Braum_1794577357-braum.jpg" }, { "apiName": "DA_Briar19", "name": "\uBE0C\uB77C\uC774\uC5B4", "cost": 3, "traits": ["Ionic Spark", "\uD559\uC0B4\uC790"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 50, "attackSpeed": 0.8, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC2DD\uC695 \uD3ED\uBC1C", "desc": "80/120/160()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 3\uCE78 \uB0B4 \uAC00\uC7A5 \uBA40\uB9AC \uC788\uB294 \uC801\uC5D0\uAC8C \uAC04\uC2DD\uC744 \uB358\uC9D1\uB2C8\uB2E4. \uAC04\uC2DD\uC744 \uD5A5\uD574 \uB3CC\uC9C4\uD574 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 95/145/230()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC774\uD6C4 \uAC04\uC2DD\uC744 \uC9D1\uC5B4\uC0BC\uCF1C \uB2E4\uC74C \uAE30\uBCF8 \uACF5\uACA9 3\uD68C \uB3D9\uC548 \uACF5\uACA9 \uC18D\uB3C4\uB97C 200% \uC5BB\uACE0, \uAE30\uBCF8 \uACF5\uACA9\uC774 83/125/210()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uB294 \uAC00\uB974\uAE30\uB85C \uB300\uCCB4\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Briar_1794982585-T_Briar19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [83, 125, 210], "baseShieldOrHeal": [83, 125, 210], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Briar_1794577361-briar.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Briar_1794577361-briar.jpg" }, { "apiName": "DA_Camille19", "name": "\uCE74\uBC00", "cost": 2, "traits": ["\uB77D", "\uD559\uC0B4\uC790"], "stats": { "hp": 750, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 45, "attackSpeed": 0.8, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC2EC\uC7A5\uC744 \uAFF0\uB6AB\uB294 \uAC08\uACE0\uB9AC \uBC1C\uC0AC", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uB300\uC0C1\uC774 \uC0AC\uB9DD\uD558\uBA74 \uB2E4\uC74C \uB300\uC0C1\uC5D0\uAC8C \uAC08\uACE0\uB9AC\uB97C \uBC1C\uC0AC\uD574 90/135/210()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uD729\uC4F0\uB294 \uBC1C\uCC28\uAE30\uB85C \uC6D0\uBFD4 \uBC94\uC704\uC5D0 255/380/610()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Camille_1794982592-T_Camille19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [90, 135, 210], "baseShieldOrHeal": [90, 135, 210], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [750, 1350, 2430], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Camille_1794577365-camille.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Camille_1794577365-camille.jpg" }, { "apiName": "DA_Draven19", "name": "\uB4DC\uB808\uC774\uBE10", "cost": 3, "traits": ["\uC77C\uB958 \uBE44\uD2B8", "\uC7AC\uC8FC\uAFBC"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 45, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "(\uB3C4\uB07C\uCC98\uB7FC) \uBE59\uAE00\uBE59\uAE00", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uD68C\uC804\uD558\uB294 \uAC70\uB300 \uB808\uCF54\uB4DC\uB97C \uB358\uC838 155/235/370()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB808\uCF54\uB4DC\uB294 3\uCD08 \uB3D9\uC548 \uC720\uC9C0\uB418\uB294 \uC18C\uC6A9\uB3CC\uC774\uB97C \uB0A8\uAE41\uB2C8\uB2E4. \uC18C\uC6A9\uB3CC\uC774\uB294 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C \uB9E4\uCD08 140/215/335()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Draven_1794982605-T_Draven18_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [155, 235, 370], "baseShieldOrHeal": [155, 235, 370], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Draven_1794577375-draven.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Draven_1794577375-draven.jpg" }, { "apiName": "DA_DrMundo19", "name": "\uBB38\uB3C4 \uBC15\uC0AC", "cost": 5, "traits": ["\uB9E4\uB2C8\uC800", "\uC74C\uBC18\uACC4 \uAC70\uBB3C"], "stats": { "hp": 1300, "mana": 70, "initialMana": 20, "armor": 65, "magicResist": 65, "damage": 80, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB300\uAE30\uC5C5", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBB38\uB3C4 \uBC15\uC0AC\uC758 \uCD5C\uB300 \uCCB4\uB825\uC774 3000 \uC774\uC0C1\uC778 \uB3D9\uC548 \uB118\uCE58\uB294 \uAE30\uC6B4 \uC0C1\uD0DC\uAC00 \uB418\uC5B4 \uCD5C\uB300 \uCCB4\uB825\uC744 25%/25%/300% \uC5BB\uACE0 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 89/145/5212()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 5/5/3.5\uCD08 \uB3D9\uC548 606/831/7212()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 2/2/5\uCE78 \uB0B4 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C \uB9E4\uCD08 25/39/218()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/DrMundo_1794982599-T_DrMundo19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [89, 145, 5212], "baseShieldOrHeal": [89, 145, 5212], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [80, 120, 180] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/DrMundo_1794577370-drmundo.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/DrMundo_1794577370-drmundo.jpg" }, { "apiName": "DA_Ekko19", "name": "\uC5D0\uCF54", "cost": 3, "traits": ["\uC804\uC7C1\uAE30\uACC4", "\uC2E0\uB3D9", "True Damage"], "stats": { "hp": 1100, "mana": 70, "initialMana": 30, "armor": 50, "magicResist": 50, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC2DC\uAC04 \uB418\uB3CC\uB9AC\uAE30", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBC1B\uC740 \uD53C\uD574\uB7C9\uC758 35%\uB97C 4\uCD08\uC5D0 \uAC78\uCCD0 \uB418\uAC10\uC2B5\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uB418\uAC10\uC740 \uBAA8\uB4E0 \uD53C\uD574\uB7C9+125/150/200()\uB9CC\uD07C \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uD604\uC7AC \uB300\uC0C1\uC744 \uD6C4\uB824\uCCD0 230/345/675()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Ekko_1794982611-T_Ekko19_AbilityIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [125, 150, 200], "baseShieldOrHeal": [125, 150, 200], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Ekko_1794577381-ekko.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Ekko_1794577381-ekko.jpg" }, { "apiName": "DA_Elise19", "name": "\uC5D8\uB9AC\uC2A4", "cost": 1, "traits": ["\uD504\uB860\uD2B8\uB9E8", "Ionic Spark"], "stats": { "hp": 700, "mana": 70, "initialMana": 60, "armor": 40, "magicResist": 40, "damage": 50, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uACE0\uCE58", "desc": "\uAC70\uBBF8 \uD615\uD0DC\uB85C \uBCC0\uC2E0\uD558\uACE0 \uCCB4\uB825\uC744 280/330/400() \uC5BB\uC2B5\uB2C8\uB2E4. \uC774\uD6C4 \uC774\uBC88 \uB77C\uC6B4\uB4DC\uC5D0\uC11C \uAC00\uC7A5 \uD070 \uD53C\uD574\uB97C \uC785\uD78C \uC801\uC5D0\uAC8C \uAC70\uBBF8\uC904\uC744 \uBC1C\uC0AC\uD574 \uCC98\uC74C \uC801\uC911\uD55C \uC801\uC744 1.5\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0A4\uACE0 90/135/200()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC774\uD6C4 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC 230/300/350()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD55C \uD6C4 \uAC70\uBBF8\uC904\uC744 \uBC1C\uC0AC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Elise_1794982617-T_Elise19_Ability.jpg", "archetype": "ALLY_HEAL", "baseDamage": [280, 330, 400], "baseShieldOrHeal": [280, 330, 400], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Elise_1794577385-elise.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Elise_1794577385-elise.jpg" }, { "apiName": "DA_Evelynn19", "name": "\uC774\uBE14\uB9B0", "cost": 3, "traits": ["K/DA", "\uBB34\uBC95\uC790"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 50, "magicResist": 50, "damage": 30, "attackSpeed": 0.8, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC545\uB2F9", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC804\uD22C \uC2DC\uC791 \uC2DC \uD604\uC7AC \uB300\uC0C1 \uB4A4\uB85C \uC21C\uAC04\uC774\uB3D9\uD55C \uD6C4, 15\uCD08 \uB3D9\uC548 \uC7A5\uB9C9\uC5D0 \uD729\uC2F8\uC785\uB2C8\uB2E4. \uC7A5\uB9C9\uC5D0 \uD729\uC2F8\uC778 \uB3D9\uC548 \uAE30\uBCF8 \uACF5\uACA9 \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uB294 \uC0C1\uD0DC\uAC00 \uB418\uACE0 \uB2E4\uB978 \uC544\uAD70\uC774 3\uBA85 \uC774\uC0C1 \uC0DD\uC874\uD574 \uC788\uB2E4\uBA74 \uB0B4\uAD6C\uB825\uC744 50% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uD604\uC7AC \uB300\uC0C1\uC5D0\uAC8C 230/345/550()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uBC18\uC6D0 \uBC94\uC704 \uB0B4 \uB2E4\uB978 \uC801\uC5D0\uAC8C 90/135/215()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC758 \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 35% \uBB34\uC2DC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Evelynn_1794982623-T_Evelynn19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [230, 345, 550], "baseShieldOrHeal": [230, 345, 550], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Evelynn_1794577389-evelynn.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Evelynn_1794577389-evelynn.jpg" }, { "apiName": "DA_Ezreal19", "name": "\uC774\uC988\uB9AC\uC5BC", "cost": 2, "traits": ["\uC559\uCF54\uB974", "HEARTSTEEL"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 40, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD0C4\uD658 \uAE68\uBB3C\uAE30", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uD22C\uC0AC\uCCB4\uB97C \uB0A0\uB824 \uD45C\uC2DD\uC744 \uB0A8\uAE30\uACE0, \uB450 \uBC88\uC9F8 \uD0C0\uACA9\uC744 \uB0A0\uB824 \uD45C\uC2DD\uC744 \uD3ED\uBC1C\uC2DC\uD0B5\uB2C8\uB2E4. \uD3ED\uBC1C\uC740 \uB300\uC0C1\uC5D0\uAC8C 230/345/530()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0, 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 76/114/175()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: \uD3ED\uBC1C \uD53C\uD574\uB7C9\uC774 25% \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC2A4\uD0AC\uC744 3\uD68C \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uB300\uC2E0 \uBC18\uACBD 2\uCE78 \uB0B4 \uC801\uC744 \uD0C0\uACA9\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Ezreal_1794982629-T_Ezreal19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [230, 345, 530], "baseShieldOrHeal": [230, 345, 530], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [40, 60, 90] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Ezreal_1794577393-ezreal.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Ezreal_1794577393-ezreal.jpg" }, { "apiName": "DA_Galio19", "name": "\uAC08\uB9AC\uC624", "cost": 3, "traits": ["\uD504\uB860\uD2B8\uB9E8", "\uC7AC\uC988"], "stats": { "hp": 1100, "mana": 70, "initialMana": 50, "armor": 50, "magicResist": 50, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBAB0\uC544\uCE58\uB294 \uD3ED\uD48D", "desc": "4\uCD08 \uB3D9\uC548 410/548/906()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC774\uBC88 \uC804\uD22C\uC5D0\uC11C \uAC00\uC7A5 \uB9CE\uC740 \uD53C\uD574\uB97C \uC785\uD78C \uC801\uC744 1\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0A4\uACE0 120/180/300()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Galio_1794982636-T_Galio19_SpellIcon.jpg", "archetype": "SELF_SHIELD_BUFF", "baseDamage": [410, 548, 906], "baseShieldOrHeal": [410, 548, 906], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Galio_1794577397-galio.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Galio_1794577397-galio.jpg" }, { "apiName": "DA_Garen19", "name": "\uAC00\uB80C", "cost": 4, "traits": ["\uC548\uBB34\uAC00", "\uC2E0\uC2A4\uC6E8\uC774\uBE0C"], "stats": { "hp": 1300, "mana": 70, "initialMana": 30, "armor": 70, "magicResist": 70, "damage": 60, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC9C4\uC2E4\uC758 \uAC80", "desc": "531/716/2005()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD55C \uD6C4, \uD604\uC7AC \uB300\uC0C1\uC744 \uD5A5\uD574 \uD30C\uB3D9\uC744 \uB0A0\uB824 \uC801\uC911\uD55C \uC801\uC5D0\uAC8C 70/105/1500()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 4\uCD08 \uB3D9\uC548 10% \uC57D\uD654\uB97C \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uC57D\uD654: \uC785\uD788\uB294 \uD53C\uD574 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Garen_1794982642-T_Garen19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [531, 716, 2905], "baseShieldOrHeal": [531, 716, 2905], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Garen_1794577401-garen.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Garen_1794577401-garen.jpg" }, { "apiName": "DA_Gnar19", "name": "\uB098\uB974", "cost": 1, "traits": ["\uD39C\uD0C0\uD0AC", "\uC7AC\uC8FC\uAFBC"], "stats": { "hp": 500, "mana": 70, "initialMana": 0, "armor": 25, "magicResist": 25, "damage": 40, "attackSpeed": 0.7, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB2E8\uB2E8\uD55C \uBC14\uC704", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBAA8\uB4E0 3\uBC88\uC9F8 \uAE30\uBCF8 \uACF5\uACA9\uC774 \uBC14\uC704\uB85C \uB300\uCCB4\uB418\uC5B4 120/180/270()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uB098\uB974\uAC00 \uACF5\uACA9 \uC18D\uB3C4\uB97C 9%() \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Gnar_1794982648-T_Gnar19_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [120, 180, 270], "baseShieldOrHeal": [120, 180, 270], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [500, 900, 1620], "adByStar": [40, 60, 90] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Gnar_1794577405-gnar.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Gnar_1794577405-gnar.jpg" }, { "apiName": "DA_Gragas19", "name": "\uADF8\uB77C\uAC00\uC2A4", "cost": 2, "traits": ["\uC804\uC7C1\uAE30\uACC4", "K/DA"], "stats": { "hp": 950, "mana": 70, "initialMana": 30, "armor": 45, "magicResist": 45, "damage": 50, "attackSpeed": 0.55, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD32C\uD074\uB7FD \uD65C\uB3D9", "desc": "5\uCD08 \uB3D9\uC548 \uC694\uB780\uD574\uC9C0\uBA70 \uB9E4\uCD08 74/94/127()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 117/183/285()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n3\uC131 K/DA \uC544\uAD70 1\uBA85\uB2F9 \uAC01 \uD6A8\uACFC\uAC00 12% \uC99D\uAC00\uD569\uB2C8\uB2E4. (\uC99D\uAC00\uB7C9: \uCD1D )", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Gragas_1794982655-T_Gragas19_AbilityIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [79, 100, 136], "baseShieldOrHeal": [79, 100, 136], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [950, 1710, 3078], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Gragas_1794577410-gragas.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Gragas_1794577410-gragas.jpg" }, { "apiName": "DA_Graves19", "name": "\uADF8\uB808\uC774\uBE0C\uC988", "cost": 4, "traits": ["\uBE44\uCE58 \uD31D", "\uBB34\uBC95\uC790"], "stats": { "hp": 1100, "mana": 70, "initialMana": 0, "armor": 60, "magicResist": 60, "damage": 85, "attackSpeed": 0.6, "range": 2, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC790\uC720\uB85C\uC6B4 \uC67C\uC190", "desc": "\uB2E4\uC74C \uAE30\uBCF8 \uACF5\uACA9 2\uD68C \uB3D9\uC548 \uACF5\uACA9 \uC18D\uB3C4\uB97C 125% \uC5BB\uACE0 \uB300\uC0C1\uC744 \uD5A5\uD574 \uB3CC\uC9C4\uD569\uB2C8\uB2E4. \uB610\uD55C \uAE30\uBCF8 \uACF5\uACA9\uC774 \uC6D0\uBFD4 \uD615\uD0DC \uD0C4\uD658 5\uAC1C\uB85C \uB300\uCCB4\uB418\uC5B4 \uAC01\uAC01 47/70/360()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801 \uCC98\uCE58 \uC2DC \uAE30\uBCF8 \uACF5\uACA9\uC774 1\uD68C \uCD94\uAC00\uB85C \uAC15\uD654\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Graves_1794982665-T_Graves19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [47, 70, 360], "baseShieldOrHeal": [47, 70, 360], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [85, 128, 191] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Graves_1794577415-graves.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Graves_1794577415-graves.jpg" }, { "apiName": "DA_Gwen19", "name": "\uADF8\uC6EC", "cost": 5, "traits": ["Ionic Spark", "\uC120\uC728\uC758 \uC2EC\uC7A5"], "stats": { "hp": 1200, "mana": 70, "initialMana": 0, "armor": 60, "magicResist": 60, "damage": 10, "attackSpeed": 0.8, "range": 2, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD55C\uBC24\uC758 \uBE5B", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uB300\uC0C1\uC5D0\uAC8C 60/90/1000()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC6D0\uBFD4 \uBC94\uC704 \uB0B4 \uB2E4\uB978 \uC801\uC5D0\uAC8C 22/35/500()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC0C8\uB85C\uC6B4 \uB300\uC0C1\uC5D0\uAC8C \uB3CC\uC9C4\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uC804\uC7A5\uC5D0 \uAC70\uB300\uD55C \uAC00\uC704\uB97C \uC18C\uD658\uD569\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB300\uC0C1 \uAC00\uB85C \uBC29\uD5A5 \uC77C\uC9C1\uC120\uC73C\uB85C \uAC00\uC704\uC9C8\uD574 \uC801\uC911\uD55C \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 90/135/4000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 870/1375/8000()\uC758 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4. \uC801\uC911\uD55C \uC801\uC774 1\uBA85 \uC774\uD558\uC77C \uACBD\uC6B0, 50/50/200\uC758 \uB9C8\uB098\uB97C \uB3CC\uB824\uBC1B\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Gwen_1794982670-T_Gwen19_AbilityIcon.jpg", "archetype": "SUMMON", "baseDamage": [60, 90, 1e3], "baseShieldOrHeal": [60, 90, 1e3], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [10, 15, 23] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Gwen_1794577419-gwen.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Gwen_1794577419-gwen.jpg" }, { "apiName": "DA_Illaoi19", "name": "\uC77C\uB77C\uC624\uC774", "cost": 2, "traits": ["\uD504\uB860\uD2B8\uB9E8", "\uC77C\uB958 \uBE44\uD2B8"], "stats": { "hp": 950, "mana": 70, "initialMana": 30, "armor": 45, "magicResist": 45, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBA54\uAC00 \uD788\uD2B8 \uC800\uC791\uAD8C\uB8CC", "desc": "\uC0AC\uC6A9 \uC2DC: 300/350/550()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uC77C\uC9C1\uC120\uC73C\uB85C 2\uCE78\uC5D0 120/180/270()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uD018\uC2A4\uD2B8: \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC911 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uC77C\uB77C\uC624\uC774\uAC00 3+\uBCF4\uC720\uD55C 10\uACE8\uB4DC\uB2F9 1\uB9CC\uD07C \uBA85\uC131\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. (\uCD5C\uB300 70\uACE8\uB4DC) \uBA85\uC131 175 \uB2EC\uC131 \uC2DC \uC77C\uB77C\uC624\uC774\uAC00 \uD50C\uB798\uD2F0\uB118\uC5D0 \uB3CC\uC785\uD558\uACE0 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uB300\uC2E0 \uB0B4\uAD6C\uB825\uC744 15% \uC5BB\uC73C\uBA70 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4.\n\n(\uD604\uC7AC \uBA85\uC131: /175)\uC77C\uB77C\uC624\uC774\uAC00 \uD50C\uB798\uD2F0\uB118\uC5D0 \uB3CC\uC785\uD588\uC2B5\uB2C8\uB2E4!(\uC0DD\uC131\uB41C \uACE8\uB4DC: )", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Illaoi_1794982676-T_Illaoi19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [300, 350, 550], "baseShieldOrHeal": [300, 350, 550], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [950, 1710, 3078], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Illaoi_1794577433-illaoi.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Illaoi_1794577433-illaoi.jpg" }, { "apiName": "DA_Janna19", "name": "\uC794\uB098", "cost": 5, "traits": ["\uACE0\uD48D", "\uC2E0\uB3D9", "\uBC14\uB78C\uC758 \uCD95\uBCF5"], "stats": { "hp": 900, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 35, "attackSpeed": 0.85, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCC9C\uC0C1\uC758 \uB3CC\uD48D \uCC2C\uAC00", "desc": "\uC8FC\uBCC0\uC758 \uC801 \uCD5C\uB300 3\uBA85\uC5D0\uAC8C \uCC9C\uC0C1\uC758 \uC6A9\uC744 \uBC1C\uC0AC\uD558\uC5EC \uAC01\uAC01 155/250/9999()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC2A4\uD0AC\uC744 4/4/1\uD68C \uC0AC\uC6A9\uD558\uBA74 \uC804\uC7A5\uC774 \uCC9C\uC0C1\uC758 \uB3CC\uD48D\uC5D0 \uD729\uC2F8\uC774\uACE0 45\uCD08 \uB3D9\uC548 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 1950/3000/9000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Janna_1794982682-T_Janna19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [155, 250, 9999], "baseShieldOrHeal": [155, 250, 9999], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [35, 53, 79] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Janna_1794577437-janna.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Janna_1794577437-janna.jpg" }, { "apiName": "DA_Jax19", "name": "\uC7AD\uC2A4", "cost": 2, "traits": ["\uACBD\uD638\uB300", "EDM", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 750, "mana": 70, "initialMana": 0, "armor": 50, "magicResist": 50, "damage": 15, "attackSpeed": 0.75, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC989\uC2DC \uBD84\uC1C4", "desc": "\uD604\uC7AC \uB300\uC0C1\uC744 \uAC15\uD0C0\uD574 190/285/450()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC785\uD55C \uD53C\uD574\uB7C9\uC758 20%\uB9CC\uD07C \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uACF5\uACA9 \uC18D\uB3C4\uB97C \uC5BB\uC2B5\uB2C8\uB2E4.\n\nEDM \uC5C5\uADF8\uB808\uC774\uB4DC: \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 2\uBA85\uC5D0\uAC8C \uAD11\uC120\uC744 \uBC1C\uC0AC\uD574 42/63/100()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uAD00\uD1B5\uD55C \uC801 \uD558\uB098\uB2F9 \uD53C\uD574\uB7C9\uC774 \uAC10\uC18C\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Jax_1794982688-T_Jax19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [200, 300, 480], "baseShieldOrHeal": [200, 300, 480], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [750, 1350, 2430], "adByStar": [15, 23, 34] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Jax_1794577460-jax.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Jax_1794577460-jax.jpg" }, { "apiName": "DA_Jhin19", "name": "\uC9C4", "cost": 4, "traits": ["\uD074\uB798\uC2DD", "\uC559\uCF54\uB974"], "stats": { "hp": 804, "mana": 70, "initialMana": 4, "armor": 44, "magicResist": 44, "damage": 30, "attackSpeed": 0.84, "range": 5, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD604\uC545 \uC0AC\uC911\uC8FC", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uCD94\uAC00 \uACF5\uACA9 \uC18D\uB3C4\uC758 1%\uB294 0.8%\uC758 \uACF5\uACA9\uB825\uC73C\uB85C \uC804\uD658\uB429\uB2C8\uB2E4.\n\n\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uB3D9\uC2DC\uC5D0 \uACF5\uACA9\uD558\uB294 \uBC14\uC774\uC62C\uB9B0\uC744 \uC18C\uD658\uD569\uB2C8\uB2E4. \uBC14\uC774\uC62C\uB9B0\uC740 25/38/124()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uB300\uC0C1\uC744 4\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uC2DC\uD0B5\uB2C8\uB2E4. \uB9E4 4\uBC88\uC9F8 \uAE30\uBCF8 \uACF5\uACA9\uC774 \uAC15\uD654\uB418\uC5B4 94/141/848()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uBC14\uC774\uC62C\uB9B0\uC744 \uCD08\uAE30\uD654\uD569\uB2C8\uB2E4.\n\n4\uBC88\uC9F8 \uC2DC\uD000\uC2A4\uBD80\uD130 \uBAA8\uB4E0 \uBC14\uC774\uC62C\uB9B0\uC774 \uACC4\uC18D \uC720\uC9C0\uB418\uACE0 \uC9C4\uC758 \uC0AC\uAC70\uB9AC \uC81C\uD55C\uC774 \uC5C6\uC5B4\uC9C0\uBA70, \uAE30\uBCF8 \uACF5\uACA9\uC774 \uB300\uC0C1\uC744 \uAD00\uD1B5\uD569\uB2C8\uB2E4. \uD53C\uD574\uB7C9\uC740 \uC801\uC911\uD55C \uC801 \uD558\uB098\uB2F9 60% \uAC10\uC18C\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Jhin_1794982694-T_Jhin19_AbilityIcon_new.jpg", "archetype": "SUMMON", "baseDamage": [25, 38, 124], "baseShieldOrHeal": [25, 38, 124], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [804, 1447, 2605], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Jhin_1794577463-jhin.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Jhin_1794577463-jhin.jpg" }, { "apiName": "DA_Jinx19", "name": "\uC9D5\uD06C\uC2A4", "cost": 4, "traits": ["\uC2A4\uD0C0 \uC81C\uC870\uAE30", "Ionic Spark"], "stats": { "hp": 850, "mana": 70, "initialMana": 30, "armor": 40, "magicResist": 40, "damage": 55, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD391\uD391 \uBE75\uC57C\uBE75\uC57C", "desc": "\uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uBBF8\uC0AC\uC77C ()\uAC1C\uB97C \uBE60\uB974\uAC8C \uBC1C\uC0AC\uD574 \uAC01\uAC01 51/77/380()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Jinx_1794982725-T_Jinx19_Spell.jpg", "archetype": "AOE_BLAST", "baseDamage": [49, 74, 380], "baseShieldOrHeal": [49, 74, 380], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Jinx_1794577467-jinx.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Jinx_1794577467-jinx.jpg" }, { "apiName": "DA_Kaisa19", "name": "\uCE74\uC774\uC0AC", "cost": 3, "traits": ["K/DA", "\uC7AC\uC8FC\uAFBC"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 30, "attackSpeed": 0.75, "range": 5, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCD1D\uC54C\uC740 \uBE44\uB97C \uD0C0\uACE0", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 3\uD68C\uB9C8\uB2E4 \uD22C\uC0AC\uCCB4 3\uAC1C\uB97C \uBC1C\uC0AC\uD574 41/62/100()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uACF5\uACA9 \uC18D\uB3C4\uB97C 15% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/KaiSa_1794982739-T_Kaisa19_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [41, 62, 100], "baseShieldOrHeal": [41, 62, 100], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/KaiSa_1794577482-kaisa.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/KaiSa_1794577482-kaisa.jpg" }, { "apiName": "DA_Karthus19", "name": "\uCE74\uC11C\uC2A4", "cost": 2, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "\uD39C\uD0C0\uD0AC"], "stats": { "hp": 550, "mana": 70, "initialMana": 10, "armor": 30, "magicResist": 30, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC9C4\uD63C\uACE1", "desc": "\uC7A0\uC2DC \uD6C4 \uD604\uC7AC \uB300\uC0C1\uC5D0\uAC8C 440/660/1000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB300\uC0C1\uC774 \uC0AC\uB9DD\uD558\uBA74 \uC774 \uC2A4\uD0AC\uC744 70% \uD6A8\uC728\uB85C \uB2E4\uC2DC \uC0AC\uC6A9\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Karthus_1794982745-T_Karthus19_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [440, 660, 1e3], "baseShieldOrHeal": [440, 660, 1e3], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Karthus_1794577487-karthus.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Karthus_1794577487-karthus.jpg" }, { "apiName": "DA_Katarina19", "name": "\uCE74\uD0C0\uB9AC\uB098", "cost": 1, "traits": ["\uD074\uB798\uC2DD", "\uD559\uC0B4\uC790"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 30, "attackSpeed": 0.75, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCE7C\uB0A0 \uC18C\uB098\uD0C0", "desc": "\uD68C\uC804\uD558\uBA70 \uC778\uC811\uD55C \uC801\uC744 \uBCA0\uC5B4 120/180/285()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC774\uD6C4 \uD604\uC7AC \uB300\uC0C1\uC744 \uC801\uCD9C\uD558\uC5EC 240/360/610()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC911\uD55C \uC801\uC740 8\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uB428 \uC0C1\uD0DC\uAC00 \uB429\uB2C8\uB2E4.\n\n\uB9E4\uB8CC\uB41C \uC801\uC740 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Katarina_1794982751-T_Katarina19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [120, 180, 285], "baseShieldOrHeal": [120, 180, 285], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Katarina_1794577491-katarina.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Katarina_1794577491-katarina.jpg" }, { "apiName": "DA_Kayle19", "name": "\uCF00\uC77C", "cost": 4, "traits": ["\uD39C\uD0C0\uD0AC", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 10, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC9C0\uC625\uC73C\uB85C \uAC00\uB294 \uACC4\uB2E8", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 45/67/500()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 4\uCD08 \uB3D9\uC548 \uACF5\uACA9 \uC18D\uB3C4\uB97C 80% \uC5BB\uACE0 \uC0AC\uAC70\uB9AC \uC81C\uD55C\uC774 \uC5C6\uC5B4\uC9C0\uBA70 \uAE30\uBCF8 \uACF5\uACA9\uB9C8\uB2E4 \uAC80\uC744 \uC18C\uD658\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uB300\uC0C1\uC5D0\uAC8C \uAC80\uC744 \uC3DF\uC544\uBD80\uC5B4 2\uCE78 \uB0B4 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 180/270/2000()\uC758 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uCD94\uAC00\uB85C \uB300\uC0C1\uC5D0\uAC8C \uAC80 \uD558\uB098\uB2F9 45/68/480()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Kayle_1794982757-T_Kayle19_SpellIcon_new.jpg", "archetype": "SUMMON", "baseDamage": [45, 67, 500], "baseShieldOrHeal": [45, 67, 500], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [10, 15, 23] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Kayle_1794577499-kayle.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Kayle_1794577499-kayle.jpg" }, { "apiName": "DA_Kayn19", "name": "\uCF00\uC778", "cost": 1, "traits": ["HEARTSTEEL", "\uD559\uC0B4\uC790"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 42, "attackSpeed": 0.75, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBC24\uC758 \uADF8\uB9BC\uC790", "desc": "\uB3CC\uC9C4\uD558\uBA70 \uD729\uC4F8\uC5B4 \uC77C\uC9C1\uC120 2\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 120/185/285()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: \uCCB4\uB825\uC774 70%\uC77C \uB54C \uADF8\uB9BC\uC790 \uC554\uC0B4\uC790\uB85C \uBCC0\uC2E0\uD574 \uC7A0\uC2DC \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uB294 \uC0C1\uD0DC\uAC00 \uB418\uBA70 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 35%\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Kayn_1794982762-T_Kayn19_AbilityIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [120, 185, 285], "baseShieldOrHeal": [120, 185, 285], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [42, 63, 95] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Kayn_1794577508-kayn.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Kayn_1794577508-kayn.jpg" }, { "apiName": "DA_Kennen19", "name": "\uCF00\uB128", "cost": 1, "traits": ["\uACBD\uD638\uB300", "True Damage"], "stats": { "hp": 700, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 45, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAC10\uC804", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBC1B\uB294 \uBAA8\uB4E0 \uD53C\uD574\uAC00 13/16/21() \uAC10\uC18C\uD569\uB2C8\uB2E4. \uB9E4\uCD08 \uC778\uC811\uD55C \uC801\uC744 \uAC10\uC804\uC2DC\uCF1C 12/18/30()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Kennen_1794982794-T_Kennen19_Spell.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [200, 300, 480], "baseShieldOrHeal": [250, 375, 600], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Kennen_1794577517-kennen.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Kennen_1794577517-kennen.jpg" }, { "apiName": "DA_Kobuko19", "name": "\uCF54\uBD80\uCF54", "cost": 1, "traits": ["\uD504\uB860\uD2B8\uB9E8", "\uD558\uC774\uD37C\uD31D"], "stats": { "hp": 700, "mana": 70, "initialMana": 40, "armor": 40, "magicResist": 40, "damage": 65, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB354 \uC2E0\uB098\uAC8C!", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uCF54\uBD80\uCF54\uAC00 \uD558\uC774\uD37C\uD31D \uC5F4\uAD11\uC758 75%\uB9CC\uD07C \uCD94\uAC00 \uCCB4\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. (\uD604\uC7AC \uCCB4\uB825: )\n\n\uC0AC\uC6A9 \uC2DC: 8\uCD08 \uB3D9\uC548 \uACE0\uC870 \uC0C1\uD0DC\uAC00 \uB418\uC5B4 \uB9E4\uCD08 42/58/83()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Kobuko_1794982799-T_Kobuko19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [42, 58, 83], "baseShieldOrHeal": [42, 58, 83], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [65, 98, 146] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Kobuko_1794577521-kobuko.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Kobuko_1794577521-kobuko.jpg" }, { "apiName": "DA_KSante19", "name": "\uD06C\uC0B0\uD14C", "cost": 3, "traits": ["\uACBD\uD638\uB300", "HEARTSTEEL"], "stats": { "hp": 1100, "mana": 70, "initialMana": 70, "armor": 50, "magicResist": 50, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC548\uBC29 \uC2B5\uACA9!", "desc": "4\uCD08 \uB3D9\uC548 600/700/850()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uB300\uC0C1\uC5D0\uAC8C \uB3CC\uC9C4\uD558\uC5EC \uBC00\uC5B4\uB0B4\uACE0, \uB300\uC0C1 \uBC0F \uB300\uC0C1\uACFC \uCDA9\uB3CC\uD55C \uB2E4\uB978 \uC801\uC744 1.25\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4. \uC774\uD6C4 \uB300\uC0C1\uC744 \uCC0D\uC5B4 150/225/360()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB3CC\uC9C4 \uD6C4 \uC8FC\uBCC0 \uC801\uC744 \uB3C4\uBC1C\uD569\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 25 \uC5BB\uACE0 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 50/75/120()\uC758 \uCD94\uAC00 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/KSante_1794982733-T_KSante19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [550, 650, 800], "baseShieldOrHeal": [550, 650, 800], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/KSante_1794577476-ksante.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/KSante_1794577476-ksante.jpg" }, { "apiName": "DA_LeeSin19", "name": "\uB9AC \uC2E0", "cost": 5, "traits": ["\uACE0\uD48D"], "stats": { "hp": 1300, "mana": 70, "initialMana": 0, "armor": 70, "magicResist": 70, "damage": 60, "attackSpeed": 0.85, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCC9C\uAD6D\uC744 \uB4A4\uD754\uB4DC\uB294 \uC2E0\uC131\uD55C \uC5F0\uACC4", "desc": "\uC6A9\uC758 \uAC15\uD0C0\uBD80\uD130 \uC2DC\uC791\uD574 \uC21C\uC11C\uB300\uB85C \uB3D9\uC791\uC744 \uC218\uD589\uD558\uB294 \uD30C\uBA78\uC801\uC778 2/2/99\uB2E8\uACC4 \uC5F0\uACC4 \uACF5\uACA9\uC744 \uAC00\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uC5F0\uACC4 \uAE38\uC774\uAC00 \uB298\uC5B4\uB0A9\uB2C8\uB2E4.\n\n\uC6A9\uC758 \uAC15\uD0C0: \uB300\uC0C1\uC5D0\uAC8C 215/340/10560()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. 2\uCE78 \uB0B4 \uB2E4\uB978 \uC801\uC740 40%\uC758 \uD53C\uD574\uB97C \uC785\uC2B5\uB2C8\uB2E4.\n\n\uD3ED\uD48D \uD68C\uC804: \uB300\uC0C1\uC5D0\uAC8C 290/459/14256()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 1/1/10\uCD08 \uB3D9\uC548 \uACF5\uC911\uC5D0 \uB744\uC6C1\uB2C8\uB2E4. 1\uCE78 \uB0B4 \uB2E4\uB978 \uC801\uC740 50%\uC758 \uD53C\uD574\uB97C \uC785\uC2B5\uB2C8\uB2E4.\n\n\uCC9C\uC0C1\uC758 \uC8FC\uBA39: \uB300\uC0C1\uC5D0\uAC8C 484/765/23760()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uD45C\uC2DD\uC744 \uB0A8\uAE41\uB2C8\uB2E4. \uC774\uBBF8 \uD45C\uC2DD\uC774 \uC788\uB2E4\uBA74 \uC8FC\uBA39\uC774 \uC911\uC2EC\uC744 \uD0C0\uACA9\uD574 400%\uC758 \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/LeeSin_1794982811-T_LeeSin19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [215, 340, 10560], "baseShieldOrHeal": [215, 340, 10560], "aoeRadius": 0, "damageType": "true", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/LeeSin_1794577530-leesin.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/LeeSin_1794577530-leesin.jpg" }, { "apiName": "DA_Leona19", "name": "\uB808\uC624\uB098", "cost": 4, "traits": ["\uACBD\uD638\uB300", "K/DA", "\uB9E4\uB2C8\uC800"], "stats": { "hp": 1300, "mana": 70, "initialMana": 60, "armor": 60, "magicResist": 60, "damage": 60, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC815\uAD50\uD55C \uB808\uC774\uC800 \uC1FC", "desc": "4\uCD08 \uB3D9\uC548 625/775/1500()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uBE5B\uC904\uAE30 7/7/25\uAC1C\uB97C \uB0B4\uB9AC\uAF42\uC2B5\uB2C8\uB2E4. \uBE5B\uC904\uAE30\uB294 \uAC01\uAC01 50/75/1500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uB300\uC0C1\uC758 \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 4 \uAC10\uC18C\uC2DC\uD0B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Leona_1794982817-T_Leona19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [625, 775, 1500], "baseShieldOrHeal": [625, 775, 1500], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Leona_1794577535-leona.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Leona_1794577535-leona.jpg" }, { "apiName": "DA_Lillia19", "name": "\uB9B4\uB9AC\uC544", "cost": 1, "traits": ["\uACBD\uD638\uB300", "K/DA"], "stats": { "hp": 700, "mana": 70, "initialMana": 40, "armor": 40, "magicResist": 40, "damage": 45, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC0AC\uB791\uD574\uC694, K/DA", "desc": "330/400/600()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uB300\uC0C1\uC744 \uD0C0\uACA9\uD574 \uBC18\uACBD 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 120/180/270()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uBA70 5\uCD08 \uB3D9\uC548 10% \uC57D\uD654\uB97C \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uC57D\uD654: \uD53C\uD574 \uC99D\uD3ED \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Lillia_1794982841-T_Lillia_W.jpg", "archetype": "ALLY_HEAL", "baseDamage": [330, 400, 600], "baseShieldOrHeal": [330, 400, 600], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Lillia_1794577542-lillia.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Lillia_1794577542-lillia.jpg" }, { "apiName": "DA_Locke19", "name": "\uB85C\uD06C", "cost": 4, "traits": ["\uB77D", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 1e3, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 10, "attackSpeed": 0.85, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC8C4\uC545 \uCD94\uC801 (\uC601\uD63C\uC758 \uB300\uBABB \uB178\uB798)", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 50/75/500()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC5D0\uAC8C \uC801\uC6A9\uB41C \uD45C\uC2DD \uD558\uB098\uB2F9 \uB85C\uD06C\uAC00 \uC801\uC5D0\uAC8C \uC785\uD788\uB294 \uBAA8\uB4E0 \uD53C\uD574\uB7C9\uC774 15% \uC99D\uAC00\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 4\uCE78 \uB0B4 \uAC00\uC7A5 \uBA40\uB9AC \uC788\uB294 \uC801\uC5D0\uAC8C \uC601\uD63C\uC758 \uB300\uBABB 3\uAC1C\uB97C \uB358\uC838 \uC801\uC911\uD558\uB294 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C \uAC01\uAC01 15/22/400()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uD45C\uC2DD\uC744 \uB0A8\uAE41\uB2C8\uB2E4. \uC774\uD6C4 \uC801\uC5D0\uAC8C \uC21C\uAC04\uC774\uB3D9\uD558\uC5EC 125/185/2500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Locke_1794982849-T_Locke19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [50, 75, 500], "baseShieldOrHeal": [50, 75, 500], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1e3, 1800, 3240], "adByStar": [10, 15, 23] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Locke_1794577548-locke.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Locke_1794577548-locke.jpg" }, { "apiName": "DA_Lucian19", "name": "\uB8E8\uC2DC\uC548", "cost": 2, "traits": ["\uC559\uCF54\uB974", "\uC2A4\uD0C0 \uC81C\uC870\uAE30", "\uC7AC\uC988"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB048\uC9C8\uAE34 \uCD94\uACA9", "desc": "\uC8FC\uBCC0 \uCE78\uC73C\uB85C \uB3CC\uC9C4\uD55C \uD6C4 \uB300\uC0C1\uC5D0\uAC8C 2\uBC1C\uC744 \uBC1C\uC0AC\uD574 \uAC01\uAC01 98/147/223()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Lucian_1794982859-T_Lucian19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [98, 147, 223], "baseShieldOrHeal": [98, 147, 223], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Lucian_1794577553-lucian.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Lucian_1794577553-lucian.jpg" }, { "apiName": "DA_Lulu19", "name": "\uB8F0\uB8E8", "cost": 2, "traits": ["\uC548\uBB34\uAC00", "\uD558\uC774\uD37C\uD31D"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 35, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD558\uC774\uD504 \uC694\uC815", "desc": "\uB450 \uAC00\uC9C0 \uD6A8\uACFC\uB97C \uBC88\uAC08\uC544 \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uBCC0\uB355\uC7C1\uC774!: \uC544\uAD70 1\uBA85\uC5D0\uAC8C 5\uCD08 \uB3D9\uC548 \uC810\uCC28 \uAC10\uC18C\uD558\uB294 \uACF5\uACA9 \uC18D\uB3C4\uB97C 80%/90%/100%(), 20/30/45()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uB294 \uC801\uC911 \uC2DC \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.\n\n\uAE09\uC131\uC7A5: 5\uCD08 \uB3D9\uC548 \uC544\uAD70 1\uBA85\uC758 \uCCB4\uB825\uC744 175/260/395() \uC99D\uAC00\uC2DC\uD0B5\uB2C8\uB2E4. \uD65C\uC131\uD654\uB41C \uB3D9\uC548 \uC778\uC811\uD55C \uC801\uC740 \uB9E4\uCD08 20/30/45()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Lulu_1794982865-T_Lulu19_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [20, 30, 45], "baseShieldOrHeal": [20, 30, 45], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [35, 53, 79] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Lulu_1794577564-lulu.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Lulu_1794577564-lulu.jpg" }, { "apiName": "DA_Lux19", "name": "\uB7ED\uC2A4", "cost": 2, "traits": ["Ionic Spark", "\uC2E0\uB3D9"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB7ED\uC2A4 \uB7ED\uC2A4 \uBE54!", "desc": "\uD504\uB9AC\uC998\uC744 \uACF5\uC911\uC73C\uB85C \uB358\uC9C0\uACE0 \uBE5B\uC758 \uAD11\uC120\uC744 \uB0A0\uB9BD\uB2C8\uB2E4. \uAD11\uC120\uC740 \uBD84\uC5F4\uD558\uC5EC \uB300\uC0C1\uC5D0\uAC8C 300/450/675()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0, \uC8FC\uBCC0 \uB2E4\uB978 \uC801\uC5D0\uAC8C 160/240/360()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC774 \uC0AC\uB9DD\uD560 \uB54C\uB9C8\uB2E4 \uB9C8\uB098\uB97C 8 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Lux_1794982871-T_Lux19_SpellIcon.jpg", "archetype": "LINE_SKILLSHOT", "baseDamage": [300, 450, 675], "baseShieldOrHeal": [300, 450, 675], "aoeRadius": 1, "damageType": "magic", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Lux_1794577573-lux.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Lux_1794577573-lux.jpg" }, { "apiName": "DA_Malzahar19", "name": "\uB9D0\uC790\uD558", "cost": 3, "traits": ["\uC791\uACE1\uAC00", "\uC2E0\uB3D9"], "stats": { "hp": 800, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 35, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAE08\uB2E8\uC758 \uBD88\uD611\uD654\uC74C", "desc": "\uB300\uC0C1\uC5D0\uAC8C 2\uCD08 \uB3D9\uC548 \uAD11\uC120\uC744 \uBC1C\uC0AC\uD574 275/415/660()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC5D0\uB108\uC9C0\uAC00 \uB9AC\uB4EC\uC5D0 \uB9DE\uCDB0 4\uD68C \uD3ED\uBC1C\uD558\uC5EC 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 4\uCD08 \uB3D9\uC548 30% \uD30C\uC1C4\uB97C \uC801\uC6A9\uD558\uACE0 \uAC01\uAC01 36/54/86()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uD30C\uC1C4: \uB9C8\uBC95 \uC800\uD56D\uB825 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Malzahar_1794982876-T_Malzahar19_SpellIconNew.jpg", "archetype": "LINE_SKILLSHOT", "baseDamage": [275, 415, 660], "baseShieldOrHeal": [275, 415, 660], "aoeRadius": 1, "damageType": "magic", "variables": { "hpByStar": [800, 1440, 2592], "adByStar": [35, 53, 79] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Malzahar_1794577578-malzahar.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Malzahar_1794577578-malzahar.jpg" }, { "apiName": "DA_Mel19", "name": "\uBA5C", "cost": 4, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "R&B"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 30, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBE14\uB8E8\uC2A4\uC758 \uC0AC\uC2AC", "desc": "\uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 3\uBA85\uC5D0\uAC8C \uD22C\uC0AC\uCCB4 30/30/60\uAC1C\uB97C \uB098\uB204\uC5B4 \uBC1C\uC0AC\uD574 \uAC01\uAC01 19/29/200()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uBE14\uB8E8\uC2A4 \uC911\uCCA9\uC744 \uC801\uC6A9\uD569\uB2C8\uB2E4. \uBE14\uB8E8\uC2A4 3\uC911\uCCA9\uB9C8\uB2E4 \uC801\uC774 \uC774 \uC2A4\uD0AC\uB85C \uC785\uB294 \uD53C\uD574\uB7C9\uC774 5% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Mel_1794982882-T_Mel19_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [30, 30, 60], "baseShieldOrHeal": [30, 30, 60], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Mel_1794577581-mel.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Mel_1794577581-mel.jpg" }, { "apiName": "DA_MissFortune19", "name": "\uBBF8\uC2A4 \uD3EC\uCE08", "cost": 5, "traits": ["8\uBE44\uD2B8", "\uC2A4\uD0C0 \uC81C\uC870\uAE30"], "stats": { "hp": 900, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 85, "attackSpeed": 0.85, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD540\uBCFC \uB9C8\uBC95\uC0AC", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uD540\uBCFC\uC744 \uBC1C\uC0AC\uD574 165/250/2245()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC5D0\uAC8C \uC801\uC911\uD55C \uD6C4 \uC801\uC5D0\uAC8C 12\uD68C \uD53C\uD574\uB97C \uC785\uD790 \uB54C\uAE4C\uC9C0 \uD295\uAE41\uB2C8\uB2E4. \uD53C\uD574\uB7C9\uC740 \uC801\uC911\uD560 \uB54C\uB9C8\uB2E4 30% \uAC10\uC18C\uD569\uB2C8\uB2E4. (\uCD5C\uC18C \uD53C\uD574\uB7C9: 20%)", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/MissFortune_1794982886-T_MissFortune19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [165, 250, 2245], "baseShieldOrHeal": [165, 250, 2245], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [85, 128, 191] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/MissFortune_1794577586-missfortune.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/MissFortune_1794577586-missfortune.jpg" }, { "apiName": "DA_Mordekaiser19", "name": "\uBAA8\uB370\uCE74\uC774\uC800", "cost": 5, "traits": ["\uD39C\uD0C0\uD0AC"], "stats": { "hp": 1250, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 75, "attackSpeed": 0.5, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD30C\uBA78\uC758 \uC190\uAE38", "desc": "\uC7A0\uC2DC \uB0B4\uAD6C\uB825\uC744 40% \uC5BB\uC2B5\uB2C8\uB2E4. \uBC1C\uD1B1\uC744 \uC18C\uD658\uD574 \uB113\uC740 \uC77C\uC9C1\uC120\uC0C1\uC5D0 100/150/800()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 4\uBA85\uC740 25%\uC758 \uCD94\uAC00 \uD53C\uD574\uB97C \uC785\uACE0 \uBAA8\uB370\uCE74\uC774\uC800 \uCABD\uC73C\uB85C \uB04C\uC5B4\uB2F9\uACA8\uC9D1\uB2C8\uB2E4.\n\n\uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608\uC774 20%, \uC0AC\uAC70\uB9AC\uAC00 +1 \uC99D\uAC00\uD558\uACE0, \uAE30\uBCF8 \uACF5\uACA9\uC774 \uB0B4\uB824\uCE58\uAE30\uB85C \uB300\uCCB4\uB429\uB2C8\uB2E4. \uB0B4\uB824\uCE58\uAE30\uB294 \uB300\uC0C1\uC5D0\uAC8C 315/500/3000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 2\uCE78 \uB0B4 \uB2E4\uB978 \uC801\uC5D0\uAC8C 70/105/1500()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Mordekaiser_1794982892-T_Mordekaiser19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [100, 150, 800], "baseShieldOrHeal": [100, 150, 800], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1250, 2250, 4050], "adByStar": [75, 113, 169] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Mordekaiser_1794577601-mordekaiser.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Mordekaiser_1794577601-mordekaiser.jpg" }, { "apiName": "DA_Nasus19", "name": "\uB098\uC11C\uC2A4", "cost": 2, "traits": ["\uACBD\uD638\uB300", "\uD074\uB798\uC2DD"], "stats": { "hp": 950, "mana": 70, "initialMana": 25, "armor": 45, "magicResist": 45, "damage": 50, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC608\uC220\uC758 \uD6C4\uC6D0\uC790", "desc": "5\uCD08 \uB3D9\uC548 \uC6C5\uC7A5\uD55C 2\uCE78 \uAD6C\uC5ED\uC744 \uC0DD\uC131\uD569\uB2C8\uB2E4. \uD65C\uC131\uD654\uB41C \uB3D9\uC548 \uB9E4\uCD08 100/130/225()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uAD6C\uC5ED \uB0B4 \uC544\uAD70\uC740 20/30/50()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uC801\uC740 30/45/70()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uACE0 \uB098\uC11C\uC2A4\uBCF4\uB2E4 \uCD5C\uB300 \uCCB4\uB825\uC774 \uB0AE\uC744 \uACBD\uC6B0 \uB9E4\uB8CC\uB428 \uC0C1\uD0DC\uAC00 \uB429\uB2C8\uB2E4.\n\n\uB9E4\uB8CC\uB41C \uC801\uC740 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Nasus_1794982897-T_Nasus19_AbilityIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [100, 130, 225], "baseShieldOrHeal": [100, 130, 225], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [950, 1710, 3078], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Nasus_1794577611-nasus.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Nasus_1794577611-nasus.jpg" }, { "apiName": "DA_Neeko19", "name": "\uB2C8\uCF54", "cost": 1, "traits": ["\uC559\uCF54\uB974", "K/DA", "\uC2E0\uB3D9"], "stats": { "hp": 500, "mana": 70, "initialMana": 0, "armor": 25, "magicResist": 25, "damage": 30, "attackSpeed": 0.7, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "K/DA \uD32C\uD074\uB7FD", "desc": "K/DA \uD32C\uD074\uB7FD\uC744 \uC18C\uC9D1\uD574 \uB300\uC0C1\uC5D0\uAC8C \uAF43\uAC00\uB8E8 \uC904\uAE30 3\uAC1C\uB97C \uB358\uC838 \uAC01\uAC01 74/110/165()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC744 \uCC98\uCE58\uD558\uBA74 \uC601\uAD6C\uD788 \uC8FC\uBB38\uB825\uC744 1% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uD604\uC7AC \uCD94\uAC00 \uD6A8\uACFC: \uC8FC\uBB38\uB825", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Neeko_1794982901-T_Neeko19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [74, 110, 165], "baseShieldOrHeal": [74, 110, 165], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [500, 900, 1620], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Neeko_1794577620-neeko.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Neeko_1794577620-neeko.jpg" }, { "apiName": "DA_Nidalee19", "name": "\uB2C8\uB2EC\uB9AC", "cost": 5, "traits": ["\uC548\uBB34\uAC00", "\uB9C8\uB9AC\uC544\uCE58"], "stats": { "hp": 1200, "mana": 70, "initialMana": 20, "armor": 65, "magicResist": 65, "damage": 50, "attackSpeed": 0.8, "range": 6, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAE09\uC2B5 \uD30C\uD2F0/\uC0DD\uBA85\uC758 \uCDA4", "desc": "\uAE09\uC2B5 \uD30C\uD2F0: \uC801\uC744 4/4/99\uD68C \uAE09\uC2B5\uD574 150/225/4000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD53C\uD574\uB7C9\uC740 \uAE09\uC2B5\uB9C8\uB2E4 40%/40%/75% \uC99D\uAC00\uD569\uB2C8\uB2E4.\n\n\uC0DD\uBA85\uC758 \uCDA4: 350/525/2000()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uB300\uC0C1\uC5D0\uAC8C \uCC3D\uC744 \uB358\uC838 360/540/8000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC8FC\uBCC0\uC5D0 \uAF43 3\uAC1C\uB97C \uD769\uBFCC\uB9BD\uB2C8\uB2E4. \uAF43\uC740 \uC7A0\uC2DC \uD6C4 \uBC18\uACBD 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 80/120/500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uCFE0\uAC70 \uD615\uD0DC\uC77C \uB54C\uB294 \uAE09\uC2B5 \uD30C\uD2F0\uB97C, \uC778\uAC04 \uD615\uD0DC\uC77C \uB54C\uB294 \uC0DD\uBA85\uC758 \uCDA4\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Nidalee_1794982907-T_Nidalee19_AbilityIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [150, 225, 2e3], "baseShieldOrHeal": [150, 225, 2e3], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Nidalee_1794577651-nidalee.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Nidalee_1794577651-nidalee.jpg" }, { "apiName": "DA_Nunu19", "name": "\uB204\uB204\uC640 \uC70C\uB7FC\uD504", "cost": 5, "traits": ["\uB514\uC2A4\uCF54", "\uD504\uB860\uD2B8\uB9E8"], "stats": { "hp": 1200, "mana": 70, "initialMana": 20, "armor": 60, "magicResist": 60, "damage": 15, "attackSpeed": 0.5, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB514\uC2A4\uCF54\uC5D0 \uB6F0\uC5B4\uB4E4 \uC2DC\uAC04\uC785\uB2C8\uB2E4!", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uB9C8\uB098 \uC7AC\uC0DD\uC744 10/10/40 \uC5BB\uC2B5\uB2C8\uB2E4. \uB514\uC2A4\uCF54 \uBCFC\uC744 \uCC9C\uCC9C\uD788 \uAD74\uB9AC\uBA70 \uACBD\uB85C\uC0C1\uC758 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 120/180/1502()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uC774\uB3D9 \uC18D\uB3C4\uAC00 \uC99D\uAC00\uD558\uACE0 \uB514\uC2A4\uCF54 \uBCFC\uC758 \uD06C\uAE30\uC640 \uD53C\uD574\uB7C9\uC774 30%/30%/200% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/NunuWillump_1794982912-T_Nunu19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [120, 180, 1502], "baseShieldOrHeal": [120, 180, 1502], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [15, 23, 34] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/NunuWillump_1794577655-nunuwillump.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/NunuWillump_1794577655-nunuwillump.jpg" }, { "apiName": "DA_Olaf19", "name": "\uC62C\uB77C\uD504", "cost": 1, "traits": ["\uC804\uC7C1\uAE30\uACC4", "\uD39C\uD0C0\uD0AC", "\uB77D"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 60, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB77C\uADF8\uB098\uB85C\uD06C \uC564 \uB864", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 19/28/46()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.\n\n\uC0AC\uB9DD \uC2DC, \uB300\uC2E0 \uC804\uCCB4 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uACF5\uACA9 \uC18D\uB3C4\uB97C 100% \uC5BB\uC9C0\uB9CC, \uB9E4\uCD08 \uCD5C\uB300 \uCCB4\uB825\uC744 22% \uC783\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Olaf_1794982942-T_Olaf19Icon_new.jpg", "archetype": "ALLY_HEAL", "baseDamage": [200, 300, 480], "baseShieldOrHeal": [250, 375, 600], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Olaf_1794577659-olaf.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Olaf_1794577659-olaf.jpg" }, { "apiName": "DA_Pyke19", "name": "\uD30C\uC774\uD06C", "cost": 5, "traits": ["\uBB34\uBC95\uC790", "\uB77D"], "stats": { "hp": 1200, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 70, "attackSpeed": 0.85, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCC98\uD615\uC774 \uBB54\uC9C0 \uBCF4\uC5EC\uC8FC\uC9C0", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC801\uC758 \uCCB4\uB825\uC774 \uCD5C\uB300 \uCCB4\uB825 10%/10%/93%() \uC544\uB798\uB85C \uB5A8\uC5B4\uC9C8 \uB54C\uB9C8\uB2E4 \uC989\uC2DC \uD574\uB2F9 \uC801\uC5D0\uAC8C \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD558\uACE0 \uD604\uC7AC \uB300\uC0C1\uC5D0\uAC8C \uB3CC\uC9C4\uD574 \uB3CC\uC544\uC635\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uB300\uC0C1\uC5D0\uAC8C 300/470/8000()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 X \uD615\uD0DC \uBC94\uC704 \uB0B4 \uBAA8\uB4E0 \uB2E4\uB978 \uC801\uC5D0\uAC8C 90/135/1000()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uCCB4\uB825\uC774 10%/10%/93%() \uC544\uB798\uC778 \uC801\uC744 \uBAA8\uB450 \uCC98\uD615\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Pyke_1794982948-T_Pyke19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [300, 470, 8e3], "baseShieldOrHeal": [300, 470, 8e3], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [70, 105, 158] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Pyke_1794577664-pyke.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Pyke_1794577664-pyke.jpg" }, { "apiName": "DA_Qiyana19", "name": "\uD0A4\uC544\uB098", "cost": 2, "traits": ["\uBB34\uBC95\uC790", "True Damage"], "stats": { "hp": 750, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 45, "attackSpeed": 0.8, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB4A4\uC11E\uC778 \uC7AC\uC0DD\uBAA9\uB85D", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uD0A4\uC544\uB098\uC758 \uBB34\uAE30 \uC0C9\uC0C1\uC774 \uC8FC\uAE30\uC801\uC73C\uB85C \uBCC0\uD558\uBA70 \uC2A4\uD0AC\uC5D0 \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uB3CC\uC9C4\uD55C \uD6C4 \uC77C\uC9C1\uC120 \uBC29\uD5A5\uC744 \uD0C0\uACA9\uD574 \uB300\uC0C1\uC5D0\uAC8C 240/360/545()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C, \uC801\uC911\uD55C \uB2E4\uB978 \uC801\uC5D0\uAC8C 120/180/273()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uBD89\uC740\uC0C9: 20%\uC758 \uCD94\uAC00 \uD53C\uD574\n\uCD08\uB85D\uC0C9: \uC785\uD78C \uD53C\uD574\uB7C9\uC758 20%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5\n\uD478\uB978\uC0C9: \uB9C8\uB098 10 \uBC18\uD658\n\uD669\uAE08\uC0C9: 1\uACE8\uB4DC \uD68D\uB4DD \uBC0F \uBB34\uC791\uC704 \uB2E4\uB978 \uD6A8\uACFC \uC801\uC6A9 (\uACE8\uB4DC \uD68D\uB4DD\uB7C9: )", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Qiyana_1794982954-T_Qiyana19_AbilityIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [240, 360, 545], "baseShieldOrHeal": [240, 360, 545], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [750, 1350, 2430], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Qiyana_1794577668-qiyana.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Qiyana_1794577668-qiyana.jpg" }, { "apiName": "DA_Rakan19", "name": "\uB77C\uCE78", "cost": 7, "traits": ["\uBCF4\uC774 \uBC34\uB4DC", "\uC548\uBB34\uAC00"], "stats": { "hp": 1450, "mana": 70, "initialMana": 0, "armor": 80, "magicResist": 80, "damage": 65, "attackSpeed": 0.9, "range": 2, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uACF5\uC791\uC758 \uBE44\uC0C1", "desc": "\uC8FC\uBCC0 \uC801 \uBB34\uB9AC\uC5D0\uAC8C \uB3CC\uC9C4\uD558\uACE0 1\uCE78 \uB0B4 \uC801\uC5D0\uAC8C \uAE43\uD138 8/8/32\uAC1C\uB97C \uB098\uB204\uC5B4 \uB358\uC9D1\uB2C8\uB2E4. \uAE43\uD138\uC740 \uAC01\uAC01 125/210/2400()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uBCF8\uCCB4 \uB77C\uCE78\uC774 2\uCE78 \uB0B4 \uC801\uC744 \uD0C0\uACA9\uD558\uACE0 \uC7A0\uC2DC \uACF5\uC911\uC5D0 \uB744\uC6C1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Rakan_1794982958-T_Rakan19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [125, 210, 2400], "baseShieldOrHeal": [125, 210, 2400], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1450, 2610, 4698], "adByStar": [65, 98, 146] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Rakan_1794577674-rakan.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Rakan_1794577674-rakan.jpg", "isUnlockable": true, "unlockCondition": { "id": "unlock_DA_Rakan19", "title": "\uB77C\uCE78 \uD574\uAE08: \uD559\uC0B4\uC758 \uBB34\uB300", "desc": "\uC804\uD22C\uC5D0\uC11C \uC801 \uC720\uB2DB \uB204\uC801 12\uAE30 \uCC98\uCE58", "type": "KILLS", "targetValue": 12 } }, { "apiName": "DA_Rell19", "name": "\uB810", "cost": 5, "traits": ["\uBE44\uD2B8\uC758 \uB300\uAC00", "R&B"], "stats": { "hp": 1400, "mana": 70, "initialMana": 40, "armor": 65, "magicResist": 65, "damage": 50, "attackSpeed": 0.7, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB9AC\uB4EC \uD3ED\uC8FC / \uBA54\uD0C8 \uD3EC\uB2C8 \uD074\uB7FD", "desc": "\uB9AC\uB4EC \uD3ED\uC8FC: 4\uCD08 \uB3D9\uC548 650/800/2000()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uACE0 \uC2A4\uD53C\uCEE4 3\uAC1C\uB97C \uC18C\uD658\uD569\uB2C8\uB2E4. \uC2A4\uD53C\uCEE4\uB294 \uB9E4\uCD08 \uC74C\uD30C\uB97C \uBC1C\uC0AC\uD574 \uC801\uC911\uD55C \uC801\uC5D0\uAC8C 104/156/1950()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uBA54\uD0C8 \uD3EC\uB2C8 \uD074\uB7FD: \uC801 \uBB34\uB9AC\uB85C \uB3CC\uC9C4\uD574 \uC911\uC559\uC5D0 \uC788\uB294 \uC801\uC5D0\uAC8C 125/187/39000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0, 2\uCE78 \uC774\uB0B4 \uC801\uC5D0\uAC8C 187/281/39000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4.\n\n\uB9D0\uC5D0\uC11C \uB0B4\uB9B0 \uC0C1\uD0DC\uC5D0\uC11C\uB294 \uB9AC\uB4EC \uD3ED\uC8FC\uB97C, \uB9D0\uC5D0 \uC62C\uB77C\uD0C4 \uC0C1\uD0DC\uC5D0\uC11C\uB294 \uBA54\uD0C8 \uD3EC\uB2C8 \uD074\uB7FD\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Rell_1794982963-T_Rell19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [650, 800, 2e3], "baseShieldOrHeal": [650, 800, 2e3], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1400, 2520, 4536], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Rell_1794577680-rell.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Rell_1794577680-rell.jpg" }, { "apiName": "DA_RenataGlasc19", "name": "\uB808\uB098\uD0C0 \uAE00\uB77C\uC2A4\uD06C", "cost": 2, "traits": ["\uC548\uBB34\uAC00", "\uD074\uB798\uC2DD"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC801\uB300\uC801 \uC120\uC728", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uC74C\uC545 \uB9C8\uB514\uB97C \uB0A0\uB824 \uB3C5\uC18C 2\uC911\uCCA9\uC744 \uC801\uC6A9\uD569\uB2C8\uB2E4. \uB3C5\uC18C \uC911\uCCA9\uC740 15\uCD08 \uB3D9\uC548 175/260/600()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB610\uD55C \uC8FC\uBCC0 \uC801 2\uBA85\uC5D0\uAC8C \uB3C5\uC18C 1\uC911\uCCA9\uC744 \uC801\uC6A9\uD569\uB2C8\uB2E4. \uC911\uB3C5\uB418\uC9C0 \uC54A\uC740 \uC801\uC744 \uC6B0\uC120\uD569\uB2C8\uB2E4.\n\n\uB3C5\uC18C\uAC00 \uC801\uC6A9\uB418\uBA74 \uC801\uC740 3\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uB428 \uC0C1\uD0DC\uAC00 \uB418\uBA70, \uB300\uC0C1 \uBCC4 \uB808\uBCA8\uC774 \uB808\uB098\uD0C0 \uBCC4 \uB808\uBCA8\uBCF4\uB2E4 \uB0AE\uC744 \uACBD\uC6B0 \uC9C0\uC18D\uC2DC\uAC04\uC774 6\uCD08\uB85C \uC99D\uAC00\uD569\uB2C8\uB2E4.\n\n\uB9E4\uB8CC\uB41C \uC801\uC740 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/RenataGlasc_1794982977-T_RenataGlasc19_AbilityIconNew.jpg", "archetype": "AOE_BLAST", "baseDamage": [175, 260, 600], "baseShieldOrHeal": [175, 260, 600], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/RenataGlasc_1794577687-renata.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/RenataGlasc_1794577687-renata.jpg" }, { "apiName": "DA_Renekton19", "name": "\uB808\uB125\uD1A4", "cost": 2, "traits": ["\uBE44\uCE58 \uD31D", "\uD504\uB860\uD2B8\uB9E8"], "stats": { "hp": 950, "mana": 70, "initialMana": 60, "armor": 40, "magicResist": 40, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC545\uC5B4 \uB77D", "desc": "\uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uD06C\uAE30\uAC00 \uCEE4\uC9C0\uACE0 \uCD5C\uB300 \uCCB4\uB825\uC744 180/230/325() \uC5BB\uC2B5\uB2C8\uB2E4. \uC774\uD6C4 \uD68C\uC804\uD558\uBA70 \uC778\uC811\uD55C \uC801\uC5D0\uAC8C 176/282/486()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Renekton_1794982982-T_Renekton19_AbilityIcon_new.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [180, 230, 325], "baseShieldOrHeal": [180, 230, 325], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [950, 1710, 3078], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Renekton_1794577693-renekton.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Renekton_1794577693-renekton.jpg" }, { "apiName": "DA_Samira19", "name": "\uC0AC\uBBF8\uB77C", "cost": 2, "traits": ["\uD074\uB798\uC2DD", "\uBB34\uBC95\uC790", "\uC7AC\uC8FC\uAFBC"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 42, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCD1D\uC54C\uACFC \uC7A5\uBBF8", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC0AC\uBBF8\uB77C\uAC00 \uC801\uC5D0\uAC8C \uCE58\uBA85\uD0C0\uB97C \uC801\uC911\uC2DC\uD0A4\uBA74 \uB300\uC0C1\uC774 7\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uB428 \uC0C1\uD0DC\uAC00 \uB429\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uD604\uC7AC \uB300\uC0C1\uC5D0\uAC8C \uD0C4\uD658 10\uBC1C\uC744 \uBC1C\uC0AC\uD574 \uAC01\uAC01 35/53/79()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uB9E4\uB8CC\uB41C \uC801\uC740 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Samira_1794982987-T_Samira19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [35, 53, 79], "baseShieldOrHeal": [35, 53, 79], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [42, 63, 95] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Samira_1794577699-samira.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Samira_1794577699-samira.jpg" }, { "apiName": "DA_Senna19", "name": "\uC138\uB098", "cost": 3, "traits": ["\uC2A4\uD0C0 \uC81C\uC870\uAE30", "True Damage"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 55, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC6B8\uB824 \uD37C\uC9C0\uB294 \uD30C\uBA78", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uD3ED\uBC1C\uC744 \uC77C\uC73C\uCF1C 200/300/510()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uD45C\uC2DD\uC744 \uB0A8\uAE41\uB2C8\uB2E4. \uD45C\uC2DD\uC774 \uC788\uB2E4\uBA74 \uB300\uC2E0 \uD45C\uC2DD\uC744 \uD3ED\uBC1C\uC2DC\uCF1C 300/450/765()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uD45C\uC2DD\uC744 \uD3ED\uBC1C\uC2DC\uD0A4\uAC70\uB098 \uD45C\uC2DD\uC774 \uC788\uB294 \uC801\uC744 \uCC98\uCE58\uD558\uBA74 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uD53C\uD574 \uC99D\uD3ED\uC744 8% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Senna_1794982992-T_Senna19_AbilityIcon2.jpg", "archetype": "AOE_BLAST", "baseDamage": [200, 300, 510], "baseShieldOrHeal": [200, 300, 510], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Senna_1794577711-senna.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Senna_1794577711-senna.jpg" }, { "apiName": "DA_Seraphine19_Indie", "name": "\uC138\uB77C\uD540", "cost": 2, "traits": ["\uC778\uB514"], "stats": { "hp": 700, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC120\uC728\uC758 \uD750\uB984", "desc": "\uC778\uB514: \uD32C\uB4E4\uC744 \uC704\uD574 \uD3EC\uC988\uB97C \uCDE8\uD558\uBA70 \uC74C\uD30C\uB97C \uC5F0\uC18D\uC73C\uB85C \uBC1C\uC0AC\uD574 2.5\uCD08 \uB3D9\uC548 520/780/1150()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uB5A0\uC624\uB974\uB294 \uC2A4\uD0C0: \uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uCD94\uAC00 \uC74C\uD30C\uB97C \uBC1C\uC0AC\uD569\uB2C8\uB2E4.\n\n\uC288\uD37C\uC2A4\uD0C0: \uBAA8\uB4E0 \uC801\uC5D0\uAC8C \uACE0\uC74C\uC744 \uB0A0\uB9BD\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Seraphine_1794982996-T_Seraphine19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [520, 780, 1150], "baseShieldOrHeal": [520, 780, 1150], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Seraphine_1794577718-seraphine-f1.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Seraphine_1794577718-seraphine-f1.jpg" }, { "apiName": "SeraphineRisingStar", "name": "\uC138\uB77C\uD540 (\uB77C\uC774\uC9D5 \uC2A4\uD0C0)", "cost": 2, "traits": ["\uB5A0\uC624\uB974\uB294 \uBCC4"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 50, "attackSpeed": 0.75, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC120\uC728\uC758 \uD750\uB984", "desc": "\uC778\uB514: \uD32C\uB4E4\uC744 \uC704\uD574 \uD3EC\uC988\uB97C \uCDE8\uD558\uBA70 \uB300\uC0C1\uC5D0\uAC8C \uC74C\uD45C\uB97C \uC5F0\uB2EC\uC544 \uBC1C\uC0AC\uD574 2.5\uCD08\uC5D0 \uAC78\uCCD0 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uB77C\uC774\uC9D5 \uC2A4\uD0C0: \uC8FC\uBCC0 \uC801\uB4E4\uC5D0\uAC8C \uCD94\uAC00 \uC74C\uD45C\uB97C \uBC1C\uC0AC\uD569\uB2C8\uB2E4.\n\n\uC288\uD37C\uC2A4\uD0C0: \uBAA8\uB4E0 \uC801\uC5D0\uAC8C \uACE0\uC74C\uC744 \uB358\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Seraphine_1794982996-T_Seraphine19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [260, 390, 624], "baseShieldOrHeal": [320, 480, 768], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [0, 0, 0], "adByStar": [0, 0, 0] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/SeraphineRisingStar_1794578172-seraphine-f2.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/SeraphineRisingStar_1794578172-seraphine-f2.jpg" }, { "apiName": "SeraphineSuperstar", "name": "\uC138\uB77C\uD540 (\uC288\uD37C\uC2A4\uD0C0)", "cost": 2, "traits": ["\uC288\uD37C\uC2A4\uD0C0"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 50, "attackSpeed": 0.75, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC120\uC728\uC758 \uD750\uB984", "desc": "\uC778\uB514: \uD32C\uB4E4\uC744 \uC704\uD574 \uD3EC\uC988\uB97C \uCDE8\uD558\uBA70 \uB300\uC0C1\uC5D0\uAC8C \uC74C\uD45C\uB97C \uC5F0\uB2EC\uC544 \uBC1C\uC0AC\uD574 2.5\uCD08\uC5D0 \uAC78\uCCD0 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uB77C\uC774\uC9D5 \uC2A4\uD0C0: \uC8FC\uBCC0 \uC801\uB4E4\uC5D0\uAC8C \uCD94\uAC00 \uC74C\uD45C\uB97C \uBC1C\uC0AC\uD569\uB2C8\uB2E4.\n\n\uC288\uD37C\uC2A4\uD0C0: \uBAA8\uB4E0 \uC801\uC5D0\uAC8C \uACE0\uC74C\uC744 \uB358\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Seraphine_1794982996-T_Seraphine19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [260, 390, 624], "baseShieldOrHeal": [320, 480, 768], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [0, 0, 0], "adByStar": [0, 0, 0] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/SeraphineSuperstar_1794578168-seraphine-f3.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/SeraphineSuperstar_1794578168-seraphine-f3.jpg" }, { "apiName": "DA_Sett19", "name": "\uC138\uD2B8", "cost": 1, "traits": ["\uD504\uB860\uD2B8\uB9E8", "HEARTSTEEL"], "stats": { "hp": 700, "mana": 70, "initialMana": 30, "armor": 30, "magicResist": 30, "damage": 45, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "Live My Life", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uCD5C\uB300 \uCCB4\uB825\uC744 30% \uB354 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 228/260/311()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uB300\uC0C1\uC744 2\uD68C \uD0C0\uACA9\uD574 \uAC01\uAC01 49/88/159()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: 4\uCD08\uB9C8\uB2E4 \uCD5C\uB300 \uCCB4\uB825\uC758 4%\uB97C \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uCCB4\uB825 \uD68C\uBCF5\uB7C9\uC740 \uC783\uC740 \uCCB4\uB825\uC5D0 \uB530\uB77C 100%\uAE4C\uC9C0 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Sett_1794983034-T_Sett19_Spell.jpg", "archetype": "ALLY_HEAL", "baseDamage": [228, 260, 311], "baseShieldOrHeal": [228, 260, 311], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Sett_1794577738-sett.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Sett_1794577738-sett.jpg" }, { "apiName": "DA_Shyvana19", "name": "\uC26C\uBC14\uB098", "cost": 4, "traits": ["\uD504\uB860\uD2B8\uB9E8", "Ionic Spark"], "stats": { "hp": 1e3, "mana": 70, "initialMana": 40, "armor": 60, "magicResist": 60, "damage": 55, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB4DC\uB798\uACE4\uC758 \uD798", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uCCB4\uB825\uC774 70%/70%/95%\uC77C \uB54C, \uC6A9 \uD615\uC0C1\uC73C\uB85C \uBCC0\uC2E0\uD569\uB2C8\uB2E4. \uBCC0\uC2E0\uD55C \uB3D9\uC548, \uCD5C\uB300 \uCCB4\uB825\uC744 250/450/2000, \uACF5\uACA9 \uC18D\uB3C4\uB97C 150%/150%/250% \uC5BB\uACE0 \uAE30\uBCF8 \uACF5\uACA9 3\uD68C\uB9C8\uB2E4 1\uCE78 \uBC94\uC704\uC5D0 100/150/3000()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 4\uCD08 \uB3D9\uC548 450/580/1324()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Shyvana_1794983039-T_Shyvana19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [250, 450, 3e3], "baseShieldOrHeal": [250, 450, 3e3], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [1e3, 1800, 3240], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Shyvana_1794577742-shyvana.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Shyvana_1794577742-shyvana.jpg" }, { "apiName": "DA_Smeech19", "name": "\uC2A4\uBBF8\uCE58", "cost": 7, "traits": ["\uC7AC\uC988", "\uD559\uC0B4\uC790"], "stats": { "hp": 1300, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 70, "attackSpeed": 0.9, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC0C1\uC2B9\uC138", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9\uB9C8\uB2E4 \uBE44\uD2B8\uB97C 1/1/4~4/4/10 \uC5BB\uC2B5\uB2C8\uB2E4. 4\uCD08\uB9C8\uB2E4 \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 3/3/10\uCD08 \uB3D9\uC548 250/325/40000()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uACE0 2\uCE78 \uB0B4 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 225/350/6600()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC774\uD6C4 \uD604\uC7AC \uB300\uC0C1\uC744 4\uD68C \uD0C0\uACA9\uD574 \uAC01\uAC01 215/330/2600()+\uBE44\uD2B8\uB2F9 10/15/350()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uBE44\uD2B8\uB97C 15\uAC1C \uBC1C\uC0B0\uD558\uBA74 \uD604\uC7AC \uD65C\uC131\uD654\uB418\uC9C0 \uC54A\uC740 \uD2B9\uC131 \uC0C1\uC9D5 \uD558\uB098\uB97C \uD68D\uB4DD\uD558\uACE0 \uC694\uAD6C \uBE44\uD2B8 \uC218\uAC00 \uC99D\uAC00\uD569\uB2C8\uB2E4.\n\n(\uBC1C\uC0B0\uD55C \uBE44\uD2B8: /15)", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Smeech_1794983044-T_Smeech19_SpellIcon.jpg", "archetype": "SELF_SHIELD_BUFF", "baseDamage": [200, 300, 4e4], "baseShieldOrHeal": [200, 300, 4e4], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [70, 105, 158] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Smeech_1794577747-smeech.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Smeech_1794577747-smeech.jpg", "isUnlockable": true, "unlockCondition": { "id": "unlock_DA_Smeech19", "title": "\uC2A4\uBBF8\uCE58 \uD574\uAE08: \uD654\uB825 \uD3ED\uBC1C", "desc": "\uC804\uD22C \uB204\uC801 \uD53C\uD574\uB7C9 8,000 \uB2EC\uC131", "type": "DAMAGE_DEALT", "targetValue": 8e3 } }, { "apiName": "DA_Sona19", "name": "\uC18C\uB098", "cost": 7, "traits": ["\uCF5C\uB77C\uBCF4", "\uD504\uB85C\uB4C0\uC11C"], "stats": { "hp": 1e3, "mana": 70, "initialMana": 0, "armor": 50, "magicResist": 50, "damage": 50, "attackSpeed": 0.8, "range": 6, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "feat. \uC18C\uB098", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uACF5\uACA9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uB300\uC2E0 3\uCD08\uB9C8\uB2E4 \uB9C8\uB098\uB97C 30/30/100 \uC5BB\uACE0 \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 3/3/10\uBA85\uC5D0\uAC8C 120/180/1000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uBA70 \uC544\uAD70 2/2/5\uBA85\uC5D0\uAC8C 3/3/10\uCD08 \uB3D9\uC548 40/65/9999()\uC758 \uBCF4\uD638\uB9C9\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uC18C\uB098\uB294 \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uC785\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uC804\uC7A5\uC744 \uAC00\uB85C\uC9C0\uB974\uB294 \uC74C\uD30C\uB97C \uBC1C\uC0AC\uD574 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 1750/2750/9999999()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD788\uACE0 2/2/30\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4. \uC544\uAD70\uC740 5/5/10\uCD08 \uB3D9\uC548 300/650/99999()\uC758 \uBCF4\uD638\uB9C9\uC744 \uB098\uB204\uC5B4 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Sona_1794983050-T_Sona19_SpellIcon.jpg", "archetype": "SELF_SHIELD_BUFF", "baseDamage": [30, 30, 100], "baseShieldOrHeal": [30, 30, 100], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1e3, 1800, 3240], "adByStar": [0, 0, 0] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Sona_1794577785-sona-heartsteel.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Sona_1794577785-sona-heartsteel.jpg", "isUnlockable": true, "unlockCondition": { "id": "unlock_DA_Sona19", "title": "\uC18C\uB098 \uD574\uAE08: \uC5F0\uC2B9 \uD589\uC9C4", "desc": "\uC5F0\uC2B9 3\uD68C \uB2EC\uC131", "type": "WIN_STREAK", "targetValue": 3 } }, { "apiName": "DA_Swain19", "name": "\uC2A4\uC6E8\uC778", "cost": 3, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "\uD504\uB860\uD2B8\uB9E8", "\uB77D"], "stats": { "hp": 1100, "mana": 70, "initialMana": 70, "armor": 50, "magicResist": 50, "damage": 40, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC794\uD639\uD55C \uC545\uB9C8\uC758 \uD14C\uC81C", "desc": "\uC545\uB9C8 \uD615\uC0C1\uC5D0 \uB3CC\uC785\uD574 \uCD5C\uB300 \uCCB4\uB825\uC744 220/275/400() \uC5BB\uACE0 \uC778\uC811\uD55C \uC801\uC5D0\uAC8C \uB9E4\uCD08 20/30/48()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC774\uD6C4 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC 275/350/475()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uD53C\uD574\uB7C9\uC774 5/8/12() \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Swain_1794983056-T_Swain19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [220, 275, 400], "baseShieldOrHeal": [220, 275, 400], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [40, 60, 90] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Swain_1794577790-swain.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Swain_1794577790-swain.jpg" }, { "apiName": "DA_Syndra19", "name": "\uC2E0\uB4DC\uB77C", "cost": 3, "traits": ["\uBE44\uCE58 \uD31D", "\uC548\uBB34\uAC00"], "stats": { "hp": 650, "mana": 70, "initialMana": 0, "armor": 35, "magicResist": 35, "damage": 30, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAC15\uC11C\uBE0C", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uBC30\uAD6C\uACF5\uC744 \uB0A0\uB824 350/525/850()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uBC30\uAD6C\uACF5\uC740 \uC544\uC774\uD15C\uC744 \uAC00\uC7A5 \uC801\uAC8C \uC7A5\uCC29\uD55C \uB4A4\uC5D0 \uC788\uB294 \uC801\uC5D0\uAC8C \uD295\uAE30\uACE0 110/165/265()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Syndra_1794986279-T_Syndra19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [350, 525, 850], "baseShieldOrHeal": [350, 525, 850], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [650, 1170, 2106], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Syndra_1794577732-syndra.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Syndra_1794577732-syndra.jpg" }, { "apiName": "DA_Taliyah19", "name": "\uD0C8\uB9AC\uC57C", "cost": 5, "traits": ["\uBE44\uCE58 \uD31D", "\uC559\uCF54\uB974"], "stats": { "hp": 950, "mana": 70, "initialMana": 0, "armor": 50, "magicResist": 50, "damage": 30, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAD00\uC911\uC11D \uB2E4\uC774\uBE59", "desc": "\uB300\uC0C1\uC5D0\uAC8C \uBC14\uC704 3\uAC1C\uB97C \uB358\uC838 \uAC01\uAC01 200/300/2000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC2A4\uD0AC \uC0AC\uC6A9 3/3/1\uD68C\uB9C8\uB2E4 \uBE60\uB974\uAC8C \uC704\uCE58\uB97C \uBC14\uAFB8\uACE0 \uB300\uC2E0 \uC77C\uC9C1\uC120 \uBC29\uD5A5\uC73C\uB85C \uC11C\uD551\uD569\uB2C8\uB2E4. \uC801\uC911\uD55C \uC801\uC740 160/240/2000()+\uCD5C\uB300 \uCCB4\uB825\uC758 3%/4%/50%()\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uACE0 \uC7A0\uC2DC \uACF5\uC911\uC5D0 \uB739\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Taliyah_1794983103-T_Taliyah19_AbilityIcon.jpg", "archetype": "LINE_SKILLSHOT", "baseDamage": [200, 300, 2e3], "baseShieldOrHeal": [200, 300, 2e3], "aoeRadius": 1, "damageType": "magic", "variables": { "hpByStar": [950, 1710, 3078], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Taliyah_1794577798-taliyah.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Taliyah_1794577798-taliyah.jpg" }, { "apiName": "DA_Taric19", "name": "\uD0C0\uB9AD", "cost": 1, "traits": ["\uBE44\uCE58 \uD31D", "\uC804\uC7C1\uAE30\uACC4"], "stats": { "hp": 700, "mana": 70, "initialMana": 30, "armor": 40, "magicResist": 40, "damage": 65, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAE30\uBD84 \uC88B\uC740 \uC794\uD5A5", "desc": "4\uCD08 \uB3D9\uC548 \uD0C0\uB9AD\uACFC \uD53C\uD574\uB97C \uC785\uC740 \uC8FC\uBCC0 \uC544\uAD70\uC5D0\uAC8C 275/350/500()\uC758 \uBCF4\uD638\uB9C9\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Taric_1794983108-T_Taric19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [275, 350, 500], "baseShieldOrHeal": [275, 350, 500], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [700, 1260, 2268], "adByStar": [65, 98, 146] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Taric_1794577803-taric.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Taric_1794577803-taric.jpg" }, { "apiName": "DA_Teemo19", "name": "\uD2F0\uBAA8", "cost": 5, "traits": ["\uBC14\uB78C\uC7A1\uC774", "\uD558\uC774\uD37C\uD31D"], "stats": { "hp": 900, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 55, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD37C\uC9C0\uB294 \uC785\uC18C\uBB38", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uC785\uC18C\uBB38\uC744 \uC801\uC6A9\uD574 15\uCD08 \uB3D9\uC548 85/130/1337()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC804\uD30C\uB41C \uC801\uC740 \uC0AC\uB9DD \uC2DC \uC880\uBE44\uAC00 \uB418\uBA70 \uC804\uD30C\uB418\uC9C0 \uC54A\uC740 \uC801\uC744 \uCC3E\uC544\uAC00 \uD3ED\uBC1C\uD569\uB2C8\uB2E4. \uD3ED\uBC1C \uC2DC \uC778\uC811\uD55C \uC801\uC5D0\uAC8C 70/105/800()\uC758 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC785\uC18C\uBB38\uC744 \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uBC84\uC12F\uC744 \uB0A0\uB824 \uBC18\uACBD 3\uCE78 \uB0B4 \uC801\uC5D0\uAC8C \uC785\uC18C\uBB38\uC744 \uC801\uC6A9\uD558\uACE0 460/725/13337()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD53C\uD574\uB7C9\uC740 \uC911\uC2EC\uC73C\uB85C\uBD80\uD130 1\uCE78 \uBA40\uC5B4\uC9C8 \uB54C\uB9C8\uB2E4 20% \uAC10\uC18C\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Teemo_1794983112-T_Teemo19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [85, 130, 1337], "baseShieldOrHeal": [85, 130, 1337], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Teemo_1794577808-teemo.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Teemo_1794577808-teemo.jpg" }, { "apiName": "DA_Thresh19", "name": "\uC4F0\uB808\uC26C", "cost": 4, "traits": ["\uD074\uB798\uC2DD", "\uD504\uB860\uD2B8\uB9E8"], "stats": { "hp": 1200, "mana": 70, "initialMana": 40, "armor": 60, "magicResist": 60, "damage": 50, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC5B4\uB460\uC758 \uD1B5\uB85C (\uBC18\uBCF5)", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: 6\uCD08\uB9C8\uB2E4 \uAC00\uC7A5 \uBA40\uB9AC \uC788\uC73C\uBA70 \uC544\uC9C1 \uB9E4\uB8CC\uB428 \uC0C1\uD0DC\uAC00 \uC544\uB2CC \uC801\uC744 12\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uC2DC\uD0B5\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 340/475/1500()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uC8FC\uBCC0 \uC801 \uCD5C\uB300 3\uBA85\uC73C\uB85C\uBD80\uD130 3\uCD08\uC5D0 \uAC78\uCCD0 \uCD5C\uB300 \uCCB4\uB825\uC744 50/75/1000() \uD761\uC218\uD569\uB2C8\uB2E4. \uD761\uC218\uD558\uB294 \uB3D9\uC548 \uB0B4\uAD6C\uB825\uC744 15% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uB9E4\uB8CC\uB41C \uC801\uC740 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Thresh_1794983117-T_Thresh19_SpellIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [320, 440, 1500], "baseShieldOrHeal": [320, 440, 1500], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Thresh_1794577812-thresh.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Thresh_1794577812-thresh.jpg" }, { "apiName": "DA_Tibbers19", "name": "\uD2F0\uBC84", "cost": 3, "traits": ["\uACBD\uD638\uB300", "Ionic Spark"], "stats": { "hp": 1e3, "mana": 70, "initialMana": 40, "armor": 50, "magicResist": 50, "damage": 50, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC18C\uB140\uC758 \uB2E8\uC9DD", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uCCB4\uB825\uC774 30%\uC77C \uB54C \uB610\uB294 \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC560\uB2C8\uAC00 \uC0AC\uB9DD\uD558\uBA74, \uBD84\uB178\uD558\uC5EC \uCD5C\uB300 \uCCB4\uB825\uC744 300/500/800, \uACF5\uACA9\uB825\uC744 100%, \uACF5\uACA9 \uC18D\uB3C4\uB97C 200% \uC5BB\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uB2A5\uB825\uCE58\uB294 6\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: 4\uCD08 \uB3D9\uC548 550/650/800()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uBD84\uB178 \uC0C1\uD0DC\uAC00 \uB418\uBA74 \uC810\uCC28 \uAC10\uC18C\uD558\uB294 \uACF5\uACA9 \uC18D\uB3C4\uAC00 \uCD08\uAE30\uD654\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Tibbers_1794983122-T_Tibbers19_AbilityIcon.jpg", "archetype": "SELF_SHIELD_BUFF", "baseDamage": [300, 500, 800], "baseShieldOrHeal": [300, 500, 800], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1e3, 1800, 3240], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Tibbers_1794577819-tibbers.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Tibbers_1794577819-tibbers.jpg" }, { "apiName": "DA_Tristana19", "name": "\uD2B8\uB9AC\uC2A4\uD0C0\uB098", "cost": 2, "traits": ["\uC2A4\uD0C0 \uC81C\uC870\uAE30", "\uD558\uC774\uD37C\uD31D"], "stats": { "hp": 550, "mana": 70, "initialMana": 0, "armor": 30, "magicResist": 30, "damage": 45, "attackSpeed": 0.75, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD5E4\uB4DC\uBC45\uC5B4", "desc": "\uC8FC\uBCC0 \uC801 3\uBA85\uC5D0\uAC8C \uD3ED\uD0C4\uC744 \uB358\uC9C0\uACE0 \uD3ED\uBC1C\uC2DC\uCF1C \uAC01\uAC01 155/230/345()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB9C8\uC9C0\uB9C9 \uD3ED\uBC1C\uC740 \uB300\uC2E0 310/460/690()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Tristana_1794983140-T_Tristana19_E.jpg", "archetype": "AOE_BLAST", "baseDamage": [140, 210, 315], "baseShieldOrHeal": [140, 210, 315], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [550, 990, 1782], "adByStar": [45, 68, 101] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Tristana_1794577828-tristana.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Tristana_1794577828-tristana.jpg" }, { "apiName": "DA_TwistedFate19", "name": "\uD2B8\uC704\uC2A4\uD2F0\uB4DC \uD398\uC774\uD2B8", "cost": 5, "traits": ["\uD0F1\uACE0", "\uC7AC\uC8FC\uAFBC"], "stats": { "hp": 900, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 30, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC640\uC77C\uB4DC\uCE74\uB4DC \uCF54\uB974\uD0C0\uB3C4", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC804\uD22C \uC2DC\uC791 \uC2DC \uC0C1\uC810\uC5D0 \uC788\uB294 \uCC54\uD53C\uC5B8 \uC218\uB9CC\uD07C \uCE74\uB4DC\uB97C \uBF51\uC2B5\uB2C8\uB2E4. \uC774\uBC88 \uB77C\uC6B4\uB4DC\uC5D0 \uC0C1\uC810\uC774 \uC0C8\uB85C\uACE0\uCE68\uB418\uC5C8\uB2E4\uBA74 \uBF51\uC740 \uCE74\uB4DC\uC5D0 \uB530\uB77C \uC804\uB9AC\uD488\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4!\n\n\uAC19\uC740 \uCE74\uB4DC 1\uC7A5 \uB610\uB294 2\uC7A5: 1/1/100\uACE8\uB4DC\n\uAC19\uC740 \uCE74\uB4DC 3\uC7A5: \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\n\uAC19\uC740 \uCE74\uB4DC 4\uC7A5: \uC218\uC218\uAED8\uB07C \uC0C1\uC790\n\uAC19\uC740 \uCE74\uB4DC 5\uC7A5: \uB85C\uC584 \uC218\uC218\uAED8\uB07C \uC0C1\uC790!\n\n\uC0AC\uC6A9 \uC2DC: \uB2E4\uC74C \uAE30\uBCF8 \uACF5\uACA9 5\uD68C \uB3D9\uC548 \uACF5\uACA9 \uC18D\uB3C4\uB97C 100% \uC5BB\uACE0 \uAE30\uBCF8 \uACF5\uACA9\uC774 \uCE74\uB4DC\uB85C \uB300\uCCB4\uB418\uC5B4 \uB300\uC0C1\uC5D0\uAC8C 125/190/2000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C, \uC8FC\uBCC0 \uC801 2\uBA85\uC5D0\uAC8C 30/45/1000()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/TwistedFate_1794983145-T_TwistedFate19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [110, 165, 2e3], "baseShieldOrHeal": [110, 165, 2e3], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/TwistedFate_1794577833-twistedfate.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/TwistedFate_1794577833-twistedfate.jpg" }, { "apiName": "DA_Varus19", "name": "\uBC14\uB8E8\uC2A4", "cost": 1, "traits": ["\uC559\uCF54\uB974", "\uB77D"], "stats": { "hp": 500, "mana": 65, "initialMana": 30, "armor": 25, "magicResist": 25, "damage": 35, "attackSpeed": 0.7, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCC9C \uBC1C\uC758 \uD654\uC0B4", "desc": "\uD37C\uBD93\uB294 \uD654\uC0B4\uC744 \uBC1C\uC0AC\uD558\uC5EC \uB300\uC0C1\uC5D0\uAC8C 275/415/660()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC778\uC811\uD55C \uC801\uC5D0\uAC8C 138/208/330()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC801\uC911 \uC2DC 4\uCD08 \uB3D9\uC548 20% \uB454\uD654\uB97C \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uB454\uD654: \uACF5\uACA9 \uC18D\uB3C4 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Varus_1794983149-T_Varus19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [275, 415, 660], "baseShieldOrHeal": [275, 415, 660], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [500, 900, 1620], "adByStar": [35, 53, 79] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Varus_1794577842-varus.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Varus_1794577842-varus.jpg" }, { "apiName": "DA_Vayne19", "name": "\uBCA0\uC778", "cost": 4, "traits": ["\uB77D", "\uC7AC\uC8FC\uAFBC"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 62, "attackSpeed": 0.8, "range": 5, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC554\uD751\uC758 \uC2DC\uAC04", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD558\uAC70\uB098 \uACF5\uACA9\uB2F9\uD558\uBA74 \uAD6C\uB974\uBA70 2\uCD08 \uB3D9\uC548 \uB0B4\uAD6C\uB825\uC744 120%() \uC5BB\uC2B5\uB2C8\uB2E4. (\uC7AC\uC0AC\uC6A9 \uB300\uAE30\uC2DC\uAC04 4\uCD08)\n\n\uC0AC\uC6A9 \uC2DC: \uC545\uB9C8\uC758 \uD798\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uB2E4\uC74C \uAE30\uBCF8 \uACF5\uACA9 3\uD68C\uAC00 \uAC15\uD654\uB418\uC5B4 175/265/2400()\uC758 \uBB3C\uB9AC \uD53C\uD574+\uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 1.5%/2.5%/20%\uC5D0 \uD574\uB2F9\uD558\uB294 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Vayne_1794983154-T_Vayne19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [175, 265, 2400], "baseShieldOrHeal": [175, 265, 2400], "aoeRadius": 0, "damageType": "true", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [62, 93, 140] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Vayne_1794577846-vayne.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Vayne_1794577846-vayne.jpg" }, { "apiName": "DA_Vi19", "name": "\uBC14\uC774", "cost": 5, "traits": ["EDM", "\uC804\uC7C1\uAE30\uACC4"], "stats": { "hp": 1200, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 80, "attackSpeed": 0.9, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB9AC\uB4EC\uD0C0\uB294 \uC8FC\uBA39\uC9C8", "desc": "\uAC70\uB300 \uD640\uB85C\uADF8\uB7A8 \uC8FC\uBA39 2\uAC1C\uB97C \uC18C\uD658\uD569\uB2C8\uB2E4. 2\uCD08 \uB3D9\uC548 300/400/2500()\uC758 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uACE0 \uC8FC\uBCC0 \uC544\uAD70 2/2/10\uBA85\uC5D0\uAC8C 125/165/215()\uC758 \uBCF4\uD638\uB9C9\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uB300\uC0C1\uC744 5/5/40\uBC88 \uD6C4\uB824\uCCD0 \uAC01\uAC01 130/200/8000()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0, 2\uCE78 \uB0B4 \uB2E4\uB978 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 35/55/500()\uC758 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\nEDM \uC5C5\uADF8\uB808\uC774\uB4DC: \uD55C \uBC88 \uB354 \uD6C4\uB824\uCE58\uACE0 \uC774 \uC2A4\uD0AC\uB85C \uC785\uD78C \uD53C\uD574\uB7C9\uC758 15%\uB9CC\uD07C \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Vi_1794983159-T_Vi19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [300, 400, 2500], "baseShieldOrHeal": [300, 400, 2500], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1200, 2160, 3888], "adByStar": [80, 120, 180] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Vi_1794577853-vi.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Vi_1794577853-vi.jpg" }, { "apiName": "DA_Viego19", "name": "\uBE44\uC5D0\uACE0", "cost": 3, "traits": ["\uC548\uBB34\uAC00", "\uD39C\uD0C0\uD0AC", "\uD559\uC0B4\uC790"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 55, "magicResist": 55, "damage": 55, "attackSpeed": 0.8, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC120\uBC1C", "desc": "\uB300\uC0C1 \uC8FC\uBCC0\uC5D0 \uAC80 10\uAC1C\uB97C \uC18C\uD658\uD569\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uAC80\uC774 \uB300\uC0C1\uC744 \uAFF0\uB6AB\uC73C\uBA70 \uAC01\uAC01 29/45/70()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uCC98\uCE58 \uAD00\uC5EC 8\uD68C\uB9C8\uB2E4 \uC601\uAD6C\uD788 \uAC80 1\uAC1C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. (\uD604\uC7AC \uCC98\uCE58 \uAD00\uC5EC: )", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Viego_1794983163-T_Viego19_AbilityIcon.jpg", "archetype": "SUMMON", "baseDamage": [29, 45, 70], "baseShieldOrHeal": [29, 45, 70], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Viego_1794577867-viego.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Viego_1794577867-viego.jpg" }, { "apiName": "DA_Vladimir19", "name": "\uBE14\uB77C\uB514\uBBF8\uB974", "cost": 5, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "\uD074\uB798\uC2DD"], "stats": { "hp": 1150, "mana": 70, "initialMana": 0, "armor": 60, "magicResist": 60, "damage": 40, "attackSpeed": 0.75, "range": 2, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC624\uD398\uB77C\uC758 \uC720\uB839", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608\uC744 30%/30%/100% \uC5BB\uC2B5\uB2C8\uB2E4. \uD574\uB85C\uC6B4 \uD6A8\uACFC\uAC00 \uC801\uC6A9\uB41C \uC801\uC774 \uB9E4\uB8CC\uB428 \uC0C1\uD0DC\uAC00 \uB429\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 3\uBA85\uC5D0\uAC8C 110/165/1500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 3\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uC2DC\uD0B5\uB2C8\uB2E4.\n\n\uC2A4\uD0AC\uC744 5/5/1\uD68C \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uC804\uC7A5\uC5D0 \uC0F9\uB4E4\uB9AC\uC5D0\uB97C \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4. \uC0F9\uB4E4\uB9AC\uC5D0\uB294 \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 400/640/9999()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uD53C\uD574\uB7C9\uC740 \uC911\uC2EC\uC73C\uB85C\uBD80\uD130 1\uCE78 \uBA40\uC5B4\uC9C8 \uB54C\uB9C8\uB2E4 10% \uAC10\uC18C\uD569\uB2C8\uB2E4.\n\n\uD574\uB85C\uC6B4 \uD6A8\uACFC: \uD654\uC0C1, \uC0C1\uCC98, \uD30C\uC1C4, \uD30C\uC5F4, \uB9C8\uB098 \uAC15\uD0C8, \uC57D\uD654, \uB454\uD654, \uCDE8\uC57D", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Vladimir_1794983167-T_Vladimir19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [110, 165, 1500], "baseShieldOrHeal": [110, 165, 1500], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [1150, 2070, 3726], "adByStar": [40, 60, 90] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Vladimir_1794577873-vladimir.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Vladimir_1794577873-vladimir.jpg" }, { "apiName": "DA_Wukong19", "name": "\uC624\uACF5", "cost": 4, "traits": ["\uACE0\uD48D"], "stats": { "hp": 1350, "mana": 70, "initialMana": 40, "armor": 65, "magicResist": 65, "damage": 60, "attackSpeed": 0.65, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC218\uB9CE\uC740 \uC2E0\uD654 \uC18D \uC7AC\uC8FC\uAFBC\uC758 \uBB18\uC218", "desc": "508/694/2350()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0 \uC6D0\uD615 2\uCE78 \uBC94\uC704\uC5D0 \uBD84\uC2E0 6\uBA85\uC744 \uB0B4\uBCF4\uB0C5\uB2C8\uB2E4. \uBD84\uC2E0\uC740 \uBE60\uB974\uAC8C \uB418\uB3CC\uC544\uC635\uB2C8\uB2E4. \uBD84\uC2E0\uC740 \uAD00\uD1B5\uD55C \uC801\uC758 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 5 \uD6D4\uCE58\uACE0 30/45/2500()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uBD84\uC2E0\uC774 \uB3CC\uC544\uC624\uBA74 \uC624\uACF5\uC774 \uD6D4\uCE5C \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Wukong_1794983172-T_Wukong19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [508, 694, 2350], "baseShieldOrHeal": [508, 694, 2350], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1350, 2430, 4374], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Wukong_1794577885-wukong.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Wukong_1794577885-wukong.jpg" }, { "apiName": "DA_Xayah19", "name": "\uC790\uC57C", "cost": 4, "traits": ["\uACE0\uD48D", "\uC2A4\uD0C0 \uC81C\uC870\uAE30"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 55, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uBC14\uB78C\uC5D0 \uB0A0\uB9AC\uB294 \uB098\uBB47\uC78E\uCC98\uB7FC \uBE44\uC0C1\uD558\uB294 \uAE43\uD138", "desc": "\uAE43\uD138 30/30/60\uAC1C\uB97C \uC18C\uD658\uD574 \uB300\uC0C1\uC744 \uD0C0\uACA9\uD569\uB2C8\uB2E4. \uAC01 \uAE43\uD138\uC740 26/40/166()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uBC29\uC5B4\uB825\uC744 1 \uAC10\uC18C\uC2DC\uD0B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Xayah_1794983177-T_Xayah19_SpellIcon.jpg", "archetype": "SUMMON", "baseDamage": [30, 30, 60], "baseShieldOrHeal": [30, 30, 60], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [55, 83, 124] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Xayah_1794577893-xayah.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Xayah_1794577893-xayah.jpg" }, { "apiName": "DA_Yasuo19", "name": "\uC57C\uC2A4\uC624", "cost": 4, "traits": ["\uD559\uC0B4\uC790", "True Damage"], "stats": { "hp": 1100, "mana": 70, "initialMana": 0, "armor": 65, "magicResist": 65, "damage": 60, "attackSpeed": 0.85, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCD5C\uD6C4\uC758 \uC228\uACB0", "desc": "\uB3CC\uC9C4\uD558\uBA70 \uC804\uBC29\uC744 \uCC14\uB7EC \uC77C\uC9C1\uC120\uC0C1\uC758 \uC801\uC5D0\uAC8C 180/270/1400()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC2A4\uD0AC\uC744 3\uD68C \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uB300\uC0C1\uC744 \uACF5\uC911\uC5D0 \uB744\uC6B0\uACE0 400/600/2500()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uC774\uD6C4 \uB300\uC0C1\uC744 \uB0B4\uB9AC\uCCD0 1/1/2\uCE78 \uB0B4 \uC801\uC5D0\uAC8C 210/315/2200()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Yasuo_1794983186-T_Yasuo19_SpellIcon.jpg", "archetype": "DASH_STRIKE", "baseDamage": [180, 270, 1400], "baseShieldOrHeal": [180, 270, 1400], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [1100, 1980, 3564], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Yasuo_1794577899-yasuo.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Yasuo_1794577899-yasuo.jpg" }, { "apiName": "DA_Yone19", "name": "\uC694\uB124", "cost": 4, "traits": ["HEARTSTEEL", "\uD559\uC0B4\uC790"], "stats": { "hp": 1150, "mana": 70, "initialMana": 0, "armor": 70, "magicResist": 70, "damage": 58, "attackSpeed": 0.85, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC591\uBA74", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uC774 \uC2A4\uD0AC\uC740 \uACF5\uACA9\uB825 \uB610\uB294 \uC8FC\uBB38\uB825 \uC911 \uB354 \uB192\uC740 \uB2A5\uB825\uCE58\uC5D0 \uB530\uB77C \uBCC0\uD654\uD569\uB2C8\uB2E4. \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 58/87/131()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uB300\uC0C1 \uBC0F \uC8FC\uBCC0 \uC801 \uCD5C\uB300 2\uBA85\uC744 \uBE60\uB974\uAC8C 10/10/30\uD68C \uD0C0\uACA9\uD574 \uAC01\uAC01 42/63/350()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uACF5\uACA9 \uD6C4 \uB300\uC0C1\uC5D0\uAC8C \uAC70\uB300\uD55C \uCC38\uACA9\uC744 \uB0A0\uB824 235/350/1500()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\nHEARTSTEEL \uC5C5\uADF8\uB808\uC774\uB4DC: \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC 2\uD68C \uB354 \uD0C0\uACA9\uD558\uACE0 \uBC29\uC5B4\uB825 30% \uBB34\uC2DC", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Yone_1794983190-T_Yone19_SpellIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [58, 87, 131], "baseShieldOrHeal": [58, 87, 131], "aoeRadius": 2, "damageType": "physical", "variables": { "hpByStar": [1150, 2070, 3726], "adByStar": [58, 87, 131] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Yone_1794577909-yone.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Yone_1794577909-yone.jpg" }, { "apiName": "DA_Yorick19", "name": "\uC694\uB9AD", "cost": 4, "traits": ["\uC804\uC7C1\uAE30\uACC4", "\uD39C\uD0C0\uD0AC"], "stats": { "hp": 1300, "mana": 70, "initialMana": 50, "armor": 60, "magicResist": 60, "damage": 65, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uC8FD\uC74C\uC758 \uCDA4", "desc": "\uC7A5\uC5C4\uD55C \uB3C5\uC8FC\uB97C \uC5F0\uC8FC\uD574 579/752/1837()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uACE0, \uC801\uC5D0\uAC8C \uB9E4\uCD08 25/40/1250()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uB294 2\uCE78 \uAD6C\uC5ED\uC744 \uC0DD\uC131\uD569\uB2C8\uB2E4. \uB9C8\uC9C0\uB9C9 \uC74C\uC740 \uBC94\uC704 \uB0B4 \uC801\uC5D0\uAC8C 100/150/2400()\uC758 \uD53C\uD574\uB97C \uC785\uD788\uACE0 4\uCD08 \uB3D9\uC548 20% \uB454\uD654\uB97C \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uB454\uD654: \uACF5\uACA9 \uC18D\uB3C4 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Yorick_1794983209-T_Yorick19_R.jpg", "archetype": "ALLY_HEAL", "baseDamage": [579, 752, 2337], "baseShieldOrHeal": [579, 752, 2337], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [65, 98, 146] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Yorick_1794577913-yorick.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Yorick_1794577913-yorick.jpg" }, { "apiName": "DA_Yunara19", "name": "\uC720\uB098\uB77C", "cost": 1, "traits": ["Ionic Spark", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 500, "mana": 70, "initialMana": 50, "armor": 25, "magicResist": 25, "damage": 50, "attackSpeed": 0.7, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uCCAD\uCD98\uC758 \uC601\uD63C \uB2E8\uB828", "desc": "\uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0, \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCD94\uAC00 \uAD6C\uCCB4\uB97C \uBC1C\uC0AC\uD574 17/26/40()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Yunara_1794983213-T_Yunara19_SpellIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [200, 300, 480], "baseShieldOrHeal": [250, 375, 600], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [500, 900, 1620], "adByStar": [50, 75, 113] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Yunara_1794577939-yunara.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Yunara_1794577939-yunara.jpg" }, { "apiName": "DA_Yuumi19", "name": "\uC720\uBBF8", "cost": 4, "traits": ["\uC559\uCF54\uB974", "\uC77C\uB958 \uBE44\uD2B8"], "stats": { "hp": 850, "mana": 70, "initialMana": 0, "armor": 40, "magicResist": 40, "damage": 30, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB808\uCF54\uB4DC\uB97C \uC62C\uB824 \uBD10 (\uBA38\uB9AC \uC704\uC5D0)", "desc": "\uD68C\uC804\uD558\uB294 \uB514\uC2A4\uD06C\uB97C \uB358\uC838 200/300/1500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uB300\uC0C1\uC758 \uBA38\uB9AC \uC704\uC5D0 \uB514\uC2A4\uD06C\uAC00 \uB204\uC801\uB418\uC5B4 \uB9E4\uCD08 \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 1 \uAC10\uC18C\uC2DC\uD0B5\uB2C8\uB2E4.\n\n\uB514\uC2A4\uD06C\uAC00 4\uAC1C \uACB9\uCE58\uBA74 \uB514\uC2A4\uD06C \uB354\uBBF8\uAC00 \uBB34\uB108\uC9C0\uBA70 \uB300\uC0C1\uC5D0\uAC8C \uB204\uC801\uB41C \uB514\uC2A4\uD06C \uCD1D\uD53C\uD574\uB7C9\uC758 45%\uB9CC\uD07C \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC8FC\uBCC0 \uC801 4\uBA85\uC5D0\uAC8C 45%\uC758 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD799\uB2C8\uB2E4.\n\n\uB514\uC2A4\uD06C\uB97C \uAC00\uC9C4 \uC801\uC774 \uC0AC\uB9DD\uD558\uBA74 \uB2E4\uB978 \uC801\uC5D0\uAC8C \uB514\uC2A4\uD06C\uAC00 \uC774\uC804\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Yuumi_1794983218-T_Yuumi19_AbilityIcon.jpg", "archetype": "AOE_BLAST", "baseDamage": [195, 295, 1500], "baseShieldOrHeal": [195, 295, 1500], "aoeRadius": 2, "damageType": "magic", "variables": { "hpByStar": [850, 1530, 2754], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Yuumi_1794577943-yuumi.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Yuumi_1794577943-yuumi.jpg" }, { "apiName": "DA_Zac19", "name": "\uC790\uD06C", "cost": 4, "traits": ["\uBE44\uCE58 \uD31D", "\uC804\uC7C1\uAE30\uACC4"], "stats": { "hp": 1300, "mana": 70, "initialMana": 60, "armor": 60, "magicResist": 60, "damage": 65, "attackSpeed": 0.6, "range": 1, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uB300\uD3EC\uC54C!", "desc": "2/2/1\uCD08 \uB3D9\uC548 \uD798\uC744 \uBAA8\uC544 \uB0B4\uAD6C\uB825\uC744 15%/15%/50% \uC5BB\uACE0 631/806/2005()\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uB300\uC0C1\uC5D0\uAC8C \uB3C4\uC57D\uD574 \uCDA9\uB3CC\uD558\uBA70 \uC778\uC811\uD55C \uC801\uC5D0\uAC8C 250/375/3500()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC7A0\uC2DC \uACF5\uC911\uC5D0 \uB744\uC6C1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Zac_1794983224-T_Zac19_AbilityIcon.jpg", "archetype": "ALLY_HEAL", "baseDamage": [631, 806, 3005], "baseShieldOrHeal": [631, 806, 3005], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [1300, 2340, 4212], "adByStar": [65, 98, 146] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Zac_1794577947-zac.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Zac_1794577947-zac.jpg" }, { "apiName": "DA_Zeri19", "name": "\uC81C\uB9AC", "cost": 5, "traits": ["\uACE0\uC2A4\uC871", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 900, "mana": 70, "initialMana": 0, "armor": 45, "magicResist": 45, "damage": 60, "attackSpeed": 0.8, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD55C\uBC24\uC758 \uB808\uC774\uC800", "desc": "\uC804\uC7A5\uC744 \uBE60\uB974\uAC8C \uC9C8\uC8FC\uD558\uBA70 \uD604\uC7AC \uB300\uC0C1\uC5D0\uAC8C \uB808\uC774\uC800 6\uAC1C\uB97C \uC870\uC900\uD569\uB2C8\uB2E4. \uB808\uC774\uC800\uB97C \uBE60\uB974\uAC8C \uC5F0\uC0AC\uD574 \uC801\uC911\uD55C \uC801\uC5D0\uAC8C \uAC01\uAC01 155/235/1500()\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uBC29\uC5B4\uB825\uC758 35%\uB97C \uBB34\uC2DC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Zeri_1794983230-T_Zeri19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [155, 235, 1500], "baseShieldOrHeal": [155, 235, 1500], "aoeRadius": 0, "damageType": "physical", "variables": { "hpByStar": [900, 1620, 2916], "adByStar": [60, 90, 135] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Zeri_1794577951-zeri.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Zeri_1794577951-zeri.jpg" }, { "apiName": "DA_Ziggs19", "name": "\uC9C1\uC2A4", "cost": 1, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "\uD558\uC774\uD37C\uD31D", "\uC2E0\uC18D\uD0C0\uACA9\uB300"], "stats": { "hp": 500, "mana": 70, "initialMana": 0, "armor": 25, "magicResist": 25, "damage": 10, "attackSpeed": 0.7, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uAE00\u31391\uD130\uBC24", "desc": "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uAE30\uBCF8 \uACF5\uACA9 \uC2DC 33/50/75()\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.\n\n\uC0AC\uC6A9 \uC2DC: \uB300\uC0C1\uC5D0\uAC8C \uD3ED\uD0C4\uC744 \uB358\uC838 155/235/355()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC778\uC811\uD55C \uC801\uC5D0\uAC8C 70/105/160()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Ziggs_1794983256-T_Ziggs19_E.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [37, 56, 84], "baseShieldOrHeal": [37, 56, 84], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [500, 900, 1620], "adByStar": [10, 15, 23] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Ziggs_1794577956-ziggs.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Ziggs_1794577956-ziggs.jpg" }, { "apiName": "DA_Zoe19", "name": "\uC870\uC774", "cost": 1, "traits": ["\uBE44\uC804 \uB9C8\uBC95\uC0AC", "\uBE44\uCE58 \uD31D"], "stats": { "hp": 500, "mana": 70, "initialMana": 15, "armor": 25, "magicResist": 25, "damage": 30, "attackSpeed": 0.7, "range": 4, "critChance": 0.25, "critMultiplier": 1.4 }, "ability": { "name": "\uD1B5\uD1B5\uBCFC", "desc": "\uB4A4\uCABD\uC73C\uB85C \uD1B5\uD1B5\uBCFC\uC744 \uB0A0\uB838\uB2E4\uAC00 \uAC00\uC7A5 \uBA40\uB9AC \uC788\uB294 \uC801\uC744 \uD5A5\uD574 \uADA4\uB3C4\uB97C \uC804\uD658\uD574 \uCC98\uC74C \uC801\uC911\uD558\uB294 \uC801\uC5D0\uAC8C 470/705/1200()\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. \uB300\uC0C1\uC774 \uC0AC\uB9DD\uD558\uBA74 \uD1B5\uD1B5\uBCFC\uC774 \uD295\uACA8 \uB2E4\uC74C\uC73C\uB85C \uC801\uC911\uD558\uB294 \uC801\uC5D0\uAC8C \uCD08\uACFC \uD53C\uD574\uB7C9\uB9CC\uD07C \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/champion-skills/Zoe_1794983261-T_Zoe19_AbilityIcon.jpg", "archetype": "SINGLE_NUKE", "baseDamage": [470, 705, 1200], "baseShieldOrHeal": [470, 705, 1200], "aoeRadius": 0, "damageType": "magic", "variables": { "hpByStar": [500, 900, 1620], "adByStar": [30, 45, 68] } }, "iconUrl": "https://cdn.lolchess.gg/upload/images/champions/Zoe_1794577959-zoe.jpg", "splashUrl": "https://cdn.lolchess.gg/upload/images/champions/Zoe_1794577959-zoe.jpg" }], "traits": [{ "apiName": "DA_MissFortune19_UniqueTrait", "name": "8\uBE44\uD2B8", "desc": "\uC544\uAD70\uC774 \uC785\uD788\uB294 \uD53C\uD574\uB7C9\uC73C\uB85C \uC810\uC218\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uBBF8\uC2A4 \uD3EC\uCE08\uC758 \uD53C\uD574\uB7C9\uC740 \uC138 \uBC30\uB85C \uACC4\uC0B0\uB429\uB2C8\uB2E4. \uACE0\uB4DD\uC810\uC744 \uACBD\uC2E0\uD558\uBA74 \uBCF4\uC0C1\uC744 \uBC1B\uC2B5\uB2C8\uB2E4.\n\n\uD604\uC7AC \uC810\uC218: ?\n\n\uACE0\uB4DD\uC810:\n50000\n80000\n125000\n175000\n275000\n500000\n700000\n1000000", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/8Bit_white_1794575997-8-bit-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Arcanist19", "name": "\uBE44\uC804 \uB9C8\uBC95\uC0AC", "desc": "\uC544\uAD70\uC774 \uC8FC\uBB38\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 \uB354 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Arcanist_white_1794576718-arcanist-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "12% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 25% %i:scaleAP%", "4": "18% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 50% %i:scaleAP%", "6": "35% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 80% %i:scaleAP%" } }, { "minUnits": 4, "maxUnits": 5, "style": 2, "variables": { "2": "12% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 25% %i:scaleAP%", "4": "18% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 50% %i:scaleAP%", "6": "35% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 80% %i:scaleAP%" } }, { "minUnits": 6, "maxUnits": 99, "style": 3, "variables": { "2": "12% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 25% %i:scaleAP%", "4": "18% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 50% %i:scaleAP%", "6": "35% %i:scaleAP%, \uBE44\uC804 \uB9C8\uBC95\uC0AC\uB294 80% %i:scaleAP%" } }] }, { "apiName": "DA_OceanSong19", "name": "\uBE44\uCE58 \uD31D", "desc": "\uC778\uC811\uD55C \uC544\uAD70\uC744 \uAC15\uD654\uD558\uB294 \uBC30\uCE58\uD560 \uC218 \uC788\uB294 \uC545\uAE30\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC15\uD654\uB41C \uC544\uAD70\uC740 3\uCD08\uB9C8\uB2E4 2%\uC758 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.\n\n\uAC15\uD654\uB41C \uBE44\uCE58 \uD31D \uCC54\uD53C\uC5B8\uC740 \uACF5\uACA9 \uC18D\uB3C4\uB97C \uC5BB\uACE0 \uCD94\uAC00\uB85C 3\uCD08\uB9C8\uB2E4 \uB9C8\uB098\uB97C \uD68C\uBCF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/BeachPop_white_1794576012-beachpop-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 4, "style": 1, "variables": { "3": "\uC545\uAE30 1\uAC1C, 25% %i:scaleAS%, 5 %i:Mana%", "5": "\uC545\uAE30 2\uAC1C, 45% %i:scaleAS%, 9 %i:Mana%", "7": "\uB610\uD55C 10\uCD08\uB9C8\uB2E4 \uBC14\uB2F7\uBC14\uB78C\uC774 \uBE44\uCE58 \uD31D \uCC54\uD53C\uC5B8\uC758 \uCCB4\uB825\uC744 20% %i:scaleHealth%\uB9CC\uD07C \uD68C\uBCF5\uD558\uACE0 30 %i:Mana% \uBD80\uC5EC" } }, { "minUnits": 5, "maxUnits": 6, "style": 2, "variables": { "3": "\uC545\uAE30 1\uAC1C, 25% %i:scaleAS%, 5 %i:Mana%", "5": "\uC545\uAE30 2\uAC1C, 45% %i:scaleAS%, 9 %i:Mana%", "7": "\uB610\uD55C 10\uCD08\uB9C8\uB2E4 \uBC14\uB2F7\uBC14\uB78C\uC774 \uBE44\uCE58 \uD31D \uCC54\uD53C\uC5B8\uC758 \uCCB4\uB825\uC744 20% %i:scaleHealth%\uB9CC\uD07C \uD68C\uBCF5\uD558\uACE0 30 %i:Mana% \uBD80\uC5EC" } }, { "minUnits": 7, "maxUnits": 99, "style": 3, "variables": { "3": "\uC545\uAE30 1\uAC1C, 25% %i:scaleAS%, 5 %i:Mana%", "5": "\uC545\uAE30 2\uAC1C, 45% %i:scaleAS%, 9 %i:Mana%", "7": "\uB610\uD55C 10\uCD08\uB9C8\uB2E4 \uBC14\uB2F7\uBC14\uB78C\uC774 \uBE44\uCE58 \uD31D \uCC54\uD53C\uC5B8\uC758 \uCCB4\uB825\uC744 20% %i:scaleHealth%\uB9CC\uD07C \uD68C\uBCF5\uD558\uACE0 30 %i:Mana% \uBD80\uC5EC" } }] }, { "apiName": "DA_Rell19_UniqueTrait", "name": "\uBE44\uD2B8\uC758 \uB300\uAC00", "desc": "\uCCB4\uB825\uC774 50%\uC77C \uB54C \uB810\uC774 \uB9D0\uC5D0 \uC62C\uB77C\uD0C0 1.5\uCD08\uC5D0 \uAC78\uCCD0 \uC804\uCCB4 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.\n\n\uB9D0\uC5D0 \uC62C\uB77C\uD0C4 \uB3D9\uC548 \uCD5C\uB300 \uB9C8\uB098\uAC00 45 \uAC10\uC18C\uD558\uACE0, \uAE30\uBCF8 \uACF5\uACA9 3\uD68C\uB9C8\uB2E4 \uC77C\uC9C1\uC120\uC0C1\uC5D0 \uC804\uCCB4 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC758 70/105/500%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/BeatMaster_white_1794576023-beatmaster-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Bodyguard19", "name": "\uACBD\uD638\uB300", "desc": "\uACBD\uD638\uB300\uAC00 1\uBA85 \uC774\uC0C1 \uC0DD\uC874\uD558\uB294 \uB3D9\uC548, \uC544\uAD70\uC774 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 15 \uC5BB\uC2B5\uB2C8\uB2E4. \uACBD\uD638\uB300\uB294 \uB2A5\uB825\uCE58\uB97C \uB354 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Bodyguard_white_1794576727-bodyguard-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "22 %i:scaleArmor%%i:scaleMR%", "4": "55 %i:scaleArmor%%i:scaleMR%", "6": "105 %i:scaleArmor%%i:scaleMR%" } }, { "minUnits": 4, "maxUnits": 5, "style": 2, "variables": { "2": "22 %i:scaleArmor%%i:scaleMR%", "4": "55 %i:scaleArmor%%i:scaleMR%", "6": "105 %i:scaleArmor%%i:scaleMR%" } }, { "minUnits": 6, "maxUnits": 99, "style": 3, "variables": { "2": "22 %i:scaleArmor%%i:scaleMR%", "4": "55 %i:scaleArmor%%i:scaleMR%", "6": "105 %i:scaleArmor%%i:scaleMR%" } }] }, { "apiName": "DA_Rakan19_UniqueTrait", "name": "\uBCF4\uC774 \uBC34\uB4DC", "desc": "\uB77C\uCE78\uC740 \uC804\uC7A5\uC5D0 \uB193\uC744 \uC218 \uC788\uB294 \uBD84\uC2E0 2\uBA85\uACFC \uD568\uAED8 \uB4F1\uC7A5\uD569\uB2C8\uB2E4. \uBD84\uC2E0\uC740 \uB77C\uCE78 \uCD5C\uB300 \uCCB4\uB825\uC758 50%\uB97C \uC9C0\uB2C8\uACE0 30%\uC758 \uD53C\uD574\uB97C \uC785\uD788\uBA70 \uB77C\uCE78\uC774 \uC7A5\uCC29\uD55C \uC644\uC131 \uC544\uC774\uD15C, \uCC2C\uB780\uD55C \uC544\uC774\uD15C, \uC0C1\uC9D5\uC744 \uBCF5\uC81C\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/BoyBand_white_1794576033-boyband-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Choreographer19", "name": "\uC548\uBB34\uAC00", "desc": "\uC804\uBC29 \uAC00\uB85C 2\uC5F4\uC5D0\uC11C \uC2DC\uC791\uD558\uB294 \uC544\uAD70\uC774 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uB2E4\uB978 \uBAA8\uB4E0 \uC544\uAD70\uC740 \uD53C\uD574 \uC99D\uD3ED\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC548\uBB34\uAC00\uB294 \uB2A5\uB825\uCE58\uB97C \uB450 \uBC30\uB85C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Choreographer_white_1794576736-choreographer-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "150\uC758 \uBCF4\uD638\uB9C9, 6% %i:scaleDA%", "3": "225\uC758 \uBCF4\uD638\uB9C9, 9% %i:scaleDA%", "4": "375\uC758 \uBCF4\uD638\uB9C9, 13% %i:scaleDA%", "5": "550\uC758 \uBCF4\uD638\uB9C9, 18% %i:scaleDA%" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "150\uC758 \uBCF4\uD638\uB9C9, 6% %i:scaleDA%", "3": "225\uC758 \uBCF4\uD638\uB9C9, 9% %i:scaleDA%", "4": "375\uC758 \uBCF4\uD638\uB9C9, 13% %i:scaleDA%", "5": "550\uC758 \uBCF4\uD638\uB9C9, 18% %i:scaleDA%" } }, { "minUnits": 4, "maxUnits": 4, "style": 2, "variables": { "2": "150\uC758 \uBCF4\uD638\uB9C9, 6% %i:scaleDA%", "3": "225\uC758 \uBCF4\uD638\uB9C9, 9% %i:scaleDA%", "4": "375\uC758 \uBCF4\uD638\uB9C9, 13% %i:scaleDA%", "5": "550\uC758 \uBCF4\uD638\uB9C9, 18% %i:scaleDA%" } }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": { "2": "150\uC758 \uBCF4\uD638\uB9C9, 6% %i:scaleDA%", "3": "225\uC758 \uBCF4\uD638\uB9C9, 9% %i:scaleDA%", "4": "375\uC758 \uBCF4\uD638\uB9C9, 13% %i:scaleDA%", "5": "550\uC758 \uBCF4\uD638\uB9C9, 18% %i:scaleDA%" } }] }, { "apiName": "DA_Virtuosos19", "name": "\uD074\uB798\uC2DD", "desc": "\uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC740 \uACE0\uC720\uD55C \uBC29\uC2DD\uC73C\uB85C \uC801\uC744 \uB9E4\uB8CC\uC2DC\uD0B5\uB2C8\uB2E4. \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC774 \uD53C\uD574 \uC99D\uD3ED\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC218\uCE58\uB294 \uC801\uC774 \uB9E4\uB8CC\uB41C 6\uCD08\uB9C8\uB2E4 1% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Classical_white_1794576049-classical-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "8% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uC801\uC774 \uC785\uD788\uB294 \uD53C\uD574\uB7C9 10% \uAC10\uC18C", "4": "20% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uC720\uB2DB \uC0AC\uB9DD \uC2DC \uC7A5\uBBF8\uB97C \uB358\uC838 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8 \uCCB4\uB825 8% %i:scaleHealth% \uD68C\uBCF5", "6": "38% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uB300\uC0C1 \uC0AC\uB9DD \uC2DC 15% \uD655\uB960\uB85C \uC544\uAD70 \uB300\uAE30\uC11D \uD569\uB958" } }, { "minUnits": 4, "maxUnits": 5, "style": 2, "variables": { "2": "8% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uC801\uC774 \uC785\uD788\uB294 \uD53C\uD574\uB7C9 10% \uAC10\uC18C", "4": "20% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uC720\uB2DB \uC0AC\uB9DD \uC2DC \uC7A5\uBBF8\uB97C \uB358\uC838 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8 \uCCB4\uB825 8% %i:scaleHealth% \uD68C\uBCF5", "6": "38% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uB300\uC0C1 \uC0AC\uB9DD \uC2DC 15% \uD655\uB960\uB85C \uC544\uAD70 \uB300\uAE30\uC11D \uD569\uB958" } }, { "minUnits": 6, "maxUnits": 99, "style": 3, "variables": { "2": "8% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uC801\uC774 \uC785\uD788\uB294 \uD53C\uD574\uB7C9 10% \uAC10\uC18C", "4": "20% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uC720\uB2DB \uC0AC\uB9DD \uC2DC \uC7A5\uBBF8\uB97C \uB358\uC838 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8 \uCCB4\uB825 8% %i:scaleHealth% \uD68C\uBCF5", "6": "38% %i:scaleDA%, \uB9E4\uB8CC\uB41C \uB300\uC0C1 \uC0AC\uB9DD \uC2DC 15% \uD655\uB960\uB85C \uC544\uAD70 \uB300\uAE30\uC11D \uD569\uB958" } }] }, { "apiName": "DA_Collab19", "name": "\uCF5C\uB77C\uBCF4", "desc": "\uCF5C\uB77C\uBCF4 \uCC54\uD53C\uC5B8\uC740 \uD53C\uD574\uB97C 8\uD68C \uBC1B\uAC70\uB098 \uC785\uD78C \uD6C4 \uC601\uAC10 \uC0C1\uD0DC\uAC00 \uB418\uC5B4 \uACF5\uACA9\uB825\uACFC \uC8FC\uBB38\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC911 \uC601\uAC10 \uB3CC\uC785 7\uD68C\uB9C8\uB2E4 \uCF5C\uB77C\uBCF4 \uCC54\uD53C\uC5B8 \uBCF5\uC0AC\uBCF8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. (?/7)\n\n\uAC8C\uC784\uB9C8\uB2E4 \uB2E4\uB978 \uCC54\uD53C\uC5B8 \uBB34\uB9AC\uAC00 \uCF5C\uB77C\uBCF4 \uD2B9\uC131\uC744 \uC5BB\uC2B5\uB2C8\uB2E4!", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Collab_white_1794576746-collab-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 4, "style": 1, "variables": { "3": "12% %i:scaleAD%%i:scaleAP%", "5": "25% %i:scaleAD%%i:scaleAP%" } }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": { "3": "12% %i:scaleAD%%i:scaleAP%", "5": "25% %i:scaleAD%%i:scaleAP%" } }] }, { "apiName": "DA_Malzahar19_UniqueTrait", "name": "\uC791\uACE1\uAC00", "desc": "\uC2E0\uBE44\uB85C\uC6B4 \uC545\uAE30\uAC00 \uC0C1\uC810\uC5D0 \uB4F1\uC7A5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC545\uAE30\uB294 \uB4F1\uAE09\uBCC4\uB85C \uD558\uB098\uC529 \uC874\uC7AC\uD569\uB2C8\uB2E4.\n\n\uBCF4\uC720\uD55C \uC545\uAE30 \uD558\uB098\uB2F9 \uC544\uAD70\uC774 \uC8FC\uBB38\uB825\uC744 3% \uC5BB\uC2B5\uB2C8\uB2E4. \uB9D0\uC790\uD558\uB294 \uB450 \uBC30\uB85C \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uB9D0\uC790\uD558\uAC00 60000\uC758 \uD53C\uD574\uB97C \uC785\uD614\uC73C\uBA70 \uC545\uAE30 5\uAC1C\uB97C \uBAA8\uB450 \uBCF4\uC720\uD55C \uACBD\uC6B0, \uB9D0\uC790\uD558\uAC00 \uAC78\uC791\uC744 \uC791\uACE1\uD558\uACE0 \uB0B4\uC154 \uB0A8\uC791\uC744 \uD574\uAE08\uD569\uB2C8\uB2E4.\n\n\uC545\uAE30 ?/5\uAC1C \uC218\uC9D1\n\n\uD300 \uCD94\uAC00 \uD6A8\uACFC: ?% \n\uC785\uD78C \uD53C\uD574\uB7C9: ?", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Composer_white_1794576059-composer-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Alistar19_UniqueTrait", "name": "\uCEE8\uD2B8\uB9AC", "desc": "\uC804\uD22C \uC2DC\uC791: \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC54C\uB9AC\uC2A4\uD0C0\uC758 \uCD94\uAC00 \uCCB4\uB825\uC774 450 \uC774\uC0C1\uC77C \uACBD\uC6B0 \uC54C\uB9AC\uC2A4\uD0C0\uAC00 \uB0B4\uAD6C\uB825\uC744 15% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uD604\uC7AC: ? \uCD94\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Country_white_1794576066-country-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Nunu19_UniqueTrait", "name": "\uB514\uC2A4\uCF54", "desc": "\uC544\uAD70\uC774 \uB9E4\uCD08 \uCD5C\uB300 \uCCB4\uB825\uC758 0.8%\uB9CC\uD07C \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.\n\n\uC2A4\uD0AC\uC744 5\uD68C \uC0AC\uC6A9\uD558\uBA74 \uB514\uC2A4\uCF54 \uC5F4\uD48D\uC5D0 \uB3CC\uC785\uD574 \uC544\uAD70\uC5D0\uAC8C \uACF5\uACA9 \uC18D\uB3C4\uB97C 125% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Disco_white_1794576077-disco-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_EDM19", "name": "EDM", "desc": "", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/EDM_white_1794576093-edm-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 99, "style": 3, "variables": { "2": "EDM \uC2A4\uD0AC\uC774 \uB354 \uC138\uC9C0\uACE0, \uB098\uC544\uC9C0\uACE0, \uBE68\uB77C\uC9C0\uACE0, \uAC15\uD574\uC9D0" } }] }, { "apiName": "DA_Amumu19_UniqueTrait", "name": "\uC774\uBAA8\uCF54\uC5B4", "desc": "\uC804\uD22C \uC2DC\uC791 \uC2DC \uC778\uC811\uD55C \uC544\uAD70\uC774 \uC5C6\uC744 \uACBD\uC6B0 \uC544\uBB34\uBB34\uAC00 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 25/40/55 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Emo_white_1794576104-emo-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Encore19", "name": "\uC559\uCF54\uB974", "desc": "\uC559\uCF54\uB974 \uCC54\uD53C\uC5B8\uC774 \uC790\uC2E0\uC758 \uC2A4\uD0AC\uB85C \uD22C\uC0AC\uCCB4\uB97C \uBC1C\uC0AC\uD558\uBA74 \uAC10\uC18C\uB41C \uD6A8\uACFC\uB85C \uD22C\uC0AC\uCCB4\uB97C 1\uAC1C \uB354 \uBC1C\uC0AC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Encore_white_1794576759-encore-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "25% \uD6A8\uC728", "4": "50% \uD6A8\uC728" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "25% \uD6A8\uC728", "4": "50% \uD6A8\uC728" } }] }, { "apiName": "DA_Akali_TrueDamage19_UniqueTrait", "name": "\uD504\uB9AC\uC2A4\uD0C0\uC77C", "desc": "\uC544\uCE7C\uB9AC\uB294 True Damage \uB808\uCF54\uB4DC \uBA74\uC5D0 \uB530\uB77C \uC11C\uB85C \uB2E4\uB978 \uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. A\uBA74\uC5D0\uC11C\uB294 \uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. B\uBA74\uC5D0\uC11C\uB294 \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825\uC744 \uD68C\uBCF5\uC2DC\uD0B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Freestyle_white_1794576112-freestyle-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Frontman19", "name": "\uD504\uB860\uD2B8\uB9E8", "desc": "\uC544\uAD70\uC774 \uCCB4\uB825\uC744 100 \uC5BB\uC2B5\uB2C8\uB2E4. \uD504\uB860\uD2B8\uB9E8\uC740 \uB354 \uC5BB\uC73C\uBA70, \uC2A4\uD0AC\uC744 \uCC98\uC74C \uC0AC\uC6A9\uD55C \uD6C4 \uC218\uCE58\uAC00 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Frontman_white_1794577153-frontman-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "15% %i:scaleHealth%, 25% %i:scaleHealth%\uB85C \uC99D\uAC00", "4": "22% %i:scaleHealth%, 40% %i:scaleHealth%\uB85C \uC99D\uAC00", "6": "35% %i:scaleHealth%, 60% %i:scaleHealth%\uB85C \uC99D\uAC00" } }, { "minUnits": 4, "maxUnits": 5, "style": 2, "variables": { "2": "15% %i:scaleHealth%, 25% %i:scaleHealth%\uB85C \uC99D\uAC00", "4": "22% %i:scaleHealth%, 40% %i:scaleHealth%\uB85C \uC99D\uAC00", "6": "35% %i:scaleHealth%, 60% %i:scaleHealth%\uB85C \uC99D\uAC00" } }, { "minUnits": 6, "maxUnits": 99, "style": 3, "variables": { "2": "15% %i:scaleHealth%, 25% %i:scaleHealth%\uB85C \uC99D\uAC00", "4": "22% %i:scaleHealth%, 40% %i:scaleHealth%\uB85C \uC99D\uAC00", "6": "35% %i:scaleHealth%, 60% %i:scaleHealth%\uB85C \uC99D\uAC00" } }] }, { "apiName": "DA_Zeri19_UniqueTrait", "name": "\uACE0\uC2A4\uC871", "desc": "\uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC81C\uB9AC\uAC00 \uC804\uD22C\uB9C8\uB2E4 \uCC98\uC74C \uC801\uC5D0\uAC8C \uD53C\uD574\uB97C \uC785\uD790 \uB54C, \uD761\uD608 \uBC15\uC950\uAC00 \uB300\uC0C1\uC758 \uACF5\uACA9\uB825 8%\uB97C \uD6D4\uCCD0 \uC81C\uB9AC\uC5D0\uAC8C \uB418\uB3CC\uC544\uC635\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Goth_white_1794576122-goth-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Heavenscale19", "name": "\uACE0\uD48D", "desc": "\uACE0\uD48D \uCC54\uD53C\uC5B8\uC774 \uD50C\uB808\uC774\uC5B4 \uB808\uBCA8\uC5D0 \uB530\uB77C \uB2A5\uB825\uCE58\uB97C \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uB2A5\uB825\uCE58: ?% , ? , ?%", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/GuFeng_white_1794576131-gufeng-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "\uB808\uBCA8\uB2F9 2% %i:scaleAD%%i:scaleAP% \uBC0F 2 %i:scaleArmor%%i:scaleMR%", "3": "\uB610\uD55C \uB808\uBCA8\uB2F9 2% %i:scaleHealth%", "4": "\uACE0\uD48D \uCC54\uD53C\uC5B8\uC774 \uC7A5\uCC29\uD560 \uC218 \uC788\uB294 \uB450\uB8E8\uB9C8\uB9AC \uB450 \uAC1C \uC911 \uD558\uB098 \uC120\uD0DD. \uB450\uB8E8\uB9C8\uB9AC \uC911 \uD558\uB098\uC5D0\uC11C 11\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uB294 \uC704\uD5D8\uD55C \uAE38\uC774 \uC5F4\uB9BC" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "\uB808\uBCA8\uB2F9 2% %i:scaleAD%%i:scaleAP% \uBC0F 2 %i:scaleArmor%%i:scaleMR%", "3": "\uB610\uD55C \uB808\uBCA8\uB2F9 2% %i:scaleHealth%", "4": "\uACE0\uD48D \uCC54\uD53C\uC5B8\uC774 \uC7A5\uCC29\uD560 \uC218 \uC788\uB294 \uB450\uB8E8\uB9C8\uB9AC \uB450 \uAC1C \uC911 \uD558\uB098 \uC120\uD0DD. \uB450\uB8E8\uB9C8\uB9AC \uC911 \uD558\uB098\uC5D0\uC11C 11\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uB294 \uC704\uD5D8\uD55C \uAE38\uC774 \uC5F4\uB9BC" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "\uB808\uBCA8\uB2F9 2% %i:scaleAD%%i:scaleAP% \uBC0F 2 %i:scaleArmor%%i:scaleMR%", "3": "\uB610\uD55C \uB808\uBCA8\uB2F9 2% %i:scaleHealth%", "4": "\uACE0\uD48D \uCC54\uD53C\uC5B8\uC774 \uC7A5\uCC29\uD560 \uC218 \uC788\uB294 \uB450\uB8E8\uB9C8\uB9AC \uB450 \uAC1C \uC911 \uD558\uB098 \uC120\uD0DD. \uB450\uB8E8\uB9C8\uB9AC \uC911 \uD558\uB098\uC5D0\uC11C 11\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uB294 \uC704\uD5D8\uD55C \uAE38\uC774 \uC5F4\uB9BC" } }] }, { "apiName": "DA_Heartsteel19", "name": "HEARTSTEEL", "desc": "\uC138\uD2B8: 75 \n\uCF00\uC778: 7% \n\uC774\uC988\uB9AC\uC5BC: 10% \n\uD06C\uC0B0\uD14C: 8 \n\uC54C\uB8EC: 7% \n\uC694\uB124: 5% \n\uC544\uD3A0\uB9AC\uC624\uC2A4: 6% \n\uC0C1\uC9D5: 3% \n\uC18C\uB098: \uCCB4\uB825 \uD68C\uBCF5/\uBCF4\uD638\uB9C9 \uD6A8\uACFC 5% \uC99D\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Heartsteel_white_1794576146-heartsteel-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 2, "style": 1, "variables": { "1": "HEARTSTEEL \uBA64\uBC84\uAC00 \uC544\uAD70\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC \uBD80\uC5EC", "3": "\uCD5C\uC560 \uC120\uD0DD, \uC120\uD0DD \uB300\uC0C1\uC758 \uC2A4\uD0AC \uAC15\uD654", "5": "\uB450 \uBC88\uC9F8 \uCD5C\uC560 \uC120\uD0DD", "7": "HEARTSTEEL \uCC54\uD53C\uC5B8\uC774 \uD65C\uC131\uD654\uB41C HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC 140% \uB354 \uD68D\uB4DD<br>\uD504\uB9AC\uC998: \uC2EC\uCFF5 \uC8FC\uC758, HEARTSTEEL \uCEF4\uBC31!" } }, { "minUnits": 3, "maxUnits": 4, "style": 2, "variables": { "1": "HEARTSTEEL \uBA64\uBC84\uAC00 \uC544\uAD70\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC \uBD80\uC5EC", "3": "\uCD5C\uC560 \uC120\uD0DD, \uC120\uD0DD \uB300\uC0C1\uC758 \uC2A4\uD0AC \uAC15\uD654", "5": "\uB450 \uBC88\uC9F8 \uCD5C\uC560 \uC120\uD0DD", "7": "HEARTSTEEL \uCC54\uD53C\uC5B8\uC774 \uD65C\uC131\uD654\uB41C HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC 140% \uB354 \uD68D\uB4DD<br>\uD504\uB9AC\uC998: \uC2EC\uCFF5 \uC8FC\uC758, HEARTSTEEL \uCEF4\uBC31!" } }, { "minUnits": 5, "maxUnits": 6, "style": 2, "variables": { "1": "HEARTSTEEL \uBA64\uBC84\uAC00 \uC544\uAD70\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC \uBD80\uC5EC", "3": "\uCD5C\uC560 \uC120\uD0DD, \uC120\uD0DD \uB300\uC0C1\uC758 \uC2A4\uD0AC \uAC15\uD654", "5": "\uB450 \uBC88\uC9F8 \uCD5C\uC560 \uC120\uD0DD", "7": "HEARTSTEEL \uCC54\uD53C\uC5B8\uC774 \uD65C\uC131\uD654\uB41C HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC 140% \uB354 \uD68D\uB4DD<br>\uD504\uB9AC\uC998: \uC2EC\uCFF5 \uC8FC\uC758, HEARTSTEEL \uCEF4\uBC31!" } }, { "minUnits": 7, "maxUnits": 99, "style": 3, "variables": { "1": "HEARTSTEEL \uBA64\uBC84\uAC00 \uC544\uAD70\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC \uBD80\uC5EC", "3": "\uCD5C\uC560 \uC120\uD0DD, \uC120\uD0DD \uB300\uC0C1\uC758 \uC2A4\uD0AC \uAC15\uD654", "5": "\uB450 \uBC88\uC9F8 \uCD5C\uC560 \uC120\uD0DD", "7": "HEARTSTEEL \uCC54\uD53C\uC5B8\uC774 \uD65C\uC131\uD654\uB41C HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC 140% \uB354 \uD68D\uB4DD<br>\uD504\uB9AC\uC998: \uC2EC\uCFF5 \uC8FC\uC758, HEARTSTEEL \uCEF4\uBC31!" } }, { "minUnits": 7, "maxUnits": 99, "style": 4, "variables": { "1": "HEARTSTEEL \uBA64\uBC84\uAC00 \uC544\uAD70\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC \uBD80\uC5EC", "3": "\uCD5C\uC560 \uC120\uD0DD, \uC120\uD0DD \uB300\uC0C1\uC758 \uC2A4\uD0AC \uAC15\uD654", "5": "\uB450 \uBC88\uC9F8 \uCD5C\uC560 \uC120\uD0DD", "7": "HEARTSTEEL \uCC54\uD53C\uC5B8\uC774 \uD65C\uC131\uD654\uB41C HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC 140% \uB354 \uD68D\uB4DD<br>\uD504\uB9AC\uC998: \uC2EC\uCFF5 \uC8FC\uC758, HEARTSTEEL \uCEF4\uBC31!" } }] }, { "apiName": "DA_Hitmaker19", "name": "\uC2A4\uD0C0 \uC81C\uC870\uAE30", "desc": "\uC2A4\uD0C0 \uC81C\uC870\uAE30\uAC00 \uACF5\uACA9\uB825\uC744 12% \uC5BB\uC2B5\uB2C8\uB2E4. \uC544\uC774\uD15C\uC774 \uAC00\uC7A5 \uB9CE\uC740 \uC2A4\uD0C0 \uC81C\uC870\uAE30\uAC00 \uAC70\uBB3C\uC774 \uB418\uACE0 \uB354 \uB9CE\uC740 \uACF5\uACA9\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Hitmaker_white_1794576780-hitmaker-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "\uAC70\uBB3C 1\uBA85, 20% %i:scaleAD%", "4": "\uAC70\uBB3C 2\uBA85, 45% %i:scaleAD%" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "\uAC70\uBB3C 1\uBA85, 20% %i:scaleAD%", "4": "\uAC70\uBB3C 2\uBA85, 45% %i:scaleAD%" } }] }, { "apiName": "DA_Teemo19_UniqueTrait", "name": "\uBC14\uB78C\uC7A1\uC774", "desc": "", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/HypeMan_white_1794576448-hypeman-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": { "1": "\uD558\uC774\uD37C\uD31D \uCC54\uD53C\uC5B8\uC774 2500\uC758 \uD53C\uD574\uB97C \uC785\uD788\uAC70\uB098 2500\uC758 \uD53C\uD574\uB97C \uC785\uC744 \uB54C\uB9C8\uB2E4 \uD558\uC774\uD37C\uD31D \uC5F4\uAD11\uC744 \uCD94\uAC00 \uC800\uC7A5\uD569\uB2C8\uB2E4.<br><br>\uC774\uBC88 \uC804\uD22C\uC5D0\uC11C \uC800\uC7A5\uD55C \uC5F4\uAD11: ?" } }] }, { "apiName": "DA_GlitterBomb19", "name": "\uD558\uC774\uD37C\uD31D", "desc": "\uD558\uC774\uD37C\uD31D \uCC54\uD53C\uC5B8\uC774 \uCCB4\uB825 \uBC0F \uACF5\uACA9 \uC18D\uB3C4\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uD6C4, \uD558\uC774\uD37C\uD31D \uCC54\uD53C\uC5B8\uC774 \uC790\uC2E0\uC758 \uBCC4 \uB808\uBCA8\uC5D0 \uB530\uB77C 3/6/12/40+\uCC98\uCE58 \uAD00\uC5EC\uB2F9 1\uB9CC\uD07C \uC5F4\uAD11\uC744 \uC0DD\uC131\uD569\uB2C8\uB2E4.\n\n\uC0C8 \uC5F4\uAD11 \uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD560 \uB54C\uB9C8\uB2E4, \uD2B9\uBCC4\uD55C \uBCF4\uC0C1\uC744 \uBC1B\uC2B5\uB2C8\uB2E4! \uB192\uC740 \uD2B9\uC131 \uB2E8\uACC4\uC5D0\uC11C\uB294 \uB354 \uB9CE\uC740 \uC5F4\uAD11\uC744 \uC5BB\uC2B5\uB2C8\uB2E4!", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Hyperpop_white_1794576460-hyperpop-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "100 %i:scaleHealth%, 10% %i:scaleAS%", "3": "150 %i:scaleHealth%, 15% %i:scaleAS%, 1.5x \uC5F4\uAD11", "4": "200 %i:scaleHealth%, 20% %i:scaleAS%, 2.5x \uC5F4\uAD11", "5": "350 %i:scaleHealth%, 33% %i:scaleAS%, 3x \uC5F4\uAD11" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "100 %i:scaleHealth%, 10% %i:scaleAS%", "3": "150 %i:scaleHealth%, 15% %i:scaleAS%, 1.5x \uC5F4\uAD11", "4": "200 %i:scaleHealth%, 20% %i:scaleAS%, 2.5x \uC5F4\uAD11", "5": "350 %i:scaleHealth%, 33% %i:scaleAS%, 3x \uC5F4\uAD11" } }, { "minUnits": 4, "maxUnits": 4, "style": 2, "variables": { "2": "100 %i:scaleHealth%, 10% %i:scaleAS%", "3": "150 %i:scaleHealth%, 15% %i:scaleAS%, 1.5x \uC5F4\uAD11", "4": "200 %i:scaleHealth%, 20% %i:scaleAS%, 2.5x \uC5F4\uAD11", "5": "350 %i:scaleHealth%, 33% %i:scaleAS%, 3x \uC5F4\uAD11" } }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": { "2": "100 %i:scaleHealth%, 10% %i:scaleAS%", "3": "150 %i:scaleHealth%, 15% %i:scaleAS%, 1.5x \uC5F4\uAD11", "4": "200 %i:scaleHealth%, 20% %i:scaleAS%, 2.5x \uC5F4\uAD11", "5": "350 %i:scaleHealth%, 33% %i:scaleAS%, 3x \uC5F4\uAD11" } }] }, { "apiName": "DA_Illbeats19", "name": "\uC77C\uB958 \uBE44\uD2B8", "desc": "\uC77C\uB958 \uBE44\uD2B8 \uBBF9\uC11C\uB97C \uC5F4\uACE0 \uB370\uC2DC\uBCA8\uC744 \uC870\uC815\uD558\uC138\uC694. \uC77C\uB958 \uBE44\uD2B8 \uCC54\uD53C\uC5B8\uC740 \uC870\uC815\uD55C \uBBF9\uC2A4\uC5D0 \uB530\uB77C \uB2E4\uB978 \uB2A5\uB825\uCE58\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uC544\uAD70\uC774 \uBBF9\uC2A4\uC758 50%\uB97C \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uCCB4\uB825: ?% \n\uACF5\uACA9\uB825: ?% \n\uC8FC\uBB38\uB825: ?% \n\uCC98\uCE58 \uC2DC \uACE8\uB4DC \uD655\uB960: ?% \n(\uACE8\uB4DC: \uCD1D ?)", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Illbeats_white_1794576503-illbeats-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "10 \uB370\uC2DC\uBCA8", "3": "16 \uB370\uC2DC\uBCA8", "4": "18 \uB370\uC2DC\uBCA8. \uBBF9\uC2A4 50% \uAC15\uD654" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "10 \uB370\uC2DC\uBCA8", "3": "16 \uB370\uC2DC\uBCA8", "4": "18 \uB370\uC2DC\uBCA8. \uBBF9\uC2A4 50% \uAC15\uD654" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "10 \uB370\uC2DC\uBCA8", "3": "16 \uB370\uC2DC\uBCA8", "4": "18 \uB370\uC2DC\uBCA8. \uBBF9\uC2A4 50% \uAC15\uD654" } }] }, { "apiName": "DA_Seraphine19_IndieTrait", "name": "\uC778\uB514", "desc": "\uC804\uD22C \uD6C4 \uC138\uB77C\uD540\uC774 \uC0C8\uB85C\uC6B4 \uCD94\uC885\uC790\uB97C \uB04C\uC5B4\uBAA8\uC73C\uACE0 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uCC54\uD53C\uC5B8\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uC138\uB77C\uD540\uC774 \uB5A0\uC624\uB974\uB294 \uBCC4\uC774 \uB418\uC5B4 \uC2A4\uD0AC\uC774 \uC5C5\uADF8\uB808\uC774\uB4DC\uB418\uACE0 \uD2B9\uBCC4 \uAD6C\uB3C5\uC790 \uBCF4\uC0C1\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uCC54\uD53C\uC5B8 4\uBA85\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uC138\uB77C\uD540\uC774 \uC288\uD37C\uC2A4\uD0C0\uAC00 \uB429\uB2C8\uB2E4!\n\n3\uC131 \uC720\uB2DB \uC218: ? \u2606\u2606\u2606", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Indie_white_1794576519-indie-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_IonicSpark19", "name": "Ionic Spark", "desc": "4\uCD08\uB9C8\uB2E4 \uD32C\uB4E4\uC774 Ionic Spark \uBA64\uBC84\uB4E4\uC744 \uC751\uC6D0\uD558\uBA70 \uC120\uBB3C\uC744 \uBCF4\uB0C5\uB2C8\uB2E4. Ionic Spark \uBA64\uBC84\uB294 \uCCB4\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uB2E4\uC74C \uBC30\uC1A1: \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C ?\uD68C", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/IonicSpark_white_1794576529-ionicspark-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 4, "style": 1, "variables": { "3": "100 %i:scaleHealth%, 2%\uC758 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F 7% %i:scaleAS% \uBD80\uC5EC \uD3B8\uC9C0", "5": "225 %i:scaleHealth%, 25% %i:scaleAD% \uB610\uB294 25% %i:scaleAP% \uBD80\uC5EC\uD558\uB294 \uB9DE\uCDA4\uD615 \uC120\uBB3C", "7": "400 %i:scaleHealth%, \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 2\uD68C\uB9C8\uB2E4 \uACE8\uB4DC\uC640 \uC18C\uBAA8\uD488 \uD68D\uB4DD!", "10": "\uD32C\uB4E4\uC774 \uBB34\uB300\uB85C \uB09C\uC785!" } }, { "minUnits": 5, "maxUnits": 6, "style": 2, "variables": { "3": "100 %i:scaleHealth%, 2%\uC758 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F 7% %i:scaleAS% \uBD80\uC5EC \uD3B8\uC9C0", "5": "225 %i:scaleHealth%, 25% %i:scaleAD% \uB610\uB294 25% %i:scaleAP% \uBD80\uC5EC\uD558\uB294 \uB9DE\uCDA4\uD615 \uC120\uBB3C", "7": "400 %i:scaleHealth%, \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 2\uD68C\uB9C8\uB2E4 \uACE8\uB4DC\uC640 \uC18C\uBAA8\uD488 \uD68D\uB4DD!", "10": "\uD32C\uB4E4\uC774 \uBB34\uB300\uB85C \uB09C\uC785!" } }, { "minUnits": 7, "maxUnits": 9, "style": 3, "variables": { "3": "100 %i:scaleHealth%, 2%\uC758 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F 7% %i:scaleAS% \uBD80\uC5EC \uD3B8\uC9C0", "5": "225 %i:scaleHealth%, 25% %i:scaleAD% \uB610\uB294 25% %i:scaleAP% \uBD80\uC5EC\uD558\uB294 \uB9DE\uCDA4\uD615 \uC120\uBB3C", "7": "400 %i:scaleHealth%, \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 2\uD68C\uB9C8\uB2E4 \uACE8\uB4DC\uC640 \uC18C\uBAA8\uD488 \uD68D\uB4DD!", "10": "\uD32C\uB4E4\uC774 \uBB34\uB300\uB85C \uB09C\uC785!" } }, { "minUnits": 10, "maxUnits": 99, "style": 4, "variables": { "3": "100 %i:scaleHealth%, 2%\uC758 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F 7% %i:scaleAS% \uBD80\uC5EC \uD3B8\uC9C0", "5": "225 %i:scaleHealth%, 25% %i:scaleAD% \uB610\uB294 25% %i:scaleAP% \uBD80\uC5EC\uD558\uB294 \uB9DE\uCDA4\uD615 \uC120\uBB3C", "7": "400 %i:scaleHealth%, \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 2\uD68C\uB9C8\uB2E4 \uACE8\uB4DC\uC640 \uC18C\uBAA8\uD488 \uD68D\uB4DD!", "10": "\uD32C\uB4E4\uC774 \uBB34\uB300\uB85C \uB09C\uC785!" } }] }, { "apiName": "DA_Jazz19", "name": "\uC7AC\uC988", "desc": "\uD65C\uC131\uD654\uB41C \uD2B9\uC131 (\uACE0\uC720 \uD2B9\uC131 \uC81C\uC678) \uD558\uB098\uB2F9 \uC544\uAD70\uC774 \uCD94\uAC00 \uCCB4\uB825 \uBC0F \uD53C\uD574 \uC99D\uD3ED\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uCCB4\uB825: ?%\n\uD53C\uD574 \uC99D\uD3ED: ?%", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Jazz_white_1794576537-jazz-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "1% %i:scaleHealth%, 1% %i:scaleDA%", "3": "1.5% %i:scaleHealth%, 1.5% %i:scaleDA%", "4": "1.5% %i:scaleHealth%, 1.5% %i:scaleDA% (\uC7AC\uC988 \uCC54\uD53C\uC5B8\uC740 50% \uCD94\uAC00)" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "1% %i:scaleHealth%, 1% %i:scaleDA%", "3": "1.5% %i:scaleHealth%, 1.5% %i:scaleDA%", "4": "1.5% %i:scaleHealth%, 1.5% %i:scaleDA% (\uC7AC\uC988 \uCC54\uD53C\uC5B8\uC740 50% \uCD94\uAC00)" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "1% %i:scaleHealth%, 1% %i:scaleDA%", "3": "1.5% %i:scaleHealth%, 1.5% %i:scaleDA%", "4": "1.5% %i:scaleHealth%, 1.5% %i:scaleDA% (\uC7AC\uC988 \uCC54\uD53C\uC5B8\uC740 50% \uCD94\uAC00)" } }] }, { "apiName": "DA_Juggernaut19", "name": "\uC804\uC7C1\uAE30\uACC4", "desc": "\uC804\uC7C1\uAE30\uACC4\uB294 \uB0B4\uAD6C\uB825\uC744 \uC5BB\uC73C\uBA70, \uC774 \uC218\uCE58\uB294 \uC783\uC740 \uCCB4\uB825\uC5D0 \uBE44\uB840\uD574 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Juggernaut_white_1794576792-juggernaut-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "18% %i:scaleDR%~25% %i:scaleDR%", "4": "28% %i:scaleDR%~35% %i:scaleDR%", "6": "35% %i:scaleDR%~48% %i:scaleDR%" } }, { "minUnits": 4, "maxUnits": 5, "style": 2, "variables": { "2": "18% %i:scaleDR%~25% %i:scaleDR%", "4": "28% %i:scaleDR%~35% %i:scaleDR%", "6": "35% %i:scaleDR%~48% %i:scaleDR%" } }, { "minUnits": 6, "maxUnits": 99, "style": 3, "variables": { "2": "18% %i:scaleDR%~25% %i:scaleDR%", "4": "28% %i:scaleDR%~35% %i:scaleDR%", "6": "35% %i:scaleDR%~48% %i:scaleDR%" } }] }, { "apiName": "DA_KDA19", "name": "K/DA", "desc": "K/DA \uCC54\uD53C\uC5B8\uC740 \uBCC4 \uB808\uBCA8 \uCD1D\uD569\uC5D0 \uB530\uB77C \uC2E0\uACE1\uC744 \uBC1C\uD45C\uD569\uB2C8\uB2E4. \uC804\uD22C \uC2DC\uC791 \uC2DC \uBC0F 8\uCD08 \uD6C4, \uB178\uB798 \uD558\uB098\uB2F9 \uC704\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/KDA_white_1794576549-kda-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 4, "style": 1, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }, { "minUnits": 5, "maxUnits": 6, "style": 2, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }, { "minUnits": 7, "maxUnits": 9, "style": 2, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }, { "minUnits": 10, "maxUnits": 12, "style": 2, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }, { "minUnits": 13, "maxUnits": 14, "style": 2, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }, { "minUnits": 15, "maxUnits": 20, "style": 3, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }, { "minUnits": 21, "maxUnits": 99, "style": 4, "variables": { "3": "(3%i:Star%) POP/STARS: \uC2A4\uD0AC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 8% \uAC10\uC18C", "5": "(5%i:Star%) DRUM GO DUM: 8\uCD08 \uB3D9\uC548 \uBCF4\uD638\uB9C9 12% %i:scaleHealth%", "7": "(7%i:Star%) VILLAIN: 45% %i:scaleAS%, 8\uCD08\uC5D0 \uAC78\uCCD0 \uC0AC\uB77C\uC9D0", "10": "(10%i:Star%) I'LL SHOW YOU: \uBAA8\uB4E0 \uAE30\uC874 \uD6A8\uACFC 1.25 \uAC15\uD654", "13": "(13%i:Star%) WATCH ME: \uBAA8\uB4E0 \uC801\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4.", "15": "(15%i:Star%) FIRESTARTER: \uC801\uC774 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C", "21": "(21%i:Star%) GIRLS: K/DA \uBA64\uBC84\uAC00 4\uC131\uC73C\uB85C \uC2B9\uCC9C" } }] }, { "apiName": "DA_Manager19", "name": "\uB9E4\uB2C8\uC800", "desc": "\uC2A4\uD3EC\uD2B8\uB77C\uC774\uD2B8 \uCE78\uC744 1\uAC1C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD574\uB2F9 \uCE78\uC5D0 \uC11C \uC788\uB294 \uC544\uAD70\uC740 \uC804\uD22C \uC2DC\uC791 \uC2DC \uBC0F 5\uCD08\uB9C8\uB2E4 \uCD94\uAC00 \uD6A8\uACFC\uB97C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Manager_white_1794576801-manager-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "6% %i:scaleAD%%i:scaleAP%", "3": "\uB610\uD55C \uB9C8\uB098 8", "4": "\uB610\uD55C 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BC! (\uCD1D\uD569: ?)" } }, { "minUnits": 3, "maxUnits": 3, "style": 3, "variables": { "2": "6% %i:scaleAD%%i:scaleAP%", "3": "\uB610\uD55C \uB9C8\uB098 8", "4": "\uB610\uD55C 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BC! (\uCD1D\uD569: ?)" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "6% %i:scaleAD%%i:scaleAP%", "3": "\uB610\uD55C \uB9C8\uB098 8", "4": "\uB610\uD55C 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BC! (\uCD1D\uD569: ?)" } }] }, { "apiName": "DA_Nidalee19_UniqueTrait", "name": "\uB9C8\uB9AC\uC544\uCE58", "desc": "\uB2C8\uB2EC\uB9AC\uAC00 \uCCB4\uB825\uC774 75% \uC774\uC0C1\uC77C \uB54C \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD558\uBA74 \uCFE0\uAC70 \uD615\uD0DC\uB85C \uBCC0\uC2E0\uD558\uACE0 \uAE09\uC2B5 \uD30C\uD2F0\uB97C \uC0AC\uC6A9\uD569\uB2C8\uB2E4. \uADF8 \uC678\uC758 \uACBD\uC6B0 \uC0DD\uBA85\uC758 \uCDA4\uC744 \uC0AC\uC6A9\uD569\uB2C8\uB2E4.\n\n\uCCB4\uB825\uC774 50% \uC544\uB798\uB85C \uB5A8\uC5B4\uC9C0\uBA74 \uBB3C\uB7EC\uB098\uBA70 \uC778\uAC04 \uD615\uD0DC\uB85C \uB3CC\uC544\uC635\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Mariachi_white_1794576560-mariachi-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Gwen19_UniqueTrait", "name": "\uC120\uC728\uC758 \uC2EC\uC7A5", "desc": "\uC804\uD22C \uC2DC\uC791 \uD6C4 12\uCD08 \uB3D9\uC548 \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uADF8\uC6EC\uC774 \uC548\uAC1C\uC5D0 \uB458\uB7EC\uC2F8\uC774\uACE0 \uAE30\uBCF8 \uACF5\uACA9 \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uB418\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4. \uC548\uAC1C \uC548\uC5D0 \uC788\uB294 \uC544\uAD70\uC740 \uB0B4\uAD6C\uB825\uC744 10% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/MelodicHeart_white_1794576571-melodicheart-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_MysticInstrument19", "name": "\uC2E0\uBE44\uB85C\uC6B4 \uC545\uAE30", "desc": "\uC2E0\uBE44\uB85C\uC6B4 \uC545\uAE30 5\uAC1C\uB97C \uBAA8\uB450 \uBAA8\uC544 \uB9D0\uC790\uD558\uC758 \uAC78\uC791\uC744 \uC644\uC131\uD558\uACE0 \uB0B4\uC154 \uB0A8\uC791\uC744 \uD574\uAE08\uD558\uC138\uC694!\n\n\uC804\uD22C\uC5D0 \uBC30\uCE58\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Composer_white_1794576059-composer-white.svg", "effects": [{ "minUnits": 0, "maxUnits": 99, "style": 1, "variables": {} }] }, { "apiName": "DA_BaronNashor19_UniqueTrait", "name": "\uC6D0 \uBAAC\uC2A4\uD130 \uBC34\uB4DC", "desc": "\uB0B4\uC154 \uB0A8\uC791\uC740 2\uAC1C\uC758 \uD300 \uC2AC\uB86F\uC744 \uCC28\uC9C0\uD558\uBA70 \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uC785\uB2C8\uB2E4.\n\n\uB0B4\uC154 \uB0A8\uC791\uC774 \uCC98\uC74C \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD55C \uD6C4 \uC804\uC7A5\uC744 \uB178\uB798\uB85C \uAC10\uC2F8 \uBAA8\uB4E0 \uC801\uC73C\uB85C\uBD80\uD130 \uACF5\uACA9\uB825, \uC8FC\uBB38\uB825, \uACF5\uACA9 \uC18D\uB3C4, \uCE58\uBA85\uD0C0 \uD655\uB960\uC744 5% \uD6D4\uCE69\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/OneMonsterBand_white_1794576586-onemonsterband-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Pentakill19", "name": "\uD39C\uD0C0\uD0AC", "desc": "\uD39C\uD0C0\uD0AC \uBA64\uBC84\uAC00 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uCCB4\uB825\uC774 10% \uC544\uB798\uB85C \uB5A8\uC5B4\uC9C4 \uCCAB \uBA87\uBA87 \uC801\uC774 \uCC98\uD615\uB2F9\uD558\uACE0 \uADF8 \uC790\uB9AC\uC5D0 \uC544\uAD70 \uAD6C\uC6B8\uC774 \uC18C\uD658\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Pentakill_white_1794576598-pentakill-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 4, "style": 1, "variables": { "3": "15% %i:scaleAD%%i:scaleAP%, \uC801 2\uBA85", "5": "35% %i:scaleAD%%i:scaleAP%, \uC801 3\uBA85", "7": "40% %i:scaleAD%%i:scaleAP%. \uBAA8\uC2DC\uD54F!!!!!!!" } }, { "minUnits": 5, "maxUnits": 6, "style": 2, "variables": { "3": "15% %i:scaleAD%%i:scaleAP%, \uC801 2\uBA85", "5": "35% %i:scaleAD%%i:scaleAP%, \uC801 3\uBA85", "7": "40% %i:scaleAD%%i:scaleAP%. \uBAA8\uC2DC\uD54F!!!!!!!" } }, { "minUnits": 7, "maxUnits": 99, "style": 3, "variables": { "3": "15% %i:scaleAD%%i:scaleAP%, \uC801 2\uBA85", "5": "35% %i:scaleAD%%i:scaleAP%, \uC801 3\uBA85", "7": "40% %i:scaleAD%%i:scaleAP%. \uBAA8\uC2DC\uD54F!!!!!!!" } }, { "minUnits": 7, "maxUnits": 99, "style": 4, "variables": { "3": "15% %i:scaleAD%%i:scaleAP%, \uC801 2\uBA85", "5": "35% %i:scaleAD%%i:scaleAP%, \uC801 3\uBA85", "7": "40% %i:scaleAD%%i:scaleAP%. \uBAA8\uC2DC\uD54F!!!!!!!" } }] }, { "apiName": "DA_Prodigy19", "name": "\uC2E0\uB3D9", "desc": "\uC544\uAD70\uC774 \uB9C8\uB098 \uC7AC\uC0DD\uC744 1 \uC5BB\uC2B5\uB2C8\uB2E4. \uC2E0\uB3D9\uC740 \uB2A5\uB825\uCE58\uB97C \uB354 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Prodigy_white_1794576830-prodigy-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "2 %i:scaleMana%", "3": "3 %i:scaleMana%", "4": "5 %i:scaleMana%", "5": "6 %i:scaleMana%, \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC774 \uC2E0\uB3D9 \uC2A4\uD0AC\uB85C \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "2 %i:scaleMana%", "3": "3 %i:scaleMana%", "4": "5 %i:scaleMana%", "5": "6 %i:scaleMana%, \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC774 \uC2E0\uB3D9 \uC2A4\uD0AC\uB85C \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5" } }, { "minUnits": 4, "maxUnits": 4, "style": 2, "variables": { "2": "2 %i:scaleMana%", "3": "3 %i:scaleMana%", "4": "5 %i:scaleMana%", "5": "6 %i:scaleMana%, \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC774 \uC2E0\uB3D9 \uC2A4\uD0AC\uB85C \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5" } }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": { "2": "2 %i:scaleMana%", "3": "3 %i:scaleMana%", "4": "5 %i:scaleMana%", "5": "6 %i:scaleMana%, \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC774 \uC2E0\uB3D9 \uC2A4\uD0AC\uB85C \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5" } }] }, { "apiName": "DA_Sona19_UniqueTrait", "name": "\uD504\uB85C\uB4C0\uC11C", "desc": "\uC18C\uB098\uB97C \uBC30\uCE58\uD558\uBA74, \uCC38\uC5EC\uD560 \uBC34\uB4DC\uB97C \uC120\uD0DD\uD558\uACE0 \uD574\uB2F9 \uBC34\uB4DC\uC758 \uD2B9\uC131\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC18C\uB098\uB294 \uBAA8\uB4E0 \uCD94\uAC00 \uACF5\uACA9\uB825 \uBC0F \uACF5\uACA9 \uC18D\uB3C4\uB97C \uC8FC\uBB38\uB825\uC73C\uB85C \uC804\uD658\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Producer_white_1794576607-producer-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_DrMundo19_UniqueTrait", "name": "\uC74C\uBC18\uACC4 \uAC70\uBB3C", "desc": "\uC989\uC2DC \uBC0F 4\uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uC74C\uBC18 \uACC4\uC57D\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uACC4\uC57D\uD55C \uCC54\uD53C\uC5B8\uC740 \uD53C\uD574 \uC99D\uD3ED\uC744 5% \uC5BB\uACE0, \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC774 \uC801\uC744 \uCC98\uCE58\uD558\uBA74 \uBB38\uB3C4 \uBC15\uC0AC\uAC00 \uC601\uAD6C\uD788 \uCCB4\uB825\uC744 25 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uCCB4\uB825: \uCD1D ?\n\uB2E4\uC74C \uACC4\uC57D: ?/4\n\n\uC74C\uBC18 \uACC4\uC57D\uC740 \uACC4\uC57D \uC544\uD2F0\uC2A4\uD2B8\uB97C \uD310\uB9E4\uD558\uAC70\uB098 \uB300\uAE30\uC11D\uC5D0 \uB193\uC73C\uBA74 \uBC18\uD658\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/RecordMogul_white_1794576637-recordmogul-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Renegade19", "name": "\uBB34\uBC95\uC790", "desc": "\uBB34\uBC95\uC790\uAC00 \uC815\uBC00, \uCE58\uBA85\uD0C0 \uD655\uB960, \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Renegade_white_1794577173-ambusher-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "15% %i:scaleCrit%, 12% %i:scaleCritMult%", "3": "20% %i:scaleCrit%, 16% %i:scaleCritMult%", "4": "25% %i:scaleCrit%, 20% %i:scaleCritMult%", "5": "35% %i:scaleCrit%, 22% %i:scaleCritMult%, \uBB34\uBC95\uC790\uB294 \uCD94\uAC00\uB85C \uB0B4\uAD6C\uB825 10% \uD68D\uB4DD" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "15% %i:scaleCrit%, 12% %i:scaleCritMult%", "3": "20% %i:scaleCrit%, 16% %i:scaleCritMult%", "4": "25% %i:scaleCrit%, 20% %i:scaleCritMult%", "5": "35% %i:scaleCrit%, 22% %i:scaleCritMult%, \uBB34\uBC95\uC790\uB294 \uCD94\uAC00\uB85C \uB0B4\uAD6C\uB825 10% \uD68D\uB4DD" } }, { "minUnits": 4, "maxUnits": 4, "style": 2, "variables": { "2": "15% %i:scaleCrit%, 12% %i:scaleCritMult%", "3": "20% %i:scaleCrit%, 16% %i:scaleCritMult%", "4": "25% %i:scaleCrit%, 20% %i:scaleCritMult%", "5": "35% %i:scaleCrit%, 22% %i:scaleCritMult%, \uBB34\uBC95\uC790\uB294 \uCD94\uAC00\uB85C \uB0B4\uAD6C\uB825 10% \uD68D\uB4DD" } }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": { "2": "15% %i:scaleCrit%, 12% %i:scaleCritMult%", "3": "20% %i:scaleCrit%, 16% %i:scaleCritMult%", "4": "25% %i:scaleCrit%, 20% %i:scaleCritMult%", "5": "35% %i:scaleCrit%, 22% %i:scaleCritMult%, \uBB34\uBC95\uC790\uB294 \uCD94\uAC00\uB85C \uB0B4\uAD6C\uB825 10% \uD68D\uB4DD" } }] }, { "apiName": "DA_Seraphine19_RisingStarTrait", "name": "\uB5A0\uC624\uB974\uB294 \uBCC4", "desc": "\uC804\uD22C \uD6C4 \uC138\uB77C\uD540\uC774 \uC0C8\uB85C\uC6B4 \uCD94\uC885\uC790\uB97C \uB04C\uC5B4\uBAA8\uC73C\uACE0 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uCC54\uD53C\uC5B8\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uC138\uB77C\uD540\uC774 \uB5A0\uC624\uB974\uB294 \uBCC4\uC774 \uB418\uC5B4 \uC2A4\uD0AC\uC774 \uC5C5\uADF8\uB808\uC774\uB4DC\uB418\uACE0 \uD2B9\uBCC4 \uAD6C\uB3C5\uC790 \uBCF4\uC0C1\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uCC54\uD53C\uC5B8 4\uBA85\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uC138\uB77C\uD540\uC774 \uC288\uD37C\uC2A4\uD0C0\uAC00 \uB429\uB2C8\uB2E4!\n\n3\uC131 \uC720\uB2DB \uC218: ? \u2606\u2606\u2606", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/RisingStar_white_1794576647-risingstar-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_RnB19", "name": "R&B", "desc": "", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/RnB_white_1794576625-rnb-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 1, "style": 1, "variables": { "1": "\uC544\uAD70\uC774 \uC2A4\uD0AC \uACF5\uACA9\uC73C\uB85C \uBC1B\uB294 \uD53C\uD574 6% \uAC10\uC18C", "2": "\uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uBA5C\uACFC \uB810\uC774 \uC601\uD63C \uC5F0\uACB0 \uC0C1\uD0DC\uAC00 \uB428. \uBA5C\uC774 \uC785\uB294 \uD53C\uD574\uB7C9\uC758 70%\uAC00 \uB810\uC5D0\uAC8C \uC804\uAC00\uB428. \uB810\uC774 \uBA5C\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 25%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5" } }, { "minUnits": 2, "maxUnits": 99, "style": 3, "variables": { "1": "\uC544\uAD70\uC774 \uC2A4\uD0AC \uACF5\uACA9\uC73C\uB85C \uBC1B\uB294 \uD53C\uD574 6% \uAC10\uC18C", "2": "\uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uBA5C\uACFC \uB810\uC774 \uC601\uD63C \uC5F0\uACB0 \uC0C1\uD0DC\uAC00 \uB428. \uBA5C\uC774 \uC785\uB294 \uD53C\uD574\uB7C9\uC758 70%\uAC00 \uB810\uC5D0\uAC8C \uC804\uAC00\uB428. \uB810\uC774 \uBA5C\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 25%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5" } }] }, { "apiName": "DA_DemonVision19", "name": "\uB77D", "desc": "\uC9C0\uC625\uC758 \uC6B0\uC0C1\uC740 \uC544\uAD70 \uB77D \uCC54\uD53C\uC5B8 \uBCC4 \uB808\uBCA8\uC5D0 \uB530\uB77C \uAC15\uD574\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Rock_white_1794576657-rock-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 3, "style": 1, "variables": { "3": "\uC9C0\uC625\uC758 \uC6B0\uC0C1 \uC18C\uD658", "4": "\uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5", "5": "\uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uAC00\uC7A5 \uB9CE\uC740 \uC801\uC744 \uAD00\uD1B5\uD558\uB294 \uAC70\uB300\uD55C \uD3ED\uBC1C \uBC1C\uC0AC!", "7": "\uC0DD\uC874 \uC2DC\uAC04 3\uCD08\uB9C8\uB2E4 \uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uD0C4\uD658 2\uAC1C\uB97C \uB0A0\uB824 \uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 18%\uB97C \uB9C8\uBC95 \uD53C\uD574\uB85C \uBC18\uBCF5\uD574 \uC785\uD799\uB2C8\uB2E4." } }, { "minUnits": 4, "maxUnits": 4, "style": 2, "variables": { "3": "\uC9C0\uC625\uC758 \uC6B0\uC0C1 \uC18C\uD658", "4": "\uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5", "5": "\uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uAC00\uC7A5 \uB9CE\uC740 \uC801\uC744 \uAD00\uD1B5\uD558\uB294 \uAC70\uB300\uD55C \uD3ED\uBC1C \uBC1C\uC0AC!", "7": "\uC0DD\uC874 \uC2DC\uAC04 3\uCD08\uB9C8\uB2E4 \uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uD0C4\uD658 2\uAC1C\uB97C \uB0A0\uB824 \uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 18%\uB97C \uB9C8\uBC95 \uD53C\uD574\uB85C \uBC18\uBCF5\uD574 \uC785\uD799\uB2C8\uB2E4." } }, { "minUnits": 5, "maxUnits": 6, "style": 2, "variables": { "3": "\uC9C0\uC625\uC758 \uC6B0\uC0C1 \uC18C\uD658", "4": "\uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5", "5": "\uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uAC00\uC7A5 \uB9CE\uC740 \uC801\uC744 \uAD00\uD1B5\uD558\uB294 \uAC70\uB300\uD55C \uD3ED\uBC1C \uBC1C\uC0AC!", "7": "\uC0DD\uC874 \uC2DC\uAC04 3\uCD08\uB9C8\uB2E4 \uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uD0C4\uD658 2\uAC1C\uB97C \uB0A0\uB824 \uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 18%\uB97C \uB9C8\uBC95 \uD53C\uD574\uB85C \uBC18\uBCF5\uD574 \uC785\uD799\uB2C8\uB2E4." } }, { "minUnits": 7, "maxUnits": 99, "style": 3, "variables": { "3": "\uC9C0\uC625\uC758 \uC6B0\uC0C1 \uC18C\uD658", "4": "\uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 10%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5", "5": "\uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uAC00\uC7A5 \uB9CE\uC740 \uC801\uC744 \uAD00\uD1B5\uD558\uB294 \uAC70\uB300\uD55C \uD3ED\uBC1C \uBC1C\uC0AC!", "7": "\uC0DD\uC874 \uC2DC\uAC04 3\uCD08\uB9C8\uB2E4 \uC8FC\uBCC0 \uC801\uC5D0\uAC8C \uD0C4\uD658 2\uAC1C\uB97C \uB0A0\uB824 \uB77D \uCC54\uD53C\uC5B8\uC774 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 18%\uB97C \uB9C8\uBC95 \uD53C\uD574\uB85C \uBC18\uBCF5\uD574 \uC785\uD799\uB2C8\uB2E4." } }] }, { "apiName": "DA_Mosher19", "name": "\uD559\uC0B4\uC790", "desc": "\uD559\uC0B4\uC790\uAC00 \uACF5\uACA9 \uC18D\uB3C4 \uBC0F \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uAC01 \uC218\uCE58\uB294 \uC783\uC740 \uCCB4\uB825\uC5D0 \uBE44\uB840\uD574 100%\uAE4C\uC9C0 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Slayer_white_1794576852-slayer-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 3, "style": 1, "variables": { "2": "20% %i:scaleAS%, 8% %i:scaleSV%", "4": "35% %i:scaleAS%, 10% %i:scaleSV%", "6": "55% %i:scaleAS%, 12% %i:scaleSV%" } }, { "minUnits": 4, "maxUnits": 5, "style": 2, "variables": { "2": "20% %i:scaleAS%, 8% %i:scaleSV%", "4": "35% %i:scaleAS%, 10% %i:scaleSV%", "6": "55% %i:scaleAS%, 12% %i:scaleSV%" } }, { "minUnits": 6, "maxUnits": 99, "style": 3, "variables": { "2": "20% %i:scaleAS%, 8% %i:scaleSV%", "4": "35% %i:scaleAS%, 10% %i:scaleSV%", "6": "55% %i:scaleAS%, 12% %i:scaleSV%" } }] }, { "apiName": "DA_Seraphine19_SuperstarTrait", "name": "\uC288\uD37C\uC2A4\uD0C0", "desc": "\uC804\uD22C \uD6C4 \uC138\uB77C\uD540\uC774 \uC0C8\uB85C\uC6B4 \uCD94\uC885\uC790\uB97C \uB04C\uC5B4\uBAA8\uC73C\uACE0 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uCC54\uD53C\uC5B8\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uC138\uB77C\uD540\uC774 \uB5A0\uC624\uB974\uB294 \uBCC4\uC774 \uB418\uC5B4 \uC2A4\uD0AC\uC774 \uC5C5\uADF8\uB808\uC774\uB4DC\uB418\uACE0 \uD2B9\uBCC4 \uAD6C\uB3C5\uC790 \uBCF4\uC0C1\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uCC54\uD53C\uC5B8 4\uBA85\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uC138\uB77C\uD540\uC774 \uC288\uD37C\uC2A4\uD0C0\uAC00 \uB429\uB2C8\uB2E4!\n\n3\uC131 \uC720\uB2DB \uC218: ? \u2606\u2606\u2606", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Superstar_white_1794576666-superstar-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Swiftstriker19", "name": "\uC2E0\uC18D\uD0C0\uACA9\uB300", "desc": "\uC544\uAD70\uC774 \uACF5\uACA9 \uC18D\uB3C4\uB97C 10% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC2E0\uC18D\uD0C0\uACA9\uB300\uB294 2\uCD08\uB9C8\uB2E4 \uB2A5\uB825\uCE58\uB97C \uB354 \uC5BB\uC2B5\uB2C8\uB2E4. (\uCD5C\uB300 5\uD68C)", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Swiftstriker_white_1794576862-swiftstriker-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "\uC911\uCCA9\uB2F9 5% %i:scaleAS%", "3": "\uC911\uCCA9\uB2F9 8% %i:scaleAS%", "4": "\uC911\uCCA9\uB2F9 15% %i:scaleAS%", "5": "\uC911\uCCA9\uB2F9 22% %i:scaleAS%" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "\uC911\uCCA9\uB2F9 5% %i:scaleAS%", "3": "\uC911\uCCA9\uB2F9 8% %i:scaleAS%", "4": "\uC911\uCCA9\uB2F9 15% %i:scaleAS%", "5": "\uC911\uCCA9\uB2F9 22% %i:scaleAS%" } }, { "minUnits": 4, "maxUnits": 4, "style": 2, "variables": { "2": "\uC911\uCCA9\uB2F9 5% %i:scaleAS%", "3": "\uC911\uCCA9\uB2F9 8% %i:scaleAS%", "4": "\uC911\uCCA9\uB2F9 15% %i:scaleAS%", "5": "\uC911\uCCA9\uB2F9 22% %i:scaleAS%" } }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": { "2": "\uC911\uCCA9\uB2F9 5% %i:scaleAS%", "3": "\uC911\uCCA9\uB2F9 8% %i:scaleAS%", "4": "\uC911\uCCA9\uB2F9 15% %i:scaleAS%", "5": "\uC911\uCCA9\uB2F9 22% %i:scaleAS%" } }] }, { "apiName": "DA_Garen19_UniqueTrait", "name": "\uC2E0\uC2A4\uC6E8\uC774\uBE0C", "desc": "\uCCB4\uB825\uC774 35%\uC77C \uB54C 4\uCD08 \uB3D9\uC548 \uC774\uBC88 \uC804\uD22C\uC5D0\uC11C \uBC1B\uC740 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F \uBCF4\uD638\uB9C9 \uD761\uC218\uB7C9\uC758 40%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC9C0\uB09C \uC804\uD22C\uC5D0\uC11C \uC5BB\uC740 \uBCF4\uD638\uB9C9: ?", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Synthwave_white_1794577119-synthwave-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_TwistedFate19_UniqueTrait", "name": "\uD0F1\uACE0", "desc": "\uD2B8\uC704\uC2A4\uD2F0\uB4DC \uD398\uC774\uD2B8\uAC00 \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC544\uAD70\uC744 \uD0F1\uACE0 \uD30C\uD2B8\uB108\uB85C \uC9C0\uC815\uD569\uB2C8\uB2E4. \uD2B8\uC704\uC2A4\uD2F0\uB4DC \uD398\uC774\uD2B8\uC640 \uD0F1\uACE0 \uD30C\uD2B8\uB108\uB294 \uC5F4\uC815\uC744 \uBD88\uD0DC\uC6B0\uBA70 \uACF5\uACA9 \uC18D\uB3C4\uB97C 15% \uC5BB\uC2B5\uB2C8\uB2E4. \uB450 \uCC54\uD53C\uC5B8\uC774 \uD53C\uD574\uB97C \uC785\uD788\uBA74 \uC801\uC5D0\uAC8C 3\uCD08 \uB3D9\uC548 1% \uD654\uC0C1 \uBC0F 33% \uC0C1\uCC98\uB97C \uC801\uC6A9\uD569\uB2C8\uB2E4.\n\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Tango_white_1794576688-tango-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }, { "apiName": "DA_Trickshot19", "name": "\uC7AC\uC8FC\uAFBC", "desc": "\uC7AC\uC8FC\uAFBC\uC758 \uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uC774 \uD295\uAE41\uB2C8\uB2E4. \uD295\uAE38 \uB54C\uB9C8\uB2E4 \uC774\uC804\uC5D0 \uC785\uD78C \uD53C\uD574\uB7C9\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Trickshot_white_1794576875-trickshot-white.svg", "effects": [{ "minUnits": 2, "maxUnits": 2, "style": 1, "variables": { "2": "1\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 22%", "3": "1\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 30%", "4": "2\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 30%" } }, { "minUnits": 3, "maxUnits": 3, "style": 2, "variables": { "2": "1\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 22%", "3": "1\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 30%", "4": "2\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 30%" } }, { "minUnits": 4, "maxUnits": 99, "style": 3, "variables": { "2": "1\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 22%", "3": "1\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 30%", "4": "2\uD68C \uD295\uAE40, \uAE30\uC874 \uD53C\uD574\uB7C9\uC758 30%" } }] }, { "apiName": "DA_TrueDamage19", "name": "True Damage", "desc": "A\uBA74\uC5D0\uC11C\uB294 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC2B9\uB9AC \uC2DC \uBE14\uB9C1\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. B\uBA74\uC5D0\uC11C\uB294 \uD328\uBC30 \uC2DC \uBE14\uB9C1\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n4\uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uBE14\uB9C1\uC744 \uBCF4\uC0C1\uC73C\uB85C \uC804\uD658\uD560\uC9C0 \uACC4\uC18D \uBAA8\uC744\uC9C0 \uC120\uD0DD\uD569\uB2C8\uB2E4.\n\nA\uBA74: \uC2B9\uB9AC\n\n3) True Damage \uBA64\uBC84\uAC00 18%\uC758 \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD798. \uCC98\uCE58 \uC2DC \uBE14\uB9C1 2\uAC1C \uD68D\uB4DD, \uC804\uD22C \uC2B9\uB9AC \uC2DC 15\uAC1C \uCD94\uAC00 \uD68D\uB4DD\n5) 30%\uC758 \uACE0\uC815 \uD53C\uD574. \uCC98\uCE58 \uC2DC \uBE14\uB9C1 4\uAC1C, \uC804\uD22C \uC2B9\uB9AC \uC2DC 20\uAC1C \uCD94\uAC00\n5) 67%\uC758 \uACE0\uC815 \uD53C\uD574. \uCC98\uCE58 \uC2DC \uBE14\uB9C1 10\uAC1C, \uC804\uD22C \uC2B9\uB9AC \uC2DC 30\uAC1C \uCD94\uAC00\n\n\uD504\uB9AC\uC998: \uB808\uCF54\uB4DC \uD50C\uB808\uC774\uC5B4\uC5D0\uC11C KNOW MY NAME \uD3ED\uBC1C!\n\nTrue Damage \uBA64\uBC84\uAC00 99%\uC758 \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uBE14\uB9C1\uC744 \uB450 \uBC30\uB85C \uC5BB\uC2B5\uB2C8\uB2E4.\n\nB\uBA74: \uD328\uBC30\n\n3) \uD328\uBC30 \uD6C4, \uBE14\uB9C1 22+B\uBA74 \uC0C1\uD0DC \uC5F0\uD328\uB2F9 4\uAC1C \uD68D\uB4DD. \uC2B9\uB9AC\uD560 \uACBD\uC6B0 \uBE14\uB9C1 10% \uC0C1\uC2E4\n5) \uC804\uD22C \uD6C4 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825 2 \uD68C\uBCF5 \uBC0F \uACBD\uD5D8\uCE58 2 \uD68D\uB4DD\n5) \uC804\uD22C \uD6C4 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825 2 \uD68C\uBCF5 \uBC0F \uACBD\uD5D8\uCE58 2 \uD68D\uB4DD\n\n\uD504\uB9AC\uC998: \uB808\uCF54\uB4DC \uD50C\uB808\uC774\uC5B4\uC5D0\uC11C GIANTS\uAC00 \uC6B8\uB824 \uD37C\uC9D0!\n\nTrue Damage \uBA64\uBC84\uAC00 99%\uC758 \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uC801 \uCC98\uCE58 \uC2DC \uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/TrueDamage_white_1794576698-truedamage-white.svg", "effects": [{ "minUnits": 3, "maxUnits": 4, "style": 1, "variables": {} }, { "minUnits": 5, "maxUnits": 99, "style": 3, "variables": {} }, { "minUnits": 5, "maxUnits": 99, "style": 4, "variables": {} }] }, { "apiName": "DA_Janna19_UniqueTrait", "name": "\uBC14\uB78C\uC758 \uCD95\uBCF5", "desc": "\uC804\uD22C \uC2DC\uC791: \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC794\uB098\uAC00 \uC804\uBC29\uC73C\uB85C \uC774\uB3D9\uD558\uB294 \uD68C\uC624\uB9AC\uBC14\uB78C\uC744 \uB0A0\uB824 \uACBD\uB85C\uC0C1\uC5D0 \uC788\uB294 \uC801\uC744 1.25/1.75/99\uCD08 \uB3D9\uC548 \uACF5\uC911\uC5D0 \uB744\uC6C1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/traits/Windblessed_white_1794576706-windblessed-white.svg", "effects": [{ "minUnits": 1, "maxUnits": 99, "style": 3, "variables": {} }] }], "items": [{ "apiName": "DA_AdaptiveHelm", "name": "\uC801\uC751\uD615 \uD22C\uAD6C", "desc": "\uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uB9C8\uB098 15% \uC99D\uAC00. \uC7A5\uCC29 \uC2DC \uC5ED\uD560\uAD70\uC5D0 \uB530\uB77C \uCD94\uAC00 \uD6A8\uACFC \uD68D\uB4DD\n\n\uD0F1\uCEE4 \uBC0F \uC804\uC0AC: \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825 35 \uD68D\uB4DD\n\n\uAE30\uD0C0 \uC5ED\uD560\uAD70: \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 10% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AdaptiveHelm_1693209131-6665_tank_t4_jakshotheprotean.png", "composition": ["DA_Component_NegatronCloak", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_JeweledGauntlet", "name": "\uBCF4\uC11D \uAC74\uD2C0\uB9BF", "desc": "\uC815\uBC00 \uD68D\uB4DD\n\n\uC815\uBC00: \uC2A4\uD0AC \uD53C\uD574\uC5D0 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uC815\uBC00 \uD68D\uB4DD \uC2DC \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC774 10% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArcaneGauntlet_1710227032-jeweled_guantlet.png", "composition": ["DA_Component_NeedlesslyLargeRod", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_BFSword", "name": "B.F. \uB300\uAC80", "desc": "\uACF5\uACA9\uB825  +10%", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BFSword_1658364277-1038.png", "composition": [], "effects": { "AD": 0.1 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_Bloodthirster", "name": "\uD53C\uBC14\uB77C\uAE30", "desc": "\uC804\uD22C\uB2F9 \uD55C \uBC88, \uCCB4\uB825\uC774 50%\uC77C \uB54C \uCD5C\uB300 \uCCB4\uB825\uC758 25%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD. \uC774 \uD6A8\uACFC\uAC00 \uBC1C\uB3D9\uB41C \uD6C4 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 15% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Bloodthirster_1710231772-bloodthirster.png", "composition": ["DA_Component_BFSword", "DA_Component_NegatronCloak"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_BlueBuff", "name": "\uD478\uB978 \uD30C\uC218\uAFBC", "desc": "\uC804\uD22C \uC2DC\uC791: \uB9C8\uB098 10 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/images/tft/item/BlueBuff.png", "composition": ["DA_Component_TearOfTheGoddess", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_BrambleVest", "name": "\uB364\uBD88 \uC870\uB07C", "desc": "\uCD5C\uB300 \uCCB4\uB825 6% \uD68D\uB4DD\n\n\uAE30\uBCF8 \uACF5\uACA9\uC73C\uB85C \uBC1B\uB294 \uD53C\uD574 5% \uAC10\uC18C. \uAE30\uBCF8 \uACF5\uACA9\uC5D0 \uB9DE\uC744 \uACBD\uC6B0 \uC778\uC811\uD55C \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 100\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798\n\n\uC7AC\uC0AC\uC6A9 \uB300\uAE30\uC2DC\uAC04: 2\uCD08", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BrambleVest_1640058438.png", "composition": ["DA_Component_ChainVest", "DA_Component_ChainVest"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_ChainVest", "name": "\uC1E0\uC0AC\uC2AC \uC870\uB07C", "desc": "\uBC29\uC5B4\uB825  +20", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChainVest_1640058945.png", "composition": [], "effects": { "Armor": 20 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_Crownguard", "name": "\uD06C\uB77C\uC6B4\uAC00\uB4DC", "desc": "\uC804\uD22C \uC2DC\uC791: 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 20%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD\n\n\uC7A5\uCC29 \uC720\uB2DB\uC5D0\uAC8C \uC801\uC6A9\uB418\uB294 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F \uBCF4\uD638\uB9C9 \uD6A8\uACFC 20% \uC99D\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Crownguard_1710227947-crownguard.png", "composition": ["DA_Component_ChainVest", "DA_Component_NeedlesslyLargeRod"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_DragonsClaw", "name": "\uC6A9\uC758 \uBC1C\uD1B1", "desc": "\uCD5C\uB300 \uCCB4\uB825 9% \uD68D\uB4DD. 2\uCD08\uB9C8\uB2E4 \uCD5C\uB300 \uCCB4\uB825\uC758 2.5%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DragonsClaw_1640058416.png", "composition": ["DA_Component_NegatronCloak", "DA_Component_NegatronCloak"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Evenshroud", "name": "\uC800\uB141\uAC11\uC8FC", "desc": "2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uC801 30% \uD30C\uC5F4. \uC804\uD22C \uC2DC\uC791 \uD6C4 15\uCD08 \uB3D9\uC548 \uBC29\uC5B4\uB825\uACFC \uB9C8\uBC95 \uC800\uD56D\uB825 15 \uC99D\uAC00\n\n\uD30C\uC5F4: \uBC29\uC5B4\uB825 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Evenshroud_1693041191-3001_support_lunari.png", "composition": ["DA_Component_GiantsBelt", "DA_Component_NegatronCloak"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_ProtectorsVow", "name": "\uC218\uD638\uC790\uC758 \uB9F9\uC138", "desc": "\uC804\uD22C \uC2DC\uC791: \uB9C8\uB098 20 \uD68D\uB4DD\n\n\uCCB4\uB825\uC774 40%\uC77C \uB54C \uB9C8\uB098 15 \uBC0F \uCD5C\uB300 \uCCB4\uB825\uC758 20%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Fimbulwinter_1660869394-3119_wintersapproach.png", "composition": ["DA_Component_ChainVest", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_TacticiansCrown", "name": "\uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "desc": "\uC544\uAD70\uC758 \uCD5C\uB300 \uD300 \uADDC\uBAA8 +1 \uC99D\uAC00.\n\n\uC804\uD22C \uC2B9\uB9AC \uC2DC 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD560 \uD655\uB960 10%\n\n...\uC601\uC6C5\uC758 \uC2EC\uC7A5...", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ForceofNature_1726200222-tacticians_crown.png", "composition": ["DA_Component_Spatula", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": true }, { "apiName": "DA_Component_FryingPan", "name": "\uD504\uB77C\uC774\uD32C", "desc": "... \uC774\uAC8C \uC5EC\uAE30\uC5D0 \uC788\uB294 \uC774\uC720\uAC00 \uB2EC\uB9AC \uC788\uC744\uAE4C\uC694?", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FryingPan_1724990105-frying_pan.png", "composition": [], "effects": {}, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_GiantsBelt", "name": "\uAC70\uC778\uC758 \uD5C8\uB9AC\uB760", "desc": "\uCCB4\uB825  +150", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GiantsBelt_1658368751-1011.png", "composition": [], "effects": { "Health": 150 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_GiantSlayer", "name": "\uAC70\uC778 \uD559\uC0B4\uC790", "desc": "\uD0F1\uCEE4\uB97C \uC0C1\uB300\uB85C \uCD94\uAC00 \uD53C\uD574 \uC99D\uD3ED 15% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GiantSlayer_1670462997-giant_slayer.png", "composition": ["DA_Component_BFSword", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_StrikersFlail", "name": "\uD0C0\uACA9\uB300\uC758 \uCCA0\uD1F4", "desc": "\uCE58\uBA85\uD0C0 \uC801\uC911 \uC2DC 5\uCD08 \uB3D9\uC548 \uD53C\uD574 \uC99D\uD3ED 5% \uD68D\uB4DD (\uCD5C\uB300 4\uD68C \uC911\uCCA9)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Guardbreaker_1710231640-stridebreaker.png", "composition": ["DA_Component_GiantsBelt", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_EdgeOfNight", "name": "\uBC24\uC758 \uB05D\uC790\uB77D", "desc": "\uCCB4\uB825\uC774 40%\uC77C \uB54C \uC7A0\uC2DC \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uAC8C \uB418\uBA70 \uD574\uB85C\uC6B4 \uD6A8\uACFC \uC81C\uAC70 \uBC0F \uC783\uC740 \uCCB4\uB825\uC758 15% \uD68C\uBCF5", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GuardianAngel_1643780049.png", "composition": ["DA_Component_BFSword", "DA_Component_ChainVest"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_GuinsoosRageblade", "name": "\uAD6C\uC778\uC218\uC758 \uACA9\uB178\uAC80", "desc": "\uB9E4\uCD08 \uACF5\uACA9 \uC18D\uB3C4 7% \uD68D\uB4DD (\uC911\uCCA9 \uAC00\uB2A5)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GuinsoosRageblade_1710231593-guinsoos_rageblade.png", "composition": ["DA_Component_NeedlesslyLargeRod", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_HandOfJustice", "name": "\uC815\uC758\uC758 \uC190\uAE38", "desc": "2\uAC00\uC9C0 \uD6A8\uACFC \uD68D\uB4DD:\n\u2022 \uACF5\uACA9\uB825 18%, \uC8FC\uBB38\uB825 18%\n\u2022 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 12%\n\n\uCCB4\uB825\uC774 50%\uB97C \uB118\uC744 \uB54C \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 \uB450 \uBC30\uB85C \uC99D\uAC00. \uCCB4\uB825\uC774 50% \uC544\uB798\uC77C \uB54C \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 \uB450 \uBC30\uB85C \uC99D\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HandofJustice_1710227464-hand_of_justice.png", "composition": ["DA_Component_SparringGloves", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_HextechGunblade", "name": "\uB9C8\uBC95\uACF5\uD559 \uCD1D\uAC80", "desc": "\uC785\uD78C \uD53C\uD574\uB7C9\uC758 20%\uB9CC\uD07C \uCCB4\uB825 \uBE44\uC728\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC758 \uCCB4\uB825 \uD68C\uBCF5\n\n\uC544\uAD70 \uCCB4\uB825 \uD68C\uBCF5\uB7C9: ?", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HextechGunblade_1640058876.png", "composition": ["DA_Component_BFSword", "DA_Component_NeedlesslyLargeRod"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_InfinityEdge", "name": "\uBB34\uD55C\uC758 \uB300\uAC80", "desc": "\uC815\uBC00\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC815\uBC00: \uC2A4\uD0AC \uD53C\uD574\uC5D0 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uC815\uBC00 \uD68D\uB4DD \uC2DC \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC774 10% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/InfinityEdge_1710231787-infinity_edge.png", "composition": ["DA_Component_BFSword", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_IonicSpark", "name": "\uC774\uC628 \uCDA9\uACA9\uAE30", "desc": "2\uCE78 \uB0B4 \uC801\uC5D0\uAC8C \uD30C\uC1C4 30% \uC801\uC6A9. \uD574\uB2F9 \uC801\uC740 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uC0AC\uC6A9\uD55C \uB9C8\uB098\uC758 150%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C\n\n\uD30C\uC1C4: \uB9C8\uBC95 \uC800\uD56D\uB825 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IonicSpark_1640059091.png", "composition": ["DA_Component_NeedlesslyLargeRod", "DA_Component_NegatronCloak"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_GargoyleStoneplate", "name": "\uAC00\uACE0\uC77C \uB3CC\uAC11\uC637", "desc": "\uC801\uC758 \uACF5\uACA9 \uB300\uC0C1\uC774 \uB418\uBA74 \uBC29\uC5B4\uB825\uC774 10, \uB9C8\uBC95 \uC800\uD56D\uB825\uC774 10 \uC99D\uAC00. \uACF5\uACA9\uD558\uB294 \uC801\uC774 \uB298\uC5B4\uB098\uBA74 \uC911\uCCA9\uB418\uC5B4 \uC801\uC6A9", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IronWill_AnyIyxtEcc5fby5mgL1NNIwzm76wiG0yxwcPQ7nj.png", "composition": ["DA_Component_ChainVest", "DA_Component_NegatronCloak"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_LastWhisper", "name": "\uCD5C\uD6C4\uC758 \uC18D\uC0AD\uC784", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uD53C\uD574\uB97C \uC785\uD790 \uACBD\uC6B0 3\uCD08 \uB3D9\uC548 \uD30C\uC5F4 30% \uC801\uC6A9. \uC774 \uD6A8\uACFC\uB294 \uC911\uCCA9\uB418\uC9C0 \uC54A\uC74C\n\n\uD30C\uC5F4: \uBC29\uC5B4\uB825 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LastWhisper_1710227918-last_whisper.png", "composition": ["DA_Component_RecurveBow", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Deathblade", "name": "\uC8FD\uC74C\uC758 \uAC80", "desc": "\uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uACF5\uACA9\uB825 15% \uC99D\uAC00?", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LordsEdge_1710227794-death_blade.png", "composition": ["DA_Component_BFSword", "DA_Component_BFSword"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_ArchangelsStaff", "name": "\uB300\uCC9C\uC0AC\uC758 \uC9C0\uD321\uC774", "desc": "\uC804\uD22C \uC911 5\uCD08\uB9C8\uB2E4 \uC8FC\uBB38\uB825 20% \uC99D\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LudensEcho_1667202278-archangel_staff.png", "composition": ["DA_Component_NeedlesslyLargeRod", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Morellonomicon", "name": "\uBAA8\uB810\uB85C\uB178\uBBF8\uCF58", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uD53C\uD574\uB97C \uC785\uD790 \uACBD\uC6B0 10\uCD08 \uB3D9\uC548 \uC801\uC5D0\uAC8C \uD654\uC0C1\uC744 1%, \uC0C1\uCC98\uB97C 33% \uC801\uC6A9\n\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Morellonomicon_1710231609-morellonomicon.png", "composition": ["DA_Component_GiantsBelt", "DA_Component_NeedlesslyLargeRod"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_NashorsTooth", "name": "\uB0B4\uC154\uC758 \uC774\uBE68", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCD94\uAC00 \uB9C8\uB098 2 \uD68D\uB4DD. \uCE58\uBA85\uD0C0 \uC801\uC911 \uC2DC \uCD94\uAC00 \uB9C8\uB098 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NashorsTooth_1693041452-3115_mage_t3_nashorstooth.png", "composition": ["DA_Component_GiantsBelt", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_NeedlesslyLargeRod", "name": "\uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774", "desc": "\uC8FC\uBB38\uB825  +10%", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NeedlesslyLargeRod_1640059008.png", "composition": [], "effects": { "AP": 10 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_NegatronCloak", "name": "\uC74C\uC804\uC790 \uB9DD\uD1A0", "desc": "\uB9C8\uBC95 \uC800\uD56D\uB825  +20", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NegatronCloak_1640059073.png", "composition": [], "effects": { "MagicResist": 20 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_Quicksilver", "name": "\uC218\uC740", "desc": "\uC804\uD22C \uC2DC\uC791 \uD6C4 18\uCD08 \uB3D9\uC548 \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uAC00 \uB428.\n\n\uB9E4\uCD08 \uACF5\uACA9 \uC18D\uB3C4 3% \uD68D\uB4DD (\uC911\uCCA9 \uAC00\uB2A5)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Quicksilver_1710231779-quicksilver.png", "composition": ["DA_Component_NegatronCloak", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_RabadonsDeathcap", "name": "\uB77C\uBC14\uB3C8\uC758 \uC8FD\uC74C\uBAA8\uC790", "desc": "\uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uC8FC\uBB38\uB825 15% \uC99D\uAC00?", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RabadonsDeathcap_1658368695-3089.png", "composition": ["DA_Component_NeedlesslyLargeRod", "DA_Component_NeedlesslyLargeRod"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_RecurveBow", "name": "\uACE1\uAD81", "desc": "\uACF5\uACA9 \uC18D\uB3C4  +10%", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RecurveBow_1640058784.png", "composition": [], "effects": { "AS": 10 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_RedBuff", "name": "\uBD89\uC740 \uB369\uAD74\uC815\uB839", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uC774 5\uCD08 \uB3D9\uC548 \uC801\uC5D0\uAC8C \uD654\uC0C1\uC744 1%, \uC0C1\uCC98\uB97C 33% \uC801\uC6A9\n\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RedBuffItem_1700526699-redbuff.png", "composition": ["DA_Component_RecurveBow", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_SpiritVisage", "name": "\uC815\uB839\uC758 \uD615\uC0C1", "desc": "\uB9E4\uCD08 \uC783\uC740 \uCCB4\uB825\uC758 2%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Redemption_1748475217-5e0668acd02f73dfc316d1e02d2286f37149da08-512x512.png", "composition": ["DA_Component_GiantsBelt", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_KrakensFury", "name": "\uD06C\uB77C\uCF04\uC758 \uBD84\uB178", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uACF5\uACA9\uB825 3.5% \uD68D\uB4DD. (\uCD5C\uB300 15\uD68C \uC911\uCCA9) \uAE30\uBCF8 \uACF5\uACA9 15\uD68C \uD6C4, \uACF5\uACA9 \uC18D\uB3C4 15% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RunaansHurricane_1748474476-54e36c2efc36a585799d963fccb76e10f8d51da6-512x512.png", "composition": ["DA_Component_NegatronCloak", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_SparringGloves", "name": "\uC5F0\uC2B5\uC6A9 \uC7A5\uAC11", "desc": "\uCE58\uBA85\uD0C0 \uD655\uB960  +20%", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SparringGloves_1640059055.png", "composition": [], "effects": { "CritChance": 20 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_Component_Spatula", "name": "\uB4A4\uC9D1\uAC1C", "desc": "\uBB34\uC2A8 \uC4F8\uBAA8\uAC00 \uC788\uC744 \uD150\uB370...", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Spatula_1658364227-4403.png", "composition": [], "effects": {}, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_SpearOfShojin", "name": "\uC1FC\uC9C4\uC758 \uCC3D", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCD94\uAC00 \uB9C8\uB098 5 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SpearofShojin_1669258937-spear_of_shojin.png", "composition": ["DA_Component_BFSword", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_SteadfastHeart", "name": "\uAD73\uAC74\uD55C \uC2EC\uC7A5", "desc": "\uB0B4\uAD6C\uB825 5% \uD68D\uB4DD. \uCCB4\uB825\uC774 50%\uB97C \uB118\uC73C\uBA74 \uB300\uC2E0 \uB0B4\uAD6C\uB825 15% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SteadfastHeart_1699383455-3084_tank_t4_heartsteel.png", "composition": ["DA_Component_ChainVest", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_SteraksGage", "name": "\uC2A4\uD14C\uB77D\uC758 \uB3C4\uC804", "desc": "\uCCB4\uB825\uC774 60%\uC77C \uB54C, \uC7A5\uCC29 \uC720\uB2DB \uCD5C\uB300 \uCCB4\uB825\uC758 40%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD. \uBCF4\uD638\uB9C9\uC740 4\uCD08\uC5D0 \uAC78\uCCD0 \uBE60\uB974\uAC8C \uC0AC\uB77C\uC9D0", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SteraksGage_1693041113-3053_steraks_gage.png", "composition": ["DA_Component_BFSword", "DA_Component_GiantsBelt"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_SunfireCape", "name": "\uD0DC\uC591\uBD88\uAF43 \uB9DD\uD1A0", "desc": "\uCD5C\uB300 \uCCB4\uB825 8% \uD68D\uB4DD\n\n2\uCD08\uB9C8\uB2E4 2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uC801 \uD558\uB098\uC5D0\uAC8C 10\uCD08 \uB3D9\uC548 \uD654\uC0C1\uC744 1%, \uC0C1\uCC98\uB97C 33% \uC801\uC6A9\n\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SunfireCape_1640059158.png", "composition": ["DA_Component_ChainVest", "DA_Component_GiantsBelt"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_TacticiansCape", "name": "\uC804\uB7B5\uAC00\uC758 \uB9DD\uD1A0", "desc": "\uC544\uAD70\uC758 \uCD5C\uB300 \uD300 \uADDC\uBAA8 +1 \uC99D\uAC00.\n\n\uC804\uD22C \uC2DC\uC791 \uC2DC 10\uCD08 \uD6C4 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD560 \uD655\uB960 10%\n\n...\uADF8\uB9AC\uACE0 \uC57D\uAC04\uC758 \uD589\uC6B4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TacticiansCape_1724990309-tacticians_ring.png", "composition": ["DA_Component_FryingPan", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": true }, { "apiName": "DA_TacticiansShield", "name": "\uC804\uB7B5\uAC00\uC758 \uBC29\uD328", "desc": "\uC544\uAD70\uC758 \uCD5C\uB300 \uD300 \uADDC\uBAA8 +1 \uC99D\uAC00\n\n\uC7A5\uCC29 \uC720\uB2DB \uC0AC\uB9DD \uC2DC 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD560 \uD655\uB960 10%\n\n\uCCA0\uD559\uC790\uC758 \uC9C0\uD61C\uAC00 \uAE43\uB4E4\uC5B4 \uC788\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TacticiansShield_1724990428-tacticians_scepter.png", "composition": ["DA_Component_FryingPan", "DA_Component_FryingPan"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": true }, { "apiName": "DA_Component_TearOfTheGoddess", "name": "\uC5EC\uC2E0\uC758 \uB208\uBB3C", "desc": "\uB9C8\uB098 \uC7AC\uC0DD +1", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Tearofthegoddess_1640059037.png", "composition": [], "effects": { "Mana": 15 }, "isComponent": true, "isEmblem": false, "unique": false }, { "apiName": "DA_ThiefsGloves", "name": "\uB3C4\uC801\uC758 \uC7A5\uAC11", "desc": "\uB9E4 \uB77C\uC6B4\uB4DC: \uBB34\uC791\uC704 \uC544\uC774\uD15C 2\uAC1C \uC7A5\uCC29\n\n[\uC544\uC774\uD15C \uC2AC\uB86F 3\uAC1C \uCC28\uC9C0]", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ThiefsGloves_9PTkdu1Iyw6L1voQbNlsP5U74TzF7suIeq5RQjbh.png", "composition": ["DA_Component_SparringGloves", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_TitansResolve", "name": "\uAC70\uC778\uC758 \uACB0\uC758", "desc": "\uACF5\uACA9\uD558\uAC70\uB098 \uD53C\uD574\uB97C \uBC1B\uC73C\uBA74 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 2% \uC99D\uAC00 (\uCD5C\uB300 25\uD68C \uC911\uCCA9)\n\n\uCD5C\uB300 \uC911\uCCA9 \uC2DC \uCD5C\uB300 \uCCB4\uB825 15% \uD68D\uB4DD \uBC0F \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uAC00 \uB428", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TitansResolve_1640058512.png", "composition": ["DA_Component_ChainVest", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_VoidStaff", "name": "\uACF5\uD5C8\uC758 \uC9C0\uD321\uC774", "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uD53C\uD574\uB97C \uC785\uD790 \uACBD\uC6B0 5\uCD08 \uB3D9\uC548 \uD30C\uC1C4 30% \uC801\uC6A9 (\uC911\uCCA9 \uBD88\uAC00)\n\n\uD30C\uC1C4: \uB9C8\uBC95 \uC800\uD56D\uB825 \uAC10\uC18C", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/VoidStaff_1747207480-6f3e0c3861b876d768c4f9b501fbaabc585c3bc3-512x512.png", "composition": ["DA_Component_RecurveBow", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_WarmogsArmor", "name": "\uC6CC\uBAA8\uADF8\uC758 \uAC11\uC637", "desc": "\uCD5C\uB300 \uCCB4\uB825\uC744 18% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WarmogsArmor_1710228144-warmogs_armor.png", "composition": ["DA_Component_GiantsBelt", "DA_Component_GiantsBelt"], "effects": {}, "isComponent": false, "isEmblem": false, "unique": false }, { "apiName": "DA_Arcanist19_Emblem", "name": "\uBE44\uC804 \uB9C8\uBC95\uC0AC \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uBE44\uC804 \uB9C8\uBC95\uC0AC \uD2B9\uC131 \uD68D\uB4DD\n\n\uCC98\uCE58 \uC2DC \uB9C8\uB098 10 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArcanistEmblem_1794986782-T_Arcanist19_Emblem.jpg", "composition": ["DA_Component_FryingPan", "DA_Component_NeedlesslyLargeRod"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uBE44\uC804 \uB9C8\uBC95\uC0AC", "unique": false }, { "apiName": "DA_Oceansong19_Emblem", "name": "\uBE44\uCE58 \uD31D \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uBE44\uCE58 \uD31D \uD2B9\uC131 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BeachPopEmblem_1794986789-T_Oceansong19_Emblem.jpg", "composition": ["DA_Component_Spatula", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uBE44\uCE58 \uD31D", "unique": false }, { "apiName": "DA_Bodyguard19_Emblem", "name": "\uACBD\uD638\uB300 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uACBD\uD638\uB300 \uD2B9\uC131 \uD68D\uB4DD\n\n\uCD1D\uBC29\uC5B4\uB825\uC758 20%\uC5D0 \uD574\uB2F9\uD558\uB294 \uACF5\uACA9\uB825, \uCD1D\uB9C8\uBC95 \uC800\uD56D\uB825\uC758 20%\uC5D0 \uD574\uB2F9\uD558\uB294 \uC8FC\uBB38\uB825 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BodyguardEmblem_1794986794-T_Bodyguard_Emblem.jpg", "composition": ["DA_Component_ChainVest", "DA_Component_FryingPan"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uACBD\uD638\uB300", "unique": false }, { "apiName": "DA_Virtuosos19_Emblem", "name": "\uD074\uB798\uC2DD \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uD074\uB798\uC2DD \uD2B9\uC131 \uD68D\uB4DD. \uD074\uB798\uC2DD \uC720\uB2DB\uC758 \uC2A4\uD0AC\uC5D0 \uC801\uC911\uD55C \uC801\uC740 3\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uB428\n\n\uB9E4\uB8CC\uB41C \uC801\uC740 \uD074\uB798\uC2DD \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ClassicalEmblem_1794986808-T_Virtuosos19_Emblem.jpg", "composition": ["DA_Component_RecurveBow", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uD074\uB798\uC2DD", "unique": false }, { "apiName": "DA_Frontman19_Emblem", "name": "\uD504\uB860\uD2B8\uB9E8 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uD504\uB860\uD2B8\uB9E8 \uD2B9\uC131 \uD68D\uB4DD.\n\n5\uCD08\uB9C8\uB2E4 \uB2E4\uC74C \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uC7A5\uCC29 \uC720\uB2DB \uCD5C\uB300 \uCCB4\uB825\uC758 12%\uB9CC\uD07C \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FrontmanEmblem_1794986813-T_Frontman19_Emblem.jpg", "composition": ["DA_Component_FryingPan", "DA_Component_GiantsBelt"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uD504\uB860\uD2B8\uB9E8", "unique": false }, { "apiName": "DA_Heartsteel19_Emblem", "name": "HEARTSTEEL \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC HEARTSTEEL \uD2B9\uC131 \uD68D\uB4DD\n\n\uCD5C\uC560 \uD6A8\uACFC: \uBAA8\uB4E0 HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC 125% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeartsteelEmblem_1794986820-T_Heartsteel19_Emblem.jpg", "composition": ["DA_Component_ChainVest", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "HEARTSTEEL", "unique": false }, { "apiName": "DA_Hitmaker19_Emblem", "name": "\uC2A4\uD0C0 \uC81C\uC870\uAE30 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uC2A4\uD0C0 \uC81C\uC870\uAE30 \uD2B9\uC131 \uD68D\uB4DD\n\n\uCD94\uAC00 \uAC70\uBB3C\uC774 \uB428", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HitmakerEmblem_1794986827-T_Hitmaker19_Emblem.jpg", "composition": ["DA_Component_BFSword", "DA_Component_FryingPan"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uC2A4\uD0C0 \uC81C\uC870\uAE30", "unique": false }, { "apiName": "DA_IllBeats19_Emblem", "name": "\uC77C\uB958 \uBE44\uD2B8 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uC77C\uB958 \uBE44\uD2B8 \uD2B9\uC131 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IllbeatsEmblem_1794986835-T_IllBeats19_Emblem.jpg", "composition": ["DA_Component_GiantsBelt", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uC77C\uB958 \uBE44\uD2B8", "unique": false }, { "apiName": "DA_IonicSpark19_Emblem", "name": "Ionic Spark \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC Ionic Spark \uD2B9\uC131 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IonicSparkEmblem_1794986840-T_IonicSpark19_Emblem.jpg", "composition": ["DA_Component_NegatronCloak", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "Ionic Spark", "unique": false }, { "apiName": "DA_KDA19_Emblem", "name": "K/DA \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC K/DA \uD2B9\uC131 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KDAEmblem_1794986852-T_KDA19_Emblem.jpg", "composition": ["DA_Component_NeedlesslyLargeRod", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "K/DA", "unique": false }, { "apiName": "DA_Pentakill19_Emblem", "name": "\uD39C\uD0C0\uD0AC \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uD39C\uD0C0\uD0AC \uD2B9\uC131 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PentakillEmblem_1794986860-T_Pentakill_Emblem.jpg", "composition": ["DA_Component_BFSword", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uD39C\uD0C0\uD0AC", "unique": false }, { "apiName": "TFT_Emblem_CHANGEME", "name": "\uC2E0\uB3D9 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uC2E0\uB3D9 \uD2B9\uC131 \uD68D\uB4DD\n\n\uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uC0AC\uC6A9\uD55C \uB9C8\uB098 15\uB2F9 \uCD5C\uB300 \uCCB4\uB825 1% \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ProdigyEmblem_1794986865-T_Prodigy19_Emblem.jpg", "composition": ["DA_Component_FryingPan", "DA_Component_TearOfTheGoddess"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uC2E0\uB3D9", "unique": false }, { "apiName": "DA_Renegade19_Emblem", "name": "\uBB34\uBC95\uC790 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uBB34\uBC95\uC790 \uD2B9\uC131 \uD68D\uB4DD\n\n\uCE58\uBA85\uD0C0 \uC801\uC911 \uC2DC 50% \uD655\uB960\uB85C 40%\uC758 \uCD94\uAC00 \uCE58\uBA85\uD0C0 \uD53C\uD574\uB97C \uC785\uD798", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RenegadeEmblem_1794986870-T_Renegade_Emblem.jpg", "composition": ["DA_Component_FryingPan", "DA_Component_SparringGloves"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uBB34\uBC95\uC790", "unique": false }, { "apiName": "DA_DemonVision19_Emblem", "name": "\uB77D \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uB77D \uD2B9\uC131 \uD68D\uB4DD", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RockEmblem_1794986876-T_DemonVision19_Emblem.jpg", "composition": ["DA_Component_SparringGloves", "DA_Component_Spatula"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uB77D", "unique": false }, { "apiName": "DA_Mosher19_Emblem", "name": "\uD559\uC0B4\uC790 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uD559\uC0B4\uC790 \uD2B9\uC131 \uD68D\uB4DD\n\n\uC801\uC758 \uC783\uC740 \uCCB4\uB825\uC5D0 \uBE44\uB840\uD574 \uCD5C\uB300 40%\uC758 \uCD94\uAC00 \uD53C\uD574\uB97C \uC785\uD798", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SlayerEmblem_1794986880-T_Slayer19_Emblem.jpg", "composition": ["DA_Component_FryingPan", "DA_Component_NegatronCloak"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uD559\uC0B4\uC790", "unique": false }, { "apiName": "DA_Swiftstriker19_Emblem", "name": "\uC2E0\uC18D\uD0C0\uACA9\uB300 \uC0C1\uC9D5", "desc": "\uC7A5\uCC29 \uC2DC \uC2E0\uC18D\uD0C0\uACA9\uB300 \uD2B9\uC131 \uD68D\uB4DD\n\n\uAE30\uBCF8 \uACF5\uACA9 \uC2DC ?\uC758 \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD798\n\n\uC2A4\uD14C\uC774\uC9C0\uC5D0 \uBE44\uB840\uD574 \uD53C\uD574\uB7C9 \uC99D\uAC00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SwiftstrikerEmblem_1794986886-T_Swiftstriker19_Emblem.jpg", "composition": ["DA_Component_FryingPan", "DA_Component_RecurveBow"], "effects": {}, "isComponent": false, "isEmblem": true, "grantedTrait": "\uC2E0\uC18D\uD0C0\uACA9\uB300", "unique": false }], "augments": [{ "apiName": "DA_ThreeFourTime", "name": "3/4\uBC15\uC790", "desc": "\uC989\uC2DC 3\uACE8\uB4DC, \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825 3, \uC0C8\uB85C\uACE0\uCE68 3\uD68C\uB97C \uC5BB\uACE0 4\uB77C\uC6B4\uB4DC \uD6C4 \uBB34\uC791\uC704 3\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ThreeFourTime_1795002537-ThreeFourTime.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_FourFourTime", "name": "4/4\uBC15\uC790", "desc": "\uC989\uC2DC 4\uACE8\uB4DC, \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825 4, \uC0C8\uB85C\uACE0\uCE68 4\uD68C\uB97C \uC5BB\uACE0 4\uB77C\uC6B4\uB4DC \uD6C4 \uBB34\uC791\uC704 4\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FourFourTime_1795002439-FourFourTime.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_AdvancedLoan", "name": "\uB300\uCD9C \uC120\uC9C0\uAE09", "desc": "24\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB2E4\uC74C \uC99D\uAC15\uC774 \uD55C \uB4F1\uAE09 \uB0AE\uC544\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_AdvancedLoan.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_AdvancedLoanPlus", "name": "\uB300\uCD9C \uC120\uC9C0\uAE09+", "desc": "33\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB2E4\uC74C \uC99D\uAC15\uC774 \uD55C \uB4F1\uAE09 \uB0AE\uC544\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_AdvancedLoanPlus.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_19_AimHigh", "name": "\uB192\uC740 \uACF3\uC744 \uD5A5\uD574", "desc": "\uACE0\uC720 5\uB2E8\uACC4 \uD574\uAE08 \uCC54\uD53C\uC5B8\uC744 \uCD5C\uCD08 2\uD68C \uAD6C\uB9E4\uD560 \uB54C, \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uCD94\uCC9C \uC544\uC774\uD15C 1\uAC1C\uC640 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AimHigh_1795002698-AimHigh.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_AllThatShimmers", "name": "\uBC18\uC9DD\uC774\uB294 \uAC83\uB4E4", "desc": "\uACE8\uB4DC\uB97C \uC0DD\uC131\uD558\uB294 \uC720\uBB3C \uC544\uC774\uD15C \uC911 1\uAC1C\uB97C \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC790\uC11D \uC81C\uAC70\uAE30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AllThatShimmers_1721202822-all-that-shimmers-ii.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_AllThatShimmers+", "name": "\uBC18\uC9DD\uC774\uB294 \uAC83\uB4E4+", "desc": "\uACE8\uB4DC\uB97C \uC0DD\uC131\uD558\uB294 \uC720\uBB3C \uC544\uC774\uD15C \uC911 1\uAC1C\uB97C \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC790\uC11D \uC81C\uAC70\uAE30 1\uAC1C\uC640 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AllThatShimmersPlus_1721202846-all-that-shimmers-ii.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_ArcaneViktory", "name": "\uC544\uCF00\uC778 \uBE45\uD1A0\uB974\uC774!", "desc": "\uC804\uD22C \uC2DC\uC791 8\uCD08 \uD6C4, \uC801 \uD300\uC744 1.5\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B5\uB2C8\uB2E4. \uC804\uD22C \uC2DC\uC791 18\uCD08 \uD6C4 \uC774 \uD6A8\uACFC\uB97C \uBC18\uBCF5\uD569\uB2C8\uB2E4.\n\n2024 \uC804\uB7B5\uC801 \uD300 \uC804\uD22C \uB9C8\uCE74\uC624 \uC624\uD508", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ArcaneViktory.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_19_ArcanistCirclet", "name": "\uBE44\uC804 \uB9C8\uBC95\uC0AC \uBA38\uB9AC\uB760", "desc": "\uBE44\uC804 \uB9C8\uBC95\uC0AC \uC0C1\uC9D5, \uC5EC\uC2E0\uC758 \uB208\uBB3C, \uC2A4\uC6E8\uC778, \uCE74\uC11C\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArcanistCirclet_1795003183-ArcanistCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_ArcanistCrown", "name": "\uBE44\uC804 \uB9C8\uBC95\uC0AC \uC655\uAD00", "desc": "\uBE44\uC804 \uB9C8\uBC95\uC0AC \uC0C1\uC9D5, \uBCF4\uC11D \uAC74\uD2C0\uB9BF, \uC2A4\uC6E8\uC778, \uC9C1\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArcanistCrown_1795003187-ArcanistCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_ArmedAndGenerous", "name": "\uBB34\uC7A5\uD55C \uAD00\uB300\uD568", "desc": "\uB9C8\uBC95\uACF5\uD559 \uCD1D\uAC80 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC774\uC81C \uB9C8\uBC95\uACF5\uD559 \uCD1D\uAC80\uC758 \uC544\uAD70 \uCCB4\uB825 \uD68C\uBCF5 \uD6A8\uACFC\uAC00 \uB450 \uBC88\uC9F8 \uB300\uC0C1\uC5D0\uAC8C 75% \uD6A8\uC728\uB85C \uC801\uC6A9\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArmedandGenerous_1795002715-ArmedandGenerous.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ArmorStand", "name": "\uAC11\uC637 \uBC1B\uCE68\uB300", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11\uC744 \uC7A5\uCC29\uD55C \uD6C8\uB828 \uBD07\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD56D\uC0C1 \uD0F1\uCEE4 \uC544\uC774\uD15C\uC774 \uB098\uC635\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArmorStand_1795002720-ArmorStand.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Ascension", "name": "\uCD08\uC6D4", "desc": "\uC804\uD22C \uC2DC\uC791 12\uCD08 \uD6C4, \uC544\uAD70\uC774 \uD53C\uD574 \uC99D\uD3ED\uC744 35% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Commander_Ascension_1685599036-ascension2.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_AugmentedPower", "name": "\uC99D\uAC15\uB41C \uD798", "desc": "\uB2E4\uC74C \uC99D\uAC15\uC774 \uD55C \uB4F1\uAE09 \uB192\uC544\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEAugmentedPower_1752633994-powerup_i.tft_set13.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_BacklineBlueprint", "name": "\uD6C4\uBC29 \uC124\uACC4\uB3C4", "desc": "3\uB2E8\uACC4 \uBE44\uD0F1\uCEE4 \uCC54\uD53C\uC5B8 \uBC0F \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uC9C1\uC5C5 \uD2B9\uC131\uACFC \uB3D9\uC77C\uD55C \uC0C1\uC9D5\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BacklineBlueprint_1775708416-backlineblueprint_ii.tft_set17.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_BackupBows", "name": "\uC608\uBE44 \uD65C", "desc": "\uACE1\uAD81 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 1000\uD68C \uAE30\uBCF8 \uACF5\uACA9\uD55C \uD6C4 2\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ComponentQuestBow.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_BandOfThieves", "name": "\uB3C4\uB451 \uBB34\uB9AC", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BandofThievesI_1653545314.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_BandOfThievesII", "name": "\uB3C4\uB451 \uBB34\uB9AC II", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 5\uD68C \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/bandthieves3.tft_set6.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_BandOfThievesIIPlus", "name": "\uB3C4\uB451 \uBB34\uB9AC II+", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 5\uD68C \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BandofThievesIIPlus_1764814388-bandthieves3.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_BandOfThievesIIPlusPlus", "name": "\uB3C4\uB451 \uBB34\uB9AC II++", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 3\uD68C \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BandofThievesIIPlus_1764814388-bandthieves3.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_BaronsLair", "name": "\uB0A8\uC791\uC758 \uC18C\uAD74", "desc": "\uBB34\uC791\uC704 \uD0F1\uCEE4 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC804\uD22C \uC2DC\uC791 8\uCD08 \uD6C4, \uC544\uAD70\uC774 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uB9E4\uCD08 \uCD94\uAC00 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 4% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n2025 \uC804\uB7B5\uC801 \uD300 \uC804\uD22C \uD30C\uB9AC \uC624\uD508", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BaronsLair_1775708799-thebaronslair_iii.tft_16_4.png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_BattleOfTheBands", "name": "\uBC34\uB4DC \uBC30\uD2C0", "desc": "\uD65C\uC131\uD654\uB41C \uBC34\uB4DC\uAC00 2\uAC1C \uC774\uC0C1\uC77C \uACBD\uC6B0 \uC544\uAD70\uC774 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 18% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BattleoftheBands_1795002725-BattleoftheBands.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_19_OceanSongCirclet", "name": "\uBE44\uCE58 \uD31D \uBA38\uB9AC\uB760", "desc": "\uBE44\uCE58 \uD31D \uC0C1\uC9D5, \uC5F0\uC2B5\uC6A9 \uC7A5\uAC11, \uB808\uB125\uD1A4\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BeachPopCirclet_1795003193-BeachPopCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_OceanSongCrown", "name": "\uBE44\uCE58 \uD31D \uC655\uAD00", "desc": "\uBE44\uCE58 \uD31D \uC0C1\uC9D5, \uC5EC\uC2E0\uC758 \uB208\uBB3C, \uC2E0\uB4DC\uB77C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BeachPopCrown_1795003200-BeachPopCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_BeltOverflow", "name": "\uB118\uCE58\uB294 \uD5C8\uB9AC\uB760", "desc": "\uAC70\uC778\uC758 \uD5C8\uB9AC\uB760 4\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC70\uC778\uC758 \uD5C8\uB9AC\uB760\uAC00 \uCD94\uAC00 \uCCB4\uB825\uC744 +85 \uC81C\uACF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BeltOverflow_1731405161-beltoverflow_iii.tft_set13.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_BeltSmith1", "name": "\uD5C8\uB9AC\uB760 \uC81C\uC791\uC790", "desc": "\uAC70\uC778\uC758 \uD5C8\uB9AC\uB760\uB85C \uC81C\uC791\uB418\uB294 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Beltsmith_1795002349-Beltsmith.jpg", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_BeltSmith2", "name": "\uD5C8\uB9AC\uB760 \uC81C\uC791\uC790 II", "desc": "\uC989\uC2DC \uAC70\uC778\uC758 \uD5C8\uB9AC\uB760\uB85C \uC81C\uC791\uB418\uB294 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 1\uB77C\uC6B4\uB4DC \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BeltsmithII_1795002730-BeltsmithII.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Augment19_Heartsteel_BigSolo", "name": "\uC704\uB300\uD55C \uC194\uB85C", "desc": "\uC544\uAD70 HEARTSTEEL \uCD5C\uC560\uAC00 \uD65C\uC131\uD654\uB41C \uBAA8\uB4E0 HEARTSTEEL \uCD94\uAC00 \uD6A8\uACFC\uB97C 150% \uB354 \uC5BB\uC2B5\uB2C8\uB2E4. \uC138\uD2B8, \uCF00\uC778, \uC774\uC988\uB9AC\uC5BC\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BigSolo_1795002736-BigSolo.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_BirthdayPresent", "name": "\uC0DD\uC77C \uC120\uBB3C", "desc": "\uB808\uBCA8 \uC5C5\uD560 \uB54C\uB9C8\uB2E4 2\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uACFC 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD68D\uB4DD\uD558\uB294 \uCC54\uD53C\uC5B8\uC758 \uB2E8\uACC4\uB294 \uC0C1\uC810 \uB808\uBCA8\uBCF4\uB2E4 4 \uB0AE\uC2B5\uB2C8\uB2E4. (\uCD5C\uB300 5\uB2E8\uACC4)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BirthdayPresent_1663124260-golden-gifts-iii.tft.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_BirthdayReunion", "name": "\uC0DD\uC77C \uBAA8\uC784", "desc": "\uBB34\uC791\uC704 2\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 6\uB808\uBCA8\uC5D0\uC11C \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 9\uB808\uBCA8\uC5D0\uC11C \uBB34\uC791\uC704 5\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n2024 \uBA39\uBB3C \uC6B0\uD654 \uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_BirthdayReunion.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Elise19_HeroAugment", "name": "\uBB3C\uB9B0 \uC790\uAD6D", "desc": "\uC5D8\uB9AC\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC5D8\uB9AC\uC2A4\uAC00 \uC8FC\uBB38\uB825 \uC554\uC0B4\uC790\uB85C \uBCC0\uD558\uBA70 \uC801 \uCC98\uCE58 \uC2DC \uCCB4\uB825\uC774 \uB0AE\uC740 \uC801\uC5D0\uAC8C \uB2E4\uC2DC \uC0AC\uC6A9\uD558\uB294 \uAE68\uBB3C\uAE30 \uC2A4\uD0AC\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BiteMarks_1795002356-BiteMarks.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_BlindBox", "name": "\uBB34\uC791\uC704 \uC0C1\uC790", "desc": "\uBB34\uC791\uC704 \uACE8\uB4DC \uC99D\uAC15\uC744 \uC5BB\uACE0 5\uACE8\uB4DC\uB97C \uC783\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BlindBox_1795002366-BlindBox.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_BlindBoxII", "name": "\uBB34\uC791\uC704 \uC0C1\uC790 II", "desc": "\uBB34\uC791\uC704 \uD504\uB9AC\uC998 \uC99D\uAC15\uC744 \uC5BB\uACE0 8\uACE8\uB4DC\uB97C \uC783\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BlindBoxII_1795002741-BlindBoxII.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_BodyguardTraining", "name": "\uACBD\uD638\uB300 \uD6C8\uB828", "desc": "\uC544\uAD70\uC774 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 15 \uC5BB\uC2B5\uB2C8\uB2E4. \uC774 \uC218\uCE58\uB294 \uD50C\uB808\uC774\uC5B4 \uB808\uBCA8\uB2F9 2 \uC99D\uAC00\uD569\uB2C8\uB2E4.\n\n2022 \uAE30\uACC4\uC640 \uC7A5\uCE58 \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_BodyguardTraining.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_BonusGift", "name": "\uCD94\uAC00 \uC120\uBB3C", "desc": "\uC804\uB9AC\uD488 \uAD6C\uB97C \uC5F4 \uB54C\uB9C8\uB2E4 35% \uD655\uB960\uB85C \uD68C\uC0C9 \uC804\uB9AC\uD488 \uAD6C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD68C\uC0C9 \uC804\uB9AC\uD488 \uAD6C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uBAAC\uC2A4\uD130\uAC00 \uB5A8\uC5B4\uB728\uB9AC\uC9C0 \uC54A\uC740 \uC804\uB9AC\uD488 \uAD6C\uB294 \uD655\uB960\uC774 \uB0AE\uC544\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BonusGift_1788161737-T_AugmentIcon_BonusGift.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_BonusGiftPlus", "name": "\uCD94\uAC00 \uC120\uBB3C+", "desc": "\uC804\uB9AC\uD488 \uAD6C\uB97C \uC5F4 \uB54C\uB9C8\uB2E4 35% \uD655\uB960\uB85C \uD68C\uC0C9 \uC804\uB9AC\uD488 \uAD6C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD68C\uC0C9 \uC804\uB9AC\uD488 \uAD6C 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uBAAC\uC2A4\uD130\uAC00 \uB5A8\uC5B4\uB728\uB9AC\uC9C0 \uC54A\uC740 \uC804\uB9AC\uD488 \uAD6C\uB294 \uD655\uB960\uC774 \uB0AE\uC544\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BonusGiftPlus_1788161744-T_AugmentIcon_BonusGift.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_BoosterBox", "name": "\uBD80\uC2A4\uD130 \uBC15\uC2A4", "desc": "\uC989\uC2DC \uBC0F \uB2E4\uC74C 2\uBC88\uC758 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uCC54\uD53C\uC5B8 \uD329\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. (\uD640\uB85C\uADF8\uB7A8 \uBC84\uC804 \uCD5C\uC18C 1\uAC1C \uBCF4\uC7A5!)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BoosterBox_1795003206-BoosterBox.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_BoosterPack", "name": "\uBD80\uC2A4\uD130 \uD329", "desc": "\uCD1D 12\uACE8\uB4DC \uAC00\uCE58\uC758 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. (3\uB2E8\uACC4 \uC720\uB2DB \uCD5C\uC18C 1\uBA85 \uBCF4\uC7A5!)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BoosterPack_1788162939-T_AugmentIcon_BoosterPack1.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_BoosterPackPlus", "name": "\uBD80\uC2A4\uD130 \uD329+", "desc": "\uCD1D 18\uACE8\uB4DC \uAC00\uCE58\uC758 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. (4\uB2E8\uACC4 \uC720\uB2DB \uCD5C\uC18C 1\uBA85 \uBCF4\uC7A5!)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BoosterPackPlus_1788162948-T_AugmentIcon_BoosterPack2.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_BoosterPackPlusPlus", "name": "\uBD80\uC2A4\uD130 \uD329++", "desc": "\uCD1D 26\uACE8\uB4DC \uAC00\uCE58\uC758 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. (5\uB2E8\uACC4 \uC720\uB2DB \uCD5C\uC18C 1\uBA85 \uBCF4\uC7A5!)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BoosterPackPlusPlus_1788162957-T_AugmentIcon_BoosterPack3.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_BoxingLessons", "name": "\uAD8C\uD22C \uAD50\uC2B5", "desc": "\uC544\uAD70\uC774 \uC804\uBC29\uC5D0\uC11C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uB294 \uC544\uAD70 \uD558\uB098\uB2F9 \uCCB4\uB825\uC744 30 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_BoxingLessons.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_BranchingOut", "name": "\uAC00\uC9C0 \uBED7\uAE30", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BranchingOut_1685415068-Branching-Out-I.TFT_Set9.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "trait" }, { "apiName": "DA_BranchingOutPlus", "name": "\uAC00\uC9C0 \uBED7\uAE30+", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5\uACFC \uC7AC\uC870\uD569\uAE30\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BranchingOutPlus_1741671700-BranchingOut_1685415068-Branching-Out-I.TFT_Set9.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "trait" }, { "apiName": "DA_BuildABud", "name": "\uCE5C\uAD6C \uB9CC\uB4E4\uAE30", "desc": "\uBB34\uC791\uC704 1\uB2E8\uACC4 3\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 9\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BuildaBud_1709714964-buildabud_iii.tft_set11.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_BundleOShroomsGold", "name": "\uBC84\uC12F \uD55C \uB2E4\uBC1C II", "desc": "\uBC84\uC12F 11\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC01 \uBC84\uC12F\uC740 \uC0C8\uB85C\uACE0\uCE68 1\uD68C, \uACBD\uD5D8\uCE58 2 \uB610\uB294 3\uC758 \uC804\uB7B5\uAC00 \uCCB4\uB825\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uBC84\uC12F\uC740 \uB0AE\uC740 \uD655\uB960\uB85C \uAC70\uB300\uD574\uC9C0\uBA70 \uB450 \uBC30\uC758 \uC804\uB9AC\uD488\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BundleoShrooms2_1795002747-BundleoShrooms2.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_BuriedTreasuresIII", "name": "\uD30C\uBB3B\uD78C \uBCF4\uBB3C III", "desc": "\uC989\uC2DC \uBC0F \uB2E4\uC74C 6\uBC88\uC758 \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BuriedTreasures3_1788164269-T_AugmentIcon_ComponentQuest.png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_CalculatedLoss", "name": "\uACC4\uC0B0\uB41C \uD328\uBC30", "desc": "\uC804\uD22C\uC5D0\uC11C \uD328\uBC30\uD55C \uD6C4 2\uACE8\uB4DC\uC640 \uBB34\uB8CC \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68 1\uD68C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CalculatedLoss_1654642247.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_CallToChaos", "name": "\uD63C\uB3C8\uC758 \uBD80\uB984", "desc": "\uAC15\uB825\uD55C \uBB34\uC791\uC704 \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CalltoChaos_1709714951-calltochaos_iii.tft_set11.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_CalledShot", "name": "\uACB0\uACFC \uC608\uCE21", "desc": "\uC5F0\uC2B9\uC744 +4\uC5F0\uC2B9\uC73C\uB85C \uC124\uC815\uD569\uB2C8\uB2E4. 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CalledShot_1721199463-calledshot_i.tft_set12.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_CapitalGainsI", "name": "\uC790\uBCF8 \uC774\uC775", "desc": "\uD68D\uB4DD\uD558\uB294 \uC774\uC790\uB9CC\uD07C \uACE8\uB4DC\uB97C \uC800\uC7A5\uD569\uB2C8\uB2E4. 3-3\uB77C\uC6B4\uB4DC\uC5D0 \uC800\uC7A5\uB41C \uACE8\uB4DC\uC758 100%\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC989\uC2DC 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CapitalGains1_1795002393-CapitalGains1.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_CapitalGainsII", "name": "\uC790\uBCF8 \uC774\uC775 II", "desc": "\uD68D\uB4DD\uD558\uB294 \uC774\uC790\uB9CC\uD07C \uACE8\uB4DC\uB97C \uC800\uC7A5\uD569\uB2C8\uB2E4. 3-3\uB77C\uC6B4\uB4DC\uC5D0 \uC800\uC7A5\uB41C \uACE8\uB4DC\uC758 125%\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC989\uC2DC 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CapitalGains2_1788164160-T_AugmentIcon_CapitalGains (1).png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_CaretakersAlly", "name": "\uC218\uD638\uC790\uC758 \uCE5C\uAD6C", "desc": "\uC989\uC2DC \uBB34\uC791\uC704 2\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB808\uBCA8 \uC5C5\uD560 \uB54C\uB9C8\uB2E4 \uB3D9\uC77C\uD55C \uCC54\uD53C\uC5B8\uC744 1\uBA85 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BardPlaybook1_1685937379-caretaker_s-chosen-i.tft_set9.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_CaretakersFavor", "name": "\uC218\uD638\uC790\uC758 \uD638\uC758", "desc": "5, 6, 7, 8\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uBA74 \uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8\uB294 4\uAC1C\uC758 \uC120\uD0DD\uC9C0\uB97C \uC81C\uC2DC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BardPlaybook2_1685937389-caretaker_s-chosen-ii.tft_set9.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_CarveAPath", "name": "\uAE38\uC744 \uB0B4\uB77C", "desc": "B.F. \uB300\uAC80 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 65000\uC758 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uBA74 2\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ComponentQuestSword.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_CasterApprentice", "name": "\uB9C8\uBC95\uC0AC \uC218\uC2B5\uC0DD", "desc": "\uC5EC\uC2E0\uC758 \uB208\uBB3C\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 3\uD68C \uD6C4 \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CasterApprentice_1795002403-CasterApprentice.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_CelestialBlessingI", "name": "\uCC9C\uC0C1\uC758 \uCD95\uBCF5", "desc": "\uC544\uAD70\uC774 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608\uC744 12% \uC5BB\uC2B5\uB2C8\uB2E4. \uCD08\uACFC \uD68C\uBCF5\uB7C9\uC740 \uCD5C\uB300 200\uC758 \uD53C\uD574\uB97C \uD761\uC218\uD558\uB294 \uBCF4\uD638\uB9C9\uC73C\uB85C \uC804\uD658\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/celestialblessing1.tft_set6.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_CelestialBlessingII", "name": "\uCC9C\uC0C1\uC758 \uCD95\uBCF5 II", "desc": "\uC544\uAD70\uC774 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608\uC744 18% \uC5BB\uC2B5\uB2C8\uB2E4. \uCD08\uACFC \uD68C\uBCF5\uB7C9\uC740 \uCD5C\uB300 400\uC758 \uD53C\uD574\uB97C \uD761\uC218\uD558\uB294 \uBCF4\uD638\uB9C9\uC73C\uB85C \uC804\uD658\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/celestialblessing2.tft_set6.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_CelestialBlessingIII", "name": "\uCC9C\uC0C1\uC758 \uCD95\uBCF5 III", "desc": "\uC544\uAD70\uC774 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608\uC744 25% \uC5BB\uC2B5\uB2C8\uB2E4. \uCD08\uACFC \uD68C\uBCF5\uB7C9\uC740 \uCD5C\uB300 1000\uC758 \uD53C\uD574\uB97C \uD761\uC218\uD558\uB294 \uBCF4\uD638\uB9C9\uC73C\uB85C \uC804\uD658\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/celestialblessing3.tft_set6.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_ChaliceOfPowerAugment", "name": "\uD798\uC758 \uC131\uBC30", "desc": "\uD798\uC758 \uC131\uBC30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29 \uC720\uB2DB\uACFC 2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uAC19\uC740 \uC5F4\uC758 \uC544\uAD70\uC5D0\uAC8C 25%\uC758 \uC8FC\uBB38\uB825\uACFC 1\uC758 \uB9C8\uB098 \uC7AC\uC0DD\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChaliceofPower_1795002752-ChaliceofPower.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "PrecisionandGrace", "name": "\uB3C4\uC804\uC790\uC758 \uC740\uCD1D", "desc": "\uC804\uD22C \uC2DC\uC791 \uC2DC \uC544\uAD70\uC774 ?\uCD08 \uB3D9\uC548 \uACF5\uACA9 \uC18D\uB3C4\uB97C ?% \uC5BB\uC2B5\uB2C8\uB2E4. \uCC98\uCE58 \uAD00\uC5EC \uC2DC \uC544\uAD70\uC774 \uB2E4\uC74C \uB300\uC0C1\uC5D0\uAC8C \uB3CC\uC9C4\uD558\uACE0 \uB3D9\uC77C\uD55C \uCD94\uAC00 \uD6A8\uACFC\uB97C \uB2E4\uC2DC \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ChallengerDash.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ChampDelivery", "name": "\uCC54\uD53C\uC5B8 \uBC30\uB2EC", "desc": "2\uB2E8\uACC4 \uCC54\uD53C\uC5B8 3\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 6\uB77C\uC6B4\uB4DC \uD6C4 3\uBA85 \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChampDelivery_1788161089-T_AugmentIcon_ChampDelivery.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_ChampDeliveryPlus", "name": "\uCC54\uD53C\uC5B8 \uBC30\uB2EC+", "desc": "3\uB2E8\uACC4 \uCC54\uD53C\uC5B8 3\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 6\uB77C\uC6B4\uB4DC \uD6C4 3\uBA85 \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChampDeliveryPlus_1788161097-T_AugmentIcon_ChampDelivery.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_ChampDeliveryPlusPlus", "name": "\uCC54\uD53C\uC5B8 \uBC30\uB2EC++", "desc": "4\uB2E8\uACC4 \uCC54\uD53C\uC5B8 3\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 6\uB77C\uC6B4\uB4DC \uD6C4 3\uBA85 \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChampDeliveryPlusPlus_1788161103-T_AugmentIcon_ChampDelivery.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_ChampionAirdrop", "name": "\uCC54\uD53C\uC5B8 \uACF5\uC911 \uBCF4\uAE09", "desc": "\uC989\uC2DC 2\uB2E8\uACC4 \uCC54\uD53C\uC5B8 3\uBA85\uC744 \uD68D\uB4DD\uD558\uACE0 5\uB77C\uC6B4\uB4DC \uD6C4 3\uBA85 \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC01 \uACF5\uC911 \uBCF4\uAE09 \uC774\uD6C4 \uC9C0\uC5F0 \uB77C\uC6B4\uB4DC \uBC0F \uCC54\uD53C\uC5B8 \uC218\uAC00 1 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChampionAirdrop_1795002758-ChampionAirdrop.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_CheatCode", "name": "\uCE58\uD2B8 \uCF54\uB4DC", "desc": "\uC989\uC2DC \uBC0F \uAC01 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uC0C8\uB85C\uC6B4 \uCE58\uD2B8 \uCF54\uB4DC\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uC815\uD655\uD788 \uB3D9\uC77C\uD55C \uC21C\uC11C\uB85C \uD589\uB3D9\uC744 \uCC98\uC74C \uC218\uD589\uD558\uBA74 \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CheatCode_1795002408-CheatCode.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_CheatCodeGold", "name": "\uCE58\uD2B8 \uCF54\uB4DC II", "desc": "\uC989\uC2DC \uBC0F \uAC01 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uC0C8\uB85C\uC6B4 \uCE58\uD2B8 \uCF54\uB4DC\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uC815\uD655\uD788 \uB3D9\uC77C\uD55C \uC21C\uC11C\uB85C \uD589\uB3D9\uC744 \uCC98\uC74C \uC218\uD589\uD558\uBA74 \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CheatCodeII_1795002763-CheatCodeII.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_CheatCodePrismatic", "name": "\uCE58\uD2B8 \uCF54\uB4DC III", "desc": "\uC989\uC2DC \uBC0F \uAC01 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uC0C8\uB85C\uC6B4 \uCE58\uD2B8 \uCF54\uB4DC\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uC815\uD655\uD788 \uB3D9\uC77C\uD55C \uC21C\uC11C\uB85C \uD589\uB3D9\uC744 \uCC98\uC74C \uC218\uD589\uD558\uBA74 \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CheatCodeIII_1795003211-CheatCodeIII.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_19_ChoreographerCirclet", "name": "\uC548\uBB34\uAC00 \uBA38\uB9AC\uB760", "desc": "\uC548\uBB34\uAC00 \uC0C1\uC9D5, \uAC70\uC778\uC758 \uD5C8\uB9AC\uB760, \uAC00\uB80C\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChoreographerCirclet_1795003216-ChoreographerCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_ChoreographerCrown", "name": "\uC548\uBB34\uAC00 \uC655\uAD00", "desc": "\uC548\uBB34\uAC00 \uC0C1\uC9D5, \uC801\uC751\uD615 \uD22C\uAD6C, \uC2E0\uB4DC\uB77C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ChoreographerCrown_1795003221-ChoreographerCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_VirtuososCirclet", "name": "\uD074\uB798\uC2DD \uBA38\uB9AC\uB760", "desc": "\uD074\uB798\uC2DD \uC0C1\uC9D5, \uC5EC\uC2E0\uC758 \uB208\uBB3C, 2\uC131 \uB808\uB098\uD0C0\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ClassicalCirclet_1795003227-ClassicalCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_VirtuososCrown", "name": "\uD074\uB798\uC2DD \uC655\uAD00", "desc": "\uD074\uB798\uC2DD \uC0C1\uC9D5, \uAC00\uACE0\uC77C \uB3CC\uAC11\uC637, \uB098\uC11C\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ClassicalCrown_1795003233-ClassicalCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_ClearMind", "name": "\uB9D1\uC740 \uC815\uC2E0", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC885\uB8CC \uC2DC \uB300\uAE30\uC11D\uC5D0 \uCC54\uD53C\uC5B8\uC774 \uC5C6\uB2E4\uBA74 3\uC758 \uACBD\uD5D8\uCE58\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/clearmind2.tft_set6.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_Cloning", "name": "\uBCF5\uC81C \uC0DD\uC131", "desc": "\uAC01 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uD6C4 \uC804\uC7A5\uC758 \uBB34\uC791\uC704 \uC544\uAD70 \uCC54\uD53C\uC5B8 \uBCF5\uC0AC\uBCF8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uC11C\uB85C \uB2E4\uB978 \uCC54\uD53C\uC5B8\uC774 3\uBA85 \uBBF8\uB9CC\uC77C \uACBD\uC6B0, \uB300\uC2E0 \uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Cloning_1795003238-Cloning.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_ClutteredMind", "name": "\uC5B4\uC218\uC120\uD55C \uB9C8\uC74C", "desc": "\uC989\uC2DC 1\uB2E8\uACC4 \uCC54\uD53C\uC5B8 4\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC885\uB8CC \uC2DC \uB300\uAE30\uC11D\uC5D0 \uCC54\uD53C\uC5B8\uC774 \uAC00\uB4DD \uCC3C\uB2E4\uBA74 3\uC758 \uACBD\uD5D8\uCE58\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ClutteredMind_1653877989.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_CognitiveOverload", "name": "\uC778\uC9C0 \uACFC\uBD80\uD558", "desc": "11\uACE8\uB4DC, 1\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8 1\uBA85, 2\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85, 3\uB2E8\uACC4 \uCC54\uD53C\uC5B8 2\uBA85\uC744 \uD68D\uB4DD\uD558\uACE0 \uACBD\uD5D8\uCE58 1, \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68 1\uD68C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CognitiveOverload_1775708470-cognitiveoverload_ii.tft_set17.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_ComebackStory", "name": "\uC5ED\uC804\uC758 \uC11C\uB9C9", "desc": "\uC783\uC740 \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825\uB2F9 \uC544\uAD70\uC774 \uCCB4\uB825\uC744 4, \uACF5\uACA9 \uC18D\uB3C4\uB97C 0.4% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ComebackStory.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_CommerceCore", "name": "\uAC70\uB798 \uC911\uC2EC\uC9C0", "desc": "\uC989\uC2DC \uBB34\uB8CC \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68 16\uD68C\uB97C \uC5BB\uACE0 \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 3\uD68C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CommerceCore_1764814333-trade3.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_ComponentBuffet", "name": "\uC785\uB9DB\uB300\uB85C \uACE0\uB974\uB294 \uBD80\uD488", "desc": "\uC870\uD569 \uC544\uC774\uD15C\uC744 \uD68D\uB4DD\uD560 \uB54C\uB9C8\uB2E4, \uB300\uC2E0 \uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uBAA8\uB8E8\uAC00 4\uAC1C\uC758 \uC120\uD0DD\uC9C0\uB97C \uC81C\uC2DC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CustomerIsAlwaysRight_1685605953-the-customer-is-always-right-i.tft_set9.png", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_ComponentQuest", "name": "\uC870\uD569 \uC544\uC774\uD15C \uD018\uC2A4\uD2B8", "desc": "\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C \uBC0F 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB2E4\uC74C \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0\uC11C 7\uBC88 \uC2B9\uB9AC\uD558\uB294 \uB3D9\uC548 \uAC01\uAC01 \uB2E4\uB978 \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC774\uD6C4 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ComponentQuest_1788161690-T_AugmentIcon_ComponentQuest.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_ConstructACompanion", "name": "\uB3D9\uB8CC \uC81C\uC791", "desc": "\uB2E4\uC74C\uC5D0 \uAD6C\uB9E4\uD558\uB294 1\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC774 3\uC131\uC73C\uB85C \uBCC0\uD569\uB2C8\uB2E4. 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ConstructaCompanion_1788161391-T_AugmentIcon_ConstructACompanion.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_CookingPot", "name": "\uC694\uB9AC\uC6A9 \uB0C4\uBE44", "desc": "\uAC01 \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC, \uD504\uB77C\uC774\uD32C \uB610\uB294 \uB4A4\uC9D1\uAC1C\uB97C \uC7A5\uCC29\uD55C \uBAA8\uB4E0 \uC544\uAD70\uC774 \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC601\uAD6C\uC801\uC73C\uB85C \uCCB4\uB825\uC744 70 \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uD504\uB77C\uC774\uD32C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CookingPot_1731404267-cookingpot_ii.tft_set13.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Corrosion", "name": "\uBD80\uC2DD", "desc": "\uC804\uBC29 \uAC00\uB85C 2\uC5F4\uC5D0 \uC788\uB294 \uC801\uC758 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC774 2\uCD08\uB9C8\uB2E4 3 \uAC10\uC18C\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Corrosion_1731402489-corrosion_i.tft_set13.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_CountingStars", "name": "\uBCC4 \uD5E4\uC544\uB9AC\uAE30", "desc": "5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD560 \uB54C\uB9C8\uB2E4 \uBCF4\uC720\uD55C 3\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uB2F9 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CountingStars_1795002769-CountingStars.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_CraftedCrafting", "name": "\uC815\uAD50\uD55C \uACF5\uC608", "desc": "\uC644\uC131 \uC544\uC774\uD15C\uC744 \uB9CC\uB4E4 \uB54C\uB9C8\uB2E4 \uC0C8\uB85C\uACE0\uCE68\uC744 2\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CraftedCrafting_1731402586-craftedcrafting_i.tft_set13.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_CritQuintessence", "name": "\uCE58\uBA85\uD0C0 \uB8EC", "desc": "8\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70\uC774 \uCE58\uBA85\uD0C0 \uD655\uB960\uC744 1% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CritRune_1795002414-CritRune.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_CritQuintessencePlus", "name": "\uCE58\uBA85\uD0C0 \uB8EC+", "desc": "14\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70\uC774 \uCE58\uBA85\uD0C0 \uD655\uB960\uC744 1% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CritRunePlus_1795002420-CritRunePlus.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_CryMeARiver", "name": "\uC2E4\uCEF7 \uC6B8\uC5B4\uBD10\uB77C", "desc": "\uC5EC\uC2E0\uC758 \uB208\uBB3C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70\uC774 \uB9C8\uB098 \uC7AC\uC0DD\uC744 1 \uC5BB\uC2B5\uB2C8\uB2E4. \uC804\uD22C \uC2DC\uC791 12\uCD08 \uD6C4\uC5D0\uB294 \uB9C8\uB098 \uC7AC\uC0DD\uC744 3\uB9CC\uD07C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBECryMeARiver_1752634117-crymeariver_ii.tft_set15.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_CursedCrown", "name": "\uC800\uC8FC\uBC1B\uC740 \uC655\uAD00", "desc": "\uCD5C\uB300 \uD300 \uADDC\uBAA8\uAC00 +2 \uC99D\uAC00\uD558\uC9C0\uB9CC, \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uD328\uBC30 \uC2DC \uD50C\uB808\uC774\uC5B4\uAC00 \uBC1B\uB294 \uD53C\uD574\uB7C9\uC774 \uB450 \uBC30 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CursedCrown_1653554356.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_CyberneticImplants_Gold", "name": "\uC0AC\uC774\uBC84\uB124\uD2F1 \uC774\uC2DD\uC220", "desc": "\uC544\uC774\uD15C\uC744 \uC7A5\uCC29\uD55C \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uCCB4\uB825\uC744 100, \uACF5\uACA9\uB825\uC744 15% \uC5BB\uC2B5\uB2C8\uB2E4. B.F. \uB300\uAC80 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/cybernetic2.tft_set6.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_CyberneticUplink_Gold", "name": "\uC0AC\uC774\uBC84\uB124\uD2F1 \uD1B5\uC2E0", "desc": "\uC544\uC774\uD15C\uC744 \uC7A5\uCC29\uD55C \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uCCB4\uB825\uC744 100, \uB9C8\uB098 \uC7AC\uC0DD\uC744 2 \uC5BB\uC2B5\uB2C8\uB2E4. \uC5EC\uC2E0\uC758 \uB208\uBB3C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/cybernetic-uplink-ii.tft_set6_stage2.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Choreographer19_DanceParty", "name": "\uB304\uC2A4 \uD30C\uD2F0", "desc": "\uC804\uD22C\uC5D0\uC11C \uC2B9\uB9AC\uD558\uBA74 \uC0DD\uC874\uD55C \uCC54\uD53C\uC5B8 1\uBA85\uB2F9 5% \uD655\uB960\uB85C 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uBC30\uCE58\uD55C \uC548\uBB34\uAC00 1\uBA85\uB2F9 \uD655\uB960\uC774 15% \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC548\uBB34\uAC00 2\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DanceParty_1795002779-DanceParty.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_DeadlierBlades", "name": "\uCE58\uBA85\uC801\uC778 \uCE7C\uB0A0", "desc": "\uC8FD\uC74C\uC758 \uAC80 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29 \uC720\uB2DB\uC774 \uCC98\uCE58 \uAD00\uC5EC\uB97C \uB2EC\uC131\uD560 \uB54C\uB9C8\uB2E4 \uC8FD\uC74C\uC758 \uAC80\uC774 \uC601\uAD6C\uD788 \uACF5\uACA9\uB825\uC744 1% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DeadlierBlades_1788162151-T_AugmentIcon_DeadlierBlades.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_DeadlierCaps", "name": "\uB354\uC6B1 \uCE58\uBA85\uC801\uC778 \uBAA8\uC790", "desc": "\uB77C\uBC14\uB3C8\uC758 \uC8FD\uC74C\uBAA8\uC790 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB77C\uBC14\uB3C8\uC758 \uC8FD\uC74C\uBAA8\uC790\uAC00 \uB9C8\uB098 \uC7AC\uC0DD\uC744 1 \uC5BB\uACE0 \uC7A5\uCC29 \uC720\uB2DB\uC774 \uCC98\uCE58 \uAD00\uC5EC\uB97C \uB2EC\uC131\uD560 \uB54C\uB9C8\uB2E4 \uC8FC\uBB38\uB825\uC744 1% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DeadlierCaps_1788162160-T_AugmentIcon_DeadlierCaps.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_Swiftstriker19_DeathByAThousandCuts", "name": "\uB09C\uB3C4\uC9C8", "desc": "\uC2E0\uC18D\uD0C0\uACA9\uB300 \uAE30\uBCF8 \uACF5\uACA9 250\uD68C \uBC0F 1000\uD68C \uC774\uD6C4 \uC644\uC131 \uC544\uC774\uD15C \uBAA8\uB8E8 1\uAC1C\uC640 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC9C1\uC2A4\uC640 \uC720\uB098\uB77C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DeathbyaThousandCuts_1795002793-DeathbyaThousandCuts.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_DemonVision19_Deathbringer", "name": "\uC0AC\uC2E0", "desc": "\uB77D \uCC54\uD53C\uC5B8 \uB610\uB294 \uC9C0\uC625\uC758 \uC6B0\uC0C1 \uCC98\uCE58 \uAD00\uC5EC 2\uD68C\uB9C8\uB2E4 \uC601\uAD6C\uD788 \uCCB4\uB825\uC744 15, \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 2% \uC5BB\uC2B5\uB2C8\uB2E4. \uBC14\uB8E8\uC2A4, \uC62C\uB77C\uD504, \uCE74\uBC00\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Deathbringer_1795002785-Deathbringer.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Jazz19_DigOnThis", "name": "\uC774\uAC70\uB098 \uB4E4\uC5B4\uBD10", "desc": "\uC544\uAD70 \uC7AC\uC988 \uCC54\uD53C\uC5B8\uC774 \uC7AC\uC988 \uD2B9\uC131\uC73C\uB85C\uBD80\uD130 \uCCB4\uB825 \uBC0F \uD53C\uD574 \uC99D\uD3ED\uC744 220% \uB354 \uC5BB\uC2B5\uB2C8\uB2E4. \uB8E8\uC2DC\uC548\uACFC \uAC08\uB9AC\uC624\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DigonThis_1795002798-DigonThis.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_DoubleTrouble", "name": "\uBB38\uC81C\uAC00 \uB450 \uBC30", "desc": "\uC804\uC7A5\uC5D0 \uB611\uAC19\uC740 \uCC54\uD53C\uC5B8\uC774 \uC815\uD655\uD788 2\uBA85 \uC788\uB2E4\uBA74 \uAC01\uAC01 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 30%, \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 30 \uC5BB\uC2B5\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC744 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uB3D9\uC77C\uD55C 2\uC131 \uCC54\uD53C\uC5B8\uC744 1\uBA85 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/double-trouble-ii.tft_set6_stage2.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Dummify", "name": "\uD6C8\uB828 \uBD07 \uBCC0\uD658", "desc": "\uC804\uC7A5 \uBC0F \uB300\uAE30\uC11D\uC5D0 \uC788\uB294 \uBAA8\uB4E0 \uCC54\uD53C\uC5B8\uC744 \uC783\uC2B5\uB2C8\uB2E4. \uC783\uC740 \uCC54\uD53C\uC5B8 \uCCB4\uB825 \uCD1D\uD569\uC758 75%\uB97C \uC9C0\uB2CC \uD6C8\uB828 \uBD07\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD6C8\uB828 \uBD07\uC740 \uC2A4\uD14C\uC774\uC9C0\uB9C8\uB2E4 \uCCB4\uB825\uC744 1150 \uC5BB\uC2B5\uB2C8\uB2E4. \uBB34\uC791\uC704 2\uB2E8\uACC4 2\uC131 \uBE44\uD0F1\uCEE4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Dummify_1731402802-dummify_i.tft_set13.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_DuoQueue", "name": "2\uC778\uC870", "desc": "\uBB34\uC791\uC704 5\uB2E8\uACC4 2\uBA85\uACFC \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C \uBCF5\uC0AC\uBCF8 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DuoQueue_1721202892-duoqueue_ii.tft_set12.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_DuplicatorDeal", "name": "\uBCF5\uC81C\uAE30 \uAC70\uB798", "desc": "\uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 3\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB354 \uC774\uC0C1 \uCC54\uD53C\uC5B8\uC744 3\uC131\uC73C\uB85C \uB9CC\uB4E4 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DuplicatorDeal_1795003243-DuplicatorDeal.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_EarlyLearnings", "name": "\uC870\uAE30 \uAD50\uC721", "desc": "\uC544\uAD70\uC774 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 3% \uC5BB\uC2B5\uB2C8\uB2E4. \uC774 \uC218\uCE58\uB294 \uAC01 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uD6C4 1% \uC99D\uAC00\uD569\uB2C8\uB2E4. 1\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC740 \uB450 \uBC30\uB85C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_EarlyLearning.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ElectrochargeI", "name": "\uC804\uAE30 \uCDA9\uC804", "desc": "\uC544\uAD70\uC774 4\uBC88 \uACF5\uACA9\uB2F9\uD560 \uB54C\uB9C8\uB2E4 \uC8FC\uBCC0 \uC801\uC5D0\uAC8C 25~80(\uD604\uC7AC \uC2A4\uD14C\uC774\uC9C0 \uBE44\uB840)\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. (\uC7AC\uC0AC\uC6A9 \uB300\uAE30\uC2DC\uAC04 1\uCD08)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/electrocharge-i.tft_set6_stage2.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_ElectrochargeII", "name": "\uC804\uAE30 \uCDA9\uC804 II", "desc": "\uC544\uAD70\uC774 4\uBC88 \uACF5\uACA9\uB2F9\uD560 \uB54C\uB9C8\uB2E4 \uC8FC\uBCC0 \uC801\uC5D0\uAC8C 55~110(\uD604\uC7AC \uC2A4\uD14C\uC774\uC9C0 \uBE44\uB840)\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4. (\uC7AC\uC0AC\uC6A9 \uB300\uAE30\uC2DC\uAC04 1\uCD08)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/electrocharge-ii.tft_set6_stage2.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_EpicRolldown", "name": "\uC11C\uC0AC\uC801 \uC0C8\uB85C\uACE0\uCE68", "desc": "8\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uBA74 \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 20\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.\n\n2023 \uB8EC\uD14C\uB77C \uB9AC\uD3EC\uC9C0\uB4DC \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_EpicRolldown.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_Epoch", "name": "\uC0C8\uB85C\uC6B4 \uC2DC\uB300", "desc": "\uC989\uC2DC \uBC0F \uC774\uD6C4 \uB9E4 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uACBD\uD5D8\uCE58\uB97C 4 \uD68D\uB4DD\uD558\uACE0 \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68\uC744 3\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Epoch_1709769777-epoch_ii.tft_set11.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_EpochPlus", "name": "\uC0C8\uB85C\uC6B4 \uC2DC\uB300+", "desc": "\uC989\uC2DC \uBC0F \uC774\uD6C4 \uB9E4 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uACBD\uD5D8\uCE58\uB97C 8 \uD68D\uB4DD\uD558\uACE0 \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68\uC744 3\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Epochplus_1709769787-epoch_ii.tft_set11.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_ThatsThatEspresso", "name": "\uC5D0\uC2A4\uD504\uB808\uC18C", "desc": "\uACE1\uAD81 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70\uC774 \uACF5\uACA9 \uC18D\uB3C4\uB97C 10% \uC5BB\uC2B5\uB2C8\uB2E4. \uC804\uD22C \uC2DC\uC791 12\uCD08 \uD6C4\uC5D0\uB294 \uACF5\uACA9 \uC18D\uB3C4\uB97C 30%\uB9CC\uD07C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Espresso_1795002804-Espresso.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ExclusiveCustomization", "name": "\uD2B9\uBCC4 \uB9DE\uCDA4 \uC124\uC815", "desc": "\uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790, \uC790\uC11D \uC81C\uAC70\uAE30, 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEExclusiveCustomization_1752636119-exclusivecustomization_ii.tft_set15.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_ExpectedUnexpectedness", "name": "\uC608\uC0C1\uB41C \uC608\uC0C1 \uBC16\uC758 \uACB0\uACFC", "desc": "\uC989\uC2DC \uBC0F \uB2E4\uC74C 2\uBC88\uC758 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uC8FC\uC0AC\uC704\uB97C 3\uAC1C \uAD74\uB9BD\uB2C8\uB2E4. \uC8FC\uC0AC\uC704 \uB208\uC758 \uCD1D\uD569\uC5D0 \uB530\uB77C \uB2E4\uC591\uD55C \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ExpectedUnexpectedness_1731405297-addicted-to-rolling-iii.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_Expedition", "name": "\uD0D0\uC0AC", "desc": "\uB77C\uC6B4\uB4DC\uAC00 \uC2DC\uC791\uB420 \uB54C\uB9C8\uB2E4 \uB300\uAE30\uC11D \uAC00\uC7A5 \uC624\uB978\uCABD\uC5D0 \uC788\uB294 \uCC54\uD53C\uC5B8\uC744 \uC783\uC2B5\uB2C8\uB2E4. \uC774 \uBC29\uC2DD\uC73C\uB85C 33\uACE8\uB4DC \uAC00\uCE58\uC5D0 \uD574\uB2F9\uD558\uB294 \uCC54\uD53C\uC5B8\uC744 \uC783\uC73C\uBA74 \uAC15\uB825\uD55C \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC989\uC2DC 3\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Expedition_1775708014-expedition_i.tft_set17.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_ExtraBuckles", "name": "\uCD94\uAC00 \uBC84\uD074", "desc": "\uAC70\uC778\uC758 \uD5C8\uB9AC\uB760 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 75000\uC758 \uD53C\uD574\uB97C \uC785\uC73C\uBA74 2\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ComponentQuestBelt.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_FeelingLucky", "name": "\uD589\uC6B4\uC758 \uAE30\uC6B4", "desc": "12\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0 \uB3D9\uC804\uC744 \uB358\uC9D1\uB2C8\uB2E4. \uC55E\uBA74\uC774 \uB098\uC624\uBA74 4\uACE8\uB4DC\uB97C \uCD94\uAC00\uB85C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FeelingLucky_1775708028-feelinglucky_i.tft_set17.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_FeelingLuckyPlus", "name": "\uD589\uC6B4\uC758 \uAE30\uC6B4+", "desc": "18\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0 \uB3D9\uC804\uC744 \uB358\uC9D1\uB2C8\uB2E4. \uC55E\uBA74\uC774 \uB098\uC624\uBA74 6\uACE8\uB4DC\uB97C \uCD94\uAC00\uB85C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FeelingLucky_1775708028-feelinglucky_i.tft_set17.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_FighterApprentice", "name": "\uC804\uC0AC \uC218\uC2B5\uC0DD", "desc": "\uC5F0\uC2B5\uC6A9 \uC7A5\uAC11\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 3\uD68C \uD6C4 \uC1E0\uC0AC\uC2AC \uC870\uB07C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FighterApprentice_1795002425-FighterApprentice.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_FighterFlight", "name": "\uC804\uC0AC \uCD9C\uACA9", "desc": "\uC544\uAD70 \uC804\uC0AC\uC640 \uC554\uC0B4\uC790\uAC00 \uACF5\uACA9 \uC18D\uB3C4\uB97C 10% \uC5BB\uACE0 \uC774\uB3D9 \uC18D\uB3C4\uAC00 \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC774 \uD6A8\uACFC\uB294 \uCCB4\uB825\uC774 50% \uC544\uB798\uC77C \uB54C \uB450 \uBC30\uAC00 \uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FighterFlight_1795002431-FighterFlight.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_FighterFlightII", "name": "\uC804\uC0AC \uCD9C\uACA9 II", "desc": "\uC544\uAD70 \uC804\uC0AC\uC640 \uC554\uC0B4\uC790\uAC00 \uACF5\uACA9 \uC18D\uB3C4\uB97C 18% \uC5BB\uACE0 \uC774\uB3D9 \uC18D\uB3C4\uAC00 \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC774 \uD6A8\uACFC\uB294 \uCCB4\uB825\uC774 50% \uC544\uB798\uC77C \uB54C \uB450 \uBC30\uAC00 \uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FighterFlightII_1795002810-FighterFlightII.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_FindYourCenter", "name": "\uC911\uC2EC \uC7A1\uAE30", "desc": "\uC804\uBC29 \uAC00\uB85C 1\uC5F4 \uC911\uC559\uC5D0\uC11C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uB294 \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uD53C\uD574 \uC99D\uD3ED\uC744 15%, \uCD5C\uB300 \uCCB4\uB825\uC744 25% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FindYourCenter_1721786175-findyourcenter_i.tft_set12.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_Flexible", "name": "\uC720\uC5F0\uD568", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB9E4 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70\uC774 \uC7A5\uCC29\uD55C \uC0C1\uC9D5 \uD558\uB098\uB2F9 18\uC758 \uCCB4\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Flexible_1726012873-componentgrabbag-iii.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_FlowingTears", "name": "\uD750\uB974\uB294 \uB208\uBB3C", "desc": "\uC5EC\uC2E0\uC758 \uB208\uBB3C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uB9C8\uB098\uB97C 7000 \uC0AC\uC6A9\uD558\uBA74 2\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ComponentQuestTear.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_FocusedFire", "name": "\uD654\uB825 \uC9D1\uC911", "desc": "\uC544\uAD70\uC774 \uACF5\uACA9\uB825\uC744 10% \uC5BB\uC2B5\uB2C8\uB2E4. \u20605\uCD08\uB9C8\uB2E4\u2060 4% \uB354 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_MarksMan.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_IonicSpark19_ForeverBurningBrighter", "name": "\uC601\uC6D0\uD788 \uBD88\uD0C0\uB294 \uBE5B", "desc": "\uC544\uAD70 Ionic Spark \uCC54\uD53C\uC5B8\uC774 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 5% \uC5BB\uC2B5\uB2C8\uB2E4. \uC774 \uD6A8\uACFC\uB294 \uD32C\uC758 \uC120\uBB3C 50\uAC1C\uB9C8\uB2E4 1%\uC529 \uC601\uAD6C\uD788 \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC5D8\uB9AC\uC2A4, \uC720\uB098\uB77C, \uC560\uB2C8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ForeverBurningBrighter_1795002816-ForeverBurningBrighter.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ForgeAFriend", "name": "\uCE5C\uAD6C \uC0AC\uADC0\uAE30", "desc": "\uB2E4\uC74C\uC5D0 \uAD6C\uB9E4\uD558\uB294 1\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC774 3\uC131\uC73C\uB85C \uBCC0\uD569\uB2C8\uB2E4. 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ForgeaFriend_1788164441-constructacompanion_iii.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_ForgedInStrength", "name": "\uD798\uC744 \uC2E4\uC740 \uC81C\uB828", "desc": "\uBB34\uC791\uC704 \uC720\uBB3C \uC544\uC774\uD15C\uC744 1\uAC1C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCCB4\uB825\uC774 35 \uC544\uB798\uB85C \uB5A8\uC5B4\uC9C0\uBA74 \uCD94\uAC00\uB85C \uBB34\uC791\uC704 \uC720\uBB3C \uC544\uC774\uD15C 1\uAC1C, \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C, \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 3\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n2023 \uB9AC\uBBF9\uC2A4 \uB7FC\uBE14 \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ForgedInStrength.jpg", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_18_FOURcing", "name": "4\uB2E8\uACC4 \uC9D1\uC911", "desc": "\uBB34\uC791\uC704 4\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC774 \uC7A5\uCC29\uD55C \uC544\uC774\uD15C \uD558\uB098\uB2F9 \uC544\uAD70\uC774 \uCCB4\uB825\uC744 120 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FOURcing_1788161167-T_AugmentIcon_Fourcing.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_FrontlineFoundation", "name": "\uC804\uBC29\uC758 \uD1A0\uB300", "desc": "1\uB2E8\uACC4 2\uC131 \uD0F1\uCEE4 \uCC54\uD53C\uC5B8 \uBC0F \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uC9C1\uC5C5 \uD2B9\uC131\uACFC \uB3D9\uC77C\uD55C \uC0C1\uC9D5\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FrontlineFoundation_1775708536-frontlinefoundation_ii.tft_set17.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_FutureFocused", "name": "\uBBF8\uB798 \uC9D1\uC911", "desc": "\uC804\uB7B5\uAC00 \uCCB4\uB825\uC744 20 \uC783\uC9C0\uB9CC, \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 5\uD68C \uD6C4 4\uB2E8\uACC4 \uCC54\uD53C\uC5B8 3\uBA85\uACFC 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FutureFocused_1788161025-T_AugmentIcon_FutureFocused.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_GainGold", "name": "21\uACE8\uB4DC \uD68D\uB4DD", "desc": "21\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_GainGold.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_GainGoldPlus", "name": "28\uACE8\uB4DC \uD68D\uB4DD", "desc": "28\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_GainGold.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_Pentakill19_GatheringStorm", "name": "\uD3ED\uD48D\uC758 \uACB0\uC9D1", "desc": "\uD39C\uD0C0\uD0AC \uD2B9\uC131\uC73C\uB85C \uC801\uC744 \uCC98\uD615\uD560 \uB54C\uB9C8\uB2E4 \uC544\uAD70 \uD39C\uD0C0\uD0AC \uCC54\uD53C\uC5B8\uC774 \uCCB4\uB825\uC744 \uC601\uAD6C\uD788 6 \uC5BB\uC2B5\uB2C8\uB2E4. \uC62C\uB77C\uD504, \uB098\uB974, \uCE74\uC11C\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GatheringStorm_1795002821-GatheringStorm.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_GiantAndMighty", "name": "\uAC70\uB300\uD558\uACE0 \uAC15\uB825\uD55C", "desc": "\uC544\uAD70\uC758 \uD06C\uAE30\uAC00 \uCEE4\uC838 \uCCB4\uB825\uC744 225, \uCD5C\uB300 \uCCB4\uB825\uC744 10% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GiantandMighty_1721201476-giantandmighty_iii.tft_set12.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_GildedSteel", "name": "\uB3C4\uAE08 \uAC15\uCCA0", "desc": "5\uB2E8\uACC4 \uCC54\uD53C\uC5B8 2\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 5\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC744 1\uBA85 \uC774\uC0C1 \uBC30\uCE58\uD558\uBA74 \uC544\uAD70 1~4\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC774 \uB0B4\uAD6C\uB825\uC744 8% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n2025 K.O. \uCF5C\uB85C\uC138\uC6C0 \uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GildedSteel_1770163001-gildedsteel_ii.tft_16_4.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_GlassCannon_Silver", "name": "\uC720\uB9AC \uB300\uD3EC", "desc": "\uD6C4\uBC29 \uAC00\uB85C 1\uC5F4\uC5D0\uC11C \uC804\uD22C\uB97C \uC2DC\uC791\uD55C \uC544\uAD70\uC774 \uC804\uD22C \uC2DC\uC791 \uC2DC \uCCB4\uB825\uC774 80%\uB85C \uC870\uC815\uB418\uC9C0\uB9CC \uD53C\uD574 \uC99D\uD3ED\uC744 16% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GlassCannonI_1731402549-glasscannon_i.tft_set13.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_GlassCannon_Gold", "name": "\uC720\uB9AC \uB300\uD3EC II", "desc": "\uD6C4\uBC29 \uAC00\uB85C 1\uC5F4\uC5D0\uC11C \uC804\uD22C\uB97C \uC2DC\uC791\uD55C \uC544\uAD70\uC774 \uC804\uD22C \uC2DC\uC791 \uC2DC \uCCB4\uB825\uC774 80%\uB85C \uC870\uC815\uB418\uC9C0\uB9CC \uD53C\uD574 \uC99D\uD3ED\uC744 25% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GlassCannonII_1731402558-glasscannon_ii.tft_set13.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_GoldDestiny", "name": "\uAE08\uBE5B \uC6B4\uBA85", "desc": "\uBB34\uC791\uC704 \uACE8\uB4DC \uC99D\uAC15\uC744 \uC5BB\uACE0 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEGoldDestiny_1752634244-goldendestiny_ii.tft_set15.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_GoldDestinyPlus", "name": "\uAE08\uBE5B \uC6B4\uBA85+", "desc": "\uBB34\uC791\uC704 \uACE8\uB4DC \uC99D\uAC15\uC744 \uC5BB\uACE0 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEGoldDestinyPlus_1752634250-goldendestiny_ii.tft_set15.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_GoldenGamble", "name": "\uACBD\uD488 \uCD94\uCCA8", "desc": "2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0 \uB3D9\uC804\uC744 \uB358\uC9D1\uB2C8\uB2E4. \uC55E\uBA74\uC774 \uB098\uC624\uBA74 \uCC2C\uB780\uD55C \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB4B7\uBA74\uC774 \uB098\uC624\uBA74 \uC644\uC131 \uC544\uC774\uD15C \uBAA8\uB8E8 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoldenGamble_1775708886-goldengamble_iii.tft_set17.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_GoldenGamblePlus", "name": "\uACBD\uD488 \uCD94\uCCA8+", "desc": "3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0 \uB3D9\uC804\uC744 \uB358\uC9D1\uB2C8\uB2E4. \uC55E\uBA74\uC774 \uB098\uC624\uBA74 \uCC2C\uB780\uD55C \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB4B7\uBA74\uC774 \uB098\uC624\uBA74 \uC644\uC131 \uC544\uC774\uD15C \uBAA8\uB8E8 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoldenGamblePlus_1775708891-goldengamble_iii.tft_set17.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_GoldenGamblePlusPlus", "name": "\uACBD\uD488 \uCD94\uCCA8++", "desc": "6\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0 \uB3D9\uC804\uC744 \uB358\uC9D1\uB2C8\uB2E4. \uC55E\uBA74\uC774 \uB098\uC624\uBA74 \uCC2C\uB780\uD55C \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB4B7\uBA74\uC774 \uB098\uC624\uBA74 \uC644\uC131 \uC544\uC774\uD15C \uBAA8\uB8E8 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoldenGamblePlusPlus_1775708897-goldengamble_iii.tft_set17.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_GoodForSomethingI", "name": "\uB2E4 \uC4F8 \uB370\uAC00 \uC788\uB2E4\uB2C8\uAE4C", "desc": "\uC544\uC774\uD15C\uC744 \uC7A5\uCC29\uD558\uC9C0 \uC54A\uC740 \uCC54\uD53C\uC5B8\uC774 \uC0AC\uB9DD\uD558\uBA74 45% \uD655\uB960\uB85C 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoodForSomethingSilver_1699837889-good-for-something-i.tft_set10.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_GoodFOURtune", "name": "\uD589\uC6B4\uC758 4\uB2E8\uACC4", "desc": "4\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8\uC73C\uB85C \uAD6C\uC131\uB41C \uC0C1\uC810\uC744 \uC5FD\uB2C8\uB2E4. \uD558\uB098\uB9CC \uAD6C\uB9E4\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. 16\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoodFOURtune_1795002826-GoodFOURtune.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_GroupHugI", "name": "\uB2E8\uCCB4 \uD3EC\uC639", "desc": "\uC804\uD22C \uC2DC\uC791: \uC544\uAD70\uC774 \uB2E4\uB978 \uC778\uC811\uD55C \uC544\uAD70\uC5D0\uAC8C \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 7 \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uC774 \uD6A8\uACFC\uB294 \uC911\uCCA9\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GroupHug1_1775708086-grouphug1_i.tft_set17.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_GroupHugII", "name": "\uB2E8\uCCB4 \uD3EC\uC639 II", "desc": "\uC804\uD22C \uC2DC\uC791: \uC544\uAD70\uC774 \uB2E4\uB978 \uC778\uC811\uD55C \uC544\uAD70\uC5D0\uAC8C \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 10 \uBD80\uC5EC\uD569\uB2C8\uB2E4. \uC774 \uD6A8\uACFC\uB294 \uC911\uCCA9\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GroupHug2_1775708721-grouphug2_ii.tft_set17.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_HardBargain", "name": "\uC720\uB9AC\uD55C \uC870\uAC74", "desc": "\uACF5\uB3D9 \uC120\uD0DD \uBCF4\uC0C1\uC744 \uC120\uD0DD\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uACF5\uB3D9 \uC120\uD0DD \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uCD94\uAC00\uB85C \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825\uC744 6 \uC5BB\uACE0 8\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\uACF5\uB3D9 \uC120\uD0DD \uBCF4\uC0C1\uC744 \uC120\uD0DD\uD558\uC9C0 \uC54A\uC73C\uBA74 \uC120\uD0DD\uB418\uC9C0 \uC54A\uC740 \uCC54\uD53C\uC5B8\uACFC \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uC544\uC774\uD15C\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEHardBargain_1752635019-hardbargain_ii.tft_set15.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_HardCommit", "name": "\uADF9\uC9C4\uD55C \uD5CC\uC2E0", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC989\uC2DC \uBC0F \uAC01 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uC774 \uBB34\uC791\uC704 \uC0C1\uC9D5\uC758 \uD2B9\uC131\uC744 \uBCF4\uC720\uD55C 1\uC131 \uCC54\uD53C\uC5B8\uACFC 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC758 \uB2E8\uACC4\uB294 \uC2A4\uD14C\uC774\uC9C0\uC640 \uB3D9\uC77C\uD558\uBA70 \uCD5C\uB300 5\uC785\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HardCommit_1721201577-hardcommit_iii.tft_set12.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_HealingOrbsI", "name": "\uD68C\uBCF5\uC758 \uAD6C", "desc": "\uC801\uC774 \uC0AC\uB9DD\uD558\uBA74 \uC8FC\uBCC0 \uC544\uAD70 1\uBA85\uC774 \uCCB4\uB825\uC744 250 \uD68C\uBCF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HealingOrbsI_1685414532-Healing-Orbs-I.TFT_Set9.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_HealingOrbsII", "name": "\uD68C\uBCF5\uC758 \uAD6C II", "desc": "\uC801\uC774 \uC0AC\uB9DD\uD558\uBA74 \uC8FC\uBCC0 \uC544\uAD70 1\uBA85\uC774 \uCCB4\uB825\uC744 575 \uD68C\uBCF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HealingOrbsII_1685414544-Healing-Orbs-II.TFT_Set9.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_HeartOfSteel", "name": "\uAC15\uCCA0\uC758 \uC2EC\uC7A5", "desc": "\uAD73\uAC74\uD55C \uC2EC\uC7A5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29 \uC720\uB2DB\uC774 \uC804\uD22C\uC5D0\uC11C 10\uCD08 \uC0DD\uC874\uD560 \uB54C\uB9C8\uB2E4 \uAD73\uAC74\uD55C \uC2EC\uC7A5\uC774 \uC601\uAD6C\uD788 \uCD5C\uB300 \uCCB4\uB825\uC744 18 \uCD94\uAC00\uB85C \uC81C\uACF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_WarmogsBuckle.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_19_HeartsteelCirclet", "name": "HEARTSTEEL \uBA38\uB9AC\uB760", "desc": "HEARTSTEEL \uC0C1\uC9D5, \uC5F0\uC2B5\uC6A9 \uC7A5\uAC11, \uD06C\uC0B0\uD14C, \uC774\uC988\uB9AC\uC5BC\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeartsteelCirclet_1795003248-HeartsteelCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_HeartsteelCrown", "name": "HEARTSTEEL \uC655\uAD00", "desc": "HEARTSTEEL \uC0C1\uC9D5, \uAD73\uAC74\uD55C \uC2EC\uC7A5, \uD06C\uC0B0\uD14C, \uCF00\uC778\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeartsteelCrown_1795003263-HeartsteelCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_HedgeFund", "name": "\uD5E4\uC9C0 \uD380\uB4DC", "desc": "22\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCD5C\uB300 \uC774\uC790\uAC00 10\uACE8\uB4DC\uB85C \uC99D\uAC00\uD588\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HedgeFund_1699851037-richgetricher3.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_HeroicGrabBag", "name": "\uC601\uC6C5 \uAFB8\uB7EC\uBBF8", "desc": "\uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 6\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Heroicgrabbag_1699838238-heroic-grab-bag-ii.tft_set10.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_HeroicGrabBagPlus", "name": "\uC601\uC6C5 \uAFB8\uB7EC\uBBF8+", "desc": "\uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 8\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeroicgrabbagPlus_1744786636-Heroicgrabbag_1699838238-heroic-grab-bag-ii.tft_set10.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_HeroicGrabBagPlusPlus", "name": "\uC601\uC6C5 \uAFB8\uB7EC\uBBF8++", "desc": "\uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 14\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeroicgrabbagPlusPlus_1744786736-Heroicgrabbag_1699838238-heroic-grab-bag-ii.tft_set10.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_Renegade19_HighRolling", "name": "\uAC04 \uD070 \uB3C4\uBC15", "desc": "\uBB34\uBC95\uC790\uAC00 \uC801\uC744 \uCC98\uCE58\uD560 \uB54C\uB9C8\uB2E4 \uCE58\uBA85\uD0C0 \uD655\uB960\uC5D0 \uBE44\uB840\uD574 \uC77C\uC815 \uD655\uB960\uB85C \uC804\uB9AC\uD488\uC744 \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4. \uC804\uB9AC\uD488\uC758 \uAC00\uCE58\uC5D0\uB3C4 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB418\uC5B4 \uB354 \uB9CE\uC740 \uC804\uB9AC\uD488\uC744 \uC81C\uACF5\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uD0A4\uC544\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HighRolling_1795002832-HighRolling.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_19_HitmakerCirclet", "name": "\uC2A4\uD0C0 \uC81C\uC870\uAE30 \uBA38\uB9AC\uB760", "desc": "\uC2A4\uD0C0 \uC81C\uC870\uAE30 \uC0C1\uC9D5, B.F. \uB300\uAC80, \uC138\uB098, \uB8E8\uC2DC\uC548\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HitmakerCirclet_1795003277-HitmakerCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_HitmakerCrown", "name": "\uC2A4\uD0C0 \uC81C\uC870\uAE30 \uC655\uAD00", "desc": "\uC2A4\uD0C0 \uC81C\uC870\uAE30 \uC0C1\uC9D5, \uBB34\uD55C\uC758 \uB300\uAC80, \uC138\uB098, \uB8E8\uC2DC\uC548\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HitmakerCrown_1795003282-HitmakerCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_HoldTheLine", "name": "\uC9C4\uD615 \uC720\uC9C0", "desc": "\uD6C4\uBC29 \uAC00\uB85C 2\uC5F4\uC5D0 \uC788\uB294 \uC544\uAD70\uC774 \uC804\uBC29\uC5D0\uC11C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uB294 \uC544\uAD70 \uD55C \uBA85\uB2F9 \uC8FC\uBB38\uB825\uC744 11%, \uACF5\uACA9\uB825\uC744 11% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEHoldTheLine_1752636870-holdtheline_iii.tft_set15.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_Hustler", "name": "\uC218\uC644\uAC00", "desc": "\uC774\uC790\uAC00 \uC5C6\uB294 \uB300\uC2E0 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uB77C\uC6B4\uB4DC\uB97C \uC2DC\uC791\uD560 \uB54C\uB9C8\uB2E4 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC989\uC2DC 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uC774\uC790\uB294 \uC800\uCD95\uD55C 10\uACE8\uB4DC\uB2F9 \uCD94\uAC00\uB85C \uD68D\uB4DD\uD558\uB294 \uACE8\uB4DC\uC785\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HyperRoll_1654642668.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_19_IllBeatsCirclet", "name": "\uC77C\uB958 \uBE44\uD2B8 \uBA38\uB9AC\uB760", "desc": "\uC77C\uB958 \uBE44\uD2B8 \uC0C1\uC9D5, \uC5EC\uC2E0\uC758 \uB208\uBB3C, \uB4DC\uB808\uC774\uBE10\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IllbeatsCirclet_1795003287-IllbeatsCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_IllBeatsCrown", "name": "\uC77C\uB958 \uBE44\uD2B8 \uC655\uAD00", "desc": "\uC77C\uB958 \uBE44\uD2B8 \uC0C1\uC9D5, B.F. \uB300\uAC80, \uB4DC\uB808\uC774\uBE10\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IllbeatsCrown_1795003292-IllbeatsCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_Classical19_CombatAugment", "name": "\uBD88\uBA78\uB85C \uB0A8\uC744 \uBB34\uB300", "desc": "\uCC98\uC74C\uC73C\uB85C \uC0AC\uB9DD\uD558\uB294 \uC544\uAD70 3\uBA85\uC774 \uC870\uAC01\uC0C1\uC73C\uB85C \uBCC0\uD569\uB2C8\uB2E4. \uC870\uAC01\uC0C1\uC774 \uC0AC\uB9DD\uD558\uBA74 \uC778\uC811\uD55C \uC801\uC744 4\uCD08 \uB3D9\uC548 \uB9E4\uB8CC\uC2DC\uD0B5\uB2C8\uB2E4. \uCE74\uD0C0\uB9AC\uB098\uC640 \uB808\uB098\uD0C0 \uAE00\uB77C\uC2A4\uD06C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ImmortalizedinTheater_1795002837-ImmortalizedinTheater.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_InfinityProtection", "name": "\uBB34\uD55C\uD55C \uBCF4\uD638", "desc": "\uC989\uC2DC 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC2A4\uD14C\uC774\uC9C0 3-7\uC5D0\uC11C \uBB34\uD55C\uD55C \uC0BC\uC704\uC77C\uCCB4 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uBB34\uD55C\uD55C \uC0BC\uC704\uC77C\uCCB4\uAC00 \uAC19\uC740 \uAC00\uB85C \uC5F4\uC5D0 \uC788\uB294 \uC544\uAD70\uC5D0\uAC8C \uCCB4\uB825\uC758 15%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4.\n\n2023 \uAD34\uBB3C \uC2B5\uACA9! \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_InfinityProtection.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_InvestedPlus", "name": "\uD22C\uC790+", "desc": "26\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC01 \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC, 50\uACE8\uB4DC\uB97C \uBAA8\uC740 \uC0C1\uD0DC\uC5D0\uC11C \uCD08\uACFC 10\uACE8\uB4DC\uB9C8\uB2E4 \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 1\uD68C \uD68D\uB4DD\uD569\uB2C8\uB2E4. (\uCD5C\uB300 80\uACE8\uB4DC)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/InvestedPlus_1721697392-invested-iii.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_InvestedPlusPlus", "name": "\uD22C\uC790++", "desc": "45\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC01 \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC, 50\uACE8\uB4DC\uB97C \uBAA8\uC740 \uC0C1\uD0DC\uC5D0\uC11C \uCD08\uACFC 10\uACE8\uB4DC\uB9C8\uB2E4 \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 1\uD68C \uD68D\uB4DD\uD569\uB2C8\uB2E4. (\uCD5C\uB300 80\uACE8\uB4DC)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/InvestedPlusPlus_1721697405-invested-iii.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_InvestmentStrategyI", "name": "\uD22C\uC790 \uC804\uB7B5", "desc": "\uC774\uC790\uB85C \uD68D\uB4DD\uD55C \uACE8\uB4DC\uB2F9 \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uC601\uAD6C\uC801\uC73C\uB85C \uCD5C\uB300 \uCCB4\uB825\uC744 8 \uC5BB\uC2B5\uB2C8\uB2E4. \uC989\uC2DC 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/InvestmentStrategyI_1731404710-investmentstrategy_ii.tft_set13.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_InvestmentStrategy", "name": "\uD22C\uC790 \uC804\uB7B5 II", "desc": "\uC774\uC790\uB85C \uD68D\uB4DD\uD55C \uACE8\uB4DC\uB2F9 \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uC601\uAD6C\uC801\uC73C\uB85C \uCD5C\uB300 \uCCB4\uB825\uC744 10 \uC5BB\uC2B5\uB2C8\uB2E4. \uCD5C\uB300 \uC774\uC790\uAC00 2 \uC99D\uAC00\uD588\uC2B5\uB2C8\uB2E4. \uC989\uC2DC 6\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/InvestmentStrategyII_1731404720-investmentstrategy_iii.tft_set13.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_IonicSparkCirclet", "name": "Ionic Spark \uBA38\uB9AC\uB760", "desc": "Ionic Spark \uC0C1\uC9D5, \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774, \uBE0C\uB77C\uC774\uC5B4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IonicSparkCirclet_1795003297-IonicSparkCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_IonicSparkCrown", "name": "Ionic Spark \uC655\uAD00", "desc": "Ionic Spark \uC0C1\uC9D5, \uC74C\uC804\uC790 \uB9DD\uD1A0, \uC5D8\uB9AC\uC2A4, \uC560\uB2C8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IonicSparkCrown_1795003302-IonicSparkCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_IronAssets", "name": "\uC720\uC6A9\uD55C \uAE08\uC18D", "desc": "\uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8 1\uAC1C\uC640 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IronAssets_1685416406-Iron-Assets-I.TFT_Set9.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_ItsMeBaby", "name": "\uC774 \uBAB8 \uB4F1\uC7A5", "desc": "\uC6B0\uCE21 \uD558\uB2E8 \uBAA8\uC11C\uB9AC\uC5D0 \uCC54\uD53C\uC5B8\uC2ED \uCE78\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD574\uB2F9 \uCE78\uC5D0 \uC788\uB294 \uCC54\uD53C\uC5B8\uC740 \uD53C\uD574 \uC99D\uD3ED\uC744 15%, \uACF5\uACA9 \uC18D\uB3C4\uB97C 15% \uC5BB\uACE0 \uCC98\uCE58 \uAD00\uC5EC 5\uD68C\uB9C8\uB2E4 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4.\n\n2026 \uC2E0\uD654\uC640 \uC804\uC124 \uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ItsMeBaby_1788161502-T_AugmentIcon_itsmebaby.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_ItemGrabBag", "name": "\uC544\uC774\uD15C \uAFB8\uB7EC\uBBF8", "desc": "\uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/itemgrabbag1.tft_set6.png", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_19_HundredPercentChanceOfSlay", "name": "\uBB34\uB300\uB97C \uC7A5\uC545\uD560 \uD655\uB960 100%", "desc": "\uCE74\uC774\uC0AC\uC640 \uC774\uBE14\uB9B0\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uCE74\uC774\uC0AC\uAC00 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCE74\uC774\uC0AC\uC640 \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC774\uBE14\uB9B0\uC774 \uCE58\uBA85\uD0C0 \uD655\uB960\uC744 3% \uC5BB\uC2B5\uB2C8\uB2E4. 100%\uC77C \uB54C, \uC774\uBE14\uB9B0\uC740 \uCCB4\uB825\uC774 12% \uC544\uB798\uC778 \uC801\uC744 \uCC98\uD615\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/UnknownAugment2.jpg", "tier": "gold", "effects": {}, "category": "trait" }, { "apiName": "DA_19_JazzCirclet", "name": "\uC7AC\uC988 \uBA38\uB9AC\uB760", "desc": "\uC7AC\uC988 \uC0C1\uC9D5, \uACE1\uAD81, \uBC14\uB4DC, 2\uC131 \uB8E8\uC2DC\uC548\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/JazzCirclet_1795003319-JazzCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_JazzCrown", "name": "\uC7AC\uC988 \uC655\uAD00", "desc": "\uC7AC\uC988 \uC0C1\uC9D5, \uC815\uB839\uC758 \uD615\uC0C1, \uAC08\uB9AC\uC624, \uB8E8\uC2DC\uC548\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/JazzCrown_1795003324-JazzCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_KDACirclet", "name": "K/DA \uBA38\uB9AC\uB760", "desc": "K/DA \uC0C1\uC9D5, \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774, \uCE74\uC774\uC0AC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KDACirclet_1795003329-KDACirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_KDACrown", "name": "K/DA \uC655\uAD00", "desc": "K/DA \uC0C1\uC9D5, \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774, \uB2C8\uCF54, \uADF8\uB77C\uAC00\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KDACrown_1795003334-KDACrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_KeepingTempo", "name": "\uD15C\uD3EC \uC720\uC9C0", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC2B9\uB9AC \uD6C4 \uBB34\uB8CC \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KeepingTempo_1795002445-KeepingTempo.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_KickStart", "name": "\uC2DC\uB3D9 \uAC78\uAE30", "desc": "\uBB34\uC791\uC704 2\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uACFC 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KickStart_1775708108-kickstart_i.tft_set17.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_Kingslayer", "name": "\uAD6D\uC655\uC2DC\uD574\uC790", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uC2B9\uB9AC \uD6C4 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC0C1\uB300 \uD50C\uB808\uC774\uC5B4\uC758 \uCCB4\uB825\uC774 \uB354 \uB192\uC558\uB2E4\uBA74, \uB300\uC2E0 6\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Kingslayer_1731402352-kingslayer_i.tft_set13.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_KnowledgeDownloadI", "name": "\uC9C0\uC2DD \uB2E4\uC6B4\uB85C\uB4DC", "desc": "\uACBD\uD5D8\uCE58\uB97C 20 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KnowledgeDownload_1795002460-KnowledgeDownload.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_KnowledgeDownloadII", "name": "\uC9C0\uC2DD \uB2E4\uC6B4\uB85C\uB4DC II", "desc": "\uACBD\uD5D8\uCE58\uB97C 30 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KnowledgeDownloadII_1795002842-KnowledgeDownloadII.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_LateGameScaling", "name": "\uD6C4\uBC18 \uC131\uC7A5", "desc": "\uB9E4 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC \uACBD\uD5D8\uCE58\uB97C 2 \uC5BB\uC2B5\uB2C8\uB2E4. \uC544\uAD70 5\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC774 \uCCB4\uB825\uC744 12%, \uACF5\uACA9 \uC18D\uB3C4\uB97C 12% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n2025 \uC0AC\uC774\uBC84 \uC2DC\uD2F0 \uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_LateGameScaling.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_LateGameSpecialist", "name": "\uD6C4\uBC18 \uC804\uBB38\uAC00", "desc": "9\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uBA74 27\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LategameSpecialist_1653546811.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_LatentForge", "name": "\uC2E0\uC911\uD55C \uC81C\uC791", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 8\uD68C \uD6C4 \uC720\uBB3C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LongTimeCrafting_1685601347-long-time-crafting-i.tft_set9.png", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_LegionOfThrees", "name": "3\uB2E8\uACC4 \uAD70\uB2E8", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 3\uB2E8\uACC4 \uCC54\uD53C\uC5B8 \uBC0F \uC0C1\uC9D5\uC744 \uC7A5\uCC29\uD55C \uBAA8\uB4E0 \uC544\uAD70\uC774 \uCCB4\uB825\uC744 150, \uACF5\uACA9 \uC18D\uB3C4\uB97C 12% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n2021 \uC2EC\uD310 \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_LegionOfThrees.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_LevelUp", "name": "\uB808\uBCA8 \uC5C5!", "desc": "\uACBD\uD5D8\uCE58\uB97C \uAD6C\uB9E4\uD558\uBA74 2\uC758 \uCD94\uAC00 \uACBD\uD5D8\uCE58\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uC989\uC2DC 8 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/levelup3.tft_set6.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_IonicSpark19_LightUpTheSky", "name": "\uD558\uB298\uC744 \uC218\uB193\uB294 \uBD88\uAF43", "desc": "3\uCD08\uB9C8\uB2E4 \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB192\uC740 \uC801 3\uBA85\uC774 \uCD5C\uB300 \uCCB4\uB825\uC758 5%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574 \uBC0F \uC804\uC7A5\uC5D0 \uBC30\uCE58\uD55C Ionic Spark \uCC54\uD53C\uC5B8 \uD558\uB098\uB2F9 1%\uC758 \uCD94\uAC00 \uD53C\uD574\uB97C \uC785\uC2B5\uB2C8\uB2E4. \uC5D8\uB9AC\uC2A4, \uC720\uB098\uB77C, \uC560\uB2C8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LightuptheSky_1795002848-LightuptheSky.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_LivingForge", "name": "\uAC04\uC774 \uB300\uC7A5\uAC04", "desc": "\uC9C0\uAE08 \uADF8\uB9AC\uACE0 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 10\uBC88\uB9C8\uB2E4 \uC720\uBB3C \uBAA8\uB8E8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LivingForge_1653545956.png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_LuckyGloves", "name": "\uD589\uC6B4\uC758 \uC7A5\uAC11", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11\uC774 \uD56D\uC0C1 \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD5C\uC801\uC758 \uC544\uC774\uD15C\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4. \uC5F0\uC2B5\uC6A9 \uC7A5\uAC11 2\uAC1C\uC640 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LuckyGloves_1661401690-lucky-gloves-iii%20(1).png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_LuckyGlovesPlus", "name": "\uD589\uC6B4\uC758 \uC7A5\uAC11+", "desc": "\uB3C4\uC801\uC758 \uC7A5\uAC11\uC774 \uD56D\uC0C1 \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uCD5C\uC801\uC758 \uC544\uC774\uD15C\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4. \uC9C0\uAE08 \uC5F0\uC2B5\uC6A9 \uC7A5\uAC11 2\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 4\uD68C \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LuckyGlovesPlus_1696975570-LuckyGloves_1661401690-lucky-gloves-iii%20(1).png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_LuxurySubscription", "name": "\uD638\uD654\uB85C\uC6B4 \uC815\uAE30 \uAD6C\uB3C5", "desc": "5\uB2E8\uACC4 \uCC54\uD53C\uC5B8, 1\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8, 5\uACE8\uB4DC\uAC00 \uD3EC\uD568\uB41C \uAFB8\uB7EC\uBBF8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uB2E4\uC74C 2\uBC88\uC758 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uAFB8\uB7EC\uBBF8\uB97C \uB2E4\uC2DC \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_LuxurySubscription.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_MadScience", "name": "\uBBF8\uCE5C \uACFC\uD559", "desc": "\uAC01 \uC544\uAD70\uC774 \uBB34\uC791\uC704\uB85C \uCEE4\uC9C0\uAC70\uB098 \uC791\uC544\uC9D1\uB2C8\uB2E4.\n\n\uCEE4\uC9C4 \uC544\uAD70\uC740 \uCD5C\uB300 \uCCB4\uB825\uC744 12%, \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 16% \uC5BB\uC2B5\uB2C8\uB2E4. \uC791\uC544\uC9C4 \uC544\uAD70\uC740 \uB0B4\uAD6C\uB825\uC744 11%, \uACF5\uACA9 \uC18D\uB3C4\uB97C 16% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MadScience_1795003349-MadScience.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_MagicRoll", "name": "\uB9C8\uBC95 \uC8FC\uC0AC\uC704", "desc": "\uC8FC\uC0AC\uC704 3\uAC1C\uB97C \uAD74\uB9BD\uB2C8\uB2E4. \uACB0\uACFC \uCD1D\uD569\uC5D0 \uB530\uB77C \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AMagicRoll_1731403555-a-magical-roll-ii.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_MakeshiftArmorI", "name": "\uC784\uC2DC\uBCC0\uD1B5 \uBC29\uC5B4\uAD6C", "desc": "\uC544\uC774\uD15C\uC774 \uC5C6\uB294 \uCC54\uD53C\uC5B8\uC774 \uBC29\uC5B4\uB825\uACFC \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 30 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/makeshift1.tft_set6.png", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_MakeshiftArmorII", "name": "\uC784\uC2DC\uBCC0\uD1B5 \uBC29\uC5B4\uAD6C II", "desc": "\uC544\uC774\uD15C\uC774 \uC5C6\uB294 \uCC54\uD53C\uC5B8\uC774 \uBC29\uC5B4\uB825\uACFC \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 55 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/makeshift2.tft_set6.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Augment19_Manager_ManagementTrack", "name": "\uB9E4\uB2C8\uC9C0\uBA3C\uD2B8\uC758 \uAE38", "desc": "\uB9E4\uB2C8\uC800 \uC0C1\uC9D5\uACFC \uB808\uC624\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC774 \uB9E4\uB2C8\uC800\uB85C\uBD80\uD130 \uCD94\uAC00 \uD6A8\uACFC\uB97C \uC5BB\uC73C\uBA74 50% \uD655\uB960\uB85C 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uB9E4\uB2C8\uC800 \uD2B9\uC131\uC73C\uB85C 35\uACE8\uB4DC\uB97C \uBAA8\uC73C\uBA74 \uBB38\uB3C4 \uBC15\uC0AC\uC640 \uC6CC\uBAA8\uADF8\uC758 \uAC11\uC637\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ManagementTrack_1795003354-ManagementTrack.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_ManagerCirclet", "name": "\uB9E4\uB2C8\uC800 \uBA38\uB9AC\uB760", "desc": "\uB9E4\uB2C8\uC800 \uC0C1\uC9D5, \uC1E0\uC0AC\uC2AC \uC870\uB07C, \uB808\uC624\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ManagerCirclet_1795003360-ManagerCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_MarksmanApprentice", "name": "\uC6D0\uAC70\uB9AC \uB51C\uB7EC \uC218\uC2B5\uC0DD", "desc": "\uACE1\uAD81\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 3\uD68C \uD6C4 B.F. \uB300\uAC80\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MarksmanApprentice_1795002477-MarksmanApprentice.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_MaxBuild", "name": "\uADF9\uB300\uD654 \uBE4C\uB4DC", "desc": "\uBB34\uB8CC \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 10\uD68C \uC5BB\uC2B5\uB2C8\uB2E4. 9\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uBA74 \uBB34\uB8CC \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 3\uD68C \uC5BB\uACE0 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n2020 \uAC24\uB7ED\uC2DC \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_MaxBuild.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_Min_Max", "name": "\uCD5C\uC801\uD654", "desc": "\uD669\uAE08 \uC544\uC774\uD15C \uC81C\uAC70\uAE30, \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 4\uAC1C, 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_MinMaxer.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_MissedConnections", "name": "\uC5F0\uACB0 \uBD88\uAC00", "desc": "1\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uC758 \uBCF5\uC0AC\uBCF8\uC744 1\uBA85\uC529 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MissedConnections_1685416255-Missed-Connections-I.TFT_Set9.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_MoneyHungry_NotBroken", "name": "\uB3C8\uB3C5", "desc": "\uC989\uC2DC 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0, \uC774\uD6C4 \uB9E4 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uBA74 \uC804\uB7B5\uAC00 \uD06C\uAE30\uAC00 \uCEE4\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MoneyHungry_1775708599-moneyhungry1_ii.tft_set17.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_MoneyHungryPlus", "name": "\uB3C8\uB3C5+", "desc": "\uC989\uC2DC 13\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0, \uC774\uD6C4 \uB9E4 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uBA74 \uC804\uB7B5\uAC00 \uD06C\uAE30\uAC00 \uCEE4\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MoneyHungryPlus_1787905836-moneyhungry2_ii.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_MoneyMonsoon", "name": "\uB3C8 \uD3ED\uD48D", "desc": "\uC989\uC2DC \uBC0F \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_MoneyMonsoon.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_NestingAnvils", "name": "\uB9C8\uD2B8\uB8CC\uC2DC\uCE74 \uBAA8\uB8E8", "desc": "\uC720\uBB3C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uBAA8\uB8E8\uB97C \uC5F4\uBA74 \uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD68D\uB4DD\uD55C \uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8\uB97C \uC5F4\uBA74 6\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NestingAnvils_1788162205-T_AugmentIcon_NestingAnvils.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_NestingAnvilsPlus", "name": "\uB9C8\uD2B8\uB8CC\uC2DC\uCE74 \uBAA8\uB8E8+", "desc": "\uC720\uBB3C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uBAA8\uB8E8\uB97C \uC5F4\uBA74 \uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD68D\uB4DD\uD55C \uC870\uD569 \uC544\uC774\uD15C \uBAA8\uB8E8\uB97C \uC5F4\uBA74 8\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NestingAnvilsPlus_1788162211-T_AugmentIcon_NestingAnvils.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_NoScoutNoPivot", "name": "\uB2E8\uC77C \uC870\uD569 \uC0AC\uC218", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0 \uCC38\uC5EC\uD55C \uCC54\uD53C\uC5B8\uC740 \uB300\uAE30\uC11D\uC5D0 \uB193\uAC70\uB098 \uD310\uB9E4\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uD6C4 \uCCB4\uB825\uC744 1%, \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 1% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NOSCOUTNOPIVOT_1731403437-noscoutnopivot_ii.tft_set13.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_OneBuffTwoBuff", "name": "\uBD89\uACE0 \uD478\uB978 \uD6A8\uACFC", "desc": "\uBD89\uC740 \uB369\uAD74\uC815\uB839, \uD478\uB978 \uD30C\uC218\uAFBC, \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30\uB97C 1\uAC1C\uC529 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OneBuffTwoBuff_1731405363-onebufftwobuff_iii.tft_set13.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_OneTwosThree", "name": "\uD558\uB098, \uB458, \uC14B", "desc": "1\uB2E8\uACC4 \uCC54\uD53C\uC5B8 2\uBA85, 2\uB2E8\uACC4 \uCC54\uD53C\uC5B8 2\uBA85, 3\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OneTwosThree_1686277287-threes-company-i.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_OneTwoFive", "name": "\uD558\uB098, \uB458, \uB2E4\uC12F!", "desc": "\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C, 2\uACE8\uB4DC, \uBB34\uC791\uC704 5\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OneTwoFive_1685412487-One-Two-Five-I.TFT_Set9.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_IonicSpark19_OurHeartsAligned", "name": "\uD558\uB098\uB41C \uB9C8\uC74C\uC73C\uB85C", "desc": "Ionic Spark \uCC54\uD53C\uC5B8\uB4E4\uC774 \uB9C8\uB098\uB97C \uCD1D 650 \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uAC01\uAC01 6\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 10%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uC5D8\uB9AC\uC2A4, \uC720\uB098\uB77C, \uC560\uB2C8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OurHeartsAligned_1795002854-OurHeartsAligned.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_TrueDamage19_PainIntoPassion", "name": "\uACE0\uD1B5\uC744 \uC5F4\uC815\uC73C\uB85C", "desc": "A\uBA74\uC5D0\uC11C\uB294 True Damage \uCC54\uD53C\uC5B8\uC774 \uC218\uC9D1\uD55C \uBC18\uC9DD\uC774 30\uAC1C\uB9C8\uB2E4 \uACF5\uACA9 \uC18D\uB3C4\uB97C 1%, \uCCB4\uB825\uC744 10 \uC5BB\uC2B5\uB2C8\uB2E4. B\uBA74\uC5D0\uC11C\uB294 \uC804\uD22C \uD328\uBC30 \uD6C4 3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uCF00\uB128, \uD0A4\uC544\uB098, \uC138\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PainintoPassion_1795003365-PainintoPassion.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_PandorasBench", "name": "\uD310\uB3C4\uB77C\uC758 \uB300\uAE30\uC11D", "desc": "\uB77C\uC6B4\uB4DC\uAC00 \uC2DC\uC791\uB420 \uB54C\uB9C8\uB2E4 \uB300\uAE30\uC11D \uAC00\uC7A5 \uC624\uB978\uCABD 3\uBA85\uC758 \uCC54\uD53C\uC5B8\uC774 \uB3D9\uC77C\uD55C \uB2E8\uACC4\uC758 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC73C\uB85C \uBCC0\uC2E0\uD569\uB2C8\uB2E4. 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PandorasBench_1788161180-T_AugmentIcon_Pandoras_Bench.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_PandorasBox", "name": "\uD310\uB3C4\uB77C\uC758 \uC0C1\uC790", "desc": "\uC804\uC7A5\uC758 \uCC54\uD53C\uC5B8\uB4E4\uC774 1\uB2E8\uACC4 \uB354 \uB192\uC740 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC73C\uB85C \uC601\uAD6C\uD788 \uBC14\uB01D\uB2C8\uB2E4. (\uCD5C\uB300 5\uB2E8\uACC4) \uC774\uD6C4 \uBAA8\uB4E0 \uC544\uC774\uD15C\uC744 \uC7AC\uC870\uD569\uD558\uACE0, \uBB34\uC791\uC704 \uACE8\uB4DC \uC99D\uAC15\uC744 \uC5BB\uACE0, \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PandorasBox_1795003370-PandorasBox.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_PandorasItemsI", "name": "\uD310\uB3C4\uB77C\uC758 \uC544\uC774\uD15C", "desc": "\uB77C\uC6B4\uB4DC \uC2DC\uC791: \uB300\uAE30\uC11D\uC758 \uC544\uC774\uD15C\uC774 \uBB34\uC791\uC704\uB85C \uBCC0\uD569\uB2C8\uB2E4.\n\n\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/pandora1.tft_set6.png", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_PandorasItemsIIPlus", "name": "\uD310\uB3C4\uB77C\uC758 \uC544\uC774\uD15C II+", "desc": "\uB77C\uC6B4\uB4DC \uC2DC\uC791: \uB300\uAE30\uC11D\uC758 \uC544\uC774\uD15C\uC774 \uBB34\uC791\uC704\uB85C \uBCC0\uD569\uB2C8\uB2E4.\n\n\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C\uC640 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PandorasItems2_1685602633-pandora2.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_PandorasItemsIII", "name": "\uD310\uB3C4\uB77C\uC758 \uC544\uC774\uD15C III", "desc": "\uB77C\uC6B4\uB4DC \uC2DC\uC791: \uB300\uAE30\uC11D\uC758 \uC544\uC774\uD15C\uC774 \uBB34\uC791\uC704\uB85C \uBCC0\uD569\uB2C8\uB2E4.\n\n\uCC2C\uB780\uD55C \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PandorasRadiantBox_1685603308-pandora3.png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_PartialAscension", "name": "\uBD88\uC644\uC804\uD55C \uCD08\uC6D4", "desc": "\uC804\uD22C \uC2DC\uC791 12\uCD08 \uD6C4, \uC544\uAD70\uC774 \uD53C\uD574 \uC99D\uD3ED\uC744 20% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Commander_PartialAscension_1685598205-ascension1.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_PatienceIsAVirtue", "name": "\uCC38\uB294 \uC790\uC5D0\uAC8C \uBCF5\uC744", "desc": "\uC989\uC2DC \uC0C8\uB85C\uACE0\uCE68\uC744 5\uD68C \uC5BB\uC2B5\uB2C8\uB2E4. \uB77C\uC6B4\uB4DC\uB9C8\uB2E4, \uC9C0\uB09C \uB77C\uC6B4\uB4DC\uC5D0\uC11C \uCC54\uD53C\uC5B8\uC744 \uAD6C\uB9E4\uD558\uC9C0 \uC54A\uC558\uB2E4\uBA74 \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68\uC744 1\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PatienceIsaVirtue_1721697170-patienceisavirtue_i.tft_set12.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_PatientStudy", "name": "\uB048\uC9C8\uAE34 \uC5F0\uAD6C", "desc": "\uD50C\uB808\uC774\uC5B4 \uC804\uD22C\uAC00 \uB05D\uB098\uACE0 \uC2B9\uB9AC \uC2DC 2\uC758 \uACBD\uD5D8\uCE58, \uD328\uBC30 \uC2DC 3\uC758 \uACBD\uD5D8\uCE58\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LearningFromExperience2_1685935137-learning-from-experience-ii.tft_set9.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_19_PentakillCirclet", "name": "\uD39C\uD0C0\uD0AC \uBA38\uB9AC\uB760", "desc": "\uD39C\uD0C0\uD0AC \uC0C1\uC9D5, \uC74C\uC804\uC790 \uB9DD\uD1A0, \uCE74\uC11C\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PentakillCirclet_1795003375-PentakillCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_PentakillCrown", "name": "\uD39C\uD0C0\uD0AC \uC655\uAD00", "desc": "\uD39C\uD0C0\uD0AC \uC0C1\uC9D5, \uACE1\uAD81, \uB098\uB974\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PentakillCrown_1795003380-PentakillCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_Pilfer", "name": "\uC2AC\uCA4D\uD558\uAE30", "desc": "\uB77C\uC6B4\uB4DC\uB9C8\uB2E4, \uC774\uC804 \uC804\uD22C\uC5D0\uC11C \uC544\uAD70\uC774 \uCC98\uC74C\uC73C\uB85C \uCC98\uCE58\uD55C \uCC54\uD53C\uC5B8\uC758 1\uC131 \uBCF5\uC0AC\uBCF8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC774 \uBC29\uC2DD\uC744 \uD1B5\uD574 \uCC98\uC74C\uC73C\uB85C 21\uACE8\uB4DC \uAC00\uCE58\uC758 \uCC54\uD53C\uC5B8\uC744 \uD68D\uB4DD\uD558\uBA74 \uB3C4\uC801\uC758 \uC7A5\uAC11\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Pilfer_1721203132-pilfer_ii.tft_set12.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_Pinata", "name": "\uD53C\uB0D0\uD0C0", "desc": "\uAC70\uC778\uC758 \uD5C8\uB9AC\uB760 3\uAC1C\uB97C \uC7A5\uCC29\uD55C \uD6C8\uB828 \uBD07\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 \uD6C8\uB828 \uBD07\uC774 700\uC758 \uD53C\uD574\uB97C \uC785\uC744 \uB54C\uB9C8\uB2E4 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BD\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Pinata_1795002862-Pinata.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_PlotArmor", "name": "\uC8FC\uC778\uACF5 \uBC84\uD504", "desc": "\uC544\uAD70\uC774 \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 10 \uC5BB\uC2B5\uB2C8\uB2E4. \uCCB4\uB825\uC774 50% \uC544\uB798\uB85C \uB5A8\uC5B4\uC9C0\uBA74 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uB300\uC2E0 40\uB9CC\uD07C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEPlotArmor_1752635962-plotarmor_ii.tft_set15.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_PortableForge", "name": "\uD734\uB300\uC6A9 \uB300\uC7A5\uAC04", "desc": "\uC720\uBB3C 4\uAC1C \uC911 1\uAC1C\uB97C \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC720\uBB3C\uC740 \uACE0\uC720\uD55C \uD6A8\uACFC\uB97C \uC9C0\uB2CC \uAC15\uB825\uD55C \uC544\uC774\uD15C\uC785\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/portableforge2.tft_set6.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_PrismaticDestiny", "name": "\uD504\uB9AC\uC998 \uC6B4\uBA85", "desc": "\uBB34\uC791\uC704 \uD504\uB9AC\uC998 \uC99D\uAC15\uC744 \uC5BB\uACE0 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEPrismaticDestiny_1752636969-prismaticdestiny_iii.tft_set15.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_PrismaticDestinyPlus", "name": "\uD504\uB9AC\uC998 \uC6B4\uBA85+", "desc": "\uBB34\uC791\uC704 \uD504\uB9AC\uC998 \uC99D\uAC15\uC744 \uC5BB\uACE0 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PrismaticDestinyPlus_1764814517-prismaticdestiny_iii.tft_set15.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_PrismaticTicket", "name": "\uD504\uB9AC\uC998 \uD2F0\uCF13", "desc": "\uC0C1\uC810\uC744 \uC0C8\uB85C\uACE0\uCE68\uD560 \uB54C\uB9C8\uB2E4 45% \uD655\uB960\uB85C \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoldenTicket_1662627362-goldenticket3.tft_set7.5.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_PromisedProtection", "name": "\uC57D\uC18D\uB41C \uBCF4\uD638", "desc": "\uC218\uD638\uC790\uC758 \uB9F9\uC138\uB97C 1\uAC1C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC218\uD638\uC790\uC758 \uB9F9\uC138\uB97C \uC7A5\uCC29\uD55C \uC720\uB2DB\uC774 \uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uB9C8\uB098\uAC00 15% \uC99D\uAC00\uD558\uACE0 \uCD5C\uB300 \uCCB4\uB825\uC744 175 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_PromisedProtection.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_QuickStreaks", "name": "\uBE60\uB978 \uC5F0\uC2B9 \uBC0F \uC5F0\uD328", "desc": "\uC5F0\uC2B9 \uBC0F \uC5F0\uD328 \uC9C4\uD589\uB3C4\uB97C \uB450 \uBC30\uB85C \uC5BB\uC2B5\uB2C8\uB2E4. 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/QuickStreaks_1788161058-T_AugmentIcon_RapidStreaker.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_RadiantRascal", "name": "\uCC2C\uB780\uD55C \uC7A5\uB09C\uAFB8\uB7EC\uAE30", "desc": "\uCC2C\uB780\uD55C \uB3C4\uC801\uC758 \uC7A5\uAC11 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC774 \uC544\uC774\uD15C\uC740 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 2\uAC1C\uC758 \uBB34\uC791\uC704 \uCC2C\uB780\uD55C \uC544\uC774\uD15C\uC744 \uC7A5\uCC29\uC2DC\uD0B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RollTheDice_1685418466-Roll-the-Dice-III.TFT_Set9.png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_RadiantRelic", "name": "\uCC2C\uB780\uD55C \uC720\uBB3C", "desc": "\uCC2C\uB780\uD55C \uC544\uC774\uD15C 5\uAC00\uC9C0 \uC911 1\uAC1C \uC120\uD0DD. \uC790\uC11D \uC81C\uAC70\uAE30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/radiantrelic-iii.tft_set6_stage2.png", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_RanduinsOmenAugment", "name": "\uB780\uB450\uC778\uC758 \uC608\uC5B8", "desc": "\uB780\uB450\uC778\uC758 \uC608\uC5B8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC774 \uC544\uC774\uD15C\uC740 \uC7A5\uCC29 \uC720\uB2DB\uACFC 1\uCE78 \uC774\uB0B4 \uC544\uAD70\uC5D0\uAC8C \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 40 \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RanduinsOmen_1795002867-RanduinsOmen.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_19_RareCollection", "name": "\uD76C\uADC0 \uCEEC\uB809\uC158", "desc": "\uBC30\uCE58\uB41C \uC11C\uB85C \uB2E4\uB978 \uD574\uAE08 \uCC54\uD53C\uC5B8 \uD558\uB098\uB2F9 \uC544\uAD70\uC774 \uCCB4\uB825\uC744 40, \uACF5\uACA9 \uC18D\uB3C4\uB97C 3% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RareCollection_1795002874-RareCollection.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Recombobulator", "name": "\uB300\uACA9\uBCC0 \uC0DD\uC131\uAE30", "desc": "\uC804\uC7A5\uC758 \uCC54\uD53C\uC5B8\uB4E4\uC774 1\uB2E8\uACC4 \uB354 \uB192\uC740 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC73C\uB85C \uC601\uAD6C\uD788 \uBC14\uB01D\uB2C8\uB2E4. (\uCD5C\uB300 5\uB2E8\uACC4) \uC790\uC11D \uC81C\uAC70\uAE30 2\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68\uC744 3\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/recombobulator-i.tft_set6_stage2.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_19_RenegadeCirclet", "name": "\uBB34\uBC95\uC790 \uBA38\uB9AC\uB760", "desc": "\uBB34\uBC95\uC790 \uC0C1\uC9D5, \uC5F0\uC2B5\uC6A9 \uC7A5\uAC11, 2\uC131 \uD0A4\uC544\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RenegadeCirclet_1795003395-RenegadeCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_RenegadeCrown", "name": "\uBB34\uBC95\uC790 \uC655\uAD00", "desc": "\uBB34\uBC95\uC790 \uC0C1\uC9D5, \uC815\uC758\uC758 \uC190\uAE38, \uD0A4\uC544\uB098 2\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RenegadeCrown_1795003400-RenegadeCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_Replication", "name": "\uBCF5\uC81C", "desc": "\uC870\uD569 \uC544\uC774\uD15C 3\uAC1C \uC911 1\uAC1C\uB97C \uC120\uD0DD\uD569\uB2C8\uB2E4. \uB2E4\uC74C 2\uB77C\uC6B4\uB4DC \uB3D9\uC548, \uD574\uB2F9 \uC870\uD569 \uC544\uC774\uD15C\uC758 \uBCF5\uC0AC\uBCF8\uC744 1\uAC1C\uC529 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Replication_1721203337-replication-ii.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Glitterbomb19_RerollExe", "name": "\uC0C8\uB85C\uACE0\uCE68.exe", "desc": "\uC774\uBC88 \uC2A4\uD14C\uC774\uC9C0\uB97C \uD3EC\uD568\uD55C \uB9E4 \uC2A4\uD14C\uC774\uC9C0 \uC2DC\uC791 \uC2DC \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68 2\uD68C+\uBCF4\uC720\uD55C \uD558\uC774\uD37C\uD31D \uC5F4\uAD11 250\uAC1C\uB2F9 1\uD68C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. 2\uC131 \uC9C1\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/rerollexe_1795002886-rerollexe.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_ReunionShowI", "name": "\uC7AC\uACB0\uD569 \uACF5\uC5F0", "desc": "\uB3D9\uC77C\uD55C \uD2B9\uC131\uC744 \uACF5\uC720\uD558\uB294 10\uACE8\uB4DC \uAC00\uCE58\uC758 \uCC54\uD53C\uC5B8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ReunionShow_1795002489-ReunionShow.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_ReunionShowII", "name": "\uC7AC\uACB0\uD569 \uACF5\uC5F0 II", "desc": "\uB3D9\uC77C\uD55C \uD2B9\uC131\uC744 \uACF5\uC720\uD558\uB294 16\uACE8\uB4DC \uAC00\uCE58\uC758 \uCC54\uD53C\uC5B8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ReunionShowII_1795002897-ReunionShowII.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_DemonVision19_RockAllNite", "name": "\uBC24\uC0C8\uB3C4\uB85D \uB77D", "desc": "\uB77D \uCC54\uD53C\uC5B8\uC774 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 10% \uC5BB\uC2B5\uB2C8\uB2E4. \uC9C0\uC625\uC758 \uC6B0\uC0C1\uC774 \uC0DD\uC874\uD558\uB294 2\uCD08\uB9C8\uB2E4 \uB2A5\uB825\uCE58\uB97C 1% \uB354 \uC5BB\uC2B5\uB2C8\uB2E4. \uBC14\uB8E8\uC2A4, \uC62C\uB77C\uD504, \uCE74\uBC00\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RockAllNite_1795002903-RockAllNite.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_19_DemonVisionCirclet", "name": "\uB77D \uBA38\uB9AC\uB760", "desc": "\uB77D \uC0C1\uC9D5, \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774, \uC2A4\uC6E8\uC778\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RockCirclet_1795003406-RockCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_DemonVisionCrown", "name": "\uB77D \uC655\uAD00", "desc": "\uB77D \uC0C1\uC9D5, \uC815\uC758\uC758 \uC190\uAE38, \uCE74\uBC00\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RockCrown_1795003412-RockCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_RollingForDays", "name": "\uC0C8\uB85C\uACE0\uCE68\uC758 \uB0A0", "desc": "\uBB34\uB8CC \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 10\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Commander_RollingForDays_1685598389-rolling-for-days-i.tft_set9.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_Royalties", "name": "\uC800\uC791\uAD8C\uB8CC", "desc": "\uC804\uB7B5\uAC00\uC758 \uC655\uAD00\uACFC 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Royalties_1795003417-Royalties.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_KDA19_RunningWild", "name": "\uAC70\uCE5C \uC9C8\uC8FC", "desc": "\uC804\uD22C \uC2DC\uC791 \uC2DC \uC544\uC774\uD15C 3\uAC1C\uB97C \uC7A5\uCC29\uD558\uC9C0 \uC54A\uC740 \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 K/DA \uCC54\uD53C\uC5B8 2\uBA85\uC774 \uC784\uC2DC \uCD94\uCC9C \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 \uCCB4\uB825\uC744 30 \uC5BB\uC2B5\uB2C8\uB2E4. \uB2C8\uCF54\uC640 \uB9B4\uB9AC\uC544\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RunningWild_1795002908-RunningWild.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Omelas", "name": "\uC81C\uBB3C \uBD07", "desc": "60%\uC758 \uB0B4\uAD6C\uB825\uC744 \uC9C0\uB2CC \uD6C8\uB828 \uBD07\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD6C8\uB828 \uBD07\uC774 \uC0DD\uC874\uD558\uB294 \uB3D9\uC548, \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uC785\uB294 \uBAA8\uB4E0 \uD53C\uD574\uB7C9\uC740 \uD6C8\uB828 \uBD07\uC5D0\uAC8C \uC804\uAC00\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SacrificialDummy_1795002914-SacrificialDummy.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_SalvageBin", "name": "\uC7AC\uD65C\uC6A9 \uC4F0\uB808\uAE30\uD1B5", "desc": "\uC9C0\uAE08 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 8\uD68C \uD6C4\uC5D0 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC744 \uD310\uB9E4\uD558\uBA74 \uC644\uC131 \uC544\uC774\uD15C\uC774 \uC870\uD569 \uC544\uC774\uD15C\uC73C\uB85C \uBD84\uD574\uB429\uB2C8\uB2E4. (\uC804\uB7B5\uAC00\uC758 \uC544\uC774\uD15C \uBC0F \uC0C1\uC9D5 \uC81C\uC678)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/salvage2.tft_set6.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_SalvageBinPlus", "name": "\uC7AC\uD65C\uC6A9 \uC4F0\uB808\uAE30\uD1B5+", "desc": "\uC9C0\uAE08 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 4\uD68C \uD6C4\uC5D0 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC744 \uD310\uB9E4\uD558\uBA74 \uC644\uC131 \uC544\uC774\uD15C\uC774 \uC870\uD569 \uC544\uC774\uD15C\uC73C\uB85C \uBD84\uD574\uB429\uB2C8\uB2E4. (\uC804\uB7B5\uAC00\uC758 \uC544\uC774\uD15C \uBC0F \uC0C1\uC9D5 \uC81C\uC678)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SalvageBinPlus_1678328152-salvage2.tft_set6.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_SeraphimsStaff", "name": "\uACE0\uC704\uCC9C\uC0AC\uC758 \uC9C0\uD321\uC774", "desc": "\uB300\uCC9C\uC0AC\uC758 \uC9C0\uD321\uC774 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29 \uC720\uB2DB\uC758 \uC8FC\uBB38\uB825\uC774 110% \uC774\uC0C1\uC77C \uACBD\uC6B0 \uB300\uCC9C\uC0AC\uC758 \uC9C0\uD321\uC774\uAC00 \uB9C8\uB098 \uC7AC\uC0DD\uC744 2 \uCD94\uAC00\uB85C \uBD80\uC5EC\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_SeraphimsStaff.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ShimmerscaleEssence", "name": "\uBE5B\uBE44\uB298 \uC815\uC218", "desc": "\uB3C4\uBC15\uAFBC\uC758 \uCE7C\uB0A0 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 6\uD68C \uD6C4 \uAC70\uBB3C\uC758 \uAC11\uC637 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ShimmerscaleEssence_1721201974-shimmerscaleessence_iii.tft_set12.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_ShoppingSpree", "name": "\uD765\uCCAD\uB9DD\uCCAD", "desc": "\uB808\uBCA8 \uC5C5\uD558\uBA74 \uB808\uBCA8+1\uB9CC\uD07C \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68 \uAE30\uD68C\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HighEndSector_1685603294-trade3.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_SilverDestiny", "name": "\uC740\uBE5B \uC6B4\uBA85", "desc": "\uBB34\uC791\uC704 \uC2E4\uBC84 \uC99D\uAC15 1\uAC1C\uB97C \uC5BB\uACE0 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBESilverDestiny_1752633906-silverdestiny_i.tft_set15.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_SilverDestinyPlus", "name": "\uC740\uBE5B \uC6B4\uBA85+", "desc": "\uBB34\uC791\uC704 \uC2E4\uBC84 \uC99D\uAC15 1\uAC1C\uB97C \uC5BB\uACE0 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBESilverDestinyPlus_1752633912-silverdestiny_i.tft_set15.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_SilverDestinyPlusPlus", "name": "\uC740\uBE5B \uC6B4\uBA85++", "desc": "\uBB34\uC791\uC704 \uC2E4\uBC84 \uC99D\uAC15 1\uAC1C\uB97C \uC5BB\uACE0 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBESilverDestinyPlusPlus_1752633918-silverdestiny_i.tft_set15.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_SilverSpoon", "name": "\uC740\uC218\uC800", "desc": "\uACBD\uD5D8\uCE58\uB97C 10 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SilverSpoon_1685416295-Silver-Spoon-I.TFT_Set9.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_Slammin", "name": "\uC7AC\uBE60\uB978 \uBB34\uC7A5", "desc": "3\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uB97C \uB9C8\uCE5C \uD6C4 \uB300\uAE30\uC11D\uC5D0 \uC544\uC774\uD15C(\uC18C\uBAA8\uD488 \uC81C\uC678)\uC774 \uC5C6\uC744 \uB54C\uB9C8\uB2E4 2\uC758 \uACBD\uD5D8\uCE58\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Slammin_1709770068-slammin_ii.tft_set11.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_SlamminPlus", "name": "\uC7AC\uBE60\uB978 \uBB34\uC7A5+", "desc": "\uC989\uC2DC 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uACE0 \uACBD\uD5D8\uCE58\uB97C 10 \uC5BB\uC2B5\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uB97C \uB9C8\uCE5C \uD6C4 \uB300\uAE30\uC11D\uC5D0 \uC544\uC774\uD15C(\uC18C\uBAA8\uD488 \uC81C\uC678)\uC774 \uC5C6\uC744 \uB54C\uB9C8\uB2E4 2\uC758 \uACBD\uD5D8\uCE58\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Slamminplus_1709770080-slammin_ii.tft_set11.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_19_MosherCirclet", "name": "\uD559\uC0B4\uC790 \uBA38\uB9AC\uB760", "desc": "\uD559\uC0B4\uC790 \uC0C1\uC9D5, \uC1E0\uC0AC\uC2AC \uC870\uB07C, \uBE0C\uB77C\uC774\uC5B4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SlayerCirclet_1795003425-SlayerCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_MosherCrown", "name": "\uD559\uC0B4\uC790 \uC655\uAD00", "desc": "\uD559\uC0B4\uC790 \uC0C1\uC9D5, \uAC70\uC778\uC758 \uACB0\uC758, \uCE74\uBC00\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Set4SlayerCrown_1736502765-slayer_iii.tft_set4_5_revival.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_SliceOfLife", "name": "\uC77C\uC0C1\uBB3C", "desc": "\uC2A4\uD14C\uC774\uC9C0\uB2F9 \uB450 \uBC88 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC2A4\uD14C\uC774\uC9C0\uB9C8\uB2E4 \uBB34\uC791\uC704 \uCC54\uD53C\uC5B8\uC758 \uB2E8\uACC4\uAC00 \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC774 \uD6A8\uACFC\uB294 5\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD55C \uD6C4 \uC885\uB8CC\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SliceofLife_1753061525-slice_of_life_i.tft_set15.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_SlightlyMagicRoll", "name": "\uC57D\uAC04 \uC2E0\uBE44\uD55C \uC8FC\uC0AC\uC704", "desc": "\uC8FC\uC0AC\uC704\uB97C \uAD74\uB9BD\uB2C8\uB2E4. \uACB0\uACFC\uC5D0 \uB530\uB77C \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_MagicRollMinus.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_SmallGrabBag", "name": "\uC791\uC740 \uAFB8\uB7EC\uBBF8", "desc": "\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_SmallGrabBag.jpg", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_Augment19_Heartsteel_SmallSquad", "name": "\uC18C\uADDC\uBAA8 \uD300", "desc": "3\uBA85 \uC774\uD558\uC758 HEARTSTEEL \uCC54\uD53C\uC5B8\uC744 \uBC30\uCE58\uD558\uBA74 \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uCD94\uAC00 \uD6A8\uACFC\uAC00 140% \uC99D\uAC00\uD569\uB2C8\uB2E4. \uC138\uD2B8\uC640 \uC774\uC988\uB9AC\uC5BC\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SmallSquad_1795002919-SmallSquad.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_SoloLeveling", "name": "\uB098 \uD63C\uC790 \uB808\uBCA8\uC5C5", "desc": "\uB2E4\uC74C \uC804\uD22C 5\uD68C \uB3D9\uC548 1\uC758 \uD300 \uADDC\uBAA8\uB85C \uACE0\uC815\uB418\uC9C0\uB9CC, \uBC30\uCE58\uD558\uB294 \uCC54\uD53C\uC5B8\uC758 \uB2A5\uB825\uCE58\uAC00 \uD06C\uAC8C \uC99D\uAC00\uD569\uB2C8\uB2E4. \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC774 \uC801\uC744 \uCC98\uCE58\uD560 \uB54C\uB9C8\uB2E4 \uACBD\uD5D8\uCE58\uB97C 1 \uC5BB\uC2B5\uB2C8\uB2E4. \uC774\uD6C4 \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBESoloLeveling_1752636259-sololeveling_ii.tft_set15.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_SoloPlate", "name": "\uACE0\uB3C5\uD55C \uBC29\uD328", "desc": "\uAC00\uACE0\uC77C \uB3CC\uAC11\uC637 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uACE0\uC77C \uB3CC\uAC11\uC637\uC744 \uC7A5\uCC29\uD55C \uC544\uAD70\uC774 \uAC00\uB85C \uC5F4\uC5D0 \uD63C\uC790 \uC788\uB294 \uC0C1\uD0DC\uB85C \uC804\uD22C\uB97C \uC2DC\uC791\uD560 \uACBD\uC6B0 \uCD5C\uB300 \uCCB4\uB825\uC744 17% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ItemGargoyleStoneplate.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_SoulAwakening", "name": "\uC601\uD63C \uAC01\uC131", "desc": "\uC804\uD22C \uC2DC\uC791: \uC544\uAD70\uC774 10\uCD08 \uB3D9\uC548 \uB9E4\uCD08 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 1.5% \uC5BB\uC2B5\uB2C8\uB2E4. \uCD5C\uB300 \uC911\uCCA9 \uC2DC 10%\uC758 \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_AwakenedSoul.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_SpeedyDoubleKill", "name": "\uC7AC\uBE60\uB978 \uB354\uBE14 \uD0AC", "desc": "\uAD6C\uC778\uC218\uC758 \uACA9\uB178\uAC80\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 2\uBA85\uC774 \uD0C8\uB77D\uD558\uBA74 40\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n2021 \uC6B4\uBA85 \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_SpeedyDoubleKill.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_SpiritOfRedemption", "name": "\uAD6C\uC6D0\uC758 \uC601\uD63C", "desc": "\uC815\uB839\uC758 \uD615\uC0C1 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 5\uCD08\uB9C8\uB2E4 \uC815\uB839\uC758 \uD615\uC0C1\uC774 1\uCE78 \uB0B4 \uC544\uAD70\uC758 \uCCB4\uB825\uC744 \uD574\uB2F9 \uC544\uAD70 \uC783\uC740 \uCCB4\uB825\uC758 8%\uB9CC\uD07C \uD68C\uBCF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ItemSpiritVisage.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_SpreadingRoots", "name": "\uBED7\uC5B4\uAC00\uB294 \uBFCC\uB9AC", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC804\uD22C 3\uD68C \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_SpreadingRoots.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_SpreadingRootsPlus", "name": "\uBED7\uC5B4\uAC00\uB294 \uBFCC\uB9AC+", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 2\uAC1C\uC640 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_SpreadingRootsPlus.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_StaffSmith1", "name": "\uC9C0\uD321\uC774 \uC81C\uC791\uC790", "desc": "\uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774\uB85C \uC81C\uC791\uB418\uB294 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Staffsmith_1795002501-Staffsmith.jpg", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_Staffsmith", "name": "\uC9C0\uD321\uC774 \uC81C\uC791\uC790 II", "desc": "\uC989\uC2DC \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774\uB85C \uC81C\uC791\uB418\uB294 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 1\uB77C\uC6B4\uB4DC \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ForgeRod.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_Augment19_Manager_StakeholderMeeting", "name": "\uD22C\uC790\uC790 \uAD00\uB9AC", "desc": "\uB9E4\uB2C8\uC800 \uCE78 2\uCE78\uC744 \uCD94\uAC00\uB85C \uC5BB\uC2B5\uB2C8\uB2E4. \uB9E4\uB2C8\uC800 \uCE78\uC5D0 \uBC30\uCE58\uB41C \uB9E4\uB2C8\uC800\uB294 \uCD5C\uB300 \uCCB4\uB825\uC744 10% \uC5BB\uACE0, \uCE78 \uCD94\uAC00 \uD6A8\uACFC\uAC00 50% \uC99D\uAC00\uD569\uB2C8\uB2E4. 4\uB77C\uC6B4\uB4DC \uD6C4 \uB808\uC624\uB098\uC640 \uC2E0\uB3D9 \uCC54\uD53C\uC5B8 2\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StakeholderManagement_1795002924-StakeholderManagement.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Augment19_Manager_StakeholderMeetingLate", "name": "\uD22C\uC790\uC790 \uAD00\uB9AC+", "desc": "\uB9E4\uB2C8\uC800 \uCE78 2\uCE78\uC744 \uCD94\uAC00\uB85C \uC5BB\uC2B5\uB2C8\uB2E4. \uB9E4\uB2C8\uC800 \uCE78\uC5D0 \uBC30\uCE58\uB41C \uB9E4\uB2C8\uC800\uB294 \uCD5C\uB300 \uCCB4\uB825\uC744 10% \uC5BB\uACE0, \uCE78 \uCD94\uAC00 \uD6A8\uACFC\uAC00 50% \uC99D\uAC00\uD569\uB2C8\uB2E4. \uB808\uC624\uB098\uC640 \uC2E0\uB3D9 \uCC54\uD53C\uC5B8 2\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/UnknownAugment2.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_StarOfTheShow", "name": "\uC1FC\uC758 \uC8FC\uC778\uACF5", "desc": "1\uB2E8\uACC4 2\uC131 \uBE44\uD0F1\uCEE4 \uCC54\uD53C\uC5B8 \uBC0F \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uD2B9\uC131 \uC911 \uD558\uB098\uC758 \uC0C1\uC9D5\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC2A4\uD14C\uC774\uC9C0 3-1\uC5D0\uC11C \uB3D9\uC77C\uD55C \uCC54\uD53C\uC5B8\uC744 6\uBA85 \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StaroftheShow_1795003434-StaroftheShow.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_KDA19_StarPower", "name": "\uBCC4\uC758 \uD798", "desc": "K/DA \uCC54\uD53C\uC5B8\uC744 2\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 K/DA \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uBB34\uB8CC\uB85C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB9B4\uB9AC\uC544\uC640 \uB2C8\uCF54\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StarPower_1795002929-StarPower.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_StatsOnStats", "name": "\uB2A5\uB825\uCE58 \uB354\uD558\uAE30 \uB2A5\uB825\uCE58", "desc": "\uC9C0\uAE08 \uADF8\uB9AC\uACE0 5\uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uB2A5\uB825\uCE58 \uAC15\uD654 \uC18C\uBAA8\uD488 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StatsOnStats_1795002506-StatsOnStats.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_StatsOnStatsII", "name": "\uB2A5\uB825\uCE58 \uB354\uD558\uAE30 \uB2A5\uB825\uCE58 II", "desc": "\uC9C0\uAE08 \uADF8\uB9AC\uACE0 5\uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uB2A5\uB825\uCE58 \uAC15\uD654 \uC18C\uBAA8\uD488 3\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StatsOnStatsII_1795002936-StatsOnStatsII.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_StrangeDuet", "name": "\uAE30\uBB18\uD55C \uC774\uC911\uC8FC", "desc": "\uC9DD\uC9C0\uC5B4 \uACE0\uB9BD\uB41C \uC0C1\uD0DC\uB85C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uB294 \uC544\uAD70\uC774 \uB0B4\uAD6C\uB825\uC744 3%, \uD53C\uD574 \uC99D\uD3ED\uC744 5% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StrangeDuet_1795002514-StrangeDuet.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_StrangeDuetII", "name": "\uAE30\uBB18\uD55C \uC774\uC911\uC8FC II", "desc": "\uC9DD\uC9C0\uC5B4 \uACE0\uB9BD\uB41C \uC0C1\uD0DC\uB85C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uB294 \uC544\uAD70\uC774 \uB0B4\uAD6C\uB825\uC744 5%, \uD53C\uD574 \uC99D\uD3ED\uC744 8% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StrangeDuetII_1795002945-StrangeDuetII.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_StrangeDuetIII", "name": "\uAE30\uBB18\uD55C \uC774\uC911\uC8FC III", "desc": "\uC9DD\uC9C0\uC5B4 \uACE0\uB9BD\uB41C \uC0C1\uD0DC\uB85C \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uB294 \uC544\uAD70\uC774 \uB0B4\uAD6C\uB825\uC744 8%, \uD53C\uD574 \uC99D\uD3ED\uC744 14% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StrangeDuetIII_1795003446-StrangeDuetIII.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_SubmitToThePit", "name": "\uAD6C\uB369\uC774\uC5D0 \uAD74\uBCF5\uD558\uB77C", "desc": "\uB098\uC640 \uC0C1\uB300\uC758 \uC804\uBC29 \uAC00\uB85C 2\uC5F4\uC774 \uAD6C\uB369\uC774\uAC00 \uB429\uB2C8\uB2E4. \uC544\uAD70\uC774 \uAD6C\uB369\uC774\uC5D0 \uC788\uB294 \uB3D9\uC548 \uB9E4\uCD08 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825\uC744 2.5% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SubmitToThePit_1699837443-submit-to-the-pit-ii.tft_set10.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_SweetTreats", "name": "\uB2EC\uCF64\uD55C \uAC04\uC2DD", "desc": "\uC720\uBB3C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70\uC774 \uC7A5\uCC29\uD55C \uC544\uC774\uD15C \uD558\uB098\uB2F9 16\uC758 \uCCB4\uB825\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_SweetTreats.jpg", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_19_SwiftstrikerCirclet", "name": "\uC2E0\uC18D\uD0C0\uACA9\uB300 \uBA38\uB9AC\uB760", "desc": "\uC2E0\uC18D\uD0C0\uACA9\uB300 \uC0C1\uC9D5, \uACE1\uAD81, \uBC14\uB4DC, 2\uC131 \uC720\uB098\uB77C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SwiftstrikerCirclet_1795003451-SwiftstrikerCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_SwiftstrikerCrown", "name": "\uC2E0\uC18D\uD0C0\uACA9\uB300 \uC655\uAD00", "desc": "\uC2E0\uC18D\uD0C0\uACA9\uB300 \uC0C1\uC9D5, \uB77C\uBC14\uB3C8\uC758 \uC8FD\uC74C\uBAA8\uC790, \uBC14\uB4DC, \uC7AD\uC2A4\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SwiftstrikerCrown_1795003457-SwiftstrikerCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_SwordOverflow", "name": "\uB118\uCE58\uB294 \uB300\uAC80", "desc": "B.F. \uB300\uAC80 4\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. B.F. \uB300\uAC80\uC774 \uACF5\uACA9 \uC18D\uB3C4\uB97C +4% \uC81C\uACF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SwordOverflow_1731405491-bladeoverflow_iii.tft_set13.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_SwordSmith1", "name": "\uAC80 \uC81C\uC791\uC790", "desc": "B.F. \uB300\uAC80\uC73C\uB85C \uC81C\uC791\uB418\uB294 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Swordsmith_1795002520-Swordsmith.jpg", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_Swordsmith", "name": "\uAC80 \uC81C\uC791\uC790 II", "desc": "\uC989\uC2DC B.F. \uB300\uAC80\uC73C\uB85C \uC81C\uC791\uB418\uB294 \uBB34\uC791\uC704 \uC644\uC131 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD558\uACE0 1\uB77C\uC6B4\uB4DC \uD6C4 1\uAC1C \uB354 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_ForgeSword.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_TacticiansKitchen", "name": "\uC804\uB7B5\uAC00\uC758 \uC8FC\uBC29", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. 3\uB77C\uC6B4\uB4DC \uD6C4 \uC804\uB7B5\uAC00\uC758 \uB9DD\uD1A0 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TacticiansKitchen_1731405522-tacticianskitchen_iii.tft_set13.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_TankApprentice", "name": "\uD0F1\uCEE4 \uC218\uC2B5\uC0DD", "desc": "\uAC70\uC778\uC758 \uD5C8\uB9AC\uB760\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 3\uD68C \uD6C4 \uC74C\uC804\uC790 \uB9DD\uD1A0\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TankApprentice_1795002525-TankApprentice.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_TeamBuilding", "name": "\uB048\uB048\uD55C \uC6B0\uC815", "desc": "\uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 5\uD68C \uD6C4 \uCD94\uAC00\uB85C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n3\uB2E8\uACC4 \uC774\uD558\uC758 \uCC54\uD53C\uC5B8\uC744 \uBCF5\uC81C\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ArmyBuilding_1685415960-Building-an-army-I.TFT_Set9.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_TheDrop", "name": "\uC808\uC815", "desc": "\uC804\uD22C \uC2DC\uC791 12\uCD08 \uD6C4, \uC544\uAD70\uC774 \uCD5C\uB300 \uCCB4\uB825\uC758 12%\uB97C \uD68C\uBCF5\uD558\uACE0 \uC801\uC740 \uCD5C\uB300 \uCCB4\uB825\uC758 8%\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TheDrop_1795002531-TheDrop.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_TheDropGold", "name": "\uC808\uC815 II", "desc": "\uC804\uD22C \uC2DC\uC791 12\uCD08 \uD6C4, \uC544\uAD70\uC774 \uCD5C\uB300 \uCCB4\uB825\uC758 16%\uB97C \uD68C\uBCF5\uD558\uACE0 \uC801\uC740 \uCD5C\uB300 \uCCB4\uB825\uC758 12%\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TheDropII_1795002951-TheDropII.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_TheGoldenDragon", "name": "\uD669\uAE08 \uB4DC\uB798\uACE4", "desc": "\uAC70\uBB3C\uC758 \uAC11\uC637 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC70\uBB3C\uC758 \uAC11\uC637\uC744 \uC7A5\uCC29\uD55C \uCC54\uD53C\uC5B8\uC774 +1\uAC1C\uC758 \uD300 \uC2AC\uB86F\uC744 \uCC28\uC9C0\uD558\uC9C0\uB9CC \uCCB4\uB825\uC744 600, \uB0B4\uAD6C\uB825\uC744 15% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uAC70\uBB3C\uC758 \uAC11\uC637\uC740 \uACE8\uB4DC\uB97C \uC81C\uACF5\uD558\uACE0 \uC804\uD22C \uC2DC \uC704\uB825\uB3C4 \uC62C\uB824\uC90D\uB2C8\uB2E4.\n2022 \uC6A9\uC758 \uB545 \uCC54\uD53C\uC5B8\uC2ED", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_TheGoldenDragon.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_GoldenEgg", "name": "\uD669\uAE08 \uC54C", "desc": "11\uB77C\uC6B4\uB4DC \uC548\uC5D0 \uBD80\uD654\uD574 \uB9C9\uB300\uD55C \uC804\uB9AC\uD488\uC744 \uC81C\uACF5\uD558\uB294 \uD669\uAE08 \uC54C\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0\uC11C \uC2B9\uB9AC\uD558\uBA74 \uBD80\uD654 \uD0C0\uC774\uBA38\uAC00 1\uB77C\uC6B4\uB4DC \uB354 \uBE68\uB77C\uC9D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/the-golden-egg-iii.tft_set6_stage2.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_Heavenscale19_TheImmortalJourney", "name": "\uBD88\uBA78\uC758 \uC601\uC6C5", "desc": "\uC790\uC57C, \uC1FC\uC9C4\uC758 \uCC3D, 10\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TheImmortalJourney_1795003462-TheImmortalJourney.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_TheTower", "name": "\uD0D1", "desc": "\uAC70\uB300 \uD6C8\uB828 \uBD07\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD6C8\uB828 \uBD07\uC740 4\uCD08\uB9C8\uB2E4 \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 3\uBA85\uC5D0\uAC8C \uC804\uAE30 \uCDA9\uACA9\uC744 \uAC00\uD574 \uCD5C\uB300 \uCCB4\uB825\uC758 5%\uC5D0 \uD574\uB2F9\uD558\uB294 \uACE0\uC815 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TheTower_1775708161-thetower_i.tft_set17.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_TheTraitTree", "name": "\uD2B9\uC131 \uB098\uBB34", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 3\uAC1C\uC640 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_TraitTree.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_TheTraitTreePlus", "name": "\uD2B9\uC131 \uB098\uBB34+", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 3\uAC1C, \uC7AC\uC870\uD569\uAE30 1\uAC1C, 4\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_TraitTreePlus.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_ThreeStepsAhead", "name": "\uC138 \uBC1C\uC9DD \uB354 \uBE60\uB974\uAC8C", "desc": "\uB2E4\uC74C 3\uBC88\uC758 \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0\uC11C \uD328\uBC30\uD560 \uB54C\uB9C8\uB2E4 5\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uACFC \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n2026 \uC6B0\uC8FC\uC758 \uC2E0\uB4E4 \uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ThreeStepsAhead_1795003467-ThreeStepsAhead.jpg", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_TimeSkip", "name": "\uC2DC\uAC04 \uAC74\uB108\uB6F0\uAE30", "desc": "\uB2E4\uC74C 3\uB77C\uC6B4\uB4DC \uB3D9\uC548 \uC0C1\uC810\uC774 \uBE44\uD65C\uC131\uD654\uB429\uB2C8\uB2E4. \uC774\uD6C4 \uACBD\uD5D8\uCE58\uB97C 32 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBETimeSkip_1752634860-timeskip_ii.tft_set15.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_TonsOfStatsII", "name": "\uC5C4\uCCAD\uB098\uAC8C! \uC774\uB85C\uC6B4! \uD6A8\uACFC!", "desc": "\uC544\uAD70\uC774 \uCCB4\uB825\uC744 88, \uACF5\uACA9\uB825\uC744 8%, \uC8FC\uBB38\uB825\uC744 8%, \uBC29\uC5B4\uB825\uC744 8, \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 8, \uACF5\uACA9 \uC18D\uB3C4\uB97C 8%, \uB9C8\uB098\uB97C 8 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TonsOfStats_1788164615-T_AugmentIcon_TonsofStats (1).png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_TradeSector", "name": "\uAD50\uD658\uC758 \uC7A5", "desc": "\uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/trade2.tft_set6.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_TradeSectorPlus", "name": "\uAD50\uD658\uC758 \uC7A5+", "desc": "\uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. 8\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TradeSectorPlus_1655948867.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_TraitLadder", "name": "\uD2B9\uC131 \uC0AC\uB2E4\uB9AC", "desc": "\uBB34\uC791\uC704 \uC0C1\uC9D5 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0\uC11C \uACE0\uC720 \uD2B9\uC131\uC774 \uC544\uB2CC \uD2B9\uC131 2\uAC1C\uB97C \uBC30\uCE58\uD558\uBA74 \uBCF4\uC0C1\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uC694\uAD6C \uD2B9\uC131 \uAC1C\uC218 \uBC0F \uBCF4\uC0C1\uC774 \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TraitLadder_1788164351-T_AugmentIcon_Trait_Ladder.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_TrueDamageCirclet", "name": "True Damage \uBA38\uB9AC\uB760", "desc": "True Damage \uC0C1\uC9D5, \uAC70\uC778\uC758 \uD5C8\uB9AC\uB760, \uC5D0\uCF54, \uD0A4\uC544\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TrueDamageCirclet_1795003473-TrueDamageCirclet.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_19_TrueDamageCrown", "name": "True Damage \uC655\uAD00", "desc": "True Damage \uC0C1\uC9D5, \uBB34\uD55C\uC758 \uB300\uAC80, \uC138\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TrueDamageCrown_1795003478-TrueDamageCrown.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_TwinGuardians", "name": "\uC30D\uB465\uC774 \uC218\uD638\uC790", "desc": "\uC804\uBC29\uC5D0 \uC544\uAD70\uC774 \uC815\uD655\uD788 2\uBA85 \uC788\uB2E4\uBA74 \uD574\uB2F9 \uC544\uAD70\uC774 \uCCB4\uB825\uC744 100, \uBC29\uC5B4\uB825\uC744 35, \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 35 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_TwinGuardians.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_URF", "name": "U.R.F", "desc": "\uB4A4\uC9D1\uAC1C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB4A4\uC9D1\uAC1C \uBC0F \uD504\uB77C\uC774\uD32C\uC774 \uACF5\uACA9 \uC18D\uB3C4\uB97C 20%, \uB9C8\uB098 \uC7AC\uC0DD\uC744 3 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT16_Augment_UltraRapidFire.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Oceansong19_EconAugment", "name": "\uBC1C\uAD74\uB41C \uBCF4\uBB3C", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C \uD6C4, \uBE44\uCE58 \uD31D \uC545\uAE30\uB85C \uAC15\uD654\uB41C \uBE44\uCE58 \uD31D \uCC54\uD53C\uC5B8 \uD55C \uC885\uB958\uB2F9 \uC804\uB9AC\uD488 \uD68D\uB4DD \uD655\uB960\uC744 \uC5BB\uC2B5\uB2C8\uB2E4! \uD0C0\uB9AD, \uC870\uC774, \uB808\uB125\uD1A4\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/UnearthedTreasure_1795003490-UnearthedTreasure.jpg", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_UpwardMobility", "name": "\uCD9C\uC138\uAC00\uB3C4", "desc": "\uACBD\uD5D8\uCE58 \uAD6C\uB9E4 \uBE44\uC6A9\uC774 1 \uAC10\uC18C\uD569\uB2C8\uB2E4. \uB808\uBCA8 \uC5C5\uD560 \uB54C\uB9C8\uB2E4 \uCCB4\uB825\uC744 2, \uC0C1\uC810 \uC0C8\uB85C\uACE0\uCE68\uC744 2\uD68C \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/UpwardMobility_1721202116-upwardmobility_iii.tft_set12.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_UrfsGrabBag", "name": "\uC6B0\uB974\uD504\uC758 \uAFB8\uB7EC\uBBF8", "desc": "\uB4A4\uC9D1\uAC1C 1\uAC1C, \uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 3\uAC1C, 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/UrfsGrabBagII_1653546474.png", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_VerticalityI", "name": "\uACE0\uB2E8\uC218", "desc": "\uCC54\uD53C\uC5B8\uC774 \uD2B9\uC131\uC744 \uACF5\uC720\uD558\uB294 \uC544\uAD70 \uD558\uB098\uB2F9 \uACF5\uACA9\uB825\uC744 1%, \uC8FC\uBB38\uB825\uC744 1%, \uBC29\uC5B4\uB825\uC744 1.5, \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 1.5 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Verticality1_1788163733-T_AugmentIcon_Verticality_I.png", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "trait" }, { "apiName": "DA_VerticalityII", "name": "\uACE0\uB2E8\uC218 II", "desc": "\uCC54\uD53C\uC5B8\uC774 \uD2B9\uC131\uC744 \uACF5\uC720\uD558\uB294 \uC544\uAD70 \uD558\uB098\uB2F9 \uACF5\uACA9\uB825\uC744 2%, \uC8FC\uBB38\uB825\uC744 2%, \uBC29\uC5B4\uB825\uC744 2, \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 2 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Verticality2_1788163743-T_AugmentIcon_Verticality_II.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "trait" }, { "apiName": "DA_VerticalityIII", "name": "\uACE0\uB2E8\uC218 III", "desc": "\uCC54\uD53C\uC5B8\uC774 \uD2B9\uC131\uC744 \uACF5\uC720\uD558\uB294 \uC544\uAD70 \uD558\uB098\uB2F9 \uACF5\uACA9\uB825\uC744 3.5%, \uC8FC\uBB38\uB825\uC744 3.5%, \uBC29\uC5B4\uB825\uC744 3, \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 3 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Verticality3_1788163755-T_AugmentIcon_Verticality_III.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "trait" }, { "apiName": "DA_WandOverflow", "name": "\uB118\uCE58\uB294 \uC9C0\uD321\uC774", "desc": "\uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774 4\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC4F8\uB370\uC5C6\uC774 \uD070 \uC9C0\uD321\uC774\uAC00 \uACF5\uACA9 \uC18D\uB3C4\uB97C +5% \uC81C\uACF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WandOverflow_1731405604-wandoverflow_iii.tft_set13.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_Warpath", "name": "\uCD9C\uC815", "desc": "2\uB2E8\uACC4 2\uC131 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4\uC5D0\uAC8C 80\uC758 \uD53C\uD574\uB97C \uC785\uD78C \uD6C4 \uACE0\uB2E8\uACC4 \uCC54\uD53C\uC5B8\uACFC \uC544\uC774\uD15C\uC774 \uB4E4\uC5B4 \uC788\uB294 \uC0C1\uC790 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Warpath_1731404686-warpath_ii.tft_set13.png", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_WeStickTogether", "name": "\uD558\uB098\uB85C \uBB49\uCE58\uB294 \uAC70\uC9C0", "desc": "\uBB34\uC791\uC704 \uD2B9\uC131 \uC0C1\uC9D5 1\uAC1C\uC640 \uC644\uC131 \uC544\uC774\uD15C \uBAA8\uB8E8 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD574\uB2F9 \uD2B9\uC131\uC744 \uAC00\uC9C4 \uC544\uAD70\uC740 \uACF5\uACA9 \uC18D\uB3C4\uB97C 25% \uC5BB\uC2B5\uB2C8\uB2E4.\n\n2025 \uC544\uCF00\uC778\uC758 \uC138\uACC4\uB85C \uC804\uB7B5\uAC00\uC758 \uC655\uAD00", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_WeStickTogether.jpg", "tier": "prismatic", "effects": { "componentDrops": 3, "gold": 6 }, "category": "item" }, { "apiName": "DA_18_WeightTheWorth", "name": "\uBBF8\uD559\uC758 \uAE30\uB2E4\uB9BC", "desc": "\uCC54\uD53C\uC5B8\uC744 \uCC98\uC74C 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uD574\uB2F9 \uC720\uB2DB\uC758 \uBCF5\uC0AC\uBCF8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uB3D9\uC77C\uD55C \uCC54\uD53C\uC5B8\uC744 \uB2E4\uC2DC 3\uC131\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD558\uBA74 \uCD94\uAC00 \uBCF5\uC0AC\uBCF8\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WeightTheWorth_1788164138-T_AugmentIcon_Weight_The_Worth_2.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_WorldTour", "name": "\uC6D4\uB4DC \uD22C\uC5B4", "desc": "\uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C 7\uD68C\uB9C8\uB2E4 \uC644\uC131 \uC544\uC774\uD15C \uBAA8\uB8E8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WorldTour_1795002543-WorldTour.jpg", "tier": "silver", "effects": { "componentDrops": 1, "gold": 3 }, "category": "item" }, { "apiName": "DA_WorththeWait", "name": "\uAE30\uB2E4\uB9BC\uC758 \uBBF8\uD559", "desc": "\uBB34\uC791\uC704 1\uB2E8\uACC4 \uCC54\uD53C\uC5B8 1\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uD574\uB2F9 \uC720\uB2DB\uC758 \uBCF5\uC0AC\uBCF8\uC744 \uAC01 \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WorththeWait_1721202219-worththewait_ii.tft_set12.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_WorththeWaitII", "name": "\uAE30\uB2E4\uB9BC\uC758 \uBBF8\uD559 II", "desc": "\uBB34\uC791\uC704 2\uB2E8\uACC4 \uCC54\uD53C\uC5B8 \uBCF5\uC0AC\uBCF8 2\uBA85\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uD574\uB2F9 \uC720\uB2DB\uC758 \uBCF5\uC0AC\uBCF8\uC744 \uAC01 \uB77C\uC6B4\uB4DC \uC2DC\uC791 \uC2DC \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WorththeWaitII_1721202209-worththewait_iii.tft_set12.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_WovenMagic", "name": "\uC5BD\uD78C \uB9C8\uBC95", "desc": "\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC544\uAD70 \uCC54\uD53C\uC5B8\uC774 \uB9C8\uB098\uB97C 2200 \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uCD94\uAC00\uB85C \uC870\uD569 \uC544\uC774\uD15C 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. (\uCD5C\uB300: ?/3)", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TFT_Augment_TheVidalion.jpg", "tier": "gold", "effects": { "componentDrops": 2, "gold": 4 }, "category": "item" }, { "apiName": "DA_YoungAndWildAndFree", "name": "\uC80A\uC74C, \uAD11\uB780, \uC790\uC720", "desc": "\uACF5\uB3D9 \uC120\uD0DD \uB77C\uC6B4\uB4DC\uC5D0\uC11C \uC5B8\uC81C\uB098 \uC790\uC720\uB86D\uAC8C \uC6C0\uC9C1\uC77C \uC218 \uC788\uC2B5\uB2C8\uB2E4. 5\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/YoungAndWildAndFree_1685416392-Young-and-wild-and-free-I.TFT_Set9.png", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_ZekesHeraldAugment", "name": "\uC9C0\uD06C\uC758 \uC804\uB839", "desc": "\uC9C0\uD06C\uC758 \uC804\uB839 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29 \uC720\uB2DB\uACFC 2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uAC19\uC740 \uC5F4\uC758 \uC544\uAD70\uC774 \uACF5\uACA9 \uC18D\uB3C4\uB97C 33% \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ZekesHeraldA_1795002961-ZekesHeraldA.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_ZZRotAugment", "name": "\uC988\uB86F \uCC28\uC6D0\uBB38", "desc": "\uC988\uB86F \uCC28\uC6D0\uBB38 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uC7A5\uCC29 \uC2DC \uAC70\uB300\uD55C \uACF5\uD5C8 \uC0DD\uBB3C\uC744 \uC18C\uD658\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ZzRotPortalA_1795002967-ZzRotPortalA.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_BundleOShroomsSilver", "name": "\uBC84\uC12F \uD55C \uB2E4\uBC1C", "desc": "\uBC84\uC12F 6\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC01 \uBC84\uC12F\uC740 \uC0C8\uB85C\uACE0\uCE68 1\uD68C, \uACBD\uD5D8\uCE58 2 \uB610\uB294 3\uC758 \uC804\uB7B5\uAC00 \uCCB4\uB825\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.\n\n\uBC84\uC12F\uC740 \uB0AE\uC740 \uD655\uB960\uB85C \uAC70\uB300\uD574\uC9C0\uBA70 \uB450 \uBC30\uC758 \uC804\uB9AC\uD488\uC744 \uC81C\uACF5\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BundleoShrooms1_1795002385-BundleoShrooms1.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_TonsOfStatsI", "name": "\uC5C4\uCCAD\uB098\uAC8C \uC774\uB85C\uC6B4 \uD6A8\uACFC!", "desc": "\uC544\uAD70\uC774 \uCCB4\uB825\uC744 44, \uACF5\uACA9\uB825\uC744 4%, \uC8FC\uBB38\uB825\uC744 4%, \uBC29\uC5B4\uB825\uC744 4, \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 4, \uACF5\uACA9 \uC18D\uB3C4\uB97C 4%, \uB9C8\uB098\uB97C 4 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TonsofStats1_1788164623-T_AugmentIcon_TonsofStats.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_19_HeartsteelPrismaticTour", "name": "HEARTSTEEL \uD504\uB9AC\uC998 \uD22C\uC5B4", "desc": "HEARTSTEEL \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, HEARTSTEEL \uCC54\uD53C\uC5B8 3\uBA85, \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790 1\uAC1C, 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(7) HEARTSTEEL\uC744 \uD65C\uC131\uD654\uD55C \uC0C1\uD0DC\uC5D0\uC11C HEARTSTEEL \uC544\uAD70\uC73C\uB85C \uD53C\uD574\uB97C \uC785\uD788\uACE0, \uD53C\uD574\uB97C \uB9C9\uACE0, \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeartsteelPrismaticTour_1795003268-HeartsteelPrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_HeartsteelPrismaticTourPlus", "name": "HEARTSTEEL \uD504\uB9AC\uC998 \uD22C\uC5B4+", "desc": "HEARTSTEEL \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, HEARTSTEEL \uCC54\uD53C\uC5B8 3\uBA85, \uC870\uD569 \uC544\uC774\uD15C 3\uAC1C, 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(7) HEARTSTEEL\uC744 \uD65C\uC131\uD654\uD55C \uC0C1\uD0DC\uC5D0\uC11C HEARTSTEEL \uC544\uAD70\uC73C\uB85C \uD53C\uD574\uB97C \uC785\uD788\uACE0, \uD53C\uD574\uB97C \uB9C9\uACE0, \uCCB4\uB825\uC744 \uD68C\uBCF5\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HeartsteelPrismaticTourPlus_1795003272-HeartsteelPrismaticTourPlus.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_IonicSparkPrismaticTour", "name": "Ionic Spark \uD504\uB9AC\uC998 \uD22C\uC5B4", "desc": "Ionic Spark \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, Ionic Spark \uCC54\uD53C\uC5B8 3\uBA85, \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790, 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(7) Ionic Spark\uB97C \uD65C\uC131\uD654\uD558\uACE0 10\uB77C\uC6B4\uB4DC \uB3D9\uC548 \uC568\uBC94 \uC0AC\uC778\uC744 \uC218\uC9D1\uD55C \uD6C4 (10) Ionic Spark\uB97C \uBC30\uCE58\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IonicSparkPrismaticTour_1795003307-IonicSparkPrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_IonicSparkPrismaticTourPlus", "name": "Ionic Spark \uD504\uB9AC\uC998 \uD22C\uC5B4+", "desc": "Ionic Spark \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, Ionic Spark \uCC54\uD53C\uC5B8 3\uBA85, \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C, 10\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(7) Ionic Spark\uB97C \uD65C\uC131\uD654\uD558\uACE0 10\uB77C\uC6B4\uB4DC \uB3D9\uC548 \uC568\uBC94 \uC0AC\uC778\uC744 \uC218\uC9D1\uD55C \uD6C4 (10) Ionic Spark\uB97C \uBC30\uCE58\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IonicSparkPrismaticTourPlus_1795003313-IonicSparkPrismaticTourPlus.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_KDAPrismaticTour", "name": "K/DA \uD504\uB9AC\uC998 \uD22C\uC5B4", "desc": "K/DA \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, K/DA \uCC54\uD53C\uC5B8 3\uBA85, \uC18C\uD615 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 2\uAC1C, \uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 1\uAC1C, 10\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\nK/DA \uCC54\uD53C\uC5B8 \uBCC4 \uB808\uBCA8 \uCD1D\uD569 21 \uB2EC\uC131!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KDAPrismaticTour_1795003339-KDAPrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_KDAPrismaticTourPlus", "name": "K/DA \uD504\uB9AC\uC998 \uD22C\uC5B4+", "desc": "K/DA \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, K/DA \uCC54\uD53C\uC5B8 3\uBA85, \uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30 1\uAC1C, \uBB34\uB8CC \uC0C8\uB85C\uACE0\uCE68 8\uD68C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\nK/DA \uCC54\uD53C\uC5B8 \uBCC4 \uB808\uBCA8 \uCD1D\uD569 21 \uB2EC\uC131!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/KDAPrismaticTourPlus_1795003344-KDAPrismaticTourPlus.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_PentakillPrismaticTour", "name": "\uD39C\uD0C0\uD0AC \uD504\uB9AC\uC998 \uD22C\uC5B4", "desc": "\uD39C\uD0C0\uD0AC \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, \uD39C\uD0C0\uD0AC \uCC54\uD53C\uC5B8 3\uBA85, \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790 1\uAC1C, 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(7) \uD39C\uD0C0\uD0AC\uC774 \uD65C\uC131\uD654\uB41C \uC0C1\uD0DC\uC5D0\uC11C \uBE5B\uC758 \uC778\uB3C4\uC790\uB85C \uC801\uC744 \uCC98\uCE58\uD558\uACE0 10\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PentakillPrismaticTour_1795003385-PentakillPrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_PentakillPrismaticTourPlus", "name": "\uD39C\uD0C0\uD0AC \uD504\uB9AC\uC998 \uD22C\uC5B4+", "desc": "\uD39C\uD0C0\uD0AC \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, \uD39C\uD0C0\uD0AC \uCC54\uD53C\uC5B8 3\uBA85, \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C, 6\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(7) \uD39C\uD0C0\uD0AC\uC774 \uD65C\uC131\uD654\uB41C \uC0C1\uD0DC\uC5D0\uC11C \uBE5B\uC758 \uC778\uB3C4\uC790\uB85C \uC801\uC744 \uCC98\uCE58\uD558\uACE0 10\uB808\uBCA8\uC5D0 \uB3C4\uB2EC\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PentakillPrismaticTour_1795003385-PentakillPrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_PyramidScheme", "name": "\uD53C\uB77C\uBBF8\uB4DC \uC0AC\uAE30", "desc": "\uD53C\uB77C\uBBF8\uB4DC \uC0AC\uAE30 \uC0C1\uD0DC\uAC00 \uC544\uB2CC \uC0C1\uB300\uC640 \uC804\uD22C\uB97C \uCE58\uB978 \uD6C4, \uC0C1\uB300\uB85C\uBD80\uD130 1\uACE8\uB4DC\uB97C \uD6D4\uCE58\uACE0 \uC774 \uC99D\uAC15\uC758 \uC57D\uD654\uB41C \uBC84\uC804\uC744 \uBD80\uC5EC\uD569\uB2C8\uB2E4.\n\n\uB77C\uC6B4\uB4DC \uC2DC\uC791: \uC0AC\uAE30 \uC0C1\uD0DC\uC778 \uD50C\uB808\uC774\uC5B4 \uD558\uB098\uB2F9 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD558\uAC70\uB098, \uBAA8\uB4E0 \uD50C\uB808\uC774\uC5B4\uAC00 \uC0AC\uAE30 \uC0C1\uD0DC\uB77C\uBA74 10\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PyramidScheme_1795003390-PyramidScheme.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_19_TrueDamagePrismaticTour", "name": "True Damage \uD504\uB9AC\uC998 \uD22C\uC5B4", "desc": "True Damage \uD504\uB9AC\uC998 \uD018\uC2A4\uD2B8, True Damage \uCC54\uD53C\uC5B8 3\uBA85, \uC870\uD569 \uC544\uC774\uD15C 3\uAC1C, 2\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n(5) True Damage\uAC00 \uD65C\uC131\uD654\uB41C \uC0C1\uD0DC\uC5D0\uC11C \uC62C\uBC14\uB978 \uC21C\uC11C\uB85C \uC2B9\uB9AC\uC640 \uD328\uBC30\uB97C \uB2EC\uC131\uD558\uC138\uC694!", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TrueDamagePrismaticTour_1795003484-TrueDamagePrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_Annie19_HeroAugment", "name": "\uD2F0\uBC84! \uBB34\uB300\uAC00 \uC548 \uBCF4\uC5EC", "desc": "\uC560\uB2C8\uB97C \uD68D\uB4DD\uD558\uACE0 \uD2F0\uBC84\uB97C \uD574\uAE08\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC560\uB2C8\uAC00 \uC8FC\uBB38\uB825 \uB9C8\uBC95\uC0AC\uB85C \uBCC0\uD558\uBA70 \uC804\uD22C \uC2DC\uC791 \uC2DC \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uD2F0\uBC84\uC5D0\uAC8C \uC62C\uB77C\uD0D1\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Annie19HeroAugment_1795002708-Annie19HeroAugment.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Kennen19_HeroAugment", "name": "\uC9DC\uB9BF\uD55C \uC0AC\uB098\uC774", "desc": "\uCF00\uB128\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uCF00\uB128\uC774 \uC8FC\uBB38\uB825 \uC554\uC0B4\uC790\uB85C \uBCC0\uD558\uACE0 \uC801\uC744 \uCC98\uCE58\uD560 \uB54C\uB9C8\uB2E4 \uC2A4\uD0AC\uC5D0 \uC601\uAD6C\uD788 \uACE0\uC815 \uD53C\uD574\uAC00 \uCD94\uAC00\uB429\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Kennen19HeroAugment_1795002451-Kennen19HeroAugment.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_Lillia19_HeroAugment", "name": "\uCDA4\uCD94\uACE0 \uB6F0\uB180\uAE30", "desc": "\uB9B4\uB9AC\uC544\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uB9B4\uB9AC\uC544\uAC00 \uC8FC\uBB38\uB825 \uC804\uC0AC\uB85C \uBCC0\uD558\uACE0 \uC804\uC7A5\uC744 \uAC00\uB85C\uC9C0\uB974\uBA70 \uC2DC\uAC04\uC5D0 \uB530\uB77C \uC911\uCCA9\uB418\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Lillia19HeroAugment_1795002468-Lillia19HeroAugment.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_Olaf19_HeroAugment", "name": "\uB3C4\uB07C \uD06C\uB808\uC13C\uB3C4", "desc": "\uC62C\uB77C\uD504\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC62C\uB77C\uD504\uAC00 \uACF5\uACA9\uB825 \uC6D0\uAC70\uB9AC \uB51C\uB7EC\uB85C \uBCC0\uD558\uBA70 \uC0AC\uC6A9\uD560 \uB54C\uB9C8\uB2E4 \uAC15\uD654\uB418\uB294 \uB2E8\uC77C \uB300\uC0C1 \uC2A4\uD0AC\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Olaf19HeroAugment_1795002483-Olaf19HeroAugment.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_Renekton19_HeroAugment", "name": "\uC548\uC804 \uC694\uC6D0 \uADFC\uBB34 \uC911", "desc": "\uB808\uB125\uD1A4\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uB808\uB125\uD1A4\uC774 \uACF5\uACA9\uB825 \uC804\uC0AC\uAC00 \uB418\uC5B4 \uC77C\uAD11\uC695\uC744 \uD558\uBA70 \uC804\uD22C\uB97C \uC2DC\uC791\uD558\uACE0 \uC544\uAD70\uC774 \uC704\uD5D8\uC5D0 \uCC98\uD558\uBA74 \uCD9C\uB3D9\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Renekton19HeroAugment_1795002879-Renekton19HeroAugment.jpg", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_Sett19_HeroAugment", "name": "\uD380\uCE58\uB77C\uC778", "desc": "\uC138\uD2B8\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uAC00\uC7A5 \uAC15\uD55C \uC544\uAD70 \uC138\uD2B8\uAC00 \uACF5\uACA9\uB825 \uC804\uC0AC\uB85C \uBCC0\uD558\uACE0 \uD380\uCE58\uB85C \uC801\uC744 \uCC98\uD615\uD574 \uBA40\uB9AC \uB0A0\uB824 \uBC84\uB9BD\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Sett19HeroAugment_1795002495-Sett19HeroAugment.jpg", "tier": "silver", "effects": { "bonusHp": 120, "bonusAd": 10, "attackSpeedPct": 0.08 }, "category": "combat" }, { "apiName": "DA_BlindBoxIIPlus", "name": "\uBB34\uC791\uC704 \uC0C1\uC790 II", "desc": "\uBB34\uC791\uC704 \uD504\uB9AC\uC998 \uC99D\uAC15\uC744 \uC5BB\uACE0 12\uACE8\uB4DC\uB97C \uC783\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/DABlindBoxIIPlus_1795002774-DABlindBoxIIPlus.jpg", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_BlindBoxPlus", "name": "\uBB34\uC791\uC704 \uC0C1\uC790", "desc": "\uBB34\uC791\uC704 \uACE8\uB4DC \uC99D\uAC15\uC744 \uC5BB\uACE0 8\uACE8\uB4DC\uB97C \uC783\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BlindBoxPlus_1795002372-BlindBoxPlus.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_BlindBoxPlusPlus", "name": "\uBB34\uC791\uC704 \uC0C1\uC790", "desc": "\uBB34\uC791\uC704 \uACE8\uB4DC \uC99D\uAC15\uC744 \uC5BB\uACE0 14\uACE8\uB4DC\uB97C \uC783\uC2B5\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BlindBoxPlusPlus_1795002378-BlindBoxPlusPlus.jpg", "tier": "silver", "effects": { "gold": 6, "xp": 4 }, "category": "economy" }, { "apiName": "DA_Augment19_Manager_ManagementTrackPlus", "name": "\uB9E4\uB2C8\uC9C0\uBA3C\uD2B8\uC758 \uAE38+", "desc": "\uB9E4\uB2C8\uC800 \uC0C1\uC9D5\uACFC \uB808\uC624\uB098\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4. \uCC54\uD53C\uC5B8\uC774 \uB9E4\uB2C8\uC800\uB85C\uBD80\uD130 \uCD94\uAC00 \uD6A8\uACFC\uB97C \uC5BB\uC73C\uBA74 50% \uD655\uB960\uB85C 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.\n\n\uB9E4\uB2C8\uC800 \uD2B9\uC131\uC73C\uB85C 20\uACE8\uB4DC\uB97C \uBAA8\uC73C\uBA74 \uBB38\uB3C4 \uBC15\uC0AC\uC640 \uC6CC\uBAA8\uADF8\uC758 \uAC11\uC637\uC744 \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PentakillPrismaticTour_1795003385-PentakillPrismaticTour.jpg", "tier": "prismatic", "effects": { "gold": 13, "xp": 8 }, "category": "economy" }, { "apiName": "DA_BigGrabBag", "name": "\uD070 \uAFB8\uB7EC\uBBF8", "desc": "\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 3\uAC1C, 2\uACE8\uB4DC, \uC7AC\uC870\uD569\uAE30 1\uAC1C\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BigGrabBag_1685601074-grab-bag-ii.tft_set9.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_JeweledLotus_I", "name": "\uBCF4\uC11D \uC5F0\uAF43", "desc": "\uC544\uAD70\uC774 \uCE58\uBA85\uD0C0 \uD655\uB960 15%, \uC815\uBC00\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC815\uBC00: \uC2A4\uD0AC \uD53C\uD574\uC5D0 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uC815\uBC00 \uD68D\uB4DD \uC2DC \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC774 10% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/jeweled-lotus-ii.tft_set6_stage2.png", "tier": "gold", "effects": { "bonusHp": 168, "bonusAd": 14, "attackSpeedPct": 0.11 }, "category": "combat" }, { "apiName": "DA_JeweledLotus_II", "name": "\uBCF4\uC11D \uC5F0\uAF43 II", "desc": "\uC544\uAD70\uC774 \uCE58\uBA85\uD0C0 \uD655\uB960 25%, \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9 10%, \uC815\uBC00\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\n\uC815\uBC00: \uC2A4\uD0AC \uD53C\uD574\uC5D0 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uC815\uBC00 \uD68D\uB4DD \uC2DC \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC774 10% \uC99D\uAC00\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GreaterJeweledLotus_1685603229-jeweled-lotus-iii.png", "tier": "prismatic", "effects": { "bonusHp": 252, "bonusAd": 21, "attackSpeedPct": 0.17 }, "category": "combat" }, { "apiName": "DA_PandorasItemsIIMinus", "name": "\uD310\uB3C4\uB77C\uC758 \uC544\uC774\uD15C II", "desc": "\uB77C\uC6B4\uB4DC \uC2DC\uC791: \uB300\uAE30\uC11D\uC758 \uC544\uC774\uD15C\uC774 \uBB34\uC791\uC704\uB85C \uBCC0\uD569\uB2C8\uB2E4.\n\n\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C\uC640 1\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PandorasItems2_1685602633-pandora2.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }, { "apiName": "DA_PandorasItemsIIPlusPlus", "name": "\uD310\uB3C4\uB77C\uC758 \uC544\uC774\uD15C II++", "desc": "\uB77C\uC6B4\uB4DC \uC2DC\uC791: \uB300\uAE30\uC11D\uC758 \uC544\uC774\uD15C\uC774 \uBB34\uC791\uC704\uB85C \uBCC0\uD569\uB2C8\uB2E4.\n\n\uBB34\uC791\uC704 \uC870\uD569 \uC544\uC774\uD15C 2\uAC1C\uC640 7\uACE8\uB4DC\uB97C \uD68D\uB4DD\uD569\uB2C8\uB2E4.", "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PandorasItems2_1685602633-pandora2.png", "tier": "gold", "effects": { "gold": 8, "xp": 6 }, "category": "economy" }], "recipes": { "DA_Component_NegatronCloak+DA_Component_TearOfTheGoddess": "DA_AdaptiveHelm", "DA_Component_NeedlesslyLargeRod+DA_Component_SparringGloves": "DA_JeweledGauntlet", "DA_Component_BFSword+DA_Component_NegatronCloak": "DA_Bloodthirster", "DA_Component_TearOfTheGoddess+DA_Component_TearOfTheGoddess": "DA_BlueBuff", "DA_Component_ChainVest+DA_Component_ChainVest": "DA_BrambleVest", "DA_Component_ChainVest+DA_Component_NeedlesslyLargeRod": "DA_Crownguard", "DA_Component_NegatronCloak+DA_Component_NegatronCloak": "DA_DragonsClaw", "DA_Component_GiantsBelt+DA_Component_NegatronCloak": "DA_Evenshroud", "DA_Component_ChainVest+DA_Component_TearOfTheGoddess": "DA_ProtectorsVow", "DA_Component_Spatula+DA_Component_Spatula": "DA_TacticiansCrown", "DA_Component_BFSword+DA_Component_RecurveBow": "DA_GiantSlayer", "DA_Component_GiantsBelt+DA_Component_SparringGloves": "DA_StrikersFlail", "DA_Component_BFSword+DA_Component_ChainVest": "DA_EdgeOfNight", "DA_Component_NeedlesslyLargeRod+DA_Component_RecurveBow": "DA_GuinsoosRageblade", "DA_Component_SparringGloves+DA_Component_TearOfTheGoddess": "DA_HandOfJustice", "DA_Component_BFSword+DA_Component_NeedlesslyLargeRod": "DA_HextechGunblade", "DA_Component_BFSword+DA_Component_SparringGloves": "DA_InfinityEdge", "DA_Component_NeedlesslyLargeRod+DA_Component_NegatronCloak": "DA_IonicSpark", "DA_Component_ChainVest+DA_Component_NegatronCloak": "DA_GargoyleStoneplate", "DA_Component_RecurveBow+DA_Component_SparringGloves": "DA_LastWhisper", "DA_Component_BFSword+DA_Component_BFSword": "DA_Deathblade", "DA_Component_NeedlesslyLargeRod+DA_Component_TearOfTheGoddess": "DA_ArchangelsStaff", "DA_Component_GiantsBelt+DA_Component_NeedlesslyLargeRod": "DA_Morellonomicon", "DA_Component_GiantsBelt+DA_Component_RecurveBow": "DA_NashorsTooth", "DA_Component_NegatronCloak+DA_Component_SparringGloves": "DA_Quicksilver", "DA_Component_NeedlesslyLargeRod+DA_Component_NeedlesslyLargeRod": "DA_RabadonsDeathcap", "DA_Component_RecurveBow+DA_Component_RecurveBow": "DA_RedBuff", "DA_Component_GiantsBelt+DA_Component_TearOfTheGoddess": "DA_SpiritVisage", "DA_Component_NegatronCloak+DA_Component_RecurveBow": "DA_KrakensFury", "DA_Component_BFSword+DA_Component_TearOfTheGoddess": "DA_SpearOfShojin", "DA_Component_ChainVest+DA_Component_SparringGloves": "DA_SteadfastHeart", "DA_Component_BFSword+DA_Component_GiantsBelt": "DA_SteraksGage", "DA_Component_ChainVest+DA_Component_GiantsBelt": "DA_SunfireCape", "DA_Component_FryingPan+DA_Component_Spatula": "DA_TacticiansCape", "DA_Component_FryingPan+DA_Component_FryingPan": "DA_TacticiansShield", "DA_Component_SparringGloves+DA_Component_SparringGloves": "DA_ThiefsGloves", "DA_Component_ChainVest+DA_Component_RecurveBow": "DA_TitansResolve", "DA_Component_RecurveBow+DA_Component_TearOfTheGoddess": "DA_VoidStaff", "DA_Component_GiantsBelt+DA_Component_GiantsBelt": "DA_WarmogsArmor", "DA_Component_FryingPan+DA_Component_NeedlesslyLargeRod": "DA_Arcanist19_Emblem", "DA_Component_Spatula+DA_Component_TearOfTheGoddess": "DA_Oceansong19_Emblem", "DA_Component_ChainVest+DA_Component_FryingPan": "DA_Bodyguard19_Emblem", "DA_Component_RecurveBow+DA_Component_Spatula": "DA_Virtuosos19_Emblem", "DA_Component_FryingPan+DA_Component_GiantsBelt": "DA_Frontman19_Emblem", "DA_Component_ChainVest+DA_Component_Spatula": "DA_Heartsteel19_Emblem", "DA_Component_BFSword+DA_Component_FryingPan": "DA_Hitmaker19_Emblem", "DA_Component_GiantsBelt+DA_Component_Spatula": "DA_IllBeats19_Emblem", "DA_Component_NegatronCloak+DA_Component_Spatula": "DA_IonicSpark19_Emblem", "DA_Component_NeedlesslyLargeRod+DA_Component_Spatula": "DA_KDA19_Emblem", "DA_Component_BFSword+DA_Component_Spatula": "DA_Pentakill19_Emblem", "DA_Component_FryingPan+DA_Component_TearOfTheGoddess": "TFT_Emblem_CHANGEME", "DA_Component_FryingPan+DA_Component_SparringGloves": "DA_Renegade19_Emblem", "DA_Component_SparringGloves+DA_Component_Spatula": "DA_DemonVision19_Emblem", "DA_Component_FryingPan+DA_Component_NegatronCloak": "DA_Mosher19_Emblem", "DA_Component_FryingPan+DA_Component_RecurveBow": "DA_Swiftstriker19_Emblem" } };

// src/game/set19ItemsExtra.ts
var SET19_EXTRA_ITEMS = [
  {
    "apiName": "DA_Artifact_AegisOfDawn",
    "name": "\uC0C8\uBCBD\uC758 \uBC29\uD328",
    "desc": "2.5\uCD08\uB9C8\uB2E4 1\uCE78 \uB0B4 \uC801\uC758 \uBC29\uC5B4\uB825\uC744 3 \uD6D4\uCE58\uACE0 \uC7A5\uCC29 \uC720\uB2DB \uBC29\uC5B4\uB825\uC758 ?\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5\n\uD669\uD63C\uC758 \uBC29\uD328\uB3C4 \uC7A5\uCC29\uD558\uACE0 \uC788\uC744 \uACBD\uC6B0 \uC774 \uC544\uC774\uD15C\uC758 \uD6A8\uACFC\uAC00 \uB300\uC2E0 1.25\uCD08\uB9C8\uB2E4 \uBC1C\uB3D9\uB428\n\uC2A4\uD14C\uC774\uC9C0\uC5D0 \uBE44\uB840\uD574 \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uC99D\uAC00",
    "fromDesc": "%i:scaleHealth% +400\n%i:scaleArmor% +50",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AegisOfDawn_1777375383-tft_item_artifact_aegisofdawn_tft_set16_bordered.png",
    "kind": "artifact",
    "lolchessKey": "AegisOfDawn"
  },
  {
    "apiName": "DA_Artifact_AegisOfDusk",
    "name": "\uD669\uD63C\uC758 \uBC29\uD328",
    "desc": "2.5\uCD08\uB9C8\uB2E4 1\uCE78 \uB0B4 \uC801\uC758 \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 3 \uD6D4\uCE58\uACE0 \uC7A5\uCC29 \uC720\uB2DB \uB9C8\uBC95 \uC800\uD56D\uB825\uC758 18%\uB9CC\uD07C \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798\n\uC0C8\uBCBD\uC758 \uBC29\uD328\uB3C4 \uC7A5\uCC29\uD558\uACE0 \uC788\uC744 \uACBD\uC6B0 \uC774 \uC544\uC774\uD15C\uC758 \uD6A8\uACFC\uAC00 \uB300\uC2E0 1.25\uCD08\uB9C8\uB2E4 \uBC1C\uB3D9\uB428\n\uC2A4\uD14C\uC774\uC9C0\uC5D0 \uBE44\uB840\uD574 \uD53C\uD574\uB7C9 \uC99D\uAC00",
    "fromDesc": "%i:scaleHealth% +400\n%i:scaleMR% +70",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/AegisOfDusk_1777375357-tft_item_artifact_aegisofdusk_tft_set16_bordered.png",
    "kind": "artifact",
    "lolchessKey": "AegisOfDusk"
  },
  {
    "apiName": "DA_Artifact_BlightingJewel",
    "name": "\uC5ED\uBCD1\uC758 \uBCF4\uC11D",
    "desc": "\uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD788\uBA74 \uB300\uC0C1\uC758 \uB9C8\uBC95 \uC800\uD56D\uB825 2 \uAC10\uC18C. \uB300\uC0C1\uC758 \uB9C8\uBC95 \uC800\uD56D\uB825\uC774 0\uC774\uBA74 \uB300\uC2E0 \uC7A5\uCC29 \uC720\uB2DB\uC774 \uB9C8\uB098 2 \uD68D\uB4DD\n\uC9C0\uC18D \uD53C\uD574 \uD6A8\uACFC\uB294 \uC801 \uD558\uB098\uB2F9 0.5\uCD08\uB9C8\uB2E4 \uD55C \uBC88\uB9CC \uBC1C\uB3D9\uB429\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleAP% +20%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/BlightingJewel_1714029927-tft_item_artifact_blightingjewel.png",
    "kind": "artifact",
    "lolchessKey": "BlightingJewel"
  },
  {
    "apiName": "DA_Artifact_CappaJuice",
    "name": "\uCE74\uD30C \uC8FC\uC2A4",
    "desc": "\uC7A5\uCC29 \uC720\uB2DB\uC774 \uCC98\uCE58\uC5D0 \uAD00\uC5EC\uD560 \uB54C\uB9C8\uB2E4 \uBAA8\uC790 \uCC29\uC6A9. \uC7A5\uCC29 \uC720\uB2DB\uC774 \uBAA8\uC790 \uD558\uB098\uB2F9 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 1% \uD68D\uB4DD. \uC0AC\uB9DD \uC2DC \uBAA8\uB4E0 \uBAA8\uC790\uC758 20% \uC0C1\uC2E4\n\uD604\uC7AC \uBAA8\uC790 \uAC1C\uC218: ?",
    "fromDesc": "%i:scaleAD% +25%\n%i:scaleAP% +25%\n%i:scaleAS% +25%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CappaJuice_1777375350-tft16_artifact_kappajuice_tft_set16_bordered.png",
    "kind": "artifact",
    "lolchessKey": "CappaJuice"
  },
  {
    "apiName": "DA_CrownguardRadiant",
    "name": "\uCC2C\uB780\uD55C \uD06C\uB77C\uC6B4\uAC00\uB4DC",
    "desc": "\uC804\uD22C \uC2DC\uC791: 8\uCD08 \uB3D9\uC548 \uCD5C\uB300 \uCCB4\uB825\uC758 30%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD\n\uC7A5\uCC29 \uC720\uB2DB\uC5D0\uAC8C \uC801\uC6A9\uB418\uB294 \uCCB4\uB825 \uD68C\uBCF5 \uBC0F \uBCF4\uD638\uB9C9 \uD6A8\uACFC 50% \uC99D\uAC00",
    "fromDesc": "%i:scaleHealth% +200\n%i:scaleAP% +10%\n%i:scaleArmor% +20",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/CrownguardRadiant_1693376378-crownguard_radiant.png",
    "kind": "radiant",
    "baseKey": "Crownguard",
    "lolchessKey": "CrownguardRadiant"
  },
  {
    "apiName": "DA_Artifact_Dawncore",
    "name": "\uC0C8\uBCBD\uC2EC\uC7A5",
    "desc": "\uC7A5\uCC29 \uC720\uB2DB \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 10 \uAC10\uC18C. \uC774\uD6C4 \uB2E4\uC74C \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uB9C8\uB098 \uC18C\uBAA8\uB7C9 5% \uAC10\uC18C (\uCD5C\uC18C 15)",
    "fromDesc": "%i:scaleAD% +20%\n%i:scaleAP% +20%\n%i:TFTManaRegen% +1",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/PBEDawncore_1752038401-Dawncore.png",
    "kind": "artifact",
    "lolchessKey": "Dawncore"
  },
  {
    "apiName": "DA_Artifact_EternalPact",
    "name": "\uC601\uC6D0\uD55C \uC11C\uC57D",
    "desc": "\uC804\uD22C\uB2F9 \uD55C \uBC88, \uCD5C\uB300 \uCCB4\uB825\uC774 \uAC00\uC7A5 \uB9CE\uC740 \uC544\uAD70 \uCC54\uD53C\uC5B8\uACFC \uACB0\uC18D. \uD574\uB2F9 \uC544\uAD70 \uC0AC\uB9DD \uC2DC \uB9C8\uB098 \uC7AC\uC0DD 10, \uC8FC\uBB38\uB825 40% \uD68D\uB4DD.\n\uD574\uB2F9 \uC544\uAD70\uC774 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uB9C8\uB098 10 \uD68D\uB4DD. 6\uCD08\uB9C8\uB2E4 \uD574\uB2F9 \uC544\uAD70\uC5D0\uAC8C \uC7A5\uCC29 \uC720\uB2DB \uC8FC\uBB38\uB825\uC758 200%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uBD80\uC5EC",
    "fromDesc": "%i:scaleAP% +35%\n%i:TFTManaRegen% +1",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/EternalPact_1777375398-tft16_artifact_eternalpact_tft_set16_bordered.png",
    "kind": "artifact",
    "lolchessKey": "EternalPact"
  },
  {
    "apiName": "DA_EvenshroudRadiant",
    "name": "\uCC2C\uB780\uD55C \uC800\uB141\uAC11\uC8FC",
    "desc": "3\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uC801 30% \uD30C\uC5F4. \uC804\uD22C \uC2DC\uC791 \uD6C4 20\uCD08 \uB3D9\uC548 \uBC29\uC5B4\uB825\uACFC \uB9C8\uBC95 \uC800\uD56D\uB825 50 \uC99D\uAC00\n\uD30C\uC5F4: \uBC29\uC5B4\uB825 \uAC10\uC18C",
    "fromDesc": "%i:scaleHealth% +500\n%i:scaleMR% +40",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/EvenshroudRadiant_1693376501-evenshroud_radiant.png",
    "kind": "radiant",
    "baseKey": "Evenshroud",
    "lolchessKey": "EvenshroudRadiant"
  },
  {
    "apiName": "DA_ProtectorsVowRadiant",
    "name": "\uCC2C\uB780\uD55C \uC218\uD638\uC790\uC758 \uB9F9\uC138",
    "desc": "\uC804\uD22C \uC2DC\uC791: \uB9C8\uB098 40 \uD68D\uB4DD\n\uCCB4\uB825\uC774 40%\uC77C \uB54C \uB9C8\uB098 30 \uBC0F \uCD5C\uB300 \uCCB4\uB825\uC758 50%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD",
    "fromDesc": "%i:scaleArmor% +50\n%i:scaleMR% +50\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/FimbulwinterRadiant_1662688928-fimbulwinter_radiant.png",
    "kind": "radiant",
    "baseKey": "Fimbulwinter",
    "lolchessKey": "FimbulwinterRadiant"
  },
  {
    "apiName": "DA_Artifact_Fishbones",
    "name": "\uC0DD\uC120\uB300\uAC00\uB9AC",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uBB34\uC791\uC704 \uC801\uC744 \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815. \uACF5\uACA9 \uC0AC\uAC70\uB9AC +2 \uC99D\uAC00",
    "fromDesc": "%i:scaleAD% +35%\n%i:scaleAS% +25%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Fishbones_1714028339-tft_item_artifact_fishbones.png",
    "kind": "artifact",
    "lolchessKey": "Fishbones"
  },
  {
    "apiName": "DA_Artifact_NavoriFlickerblade",
    "name": "\uBA85\uBA78\uAC80",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uC911\uCCA9\uB418\uB294 \uACF5\uACA9 \uC18D\uB3C4 4% \uD68D\uB4DD. \uB610\uD55C \uAE30\uBCF8 \uACF5\uACA9 3\uD68C\uB9C8\uB2E4 \uACF5\uACA9\uB825 2%, \uC8FC\uBB38\uB825 2% \uD68D\uB4DD",
    "fromDesc": "%i:scaleAP% +10%\n%i:scaleAS% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Flickerblade_1748484851-\uBA85\uBA78\uAC80.jpg",
    "kind": "artifact",
    "lolchessKey": "Flickerblade"
  },
  {
    "apiName": "DA_Artifact_ForbiddenIdol",
    "name": "\uAE08\uC9C0\uB41C \uC6B0\uC0C1",
    "desc": "\uBCF4\uD638\uB9C9 \uD761\uC218\uB7C9\uC758 50%\uAC00 \uCD5C\uB300 \uCCB4\uB825\uC73C\uB85C \uC804\uD658\uB429\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleHealth% +500\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ForbiddenIdol_1714030179-tft_item_artifact_forbiddenidol.png",
    "kind": "artifact",
    "lolchessKey": "ForbiddenIdol"
  },
  {
    "apiName": "DA_Artifact_GamblersBlade",
    "name": "\uB3C4\uBC15\uAFBC\uC758 \uCE7C\uB0A0",
    "desc": "\uBCF4\uC720\uD55C \uACE8\uB4DC\uB9C8\uB2E4 \uCD94\uAC00 \uACF5\uACA9 \uC18D\uB3C4 1% \uD68D\uB4DD. (\uCD5C\uB300 30\uACE8\uB4DC)\n\uAE30\uBCF8 \uACF5\uACA9\uD560 \uB54C\uB9C8\uB2E4 6% \uD655\uB960\uB85C 1\uACE8\uB4DC \uD68D\uB4DD\n\uC774\uBC88 \uAC8C\uC784\uC5D0\uC11C \uD68D\uB4DD\uD55C \uACE8\uB4DC: ?\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleAS% +55%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GamblersBlade_1699930369-tft10_gamblersblade.tft_set10%20(1).png",
    "kind": "artifact",
    "lolchessKey": "GamblersBlade"
  },
  {
    "apiName": "DA_Artifact_HellfireHatchet",
    "name": "\uC9C0\uC625\uBD88 \uC190\uB3C4\uB07C",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uC7A5\uCC29 \uC720\uB2DB \uCD5C\uB300 \uCCB4\uB825\uC758 3%\uB9CC\uD07C \uCD94\uAC00 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD798. \uC783\uC740 \uCCB4\uB825 1%\uB2F9 \uACF5\uACA9 \uC18D\uB3C4 1.5% \uD68D\uB4DD",
    "fromDesc": "%i:scaleHealth% +400\n%i:scaleSV% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HellfireHatchet_1777375329-tft_item_artifact_hellfirehatchet_tft_set16_bordered.png",
    "kind": "artifact",
    "lolchessKey": "HellfireHatchet"
  },
  {
    "apiName": "DA_Artifact_HorizonFocus",
    "name": "\uC9C0\uD3C9\uC120\uC758 \uCD08\uC810",
    "desc": "\uC801\uC744 \uAE30\uC808\uC2DC\uD0A4\uBA74 \uBCBC\uB77D\uC744 \uB5A8\uC5B4\uB728\uB824 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 30%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD799\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleHealth% +250\n%i:scaleArmor% +20\n%i:scaleMR% +20\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/HorizonFocus_1714029051-tft_item_artifact_horizonfocus.png",
    "kind": "artifact",
    "lolchessKey": "HorizonFocus"
  },
  {
    "apiName": "DA_Artifact_Hullcrusher",
    "name": "\uC120\uCCB4\uBD84\uC1C4\uC790",
    "desc": "\uC804\uD22C \uC2DC\uC791: \uC778\uC811\uD55C \uC544\uAD70\uC774 \uC5C6\uB2E4\uBA74 \uCCB4\uB825 500, \uACF5\uACA9\uB825 15%, \uC8FC\uBB38\uB825 15% \uD68D\uB4DD",
    "fromDesc": "%i:scaleArmor% +60\n%i:scaleMR% +60",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Hullcrusher_1710227062-tft9_ornnitem_hullbreaker.png",
    "kind": "artifact",
    "lolchessKey": "Hullcrusher"
  },
  {
    "apiName": "DA_Artifact_TheIndomitable",
    "name": "\uBD88\uAD74",
    "desc": "\uC7A5\uCC29 \uC2DC \uC774\uB3D9 \uC18D\uB3C4 \uB300\uD3ED \uAC10\uC18C\n\uCD5C\uB300 \uCCB4\uB825 15% \uD68D\uB4DD \uBC0F \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uAC00 \uB418\uACE0 \uD604\uC7AC \uB300\uC0C1\uC744 \uADFC\uC811 \uACF5\uACA9 \uC0AC\uAC70\uB9AC\uB85C \uB04C\uC5B4\uB2F9\uAE40\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleHealth% +500\n%i:scaleArmor% +20\n%i:scaleMR% +20",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/IndomitableGauntlet_1748484841-\uBD88\uAD74.jpg",
    "kind": "artifact",
    "lolchessKey": "IndomitableGauntlet"
  },
  {
    "apiName": "DA_AdaptiveHelm_Radiant",
    "name": "\uCC2C\uB780\uD55C \uC801\uC751\uD615 \uD22C\uAD6C",
    "desc": "\uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uB9C8\uB098 30% \uC99D\uAC00. \uC7A5\uCC29 \uC2DC \uC5ED\uD560\uAD70\uC5D0 \uB530\uB77C \uCD94\uAC00 \uD6A8\uACFC \uD68D\uB4DD\n\uD0F1\uCEE4 \uBC0F \uC804\uC0AC: \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825 85 \uD68D\uB4DD\n\uAE30\uD0C0 \uC5ED\uD560\uAD70: \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 35% \uD68D\uB4DD",
    "fromDesc": "%i:scaleMR% +40\n%i:TFTManaRegen% +6",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/JakshotheProtean_1693364692-adaptive_helm_radiant.png",
    "kind": "radiant",
    "baseKey": "JakshotheProtean",
    "lolchessKey": "JakshotheProtean"
  },
  {
    "apiName": "DA_Artifact_LichBane",
    "name": "\uB9AC\uCE58\uBCA0\uC778",
    "desc": "\uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD55C \uD6C4 \uCCAB \uBC88\uC9F8 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC ?\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798\n\uC2A4\uD14C\uC774\uC9C0\uC5D0 \uBE44\uB840\uD574 \uD53C\uD574\uB7C9 \uC99D\uAC00",
    "fromDesc": "%i:scaleAP% +55%\n%i:scaleAS% +10%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LichBane_1714030255-tft_item_artifact_lichbane.png",
    "kind": "artifact",
    "lolchessKey": "LichBane"
  },
  {
    "apiName": "DA_Artifact_LightshieldCrest",
    "name": "\uB77C\uC774\uD2B8\uC2E4\uB4DC \uBB38\uC7A5",
    "desc": "3\uCD08\uB9C8\uB2E4 \uCCB4\uB825 \uBE44\uC728\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC5D0\uAC8C 5\uCD08 \uB3D9\uC548 \uBC29\uC5B4\uB825\uACFC \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 \uD569\uD55C \uC218\uCE58\uC758 70%\uB9CC\uD07C \uD53C\uD574\uB97C \uD761\uC218\uD558\uB294 \uBCF4\uD638\uB9C9\uC744 \uC50C\uC6C0\n\uC0AC\uB9DD \uC2DC \uBAA8\uB4E0 \uC544\uAD70\uC5D0\uAC8C \uC774 \uBCF4\uD638\uB9C9 \uBD80\uC5EC",
    "fromDesc": "%i:scaleArmor% +55\n%i:scaleMR% +55",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LightshieldCrest_1714030338-tft_item_artifact_lightshieldcrest.png",
    "kind": "artifact",
    "lolchessKey": "LightshieldCrest"
  },
  {
    "apiName": "DA_Artifact_LudensTempest",
    "name": "\uB8E8\uB374\uC758 \uD3ED\uD48D",
    "desc": "\uB300\uC0C1 \uCC98\uCE58 \uD6C4 \uB0A8\uB294 \uD53C\uD574\uB7C9\uC758 100%+130\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB300\uC0C1\uACFC \uAC00\uC7A5 \uAC00\uAE4C\uC6B4 \uC801 \uB450 \uBA85\uC5D0\uAC8C \uC785\uD799\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleAD% +55%\n%i:scaleAP% +55%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LudensTempest_1714029478-tft_item_artifact_ludenstempest.png",
    "kind": "artifact",
    "lolchessKey": "LudensTempest"
  },
  {
    "apiName": "DA_Artifact_Mittens",
    "name": "\uBC29\uD55C \uC7A5\uAC11",
    "desc": "\uCC29\uC6A9\uC790\uC758 \uBAB8\uC9D1\uC774 \uC904\uACE0 \uC774\uB3D9 \uC18D\uB3C4\uAC00 \uC99D\uAC00\uD558\uBA70 \uB454\uD654, \uD654\uC0C1, \uC0C1\uCC98 \uD6A8\uACFC\uC5D0 \uBA74\uC5ED\uC774 \uB428\n\uB454\uD654: \uACF5\uACA9 \uC18D\uB3C4 \uAC10\uC18C\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C",
    "fromDesc": "%i:scaleAS% +65%\n%i:scaleDA% +15%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Mittens_1714029155-tft_item_artifact_mittens.png",
    "kind": "artifact",
    "lolchessKey": "Mittens"
  },
  {
    "apiName": "DA_Artifact_MogulsMail",
    "name": "\uAC70\uBB3C\uC758 \uAC11\uC637",
    "desc": "\uD53C\uD574\uB97C \uC785\uC73C\uBA74 \uBC29\uC5B4\uB825 1, \uB9C8\uBC95 \uC800\uD56D\uB825 1, \uCCB4\uB825 3 \uD68D\uB4DD. (\uCD5C\uB300 35\uD68C \uC911\uCCA9)\n\uCD5C\uB300 \uC911\uCCA9 \uC2DC %i:goldCoins% 1\uACE8\uB4DC \uD68D\uB4DD. \uC774\uD6C4 11\uCD08\uB9C8\uB2E4 %i:goldCoins% 1\uACE8\uB4DC \uD68D\uB4DD\n\uC774\uBC88 \uAC8C\uC784\uC5D0\uC11C \uD68D\uB4DD\uD55C \uACE8\uB4DC: ?\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleHealth% +300",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MogulsMail_1693364912-moguls_mail.png",
    "kind": "artifact",
    "lolchessKey": "MogulsMail"
  },
  {
    "apiName": "DA_NashorsToothRadiant",
    "name": "\uCC2C\uB780\uD55C \uB0B4\uC154\uC758 \uC774\uBE68",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCD94\uAC00 \uB9C8\uB098 4 \uD68D\uB4DD. \uCE58\uBA85\uD0C0 \uC801\uC911 \uC2DC \uCD94\uAC00 \uB9C8\uB098 \uD68D\uB4DD",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleAP% +30%\n%i:scaleAS% +20%\n%i:scaleCrit% +40%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/NashorsToothRadiant_1693376535-nashors_tooth_radiant.png",
    "kind": "radiant",
    "baseKey": "NashorsTooth",
    "lolchessKey": "NashorsToothRadiant"
  },
  {
    "apiName": "DA_Artifact_DeathsDefiance",
    "name": "\uC8FD\uC74C\uC758 \uC800\uD56D",
    "desc": "\uBC1B\uB294 \uD53C\uD574\uB7C9\uC758 50%\uB97C 4\uCD08 \uB3D9\uC548 \uCE58\uBA85\uC801\uC774\uC9C0 \uC54A\uC740 \uD53C\uD574\uB85C \uBC1B\uC74C\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleAD% +25%\n%i:scaleArmor% +40\n%i:scaleAS% +15%\n%i:scaleSV% +25%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemDeathsDance_1644815852.png",
    "kind": "artifact",
    "lolchessKey": "OrnnItemDeathsDance"
  },
  {
    "apiName": "DA_Artifact_Manazane",
    "name": "\uB9C8\uB098\uC790\uB124",
    "desc": "\uC804\uD22C \uC911 \uCC98\uC74C\uC73C\uB85C \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD558\uBA74 5\uCD08 \uB3D9\uC548 \uB9C8\uB098 110 \uD68D\uB4DD",
    "fromDesc": "%i:scaleAD% +15%\n%i:scaleAP% +15%\n%i:TFTManaRegen% +1",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemMuramana_1644815872.png",
    "kind": "artifact",
    "lolchessKey": "OrnnItemMuramana"
  },
  {
    "apiName": "DA_Artifact_GoldCollector",
    "name": "\uD669\uAE08 \uC9D5\uC218\uC758 \uCD1D",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uCD5C\uB300 \uCCB4\uB825\uC758 12%\uBCF4\uB2E4 \uCCB4\uB825\uC774 \uB0AE\uC740 \uC801\uC744 \uCC98\uD615. \uCC54\uD53C\uC5B8 \uCC98\uD615 \uC2DC 25% \uD655\uB960\uB85C 1\uACE8\uB4DC\uB97C \uB5A8\uC5B4\uB728\uB9BC\n\uACE8\uB4DC \uD68D\uB4DD\uB7C9: ?\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleAD% +35%\n%i:scaleCrit% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemTheCollector_1644815905.png",
    "kind": "artifact",
    "lolchessKey": "OrnnItemTheCollector"
  },
  {
    "apiName": "DA_Artifact_InfinityForce",
    "name": "\uBB34\uD55C\uD55C \uC0BC\uC704\uC77C\uCCB4",
    "desc": "\uC5C6\uB294 \uAC8C \uC5C6\uC2B5\uB2C8\uB2E4!",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleArmor% +30\n%i:scaleMR% +30\n%i:scaleAS% +30%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemTrinityForce_1644815912.png",
    "kind": "artifact",
    "lolchessKey": "OrnnItemTrinityForce"
  },
  {
    "apiName": "DA_Artifact_ZhonyasParadox",
    "name": "\uC874\uC57C\uC758 \uC5ED\uC124",
    "desc": "\uC804\uD22C\uB2F9 \uD55C \uBC88, \uCCB4\uB825\uC774 40%\uC77C \uB54C 3\uCD08 \uB3D9\uC548 \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uB294 \uC800\uC9C0 \uBD88\uAC00 \uBC0F \uBB34\uC801 \uC0C1\uD0DC \uC9C4\uC785\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleAP% +25%\n%i:scaleArmor% +25\n%i:scaleMR% +25",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemZhonyasHourglass_1644815918.png",
    "kind": "artifact",
    "lolchessKey": "OrnnItemZhonyasHourglass"
  },
  {
    "apiName": "DA_ArchangelsStaffRadiant",
    "name": "\uCC2C\uB780\uD55C \uB300\uCC9C\uC0AC\uC758 \uC9C0\uD321\uC774",
    "desc": "\uC804\uD22C \uC911 5\uCD08\uB9C8\uB2E4 \uC8FC\uBB38\uB825 40% \uC99D\uAC00",
    "fromDesc": "%i:scaleAP% +60%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientArchangelsStaff_1651209951.png",
    "kind": "radiant",
    "baseKey": "RadientArchangelsStaff",
    "lolchessKey": "RadientArchangelsStaff"
  },
  {
    "apiName": "DA_BloodthirsterRadiant",
    "name": "\uCC2C\uB780\uD55C \uD53C\uBC14\uB77C\uAE30",
    "desc": "\uC804\uD22C\uB2F9 \uD55C \uBC88, \uCCB4\uB825\uC774 50%\uC77C \uB54C \uCD5C\uB300 \uCCB4\uB825\uC758 50%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD. \uC774 \uD6A8\uACFC\uAC00 \uBC1C\uB3D9\uB41C \uD6C4 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 30% \uD68D\uB4DD",
    "fromDesc": "%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleMR% +40\n%i:scaleSV% +40%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientBloodthirster_1651209965.png",
    "kind": "radiant",
    "baseKey": "RadientBloodthirster",
    "lolchessKey": "RadientBloodthirster"
  },
  {
    "apiName": "DA_BlueBuffRadiant",
    "name": "\uCC2C\uB780\uD55C \uD478\uB978 \uD30C\uC218\uAFBC",
    "desc": "\uC804\uD22C \uC2DC\uC791: \uB9C8\uB098 20 \uD68D\uB4DD",
    "fromDesc": "%i:scaleAD% +40%\n%i:scaleAP% +40%\n%i:TFTManaRegen% +12",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientBlueBuff_1651209972.png",
    "kind": "radiant",
    "baseKey": "RadientBlueBuff",
    "lolchessKey": "RadientBlueBuff"
  },
  {
    "apiName": "DA_BrambleVestRadiant",
    "name": "\uCC2C\uB780\uD55C \uB364\uBD88 \uC870\uB07C",
    "desc": "\uCD5C\uB300 \uCCB4\uB825 12% \uD68D\uB4DD\n\uAE30\uBCF8 \uACF5\uACA9\uC73C\uB85C \uBC1B\uB294 \uD53C\uD574 10% \uAC10\uC18C. \uAE30\uBCF8 \uACF5\uACA9\uC5D0 \uB9DE\uC744 \uACBD\uC6B0 \uC778\uC811\uD55C \uBAA8\uB4E0 \uC801\uC5D0\uAC8C 200\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798\n\uC7AC\uC0AC\uC6A9 \uB300\uAE30\uC2DC\uAC04: 2\uCD08",
    "fromDesc": "%i:scaleArmor% +100",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientBrambleVest_1651209978.png",
    "kind": "radiant",
    "baseKey": "RadientBrambleVest",
    "lolchessKey": "RadientBrambleVest"
  },
  {
    "apiName": "DA_DeathbladeRadiant",
    "name": "\uCC2C\uB780\uD55C \uC8FD\uC74C\uC758 \uAC80",
    "desc": "\uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uACF5\uACA9\uB825 30% \uC99D\uAC00?",
    "fromDesc": "%i:scaleAD% +100%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientDeathblade_1651209988.png",
    "kind": "radiant",
    "baseKey": "RadientDeathblade",
    "lolchessKey": "RadientDeathblade"
  },
  {
    "apiName": "DA_DragonsClawRadiant",
    "name": "\uCC2C\uB780\uD55C \uC6A9\uC758 \uBC1C\uD1B1",
    "desc": "\uCD5C\uB300 \uCCB4\uB825 28% \uD68D\uB4DD.\n2\uCD08\uB9C8\uB2E4 \uCD5C\uB300 \uCCB4\uB825\uC758 5%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5",
    "fromDesc": "%i:scaleMR% +120",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientDragonsClaw_1651209994.png",
    "kind": "radiant",
    "baseKey": "RadientDragonsClaw",
    "lolchessKey": "RadientDragonsClaw"
  },
  {
    "apiName": "DA_EdgeOfNightRadiant",
    "name": "\uCC2C\uB780\uD55C \uBC24\uC758 \uB05D\uC790\uB77D",
    "desc": "\uCCB4\uB825\uC774 40%\uC77C \uB54C \uC7A0\uC2DC \uB300\uC0C1\uC73C\uB85C \uC9C0\uC815\uD560 \uC218 \uC5C6\uAC8C \uB418\uBA70 \uD574\uB85C\uC6B4 \uD6A8\uACFC \uC81C\uAC70 \uBC0F \uC804\uCCB4 \uC783\uC740 \uCCB4\uB825 \uD68C\uBCF5",
    "fromDesc": "%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleArmor% +40\n%i:scaleAS% +30%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientEdgeofNight_1651209999.png",
    "kind": "radiant",
    "baseKey": "RadientEdgeofNight",
    "lolchessKey": "RadientEdgeofNight"
  },
  {
    "apiName": "DA_GargoyleStoneplate_Radiant",
    "name": "\uCC2C\uB780\uD55C \uAC00\uACE0\uC77C \uB3CC\uAC11\uC637",
    "desc": "\uC801\uC758 \uACF5\uACA9 \uB300\uC0C1\uC774 \uB418\uBA74 \uBC29\uC5B4\uB825\uC774 20, \uB9C8\uBC95 \uC800\uD56D\uB825\uC774 20 \uC99D\uAC00. \uACF5\uACA9\uD558\uB294 \uC801\uC774 \uB298\uC5B4\uB098\uBA74 \uC911\uCCA9\uB418\uC5B4 \uC801\uC6A9",
    "fromDesc": "%i:scaleHealth% +400\n%i:scaleArmor% +50\n%i:scaleMR% +50",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientGargoyleStoneplate_1651210010.png",
    "kind": "radiant",
    "baseKey": "RadientGargoyleStoneplate",
    "lolchessKey": "RadientGargoyleStoneplate"
  },
  {
    "apiName": "DA_GiantSlayer_Radiant",
    "name": "\uCC2C\uB780\uD55C \uAC70\uC778 \uD559\uC0B4\uC790",
    "desc": "\uD0F1\uCEE4\uB97C \uC0C1\uB300\uB85C \uCD94\uAC00 \uD53C\uD574 \uC99D\uD3ED 30% \uD68D\uB4DD",
    "fromDesc": "%i:scaleAD% +30%\n%i:scaleAP% +30%\n%i:scaleAS% +30%\n%i:scaleDA% +30%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientGiantSlayer_1651210017.png",
    "kind": "radiant",
    "baseKey": "RadientGiantSlayer",
    "lolchessKey": "RadientGiantSlayer"
  },
  {
    "apiName": "DA_GuinsoosRagebladeRadiant",
    "name": "\uCC2C\uB780\uD55C \uAD6C\uC778\uC218\uC758 \uACA9\uB178\uAC80",
    "desc": "\uB9E4\uCD08 \uACF5\uACA9 \uC18D\uB3C4 16% \uD68D\uB4DD (\uC911\uCCA9 \uAC00\uB2A5)",
    "fromDesc": "%i:scaleAP% +20%\n%i:scaleAS% +25%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientGuinsoosRageblade_1651210023.png",
    "kind": "radiant",
    "baseKey": "RadientGuinsoosRageblade",
    "lolchessKey": "RadientGuinsoosRageblade"
  },
  {
    "apiName": "DA_HandOfJusticeRadiant",
    "name": "\uCC2C\uB780\uD55C \uC815\uC758\uC758 \uC190\uAE38",
    "desc": "2\uAC00\uC9C0 \uD6A8\uACFC \uD68D\uB4DD:\n\u2022 \uACF5\uACA9\uB825 35%, \uC8FC\uBB38\uB825 35%\n\u2022 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 25%\n\uCCB4\uB825\uC774 50%\uB97C \uB118\uC744 \uB54C \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 \uB450 \uBC30\uB85C \uC99D\uAC00. \uCCB4\uB825\uC774 50% \uC544\uB798\uC77C \uB54C \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 \uB450 \uBC30\uB85C \uC99D\uAC00",
    "fromDesc": "%i:scaleCrit% +40%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientHandofJustice_1651210027.png",
    "kind": "radiant",
    "baseKey": "RadientHandofJustice",
    "lolchessKey": "RadientHandofJustice"
  },
  {
    "apiName": "DA_HextechGunbladeRadiant",
    "name": "\uCC2C\uB780\uD55C \uB9C8\uBC95\uACF5\uD559 \uCD1D\uAC80",
    "desc": "\uC785\uD78C \uD53C\uD574\uB7C9\uC758 40%\uB9CC\uD07C \uCCB4\uB825 \uBE44\uC728\uC774 \uAC00\uC7A5 \uB0AE\uC740 \uC544\uAD70\uC758 \uCCB4\uB825 \uD68C\uBCF5\n\uC544\uAD70 \uCCB4\uB825 \uD68C\uBCF5\uB7C9: ?",
    "fromDesc": "%i:scaleAD% +40%\n%i:scaleAP% +40%\n%i:scaleSV% +30%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientHextechGunblade_1651210032.png",
    "kind": "radiant",
    "baseKey": "RadientHextechGunblade",
    "lolchessKey": "RadientHextechGunblade"
  },
  {
    "apiName": "DA_InfinityEdgeRadiant",
    "name": "\uCC2C\uB780\uD55C \uBB34\uD55C\uC758 \uB300\uAC80",
    "desc": "\uC815\uBC00\uC744 \uC5BB\uC2B5\uB2C8\uB2E4.\n\uC815\uBC00: \uC2A4\uD0AC \uD53C\uD574\uC5D0 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uC815\uBC00 \uD68D\uB4DD \uC2DC \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC774 10% \uC99D\uAC00\uD569\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleAD% +75%\n%i:scaleCrit% +75%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientInfinityEdge_1651210037.png",
    "kind": "radiant",
    "baseKey": "RadientInfinityEdge",
    "lolchessKey": "RadientInfinityEdge"
  },
  {
    "apiName": "DA_IonicSparkRadiant",
    "name": "\uCC2C\uB780\uD55C \uC774\uC628 \uCDA9\uACA9\uAE30",
    "desc": "2\uCE78 \uB0B4 \uC801\uC5D0\uAC8C \uD30C\uC1C4 30% \uC801\uC6A9. \uD574\uB2F9 \uC801\uC740 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uC0AC\uC6A9\uD55C \uB9C8\uB098\uC758 300%\uC5D0 \uD574\uB2F9\uD558\uB294 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uC74C\n\uD30C\uC1C4: \uB9C8\uBC95 \uC800\uD56D\uB825 \uAC10\uC18C",
    "fromDesc": "%i:scaleHealth% +700\n%i:scaleAP% +30%\n%i:scaleMR% +70",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientIonicSpark_1651210041.png",
    "kind": "radiant",
    "baseKey": "RadientIonicSpark",
    "lolchessKey": "RadientIonicSpark"
  },
  {
    "apiName": "DA_JeweledGauntletRadiant",
    "name": "\uCC2C\uB780\uD55C \uBCF4\uC11D \uAC74\uD2C0\uB9BF",
    "desc": "\uC815\uBC00 \uD68D\uB4DD\n\uC815\uBC00: \uC2A4\uD0AC \uD53C\uD574\uC5D0 \uCE58\uBA85\uD0C0\uAC00 \uC801\uC6A9\uB420 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uCD94\uAC00 \uC815\uBC00 \uD68D\uB4DD \uC2DC \uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9\uC774 10% \uC99D\uAC00\uD569\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleAP% +75%\n%i:scaleCrit% +75%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientJeweledGauntlet_1651210047.png",
    "kind": "radiant",
    "baseKey": "RadientJeweledGauntlet",
    "lolchessKey": "RadientJeweledGauntlet"
  },
  {
    "apiName": "DA_LastWhisperRadiant",
    "name": "\uCC2C\uB780\uD55C \uCD5C\uD6C4\uC758 \uC18D\uC0AD\uC784",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uD53C\uD574\uB97C \uC785\uD790 \uACBD\uC6B0 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uD30C\uC5F4 30% \uC801\uC6A9. \uC774 \uD6A8\uACFC\uB294 \uC911\uCCA9\uB418\uC9C0 \uC54A\uC74C\n\uD30C\uC5F4: \uBC29\uC5B4\uB825 \uAC10\uC18C",
    "fromDesc": "%i:scaleAD% +45%\n%i:scaleAS% +40%\n%i:scaleCrit% +40%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientLastWhisper_1651210053.png",
    "kind": "radiant",
    "baseKey": "RadientLastWhisper",
    "lolchessKey": "RadientLastWhisper"
  },
  {
    "apiName": "DA_MorellonomiconRadiant",
    "name": "\uCC2C\uB780\uD55C \uBAA8\uB810\uB85C\uB178\uBBF8\uCF58",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uD53C\uD574\uB97C \uC785\uD790 \uACBD\uC6B0 10\uCD08 \uB3D9\uC548 \uC801\uC5D0\uAC8C \uD654\uC0C1\uC744 2%, \uC0C1\uCC98\uB97C 33% \uC801\uC6A9\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleAP% +35%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientMorellonomicon_1651210062.png",
    "kind": "radiant",
    "baseKey": "RadientMorellonomicon",
    "lolchessKey": "RadientMorellonomicon"
  },
  {
    "apiName": "DA_QuicksilverRadiant",
    "name": "\uCC2C\uB780\uD55C \uC218\uC740",
    "desc": "\uC804\uD22C \uC2DC\uC791 \uD6C4 45\uCD08 \uB3D9\uC548 \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uAC00 \uB428.\n\uB9E4\uCD08 \uACF5\uACA9 \uC18D\uB3C4 6% \uD68D\uB4DD (\uC911\uCCA9 \uAC00\uB2A5)",
    "fromDesc": "%i:scaleMR% +40\n%i:scaleAS% +40%\n%i:scaleCrit% +40%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientQuicksilver_1651210070.png",
    "kind": "radiant",
    "baseKey": "RadientQuicksilver",
    "lolchessKey": "RadientQuicksilver"
  },
  {
    "apiName": "DA_RabadonsDeathcap_Radiant",
    "name": "\uCC2C\uB780\uD55C \uB77C\uBC14\uB3C8\uC758 \uC8FD\uC74C\uBAA8\uC790",
    "desc": "\uBAA8\uB4E0 \uC694\uC18C\uB85C\uBD80\uD130 \uC5BB\uB294 \uC8FC\uBB38\uB825 30% \uC99D\uAC00?",
    "fromDesc": "%i:scaleAP% +115%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRabadonsDeathcap_1651210075.png",
    "kind": "radiant",
    "baseKey": "RadientRabadonsDeathcap",
    "lolchessKey": "RadientRabadonsDeathcap"
  },
  {
    "apiName": "DA_RedBuffRadiant",
    "name": "\uCC2C\uB780\uD55C \uBD89\uC740 \uB369\uAD74\uC815\uB839",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uC774 5\uCD08 \uB3D9\uC548 \uC801\uC5D0\uAC8C \uD654\uC0C1\uC744 2%, \uC0C1\uCC98\uB97C 33% \uC801\uC6A9\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C",
    "fromDesc": "%i:scaleAS% +80%\n%i:scaleDA% +6%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRedBuff_1699258675-RadiantCrestofCinders.png",
    "kind": "radiant",
    "baseKey": "RadientRedBuff",
    "lolchessKey": "RadientRedBuff"
  },
  {
    "apiName": "DA_SpiritVisage_Radiant",
    "name": "\uCC2C\uB780\uD55C \uC815\uB839\uC758 \uD615\uC0C1",
    "desc": "\uB9E4\uCD08 \uC783\uC740 \uCCB4\uB825\uC758 4%\uB9CC\uD07C \uCCB4\uB825 \uD68C\uBCF5",
    "fromDesc": "%i:scaleHealth% +700\n%i:scaleDR% +18%\n%i:TFTManaRegen% +4",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRedemption_1748484766-\uC815\uB839\uC758%20\uD615\uC0C1.jpg",
    "kind": "radiant",
    "baseKey": "RadientRedemption",
    "lolchessKey": "RadientRedemption"
  },
  {
    "apiName": "DA_KrakensFury_Radiant",
    "name": "\uCC2C\uB780\uD55C \uD06C\uB77C\uCF04\uC758 \uBD84\uB178",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uACF5\uACA9\uB825 7% \uD68D\uB4DD. (\uCD5C\uB300 15\uD68C \uC911\uCCA9) \uAE30\uBCF8 \uACF5\uACA9 15\uD68C \uD6C4, \uACF5\uACA9 \uC18D\uB3C4 30% \uD68D\uB4DD",
    "fromDesc": "%i:scaleAD% +20%\n%i:scaleMR% +40\n%i:scaleAS% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientRunaansHurricane_1748484792-\uD06C\uB77C\uCF04.jpg",
    "kind": "radiant",
    "baseKey": "RadientRunaansHurricane",
    "lolchessKey": "RadientRunaansHurricane"
  },
  {
    "apiName": "DA_SpearOfShojinRadiant",
    "name": "\uCC2C\uB780\uD55C \uC1FC\uC9C4\uC758 \uCC3D",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uCD94\uAC00 \uB9C8\uB098 10 \uD68D\uB4DD",
    "fromDesc": "%i:scaleAD% +35%\n%i:scaleAP% +35%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientSpearofShojin_1670373892-spear_of_shojin_radiant.png",
    "kind": "radiant",
    "baseKey": "RadientSpearofShojin",
    "lolchessKey": "RadientSpearofShojin"
  },
  {
    "apiName": "DA_VoidStaffRadiant",
    "name": "\uCC2C\uB780\uD55C \uACF5\uD5C8\uC758 \uC9C0\uD321\uC774",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uBC0F \uC2A4\uD0AC\uB85C \uD53C\uD574\uB97C \uC785\uD790 \uACBD\uC6B0 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uD30C\uC1C4 30% \uC801\uC6A9. (\uC911\uCCA9 \uBD88\uAC00)\n\uD30C\uC1C4: \uB9C8\uBC95 \uC800\uD56D\uB825 \uAC10\uC18C",
    "fromDesc": "%i:scaleAP% +75%\n%i:scaleAS% +30%\n%i:TFTManaRegen% +2",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientStatikkShiv_1748484780-\uACF5\uD5C8\uC758\uC9C0\uD321\uC774.jpg",
    "kind": "radiant",
    "baseKey": "RadientStatikkShiv",
    "lolchessKey": "RadientStatikkShiv"
  },
  {
    "apiName": "DA_SteadfastHeartRadiant",
    "name": "\uCC2C\uB780\uD55C \uAD73\uAC74\uD55C \uC2EC\uC7A5",
    "desc": "\uB0B4\uAD6C\uB825 10% \uD68D\uB4DD. \uCCB4\uB825\uC774 50%\uB97C \uB118\uC73C\uBA74 \uB300\uC2E0 \uB0B4\uAD6C\uB825 30% \uD68D\uB4DD",
    "fromDesc": "%i:scaleArmor% +40\n%i:scaleCrit% +40%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientSteadfastHeart_1699383911-legacy-of-the-colossus.png",
    "kind": "radiant",
    "baseKey": "RadientSteadfastHeart",
    "lolchessKey": "RadientSteadfastHeart"
  },
  {
    "apiName": "DA_StrikersFlailRadiant",
    "name": "\uCC2C\uB780\uD55C \uD0C0\uACA9\uB300\uC758 \uCCA0\uD1F4",
    "desc": "\uCE58\uBA85\uD0C0 \uC801\uC911 \uC2DC 5\uCD08 \uB3D9\uC548 \uD53C\uD574 \uC99D\uD3ED 10% \uD68D\uB4DD (\uCD5C\uB300 4\uD68C \uC911\uCCA9)",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleAS% +20%\n%i:scaleCrit% +40%\n%i:scaleDA% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Stridebreaker_1670373984-stridebreaker-radiant.png",
    "kind": "radiant",
    "baseKey": "RadientStridebreaker",
    "lolchessKey": "RadientStridebreaker"
  },
  {
    "apiName": "DA_SunfireCape_Radiant",
    "name": "\uCC2C\uB780\uD55C \uD0DC\uC591\uBD88\uAF43 \uB9DD\uD1A0",
    "desc": "\uCD5C\uB300 \uCCB4\uB825 16% \uD68D\uB4DD\n2\uCD08\uB9C8\uB2E4 2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uC801 \uD558\uB098\uC5D0\uAC8C 10\uCD08 \uB3D9\uC548 \uD654\uC0C1\uC744 2%, \uC0C1\uCC98\uB97C 33% \uC801\uC6A9\n\uD654\uC0C1: \uB9E4\uCD08 \uB300\uC0C1 \uCD5C\uB300 \uCCB4\uB825\uC758 \uC77C\uC815 \uBE44\uC728\uB9CC\uD07C \uACE0\uC815 \uD53C\uD574\n\uC0C1\uCC98: \uCCB4\uB825 \uD68C\uBCF5\uB7C9 \uAC10\uC18C",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleArmor% +40",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientSunfireCape_1651210116.png",
    "kind": "radiant",
    "baseKey": "RadientSunfireCape",
    "lolchessKey": "RadientSunfireCape"
  },
  {
    "apiName": "DA_ThiefsGlovesRadiant",
    "name": "\uCC2C\uB780\uD55C \uB3C4\uC801\uC758 \uC7A5\uAC11",
    "desc": "\uB9E4 \uB77C\uC6B4\uB4DC: \uBB34\uC791\uC704 \uCC2C\uB780\uD55C \uC544\uC774\uD15C 2\uAC1C \uC7A5\uCC29\n[\uC544\uC774\uD15C \uC2AC\uB86F 3\uAC1C \uCC28\uC9C0]",
    "fromDesc": "%i:scaleHealth% +150\n%i:scaleCrit% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientThiefsGloves_1651210121.png",
    "kind": "radiant",
    "baseKey": "RadientThiefsGloves",
    "lolchessKey": "RadientThiefsGloves"
  },
  {
    "apiName": "DA_TitansResolve_Radiant",
    "name": "\uCC2C\uB780\uD55C \uAC70\uC778\uC758 \uACB0\uC758",
    "desc": "\uACF5\uACA9\uD558\uAC70\uB098 \uD53C\uD574\uB97C \uBC1B\uC73C\uBA74 \uACF5\uACA9\uB825 \uBC0F \uC8FC\uBB38\uB825 4% \uC99D\uAC00 (\uCD5C\uB300 25\uD68C \uC911\uCCA9)\n\uCD5C\uB300 \uC911\uCCA9 \uC2DC \uCD5C\uB300 \uCCB4\uB825 30% \uD68D\uB4DD \uBC0F \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uAC00 \uB428",
    "fromDesc": "%i:scaleArmor% +40\n%i:scaleAS% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientTitansResolve_1651210127.png",
    "kind": "radiant",
    "baseKey": "RadientTitansResolve",
    "lolchessKey": "RadientTitansResolve"
  },
  {
    "apiName": "DA_WarmogsArmorRadiant",
    "name": "\uCC2C\uB780\uD55C \uC6CC\uBAA8\uADF8\uC758 \uAC11\uC637",
    "desc": "\uCD5C\uB300 \uCCB4\uB825\uC744 36% \uC5BB\uC2B5\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleHealth% +1300",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadientWarmogsArmor_1651210131.png",
    "kind": "radiant",
    "baseKey": "RadientWarmogsArmor",
    "lolchessKey": "RadientWarmogsArmor"
  },
  {
    "apiName": "DA_Artifact_RapidFireCannon",
    "name": "\uACE0\uC18D \uC5F0\uC0AC\uD3EC",
    "desc": "\uACF5\uACA9 \uC0AC\uAC70\uB9AC\uAC00 +1 \uC99D\uAC00\uD558\uBA70 \uC801\uC744 \uCC98\uCE58\uD560 \uB54C\uB9C8\uB2E4 1\uC529 \uC99D\uAC00\uD569\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleAS% +55%\n%i:scaleDA% +8%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RapidFirecannon_1714029325-tft_item_artifact_rapidfirecannon.png",
    "kind": "artifact",
    "lolchessKey": "RapidFirecannon"
  },
  {
    "apiName": "DA_Artifact_SeekersArmguard",
    "name": "\uCD94\uC801\uC790\uC758 \uD314\uBAA9 \uBCF4\uD638\uB300",
    "desc": "\uCC98\uCE58 \uAD00\uC5EC \uC2DC \uC7A5\uCC29 \uC720\uB2DB\uC758 \uBC29\uC5B4\uB825, \uB9C8\uBC95 \uC800\uD56D\uB825, \uC8FC\uBB38\uB825 20 \uC99D\uAC00",
    "fromDesc": "%i:scaleAP% +25%\n%i:scaleArmor% +15\n%i:scaleMR% +15\n%i:scaleSV% +25%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SeekersArmguard_1714030423-tft_item_artifact_seekersarmguard.png",
    "kind": "artifact",
    "lolchessKey": "SeekersArmguard"
  },
  {
    "apiName": "DA_Artifact_SilvermereDawn",
    "name": "\uC740\uBE5B \uC5EC\uBA85",
    "desc": "\uAE30\uC808\uC5D0 \uBA74\uC5ED\uC774 \uB418\uBA70 \uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uB300\uC0C1\uC744 0.8\uCD08 \uB3D9\uC548 \uAE30\uC808\uC2DC\uD0B4\n\uC7A5\uCC29 \uC720\uB2DB\uC758 \uACF5\uACA9 \uC18D\uB3C4\uB294 0.5\uC5D0\uC11C \uACE0\uC815",
    "fromDesc": "%i:scaleAD% +150%\n%i:scaleArmor% +30\n%i:scaleMR% +30\n%i:scaleSV% +30%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SilvermereDawn_1714029565-tft_item_artifact_silvermeredawn.png",
    "kind": "artifact",
    "lolchessKey": "SilvermereDawn"
  },
  {
    "apiName": "DA_Artifact_StatikkShiv",
    "name": "\uC2A4\uD0DC\uD2F1\uC758 \uB2E8\uAC80",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 3\uD68C\uB9C8\uB2E4 6\uBA85\uC758 \uC801\uC5D0\uAC8C 15+\uC7A5\uCC29 \uC720\uB2DB \uC8FC\uBB38\uB825\uC758 35%\uB9CC\uD07C \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798",
    "fromDesc": "%i:scaleAP% +25%\n%i:scaleAS% +40%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/StatikkShiv_1748484859-\uC2A4\uD0DC\uD2F1.jpg",
    "kind": "artifact",
    "lolchessKey": "StatikkShiv"
  },
  {
    "apiName": "DA_SteraksGageRadiant",
    "name": "\uCC2C\uB780\uD55C \uC2A4\uD14C\uB77D\uC758 \uB3C4\uC804",
    "desc": "\uCCB4\uB825\uC774 60%\uC77C \uB54C, \uC7A5\uCC29 \uC720\uB2DB \uCD5C\uB300 \uCCB4\uB825\uC758 80%\uC5D0 \uD574\uB2F9\uD558\uB294 \uBCF4\uD638\uB9C9 \uD68D\uB4DD. \uBCF4\uD638\uB9C9\uC740 6\uCD08\uC5D0 \uAC78\uCCD0 \uBE60\uB974\uAC8C \uC0AC\uB77C\uC9D0",
    "fromDesc": "%i:scaleHealth% +600\n%i:scaleAD% +90%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/SteraksMegashield_1693365188-steraks_gage_radiant.png",
    "kind": "radiant",
    "baseKey": "SteraksMegashield",
    "lolchessKey": "SteraksMegashield"
  },
  {
    "apiName": "DA_Item_Artifact_TalismanOfAscension",
    "name": "\uC2B9\uCC9C\uC758 \uBD80\uC801",
    "desc": "22\uCD08 \uD6C4 \uC804\uD22C\uAC00 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uCD5C\uB300 \uCCB4\uB825 100%, \uB9C8\uB098 \uC7AC\uC0DD 12, \uD53C\uD574 \uC99D\uD3ED 120% \uD68D\uB4DD",
    "fromDesc": "%i:scaleHealth% +450\n%i:scaleAD% +20%\n%i:scaleAP% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TalismanOfAscension_1714028034-tft_item_artifact_talismanofascension.png",
    "kind": "artifact",
    "lolchessKey": "TalismanOfAscension"
  },
  {
    "apiName": "DA_Artifact_TitanicHydra",
    "name": "\uAC70\uB300\uD55C \uD788\uB4DC\uB77C",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC \uB300\uC0C1 \uBC0F \uC778\uC811\uD55C \uC801\uC5D0\uAC8C \uC7A5\uCC29 \uC720\uB2DB \uCD5C\uB300 \uCCB4\uB825\uC758 2%+\uACF5\uACA9\uB825\uC758 4%\uB9CC\uD07C \uCD94\uAC00 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD798",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleAD% +20%\n%i:scaleAS% +20%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/TitanicHydra_1748484828-\uAC70\uB300\uD55C\uD788\uB4DC\uB77C.jpg",
    "kind": "artifact",
    "lolchessKey": "TitanicHydra"
  },
  {
    "apiName": "DA_Artifact_VoidGauntlet",
    "name": "\uACF5\uD5C8 \uAC74\uD2C0\uB9BF",
    "desc": "\uCD5C\uB300 \uCCB4\uB825\uC758 30% \uBC0F \uB9E4\uCD08 2.5% \uCD94\uAC00 \uC800\uC7A5. \uC0AC\uB9DD \uC2DC 4\uCE78 \uB0B4 \uC801\uC5D0\uAC8C \uC800\uC7A5\uD55C \uCCB4\uB825\uB9CC\uD07C\uC758 \uB9C8\uBC95 \uD53C\uD574\uB97C \uB098\uB204\uC5B4 \uC785\uD798\n\uACE0\uC720 - \uC911\uBCF5 \uC801\uC6A9 \uBD88\uAC00",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleDR% +10%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/VoidGauntlet_1777375000-tft16_artifact_voidgauntlet_tft_set16_bordered.png",
    "kind": "artifact",
    "lolchessKey": "VoidGauntlet"
  },
  {
    "apiName": "DA_Artifact_WitsEnd",
    "name": "\uB9C8\uBC95\uC0AC\uC758 \uCD5C\uD6C4",
    "desc": "\uAE30\uBCF8 \uACF5\uACA9 \uC2DC ?\uC758 \uCD94\uAC00 \uB9C8\uBC95 \uD53C\uD574\uB97C \uC785\uD798\n\uC785\uD788\uB294 \uBAA8\uB4E0 \uB9C8\uBC95 \uD53C\uD574\uB7C9\uC758 25%\uB9CC\uD07C \uC7A5\uCC29 \uC720\uB2DB\uC774 \uCCB4\uB825 \uD68C\uBCF5\n\uC2A4\uD14C\uC774\uC9C0\uC5D0 \uBE44\uB840\uD574 \uD53C\uD574\uB7C9 \uC99D\uAC00",
    "fromDesc": "%i:scaleHealth% +300\n%i:scaleArmor% +20\n%i:scaleMR% +20\n%i:scaleAS% +25%",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/WitsEnd_1714029999-tft_item_artifact_witsend.png",
    "kind": "artifact",
    "lolchessKey": "WitsEnd"
  },
  {
    "apiName": "DA_ChaliceOfPower",
    "name": "\uD798\uC758 \uC131\uBC30",
    "desc": "\uC7A5\uCC29 \uC720\uB2DB\uACFC 2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uAC19\uC740 \uC5F4\uC758 \uC544\uAD70\uC774 25%\uC758 \uC8FC\uBB38\uB825\uACFC 1\uC758 \uB9C8\uB098 \uC7AC\uC0DD \uD68D\uB4DD",
    "fromDesc": "%i:scaleHealth% +150",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Chalice_1693365587-chalice_of_power.png",
    "kind": "support",
    "lolchessKey": "Chalice"
  },
  {
    "apiName": "DA_RanduinsOmen",
    "name": "\uB780\uB450\uC778\uC758 \uC608\uC5B8",
    "desc": "\uC774 \uC544\uC774\uD15C\uC740 \uC7A5\uCC29 \uC720\uB2DB\uACFC 1\uCE78 \uC774\uB0B4 \uC544\uAD70\uC5D0\uAC8C \uBC29\uC5B4\uB825 \uBC0F \uB9C8\uBC95 \uC800\uD56D\uB825\uC744 40 \uBD80\uC5EC\uD569\uB2C8\uB2E4.",
    "fromDesc": "%i:scaleHealth% +150",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/OrnnItemRanduinsOmen_1693365512-randuins_sanctum_support.png",
    "kind": "support",
    "lolchessKey": "OrnnItemRanduinsOmen"
  },
  {
    "apiName": "DA_ZekesHerald",
    "name": "\uC9C0\uD06C\uC758 \uC804\uB839",
    "desc": "\uC7A5\uCC29 \uC720\uB2DB\uACFC 2\uCE78 \uB0B4\uC5D0 \uC788\uB294 \uAC19\uC740 \uC5F4\uC758 \uC544\uAD70\uC774 \uACF5\uACA9 \uC18D\uB3C4 33% \uD68D\uB4DD",
    "fromDesc": "%i:scaleHealth% +150",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ZekesHerald_1693365559-zekes_herald.png",
    "kind": "support",
    "lolchessKey": "ZekesHerald"
  },
  {
    "apiName": "DA_ZZRotPortal",
    "name": "\uC988\uB86F \uCC28\uC6D0\uBB38",
    "desc": "\uB300\uD615 \uACF5\uD5C8 \uC0DD\uBB3C \uC18C\uD658. \uACF5\uD5C8 \uC0DD\uBB3C\uC740 \uC2A4\uD14C\uC774\uC9C0\uB9C8\uB2E4 \uB354 \uAC15\uD574\uC9D0.",
    "fromDesc": "%i:scaleHealth% +150",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ZzRotPortal_1693365550-zzrot_portal.png",
    "kind": "support",
    "lolchessKey": "ZzRotPortal"
  },
  {
    "apiName": "DA_Bard19_UniqueItem",
    "name": "\uBC14\uB4DC\uC758 \uC5EC\uD589\uC790 \uB098\uD314",
    "desc": "\uBC14\uB4DC\uC758 \uC2A4\uD0AC\uC744 \uC815\uB839 \uC18C\uD658 \uC2A4\uD0AC\uB85C \uBCC0\uACBD\uD569\uB2C8\uB2E4. \uC815\uB839\uC744 \uD310\uB9E4\uD574 \uACBD\uD5D8\uCE58\uB97C \uC5BB\uC744 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC774 \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uB9C8\uB098 \uC18C\uBAA8\uB7C9\uC774 130 \uC99D\uAC00\uD569\uB2C8\uB2E4.\n\uC774 \uC544\uC774\uD15C\uC740 \uBC14\uB4DC\uB9CC \uC7A5\uCC29\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4. \uC81C\uAC70\uD558\uB824\uBA74 \uBC14\uB4DC\uB97C \uB300\uAE30\uC11D\uC5D0 \uB193\uC73C\uC138\uC694! \uBAAC\uC2A4\uD130 \uB77C\uC6B4\uB4DC \uBC0F \uC5F0\uC7A5\uC804\uC5D0\uC11C \uC2A4\uD0AC\uC744 \uC0AC\uC6A9\uD55C \uD6C4\uC5D0\uB294 \uC77C\uC2DC\uC801\uC73C\uB85C \uC791\uB3D9\uD558\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Bard19UniqueItem_1794995859-T_Bard19_UniqueItemIcon.jpg",
    "kind": "consumable",
    "lolchessKey": "Bard19UniqueItem"
  },
  {
    "apiName": "DA_Consumable_GoldenItemRemover",
    "name": "\uD669\uAE08 \uC544\uC774\uD15C \uC81C\uAC70\uAE30",
    "desc": "\uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uBAA8\uB4E0 \uC544\uC774\uD15C \uC7A5\uCC29\uC744 \uD574\uC81C\uD569\uB2C8\uB2E4. \uBA87 \uBC88\uC774\uB4E0 \uC0AC\uC6A9 \uAC00\uB2A5\uD569\uB2C8\uB2E4. \uC774\uD6C4 \uBAA8\uB4E0 \uC790\uC11D \uC81C\uAC70\uAE30\uB97C \uC7AC\uC870\uD569\uAE30\uB85C \uBCC0\uD658\uD569\uB2C8\uB2E4.\n\uC804\uD22C \uC911\uC778 \uCC54\uD53C\uC5B8\uC5D0\uAC8C\uB294 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4. \uC0AC\uC6A9\uD574\uB3C4 \uC0AC\uB77C\uC9C0\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/GoldenItemRemover_1794996079-T_Consumable_GoldenItemRemover.jpg",
    "kind": "consumable",
    "lolchessKey": "GoldenItemRemover"
  },
  {
    "apiName": "DA_Consumable_ItemRemover",
    "name": "\uC544\uC774\uD15C \uC81C\uAC70\uAE30",
    "desc": "\uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uBAA8\uB4E0 \uC544\uC774\uD15C \uC7A5\uCC29\uC744 \uD574\uC81C\uD569\uB2C8\uB2E4.\n\uC804\uD22C \uC911\uC778 \uCC54\uD53C\uC5B8\uC5D0\uAC8C\uB294 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.\n\uC18C\uBAA8\uD488: \uC774 \uC544\uC774\uD15C\uC740 \uC0AC\uC6A9\uD558\uBA74 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ItemRemover_1794996150-T_Consumable_ItemRemover.jpg",
    "kind": "consumable",
    "lolchessKey": "ItemRemover"
  },
  {
    "apiName": "DA_LuckyItemChest",
    "name": "\uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790",
    "desc": "\uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uC5B4\uC6B8\uB9AC\uB294 \uC544\uC774\uD15C \uBB34\uAE30\uACE0\uB97C \uC5FD\uB2C8\uB2E4.\n\uC544\uC774\uD15C\uC740 \uCC54\uD53C\uC5B8\uC758 \uCD94\uCC9C \uC544\uC774\uD15C\uC5D0 \uB530\uB77C \uC81C\uC2DC\uB429\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/LuckyItemChest_1794996286-T_LuckyItemChest.jpg",
    "kind": "consumable",
    "lolchessKey": "LuckyItemChest"
  },
  {
    "apiName": "DA_MasterworkUpgrade",
    "name": "\uAC78\uC791 \uC5C5\uADF8\uB808\uC774\uB4DC",
    "desc": "\uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC758 \uC81C\uC791 \uAC00\uB2A5\uD55C \uC644\uC131 \uC544\uC774\uD15C\uC758 \uCC2C\uB780\uD55C \uD615\uD0DC\uB97C \uC120\uD0DD\uD569\uB2C8\uB2E4. \uC120\uD0DD\uD55C \uC544\uC774\uD15C\uC744 \uCC2C\uB780\uD55C \uC544\uC774\uD15C\uC73C\uB85C \uC5C5\uADF8\uB808\uC774\uB4DC\uD55C \uB2E4\uC74C \uC7A5\uCC29\uC744 \uD574\uC81C\uD569\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/MasterworkUpgrade_1794996303-T_MasterworkUpgrade.jpg",
    "kind": "consumable",
    "lolchessKey": "MasterworkUpgrade"
  },
  {
    "apiName": "DA_RadiantLuckyItemChest",
    "name": "\uCC2C\uB780\uD55C \uD589\uC6B4\uC758 \uC544\uC774\uD15C \uC0C1\uC790",
    "desc": "\uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uC5B4\uC6B8\uB9AC\uB294 \uC544\uC774\uD15C \uBB34\uAE30\uACE0\uB97C \uC5FD\uB2C8\uB2E4.\n\uC544\uC774\uD15C\uC740 \uCC54\uD53C\uC5B8\uC758 \uCD94\uCC9C \uC544\uC774\uD15C\uC5D0 \uB530\uB77C \uC81C\uC2DC\uB429\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/RadiantLuckyItemChest_1794996371-T_LuckyItemChest.jpg",
    "kind": "consumable",
    "lolchessKey": "RadiantLuckyItemChest"
  },
  {
    "apiName": "DA_Reforger",
    "name": "\uC7AC\uC870\uD569\uAE30",
    "desc": "\uCC54\uD53C\uC5B8\uC774 \uC7A5\uCC29\uD55C \uBAA8\uB4E0 \uC544\uC774\uD15C\uC744 \uD574\uC81C\uD558\uACE0 \uC720\uD615\uACFC \uB4F1\uAE09\uC774 \uBE44\uC2B7\uD55C \uC544\uC774\uD15C\uC73C\uB85C \uBCC0\uACBD\uD569\uB2C8\uB2E4.\n\uC804\uD22C \uC911\uC778 \uCC54\uD53C\uC5B8\uC5D0\uAC8C\uB294 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.\n\uC18C\uBAA8\uD488: \uC774 \uC544\uC774\uD15C\uC740 \uC0AC\uC6A9\uD558\uBA74 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/Reforger_1794996388-T_Reforger.jpg",
    "kind": "consumable",
    "lolchessKey": "Reforger"
  },
  {
    "apiName": "DA_ScissorSalvager",
    "name": "\uC7AC\uD65C\uC6A9 \uC804\uBB38\uAC00",
    "desc": "\uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uC7A5\uCC29\uD55C \uBAA8\uB4E0 \uC544\uC774\uD15C\uC774 \uC81C\uAC70\uB418\uACE0 \uC870\uD569 \uC544\uC774\uD15C\uC73C\uB85C \uBD84\uD574\uB429\uB2C8\uB2E4.\n\uC804\uB7B5\uAC00\uC758 \uC544\uC774\uD15C\uACFC \uC0C1\uC9D5\uC740 \uBD84\uD574\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.\n\uC804\uD22C \uC911\uC778 \uCC54\uD53C\uC5B8\uC5D0\uAC8C\uB294 \uC0AC\uC6A9\uD560 \uC218 \uC5C6\uC2B5\uB2C8\uB2E4.\n\uC18C\uBAA8\uD488: \uC774 \uC544\uC774\uD15C\uC740 \uC0AC\uC6A9\uD558\uBA74 \uC0AC\uB77C\uC9D1\uB2C8\uB2E4.",
    "fromDesc": "",
    "iconUrl": "https://cdn.lolchess.gg/upload/images/items/ScissorSalvager_1794996408-T_ScissorSalvager.jpg",
    "kind": "scissor",
    "lolchessKey": "ScissorSalvager"
  }
];

// src/game/ddragonTftImages.ts
var DDRAGON_TFT_CHAMPION_IMAGES = {
  "da_19_ahri": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_19_Ahri_Splash.png",
  "da_akali_truedamage19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Akali_TrueDamage19_Splash.png",
  "da_akalikda19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_AkaliKDA19_Splash.png",
  "da_alistar19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Alistar19_Splash.png",
  "da_alune19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Alune19_Splash.png",
  "da_amumu19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Amumu19_Splash.png",
  "da_annie19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Annie19_Splash.png",
  "da_aphelios19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Aphelios19_Splash.png",
  "da_ashe19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Ashe19_Splash.png",
  "da_aurora19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Aurora19_Splash.png",
  "da_bard19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Bard19_Splash.png",
  "da_baronnashor19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_BaronNashor19_Splash.png",
  "da_braum19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Braum19_Splash.png",
  "da_briar19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Briar19_Splash.png",
  "da_camille19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Camille19_Splash.png",
  "da_draven19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Draven19_Splash.png",
  "da_drmundo19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_DrMundo19_Splash.png",
  "da_ekko19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Ekko19_Splash.png",
  "da_elise19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Elise19_Splash.png",
  "da_evelynn19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Evelynn19_Splash.png",
  "da_ezreal19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Ezreal19_Splash.png",
  "da_galio19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Galio19_Splash.png",
  "da_garen19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Garen19_Splash.png",
  "da_gnar19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Gnar19_Splash.png",
  "da_gragas19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Gragas19_Splash.png",
  "da_graves19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Graves19_Splash.png",
  "da_gwen19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Gwen19_Splash.png",
  "da_illaoi19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Illaoi19_Splash.png",
  "da_janna19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Janna19_Splash.png",
  "da_jax19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Jax19_Splash.png",
  "da_jhin19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Jhin19_Splash.png",
  "da_jinx19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Jinx19_Splash.png",
  "da_kaisa19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Kaisa19_Splash.png",
  "da_karthus19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Karthus19_Splash.png",
  "da_katarina19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Katarina19_Splash.png",
  "da_kayle19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Kayle19_Splash.png",
  "da_kayn19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Kayn19_Splash.png",
  "da_kennen19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Kennen19_Splash.png",
  "da_kobuko19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Kobuko19_Splash.png",
  "da_ksante19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_KSante19_Splash.png",
  "da_leesin19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_LeeSin19_Splash.png",
  "da_leona19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Leona19_Splash.png",
  "da_lillia19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Lillia19_Splash.png",
  "da_locke19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Locke19_Splash.png",
  "da_lucian19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Lucian19_Splash.png",
  "da_lulu19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Lulu19_Splash.png",
  "da_lux19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Lux19_Splash.png",
  "da_malzahar19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Malzahar19_Splash.png",
  "da_mel19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Mel19_Splash.png",
  "da_missfortune19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_MissFortune19_Splash.png",
  "da_mordekaiser19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Mordekaiser19_Splash.png",
  "da_nasus19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Nasus19_Splash.png",
  "da_neeko19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Neeko19_Splash.png",
  "da_nidalee19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Nidalee19_Splash.png",
  "da_nunu19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Nunu19_Splash.png",
  "da_olaf19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Olaf19_Splash.png",
  "da_pyke19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Pyke19_Splash.png",
  "da_qiyana19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Qiyana19_Splash.png",
  "da_rakan19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Rakan19_Splash.png",
  "da_rell19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Rell19_Splash.png",
  "da_renataglasc19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_RenataGlasc19_Splash.png",
  "da_renekton19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Renekton19_Splash.png",
  "da_samira19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Samira19_Splash.png",
  "da_senna19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Senna19_Splash.png",
  "da_seraphine19_indie": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Seraphine19_Indie_Splash.png",
  "da_sett19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Sett19_Splash.png",
  "da_shyvana19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Shyvana19_Splash.png",
  "da_smeech19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Smeech19_Splash.png",
  "da_sona19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Sona19_Splash.png",
  "da_swain19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Swain19_Splash.png",
  "da_syndra19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Syndra19_Splash.png",
  "da_taliyah19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Taliyah19_Splash.png",
  "da_taric19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Taric19_Splash.png",
  "da_teemo19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Teemo19_Splash.png",
  "da_thresh19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Thresh19_Splash.png",
  "da_tibbers19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Tibbers19_Splash.png",
  "da_tristana19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Tristana19_Splash.png",
  "da_twistedfate19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_TwistedFate19_Splash.png",
  "da_varus19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Varus19_Splash.png",
  "da_vayne19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Vayne19_Splash.png",
  "da_vi19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Vi19_Splash.png",
  "da_viego19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Viego19_Splash.png",
  "da_vladimir19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Vladimir19_Splash.png",
  "da_wukong19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Wukong19_Splash.png",
  "da_xayah19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Xayah19_Splash.png",
  "da_yasuo19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Yasuo19_Splash.png",
  "da_yone19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Yone19_Splash.png",
  "da_yorick19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Yorick19_Splash.png",
  "da_yunara19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Yunara19_Splash.png",
  "da_yuumi19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Yuumi19_Splash.png",
  "da_zac19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Zac19_Splash.png",
  "da_zeri19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Zeri19_Splash.png",
  "da_ziggs19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Ziggs19_Splash.png",
  "da_zoe19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-champion/DA_Zoe19_Splash.png"
};
var DDRAGON_TFT_TRAIT_IMAGES = {
  "da_akali_truedamage19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Akali_TrueDamage19_UniqueTrait.png",
  "da_alistar19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Alistar19_UniqueTrait.png",
  "da_amumu19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Amumu19_UniqueTrait.png",
  "da_arcanist19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Arcanist19.png",
  "da_baronnashor19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_BaronNashor19_UniqueTrait.png",
  "da_bodyguard19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Bodyguard19.png",
  "da_choreographer19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Choreographer19.png",
  "da_collab19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Collab19.png",
  "da_demonvision19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_DemonVision19.png",
  "da_drmundo19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_DrMundo19_UniqueTrait.png",
  "da_edm19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_EDM19.png",
  "da_encore19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Encore19.png",
  "da_frontman19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Frontman19.png",
  "da_garen19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Garen19_UniqueTrait.png",
  "da_glitterbomb19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_GlitterBomb19.png",
  "da_gwen19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Gwen19_UniqueTrait.png",
  "da_heartsteel19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Heartsteel19.png",
  "da_heavenscale19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Heavenscale19.png",
  "da_hitmaker19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Hitmaker19.png",
  "da_illbeats19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Illbeats19.png",
  "da_ionicspark19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_IonicSpark19.png",
  "da_janna19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Janna19_UniqueTrait.png",
  "da_jazz19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Jazz19.png",
  "da_juggernaut19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Juggernaut19.png",
  "da_kda19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_KDA19.png",
  "da_malzahar19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Malzahar19_UniqueTrait.png",
  "da_manager19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Manager19.png",
  "da_missfortune19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_MissFortune19_UniqueTrait.png",
  "da_mosher19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Mosher19.png",
  "da_mysticinstrument19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_MysticInstrument19.png",
  "da_nidalee19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Nidalee19_UniqueTrait.png",
  "da_nunu19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Nunu19_UniqueTrait.png",
  "da_oceansong19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_OceanSong19.png",
  "da_pentakill19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Pentakill19.png",
  "da_prodigy19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Prodigy19.png",
  "da_rakan19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Rakan19_UniqueTrait.png",
  "da_rell19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Rell19_UniqueTrait.png",
  "da_renegade19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Renegade19.png",
  "da_rnb19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_RnB19.png",
  "da_seraphine19_indietrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Seraphine19_IndieTrait.png",
  "da_seraphine19_risingstartrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Seraphine19_RisingStarTrait.png",
  "da_seraphine19_superstartrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Seraphine19_SuperstarTrait.png",
  "da_sona19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Sona19_UniqueTrait.png",
  "da_swiftstriker19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Swiftstriker19.png",
  "da_teemo19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Teemo19_UniqueTrait.png",
  "da_trickshot19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Trickshot19.png",
  "da_truedamage19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_TrueDamage19.png",
  "da_twistedfate19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_TwistedFate19_UniqueTrait.png",
  "da_virtuosos19": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Virtuosos19.png",
  "da_zeri19_uniquetrait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-trait/DA_Zeri19_UniqueTrait.png"
};
var DDRAGON_TFT_ITEM_IMAGES = {
  "da_adaptivehelm": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_AdaptiveHelm.png",
  "da_adaptivehelm_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_AdaptiveHelm_Radiant.png",
  "da_arcanist19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Arcanist19_Emblem.png",
  "da_archangelsstaff": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ArchangelsStaff.png",
  "da_archangelsstaffradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ArchangelsStaffRadiant.png",
  "da_artifact_aegisofdawn": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_AegisOfDawn.png",
  "da_artifact_aegisofdusk": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_AegisOfDusk.png",
  "da_artifact_blightingjewel": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_BlightingJewel.png",
  "da_artifact_cappajuice": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_CappaJuice.png",
  "da_artifact_dawncore": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_Dawncore.png",
  "da_artifact_deathsdefiance": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_DeathsDefiance.png",
  "da_artifact_eternalpact": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_EternalPact.png",
  "da_artifact_fishbones": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_Fishbones.png",
  "da_artifact_forbiddenidol": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_ForbiddenIdol.png",
  "da_artifact_gamblersblade": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_GamblersBlade.png",
  "da_artifact_goldcollector": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_GoldCollector.png",
  "da_artifact_hellfirehatchet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_HellfireHatchet.png",
  "da_artifact_horizonfocus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_HorizonFocus.png",
  "da_artifact_hullcrusher": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_Hullcrusher.png",
  "da_artifact_infinityforce": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_InfinityForce.png",
  "da_artifact_lichbane": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_LichBane.png",
  "da_artifact_lightshieldcrest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_LightshieldCrest.png",
  "da_artifact_ludenstempest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_LudensTempest.png",
  "da_artifact_manazane": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_Manazane.png",
  "da_artifact_mittens": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_Mittens.png",
  "da_artifact_mogulsmail": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_MogulsMail.png",
  "da_artifact_navoriflickerblade": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_NavoriFlickerblade.png",
  "da_artifact_rapidfirecannon": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_RapidFireCannon.png",
  "da_artifact_seekersarmguard": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_SeekersArmguard.png",
  "da_artifact_silvermeredawn": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_SilvermereDawn.png",
  "da_artifact_statikkshiv": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_StatikkShiv.png",
  "da_artifact_theindomitable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_TheIndomitable.png",
  "da_artifact_titanichydra": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_TitanicHydra.png",
  "da_artifact_voidgauntlet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_VoidGauntlet.png",
  "da_artifact_witsend": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_WitsEnd.png",
  "da_artifact_zhonyasparadox": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Artifact_ZhonyasParadox.png",
  "da_bard19_uniqueitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Bard19_UniqueItem.png",
  "da_bloodthirster": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Bloodthirster.png",
  "da_bloodthirsterradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_BloodthirsterRadiant.png",
  "da_bluebuff": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_BlueBuff.png",
  "da_bluebuffradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_BlueBuffRadiant.png",
  "da_bodyguard19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Bodyguard19_Emblem.png",
  "da_bramblevest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_BrambleVest.png",
  "da_bramblevestradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_BrambleVestRadiant.png",
  "da_chaliceofpower": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ChaliceOfPower.png",
  "da_choreographer19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Choreographer19_Emblem.png",
  "da_component_bfsword": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_BFSword.png",
  "da_component_chainvest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_ChainVest.png",
  "da_component_fryingpan": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_FryingPan.png",
  "da_component_giantsbelt": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_GiantsBelt.png",
  "da_component_needlesslylargerod": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_NeedlesslyLargeRod.png",
  "da_component_negatroncloak": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_NegatronCloak.png",
  "da_component_recurvebow": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_RecurveBow.png",
  "da_component_sparringgloves": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_SparringGloves.png",
  "da_component_spatula": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_Spatula.png",
  "da_component_tearofthegoddess": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Component_TearOfTheGoddess.png",
  "da_consumable_championduplicator": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Consumable_ChampionDuplicator.png",
  "da_consumable_goldenitemremover": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Consumable_GoldenItemRemover.png",
  "da_consumable_itemremover": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Consumable_ItemRemover.png",
  "da_consumable_lesserchampionduplicator": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Consumable_LesserChampionDuplicator.png",
  "da_crownguard": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Crownguard.png",
  "da_crownguardradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_CrownguardRadiant.png",
  "da_deathblade": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Deathblade.png",
  "da_deathbladeradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_DeathbladeRadiant.png",
  "da_demonvision19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_DemonVision19_Emblem.png",
  "da_dragonsclaw": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_DragonsClaw.png",
  "da_dragonsclawradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_DragonsClawRadiant.png",
  "da_edgeofnight": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_EdgeOfNight.png",
  "da_edgeofnightradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_EdgeOfNightRadiant.png",
  "da_evenshroud": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Evenshroud.png",
  "da_evenshroudradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_EvenshroudRadiant.png",
  "da_frontman19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Frontman19_Emblem.png",
  "da_gargoylestoneplate": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_GargoyleStoneplate.png",
  "da_gargoylestoneplate_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_GargoyleStoneplate_Radiant.png",
  "da_giantslayer": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_GiantSlayer.png",
  "da_giantslayer_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_GiantSlayer_Radiant.png",
  "da_guinsoosrageblade": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_GuinsoosRageblade.png",
  "da_guinsoosragebladeradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_GuinsoosRagebladeRadiant.png",
  "da_handofjustice": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_HandOfJustice.png",
  "da_handofjusticeradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_HandOfJusticeRadiant.png",
  "da_heartsteel19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Heartsteel19_Emblem.png",
  "da_heartsteel19_prismaticquestitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Heartsteel19_PrismaticQuestItem.png",
  "da_heavenscale19_dangerousitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Heavenscale19_DangerousItem.png",
  "da_heavenscale19_heavenlyprayer": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Heavenscale19_HeavenlyPrayer.png",
  "da_hextechgunblade": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_HextechGunblade.png",
  "da_hextechgunbladeradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_HextechGunbladeRadiant.png",
  "da_hitmaker19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Hitmaker19_Emblem.png",
  "da_illbeats19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IllBeats19_Emblem.png",
  "da_infinityedge": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_InfinityEdge.png",
  "da_infinityedgeradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_InfinityEdgeRadiant.png",
  "da_ionicspark": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark.png",
  "da_ionicspark19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_Emblem.png",
  "da_ionicspark19_greaterencore": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_GreaterEncore.png",
  "da_ionicspark19_largeapconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_LargeAPConsumable.png",
  "da_ionicspark19_largeasconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_LargeASConsumable.png",
  "da_ionicspark19_largecritconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_LargeCritConsumable.png",
  "da_ionicspark19_largehpconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_LargeHPConsumable.png",
  "da_ionicspark19_lesserencore": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_LesserEncore.png",
  "da_ionicspark19_prismaticquestitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_PrismaticQuestItem.png",
  "da_ionicspark19_smalladconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_SmallADConsumable.png",
  "da_ionicspark19_smallapconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_SmallAPConsumable.png",
  "da_ionicspark19_smallasconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_SmallASConsumable.png",
  "da_ionicspark19_smallcritconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_SmallCritConsumable.png",
  "da_ionicspark19_smallhpconsumable": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSpark19_SmallHPConsumable.png",
  "da_ionicsparkradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_IonicSparkRadiant.png",
  "da_item_artifact_talismanofascension": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Item_Artifact_TalismanOfAscension.png",
  "da_jazz19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Jazz19_Emblem.png",
  "da_jeweledgauntlet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_JeweledGauntlet.png",
  "da_jeweledgauntletradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_JeweledGauntletRadiant.png",
  "da_juggernaut19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Juggernaut19_Emblem.png",
  "da_kda19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_KDA19_Emblem.png",
  "da_kda19_prismaticquestitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_KDA19_PrismaticQuestItem.png",
  "da_krakensfury": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_KrakensFury.png",
  "da_krakensfury_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_KrakensFury_Radiant.png",
  "da_lastwhisper": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_LastWhisper.png",
  "da_lastwhisperradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_LastWhisperRadiant.png",
  "da_luckyitemchest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_LuckyItemChest.png",
  "da_masterworkupgrade": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_MasterworkUpgrade.png",
  "da_morellonomicon": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Morellonomicon.png",
  "da_morellonomiconradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_MorellonomiconRadiant.png",
  "da_mosher19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Mosher19_Emblem.png",
  "da_nashorstooth": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_NashorsTooth.png",
  "da_nashorstoothradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_NashorsToothRadiant.png",
  "da_oceansong19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Oceansong19_Emblem.png",
  "da_pentakill19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Pentakill19_Emblem.png",
  "da_pentakill19_prismaticquestitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Pentakill19_PrismaticQuestItem.png",
  "da_protectorsvow": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ProtectorsVow.png",
  "da_protectorsvowradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ProtectorsVowRadiant.png",
  "da_quicksilver": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Quicksilver.png",
  "da_quicksilverradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_QuicksilverRadiant.png",
  "da_rabadonsdeathcap": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_RabadonsDeathcap.png",
  "da_rabadonsdeathcap_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_RabadonsDeathcap_Radiant.png",
  "da_radiantluckyitemchest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_RadiantLuckyItemChest.png",
  "da_randuinsomen": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_RanduinsOmen.png",
  "da_redbuff": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_RedBuff.png",
  "da_redbuffradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_RedBuffRadiant.png",
  "da_reforger": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Reforger.png",
  "da_renegade19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Renegade19_Emblem.png",
  "da_scissorsalvager": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ScissorSalvager.png",
  "da_spearofshojin": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SpearOfShojin.png",
  "da_spearofshojinradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SpearOfShojinRadiant.png",
  "da_spiritvisage": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SpiritVisage.png",
  "da_spiritvisage_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SpiritVisage_Radiant.png",
  "da_steadfastheart": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SteadfastHeart.png",
  "da_steadfastheartradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SteadfastHeartRadiant.png",
  "da_steraksgage": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SteraksGage.png",
  "da_steraksgageradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SteraksGageRadiant.png",
  "da_strikersflail": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_StrikersFlail.png",
  "da_strikersflailradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_StrikersFlailRadiant.png",
  "da_sunfirecape": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SunfireCape.png",
  "da_sunfirecape_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_SunfireCape_Radiant.png",
  "da_swiftstriker19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Swiftstriker19_Emblem.png",
  "da_tacticianscape": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TacticiansCape.png",
  "da_tacticianscrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TacticiansCrown.png",
  "da_tacticiansshield": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TacticiansShield.png",
  "da_thiefsgloves": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ThiefsGloves.png",
  "da_thiefsglovesradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ThiefsGlovesRadiant.png",
  "da_titansresolve": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TitansResolve.png",
  "da_titansresolve_radiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TitansResolve_Radiant.png",
  "da_truedamage19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TrueDamage19_Emblem.png",
  "da_truedamage19_prismaticquestitem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_TrueDamage19_PrismaticQuestItem.png",
  "da_virtuosos19_emblem": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_Virtuosos19_Emblem.png",
  "da_voidstaff": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_VoidStaff.png",
  "da_voidstaffradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_VoidStaffRadiant.png",
  "da_warmogsarmor": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_WarmogsArmor.png",
  "da_warmogsarmorradiant": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_WarmogsArmorRadiant.png",
  "da_zekesherald": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ZekesHerald.png",
  "da_zzrotportal": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/DA_ZZRotPortal.png",
  "tft_consumable_championduplicator_i": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/TFT_Consumable_ChampionDuplicator_I.png",
  "tft_emblem_changeme": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-item/TFT_Emblem_CHANGEME.png"
};
var DDRAGON_TFT_AUGMENT_IMAGES = {
  "da_18_fourcing": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_18_FOURcing.png",
  "da_18_weighttheworth": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_18_WeightTheWorth.png",
  "da_19_aimhigh": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_AimHigh.png",
  "da_19_arcanistcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_ArcanistCirclet.png",
  "da_19_arcanistcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_ArcanistCrown.png",
  "da_19_choreographercirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_ChoreographerCirclet.png",
  "da_19_choreographercrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_ChoreographerCrown.png",
  "da_19_demonvisioncirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_DemonVisionCirclet.png",
  "da_19_demonvisioncrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_DemonVisionCrown.png",
  "da_19_heartsteelcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HeartsteelCirclet.png",
  "da_19_heartsteelcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HeartsteelCrown.png",
  "da_19_heartsteelprismatictour": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HeartsteelPrismaticTour.png",
  "da_19_heartsteelprismatictourplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HeartsteelPrismaticTourPlus.png",
  "da_19_hitmakercirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HitmakerCirclet.png",
  "da_19_hitmakercrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HitmakerCrown.png",
  "da_19_hundredpercentchanceofslay": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_HundredPercentChanceOfSlay.png",
  "da_19_illbeatscirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_IllBeatsCirclet.png",
  "da_19_illbeatscrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_IllBeatsCrown.png",
  "da_19_ionicsparkcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_IonicSparkCirclet.png",
  "da_19_ionicsparkcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_IonicSparkCrown.png",
  "da_19_ionicsparkprismatictour": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_IonicSparkPrismaticTour.png",
  "da_19_ionicsparkprismatictourplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_IonicSparkPrismaticTourPlus.png",
  "da_19_jazzcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_JazzCirclet.png",
  "da_19_jazzcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_JazzCrown.png",
  "da_19_kdacirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_KDACirclet.png",
  "da_19_kdacrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_KDACrown.png",
  "da_19_kdaprismatictour": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_KDAPrismaticTour.png",
  "da_19_kdaprismatictourplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_KDAPrismaticTourPlus.png",
  "da_19_moshercirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_MosherCirclet.png",
  "da_19_moshercrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_MosherCrown.png",
  "da_19_oceansongcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_OceanSongCirclet.png",
  "da_19_oceansongcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_OceanSongCrown.png",
  "da_19_pentakillcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_PentakillCirclet.png",
  "da_19_pentakillcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_PentakillCrown.png",
  "da_19_pentakillprismatictour": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_PentakillPrismaticTour.png",
  "da_19_pentakillprismatictourplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_PentakillPrismaticTourPlus.png",
  "da_19_pyramidscheme": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_PyramidScheme.png",
  "da_19_rarecollection": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_RareCollection.png",
  "da_19_renegadecirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_RenegadeCirclet.png",
  "da_19_renegadecrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_RenegadeCrown.png",
  "da_19_swiftstrikercirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_SwiftstrikerCirclet.png",
  "da_19_swiftstrikercrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_SwiftstrikerCrown.png",
  "da_19_truedamagecirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_TrueDamageCirclet.png",
  "da_19_truedamagecrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_TrueDamageCrown.png",
  "da_19_truedamageprismatictour": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_TrueDamagePrismaticTour.png",
  "da_19_virtuososcirclet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_VirtuososCirclet.png",
  "da_19_virtuososcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_19_VirtuososCrown.png",
  "da_advancedloan": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_AdvancedLoan.png",
  "da_advancedloanplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_AdvancedLoanPlus.png",
  "da_allthatshimmers": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_AllThatShimmers.png",
  "da_allthatshimmers+": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_AllThatShimmers+.png",
  "da_annie19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Annie19_HeroAugment.png",
  "da_arcaneviktory": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ArcaneViktory.png",
  "da_armedandgenerous": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ArmedAndGenerous.png",
  "da_armorstand": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ArmorStand.png",
  "da_ascension": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Ascension.png",
  "da_augment19_heartsteel_bigsolo": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Augment19_Heartsteel_BigSolo.png",
  "da_augment19_heartsteel_smallsquad": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Augment19_Heartsteel_SmallSquad.png",
  "da_augment19_manager_managementtrack": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Augment19_Manager_ManagementTrack.png",
  "da_augment19_manager_managementtrackplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Augment19_Manager_ManagementTrackPlus.png",
  "da_augment19_manager_stakeholdermeeting": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Augment19_Manager_StakeholderMeeting.png",
  "da_augment19_manager_stakeholdermeetinglate": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Augment19_Manager_StakeholderMeetingLate.png",
  "da_augmentedpower": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_AugmentedPower.png",
  "da_backlineblueprint": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BacklineBlueprint.png",
  "da_backupbows": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BackupBows.png",
  "da_bandofthieves": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BandOfThieves.png",
  "da_bandofthievesii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BandOfThievesII.png",
  "da_bandofthievesiiplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BandOfThievesIIPlus.png",
  "da_bandofthievesiiplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BandOfThievesIIPlusPlus.png",
  "da_baronslair": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BaronsLair.png",
  "da_battleofthebands": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BattleOfTheBands.png",
  "da_beltoverflow": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BeltOverflow.png",
  "da_beltsmith1": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BeltSmith1.png",
  "da_beltsmith2": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BeltSmith2.png",
  "da_biggrabbag": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BigGrabBag.png",
  "da_birthdaypresent": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BirthdayPresent.png",
  "da_birthdayreunion": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BirthdayReunion.png",
  "da_bodyguardtraining": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BodyguardTraining.png",
  "da_bonusgift": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BonusGift.png",
  "da_bonusgiftplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BonusGiftPlus.png",
  "da_boosterbox": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BoosterBox.png",
  "da_boosterpack": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BoosterPack.png",
  "da_boosterpackplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BoosterPackPlus.png",
  "da_boosterpackplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BoosterPackPlusPlus.png",
  "da_boxinglessons": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BoxingLessons.png",
  "da_branchingout": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BranchingOut.png",
  "da_branchingoutplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BranchingOutPlus.png",
  "da_buildabud": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BuildABud.png",
  "da_bundleoshrooms": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BundleOShrooms.png",
  "da_buriedtreasuresiii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_BuriedTreasuresIII.png",
  "da_calculatedloss": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CalculatedLoss.png",
  "da_calledshot": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CalledShot.png",
  "da_calltochaos": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CallToChaos.png",
  "da_capitalgainsi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CapitalGainsI.png",
  "da_capitalgainsii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CapitalGainsII.png",
  "da_caretakersally": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CaretakersAlly.png",
  "da_caretakersfavor": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CaretakersFavor.png",
  "da_carveapath": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CarveAPath.png",
  "da_casterapprentice": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CasterApprentice.png",
  "da_celestialblessingi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CelestialBlessingI.png",
  "da_celestialblessingii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CelestialBlessingII.png",
  "da_celestialblessingiii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CelestialBlessingIII.png",
  "da_chaliceofpoweraugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ChaliceOfPowerAugment.png",
  "da_champdelivery": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ChampDelivery.png",
  "da_champdeliveryplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ChampDeliveryPlus.png",
  "da_champdeliveryplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ChampDeliveryPlusPlus.png",
  "da_championairdrop": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ChampionAirdrop.png",
  "da_cheatcode": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CheatCode.png",
  "da_cheatcodegold": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CheatCodeGold.png",
  "da_cheatcodeprismatic": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CheatCodePrismatic.png",
  "da_choreographer19_danceparty": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Choreographer19_DanceParty.png",
  "da_classical19_combataugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Classical19_CombatAugment.png",
  "da_clearmind": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ClearMind.png",
  "da_cloning": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Cloning.png",
  "da_clutteredmind": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ClutteredMind.png",
  "da_cognitiveoverload": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CognitiveOverload.png",
  "da_comebackstory": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ComebackStory.png",
  "da_commercecore": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CommerceCore.png",
  "da_componentquest": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ComponentQuest.png",
  "da_constructacompanion": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ConstructACompanion.png",
  "da_cookingpot": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CookingPot.png",
  "da_corrosion": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Corrosion.png",
  "da_craftedcrafting": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CraftedCrafting.png",
  "da_critquintessence": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CritQuintessence.png",
  "da_crymeariver": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CryMeARiver.png",
  "da_cursedcrown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CursedCrown.png",
  "da_cyberneticimplants_gold": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CyberneticImplants_Gold.png",
  "da_cyberneticuplink_gold": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_CyberneticUplink_Gold.png",
  "da_dangerousduet": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DangerousDuet.png",
  "da_dangerousduetii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DangerousDuetII.png",
  "da_dangerousduetiii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DangerousDuetIII.png",
  "da_deadlierblades": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DeadlierBlades.png",
  "da_deadliercaps": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DeadlierCaps.png",
  "da_demonvision19_deathbringer": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DemonVision19_Deathbringer.png",
  "da_demonvision19_rockallnite": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DemonVision19_RockAllNite.png",
  "da_doubletrouble": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DoubleTrouble.png",
  "da_dummify": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Dummify.png",
  "da_duoqueue": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DuoQueue.png",
  "da_duplicatordeal": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_DuplicatorDeal.png",
  "da_earlylearnings": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_EarlyLearnings.png",
  "da_electrochargei": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ElectrochargeI.png",
  "da_electrochargeii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ElectrochargeII.png",
  "da_elise19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Elise19_HeroAugment.png",
  "da_epicrolldown": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_EpicRolldown.png",
  "da_epoch": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Epoch.png",
  "da_epochplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_EpochPlus.png",
  "da_exclusivecustomization": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ExclusiveCustomization.png",
  "da_expectedunexpectedness": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ExpectedUnexpectedness.png",
  "da_expedition": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Expedition.png",
  "da_extrabuckles": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ExtraBuckles.png",
  "da_feelinglucky": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FeelingLucky.png",
  "da_fighterapprentice": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FighterApprentice.png",
  "da_fighterflight": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FighterFlight.png",
  "da_fighterflightii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FighterFlightII.png",
  "da_findyourcenter": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FindYourCenter.png",
  "da_flexible": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Flexible.png",
  "da_flowingtears": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FlowingTears.png",
  "da_focusedfire": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FocusedFire.png",
  "da_forgeafriend": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ForgeAFriend.png",
  "da_forgedinstrength": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ForgedInStrength.png",
  "da_fourfourtime": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FourFourTime.png",
  "da_frontlinefoundation": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FrontlineFoundation.png",
  "da_futurefocused": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_FutureFocused.png",
  "da_gaingold": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GainGold.png",
  "da_giantandmighty": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GiantAndMighty.png",
  "da_gildedsteel": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GildedSteel.png",
  "da_glasscannon_gold": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GlassCannon_Gold.png",
  "da_glasscannon_silver": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GlassCannon_Silver.png",
  "da_glitterbomb19_rerollexe": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Glitterbomb19_RerollExe.png",
  "da_golddestiny": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoldDestiny.png",
  "da_golddestinyplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoldDestinyPlus.png",
  "da_goldenegg": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoldenEgg.png",
  "da_goldengamble": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoldenGamble.png",
  "da_goldengambleplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoldenGamblePlus.png",
  "da_goldengambleplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoldenGamblePlusPlus.png",
  "da_goodforsomethingi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoodForSomethingI.png",
  "da_goodfourtune": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GoodFOURtune.png",
  "da_grouphugi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GroupHugI.png",
  "da_grouphugii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_GroupHugII.png",
  "da_hardbargain": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HardBargain.png",
  "da_healingorbsi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HealingOrbsI.png",
  "da_healingorbsii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HealingOrbsII.png",
  "da_heartofsteel": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HeartOfSteel.png",
  "da_heavenscale19_theimmortaljourney": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Heavenscale19_TheImmortalJourney.png",
  "da_hedgefund": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HedgeFund.png",
  "da_heroicgrabbag": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HeroicGrabBag.png",
  "da_heroicgrabbagplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HeroicGrabBagPlus.png",
  "da_heroicgrabbagplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HeroicGrabBagPlusPlus.png",
  "da_holdtheline": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_HoldTheLine.png",
  "da_hustler": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Hustler.png",
  "da_infinityprotection": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_InfinityProtection.png",
  "da_investedplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_InvestedPlus.png",
  "da_investedplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_InvestedPlusPlus.png",
  "da_investmentstrategy": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_InvestmentStrategy.png",
  "da_investmentstrategyi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_InvestmentStrategyI.png",
  "da_ionicspark19_foreverburningbrighter": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_IonicSpark19_ForeverBurningBrighter.png",
  "da_ionicspark19_lightupthesky": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_IonicSpark19_LightUpTheSky.png",
  "da_ionicspark19_ourheartsaligned": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_IonicSpark19_OurHeartsAligned.png",
  "da_ironassets": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_IronAssets.png",
  "da_itemgrabbag": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ItemGrabBag.png",
  "da_itsmebaby": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ItsMeBaby.png",
  "da_jazz19_digonthis": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Jazz19_DigOnThis.png",
  "da_jeweledlotus_i": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_JeweledLotus_I.png",
  "da_jeweledlotus_ii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_JeweledLotus_II.png",
  "da_kda19_runningwild": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_KDA19_RunningWild.png",
  "da_kda19_starpower": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_KDA19_StarPower.png",
  "da_kennen19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Kennen19_HeroAugment.png",
  "da_kickstart": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_KickStart.png",
  "da_kingslayer": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Kingslayer.png",
  "da_knowledgedownload": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_KnowledgeDownload.png",
  "da_lategamescaling": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LateGameScaling.png",
  "da_lategamespecialist": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LateGameSpecialist.png",
  "da_latentforge": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LatentForge.png",
  "da_legionofthrees": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LegionOfThrees.png",
  "da_levelup": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LevelUp.png",
  "da_lillia19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Lillia19_HeroAugment.png",
  "da_livingforge": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LivingForge.png",
  "da_luckygloves": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LuckyGloves.png",
  "da_luckyglovesplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LuckyGlovesPlus.png",
  "da_luxurysubscription": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_LuxurySubscription.png",
  "da_madscience": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MadScience.png",
  "da_magicroll": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MagicRoll.png",
  "da_makeshiftarmori": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MakeshiftArmorI.png",
  "da_makeshiftarmorii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MakeshiftArmorII.png",
  "da_marksmanapprentice": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MarksmanApprentice.png",
  "da_maxbuild": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MaxBuild.png",
  "da_min_max": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Min_Max.png",
  "da_missedconnections": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MissedConnections.png",
  "da_moneyhungry_notbroken": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MoneyHungry_NotBroken.png",
  "da_moneyhungryplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MoneyHungryPlus.png",
  "da_moneymonsoon": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_MoneyMonsoon.png",
  "da_nestinganvils": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_NestingAnvils.png",
  "da_nestinganvilsplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_NestingAnvilsPlus.png",
  "da_noscoutnopivot": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_NoScoutNoPivot.png",
  "da_oceansong19_econaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Oceansong19_EconAugment.png",
  "da_olaf19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Olaf19_HeroAugment.png",
  "da_omelas": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Omelas.png",
  "da_onebufftwobuff": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_OneBuffTwoBuff.png",
  "da_onetwofive": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_OneTwoFive.png",
  "da_onetwosthree": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_OneTwosThree.png",
  "da_pandorasbench": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasBench.png",
  "da_pandorasbox": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasBox.png",
  "da_pandorasitemsi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasItemsI.png",
  "da_pandorasitemsiii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasItemsIII.png",
  "da_pandorasitemsiiminus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasItemsIIMinus.png",
  "da_pandorasitemsiiplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasItemsIIPlus.png",
  "da_pandorasitemsiiplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PandorasItemsIIPlusPlus.png",
  "da_partialascension": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PartialAscension.png",
  "da_patienceisavirtue": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PatienceIsAVirtue.png",
  "da_patientstudy": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PatientStudy.png",
  "da_pentakill19_gatheringstorm": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Pentakill19_GatheringStorm.png",
  "da_pilfer": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Pilfer.png",
  "da_pinata": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Pinata.png",
  "da_plotarmor": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PlotArmor.png",
  "da_portableforge": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PortableForge.png",
  "da_prismaticdestiny": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PrismaticDestiny.png",
  "da_prismaticdestinyplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PrismaticDestinyPlus.png",
  "da_prismaticticket": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PrismaticTicket.png",
  "da_promisedprotection": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_PromisedProtection.png",
  "da_quickstreaks": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_QuickStreaks.png",
  "da_radiantrascal": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_RadiantRascal.png",
  "da_radiantrelic": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_RadiantRelic.png",
  "da_randuinsomenaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_RanduinsOmenAugment.png",
  "da_recombobulator": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Recombobulator.png",
  "da_renegade19_highrolling": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Renegade19_HighRolling.png",
  "da_renekton19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Renekton19_HeroAugment.png",
  "da_replication": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Replication.png",
  "da_reunionshowi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ReunionShowI.png",
  "da_reunionshowii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ReunionShowII.png",
  "da_rollingfordays": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_RollingForDays.png",
  "da_royalties": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Royalties.png",
  "da_salvagebin": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SalvageBin.png",
  "da_salvagebinplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SalvageBinPlus.png",
  "da_seraphimsstaff": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SeraphimsStaff.png",
  "da_sett19_heroaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Sett19_HeroAugment.png",
  "da_shimmerscaleessence": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ShimmerscaleEssence.png",
  "da_shoppingspree": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ShoppingSpree.png",
  "da_silverdestiny": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SilverDestiny.png",
  "da_silverdestinyplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SilverDestinyPlus.png",
  "da_silverdestinyplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SilverDestinyPlusPlus.png",
  "da_silverspoon": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SilverSpoon.png",
  "da_slammin": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Slammin.png",
  "da_slamminplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SlamminPlus.png",
  "da_sliceoflife": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SliceOfLife.png",
  "da_slightlymagicroll": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SlightlyMagicRoll.png",
  "da_smallgrabbag": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SmallGrabBag.png",
  "da_sololeveling": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SoloLeveling.png",
  "da_soloplate": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SoloPlate.png",
  "da_soulawakening": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SoulAwakening.png",
  "da_speedydoublekill": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SpeedyDoubleKill.png",
  "da_spiritofredemption": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SpiritOfRedemption.png",
  "da_spreadingroots": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SpreadingRoots.png",
  "da_spreadingrootsplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SpreadingRootsPlus.png",
  "da_staffsmith": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Staffsmith.png",
  "da_staffsmith1": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_StaffSmith1.png",
  "da_staroftheshow": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_StarOfTheShow.png",
  "da_statsonstats": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_StatsOnStats.png",
  "da_statsonstatsii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_StatsOnStatsII.png",
  "da_steamroll": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Steamroll.png",
  "da_submittothepit": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SubmitToThePit.png",
  "da_sweettreats": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SweetTreats.png",
  "da_swiftstriker19_deathbyathousandcuts": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Swiftstriker19_DeathByAThousandCuts.png",
  "da_swordoverflow": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SwordOverflow.png",
  "da_swordsmith": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Swordsmith.png",
  "da_swordsmith1": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_SwordSmith1.png",
  "da_tacticianskitchen": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TacticiansKitchen.png",
  "da_tankapprentice": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TankApprentice.png",
  "da_teambuilding": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TeamBuilding.png",
  "da_thatsthatespresso": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ThatsThatEspresso.png",
  "da_thedrop": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TheDrop.png",
  "da_thedropgold": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TheDropGold.png",
  "da_thegoldendragon": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TheGoldenDragon.png",
  "da_thetower": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TheTower.png",
  "da_thetraittree": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TheTraitTree.png",
  "da_thetraittreeplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TheTraitTreePlus.png",
  "da_threefourtime": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ThreeFourTime.png",
  "da_threestepsahead": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ThreeStepsAhead.png",
  "da_timeskip": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TimeSkip.png",
  "da_tonsofstatsi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TonsOfStatsI.png",
  "da_tonsofstatsii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TonsOfStatsII.png",
  "da_tradesector": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TradeSector.png",
  "da_tradesectorplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TradeSectorPlus.png",
  "da_traitladder": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TraitLadder.png",
  "da_truedamage19_painintopassion": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TrueDamage19_PainIntoPassion.png",
  "da_twinguardians": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_TwinGuardians.png",
  "da_upwardmobility": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_UpwardMobility.png",
  "da_urf": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_URF.png",
  "da_urfsgrabbag": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_UrfsGrabBag.png",
  "da_verticalityi": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VerticalityI.png",
  "da_verticalityii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VerticalityII.png",
  "da_verticalityiii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VerticalityIII.png",
  "da_vipaccess": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VIPAccess.png",
  "da_vipaccessii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VIPAccessII.png",
  "da_vipaccessiiplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VIPAccessIIPlus.png",
  "da_vipaccessplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VIPAccessPlus.png",
  "da_vipaccessplusplus": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_VIPAccessPlusPlus.png",
  "da_wandoverflow": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_WandOverflow.png",
  "da_warpath": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_Warpath.png",
  "da_westicktogether": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_WeStickTogether.png",
  "da_worldtour": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_WorldTour.png",
  "da_worththewait": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_WorththeWait.png",
  "da_worththewaitii": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_WorththeWaitII.png",
  "da_wovenmagic": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_WovenMagic.png",
  "da_youngandwildandfree": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_YoungAndWildAndFree.png",
  "da_zekesheraldaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ZekesHeraldAugment.png",
  "da_zzrotaugment": "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/tft-augment/DA_ZZRotAugment.png"
};

// src/game/data.ts
var PROXIED_HOSTS = [
  "https://cdn.lolchess.gg/",
  "https://raw.communitydragon.org/",
  "https://ddragon.leagueoflegends.com/"
];
function proxiedImgUrl(url) {
  if (!url) return void 0;
  if (PROXIED_HOSTS.some((prefix) => url.startsWith(prefix))) {
    return `/api/img?url=${encodeURIComponent(url)}`;
  }
  return url;
}
var SET_LABEL = `\uC2DC\uC98C 19 \uD504\uB9AC\uC998 \uD22C\uC5B4 \xB7 \uCC54\uD53C\uC5B8 ${SET19_RAW.champions.length}\uC885 \xB7 \uC2DC\uB108\uC9C0 ${SET19_RAW.traits.length}\uC885`;
var TACTICIAN_AVATAR = proxiedImgUrl(
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_penguknight_classic_tier1.png"
);
var TFT_ICON_COMBAT = proxiedImgUrl(
  "https://raw.communitydragon.org/latest/game/assets/ux/tft/stageicons/announce_icon_combat.png"
);
var TFT_ICON_PVE = proxiedImgUrl(
  "https://raw.communitydragon.org/latest/game/assets/ux/tft/stageicons/5yr_roundicon_crab.png"
);
var TFT_ICON_XP = proxiedImgUrl(
  "https://raw.communitydragon.org/latest/game/assets/ux/tft/shopbuttonicons/boost_default.png"
);
var TFT_ICON_REROLL = proxiedImgUrl(
  "https://raw.communitydragon.org/latest/game/assets/ux/tft/shopbuttonicons/reroll_default.png"
);
var AUGMENT_CARD_BG_URL = proxiedImgUrl(
  "https://raw.communitydragon.org/latest/game/assets/ux/tft/hextechaugments/tft_set11-aug-choicecard.png"
);
var DDRAGON_BASE = "https://ddragon.leagueoflegends.com/cdn/16.24.1/img/champion";
var DDRAGON_CENTERED_BASE = "https://ddragon.leagueoflegends.com/cdn/img/champion/centered";
var DDRAGON_MAP = {
  DA_AkaliKDA19: "Akali",
  DA_Akali_TrueDamage19: "Akali",
  DA_RenataGlasc19: "Renata",
  DA_Wukong19: "MonkeyKing",
  DA_Seraphine19_Indie: "Seraphine",
  SeraphineRisingStar: "Seraphine",
  SeraphineSuperstar: "Seraphine",
  DA_19_Ahri: "Ahri",
  DA_DrMundo19: "DrMundo",
  DA_MissFortune19: "MissFortune",
  DA_TwistedFate19: "TwistedFate",
  DA_KogMaw19: "KogMaw",
  DA_KSante19: "KSante",
  DA_LeeSin19: "LeeSin",
  DA_JarvanIV19: "JarvanIV",
  DA_AurelionSol19: "AurelionSol",
  DA_TahmKench19: "TahmKench",
  DA_KaiSa19: "KaiSa",
  DA_KhaZix19: "Khazix",
  DA_ChoGath19: "Chogath",
  DA_VelKoz19: "Velkoz",
  DA_RekSai19: "RekSai",
  DA_BelVeth19: "Belveth",
  DA_NunuWillump19: "Nunu"
};
var DDRAGON_UNAVAILABLE = /* @__PURE__ */ new Set([
  "DA_Alune19",
  "DA_BaronNashor19",
  "DA_Kobuko19",
  "DA_Smeech19",
  "DA_Tibbers19"
]);
function getDDragonChampionKey(apiName) {
  if (DDRAGON_UNAVAILABLE.has(apiName)) return void 0;
  const mapped = DDRAGON_MAP[apiName];
  if (mapped) return mapped;
  const clean = apiName.replace(/^DA_/, "").replace(/^TFT\d+_/, "").replace(/^19_/, "").replace(/19$/, "").replace(/_(KDA|TrueDamage|Indie|Base)$/i, "").replace(/[^A-Za-z0-9]/g, "");
  if (!clean) return void 0;
  return `${clean.charAt(0).toUpperCase()}${clean.slice(1)}`;
}
function getDDragonPortraitUrl(apiName) {
  const key = getDDragonChampionKey(apiName);
  return key ? proxiedImgUrl(`${DDRAGON_BASE}/${key}.png`) : void 0;
}
function getDDragonCenteredUrl(apiName) {
  const key = getDDragonChampionKey(apiName);
  return key ? proxiedImgUrl(`${DDRAGON_CENTERED_BASE}/${key}_0.jpg`) : void 0;
}
var TRAIT_COLOR_MAP = {
  HEARTSTEEL: "#ff5f87",
  "K/DA": "#d96bff",
  "True Damage": "#34f2c3",
  \uD39C\uD0C0\uD0AC: "#ff6036",
  "Ionic Spark": "#66e3ff",
  "\uBE44\uCE58 \uD31D": "#36d9d9",
  \uD074\uB798\uC2DD: "#e6c57a",
  \uB77D: "#f04c4c",
  \uD558\uC774\uD37C\uD31D: "#ff8be6",
  \uC7AC\uC988: "#f2b84b",
  EDM: "#4cf0ff",
  \uACE0\uD48D: "#9de09a",
  "\uC77C\uB958 \uBE44\uD2B8": "#7a8bff",
  "R&B": "#c496ff",
  "\uBE44\uC804 \uB9C8\uBC95\uC0AC": "#52b8ff",
  \uACBD\uD638\uB300: "#99b8d4",
  \uC804\uC7C1\uAE30\uACC4: "#d99a52",
  \uD559\uC0B4\uC790: "#e85d5d",
  \uC7AC\uC8FC\uAFBC: "#66d98c",
  \uC2E0\uC18D\uD0C0\uACA9\uB300: "#f5d451",
  \uD504\uB860\uD2B8\uB9E8: "#ff964f",
  \uC548\uBB34\uAC00: "#eb7be0",
  \uC559\uCF54\uB974: "#62e0c4",
  \uB9E4\uB2C8\uC800: "#c8aa6e",
  \uBB34\uBC95\uC790: "#b87dff",
  \uCF5C\uB77C\uBCF4: "#7cf5d0",
  \uC2E0\uB3D9: "#88c9ff",
  "\uC2A4\uD0C0 \uC81C\uC870\uAE30": "#ffd86b",
  "8\uBE44\uD2B8": "#ff75a0"
};
var PALETTE_PRESETS = {
  HEARTSTEEL: { primary: "#5e2340", secondary: "#261a2e", accent: "#ff5f87", skin: "#f0cbb6", weapon: "#ff86a4", glow: "#ff5f87" },
  "K/DA": { primary: "#49257a", secondary: "#e4e8f5", accent: "#d96bff", skin: "#f4d6cb", weapon: "#e8a8ff", glow: "#c96eff" },
  "True Damage": { primary: "#1c2638", secondary: "#0f1622", accent: "#34f2c3", skin: "#d9b59c", weapon: "#52ffda", glow: "#34f2c3" },
  \uD39C\uD0C0\uD0AC: { primary: "#4f1b18", secondary: "#241c1c", accent: "#ff6b3d", skin: "#d9b4a0", weapon: "#ff9447", glow: "#ff5b36" },
  "Ionic Spark": { primary: "#22416e", secondary: "#d8e6f7", accent: "#66e3ff", skin: "#efd0bc", weapon: "#a0f0ff", glow: "#66e3ff" },
  "\uBE44\uCE58 \uD31D": { primary: "#1e6e7d", secondary: "#f2e8d0", accent: "#36f0e1", skin: "#efc8ad", weapon: "#7cf7ed", glow: "#36e0d9" },
  \uD074\uB798\uC2DD: { primary: "#4d3a24", secondary: "#e8dec8", accent: "#e6c57a", skin: "#eccbb4", weapon: "#ffd978", glow: "#e6c57a" },
  \uB77D: { primary: "#5e1a1a", secondary: "#241a1a", accent: "#ff4f4f", skin: "#e4bea6", weapon: "#ff7070", glow: "#ff4f4f" },
  \uD558\uC774\uD37C\uD31D: { primary: "#702b68", secondary: "#342442", accent: "#ff8be6", skin: "#f4d2c6", weapon: "#ffa8ee", glow: "#ff8be6" },
  \uC7AC\uC988: { primary: "#24304d", secondary: "#e3c068", accent: "#f5be4f", skin: "#cfa488", weapon: "#ffd97a", glow: "#f5be4f" },
  EDM: { primary: "#193557", secondary: "#101d2e", accent: "#4cf0ff", skin: "#d8b9a3", weapon: "#7cf5ff", glow: "#4cf0ff" },
  \uACE0\uD48D: { primary: "#2d5742", secondary: "#d9cfb8", accent: "#9de09a", skin: "#edd0bc", weapon: "#b8f0a8", glow: "#9de09a" },
  default: { primary: "#2b476e", secondary: "#8aa0bd", accent: "#d9b45b", skin: "#e8c4ab", weapon: "#f0c869", glow: "#34d8cb" }
};
function hashColor(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = h * 31 + str.charCodeAt(i) | 0;
  const hue = Math.abs(h) % 360;
  return `hsl(${hue} 70% 66%)`;
}
var TRAIT_TOKEN_LABELS = {
  scaleAP: "\uC8FC\uBB38\uB825",
  scaleAD: "\uACF5\uACA9\uB825",
  scaleAS: "\uACF5\uACA9 \uC18D\uB3C4",
  scaleHealth: "\uCCB4\uB825",
  scaleArmor: "\uBC29\uC5B4\uB825",
  scaleMR: "\uB9C8\uBC95 \uC800\uD56D\uB825",
  scaleCrit: "\uCE58\uBA85\uD0C0 \uD655\uB960",
  scaleCritMult: "\uCE58\uBA85\uD0C0 \uD53C\uD574\uB7C9",
  scaleDA: "\uD53C\uD574 \uC99D\uD3ED",
  scaleDR: "\uB0B4\uAD6C\uB825",
  scaleSV: "\uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608",
  Star: "\u2605",
  scaleMana: "\uB9C8\uB098",
  Mana: "\uB9C8\uB098"
};
function formatTraitText(raw, preserveLines = false) {
  const withTokens = raw.replace(/<br\s*\/?>/gi, preserveLines ? "\n" : " ").replace(/%i:([^%]+)%/g, (_m, token) => {
    const label = TRAIT_TOKEN_LABELS[token];
    return label ? ` ${label} ` : "";
  });
  if (preserveLines) {
    return withTokens.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").replace(/\s+([,.)!])/g, "$1").replace(/\(\s+/g, "(").trim()).filter(Boolean).join("\n").trim();
  }
  return withTokens.replace(/\s+/g, " ").replace(/\s+([,.)!])/g, "$1").replace(/\(\s+/g, "(").trim();
}
var TRAITS = {};
for (const raw of SET19_RAW.traits) {
  const styleByBp = /* @__PURE__ */ new Map();
  const rawEffects = [...raw.effects].sort((a, b) => a.minUnits - b.minUnits);
  const hasPositive = rawEffects.some((e) => e.minUnits > 0);
  for (const eff of rawEffects) {
    if (hasPositive && eff.minUnits <= 0) continue;
    if (!styleByBp.has(eff.minUnits)) {
      const s = Math.max(1, Math.min(4, Number(eff.style) || 1));
      styleByBp.set(eff.minUnits, s);
    }
  }
  const breakpoints = Array.from(styleByBp.keys()).sort((a, b) => a - b);
  const breakpointStyles = breakpoints.map((bp) => styleByBp.get(bp) ?? 1);
  const vars = raw.effects[0]?.variables ?? {};
  const formattedVarLines = Object.entries(vars).map(([, val]) => formatTraitText(String(val))).filter(Boolean);
  const cleanDesc = formatTraitText(raw.desc, true) || formattedVarLines.join("\n");
  const bonuses = breakpoints.map((bp) => {
    const rawVal = vars[String(bp)];
    if (rawVal) return `(${bp}) ${formatTraitText(String(rawVal))}`;
    if (raw.name === "True Damage") {
      if (bp === 3) return "(3) A\uBA74: \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574 18% \xB7 \uCC98\uCE58 \uC2DC \uBE14\uB9C1 +2, \uC2B9\uB9AC +15 / B\uBA74: \uD328\uBC30 \uC2DC \uBE14\uB9C1 22+\uC5F0\uD328\uB2F9 +4, \uC2B9\uB9AC \uC2DC -10%";
      if (bp === 5) return "(5) A\uBA74: \uCD94\uAC00 \uACE0\uC815 \uD53C\uD574 30% \xB7 \uCC98\uCE58 \uC2DC \uBE14\uB9C1 +4, \uC2B9\uB9AC +20 / B\uBA74: \uB77C\uC6B4\uB4DC\uB9C8\uB2E4 \uCCB4\uB825 +2, XP +2";
    }
    return `${bp}\uBA85 \uD65C\uC131\uD654`;
  });
  TRAITS[raw.name] = {
    id: raw.name,
    apiName: raw.apiName,
    name: raw.name,
    shortDesc: cleanDesc,
    iconUrl: proxiedImgUrl(DDRAGON_TFT_TRAIT_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    color: TRAIT_COLOR_MAP[raw.name] ?? hashColor(raw.name),
    breakpoints,
    breakpointStyles,
    bonuses
  };
}
function inferArchetype(name, traits, range) {
  if (/내셔 남작|문도|아무무|자크|그라가스|누누|알리스타|코부코/.test(name)) return "beast";
  if (/말파이트|브라움|타릭|레오나|가렌|크산테|오공|세트|렐|나서스/.test(name)) return "paladin";
  if (traits.includes("\uBE44\uC804 \uB9C8\uBC95\uC0AC") || traits.includes("\uC2E0\uB3D9") || traits.includes("\uC559\uCF54\uB974")) return "mage";
  if (traits.includes("\uD559\uC0B4\uC790") || traits.includes("\uBB34\uBC95\uC790")) return range >= 3 ? "archer" : "assassin";
  if (traits.includes("\uC2E0\uC18D\uD0C0\uACA9\uB300") || traits.includes("\uC7AC\uC8FC\uAFBC") || range >= 3) return "archer";
  if (traits.includes("\uACBD\uD638\uB300") || traits.includes("\uC804\uC7C1\uAE30\uACC4") || traits.includes("\uD504\uB860\uD2B8\uB9E8")) return "knight";
  return range >= 3 ? "mage" : "knight";
}
function inferSpellKind(archetype, desc, range) {
  if (/치유|회복/.test(desc)) return "heal_bloom";
  if (/보호막/.test(desc)) return archetype === "paladin" ? "sun_spear" : "shield_slam";
  if (/주변|모두|모든 적|폭발|광역/.test(desc)) {
    if (range <= 2 && archetype === "beast") return "fire_pillar";
    return archetype === "archer" ? "arrow_volley" : "arcane_nova";
  }
  if (archetype === "archer") return "arrow_volley";
  if (archetype === "assassin") return "shadow_strike";
  if (archetype === "mage") return "arcane_nova";
  if (archetype === "paladin") return "sun_spear";
  if (archetype === "beast") return "meteor_crash";
  return "shield_slam";
}
function toTriple(raw) {
  const nums = raw.split("/").map(Number).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return null;
  const a = nums[0];
  const b = nums[1] ?? a;
  const c = nums[2] ?? b;
  return [a, b, c];
}
function parseAbilityDesc(descRaw, rawBaseDmg, aoeRadiusRaw) {
  const desc = descRaw.replace(/\n+/g, " ");
  const dmgs = [];
  const heals = [];
  const shields = [];
  for (const m of desc.matchAll(/(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,2})\(\)/g)) {
    const tuple = toTriple(m[1]);
    if (!tuple) continue;
    const idx = m.index ?? 0;
    const after = desc.slice(idx + m[0].length, idx + m[0].length + 34);
    const before = desc.slice(Math.max(0, idx - 40), idx);
    const isShield = /^\s*(?:의\s*)?보호막|보호막을?\s*(?:얻|부여)/.test(after);
    const isHeal = /^\s*의?\s*체력(?:을|를)?\s*(?:회복|얻)|^\s*만큼\s*체력|^\s*체력을?\s*회복/.test(after) || /체력을\s*$/.test(before) && /^\s*얻습니다/.test(after);
    const isDmg = /^\s*의?\s*(?:추가\s*)?(?:물리|마법|고정)\s*피해|^\s*의?\s*(?:추가\s*)?피해|피해를?\s*(?:입|나누)/.test(after) || /피해$/.test(before);
    if (isShield) shields.push(tuple);
    else if (isHeal) heals.push(tuple);
    else if (isDmg) dmgs.push(tuple);
  }
  let primaryDmg = dmgs[0];
  const secondaryDmg = dmgs[1];
  if (!primaryDmg && rawBaseDmg && rawBaseDmg.length > 0) {
    const nums = rawBaseDmg.map(Number).filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length > 0) {
      primaryDmg = [nums[0], nums[1] ?? nums[0], nums[2] ?? nums[1] ?? nums[0]];
    }
  }
  let heal = heals[0];
  if (heal) {
    const firstTuple = desc.match(/(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,2})\(\)\s*(?:만큼\s*)?의?\s*체력/);
    if (firstTuple) {
      const before = desc.slice(Math.max(0, (firstTuple.index ?? 0) - 45), firstTuple.index ?? 0);
      if (/매초/.test(before)) {
        const secMatch = before.match(/(\d+(?:\.\d+)?)초 동안/);
        const sec = secMatch ? Number(secMatch[1]) : 1;
        if (Number.isFinite(sec) && sec > 1) {
          heal = [heal[0] * sec, heal[1] * sec, heal[2] * sec];
        }
      }
    }
  }
  const attackHealMatch = desc.match(/기본 공격 시\s+(\d+(?:\.\d+)?(?:\/\d+(?:\.\d+)?){0,2})\(\)의 체력을 회복/);
  const spellHealMatch = desc.match(/입(?:한|힌) 피해량의\s*(\d+(?:\.\d+)?)%만큼 체력을 회복/);
  const shieldAlliesRegex = /아군[^.]{0,30}보호막|보호막[^.]{0,30}아군|피해를 입은 주변 아군에게/;
  const shieldAllies = shieldAlliesRegex.test(desc);
  const shieldTarget = shieldAllies && shields.length <= 1 ? "allAllies" : "self";
  const allyShield = shieldAllies && shields.length >= 2 ? shields[1] : void 0;
  const healAllies = /모든 아군[^.]{0,24}체력|체력이 가장 낮은 아군[^.]{0,24}회복|가장 낮은 체력의 아군[^.]{0,24}회복|아군[^.]{0,24}체력을? 회복/.test(desc);
  const healTarget = /모든 아군[^.]{0,24}체력/.test(desc) ? "allAllies" : healAllies ? "lowestAlly" : "self";
  const targetCountMatch = desc.match(/가장 가까운 적\s*(\d+)명|주변 적(?: 최대)?\s*(\d+)명|적\s*(\d+)명에게/);
  const parsedTargets = targetCountMatch ? Number(targetCountMatch[1] ?? targetCountMatch[2] ?? targetCountMatch[3] ?? 1) : 0;
  const aoeKeywords = /주변|인접한 적|모든 적|원뿔|반경|구역|2칸 내|3칸 내|2칸 범위|1칸 범위|대상 주변|일직선|나누어 입/;
  const aoe = Boolean(aoeRadiusRaw && aoeRadiusRaw > 0 || aoeKeywords.test(desc) || parsedTargets > 1);
  const targets = Math.max(1, parsedTargets || (aoe ? 4 : 1));
  return {
    primaryDmg,
    secondaryDmg,
    heal,
    shield: shields[0],
    allyShield,
    healTarget,
    shieldTarget,
    healMissingBonus: /잃은 체력에 비례해\s*100%까지 증가/.test(desc),
    attackHeal: attackHealMatch ? toTriple(attackHealMatch[1]) ?? void 0 : void 0,
    spellHealPct: spellHealMatch ? Number(spellHealMatch[1]) / 100 : void 0,
    aoe,
    targets
  };
}
var CHAMPIONS = {};
for (const c of SET19_RAW.champions) {
  const baseAd = c.stats.damage;
  const traits = c.traits.filter((t) => Boolean(TRAITS[t]));
  const primaryTrait = traits[0] ?? "";
  const pal = PALETTE_PRESETS[primaryTrait] ?? PALETTE_PRESETS.default;
  const archetype = inferArchetype(c.name, traits, c.stats.range);
  const dmgTypeRaw = c.ability.damageType;
  const damageType = dmgTypeRaw === "magic" ? "magic" : dmgTypeRaw === "true" ? "true" : "physical";
  const rawBaseDmg = c.ability.baseDamage ?? [];
  const parsed = parseAbilityDesc(c.ability.desc, rawBaseDmg, Number(c.ability.aoeRadius) || 0);
  const vars = c.ability.variables;
  const hpByStar = [
    Number(vars?.hpByStar?.[0]) || c.stats.hp,
    Number(vars?.hpByStar?.[1]) || Math.round(c.stats.hp * 1.8),
    Number(vars?.hpByStar?.[2]) || Math.round(c.stats.hp * 3.24)
  ];
  const adByStar = [
    Number(vars?.adByStar?.[0]) || baseAd,
    Number(vars?.adByStar?.[1]) || Math.round(baseAd * 1.5),
    Number(vars?.adByStar?.[2]) || Math.round(baseAd * 2.25)
  ];
  CHAMPIONS[c.apiName] = {
    id: c.apiName,
    apiName: c.apiName,
    name: c.name,
    title: traits.join(" \xB7 ") || "\uD504\uB9AC\uC998 \uD22C\uC5B4",
    cost: c.cost,
    traits,
    archetype,
    // Square face of this set's skin. The wide splash is only for shop cards: cut to a square it loses the face.
    portraitUrl: proxiedImgUrl(c.iconUrl),
    fallbackPortraitUrl: proxiedImgUrl(DDRAGON_TFT_CHAMPION_IMAGES[c.apiName.toLowerCase()]) ?? getDDragonPortraitUrl(c.apiName),
    shopSplashUrl: proxiedImgUrl(DDRAGON_TFT_CHAMPION_IMAGES[c.apiName.toLowerCase()]) ?? getDDragonCenteredUrl(c.apiName),
    palette: pal,
    hp: c.stats.hp,
    hpByStar,
    ad: baseAd,
    adByStar,
    ap: 100,
    armor: c.stats.armor,
    mr: c.stats.magicResist,
    attackSpeed: c.stats.attackSpeed,
    range: c.stats.range,
    maxMana: Math.max(20, c.stats.mana || 70),
    startMana: c.stats.initialMana || 0,
    critChance: c.stats.critChance || 0.25,
    critMultiplier: c.stats.critMultiplier || 1.4,
    spellName: c.ability.name,
    spellDesc: c.ability.desc.replace(/\(\)/g, "").replace(/^\s*B면\s+/, "").replace(/\n+/g, " ").trim(),
    spellIconUrl: proxiedImgUrl(c.ability.iconUrl),
    spellKind: inferSpellKind(archetype, c.ability.desc, c.stats.range),
    rawAbilityArchetype: c.ability.archetype,
    spellPower: parsed.primaryDmg?.[0] ?? 0,
    baseDamage: parsed.primaryDmg,
    baseShieldOrHeal: parsed.shield ?? parsed.heal,
    secondaryDamage: parsed.secondaryDmg,
    abilityHeal: parsed.heal,
    abilityShieldSec: Number(c.ability.desc.match(/(\d+(?:\.\d+)?)초 동안[^.]{0,24}보호막/)?.[1]) || void 0,
    abilityShield: parsed.shield,
    abilityAllyShield: parsed.allyShield,
    abilityHealTarget: parsed.healTarget,
    abilityShieldTarget: parsed.shieldTarget,
    abilityHealMissingBonus: parsed.healMissingBonus,
    abilityAttackHeal: parsed.attackHeal,
    abilitySpellHealPct: parsed.spellHealPct,
    abilityAoe: parsed.aoe,
    abilityTargets: parsed.targets,
    aoeRadius: Number(c.ability.aoeRadius) || 0,
    damageType
  };
}
CHAMPIONS.pve_minion = {
  id: "pve_minion",
  apiName: "sru_chaosminionmelee",
  name: "\uADFC\uC811 \uBBF8\uB2C8\uC5B8",
  title: "\uD611\uACE1\uC758 \uD30C\uC218\uAFBC",
  cost: 1,
  traits: [],
  archetype: "minion",
  isPvE: true,
  palette: {
    primary: "#4b5b73",
    secondary: "#2d3748",
    accent: "#d9714c",
    skin: "#66758c",
    weapon: "#9aa5b5",
    glow: "#e07a5f"
  },
  hp: 250,
  ad: 20,
  ap: 100,
  armor: 15,
  mr: 15,
  attackSpeed: 0.8,
  range: 1,
  maxMana: 100,
  startMana: 0,
  critChance: 0.25,
  spellName: "\uAC15\uD0C0",
  spellDesc: "\uAE30\uBCF8 \uAC15\uD0C0",
  spellKind: "shield_slam",
  spellPower: 85,
  damageType: "physical"
};
CHAMPIONS.pve_caster = {
  ...CHAMPIONS.pve_minion,
  id: "pve_caster",
  apiName: "sru_chaosminionranged",
  name: "\uC6D0\uAC70\uB9AC \uBBF8\uB2C8\uC5B8",
  hp: 150,
  ad: 40,
  armor: 0,
  mr: 0,
  range: 3
};
CHAMPIONS.pve_krug = {
  id: "pve_krug",
  apiName: "sru_krug",
  name: "\uACE0\uB300 \uB3CC\uAC70\uBD81",
  title: "\uBC14\uC704 \uC218\uD638\uC790",
  cost: 2,
  traits: [],
  archetype: "golem",
  isPvE: true,
  palette: {
    primary: "#635c4f",
    secondary: "#3f3a31",
    accent: "#8cd17d",
    skin: "#7a7161",
    weapon: "#9c927f",
    glow: "#97e388"
  },
  hp: 680,
  ad: 48,
  ap: 100,
  armor: 32,
  mr: 26,
  attackSpeed: 0.56,
  range: 1,
  maxMana: 90,
  startMana: 15,
  critChance: 0.25,
  spellName: "\uC9C0\uC9C4",
  spellDesc: "\uC9C0\uBA74 \uAC15\uD0C0",
  spellKind: "fire_pillar",
  spellPower: 130,
  damageType: "physical"
};
for (const [id, apiName, name, archetype, hp, ad, armor, mr, attackSpeed, range] of [
  ["pve_wolf_big", "sru_murkwolf_big", "\uD070 \uC5B4\uC2A4\uB984 \uB291\uB300", "golem", 960, 150, 25, 25, 0.6, 1],
  ["pve_wolf", "sru_murkwolf", "\uC5B4\uC2A4\uB984 \uB291\uB300", "minion", 360, 120, 25, 25, 0.6, 1],
  ["pve_raptor_big", "sru_raptor", "\uD54F\uBE5B \uCE7C\uB0A0\uBD80\uB9AC", "golem", 2400, 200, 30, 30, 0.65, 1],
  ["pve_raptor", "sru_raptormini", "\uCE7C\uB0A0\uBD80\uB9AC", "minion", 1450, 150, 20, 20, 0.65, 1],
  ["pve_dragon", "sru_dragon_air", "\uAD6C\uB984 \uB4DC\uB798\uACE4", "golem", 8e3, 800, 50, 50, 0.5, 2],
  ["pve_elder", "sru_elderdragon", "\uC7A5\uB85C \uB4DC\uB798\uACE4", "golem", 1e4, 900, 50, 50, 0.5, 2],
  ["pve_herald", "sru_riftherald", "\uD611\uACE1\uC758 \uC804\uB839", "golem", 1e4, 600, 50, 50, 0.6, 1]
]) {
  CHAMPIONS[id] = { ...CHAMPIONS.pve_krug, id, apiName, name, title: "\uBAAC\uC2A4\uD130", archetype, hp, ad, armor, mr, attackSpeed, range, maxMana: 0, startMana: 0 };
}
for (const m of Object.values(CHAMPIONS).filter((d) => d.isPvE && d.id.startsWith("pve_"))) {
  const giant = ["pve_dragon", "pve_elder", "pve_herald"].includes(m.id);
  CHAMPIONS[`crab_${m.id}`] = { ...m, id: `crab_${m.id}`, apiName: giant ? "sru_scuttle_giant" : "sru_scuttle", name: "\uBC14\uC704 \uAC8C", title: "\uBAAC\uC2A4\uD130", archetype: giant ? "golem" : "minion", ad: 1, range: 1, maxMana: 0, startMana: 0 };
}
var INFERNAL_IDOL_ID = "summon_infernal_idol";
CHAMPIONS.pve_voidspawn = {
  id: "pve_voidspawn",
  apiName: "sru_voidspawn",
  name: "\uACF5\uD5C8 \uC0DD\uBB3C",
  title: "\uC988\uB86F \uCC28\uC6D0\uBB38\uC758 \uC18C\uD658\uC218",
  cost: 3,
  traits: [],
  archetype: "golem",
  isPvE: true,
  palette: {
    primary: "#7a4bd1",
    secondary: "#2d1b4e",
    accent: "#c084fc",
    skin: "#8f63dd",
    weapon: "#d8b4fe",
    glow: "#c084fc"
  },
  hp: 600,
  ad: 55,
  ap: 100,
  armor: 30,
  mr: 30,
  attackSpeed: 0.6,
  range: 1,
  maxMana: 80,
  startMana: 0,
  critChance: 0.25,
  spellName: "\uACF5\uD5C8 \uAC15\uD0C0",
  spellDesc: "\uACF5\uD5C8 \uC5D0\uB108\uC9C0\uB85C \uB300\uC0C1\uC744 \uAC15\uD0C0\uD569\uB2C8\uB2E4.",
  spellKind: "shield_slam",
  spellPower: 140,
  damageType: "magic"
};
CHAMPIONS[INFERNAL_IDOL_ID] = {
  id: INFERNAL_IDOL_ID,
  apiName: "summon_infernal_idol",
  name: "\uC9C0\uC625\uC758 \uC6B0\uC0C1",
  title: "\uB77D \uD2B9\uC131\uC758 \uC18C\uD658\uC218",
  cost: 3,
  traits: [],
  archetype: "golem",
  isPvE: true,
  palette: {
    primary: "#c2361f",
    secondary: "#2a0b08",
    accent: "#ff7a2f",
    skin: "#8a2418",
    weapon: "#ffc14d",
    glow: "#ff7a2f"
  },
  hp: 350,
  ad: 40,
  ap: 100,
  armor: 60,
  mr: 60,
  attackSpeed: 0.7,
  range: 1,
  maxMana: 80,
  startMana: 30,
  critChance: 0.25,
  spellName: "\uD5EC\uB808\uC774\uC800",
  spellDesc: "\uAE30\uBCF8 \uC9C0\uC18D \uD6A8\uACFC: \uBAA8\uB4E0 3\uBC88\uC9F8 \uAE30\uBCF8 \uACF5\uACA9\uC774 \uB0B4\uB824\uCE58\uAE30\uB85C \uB300\uCCB4\uB418\uC5B4 \uC77C\uC9C1\uC120\uC0C1\uC5D0 \uBB3C\uB9AC \uD53C\uD574\uB97C \uC785\uD788\uACE0 \uCCB4\uB825\uC744 \uD68C\uBCF5\uD569\uB2C8\uB2E4.",
  spellKind: "shield_slam",
  spellPower: 140,
  damageType: "magic"
};
var GHOUL_ID = "summon_pentakill_ghoul";
var MAIDEN_ID = "summon_iron_maiden";
for (const [id, name, title] of [
  [GHOUL_ID, "\uD39C\uD0C0\uD0AC \uAD6C\uC6B8", "\uD39C\uD0C0\uD0AC \uD2B9\uC131\uC758 \uC18C\uD658\uC218"],
  [MAIDEN_ID, "\uC544\uC774\uC5B8 \uBA54\uC774\uB4E0", "\uD39C\uD0C0\uD0AC \uD2B9\uC131\uC758 \uC18C\uD658\uC218"],
  ["prop_ukulele", "\uC6B0\uCFE8\uB810\uB808", "\uC545\uAE30"],
  ["prop_maracas", "\uB9C8\uB77C\uCE74\uC2A4", "\uC545\uAE30"],
  ["prop_bongo", "\uBD09\uACE0", "\uC545\uAE30"],
  ["prop_panflute", "\uD32C\uD50C\uB8E8\uD2B8", "\uC545\uAE30"],
  ["prop_rainstick", "\uB808\uC778\uC2A4\uD2F1", "\uC545\uAE30"],
  ["prop_steeldrum", "\uAC15\uCCA0 \uB4DC\uB7FC", "\uC545\uAE30"],
  ["prop_fans", "Ionic Spark \uD32C", "\uD32C"]
]) {
  CHAMPIONS[id] = { ...CHAMPIONS.pve_voidspawn, id, apiName: id, name, title, archetype: id === MAIDEN_ID ? "golem" : "minion", maxMana: 0, startMana: 0, ad: id === MAIDEN_ID ? 90 : 45, attackSpeed: 0.7 };
}
var DEFAULT_CHAMPION_ID = CHAMPIONS.DA_Gnar19 ? "DA_Gnar19" : Object.keys(CHAMPIONS)[0];
var PLAYABLE_CHAMPION_IDS = Object.values(CHAMPIONS).filter((c) => !c.isPvE).map((c) => c.id);
var SERAPHINE_FORM_IDS = ["SeraphineRisingStar", "SeraphineSuperstar"];
var SERAPHINE_ALL_IDS = ["DA_Seraphine19_Indie", ...SERAPHINE_FORM_IDS];
var STANDARD_CHAMPION_IDS = Object.values(CHAMPIONS).filter((c) => !c.isPvE && c.cost >= 1 && c.cost <= 5 && !SERAPHINE_FORM_IDS.includes(c.id)).map((c) => c.id);
var SEVEN_COST_CHAMPION_IDS = Object.values(CHAMPIONS).filter((c) => !c.isPvE && c.cost === 7).map((c) => c.id);
var EXTRA_EMBLEMS = [
  ["DA_Choreographer19_Emblem", "\uC548\uBB34\uAC00", " \uC804\uBC29 2\uC5F4: \uCCB4\uB825 \uD68C\uBCF5 \uBC0F \uBCF4\uD638\uB9C9 \uD6A8\uACFC 25% \uC99D\uAC00. \uD6C4\uBC29 2\uC5F4: \uACF5\uACA9 \uC18D\uB3C4 20% \uBC0F \uCD94\uAC00 \uC774\uB3D9 \uC18D\uB3C4"],
  ["DA_GlitterBomb19_Emblem", "\uD558\uC774\uD37C\uD31D", ""],
  ["DA_Jazz19_Emblem", "\uC7AC\uC988", ""],
  ["DA_Juggernaut19_Emblem", "\uC804\uC7C1\uAE30\uACC4", " \uBC0F \uC800\uC9C0 \uBD88\uAC00 \uC0C1\uD0DC\uAC00 \uB428. \uCD5C\uB300 \uCCB4\uB825 1,000\uB2F9 \uD53C\uD574 \uC99D\uD3ED 5% \uD68D\uB4DD"],
  ["DA_Manager19_Emblem", "\uB9E4\uB2C8\uC800", ". \uC2A4\uD0AC \uC0AC\uC6A9 \uC2DC \uC0AC\uC6A9\uD55C \uB9C8\uB098\uC758 20%\uB97C \uC2A4\uD3EC\uD2B8\uB77C\uC774\uD2B8 \uCE78\uC5D0 \uC788\uB294 \uC544\uAD70\uC5D0\uAC8C \uBD80\uC5EC"],
  ["DA_TrueDamage19_Emblem", "True Damage", ""]
].map(([apiName, trait, extra]) => ({
  apiName,
  name: `${trait} \uC0C1\uC9D5`,
  desc: `\uC7A5\uCC29 \uC2DC ${trait} \uD2B9\uC131 \uD68D\uB4DD${extra}`,
  isComponent: false,
  isEmblem: true,
  composition: [],
  grantedTrait: trait
}));
var RAW_ITEMS = [...SET19_RAW.items, ...EXTRA_EMBLEMS];
var RAW_ITEM_MAP = new Map(RAW_ITEMS.map((i) => [i.apiName, i]));
function componentStats(raw) {
  const out = {};
  const fx = raw.effects ?? {};
  if (fx.AD) out.adPct = (out.adPct ?? 0) + (fx.AD > 1 ? fx.AD / 100 : fx.AD);
  if (fx.AP) out.apPct = (out.apPct ?? 0) + fx.AP / 100;
  if (fx.AS) out.attackSpeed = (out.attackSpeed ?? 0) + fx.AS / 100;
  if (fx.Mana) out.startMana = (out.startMana ?? 0) + fx.Mana;
  if (fx.Health) out.hp = (out.hp ?? 0) + fx.Health;
  if (fx.Armor) out.armor = (out.armor ?? 0) + fx.Armor;
  if (fx.MagicResist) out.mr = (out.mr ?? 0) + fx.MagicResist;
  if (fx.CritChance) out.critChance = fx.CritChance / 100;
  if (raw.apiName === "DA_Component_Spatula" || raw.apiName === "DA_Component_FryingPan") {
    return {};
  }
  return out;
}
function addStats(target, src, mult = 1) {
  for (const key of ["hp", "armor", "mr", "startMana", "attackSpeed", "critChance", "adPct", "apPct", "hpPct", "durability", "lifesteal", "critDamage", "healShieldPower"]) {
    const v = src[key];
    if (typeof v === "number" && v !== 0) {
      const cur = target[key];
      target[key] = (typeof cur === "number" ? cur : 0) + v * mult;
    }
  }
  if (src.precision) target.precision = true;
  if (src.teamSize) target.teamSize = (target.teamSize ?? 0) + src.teamSize;
}
function parseItemStats(raw) {
  const out = {};
  if (raw.isComponent) {
    return componentStats(raw);
  }
  if (raw.isEmblem) {
    for (const compId of raw.composition) {
      const compRaw = RAW_ITEM_MAP.get(compId);
      if (compRaw?.isComponent) addStats(out, componentStats(compRaw));
    }
    if (raw.grantedTrait) out.grantedTrait = raw.grantedTrait;
    return out;
  }
  for (const compId of raw.composition) {
    const compRaw = RAW_ITEM_MAP.get(compId);
    if (compRaw?.isComponent) addStats(out, componentStats(compRaw));
  }
  const desc = raw.desc.replace(/\s+/g, " ");
  const add = (key, value) => {
    if (!Number.isFinite(value) || value === 0) return;
    const cur = out[key];
    out[key] = (typeof cur === "number" ? cur : 0) + value;
  };
  const pctMatch = (re) => {
    const m = desc.match(re);
    return m ? Number(m[1]) / 100 : 0;
  };
  switch (raw.apiName) {
    case "DA_WarmogsArmor":
      add("hpPct", pctMatch(/최대 체력(?:을|를)?\s*(\d+)%/));
      break;
    case "DA_DragonsClaw":
    case "DA_BrambleVest":
      add("hpPct", pctMatch(/최대 체력\s*(\d+)%/));
      break;
    case "DA_SunfireCape":
      add("hpPct", pctMatch(/최대 체력\s*(\d+)%/));
      break;
    case "DA_Deathblade":
      add("adPct", pctMatch(/공격력\s*(\d+)%/));
      break;
    case "DA_RabadonsDeathcap":
      add("apPct", pctMatch(/주문력\s*(\d+)%/));
      break;
    case "DA_SteadfastHeart":
      add("durability", pctMatch(/내구력\s*(\d+)%/));
      break;
    case "DA_HandOfJustice":
      add("adPct", 0.18);
      add("apPct", 0.18);
      break;
    case "DA_Crownguard":
      add("healShieldPower", pctMatch(/체력 회복 및 보호막 효과\s*(\d+)%/));
      break;
    case "DA_ProtectorsVow": {
      const m = desc.match(/전투 시작: 마나\s*(\d+)/);
      if (m) add("startMana", Number(m[1]));
      break;
    }
    case "DA_BlueBuff": {
      const m = desc.match(/전투 시작: 마나\s*(\d+)/);
      if (m) add("startMana", Number(m[1]));
      break;
    }
    case "DA_JeweledGauntlet":
    case "DA_InfinityEdge":
      out.precision = true;
      break;
    case "DA_TacticiansCrown":
    case "DA_TacticiansCape":
    case "DA_TacticiansShield":
      out.teamSize = 1;
      break;
    default:
      break;
  }
  return out;
}
var ITEM_COLORS = {
  DA_Component_BFSword: "#f2be49",
  DA_Component_RecurveBow: "#f5d96b",
  DA_Component_NeedlesslyLargeRod: "#62c4ff",
  DA_Component_ChainVest: "#a9bccc",
  DA_Component_GiantsBelt: "#e0725f",
  DA_Component_TearOfTheGoddess: "#4cd2ff",
  DA_Component_NegatronCloak: "#9de0b8",
  DA_Component_SparringGloves: "#f287c6",
  DA_Component_Spatula: "#ffce52",
  DA_Component_FryingPan: "#f09e52"
};
var LIVE_ITEM_STATS = {
  DA_AdaptiveHelm: "%i:scaleMR% +20 %i:TFTManaRegen% +3",
  DA_JeweledGauntlet: "%i:scaleAP% +35% %i:scaleCrit% +35%",
  DA_Component_BFSword: "%i:scaleAD% +10%",
  DA_Bloodthirster: "%i:scaleAD% +15% %i:scaleAP% +15% %i:scaleMR% +20 %i:scaleSV% +20%",
  DA_BlueBuff: "%i:scaleAD% +15% %i:scaleAP% +15% %i:TFTManaRegen% +6",
  DA_BrambleVest: "%i:scaleArmor% +50",
  DA_Component_ChainVest: "%i:scaleArmor% +20",
  DA_Crownguard: "%i:scaleHealth% +150 %i:scaleAP% +10% %i:scaleArmor% +20",
  DA_DragonsClaw: "%i:scaleMR% +60",
  DA_Evenshroud: "%i:scaleMR% +20 %i:scaleHealth% +250",
  DA_ProtectorsVow: "%i:scaleArmor% +25 %i:scaleMR% +25 %i:TFTManaRegen% +1",
  DA_Component_GiantsBelt: "%i:scaleHealth% +150",
  DA_GiantSlayer: "%i:scaleAD% +15% %i:scaleAP% +15% %i:scaleAS% +15% %i:scaleDA% +15%",
  DA_StrikersFlail: "%i:scaleHealth% +150 %i:scaleAS% +10% %i:scaleCrit% +20% %i:scaleDA% +10%",
  DA_EdgeOfNight: "%i:scaleAD% +10% %i:scaleAP% +10% %i:scaleArmor% +20 %i:scaleAS% +15%",
  DA_GuinsoosRageblade: "%i:scaleAP% +10% %i:scaleAS% +10%",
  DA_HandOfJustice: "%i:scaleCrit% +20% %i:TFTManaRegen% +1",
  DA_HextechGunblade: "%i:scaleAD% +20% %i:scaleAP% +20% %i:scaleSV% +15% %i:TFTManaRegen% +1",
  DA_InfinityEdge: "%i:scaleAD% +35% %i:scaleCrit% +35%",
  DA_IonicSpark: "%i:scaleHealth% +350 %i:scaleAP% +15% %i:scaleMR% +35",
  DA_GargoyleStoneplate: "%i:scaleHealth% +100 %i:scaleArmor% +25 %i:scaleMR% +25",
  DA_LastWhisper: "%i:scaleAD% +15% %i:scaleAS% +20% %i:scaleCrit% +20%",
  DA_Deathblade: "%i:scaleAD% +60%",
  DA_ArchangelsStaff: "%i:scaleAP% +30% %i:TFTManaRegen% +1",
  DA_Morellonomicon: "%i:scaleHealth% +150 %i:scaleAP% +20% %i:TFTManaRegen% +1",
  DA_NashorsTooth: "%i:scaleHealth% +150 %i:scaleAP% +15% %i:scaleAS% +15% %i:scaleCrit% +20%",
  DA_Component_NeedlesslyLargeRod: "%i:scaleAP% +10%",
  DA_Component_NegatronCloak: "%i:scaleMR% +20",
  DA_Quicksilver: "%i:scaleMR% +20 %i:scaleAS% +15% %i:scaleCrit% +20%",
  DA_RabadonsDeathcap: "%i:scaleAP% +60%",
  DA_Component_RecurveBow: "%i:scaleAS% +10%",
  DA_RedBuff: "%i:scaleAS% +45% %i:scaleDA% +3%",
  DA_SpiritVisage: "%i:scaleHealth% +300 %i:scaleDR% +10% %i:TFTManaRegen% +2",
  DA_KrakensFury: "%i:scaleAD% +10% %i:scaleMR% +20 %i:scaleAS% +10%",
  DA_Component_SparringGloves: "%i:scaleCrit% +20%",
  DA_SpearOfShojin: "%i:scaleAD% +18% %i:scaleAP% +18% %i:TFTManaRegen% +1",
  DA_SteadfastHeart: "%i:scaleArmor% +20 %i:scaleCrit% +20%",
  DA_SteraksGage: "%i:scaleHealth% +300 %i:scaleAD% +45%",
  DA_SunfireCape: "%i:scaleHealth% +150 %i:scaleArmor% +20",
  DA_Component_TearOfTheGoddess: "%i:TFTManaRegen% +1",
  DA_ThiefsGloves: "%i:scaleHealth% +150 %i:scaleCrit% +20%",
  DA_TitansResolve: "%i:scaleArmor% +20 %i:scaleAS% +10%",
  DA_VoidStaff: "%i:scaleAP% +35% %i:scaleAS% +15% %i:TFTManaRegen% +1",
  DA_WarmogsArmor: "%i:scaleHealth% +550",
  DA_Arcanist19_Emblem: "%i:scaleAP% +25%",
  DA_Oceansong19_Emblem: "%i:scaleHealth% +250 %i:TFTManaRegen% +2",
  DA_Bodyguard19_Emblem: "%i:scaleArmor% +30 %i:scaleMR% +30",
  DA_Virtuosos19_Emblem: "%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAS% +20%",
  DA_Frontman19_Emblem: "%i:scaleHealth% +200",
  DA_Heartsteel19_Emblem: "%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAD% +15% %i:scaleAP% +15%",
  DA_Hitmaker19_Emblem: "%i:scaleAD% +25%",
  DA_IllBeats19_Emblem: "%i:scaleHealth% +300 %i:scaleAS% +20%",
  DA_IonicSpark19_Emblem: "%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAS% +20%",
  DA_KDA19_Emblem: "%i:scaleHealth% +100 %i:scaleAD% +10% %i:scaleAP% +10%",
  DA_Pentakill19_Emblem: "%i:scaleHealth% +250 %i:scaleAD% +15% %i:scaleAP% +15%",
  TFT_Emblem_CHANGEME: "%i:scaleHealth% +150 %i:TFTManaRegen% +1",
  DA_Renegade19_Emblem: "%i:scaleCrit% +20%",
  DA_DemonVision19_Emblem: "%i:scaleHealth% +250 %i:scaleAS% +15% %i:scaleCrit% +20%",
  DA_Mosher19_Emblem: "%i:scaleArmor% +20 %i:scaleMR% +20 %i:scaleAS% +15%",
  DA_Swiftstriker19_Emblem: "%i:scaleAS% +20%",
  DA_Choreographer19_Emblem: "%i:scaleHealth% +200 %i:TFTManaRegen% +1",
  DA_Jazz19_Emblem: "%i:scaleHealth% +100 %i:scaleAS% +10%",
  DA_Manager19_Emblem: "%i:scaleHealth% +250 %i:TFTManaRegen% +2",
  DA_TrueDamage19_Emblem: "%i:scaleHealth% +150 %i:scaleAD% +10% %i:scaleAP% +10%",
  DA_GlitterBomb19_Emblem: "%i:scaleHealth% +250 %i:scaleAS% +20%",
  DA_Juggernaut19_Emblem: "%i:scaleHealth% +250"
};
var ITEM_TEXT_STATS = {
  DA_BlueBuff: { startMana: 10 },
  DA_ProtectorsVow: { startMana: 20 }
};
var ITEMS = {};
for (const raw of RAW_ITEMS) {
  const text = parseItemStats(raw);
  const live = LIVE_ITEM_STATS[raw.apiName];
  const parsed = live ? {
    ...parseFromDesc(live),
    ...text.hpPct ? { hpPct: text.hpPct } : {},
    ...text.healShieldPower ? { healShieldPower: text.healShieldPower } : {},
    ...text.precision ? { precision: true } : {},
    ...ITEM_TEXT_STATS[raw.apiName]
  } : text;
  const statLine = live ? describeItemStatLine(parsed) : "";
  const comp = raw.composition.length === 2 ? [raw.composition[0], raw.composition[1]] : void 0;
  const fullDesc = raw.desc.replace(/증가\?/g, "\uC99D\uAC00").replace(/\n+/g, " / ").replace(/\s+/g, " ").trim();
  ITEMS[raw.apiName] = {
    id: raw.apiName,
    name: raw.name,
    shortStat: statLine && !raw.isComponent ? `${statLine} / ${fullDesc}` : fullDesc,
    desc: fullDesc,
    iconUrl: proxiedImgUrl(DDRAGON_TFT_ITEM_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    color: ITEM_COLORS[raw.apiName] ?? (raw.isEmblem ? "#d98cff" : raw.isComponent ? "#9ec0db" : "#f0c456"),
    isComponent: raw.isComponent,
    isEmblem: raw.isEmblem,
    recipe: comp,
    grantedTrait: raw.grantedTrait,
    ...parsed
  };
}
function parseFromDesc(fromDesc) {
  const out = {};
  const num = (re) => {
    let total = 0;
    for (const m of fromDesc.matchAll(re)) total += Number(m[1]);
    return total;
  };
  const hp = num(/%i:scaleHealth%\s*\+(\d+)/g);
  if (hp) out.hp = hp;
  const ad = num(/%i:scaleAD%\s*\+(\d+)%/g);
  if (ad) out.adPct = ad / 100;
  const ap = num(/%i:scaleAP%\s*\+(\d+)%/g);
  if (ap) out.apPct = ap / 100;
  const as = num(/%i:scaleAS%\s*\+(\d+)%/g);
  if (as) out.attackSpeed = as / 100;
  const armor = num(/%i:scaleArmor%\s*\+(\d+)/g);
  if (armor) out.armor = armor;
  const mr = num(/%i:scaleMR%\s*\+(\d+)/g);
  if (mr) out.mr = mr;
  const crit = num(/%i:scaleCrit%\s*\+(\d+)%/g);
  if (crit) out.critChance = crit / 100;
  const regen = num(/%i:TFTManaRegen%\s*\+(\d+)/g);
  if (regen) out.manaRegen = regen;
  const sv = num(/%i:scaleSV%\s*\+(\d+)%/g);
  if (sv) out.lifesteal = sv / 100;
  const da = num(/%i:scaleDA%\s*\+(\d+)%/g);
  if (da) out.dmgAmp = da / 100;
  const dr = num(/%i:scaleDR%\s*\+(\d+)%/g);
  if (dr) out.durability = dr / 100;
  return out;
}
function describeItemStatLine(it) {
  const parts = [];
  const pct = (n) => `${Math.round(n * 100)}%`;
  if (it.hp) parts.push(`\uCCB4\uB825 +${it.hp}`);
  if (it.adPct) parts.push(`\uACF5\uACA9\uB825 +${pct(it.adPct)}`);
  if (it.apPct) parts.push(`\uC8FC\uBB38\uB825 +${pct(it.apPct)}`);
  if (it.attackSpeed) parts.push(`\uACF5\uACA9 \uC18D\uB3C4 +${pct(it.attackSpeed)}`);
  if (it.armor) parts.push(`\uBC29\uC5B4\uB825 +${it.armor}`);
  if (it.mr) parts.push(`\uB9C8\uBC95 \uC800\uD56D\uB825 +${it.mr}`);
  if (it.critChance) parts.push(`\uCE58\uBA85\uD0C0 \uD655\uB960 +${pct(it.critChance)}`);
  if (it.manaRegen) parts.push(`\uB9C8\uB098 \uC7AC\uC0DD +${it.manaRegen}`);
  if (it.lifesteal) parts.push(`\uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 +${pct(it.lifesteal)}`);
  if (it.dmgAmp) parts.push(`\uD53C\uD574 \uC99D\uD3ED +${pct(it.dmgAmp)}`);
  if (it.durability) parts.push(`\uB0B4\uAD6C\uB825 +${pct(it.durability)}`);
  return parts.join(" \xB7 ");
}
var EXTRA_ITEMS = SET19_EXTRA_ITEMS;
var BASE_ITEM_LIST = Object.values(ITEMS);
for (const raw of EXTRA_ITEMS) {
  if (raw.apiName === "DA_Reforger") continue;
  if (ITEMS[raw.apiName]) continue;
  const stats = parseFromDesc(raw.fromDesc ?? "");
  const kind = raw.kind;
  const isConsumable = kind === "consumable" || kind === "scissor";
  const fullDesc = raw.desc.replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  const statLine = describeItemStatLine(stats);
  let baseItemId;
  if (kind === "radiant") {
    const baseName = raw.name.replace(/^찬란한\s+/, "");
    baseItemId = BASE_ITEM_LIST.find((b) => b.name === baseName)?.id;
  }
  const color = kind === "radiant" ? "#ffe08a" : kind === "artifact" ? "#ff9e5e" : kind === "support" ? "#7fe0c8" : kind === "unique" ? "#c9a7ff" : "#8bd4ff";
  ITEMS[raw.apiName] = {
    id: raw.apiName,
    name: raw.name,
    shortStat: fullDesc ? statLine ? `${statLine} / ${fullDesc}` : fullDesc : statLine,
    desc: fullDesc,
    fromDesc: raw.fromDesc,
    iconUrl: proxiedImgUrl(DDRAGON_TFT_ITEM_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    color,
    isComponent: false,
    isEmblem: false,
    isConsumable,
    isRadiant: kind === "radiant",
    isArtifact: kind === "artifact",
    isSupport: kind === "support",
    isUnique: kind === "unique",
    baseItemId,
    ...stats
  };
}
var ITEM_RECIPES = { ...SET19_RAW.recipes };
var COMPONENT_ITEM_IDS = RAW_ITEMS.filter((i) => i.isComponent && !/Spatula|FryingPan/.test(i.apiName)).map((i) => i.apiName);
var ALL_COMPONENT_ITEM_IDS = RAW_ITEMS.filter((i) => i.isComponent).map((i) => i.apiName);
var COMPLETED_ITEM_IDS = RAW_ITEMS.filter((i) => !i.isComponent && !i.isEmblem && !/Tactician/i.test(i.apiName)).map((i) => i.apiName);
var EMBLEM_ITEM_IDS = RAW_ITEMS.filter((i) => i.isEmblem).map((i) => i.apiName);
var ARTIFACT_ITEM_IDS = Object.values(ITEMS).filter((i) => i.isArtifact).map((i) => i.id);
var RADIANT_ITEM_IDS = Object.values(ITEMS).filter((i) => i.isRadiant).map((i) => i.id);
var SUPPORT_ITEM_IDS = Object.values(ITEMS).filter((i) => i.isSupport).map((i) => i.id);
var RADIANT_BY_BASE = {};
for (const id of RADIANT_ITEM_IDS) {
  const base = ITEMS[id]?.baseItemId;
  if (base) RADIANT_BY_BASE[base] = id;
}
var ARTIFACT_ANVIL_POOL = ARTIFACT_ITEM_IDS.filter((id) => ITEMS[id]);
var GOLD_ARTIFACT_POOL = [
  "DA_Artifact_GamblersBlade",
  "DA_Artifact_GoldCollector",
  "DA_Artifact_MogulsMail"
].filter((id) => ITEMS[id]);
var BEAST_SCROLL_ID = "DA_Heavenscale19_DangerousItem";
var PRAYER_SCROLL_ID = "DA_Heavenscale19_HeavenlyPrayer";
var MAGNETIC_REMOVER_ID = "DA_Consumable_MagneticRemover";
var REFORGER_ID = "DA_Consumable_Reforger";
var LESSER_DUPLICATOR_ID = "DA_Consumable_LesserDuplicator";
var CHAMPION_DUPLICATOR_ID = "DA_Consumable_ChampionDuplicator";
var MAGNETIC_REMOVER_ICON_URL = "https://raw.communitydragon.org/latest/game/assets/maps/particles/tft/item_icons/consumables/tft_item_consumable_itemremover.png";
var TRAIT_ITEM_ICONS = "https://cdn.lolchess.gg/upload/images/items/";
var CONSUMABLE_DEFS = [
  { id: "DA_Heartsteel19_Selector1", name: "\uCD5C\uC560 \uC120\uD0DD\uAE30 #1", desc: "HEARTSTEEL \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uD574\uB2F9 \uCC54\uD53C\uC5B8\uC774 \uCD5C\uC560\uAC00 \uB418\uACE0 \uC2A4\uD0AC\uC774 \uAC15\uD654\uB429\uB2C8\uB2E4.", color: "#ff5f87", iconEnv: `${TRAIT_ITEM_ICONS}Heartsteel19Selector1_1795599399-T_Heartsteel19_Selector1.jpg` },
  { id: "DA_Heartsteel19_Selector2", name: "\uCD5C\uC560 \uC120\uD0DD\uAE30 #2", desc: "\uB2E4\uB978 HEARTSTEEL \uBA64\uBC84\uC5D0\uAC8C \uC0AC\uC6A9\uD574 \uC2A4\uD0AC\uC744 \uAC15\uD654\uD558\uC138\uC694.", color: "#ff9ab4", iconEnv: `${TRAIT_ITEM_ICONS}Heartsteel19Selector2_1795599407-T_Heartsteel19_Selector2.jpg` },
  { id: "DA_IonicSpark19_SmallADConsumable", name: "\uB300\uB2F4\uD55C \uC8FC\uC220", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uACF5\uACA9\uB825\uC744 15% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#ff8a4a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallADConsumable_1794996053-T_IonicSpark19_Critem_Large.jpg` },
  { id: "DA_IonicSpark19_SmallAPConsumable", name: "\uC5F4\uC815\uC758 \uC8FC\uC220", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uC8FC\uBB38\uB825\uC744 15% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#b98bff", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallAPConsumable_1794996312-T_IonicSpark19_APItem_Large.jpg` },
  { id: "DA_IonicSpark19_SmallASConsumable", name: "\uD65C\uAE30\uCC2C \uC8FC\uC220", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uACF5\uACA9 \uC18D\uB3C4\uB97C 12% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#ffd34a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallASConsumable_1794996039-T_IonicSpark19_ASItem_Large.jpg` },
  { id: "DA_IonicSpark19_SmallCritConsumable", name: "\uD589\uC6B4\uC758 \uC8FC\uC220", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uCE58\uBA85\uD0C0 \uD655\uB960\uC744 10% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#ff7a7a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallCritConsumable_1794996266-T_IonicSpark19_Critem_Large.jpg` },
  { id: "DA_IonicSpark19_SmallHPConsumable", name: "\uD658\uD76C\uC758 \uC8FC\uC220", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uCD5C\uB300 \uCCB4\uB825\uC744 15% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#7be08a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19SmallHPConsumable_1794996171-T_IonicSpark19_HPItemIcon_Large.jpg` },
  { id: "DA_IonicSpark19_LargeAPConsumable", name: "\uB300\uADDC\uBAA8 \uB9C8\uBC95 \uBBF9\uC2A4", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uC8FC\uBB38\uB825\uC744 50% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#b98bff", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeAPConsumable_1794996208-T_IonicSpark19_APItem_Large.jpg` },
  { id: "DA_IonicSpark19_LargeASConsumable", name: "\uB300\uD615 \uC0C1\uC5B4 \uCE69", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uACF5\uACA9 \uC18D\uB3C4\uB97C 50% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#ffd34a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeASConsumable_1794996247-T_IonicSpark19_ASItem_Large.jpg` },
  { id: "DA_IonicSpark19_LargeCritConsumable", name: "\uB300\uD615 \uB0E5\uB3CC\uB3CC \uAC00\uBC29", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uCE58\uBA85\uD0C0 \uD655\uB960\uC744 50% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#ff7a7a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeCritConsumable_1794996218-T_IonicSpark19_Critem_Large.jpg` },
  { id: "DA_IonicSpark19_LargeHPConsumable", name: "\uD06C\uAC8C \uCC44 \uC36C \uC140\uB7EC\uB9AC", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uCD5C\uB300 \uCCB4\uB825\uC744 50% \uBD80\uC5EC\uD569\uB2C8\uB2E4.", color: "#7be08a", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LargeHPConsumable_1794996235-T_IonicSpark19_HPItemIcon_Large.jpg` },
  { id: "DA_IonicSpark19_LesserEncore", name: "\uC791\uC740 \uC559\uCF54\uB974", desc: "3\uB2E8\uACC4 \uC774\uD558 Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uB300\uAE30\uC11D\uC5D0 \uB3D9\uC77C\uD55C 1\uC131 \uCC54\uD53C\uC5B8\uC744 \uC0DD\uC131\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", color: "#ff9ad8", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19LesserEncore_1794996460-T_IonicSpark19_LesserEncore.jpg` },
  { id: "DA_IonicSpark19_GreaterEncore", name: "\uC559\uCF54\uB974", desc: "Ionic Spark \uCC54\uD53C\uC5B8\uC5D0\uAC8C \uC0AC\uC6A9\uD558\uBA74 \uB300\uAE30\uC11D\uC5D0 \uB3D9\uC77C\uD55C 1\uC131 \uCC54\uD53C\uC5B8\uC744 \uC0DD\uC131\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.", color: "#ff9ad8", iconEnv: `${TRAIT_ITEM_ICONS}IonicSpark19GreaterEncore_1794996025-T_IonicSpark19_GreaterEncore.jpg` },
  {
    id: MAGNETIC_REMOVER_ID,
    name: "\uC790\uC11D \uC81C\uAC70\uAE30",
    desc: "\uCC54\uD53C\uC5B8\uC758 \uBAA8\uB4E0 \uC544\uC774\uD15C\uC744 \uC81C\uAC70\uD569\uB2C8\uB2E4 (\uC804\uD22C \uC911 \uC7A5\uCC29 \uCC54\uD53C\uC5B8 \uBD88\uAC00)",
    color: "#ff5a6e",
    iconEnv: MAGNETIC_REMOVER_ICON_URL
  },
  {
    id: REFORGER_ID,
    name: "\uC7AC\uC870\uD569\uAE30",
    desc: "\uC544\uC774\uD15C \uB300\uAE30\uCE78\uC758 \uBAA8\uB4E0 \uC544\uC774\uD15C\uC744 \uAC19\uC740 \uB4F1\uAE09\uC758 \uB2E4\uB978 \uC544\uC774\uD15C\uC73C\uB85C \uC7AC\uC870\uD569\uD569\uB2C8\uB2E4.",
    color: "#7fd7ff"
  },
  {
    id: LESSER_DUPLICATOR_ID,
    name: "\uD558\uAE09 \uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30",
    desc: "3\uCF54\uC2A4\uD2B8 \uC774\uD558 \uCC54\uD53C\uC5B8 1\uBA85\uC758 1\uC131 \uBCF5\uC0AC\uBCF8\uC744 \uB300\uAE30\uC11D\uC5D0 \uC0DD\uC131\uD569\uB2C8\uB2E4.",
    color: "#9be7a8"
  },
  {
    id: CHAMPION_DUPLICATOR_ID,
    name: "\uCC54\uD53C\uC5B8 \uBCF5\uC81C\uAE30",
    desc: "\uCC54\uD53C\uC5B8 1\uBA85\uC758 1\uC131 \uBCF5\uC0AC\uBCF8\uC744 \uB300\uAE30\uC11D\uC5D0 \uC0DD\uC131\uD569\uB2C8\uB2E4.",
    color: "#ffd773"
  }
];
for (const def of CONSUMABLE_DEFS) {
  ITEMS[def.id] = {
    id: def.id,
    name: def.name,
    shortStat: def.desc,
    desc: def.desc,
    iconUrl: def.iconEnv ? proxiedImgUrl(def.iconEnv) : void 0,
    color: def.color,
    isComponent: false,
    isConsumable: true
  };
}
ITEMS[BEAST_SCROLL_ID] = {
  id: BEAST_SCROLL_ID,
  name: "\uC57C\uC218\uC758 \uB450\uB8E8\uB9C8\uB9AC",
  shortStat: "\uACF5\uACA9\uB825 +20% \xB7 \uC8FC\uBB38\uB825 +20% \xB7 \uBAA8\uB4E0 \uD53C\uD574 \uD761\uD608 +15% \xB7 \uB9C8\uB098 \uC7AC\uC0DD +3",
  desc: "\uC989\uC2DC \uD50C\uB808\uC774\uC5B4 \uCCB4\uB825\uC758 20%\uC5D0 \uD574\uB2F9\uD558\uB294 \uACBD\uD5D8\uCE58\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. \uBAA8\uB4E0 \uB178\uB798\uB97C \uC0BC\uD0A4\uB294 \uC57C\uC218\uAC00 \uAC8C\uC784\uC774 \uB05D\uB0A0 \uB54C\uAE4C\uC9C0 \uC804\uC7A5\uC5D0 \uADF8\uB9BC\uC790\uB97C \uB4DC\uB9AC\uC6C1\uB2C8\uB2E4. \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0\uC11C 2\uBC88 \uC5F0\uC18D \uD328\uBC30\uD558\uBA74 \uC57C\uC218\uAC00 \uB2F9\uC2E0\uC744 \uC9D1\uC5B4\uC0BC\uD0B5\uB2C8\uB2E4! \uD50C\uB808\uC774\uC5B4 \uB300\uC0C1 \uC804\uD22C\uC5D0\uC11C \uC2B9\uB9AC\uD558\uBA74 4\uC758 \uACBD\uD5D8\uCE58\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. 10\uB808\uBCA8\uC5D0\uC11C\uB294 200\uC758 \uACBD\uD5D8\uCE58\uB97C \uC5BB\uC2B5\uB2C8\uB2E4. 999\uC758 \uACBD\uD5D8\uCE58\uB97C \uD68D\uB4DD\uD574 11\uB808\uBCA8\uC744 \uB2EC\uC131\uD558\uBA74 \uC57C\uC218\uB97C \uACC4\uBABD\uD558\uACE0 \uCC9C\uC0C1\uC758 \uD798\uC744 \uC5BB\uC2B5\uB2C8\uB2E4. \uACE0\uD48D \uCC54\uD53C\uC5B8\uB9CC \uC7A5\uCC29\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
  iconUrl: proxiedImgUrl(`${TRAIT_ITEM_ICONS}Heavenscale19DangerousItem_1794996450-T_Guofeng19_BeastScroll_ItemIcon.jpg`),
  color: "#c2453a",
  isComponent: false,
  isUnique: true,
  adPct: 0.2,
  apPct: 0.2,
  lifesteal: 0.15,
  manaRegen: 3
};
ITEMS[PRAYER_SCROLL_ID] = {
  id: PRAYER_SCROLL_ID,
  name: "\uCC9C\uC0C1\uC758 \uAE30\uB3C4 \uB450\uB8E8\uB9C8\uB9AC",
  shortStat: "\uB9E4 \uB77C\uC6B4\uB4DC \uBB34\uC791\uC704 \uCD94\uCC9C \uC544\uC774\uD15C 1\uAC1C \uC7A5\uCC29",
  desc: "\uB9E4 \uB77C\uC6B4\uB4DC: \uBB34\uC791\uC704 \uCD94\uCC9C \uC544\uC774\uD15C 1\uAC1C \uC7A5\uCC29. \uACE0\uD48D \uCC54\uD53C\uC5B8\uB9CC \uC7A5\uCC29\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4.",
  iconUrl: proxiedImgUrl(`${TRAIT_ITEM_ICONS}Heavenscale19HeavenlyPrayer_1794996434-T_Guofeng19_HeavenlyScroll_ItemIcon.jpg`),
  color: "#9de09a",
  isComponent: false,
  isUnique: true
};
var CONSUMABLE_ITEM_IDS = [
  ...CONSUMABLE_DEFS.map((d) => d.id),
  ...EXTRA_ITEMS.filter((d) => d.kind === "consumable" || d.kind === "scissor").map((d) => d.apiName)
].filter((id, idx, arr) => ITEMS[id] && arr.indexOf(id) === idx);
function escapeRegExpLocal(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
var AUGMENT_ITEM_NAMES = Object.values(ITEMS).filter((i) => i.name.length >= 2).sort((a, b) => b.name.length - a.name.length);
function parseAugmentEffects(raw) {
  const desc = raw.desc.replace(/\n+/g, " ").replace(/\s+/g, " ").trim();
  const id = raw.apiName;
  const eff = {};
  const grantItems = /* @__PURE__ */ new Map();
  const grantChamps = [];
  const grantStars = {};
  const isRecurringBefore = (idx) => {
    const before = desc.slice(Math.max(0, idx - 42), idx);
    if (/즉시 및|즉시\s/.test(before)) {
      if (/즉시 및/.test(before) && !/라운드마다/.test(before)) return false;
      if (/즉시 및 게임이 끝날 때까지 라운드마다/.test(before)) return false;
    }
    return /(?:매|각|다음\s*\d+번의)\s*(?:스테이지|라운드)\s*(?:시작|마다)|라운드마다|전투\s*\d+\s*(?:회|번)\s*(?:후|마다)/.test(before);
  };
  for (const m of desc.matchAll(/획득/g)) {
    const idx = m.index ?? 0;
    if (isRecurringBefore(idx)) continue;
    const chunkStart = Math.max(desc.replace(/B\.F\./g, "BxFx").lastIndexOf(".", idx), desc.lastIndexOf("/", idx), desc.lastIndexOf("  ", idx));
    let work = desc.slice(chunkStart + 1, idx);
    if (!work || work.length > 140) continue;
    if (/무작위/.test(work) && /(?:완성 아이템|조합 아이템|상징|챔피언|유물|아이템)\s*\d*/.test(work)) {
    }
    for (const item of AUGMENT_ITEM_NAMES) {
      if (!work.includes(item.name)) continue;
      const re = new RegExp(`${escapeRegExpLocal(item.name)}\\s*(?:(\\d+)\\s*\uAC1C)?`);
      const mm = work.match(re);
      if (!mm) continue;
      let count = 1;
      if (mm[1]) {
        const n = Number(mm[1]);
        if (Number.isFinite(n) && n > 0) count = n;
      }
      grantItems.set(item.id, (grantItems.get(item.id) ?? 0) + Math.min(10, count));
      work = work.replace(re, " ");
    }
    const named = (text) => Object.values(CHAMPIONS).find((c) => !c.isPvE && (c.name === text || text === "\uB808\uB098\uD0C0" && c.id === "DA_RenataGlasc19"))?.id;
    for (const token of work.split(/[,·]/)) {
      const clean = token.replace(/\s*(?:을|를|과|와)\s*$/, "").trim();
      for (const part of named(clean) ? [clean] : clean.split(/[와과]\s+/)) {
        const m2 = part.trim().match(/^(2성\s*)?(.+?)(?:\s*(\d)\s*명)?$/);
        const champId = m2 && named(m2[2]);
        if (!champId || grantChamps.includes(champId)) continue;
        for (let i = 0; i < Number(m2[3] ?? 1); i++) grantChamps.push(champId);
        if (m2[1]) grantStars[champId] = 2;
      }
    }
  }
  let gold = 0;
  for (const m of desc.matchAll(/(\d+)\s*골드/g)) {
    const idx = m.index ?? 0;
    if (isRecurringBefore(idx)) continue;
    const after = desc.slice(idx + m[0].length, idx + m[0].length + 12);
    if (/^(?:마다|당|를\s*모은|를\s*보유|를\s*획득할|가\s*필요|의\s*가치)/.test(after)) continue;
    const before = desc.slice(Math.max(0, idx - 14), idx);
    if (/(?:최대\s*이자|이자로|초과|모은\s*상태|보유\s*골드|최대)\s*$/.test(before)) continue;
    gold += Number(m[1]);
  }
  if (gold > 0) eff.gold = Math.min(60, gold);
  if (id === "DA_LevelUp") eff.xp = 8;
  const xpMatch = desc.match(/(\d+)\s*경험치|경험치(?:를)?\s*(\d+)/);
  if (xpMatch && !isRecurringBefore(xpMatch.index ?? 0)) {
    const n = Number(xpMatch[1] ?? xpMatch[2]);
    if (Number.isFinite(n) && n > 0) eff.xp = (eff.xp ?? 0) + Math.min(40, n);
  }
  let freeRolls = 0;
  for (const m of desc.matchAll(/(?:무료 상점 새로고침|무료 새로고침|새로고침)\s*(?:을|를)?\s*(\d+)\s*회/g)) {
    const idx = m.index ?? 0;
    if (isRecurringBefore(idx)) continue;
    const before = desc.slice(Math.max(0, idx - 30), idx);
    if (/(?:도달하면|레벨\s*업하면|레벨\s*업할\s*때마다|승리\s*(?:후|시)|패배\s*(?:후|시)|전투\s*종료\s*시|매\s*라운드|라운드마다)\s*$/.test(before)) continue;
    freeRolls += Number(m[1]);
  }
  if (freeRolls > 0) eff.freeRolls = Math.min(20, freeRolls);
  const php = desc.match(/플레이어 체력(?:을|이)?\s*\+?(\d+)/);
  if (php) eff.playerHp = Math.min(100, Number(php[1]));
  let completed = 0;
  for (const m of desc.matchAll(/완성 아이템\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    completed += Number(m[1]);
  }
  completed += (desc.match(/완성 아이템 모루/g) ?? []).length;
  for (const m of desc.matchAll(/행운의 아이템 상자/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    const before = desc.slice(Math.max(0, (m.index ?? 0) - 6), m.index ?? 0);
    if (/찬란한\s*$/.test(before)) continue;
    completed += 1;
  }
  if (completed > 0) eff.completedItems = Math.min(4, completed);
  let components = 0;
  for (const m of desc.matchAll(/(?:무작위\s*)?조합 아이템\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    components += Number(m[1]);
  }
  components += (desc.match(/조합 아이템 모루/g) ?? []).length;
  if (components > 0) eff.components = Math.min(8, components);
  const removerMatches = desc.match(/자석 제거기/g) ?? [];
  if (removerMatches.length > 0) eff.removers = Math.min(3, removerMatches.length);
  let randomEmblems = 0;
  for (const m of desc.matchAll(/무작위\s*(?:특성\s*)?상징\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    randomEmblems += Number(m[1]);
  }
  if (randomEmblems > 0) eff.randomEmblems = Math.min(4, randomEmblems);
  let radiantItems = 0;
  for (const m of desc.matchAll(/찬란한 아이템\s*(\d+)\s*개/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    radiantItems += Number(m[1]);
  }
  radiantItems += (desc.match(/찬란한 행운의 아이템 상자/g) ?? []).length;
  if (radiantItems > 0) eff.radiantItems = Math.min(5, radiantItems);
  if (/찬란한 아이템.*선택/.test(desc)) eff.radiantChoice = true;
  let artifacts = 0;
  for (const m of desc.matchAll(/무작위\s*유물 아이템(?:을|를)?\s*(\d+)?\s*개?/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    const after = desc.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 28);
    const before = desc.slice(Math.max(0, (m.index ?? 0) - 26), m.index ?? 0);
    if (/떨어지면|아래로|체력이\s*\d+\s*(?:아래|미만)/.test(before + after)) continue;
    artifacts += Number(m[1] ?? 1);
  }
  if (artifacts > 0) eff.artifacts = Math.min(3, artifacts);
  let artifactAnvils = 0;
  for (const m of desc.matchAll(/유물 모루\s*(\d+)?\s*개?/g)) {
    if (isRecurringBefore(m.index ?? 0)) continue;
    const before = desc.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
    if (/열면/.test(before)) continue;
    artifactAnvils += Number(m[1] ?? 1);
  }
  if (artifactAnvils > 0) eff.artifactAnvils = Math.min(3, artifactAnvils);
  if (/유물(?:\s*\d+\s*개\s*중\s*1개|\s*아이템\s*중\s*1개|\s*4개\s*중\s*1개)를?\s*선택/.test(desc)) {
    eff.artifactChoice = true;
  }
  const tons = desc.match(/체력을\s*(\d+),\s*공격력을\s*(\d+)%,\s*주문력을\s*(\d+)%,\s*방어력을\s*(\d+),\s*마법 저항력을\s*(\d+),\s*공격 속도를\s*(\d+)%,\s*마나를\s*(\d+)/);
  if (tons) {
    eff.hp = Number(tons[1]);
    eff.adPct = Number(tons[2]) / 100;
    eff.apPct = Number(tons[3]) / 100;
    eff.armor = Number(tons[4]);
    eff.asPct = Number(tons[6]) / 100;
    eff.startMana = Number(tons[7]);
  }
  const giant = desc.match(/아군의 크기가 커져 체력을\s*(\d+),\s*최대 체력을\s*(\d+)%/);
  if (giant) {
    eff.hp = Number(giant[1]);
    eff.hpPct = Number(giant[2]) / 100;
  }
  const lotus = desc.match(/아군이 치명타 확률\s*(\d+)%,\s*치명타 피해량\s*(\d+)%/);
  if (lotus) {
    eff.critChance = Number(lotus[1]) / 100;
    eff.critDamage = Number(lotus[2]) / 100;
  }
  if (/정밀/.test(desc) && /(?:얻습니다|획득)/.test(desc)) eff.precision = true;
  const omni = desc.match(/모든 피해 흡혈을?\s*(\d+)%/);
  if (omni) eff.lifesteal = Number(omni[1]) / 100;
  const excess = desc.match(/최대\s*(\d+)의 피해를 흡수하는 보호막/);
  if (excess) eff.excessHealShield = Number(excess[1]);
  const trueDmg = desc.match(/(?:고정 피해|실제 피해)(?:를|가)?\s*\+?(\d+)%/);
  if (trueDmg) eff.trueDmgBonus = Number(trueDmg[1]) / 100;
  const teamSize = desc.match(/최대 팀 규모(?:가)?\s*\+?(\d+)/);
  if (teamSize) eff.teamSize = Number(teamSize[1]);
  if (/^DA_GoldenGamble/.test(id)) {
    eff.completedItems = void 0;
    eff.radiantItems = void 0;
    eff.gamble = true;
  }
  if (/^DA_LivingForge/.test(id)) {
    eff.artifactAnvils = 1;
  }
  if (id === "DA_ForgedInStrength") {
    eff.artifacts = 1;
    eff.completedItems = void 0;
    eff.components = void 0;
  }
  if (/^DA_NestingAnvils/.test(id)) {
    eff.gold = void 0;
    eff.components = void 0;
    eff.artifactAnvils = 1;
  }
  if (id === "DA_CaretakersFavor") {
    eff.components = void 0;
  }
  if (id === "DA_WorldTour") {
    eff.completedItems = void 0;
  }
  if (id === "DA_ThreeFourTime") eff.freeRolls = 3;
  if (id === "DA_FourFourTime") eff.freeRolls = 4;
  if (id === "DA_CountingStars") eff.gold = 5;
  if (id === "DA_BirthdayPresent") eff.gold = void 0;
  if (id === "DA_CalculatedLoss") {
    eff.gold = void 0;
    eff.freeRolls = void 0;
  }
  if (id === "DA_TradeSector") eff.gold = 2;
  if (id === "DA_TradeSectorPlus") eff.gold = 8;
  if (id === "DA_BlindBox") eff.gold = -5;
  if (id === "DA_BlindBoxII") eff.gold = -8;
  if (id === "DA_HedgeFund") eff.gold = 22;
  if (id === "DA_BoosterPack" || id === "DA_BoosterPackPlus" || id === "DA_BoosterPackPlusPlus") eff.gold = void 0;
  if (id === "DA_HardBargain") eff.playerHp = void 0;
  if (id === "DA_ThreeStepsAhead") eff.components = void 0;
  if (id === "DA_FeelingLucky") eff.gold = 12;
  if (id === "DA_FeelingLuckyPlus") eff.gold = 18;
  if (id === "DA_GoodFOURtune") eff.gold = 16;
  if (grantItems.size > 0) {
    eff.grantItems = Array.from(grantItems.entries()).map(([itemId, count]) => ({ itemId, count }));
  }
  if (eff.gamble && eff.grantItems) {
    eff.grantItems = eff.grantItems.filter((g) => g.itemId !== "DA_RadiantLuckyItemChest" && g.itemId !== "DA_LuckyItemChest");
    if (eff.grantItems.length === 0) eff.grantItems = void 0;
  }
  if (grantChamps.length > 0 && !id.startsWith("DA_Augment19_Manager_StakeholderMeeting")) {
    eff.grantChamps = grantChamps;
    if (Object.keys(grantStars).length > 0) eff.grantStars = grantStars;
  }
  return eff;
}
var AUG_TIER_COLOR = {
  silver: "#b8c4d4",
  gold: "#f0c456",
  prismatic: "#6df5ef"
};
var PARSED_EFFECT_FIXES = {
  DA_Hustler: { gold: 3 },
  DA_19_AimHigh: { gold: 0 },
  DA_Kingslayer: { gold: 1 },
  DA_ComponentQuest: { gold: 1 },
  DA_IronAssets: { components: 0 },
  DA_Replication: { components: 0 },
  DA_WeStickTogether: { completedItems: 0 },
  DA_ExclusiveCustomization: { completedItems: 0 },
  DA_19_HeartsteelPrismaticTour: { completedItems: 0 },
  DA_19_IonicSparkPrismaticTour: { completedItems: 0 },
  DA_19_PentakillPrismaticTour: { completedItems: 0 },
  DA_LateGameSpecialist: { gold: 0 },
  DA_GoodForSomethingI: { gold: 0 },
  DA_Choreographer19_DanceParty: { gold: 0 },
  DA_BeltSmith1: { completedItems: 0, grantItems: [] },
  DA_BeltSmith2: { completedItems: 0, grantItems: [] },
  DA_Pilfer: { gold: 0, grantItems: [] },
  DA_ReunionShowI: { gold: 0 },
  DA_ReunionShowII: { gold: 0 },
  DA_SpeedyDoubleKill: { gold: 0 },
  DA_InfinityProtection: { grantItems: [] },
  DA_Swiftstriker19_DeathByAThousandCuts: { gold: 0, completedItems: 0 },
  DA_MaxBuild: { grantItems: [] },
  DA_BlindBoxPlus: { gold: -8 },
  DA_BlindBoxPlusPlus: { gold: -14 },
  DA_BlindBoxIIPlus: { gold: -12 },
  DA_Expedition: { gold: 0 },
  DA_ItsMeBaby: { gold: 0 },
  DA_Augment19_Manager_ManagementTrack: { gold: 0, grantItems: [{ itemId: "DA_Manager19_Emblem", count: 1 }] },
  DA_Augment19_Manager_ManagementTrackPlus: { gold: 0, grantItems: [{ itemId: "DA_Manager19_Emblem", count: 1 }] },
  DA_TrueDamage19_PainIntoPassion: { gold: 0 },
  DA_19_PyramidScheme: { gold: 0 },
  DA_BundleOShroomsGold: { xp: 0, freeRolls: 0 },
  DA_BundleOShroomsSilver: { xp: 0, freeRolls: 0 },
  DA_ComponentBuffet: { components: 1 },
  DA_SoloLeveling: { xp: 0, components: 0 },
  DA_Staffsmith: { completedItems: 0, grantItems: [] },
  DA_StaffSmith1: { completedItems: 0, grantItems: [] },
  DA_Swordsmith: { completedItems: 0, grantItems: [] },
  DA_SwordSmith1: { completedItems: 0, grantItems: [] },
  DA_TacticiansKitchen: { grantItems: [] },
  DA_WovenMagic: { components: 1 },
  DA_TimeSkip: { xp: 0 },
  DA_Pinata: { gold: 0, grantItems: [] },
  DA_ArmorStand: { grantItems: [] }
};
var PARSED_AUGMENTS = SET19_RAW.augments.map((raw) => {
  const tier = raw.tier === "prismatic" ? "prismatic" : raw.tier === "gold" ? "gold" : "silver";
  return {
    id: raw.apiName,
    name: raw.name,
    desc: (raw.apiName === "PrecisionandGrace" ? raw.desc.replace("?\uCD08", "4\uCD08").replace("?%", "30%") : raw.desc).replace(/최대: \?\//g, "\uCD5C\uB300: ").replace(/\n+/g, " ").trim(),
    iconUrl: proxiedImgUrl(DDRAGON_TFT_AUGMENT_IMAGES[raw.apiName.toLowerCase()] ?? raw.iconUrl),
    tier,
    category: raw.category,
    color: AUG_TIER_COLOR[tier],
    effects: parseAugmentEffects(raw)
  };
});
var AUGMENTS = PARSED_AUGMENTS.map(
  (a) => PARSED_EFFECT_FIXES[a.id] ? { ...a, effects: { ...a.effects, ...PARSED_EFFECT_FIXES[a.id] } } : a
);
var AI_NAMES = [
  {
    name: "\uD504\uB9AC\uC998 \uB9C8\uC5D0\uC2A4\uD2B8\uB85C",
    color: "#34d8cb",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_choncc_classic_tier1.png")
  },
  {
    name: "\uB9AC\uB864 \uC7A5\uC778 \uBD07",
    color: "#64d17a",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_balldragon_base_classic_tier1.png")
  },
  {
    name: "\uD669\uAE08 \uC774\uC790\uC655",
    color: "#f0c75e",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_sgcat_wizarddango_classic_tier1.png")
  },
  {
    name: "\uC2DC\uB108\uC9C0 \uB9C8\uC2A4\uD130",
    color: "#b855f0",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_classic_tier1.png")
  },
  {
    name: "3\uC131 \uC0AC\uB0E5\uAFBC",
    color: "#e06252",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_darkstar_tier1.png")
  },
  {
    name: "\uB124\uC628 \uC804\uB7B5\uAC00",
    color: "#5ca9ff",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_divine_tier1.png")
  },
  {
    name: "\uBB34\uB300 \uC9C0\uBC30\uC790",
    color: "#f28238",
    avatarUrl: proxiedImgUrl("https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_bellswayer_classic_tier1.png")
  }
];
var ROUND_SCHEDULE = [
  { stage: 1, round: 1, label: "1-1", type: "opening", durationSec: 18 },
  { stage: 1, round: 2, label: "1-2", type: "pve", pveName: "\uBBF8\uB2C8\uC5B8 \uBB34\uB9AC", durationSec: 5 },
  { stage: 1, round: 3, label: "1-3", type: "pve", pveName: "\uBBF8\uB2C8\uC5B8 \uC815\uCC30\uB300", durationSec: 15 },
  { stage: 1, round: 4, label: "1-4", type: "pve", pveName: "\uBBF8\uB2C8\uC5B8 \uC218\uD638\uB300", durationSec: 20 },
  { stage: 2, round: 1, label: "2-1", type: "pvp", augmentBefore: "prismatic", durationSec: 50 },
  { stage: 2, round: 2, label: "2-2", type: "pvp", durationSec: 30 },
  { stage: 2, round: 3, label: "2-3", type: "pvp", durationSec: 30 },
  { stage: 2, round: 4, label: "2-4", type: "carousel", durationSec: 20 },
  { stage: 2, round: 5, label: "2-5", type: "pvp", durationSec: 30 },
  { stage: 2, round: 6, label: "2-6", type: "pvp", durationSec: 30 },
  { stage: 2, round: 7, label: "2-7", type: "pve", pveName: "\uB3CC\uAC70\uBD81", durationSec: 30 },
  { stage: 3, round: 1, label: "3-1", type: "pvp", durationSec: 30 },
  { stage: 3, round: 2, label: "3-2", type: "pvp", augmentBefore: "prismatic", durationSec: 50 },
  { stage: 3, round: 3, label: "3-3", type: "pvp", durationSec: 30 },
  { stage: 3, round: 4, label: "3-4", type: "carousel", durationSec: 20 },
  { stage: 3, round: 5, label: "3-5", type: "pvp", durationSec: 30 },
  { stage: 3, round: 6, label: "3-6", type: "pvp", durationSec: 30 },
  { stage: 3, round: 7, label: "3-7", type: "pve", pveName: "\uC5B4\uC2A4\uB984 \uB291\uB300", durationSec: 30 },
  { stage: 4, round: 1, label: "4-1", type: "pvp", durationSec: 30 },
  { stage: 4, round: 2, label: "4-2", type: "pvp", augmentBefore: "prismatic", durationSec: 50 },
  { stage: 4, round: 3, label: "4-3", type: "pvp", durationSec: 30 },
  { stage: 4, round: 4, label: "4-4", type: "carousel", durationSec: 20 },
  { stage: 4, round: 5, label: "4-5", type: "pvp", durationSec: 30 },
  { stage: 4, round: 6, label: "4-6", type: "pvp", durationSec: 30 },
  { stage: 4, round: 7, label: "4-7", type: "pve", pveName: "\uCE7C\uB0A0\uBD80\uB9AC", durationSec: 30 },
  { stage: 5, round: 1, label: "5-1", type: "pvp", durationSec: 30 },
  { stage: 5, round: 2, label: "5-2", type: "pvp", durationSec: 30 },
  { stage: 5, round: 3, label: "5-3", type: "pvp", durationSec: 30 },
  { stage: 5, round: 4, label: "5-4", type: "carousel", durationSec: 20 },
  { stage: 5, round: 5, label: "5-5", type: "pvp", durationSec: 30 },
  { stage: 5, round: 6, label: "5-6", type: "pvp", durationSec: 30 },
  { stage: 5, round: 7, label: "5-7", type: "pve", pveName: "\uAD6C\uB984 \uB4DC\uB798\uACE4", durationSec: 30 },
  { stage: 6, round: 1, label: "6-1", type: "pvp", durationSec: 30 },
  { stage: 6, round: 2, label: "6-2", type: "pvp", durationSec: 30 },
  { stage: 6, round: 3, label: "6-3", type: "pvp", durationSec: 30 },
  { stage: 6, round: 4, label: "6-4", type: "carousel", durationSec: 20 },
  { stage: 6, round: 5, label: "6-5", type: "pvp", durationSec: 30 },
  { stage: 6, round: 6, label: "6-6", type: "pvp", durationSec: 30 },
  { stage: 6, round: 7, label: "6-7", type: "pve", pveName: "\uC7A5\uB85C \uB4DC\uB798\uACE4", durationSec: 30 },
  { stage: 7, round: 1, label: "7-1", type: "pvp", durationSec: 30 },
  { stage: 7, round: 2, label: "7-2", type: "pvp", durationSec: 30 },
  { stage: 7, round: 3, label: "7-3", type: "pvp", durationSec: 30 },
  { stage: 7, round: 4, label: "7-4", type: "carousel", durationSec: 20 },
  { stage: 7, round: 5, label: "7-5", type: "pvp", durationSec: 30 },
  { stage: 7, round: 6, label: "7-6", type: "pvp", durationSec: 30 },
  { stage: 7, round: 7, label: "7-7", type: "pve", pveName: "\uD611\uACE1\uC758 \uC804\uB839", durationSec: 30 }
];
var PRISMATIC_TOUR_TRAITS = /* @__PURE__ */ new Set(["K/DA", "\uD39C\uD0C0\uD0AC", "HEARTSTEEL", "True Damage", "Ionic Spark"]);
var PRISMATIC_TOUR_MEMBER_IDS = Object.values(CHAMPIONS).filter((c) => !c.isPvE && c.cost === 1 && c.traits.some((t) => PRISMATIC_TOUR_TRAITS.has(t))).map((c) => c.id);
var LIVE_CAROUSEL_SEC = 14;
var LIVE_OPENING_SEC = 18;
var LIVE_COMBAT_SEC = 30;
var CAROUSEL_RELEASE_STEP_SEC = 3.2;
var carouselReleaseDelay = (place) => Math.floor(place / 2) * CAROUSEL_RELEASE_STEP_SEC;
function getLiveTimelineState(elapsedSec) {
  let t = 0;
  for (let i = 0; i < ROUND_SCHEDULE.length; i++) {
    const e = ROUND_SCHEDULE[i];
    if (e.type === "carousel" || e.type === "opening") {
      const len = e.type === "carousel" ? LIVE_CAROUSEL_SEC : LIVE_OPENING_SEC;
      if (elapsedSec < t + len) {
        return {
          index: i,
          phase: e.type === "carousel" ? "carousel" : "planning",
          remainingSec: Math.max(0, t + len - elapsedSec),
          totalSec: len
        };
      }
      t += len;
      continue;
    }
    const planLen = e.durationSec;
    const planEnd = t + planLen;
    const combatEnd = planEnd + LIVE_COMBAT_SEC;
    if (elapsedSec < planEnd) {
      return {
        index: i,
        phase: "planning",
        remainingSec: Math.max(0, planEnd - elapsedSec),
        totalSec: planLen
      };
    }
    if (elapsedSec < combatEnd) {
      return {
        index: i,
        phase: "combat",
        remainingSec: Math.max(0, combatEnd - elapsedSec),
        totalSec: LIVE_COMBAT_SEC
      };
    }
    t = combatEnd;
  }
  return {
    index: ROUND_SCHEDULE.length - 1,
    phase: "done",
    remainingSec: 0,
    totalSec: 1
  };
}
function shuffleWith(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
function generateRandomCarouselOffers(rng = Math.random, stage = 2) {
  const costMin = stage <= 2 ? 1 : stage === 3 ? 1 : stage === 4 ? 2 : 3;
  const costMax = stage <= 2 ? 2 : stage === 3 ? 3 : stage === 4 ? 4 : 5;
  const pool = Object.values(CHAMPIONS).filter((c) => !c.isPvE && c.cost >= costMin && c.cost <= costMax && !SERAPHINE_FORM_IDS.includes(c.id)).map((c) => c.id);
  const fallbackPool = Object.values(CHAMPIONS).filter((c) => !c.isPvE && !SERAPHINE_FORM_IDS.includes(c.id)).map((c) => c.id);
  const champs = shuffleWith(pool.length >= 8 ? pool : fallbackPool, rng).slice(0, 8);
  const baseComps = Object.values(ITEMS).filter((i) => i.isComponent && !/Spatula|FryingPan/.test(i.id) && !i.isConsumable).map((i) => i.id);
  const fullItems = COMPLETED_ITEM_IDS.filter((cid) => ITEMS[cid] && !ITEMS[cid].isEmblem && !ITEMS[cid].isConsumable);
  const emblems = EMBLEM_ITEM_IDS.filter((eid) => ITEMS[eid]);
  const tacticianItems = ["DA_TacticiansCrown", "DA_TacticiansCape", "DA_TacticiansShield"].filter((tid) => ITEMS[tid]);
  const randomFull = () => fullItems[Math.floor(rng() * fullItems.length) % fullItems.length] ?? baseComps[0];
  const randomEmblem = () => emblems[Math.floor(rng() * emblems.length) % emblems.length] ?? baseComps[0];
  let itemIds = [];
  const roll = rng();
  if (stage <= 4) {
    if (roll < 0.82) {
      itemIds = shuffleWith(baseComps, rng).slice(0, 8);
    } else if (roll < 0.97) {
      const dup = baseComps[Math.floor(rng() * baseComps.length) % baseComps.length];
      itemIds = shuffleWith([...baseComps, dup], rng).slice(0, 8);
    } else {
      itemIds = Array.from({ length: 8 }, () => baseComps[Math.floor(rng() * baseComps.length) % baseComps.length]);
    }
  } else if (stage === 5) {
    if (roll < 0.5) {
      itemIds = Array.from({ length: 8 }, randomFull);
    } else if (roll < 0.74) {
      itemIds = shuffleWith([...Array.from({ length: 7 }, randomFull), randomEmblem()], rng);
    } else if (roll < 0.89) {
      itemIds = shuffleWith([...Array.from({ length: 6 }, randomFull), randomEmblem(), randomEmblem()], rng);
    } else if (roll < 0.99) {
      itemIds = shuffleWith([...Array.from({ length: 5 }, randomFull), randomEmblem(), randomEmblem(), randomEmblem()], rng);
    } else {
      itemIds = Array.from({ length: 8 }, (_, i) => tacticianItems[i % Math.max(1, tacticianItems.length)] ?? randomFull());
    }
  } else {
    if (roll < 0.5) {
      const comps = shuffleWith(baseComps, rng).slice(0, 4);
      const full = Array.from({ length: 4 }, randomFull);
      itemIds = shuffleWith([...full, ...comps], rng);
    } else if (roll < 0.75) {
      itemIds = Array.from({ length: 8 }, randomFull);
    } else if (roll < 0.9) {
      itemIds = shuffleWith([...Array.from({ length: 6 }, randomFull), randomEmblem(), randomEmblem()], rng);
    } else {
      itemIds = shuffleWith([...Array.from({ length: 5 }, randomFull), randomEmblem(), randomEmblem(), randomEmblem()], rng);
    }
  }
  return champs.map((champId, idx) => ({
    id: `car_${idx}`,
    champId,
    itemId: itemIds[idx] ?? baseComps[idx % Math.max(1, baseComps.length)] ?? "",
    taken: false
  }));
}
var LIVE_MANA = {
  DA_Aphelios19: [50, 180],
  DA_Sona19: [0, 240],
  DA_Akali_TrueDamage19: [0, 50],
  DA_AkaliKDA19: [0, 45],
  DA_Neeko19: [0, 40],
  DA_Lillia19: [40, 100],
  DA_Sett19: [30, 90],
  DA_Elise19: [60, 120],
  DA_Yunara19: [50, 80],
  DA_Zoe19: [15, 90],
  DA_Ziggs19: [0, 50],
  DA_Katarina19: [0, 40],
  DA_Kayn19: [0, 30],
  DA_Kobuko19: [40, 90],
  DA_Taric19: [30, 90],
  DA_Gragas19: [30, 80],
  DA_Nasus19: [25, 75],
  DA_Lux19: [0, 40],
  DA_RenataGlasc19: [0, 45],
  DA_Renekton19: [60, 110],
  DA_Lucian19: [0, 20],
  DA_Lulu19: [0, 40],
  DA_Samira19: [0, 55],
  DA_Seraphine19_Indie: [0, 50],
  DA_Annie19: [20, 80],
  DA_Ashe19: [20, 60],
  DA_Ezreal19: [0, 35],
  DA_Illaoi19: [30, 90],
  DA_Jax19: [0, 30],
  DA_Camille19: [0, 40],
  DA_Karthus19: [10, 50],
  DA_Qiyana19: [0, 40],
  DA_Tristana19: [0, 55],
  DA_Galio19: [50, 120],
  DA_Draven19: [0, 60],
  DA_Malzahar19: [0, 55],
  DA_Bard19: [20, 80],
  DA_Braum19: [75, 135],
  DA_Briar19: [0, 30],
  DA_Viego19: [0, 40],
  DA_Senna19: [0, 20],
  DA_Swain19: [70, 120],
  DA_Syndra19: [0, 30],
  DA_Amumu19: [60, 120],
  DA_Ekko19: [30, 120],
  DA_Evelynn19: [0, 40],
  DA_Kaisa19: [0, 30],
  DA_KSante19: [70, 140],
  DA_Tibbers19: [40, 100],
  DA_Garen19: [30, 100],
  DA_Graves19: [0, 30],
  DA_Leona19: [60, 115],
  DA_Locke19: [0, 25],
  DA_Mel19: [0, 40],
  DA_Vayne19: [0, 50],
  DA_Shyvana19: [40, 100],
  DA_Thresh19: [40, 100],
  DA_19_Ahri: [0, 30],
  DA_Alune19: [20, 65],
  DA_Alistar19: [70, 155],
  DA_Yasuo19: [0, 30],
  DA_Wukong19: [40, 100],
  DA_Aurora19: [0, 60],
  DA_Yone19: [0, 50],
  DA_Yorick19: [50, 100],
  DA_Yuumi19: [0, 20],
  DA_Xayah19: [0, 60],
  DA_Zac19: [60, 110],
  DA_Jinx19: [30, 90],
  DA_Kayle19: [0, 50],
  DA_Gwen19: [0, 100],
  DA_Nunu19: [20, 75],
  DA_Nidalee19: [20, 45],
  DA_Rell19: [40, 100],
  DA_LeeSin19: [0, 50],
  DA_Mordekaiser19: [0, 60],
  DA_DrMundo19: [20, 80],
  DA_MissFortune19: [0, 50],
  DA_Vi19: [0, 50],
  DA_Vladimir19: [0, 40],
  DA_Janna19: [0, 45],
  DA_Zeri19: [0, 150],
  DA_Taliyah19: [0, 40],
  DA_TwistedFate19: [0, 50],
  DA_Teemo19: [0, 100],
  DA_Pyke19: [0, 30],
  DA_BaronNashor19: [80, 120],
  DA_Rakan19: [0, 55]
};
for (const [id, [startMana, maxMana]] of Object.entries(LIVE_MANA)) {
  if (CHAMPIONS[id]) Object.assign(CHAMPIONS[id], { startMana, maxMana });
}
if (CHAMPIONS.DA_Aphelios19) Object.assign(CHAMPIONS.DA_Aphelios19, { ad: 65, adByStar: [65, 98, 146] });
var LIVE_ROLES = {
  APTank: "Alistar Amumu Annie Braum DrMundo Ekko Elise Galio Gragas Illaoi Kennen Kobuko Leona Lillia Nasus Rell Shyvana Swain Taric Thresh Yorick Zac",
  ADTank: "Garen KSante Olaf Renekton Sett Tibbers Wukong",
  APFighter: "Akali_TrueDamage Evelynn Gwen Jax Katarina Mordekaiser Nidalee Vladimir",
  ADFighter: "BaronNashor Camille Graves Kayn LeeSin Pyke Qiyana Vi Viego Yasuo Yone",
  ADReaper: "AkaliKDA Briar",
  APReaper: "Locke Rakan",
  APCarry: "Bard Kayle TwistedFate Ziggs",
  ADCarry: "Aphelios Ashe Jinx Kaisa Vayne Yunara",
  APCaster: "_Ahri Alune Aurora Janna Karthus Lulu Lux Malzahar Mel Neeko RenataGlasc Syndra Taliyah Teemo Yuumi Zoe Seraphine",
  ADCaster: "Draven Ezreal Lucian MissFortune Samira Senna Tristana Varus Xayah Zeri",
  HSpecialist: "Gnar",
  ADSpecialist: "Jhin Smeech",
  APSpecialist: "Nunu Sona"
};
for (const [key, names] of Object.entries(LIVE_ROLES)) {
  const kind = key.replace(/^(AP|AD|H)/, "").toLowerCase();
  const damage = key.startsWith("AP") ? "ap" : key.startsWith("AD") ? "ad" : "hybrid";
  for (const n of names.split(" ")) {
    const ids = n === "_Ahri" ? ["DA_19_Ahri"] : n === "Seraphine" ? ["DA_Seraphine19_Indie", "SeraphineRisingStar", "SeraphineSuperstar"] : [`DA_${n.includes("_") ? n.replace("_TrueDamage", "_TrueDamage19") : `${n}19`}`];
    for (const id of ids) if (CHAMPIONS[id]) Object.assign(CHAMPIONS[id], { role: kind, roleDamage: damage });
  }
}
for (const [id, maxMana] of [["DA_Olaf19", 0], ["DA_Kennen19", 0], ["DA_Gnar19", 3], ["DA_Jhin19", 4], ["DA_Smeech19", 4]]) {
  if (CHAMPIONS[id]) Object.assign(CHAMPIONS[id], { maxMana, startMana: 0 });
}
if (CHAMPIONS.DA_Sona19) Object.assign(CHAMPIONS.DA_Sona19, { range: 10 });

// src/server/multiplayer.ts
var ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
var ROOM_CODE_RE = /^[A-Z0-9]{6}$/;
var MAX_ROOMS = 100;
var MAX_CHAT_HISTORY = 50;
var MAX_BOARD_UNITS = 12;
var ROOM_IDLE_TTL_MS = 30 * 60 * 1e3;
var HEARTBEAT_INTERVAL_MS = 25e3;
var RATE_LIMIT_WINDOW_MS = 2e3;
var RATE_LIMIT_MAX_EVENTS = 30;
var CHAT_RATE_WINDOW_MS = 3e3;
var CHAT_RATE_MAX = 5;
var LIVE_WAIT_MS = 12e3;
var ROOM_START_COUNTDOWN_MS = 3e3;
var TACTICIAN_AVATAR_URLS = [
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_penguknight_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_choncc_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_balldragon_base_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_sgcat_wizarddango_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_classic_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_darkstar_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_aoshin_base_divine_tier1.png",
  "https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/assets/loadouts/companions/tooltip_bellswayer_classic_tier1.png"
];
var PLAYER_COLORS = [
  "#0ac8b9",
  "#f0c75e",
  "#ff6f91",
  "#64d17a",
  "#5ca9ff",
  "#c084fc",
  "#f28238",
  "#7ee8fa"
];
function wrapProxied(url) {
  return `/api/img?url=${encodeURIComponent(url)}`;
}
function sanitizeText(input, maxLen, fallback = "") {
  if (typeof input !== "string") return fallback;
  const cleaned = input.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, maxLen);
  return cleaned || fallback;
}
function validateRoomCode(input) {
  if (typeof input !== "string") return null;
  const code = input.trim().toUpperCase();
  return ROOM_CODE_RE.test(code) ? code : null;
}
function generateRoomCode(existing) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString("hex").toUpperCase();
}
function clampInt(input, min, max, fallback) {
  const n = typeof input === "number" ? input : Number(input);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}
function sanitizeBoardUnits(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (let i = 0; i < Math.min(raw.length, MAX_BOARD_UNITS); i++) {
    const u = raw[i];
    if (!u || typeof u !== "object") continue;
    const rec = u;
    const champId = sanitizeText(rec.champId, 48);
    if (!champId || !/^[A-Za-z0-9_]+$/.test(champId)) continue;
    const uid = sanitizeText(rec.uid, 32, `u_${i}`);
    const starRaw = clampInt(rec.star, 1, 4, 1);
    const star = starRaw === 4 ? 4 : starRaw === 3 ? 3 : starRaw === 2 ? 2 : 1;
    const col = clampInt(rec.col, 0, 6, 3);
    const row = clampInt(rec.row, 4, 7, 5);
    const itemsRaw = Array.isArray(rec.items) ? rec.items : [];
    const items = [];
    for (const it of itemsRaw.slice(0, 3)) {
      const id = sanitizeText(it, 64);
      if (id && /^[A-Za-z0-9_]+$/.test(id)) items.push(id);
    }
    out.push({
      uid,
      champId,
      star,
      location: "board",
      col,
      row,
      benchIndex: -1,
      items
    });
  }
  return out;
}
function tokensEqual(a, b) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
function buildCarouselOffers(stage = 2) {
  return generateRandomCarouselOffers(Math.random, stage);
}
function toPublicRoom(room) {
  return {
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    maxPlayers: room.maxPlayers,
    isPublic: room.isPublic,
    status: room.status,
    isLive: room.isLive,
    aiFill: room.aiFill,
    startAt: room.startAt,
    startedAt: room.startedAt,
    serverNow: Date.now(),
    players: room.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatarColor: p.avatarColor,
      avatarUrl: p.avatarUrl,
      isHost: p.isHost,
      ready: p.ready,
      connected: p.connected,
      hp: p.hp,
      level: p.level,
      gold: p.gold,
      streak: p.streak,
      eliminated: p.eliminated,
      boardUnits: p.boardUnits
    })),
    carouselOffers: room.carouselOffers.map((o) => ({ ...o })),
    chat: room.chat.slice(-MAX_CHAT_HISTORY)
  };
}
function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  let originHost;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  const forwardedHost = req.headers["x-forwarded-host"];
  const hostHeader = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost ?? req.headers.host;
  if (!hostHeader) return false;
  const expected = hostHeader.split(",")[0].trim().toLowerCase();
  return originHost === expected;
}
var MultiplayerRoomServer = class {
  constructor() {
    this.rooms = /* @__PURE__ */ new Map();
    this.clients = /* @__PURE__ */ new Set();
    this.wss = null;
    this.heartbeatTimer = null;
    this.carouselTimer = null;
  }
  listPublicRooms() {
    this.pruneRooms();
    const out = [];
    for (const room of this.rooms.values()) {
      if (room.isLive) continue;
      if (!room.isPublic || room.status !== "waiting") continue;
      if (room.players.length >= room.maxPlayers) continue;
      const host = room.players.find((p) => p.id === room.hostId) ?? room.players[0];
      out.push({
        code: room.code,
        name: room.name,
        hostName: host?.name ?? "\uD638\uC2A4\uD2B8",
        playerCount: room.players.length,
        maxPlayers: room.maxPlayers,
        status: room.status,
        isPublic: room.isPublic
      });
    }
    return out.sort((a, b) => b.playerCount - a.playerCount).slice(0, 30);
  }
  attach(httpServer) {
    const wss = new WebSocketServer({
      noServer: true,
      maxPayload: 16 * 1024
    });
    this.wss = wss;
    httpServer.on("upgrade", (req, socket, head) => {
      const reqUrl = new URL(req.url ?? "/", "http://localhost");
      if (reqUrl.pathname !== "/ws") {
        return;
      }
      if (!isSameOriginRequest(req)) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req);
      });
    });
    wss.on("connection", (ws) => {
      const meta = {
        ws,
        roomCode: null,
        playerId: null,
        alive: true,
        eventTimestamps: [],
        chatTimestamps: []
      };
      this.clients.add(meta);
      ws.on("pong", () => {
        meta.alive = true;
      });
      ws.on("message", (data) => {
        this.handleRawMessage(meta, data);
      });
      ws.on("close", () => {
        this.handleDisconnect(meta);
      });
      ws.on("error", () => {
        this.handleDisconnect(meta);
      });
    });
    this.heartbeatTimer = setInterval(() => {
      this.pruneRooms();
      for (const meta of this.clients) {
        if (!meta.alive) {
          meta.ws.terminate();
          this.handleDisconnect(meta);
          continue;
        }
        meta.alive = false;
        meta.ws.ping();
      }
    }, HEARTBEAT_INTERVAL_MS);
    this.heartbeatTimer.unref?.();
    this.carouselTimer = setInterval(() => {
      for (const room of this.rooms.values()) this.syncLiveCarouselRound(room);
    }, 350);
    this.carouselTimer.unref?.();
  }
  /** Roll a fresh shared carousel pool at the start of each live carousel round (x-4). */
  syncLiveCarouselRound(room) {
    if (!room.isLive || room.status !== "playing" || !room.startedAt) return;
    const elapsed = Math.max(0, (Date.now() - room.startedAt) / 1e3);
    const tl = getLiveTimelineState(elapsed);
    if (tl.phase === "carousel" && room.carouselRoundKey !== tl.index) {
      room.carouselRoundKey = tl.index;
      room.carouselOffers = buildCarouselOffers(ROUND_SCHEDULE[tl.index]?.stage ?? 2);
      room.updatedAt = Date.now();
      this.broadcastRoom(room);
    }
  }
  getLiveStatus() {
    for (const room of this.rooms.values()) {
      if (room.isLive && room.status === "waiting") {
        return {
          waiting: true,
          code: room.code,
          startAt: room.startAt,
          playerCount: room.players.length,
          serverNow: Date.now()
        };
      }
    }
    return { waiting: false, code: null, startAt: null, playerCount: 0, serverNow: Date.now() };
  }
  dispose() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.carouselTimer) {
      clearInterval(this.carouselTimer);
      this.carouselTimer = null;
    }
    for (const room of this.rooms.values()) {
      if (room.startTimer) {
        clearTimeout(room.startTimer);
        room.startTimer = null;
      }
    }
    this.wss?.close();
    this.wss = null;
  }
  send(ws, payload) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }
  broadcastRoom(room, extraEvent) {
    const publicState = toPublicRoom(room);
    for (const meta of this.clients) {
      if (meta.roomCode !== room.code) continue;
      this.send(meta.ws, { type: "room:state", room: publicState });
      if (extraEvent) {
        this.send(meta.ws, extraEvent);
      }
    }
  }
  pushSystemMessage(room, text) {
    const msg = {
      id: `sys_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      senderId: "system",
      senderName: "\uC2DC\uC2A4\uD15C",
      senderColor: "#0ac8b9",
      text,
      ts: Date.now(),
      system: true
    };
    room.chat.push(msg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
  }
  allowRate(meta, list, windowMs, maxCount) {
    const now = Date.now();
    while (list.length > 0 && now - list[0] > windowMs) {
      list.shift();
    }
    if (list.length >= maxCount) return false;
    list.push(now);
    return true;
  }
  pruneRooms() {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = room.players.some((p) => p.connected);
      if (!anyConnected && now - room.updatedAt > ROOM_IDLE_TTL_MS) {
        if (room.startTimer) {
          clearTimeout(room.startTimer);
          room.startTimer = null;
        }
        this.rooms.delete(code);
      }
    }
  }
  handleRawMessage(meta, raw) {
    if (!this.allowRate(meta, meta.eventTimestamps, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_EVENTS)) {
      this.send(meta.ws, { type: "error", message: "\uC694\uCCAD\uC774 \uB108\uBB34 \uBE60\uB985\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
      return;
    }
    let msg;
    try {
      const text = typeof raw === "string" ? raw : Buffer.isBuffer(raw) ? raw.toString("utf8") : String(raw);
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
      msg = parsed;
    } catch {
      this.send(meta.ws, { type: "error", message: "\uC798\uBABB\uB41C \uC694\uCCAD \uD615\uC2DD\uC785\uB2C8\uB2E4." });
      return;
    }
    const type = msg.type;
    if (type === "room:create") this.onCreateRoom(meta, msg);
    else if (type === "live:join") this.onJoinLive(meta, msg);
    else if (type === "room:join") this.onJoinRoom(meta, msg);
    else if (type === "room:reconnect") this.onReconnect(meta, msg);
    else if (type === "room:leave") this.onLeaveRoom(meta);
    else if (type === "room:ready") this.onToggleReady(meta, msg);
    else if (type === "room:start") this.onStartMatch(meta);
    else if (type === "room:setAiFill") this.onSetAiFill(meta, msg);
    else if (type === "carousel:pick") this.onCarouselPick(meta, msg);
    else if (type === "match:state") this.onMatchState(meta, msg);
    else if (type === "chat:send") this.onChatSend(meta, msg);
  }
  onCreateRoom(meta, msg) {
    this.pruneRooms();
    if (this.rooms.size >= MAX_ROOMS) {
      this.send(meta.ws, { type: "error", message: "\uD604\uC7AC \uB300\uAE30\uBC29\uC774 \uAC00\uB4DD \uCC3C\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
      return;
    }
    this.detachFromCurrentRoom(meta, false);
    const existing = new Set(this.rooms.keys());
    const code = generateRoomCode(existing);
    const playerName = sanitizeText(msg.playerName, 14, "\uC804\uB7B5\uAC00");
    const roomName = sanitizeText(msg.roomName, 24, `${playerName}\uC758 \uBC29`);
    const maxPlayers = clampInt(msg.maxPlayers, 2, 8, 8);
    const isPublic = msg.isPublic !== false;
    const aiFill = msg.aiFill === true;
    const playerId = `p_${crypto.randomBytes(6).toString("hex")}`;
    const token = crypto.randomBytes(24).toString("hex");
    const host = {
      id: playerId,
      token,
      name: playerName,
      avatarColor: PLAYER_COLORS[0],
      avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[0]),
      isHost: true,
      ready: true,
      connected: true,
      hp: 100,
      level: 2,
      gold: 6,
      streak: 0,
      eliminated: false,
      boardUnits: []
    };
    const room = {
      code,
      name: roomName,
      hostId: playerId,
      maxPlayers,
      isPublic,
      status: "waiting",
      isLive: false,
      aiFill,
      startAt: null,
      startedAt: null,
      startTimer: null,
      players: [host],
      carouselOffers: buildCarouselOffers(),
      carouselRoundKey: null,
      chat: [],
      updatedAt: Date.now()
    };
    this.pushSystemMessage(room, `${playerName}\uB2D8\uC774 \uBC29\uC744 \uC0DD\uC131\uD588\uC2B5\uB2C8\uB2E4. (\uCF54\uB4DC: ${code})`);
    this.rooms.set(code, room);
    meta.roomCode = code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token,
      room: toPublicRoom(room)
    });
  }
  scheduleRoomStart(room) {
    if (room.startTimer) {
      clearTimeout(room.startTimer);
      room.startTimer = null;
    }
    if (!room.startAt) return;
    const delay = Math.max(0, room.startAt - Date.now());
    room.startTimer = setTimeout(() => {
      room.startTimer = null;
      const current = this.rooms.get(room.code);
      if (!current || current.status !== "waiting" || current.players.length === 0) return;
      this.beginMatch(current);
    }, delay);
    room.startTimer.unref?.();
  }
  beginMatch(room) {
    room.status = "playing";
    room.startedAt = Date.now();
    room.startAt = room.startedAt;
    room.carouselOffers = buildCarouselOffers();
    room.carouselRoundKey = null;
    room.updatedAt = Date.now();
    for (const p of room.players) {
      p.hp = 100;
      p.level = 1;
      p.gold = 0;
      p.streak = 0;
      p.eliminated = false;
      p.boardUnits = [];
    }
    this.pushSystemMessage(
      room,
      room.isLive ? "\uC804\uCCB4 \uB77C\uC774\uBE0C \uB9E4\uCE58\uAC00 \uC2DC\uC791\uB418\uC5C8\uC2B5\uB2C8\uB2E4! \uBAA8\uB4E0 \uD50C\uB808\uC774\uC5B4\uAC00 \uAC19\uC740 \uB77C\uC6B4\uB4DC\uB97C \uC2E4\uC2DC\uAC04\uC73C\uB85C \uC9C4\uD589\uD569\uB2C8\uB2E4." : "\uB300\uC804\uC774 \uC2DC\uC791\uB418\uC5C8\uC2B5\uB2C8\uB2E4! \uBAA8\uB4E0 \uD50C\uB808\uC774\uC5B4\uAC00 \uAC19\uC740 \uB77C\uC6B4\uB4DC\uB97C \uC2E4\uC2DC\uAC04\uC73C\uB85C \uC9C4\uD589\uD569\uB2C8\uB2E4."
    );
    this.broadcastRoom(room, { type: "room:started", room: toPublicRoom(room) });
  }
  onJoinLive(meta, msg) {
    this.pruneRooms();
    const playerName = sanitizeText(msg.playerName, 14, "\uC804\uB7B5\uAC00");
    const requestedAiFill = msg.aiFill === true;
    let live;
    for (const room of this.rooms.values()) {
      if (room.isLive && room.status === "waiting" && room.players.length < room.maxPlayers) {
        live = room;
        break;
      }
    }
    this.detachFromCurrentRoom(meta, false);
    if (!live) {
      if (this.rooms.size >= MAX_ROOMS) {
        this.send(meta.ws, { type: "error", message: "\uD604\uC7AC \uB300\uAE30\uBC29\uC774 \uAC00\uB4DD \uCC3C\uC2B5\uB2C8\uB2E4. \uC7A0\uC2DC \uD6C4 \uB2E4\uC2DC \uC2DC\uB3C4\uD574 \uC8FC\uC138\uC694." });
        return;
      }
      const code = generateRoomCode(new Set(this.rooms.keys()));
      const playerId2 = `p_${crypto.randomBytes(6).toString("hex")}`;
      const token2 = crypto.randomBytes(24).toString("hex");
      const host = {
        id: playerId2,
        token: token2,
        name: playerName,
        avatarColor: PLAYER_COLORS[0],
        avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[0]),
        isHost: true,
        ready: true,
        connected: true,
        hp: 100,
        level: 1,
        gold: 0,
        streak: 0,
        eliminated: false,
        boardUnits: []
      };
      const room = {
        code,
        name: "\uC804\uCCB4 \uB77C\uC774\uBE0C \uB9E4\uCE58",
        hostId: playerId2,
        maxPlayers: 8,
        isPublic: true,
        status: "waiting",
        isLive: true,
        aiFill: requestedAiFill,
        startAt: Date.now() + LIVE_WAIT_MS,
        startedAt: null,
        startTimer: null,
        players: [host],
        carouselOffers: buildCarouselOffers(),
        carouselRoundKey: null,
        chat: [],
        updatedAt: Date.now()
      };
      this.pushSystemMessage(
        room,
        `\uC804\uCCB4 \uB77C\uC774\uBE0C \uB9E4\uCE58\uAC00 \uC5F4\uB838\uC2B5\uB2C8\uB2E4. ${Math.round(LIVE_WAIT_MS / 1e3)}\uCD08 \uB4A4 \uBAA8\uB450 \uAC19\uC740 \uC2DC\uAC04\uC5D0 \uC2DC\uC791\uD569\uB2C8\uB2E4!`
      );
      this.rooms.set(code, room);
      meta.roomCode = code;
      meta.playerId = playerId2;
      this.scheduleRoomStart(room);
      this.send(meta.ws, {
        type: "room:joined",
        selfId: playerId2,
        token: token2,
        room: toPublicRoom(room)
      });
      return;
    }
    const slotIdx = live.players.length;
    const playerId = `p_${crypto.randomBytes(6).toString("hex")}`;
    const token = crypto.randomBytes(24).toString("hex");
    const player = {
      id: playerId,
      token,
      name: playerName,
      avatarColor: PLAYER_COLORS[slotIdx % PLAYER_COLORS.length],
      avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[slotIdx % TACTICIAN_AVATAR_URLS.length]),
      isHost: false,
      ready: true,
      connected: true,
      hp: 100,
      level: 1,
      gold: 0,
      streak: 0,
      eliminated: false,
      boardUnits: []
    };
    live.players.push(player);
    live.updatedAt = Date.now();
    this.pushSystemMessage(live, `${playerName}\uB2D8\uC774 \uB77C\uC774\uBE0C \uB9E4\uCE58\uC5D0 \uCC38\uAC00\uD588\uC2B5\uB2C8\uB2E4.`);
    meta.roomCode = live.code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token,
      room: toPublicRoom(live)
    });
    this.broadcastRoom(live);
  }
  onJoinRoom(meta, msg) {
    const code = validateRoomCode(msg.code);
    if (!code) {
      this.send(meta.ws, { type: "error", message: "\uC62C\uBC14\uB978 6\uC790\uB9AC \uBC29 \uCF54\uB4DC\uB97C \uC785\uB825\uD558\uC138\uC694." });
      return;
    }
    const room = this.rooms.get(code);
    if (!room) {
      this.send(meta.ws, { type: "error", message: "\uC874\uC7AC\uD558\uC9C0 \uC54A\uB294 \uBC29 \uCF54\uB4DC\uC785\uB2C8\uB2E4." });
      return;
    }
    if (room.status !== "waiting") {
      this.send(meta.ws, { type: "error", message: "\uC774\uBBF8 \uAC8C\uC784\uC774 \uC2DC\uC791\uB41C \uBC29\uC785\uB2C8\uB2E4." });
      return;
    }
    if (room.players.length >= room.maxPlayers) {
      this.send(meta.ws, { type: "error", message: "\uBC29 \uC778\uC6D0\uC774 \uAC00\uB4DD \uCC3C\uC2B5\uB2C8\uB2E4." });
      return;
    }
    this.detachFromCurrentRoom(meta, false);
    const playerName = sanitizeText(msg.playerName, 14, "\uC804\uB7B5\uAC00");
    const slotIdx = room.players.length;
    const playerId = `p_${crypto.randomBytes(6).toString("hex")}`;
    const token = crypto.randomBytes(24).toString("hex");
    const player = {
      id: playerId,
      token,
      name: playerName,
      avatarColor: PLAYER_COLORS[slotIdx % PLAYER_COLORS.length],
      avatarUrl: wrapProxied(TACTICIAN_AVATAR_URLS[slotIdx % TACTICIAN_AVATAR_URLS.length]),
      isHost: false,
      ready: false,
      connected: true,
      hp: 100,
      level: 2,
      gold: 6,
      streak: 0,
      eliminated: false,
      boardUnits: []
    };
    room.players.push(player);
    room.updatedAt = Date.now();
    this.pushSystemMessage(room, `${playerName}\uB2D8\uC774 \uC785\uC7A5\uD588\uC2B5\uB2C8\uB2E4.`);
    meta.roomCode = code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token,
      room: toPublicRoom(room)
    });
    this.broadcastRoom(room);
  }
  onReconnect(meta, msg) {
    const code = validateRoomCode(msg.code);
    const playerId = sanitizeText(msg.playerId, 32);
    const token = typeof msg.token === "string" ? msg.token : "";
    if (!code || !playerId || !token) {
      this.send(meta.ws, { type: "error", message: "\uC7AC\uC5F0\uACB0 \uC815\uBCF4\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." });
      return;
    }
    const room = this.rooms.get(code);
    const player = room?.players.find((p) => p.id === playerId);
    if (!room || !player || !tokensEqual(player.token, token)) {
      this.send(meta.ws, { type: "error", message: "\uBC29 \uC138\uC158\uC774 \uB9CC\uB8CC\uB418\uC5C8\uC2B5\uB2C8\uB2E4." });
      return;
    }
    player.connected = true;
    room.updatedAt = Date.now();
    meta.roomCode = code;
    meta.playerId = playerId;
    this.send(meta.ws, {
      type: "room:joined",
      selfId: playerId,
      token: player.token,
      room: toPublicRoom(room)
    });
    this.broadcastRoom(room);
  }
  onLeaveRoom(meta) {
    this.detachFromCurrentRoom(meta, true);
    this.send(meta.ws, { type: "room:left" });
  }
  onToggleReady(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId || room.status !== "waiting") return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player || player.isHost) return;
    player.ready = typeof msg.ready === "boolean" ? msg.ready : !player.ready;
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }
  onStartMatch(meta) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId) return;
    if (room.hostId !== meta.playerId) {
      this.send(meta.ws, { type: "error", message: "\uBC29\uC7A5\uB9CC \uAC8C\uC784\uC744 \uC2DC\uC791\uD560 \uC218 \uC788\uC2B5\uB2C8\uB2E4." });
      return;
    }
    if (room.status !== "waiting") return;
    if (room.isLive) return;
    if (room.startAt) return;
    room.startAt = Date.now() + ROOM_START_COUNTDOWN_MS;
    room.updatedAt = Date.now();
    this.pushSystemMessage(
      room,
      `\uBAA8\uB450 \uAC19\uC740 \uC2DC\uAC04\uC5D0 \uC2DC\uC791\uD569\uB2C8\uB2E4! ${Math.round(ROOM_START_COUNTDOWN_MS / 1e3)}\uCD08 \uD6C4 \uB300\uC804\uC774 \uC2DC\uC791\uB429\uB2C8\uB2E4.`
    );
    this.scheduleRoomStart(room);
    this.broadcastRoom(room);
  }
  onSetAiFill(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId) return;
    if (room.hostId !== meta.playerId) {
      this.send(meta.ws, { type: "error", message: "\uBC29\uC7A5\uB9CC AI \uC124\uC815\uC744 \uBC14\uAFC0 \uC218 \uC788\uC2B5\uB2C8\uB2E4." });
      return;
    }
    if (room.status !== "waiting") return;
    room.aiFill = msg.enabled === true;
    room.updatedAt = Date.now();
    this.pushSystemMessage(room, `AI \uC0C1\uB300 \uCC44\uC6B0\uAE30: ${room.aiFill ? "\uCF2C" : "\uB054"}`);
    this.broadcastRoom(room);
  }
  onCarouselPick(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId || room.status !== "playing") return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    const offerId = sanitizeText(msg.offerId, 24);
    if (room.isLive && room.startedAt) {
      this.syncLiveCarouselRound(room);
      const elapsed = Math.max(0, (Date.now() - room.startedAt) / 1e3);
      const tl = getLiveTimelineState(elapsed);
      if (tl.phase !== "carousel") {
        this.send(meta.ws, { type: "carousel:rejected", offerId });
        return;
      }
      const order = [...room.players.filter((p) => !p.eliminated)].sort((a, b) => a.hp - b.hp);
      const idx = order.findIndex((p) => p.id === player.id);
      const elapsedInRound = tl.totalSec - tl.remainingSec;
      if (idx >= 0 && elapsedInRound + 0.35 < carouselReleaseDelay(idx)) {
        this.send(meta.ws, { type: "carousel:rejected", offerId });
        return;
      }
    }
    const offer = room.carouselOffers.find((o) => o.id === offerId);
    if (!offer || offer.taken) {
      this.send(meta.ws, { type: "carousel:rejected", offerId });
      return;
    }
    offer.taken = true;
    offer.takenBy = player.name;
    room.updatedAt = Date.now();
    this.broadcastRoom(room, { type: "carousel:claimed", offerId, playerId: player.id, playerName: player.name });
  }
  onMatchState(meta, msg) {
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId || room.status !== "playing") return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    player.hp = clampInt(msg.hp, 0, 100, player.hp);
    player.level = clampInt(msg.level, 1, 9, player.level);
    player.gold = clampInt(msg.gold, 0, 999, player.gold);
    player.streak = clampInt(msg.streak, -20, 20, player.streak);
    player.eliminated = player.hp <= 0 || Boolean(msg.eliminated);
    if (Array.isArray(msg.boardUnits)) {
      player.boardUnits = sanitizeBoardUnits(msg.boardUnits);
    }
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }
  onChatSend(meta, msg) {
    if (!this.allowRate(meta, meta.chatTimestamps, CHAT_RATE_WINDOW_MS, CHAT_RATE_MAX)) {
      this.send(meta.ws, { type: "error", message: "\uCC44\uD305\uC744 \uB108\uBB34 \uBE60\uB974\uAC8C \uBCF4\uB0B4\uACE0 \uC788\uC2B5\uB2C8\uB2E4." });
      return;
    }
    const room = meta.roomCode ? this.rooms.get(meta.roomCode) : void 0;
    if (!room || !meta.playerId) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    const text = sanitizeText(msg.text, 160);
    if (!text) return;
    const chatMsg = {
      id: `m_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      senderId: player.id,
      senderName: player.name,
      senderColor: player.avatarColor,
      text,
      ts: Date.now()
    };
    room.chat.push(chatMsg);
    if (room.chat.length > MAX_CHAT_HISTORY) {
      room.chat.splice(0, room.chat.length - MAX_CHAT_HISTORY);
    }
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
  }
  handleDisconnect(meta) {
    this.clients.delete(meta);
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === meta.playerId);
    if (!player) return;
    if (room.status === "waiting") {
      this.detachFromCurrentRoom(meta, true);
    } else {
      player.connected = false;
      room.updatedAt = Date.now();
      this.broadcastRoom(room);
    }
  }
  detachFromCurrentRoom(meta, notify) {
    if (!meta.roomCode || !meta.playerId) return;
    const room = this.rooms.get(meta.roomCode);
    const oldPlayerId = meta.playerId;
    meta.roomCode = null;
    meta.playerId = null;
    if (!room) return;
    const idx = room.players.findIndex((p) => p.id === oldPlayerId);
    if (idx === -1) return;
    const [removed] = room.players.splice(idx, 1);
    room.updatedAt = Date.now();
    if (room.players.length === 0) {
      if (room.startTimer) {
        clearTimeout(room.startTimer);
        room.startTimer = null;
      }
      this.rooms.delete(room.code);
      return;
    }
    if (room.hostId === removed.id) {
      room.hostId = room.players[0].id;
      room.players[0].isHost = true;
      room.players[0].ready = true;
      this.pushSystemMessage(room, `${room.players[0].name}\uB2D8\uC774 \uC0C8\uB85C\uC6B4 \uBC29\uC7A5\uC774 \uB418\uC5C8\uC2B5\uB2C8\uB2E4.`);
    }
    if (notify) {
      this.pushSystemMessage(room, `${removed.name}\uB2D8\uC774 \uD1F4\uC7A5\uD588\uC2B5\uB2C8\uB2E4.`);
      this.broadcastRoom(room);
    }
  }
};

// server.ts
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var PORT = Number(process.env.PORT) || 3e3;
var IS_PROD = process.env.NODE_ENV === "production";
var PROJECT_ROOT = IS_PROD ? path.resolve(__dirname, "..") : __dirname;
var DEPLOY_ZIP_PATH = path.join(PROJECT_ROOT, "tft-3d-arena-server.zip");
var ALLOWED_IMG_HOSTS = /* @__PURE__ */ new Map([
  ["cdn.lolchess.gg", ["/upload/images/", "/images/tft/"]],
  ["raw.communitydragon.org", ["/latest/"]],
  ["ddragon.leagueoflegends.com", ["/cdn/"]]
]);
var ALLOWED_CONTENT_TYPE_RE = /^image\/(png|jpeg|jpg|webp|svg\+xml|gif)(;|$)/i;
var MAX_URL_LENGTH = 500;
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var MAX_REDIRECTS = 2;
var FETCH_TIMEOUT_MS = 8e3;
var MAX_CACHE_ENTRIES = 450;
var CACHE_TTL_MS = 24 * 60 * 60 * 1e3;
var imageCache = /* @__PURE__ */ new Map();
function parseAllowedImageUrl(raw) {
  if (!raw || raw.length > MAX_URL_LENGTH) return null;
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port !== "" && parsed.port !== "443") return null;
  const hostname = parsed.hostname.toLowerCase();
  const allowedPrefixes = ALLOWED_IMG_HOSTS.get(hostname);
  if (!allowedPrefixes) return null;
  const pathname = parsed.pathname;
  if (pathname.includes("..") || pathname.includes("\\")) return null;
  if (!allowedPrefixes.some((prefix) => pathname.startsWith(prefix))) return null;
  return parsed;
}
function getCached(key) {
  const entry = imageCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    imageCache.delete(key);
    return null;
  }
  imageCache.delete(key);
  imageCache.set(key, entry);
  return entry;
}
function setCached(key, buf, contentType) {
  if (buf.byteLength > 2 * 1024 * 1024) return;
  while (imageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (!oldestKey) break;
    imageCache.delete(oldestKey);
  }
  imageCache.set(key, {
    buf,
    contentType,
    expiresAt: Date.now() + CACHE_TTL_MS
  });
}
async function fetchAllowedImage(startUrl) {
  let current = startUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(current.toString(), {
      method: "GET",
      redirect: "manual",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TFT3DArena/1.0)",
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/svg+xml,image/*;q=0.8"
      }
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error("upstream_redirect_rejected");
      }
      const nextRaw = new URL(location, current).toString();
      const nextAllowed = parseAllowedImageUrl(nextRaw);
      if (!nextAllowed) {
        throw new Error("upstream_redirect_blocked");
      }
      current = nextAllowed;
      continue;
    }
    if (!res.ok) {
      const err = new Error(`upstream_${res.status}`);
      err.status = res.status === 404 ? 404 : 502;
      throw err;
    }
    const contentType = res.headers.get("content-type") ?? "";
    if (!ALLOWED_CONTENT_TYPE_RE.test(contentType)) {
      throw new Error("invalid_content_type");
    }
    const declaredLen = Number(res.headers.get("content-length") ?? 0);
    if (declaredLen > MAX_IMAGE_BYTES) {
      throw new Error("image_too_large");
    }
    const arrBuf = await res.arrayBuffer();
    if (arrBuf.byteLength > MAX_IMAGE_BYTES) {
      throw new Error("image_too_large");
    }
    return {
      buf: Buffer.from(arrBuf),
      contentType: contentType.split(";")[0].trim().toLowerCase()
    };
  }
  throw new Error("upstream_redirect_limit");
}
var ACCOUNT_DATA_DIR = path.join(PROJECT_ROOT, ".data");
var ACCOUNTS_FILE = path.join(ACCOUNT_DATA_DIR, "accounts.json");
var accounts = /* @__PURE__ */ new Map();
var sessions = /* @__PURE__ */ new Map();
var guestAccounts = /* @__PURE__ */ new Map();
function loadAccounts() {
  try {
    const raw = fs.readFileSync(ACCOUNTS_FILE, "utf8");
    const parsed = JSON.parse(raw);
    for (const acc of parsed.accounts ?? []) {
      if (acc && typeof acc.key === "string" && typeof acc.hash === "string") accounts.set(acc.key, acc);
    }
  } catch {
  }
}
function saveAccounts() {
  try {
    fs.mkdirSync(ACCOUNT_DATA_DIR, { recursive: true, mode: 448 });
    const list = [...accounts.values()].map((a) => ({ ...a, guest: void 0 }));
    const tmp = `${ACCOUNTS_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ accounts: list }), { mode: 384 });
    fs.renameSync(tmp, ACCOUNTS_FILE);
  } catch (err) {
    console.error("Failed to persist accounts:", err);
  }
}
function hashPassword(password, salt) {
  return crypto2.scryptSync(password, salt, 32).toString("hex");
}
function publicAccount(acc) {
  return {
    name: acc.name,
    createdAt: acc.createdAt,
    level: acc.level,
    xp: acc.xp,
    games: acc.games,
    top4s: acc.top4s,
    wins: acc.wins,
    bestPlacement: acc.bestPlacement,
    ...acc.guest ? { guest: true } : {}
  };
}
function cleanName(raw) {
  if (typeof raw !== "string") return null;
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 14) return null;
  if (/[<>\\/\u0000-\u001f]/.test(name)) return null;
  return name;
}
function cleanPassword(raw) {
  if (typeof raw !== "string") return null;
  if (raw.length < 4 || raw.length > 64) return null;
  return raw;
}
function newAccount(name, password) {
  const salt = crypto2.randomBytes(16).toString("hex");
  return {
    key: name.toLowerCase(),
    name,
    salt,
    hash: password === null ? "" : hashPassword(password, salt),
    createdAt: Date.now(),
    level: 1,
    xp: 0,
    games: 0,
    top4s: 0,
    wins: 0,
    bestPlacement: 0
  };
}
function issueToken(accKey) {
  const token = crypto2.randomBytes(24).toString("hex");
  sessions.set(token, accKey);
  return token;
}
function bearerToken(req) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length >= 16 ? token : null;
}
function resolveSession(req) {
  const token = bearerToken(req);
  if (!token) return null;
  const guest = guestAccounts.get(token);
  if (guest) return { token, account: guest };
  const key = sessions.get(token);
  if (!key) return null;
  const account = accounts.get(key);
  return account ? { token, account } : null;
}
var PLACEMENT_XP = [0, 10, 8, 7, 6, 4, 3, 2, 1];
function recordResult(acc, placement, top4, victory) {
  const place = Math.max(1, Math.min(8, Math.round(placement)));
  acc.games += 1;
  if (top4 || place <= 4) acc.top4s += 1;
  if (victory || place === 1) acc.wins += 1;
  if (acc.bestPlacement === 0 || place < acc.bestPlacement) acc.bestPlacement = place;
  acc.xp += PLACEMENT_XP[place] ?? 1;
  acc.level = 1 + Math.floor(acc.xp / 60);
}
function sendImageResponse(res, buf, contentType) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=86400");
  if (contentType === "image/svg+xml") {
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  }
  res.status(200).send(buf);
}
async function start() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "16kb" }));
  loadAccounts();
  const roomServer = new MultiplayerRoomServer();
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });
  app.post("/api/auth/signup", (req, res) => {
    const name = cleanName(req.body?.name);
    const password = cleanPassword(req.body?.password);
    if (!name) {
      res.status(400).json({ error: "\uC18C\uD658\uC0AC \uC774\uB984\uC740 2~14\uC790\uB85C \uC785\uB825\uD558\uC138\uC694." });
      return;
    }
    if (!password) {
      res.status(400).json({ error: "\uBE44\uBC00\uBC88\uD638\uB294 4~64\uC790\uB85C \uC785\uB825\uD558\uC138\uC694." });
      return;
    }
    const key = name.toLowerCase();
    if (accounts.has(key)) {
      res.status(409).json({ error: "\uC774\uBBF8 \uC0AC\uC6A9 \uC911\uC778 \uC18C\uD658\uC0AC \uC774\uB984\uC785\uB2C8\uB2E4." });
      return;
    }
    const account = newAccount(name, password);
    accounts.set(key, account);
    saveAccounts();
    const token = issueToken(key);
    res.status(201).json({ token, user: publicAccount(account) });
  });
  app.post("/api/auth/login", (req, res) => {
    const name = cleanName(req.body?.name);
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!name || !password) {
      res.status(400).json({ error: "\uC18C\uD658\uC0AC \uC774\uB984\uACFC \uBE44\uBC00\uBC88\uD638\uB97C \uC785\uB825\uD558\uC138\uC694." });
      return;
    }
    const account = accounts.get(name.toLowerCase());
    if (!account) {
      res.status(401).json({ error: "\uB4F1\uB85D\uB418\uC9C0 \uC54A\uC740 \uC18C\uD658\uC0AC \uC774\uB984\uC785\uB2C8\uB2E4." });
      return;
    }
    const expected = Buffer.from(account.hash, "hex");
    const actual = Buffer.from(hashPassword(password, account.salt), "hex");
    if (expected.length !== actual.length || !crypto2.timingSafeEqual(expected, actual)) {
      res.status(401).json({ error: "\uBE44\uBC00\uBC88\uD638\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." });
      return;
    }
    const token = issueToken(account.key);
    res.json({ token, user: publicAccount(account) });
  });
  app.post("/api/auth/guest", (req, res) => {
    const name = cleanName(req.body?.name) ?? "\uAC8C\uC2A4\uD2B8";
    const account = newAccount(name, null);
    account.guest = true;
    const token = crypto2.randomBytes(24).toString("hex");
    guestAccounts.set(token, account);
    res.status(201).json({ token, user: publicAccount(account) });
  });
  app.get("/api/auth/me", (req, res) => {
    const session = resolveSession(req);
    if (!session) {
      res.status(401).json({ error: "\uB85C\uADF8\uC778\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." });
      return;
    }
    res.json({ user: publicAccount(session.account) });
  });
  app.post("/api/auth/logout", (req, res) => {
    const token = bearerToken(req);
    if (token) {
      sessions.delete(token);
      guestAccounts.delete(token);
    }
    res.json({ ok: true });
  });
  app.post("/api/auth/result", (req, res) => {
    const session = resolveSession(req);
    if (!session) {
      res.status(401).json({ error: "\uB85C\uADF8\uC778\uC774 \uD544\uC694\uD569\uB2C8\uB2E4." });
      return;
    }
    const placement = Number(req.body?.placement);
    if (!Number.isFinite(placement) || placement < 1 || placement > 8) {
      res.status(400).json({ error: "\uC21C\uC704 \uAC12\uC774 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC2B5\uB2C8\uB2E4." });
      return;
    }
    recordResult(session.account, placement, Boolean(req.body?.top4), Boolean(req.body?.victory));
    if (!session.account.guest) saveAccounts();
    res.json({ user: publicAccount(session.account) });
  });
  app.get("/api/rooms", (_req, res) => {
    res.json({ rooms: roomServer.listPublicRooms() });
  });
  app.get("/api/live", (_req, res) => {
    res.json({ live: roomServer.getLiveStatus() });
  });
  app.get("/api/download/tft-3d-arena-server.zip", (_req, res) => {
    if (!fs.existsSync(DEPLOY_ZIP_PATH)) {
      res.status(404).json({ error: "Archive not found" });
      return;
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Type", "application/zip");
    res.download(DEPLOY_ZIP_PATH, "tft-3d-arena-server.zip");
  });
  app.get("/api/img", async (req, res) => {
    const rawUrl = req.query.url;
    if (typeof rawUrl !== "string") {
      res.status(400).json({ error: "Missing url parameter" });
      return;
    }
    const allowedUrl = parseAllowedImageUrl(rawUrl);
    if (!allowedUrl) {
      res.status(403).json({ error: "URL not permitted" });
      return;
    }
    const cacheKey = allowedUrl.toString();
    const cached = getCached(cacheKey);
    if (cached) {
      sendImageResponse(res, cached.buf, cached.contentType);
      return;
    }
    try {
      const { buf, contentType } = await fetchAllowedImage(allowedUrl);
      setCached(cacheKey, buf, contentType);
      sendImageResponse(res, buf, contentType);
    } catch (err) {
      const status = err.status ?? 502;
      res.status(status).json({ error: "Image unavailable" });
    }
  });
  const MV_ID_RE = /^tft19_[a-z0-9_]+$/;
  const MV_FILE_RE = /^(model\.json|model\.glb|tft\.json|textures\/[a-zA-Z0-9._-]+\.tex|clips\/\d+\.clip)$/;
  const MV_MAX_BYTES = 16 * 1024 * 1024;
  const MV_CACHE_DIR = path.join(ACCOUNT_DATA_DIR, "mv-cache");
  const mvPending = /* @__PURE__ */ new Map();
  const loadMvAsset = async (id, relPath) => {
    const file = path.join(MV_CACHE_DIR, id, relPath.replace("/", "_"));
    const onDisk = await fs.promises.readFile(file).catch(() => null);
    if (onDisk) return { status: 200, buf: onDisk };
    const up = await fetch(`https://assets.modelviewer.lol/tft/set19/models/${id}/${relPath}`, {
      method: "GET",
      signal: AbortSignal.timeout(15e3),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; TFT3DArena/1.0)"
      }
    });
    if (!up.ok) return { status: up.status === 404 ? 404 : 502 };
    if (Number(up.headers.get("content-length") ?? 0) > MV_MAX_BYTES) return { status: 413 };
    const buf = Buffer.from(await up.arrayBuffer());
    if (buf.byteLength > MV_MAX_BYTES) return { status: 413 };
    try {
      const part = `${file}.${crypto2.randomBytes(4).toString("hex")}.part`;
      await fs.promises.mkdir(path.dirname(file), { recursive: true });
      await fs.promises.writeFile(part, buf);
      await fs.promises.rename(part, file);
    } catch {
    }
    return { status: 200, buf };
  };
  app.get(/^\/api\/mv\/([^/]+)\/(.+)$/, async (req, res) => {
    const id = req.params[0] ?? "";
    const relPath = req.params[1] ?? "";
    if (!MV_ID_RE.test(id) || !MV_FILE_RE.test(relPath) || relPath.includes("..") || relPath.includes("\\")) {
      res.status(403).json({ error: "Asset path not permitted" });
      return;
    }
    const cacheKey = `${id}/${relPath}`;
    try {
      let pending = mvPending.get(cacheKey);
      if (!pending) {
        pending = loadMvAsset(id, relPath).finally(() => mvPending.delete(cacheKey));
        mvPending.set(cacheKey, pending);
      }
      const { status, buf } = await pending;
      if (!buf) {
        res.status(status).json({ error: status === 413 ? "Model asset too large" : "Model asset unavailable" });
        return;
      }
      res.setHeader(
        "Content-Type",
        relPath.endsWith(".json") ? "application/json; charset=utf-8" : relPath.endsWith(".glb") ? "model/gltf-binary" : "application/octet-stream"
      );
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=604800");
      res.status(200).send(buf);
    } catch {
      res.status(502).json({ error: "Model upstream failed" });
    }
  });
  if (IS_PROD) {
    const distDir = path.join(PROJECT_ROOT, "dist");
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  }
  const httpServer = http.createServer(app);
  roomServer.attach(httpServer);
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}
start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
