import { CHAMPIONS } from './game/data';
import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { InGameRoomBar, MultiplayerLobby } from './components/MultiplayerLobby';
import { AuthScreen } from './components/AuthScreen';
import {
  AugmentModal,
  AnvilModal,
  GameOverModal,
  PauseModal,
  RotateHint,
} from './components/Overlays';
import { TitleOverlay } from './components/TitleLobby';
import { ShopDock } from './components/ShopDock';
import { TeamPlanner } from './components/TeamPlanner';
import { PenguCustomizer } from './components/PenguCustomizer';
import {
  loadPenguCustomization,
  PenguCustomization,
  savePenguCustomization,
} from './game/penguCustomization';
import {
  AccountSession,
  apiGuest,
  apiLogin,
  apiLogout,
  apiMe,
  apiRecordResult,
  apiSignup,
  clearSession,
  loadSession,
  saveSession,
} from './game/account';
import { TftArenaScene } from './game/arenaScene';
import { warmChampionModels } from './game/sknLoader';
import { TftGameEngine } from './game/engine';
import { MultiplayerClient } from './game/multiplayerClient';
import {
  GameHudSnapshot,
  MultiplayerRoomState,
  MultiplayerRoomSummary,
} from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TftGameEngine | null>(null);
  const sceneRef = useRef<TftArenaScene | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const [hud, setHud] = useState<GameHudSnapshot | null>(null);
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [dragSell, setDragSell] = useState<{ name: string; sellValue: number; over: boolean } | null>(null);
  const [session, setSession] = useState<AccountSession | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBypass, setAuthBypass] = useState(false);
  const [penguConfig, setPenguConfig] = useState<PenguCustomization>(() => loadPenguCustomization());
  const [penguOpen, setPenguOpen] = useState(false);
  const penguOpenRef = useRef(false);
  penguOpenRef.current = penguOpen;
  const resultSentRef = useRef<string | null>(null);
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomState | null>(null);
  const [mpSelfId, setMpSelfId] = useState<string>('');
  const [mpConnected, setMpConnected] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<MultiplayerRoomSummary[]>([]);
  const [inviteRoomCode, setInviteRoomCode] = useState('');
  const [aiFill, setAiFill] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tft_ai_fill') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const mount = mountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;

    const engine = new TftGameEngine((snap) => setHud(snap));
    engine.setAiFill(localStorage.getItem('tft_ai_fill') === '1');
    engineRef.current = engine;

    const mp = new MultiplayerClient({
      onJoined: (room, selfId) => {
        setMpError(null);
        setMpRoom(room);
        setMpSelfId(selfId);
        if (room.status === 'playing') {
          // Reconnected (or late-joined) an already running match.
          if (engine.getSnapshot().roomCode !== room.code) {
            engine.startMultiplayerMatch(room, selfId, {
              onPushState: (state) => mp.pushMatchState(state),
              onClaimCarousel: (offerId) => mp.pickCarousel(offerId),
              now: () => mp.now(),
            });
          } else {
            engine.applyRemoteRoomState(room);
          }
        }
      },
      onRoomState: (room) => {
        setMpRoom(room);
        if (room.status === 'playing') {
          engine.applyRemoteRoomState(room);
        }
      },
      onStarted: (room) => {
        setMpError(null);
        setMpRoom(room);
        const selfId = mp.getSelfId() ?? '';
        engine.startMultiplayerMatch(room, selfId, {
          onPushState: (state) => mp.pushMatchState(state),
          onClaimCarousel: (offerId) => mp.pickCarousel(offerId),
          now: () => mp.now(),
        });
      },
      onLeft: () => {
        setMpRoom(null);
        setMpSelfId('');
        setMpError(null);
      },
      onCarouselClaimed: (offerId, playerId) => {
        // Real-time shared carousel: only the player who won the claim receives the champion.
        if (playerId === mp.getSelfId()) engine.confirmCarouselClaim(offerId);
      },
      onCarouselRejected: (offerId) => {
        engine.rejectCarouselClaim(offerId);
        setMpError('이미 다른 플레이어가 선택한 챔피언입니다.');
        window.setTimeout(() => setMpError(null), 2200);
      },
      onError: (message) => {
        setMpError(message);
      },
      onConnectionChange: (connected) => {
        setMpConnected(connected);
      },
    });
    mpClientRef.current = mp;
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')) {
      (window as unknown as Record<string, unknown>).__tft = { engine, mp, get scene() { return scene; } };
    }
    void mp.listPublicRooms().then(setPublicRooms);

    // Shop odds decide the order: what can turn up first is fetched first, the first rounds' monsters before all.
    void warmChampionModels(
      Object.values(CHAMPIONS)
        .sort((a, b) => (a.isPvE ? 0 : a.cost) - (b.isPvE ? 0 : b.cost))
        .map((d) => d.apiName),
    );
    const scene = new TftArenaScene(
      mount,
      overlay,
      {
        onSelectUnit: (uid) => engine.selectUnit(uid),
        onHoverUnit: (uid) => engine.hoverUnit(uid),
        onMoveUnit: (uid, dest) => engine.moveUnit(uid, dest),
        onSellUnit: (uid) => engine.sellUnitByUid(uid),
        onDragStateChange: (uid, overSellZone) => {
          if (!uid) {
            setDragSell(null);
            return;
          }
          const info = engine.getUnitSellInfo(uid);
          if (!info) {
            setDragSell(null);
            return;
          }
          setDragSell((prev) =>
            prev && prev.name === info.name && prev.sellValue === info.sellValue && prev.over === overSellZone
              ? prev
              : { name: info.name, sellValue: info.sellValue, over: overSellZone },
          );
        },
        onPickupOrb: (orbId) => engine.pickupOrb(orbId),
        onCarouselTarget: (offerId) => engine.requestCarouselPick(offerId),
        onPickCarousel: (offerId) => engine.pickCarousel(offerId),
        onEquipOnUnit: (uid) => engine.equipSelectedItemOnUnit(uid),
      },
      (dt) => engine.tick(dt),
    );
    sceneRef.current = scene;
    scene.setTacticianCustomization(loadPenguCustomization());

    engine.attachBridge({
      onPhaseChange: (phase, isTitle) => scene.setPhaseState(phase, isTitle),
      onCarouselRunTarget: (offerId) => scene.setCarouselRunTarget(offerId),
      onTacticianEmote: (kind) => scene.playTacticianEmote(kind),
      onRoundMissiles: (from, won, damage) => scene.playRoundMissiles(from, won, damage),
      onOpponentTactician: (visible) => scene.showOpponentTactician(visible),
      onBoardStage: (stage) => scene.setBoardStage(stage),
      onPortal: (away) => scene.openPortal(away),
      onTruck: () => scene.driveTruck(),
      onSyncPlanning: (pu, eu) => scene.syncPlanningUnits(pu, eu),
      onSyncBench: (pu, eu) => scene.syncPlanningUnits(pu, eu, true),
      onSyncCombat: (cu) => scene.syncCombatUnits(cu),
      onRemoveUnit: (uid) => scene.removeUnitVisual(uid),
      onSyncCarousel: (offers) => scene.syncCarousel(offers),
      onSyncOrbs: (orbs) => scene.syncLootOrbs(orbs),
      onSelection: (uid, hasItem) => scene.setSelectionState(uid, hasItem),
      onVfx: (ev) => scene.emitCombatEvent(ev),
      onSwing: (uid) => scene.triggerUnitSwing(uid),
      onCast: (uid, spellKind, lockSeconds, variant) => scene.triggerUnitCast(uid, spellKind, lockSeconds, variant),
      onCastInterrupted: (uid) => scene.cancelUnitCast(uid),
      onFlash: (uid) => scene.triggerUnitFlash(uid),
      onCameraPreset: (preset) => scene.setCameraPreset(preset),
      onHighQuality: (hq) => scene.setHighQuality(hq),
      onMergeSuck: (uid, champId, newStar, target, sources) =>
        scene.playMergeSuck(uid, champId, newStar, target, sources),
      onCarouselSuck: (offerId) => scene.playCarouselSuck(offerId),
      onOrbOpen: (orbId, items, gold) => scene.openLootOrb(orbId, items, gold),
      onEquipSuck: (uid, color) => scene.playEquipSuck(uid, color),
    });

      // Honor ?autostart=1 or ?room=CODE
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && /^[A-Za-z0-9]{6}$/.test(roomParam.trim())) {
      setInviteRoomCode(roomParam.trim().toUpperCase());
    } else if (params.get('autostart') === '1') {
      engine.startMatch();
    }

    // Accounts: debug/autostart runs skip the login gate, but still restore a saved session if present.
    if (params.has('debug') || params.get('autostart') === '1') {
      setAuthBypass(true);
    }
    const stored = loadSession();
    if (stored) {
      setSession(stored);
      if (stored.token) {
        void apiMe(stored.token)
          .then((user) => {
            const fresh = { token: stored.token, user };
            saveSession(fresh);
            setSession(fresh);
            engine.setPlayerName(user.name);
          })
          .catch((err: unknown) => {
            const message = err instanceof Error ? err.message : '';
            if (message.includes('로그인')) {
              clearSession();
              setSession(null);
            }
          });
      }
    }
    setAuthReady(true);

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const snap = engine.getSnapshot();
      if (snap.screen === 'title') {
        const activeTag = target?.tagName ?? '';
        const inDialog = Boolean(target?.closest?.('[role="dialog"]')) || penguOpenRef.current;
        if ((e.key === 'Enter' || e.key === ' ') && !mp.getRoomCode() && !inDialog && activeTag !== 'BUTTON') {
          e.preventDefault();
          engine.startMatch();
        }
        return;
      }

      const k = e.key.toLowerCase();
      // Escape closes an open window before it reaches the options.
      const close = k === 'escape' ? document.querySelector<HTMLButtonElement>('.planner > header button[aria-label$="닫기"]') : null;
      if (close) return close.click();
      if (k === 'p' || k === 'escape') {
        e.preventDefault();
        engine.togglePause();
      } else if (k === 'd') {
        e.preventDefault();
        engine.rerollShop();
      } else if (k === 'f') {
        e.preventDefault();
        engine.buyXp();
      } else if (k === 'w') {
        e.preventDefault();
        engine.toggleSelectedUnitLocation();
      } else if (k === 'e') {
        e.preventDefault();
        engine.sellSelectedUnit();
      } else if (k === 'r') {
        e.preventDefault();
        engine.cycleCamera();
      } else if (k === 'm') {
        e.preventDefault();
        engine.toggleMute();
      } else if (e.key === ' ') {
        e.preventDefault();
        engine.scoutPlayer(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      mp.dispose();
      mpClientRef.current = null;
      scene.dispose();
      sceneRef.current = null;
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.setTacticianCustomization(penguConfig);
    savePenguCustomization(penguConfig);
  }, [penguConfig]);

  useEffect(() => {
    if (!hud || !sceneRef.current) return;
    const selfPlayer = hud.players.find((p) => p.isHuman);
    sceneRef.current.setTacticianLabel(hud.playerName, selfPlayer?.hp ?? 100, hud.level);
    sceneRef.current.setInterestGold(hud.gold);
    sceneRef.current.setArenaTheme(hud.arenaTheme);
    sceneRef.current.setStagePlayers(hud.players.filter((p) => !p.eliminated).map((p) => ({ id: p.id, name: p.name, hp: p.hp, level: p.level, isHuman: !!p.isHuman })), hud.carouselOrder);
    const presenter = hud.encounter && Object.values(CHAMPIONS).find((c) => c.name === hud.encounter!.presenter);
    sceneRef.current.setGathering(hud.screen === 'playing' && hud.stageLabel === '1-1', presenter ? presenter.id : null);
  }, [hud]);

  // Multiplayer rooms own their AI-fill setting; restore the local solo setting on the title screen.
  useEffect(() => {
    if (hud?.screen === 'title' && !mpRoom) {
      engineRef.current?.setAiFill(aiFill);
    }
  }, [hud?.screen, mpRoom, aiFill]);

  const engine = engineRef.current;
  const mp = mpClientRef.current;
  const refreshRooms = () => {
    if (!mp) return;
    void mp.listPublicRooms().then(setPublicRooms);
  };
  const toggleAiFill = () => {
    setAiFill((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tft_ai_fill', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      engineRef.current?.setAiFill(next);
      return next;
    });
  };

  const acceptSession = (next: AccountSession) => {
    saveSession(next);
    setSession(next);
    engineRef.current?.setPlayerName(next.user.name);
  };

  const handleLogin = async (name: string, password: string) => {
    acceptSession(await apiLogin(name, password));
  };

  const handleSignup = async (name: string, password: string) => {
    acceptSession(await apiSignup(name, password));
  };

  const handleGuest = async (name: string) => {
    acceptSession(await apiGuest(name));
  };

  const handleLogout = () => {
    const token = session?.token;
    clearSession();
    setSession(null);
    engineRef.current?.setPlayerName('전략가');
    if (token) void apiLogout(token);
  };

  // Save each finished match to the signed-in account once (placement, TOP 4, wins, level XP).
  useEffect(() => {
    if (!hud || hud.screen !== 'gameover' || !hud.endGame) {
      if (hud && hud.screen !== 'gameover') resultSentRef.current = null;
      return;
    }
    if (!session?.token) return;
    const eg = hud.endGame;
    const sig = `${eg.stageLabel}-${eg.placement}-${eg.roundsPlayed}-${hud.standings.length}`;
    if (resultSentRef.current === sig) return;
    resultSentRef.current = sig;
    const token = session.token;
    void apiRecordResult(token, { placement: eg.placement, top4: eg.top4, victory: eg.victory })
      .then((user) => {
        const stored = loadSession();
        if (stored?.token === token) saveSession({ token, user });
        setSession((prev) => (prev && prev.token === token ? { ...prev, user } : prev));
      })
      .catch(() => {});
  }, [hud, session]);

  return (
    <div className="tft-game-viewport relative w-full h-full overflow-hidden bg-black">
      {/* Isolated WebGL 3D Arena Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="tft-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {/* Footage-like edge vignette over the arena */}
      <div
        className="pointer-events-none absolute inset-0 z-[4]"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(0,0,0,0) 48%, rgba(6,8,5,0.22) 78%, rgba(6,8,5,0.48) 100%)',
        }}
      />

      {/* World-to-screen floating HP/Mana bars & damage pops (direct DOM refs) */}
      <div
        ref={overlayRef}
        className="fixed inset-0 pointer-events-none overflow-hidden z-[5]"
      />

      {authReady && !authBypass && !session && (
        <AuthScreen
          defaultName={hud?.playerName && hud.playerName !== '전략가' ? hud.playerName : ''}
          onLogin={handleLogin}
          onSignup={handleSignup}
          onGuest={handleGuest}
        />
      )}

      {hud && hud.screen === 'title' && engine && !mpRoom && (authBypass || session) && (
        <TitleOverlay
          playerName={hud.playerName}
          initialRoomCode={inviteRoomCode}
          publicRooms={publicRooms}
          mpError={mpError}
          account={session?.user ?? null}
          onLogout={session ? handleLogout : undefined}
          onNameChange={(n) => engine.setPlayerName(n)}
          onStart={() => engine.startMatch()}
          onJoinLive={() => {
            setMpError(null);
            // Live rooms always start with AI fill off; the room host can enable it in the lobby.
            mp?.joinLive(hud.playerName, true);
          }}
          onCreateRoom={({ roomName, maxPlayers, isPublic, aiFill: roomAiFill }) => {
            setMpError(null);
            mp?.createRoom({
              playerName: hud.playerName,
              roomName,
              maxPlayers,
              isPublic,
              aiFill: roomAiFill,
            });
          }}
          onJoinRoom={(code) => {
            setMpError(null);
            mp?.joinRoom(code, hud.playerName);
          }}
          onRefreshRooms={refreshRooms}
          aiFill={aiFill}
          onToggleAiFill={toggleAiFill}
          onOpenPenguCustomizer={() => setPenguOpen(true)}
        />
      )}

      {penguOpen && (
        <PenguCustomizer
          config={penguConfig}
          onChange={(next) => setPenguConfig(next)}
          onEmote={(kind) => sceneRef.current?.playTacticianEmote(kind)}
          onClose={() => setPenguOpen(false)}
        />
      )}

      {mpRoom && mpRoom.status === 'waiting' && mp && (
        <MultiplayerLobby
          room={mpRoom}
          selfId={mpSelfId}
          connected={mpConnected}
          errorMsg={mpError}
          onToggleReady={() => mp.setReady(!(mpRoom.players.find((p) => p.id === mpSelfId)?.ready ?? false))}
          onStartMatch={() => mp.startMatch()}
          onLeave={() => {
            mp.leaveRoom();
            refreshRooms();
          }}
          onSendChat={(text) => mp.sendChat(text)}
          serverNow={() => mp.now()}
          aiFill={aiFill}
          onSetAiFill={(enabled) => mp.setRoomAiFill(enabled)}
        />
      )}

      {hud && hud.screen !== 'title' && engine && (
        <>
          <GameHud
            hud={hud}
            onFlipRecord={() => engine.flipRecord()}
            onBlingOffer={(cashOut) => engine.answerBlingOffer(cashOut)}
            onOpenPlanner={() => setPlannerOpen(true)}
            onPause={() => engine.togglePause()}
            onSelectItem={(idx) => engine.selectItem(idx)}
            onEquipOnSelected={() => {
              if (hud.selectedUnitUid) engine.equipSelectedItemOnUnit(hud.selectedUnitUid);
            }}
            onDragEquipItem={(itemIndex, targetUid) => engine.equipItemIndexOnUnit(itemIndex, targetUid)}
            getUnitAtScreenPoint={(x, y) => sceneRef.current?.getUnitAtScreenPoint(x, y) ?? null}
            onItemDragHover={(uid) => sceneRef.current?.setItemDragHover(uid)}
            onScoutPlayer={(id) => engine.scoutPlayer(id)}
            onSellSelected={() => engine.sellSelectedUnit()}
            onCloseSelected={() => engine.selectUnit(null)}
          />

          {mpRoom && mpRoom.status === 'playing' && mp && (
            <InGameRoomBar
              room={mpRoom}
              onSendChat={(text) => mp.sendChat(text)}
              onLeave={() => {
                mp.leaveRoom();
                engine.leaveMultiplayerMatch();
                refreshRooms();
              }}
              serverNow={() => mp.now()}
            />
          )}

          {hud.stageLabel === '1-1' && hud.encounter && <div className="game-hud show-text">{hud.encounter.desc}</div>}

          <ManagerHexSync show={hud.managerHexes} scene={sceneRef.current} />

          {hud.anvilChoice && hud.phase !== 'augment' && (
            <AnvilModal left={hud.anvilLeft} choices={hud.anvilChoice} onChoose={(id) => engine.chooseAnvil(id)} />
          )}

          {hud.phase === 'augment' && (
            <AugmentModal
              hud={hud}
              onChooseAugment={(id) => engine.chooseAugment(id)}
              onRerollAugment={(slotIndex) => engine.rerollAugmentChoices(slotIndex)}
            />
          )}

          {plannerOpen && <TeamPlanner hud={hud} onClose={() => setPlannerOpen(false)} />}

          {hud.phase !== 'augment' && hud.phase !== 'carousel' && hud.stageLabel !== '1-1' && hud.stageLabel !== '1-2' && !hud.anvilChoice && !hud.record?.offer && <ShopDock
            onOpenPlanner={() => setPlannerOpen(true)}
            hud={hud}
            dragSell={dragSell}
            onBuyXp={() => engine.buyXp()}
            onReroll={() => engine.rerollShop()}
            onBuySlot={(idx) => engine.buyShopSlot(idx)}
            onToggleLock={() => engine.toggleShopLock()}
          />}
        </>
      )}

      {hud && hud.screen === 'paused' && engine && (
        <PauseModal
          muted={hud.muted}
          highQuality={hud.highQuality}
          cameraLabel={hud.cameraLabel}
          onToggleMute={() => engine.toggleMute()}
          onToggleQuality={() => engine.toggleQuality()}
          onCycleCamera={() => engine.cycleCamera()}
          onResume={() => engine.togglePause()}
          onRestart={() => engine.startMatch()}
          onTitle={() => {
            if (mpRoom) mp?.leaveRoom();
            engine.leaveMultiplayerMatch();
            refreshRooms();
          }}
        />
      )}

      {hud && hud.screen === 'gameover' && engine && (
        <GameOverModal
          hud={hud}
          onRestart={() => {
            if (mpRoom) mp?.leaveRoom();
            engine.startMatch();
          }}
        />
      )}

      <RotateHint />
    </div>
  );
}

function ManagerHexSync({ show, scene }: { show: boolean; scene: { setManagerHexes: (v: boolean) => void } | null }) {
  useEffect(() => {
    scene?.setManagerHexes(show);
  }, [show, scene]);
  return null;
}
