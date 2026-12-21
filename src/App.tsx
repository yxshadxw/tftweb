import { useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { InGameRoomBar, MultiplayerLobby } from './components/MultiplayerLobby';
import {
  AugmentModal,
  CarouselOverlay,
  GameOverModal,
  PauseModal,
  TitleOverlay,
} from './components/Overlays';
import { ShopDock } from './components/ShopDock';
import { TftArenaScene } from './game/arenaScene';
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
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomState | null>(null);
  const [mpSelfId, setMpSelfId] = useState<string>('');
  const [mpConnected, setMpConnected] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<MultiplayerRoomSummary[]>([]);
  const [inviteRoomCode, setInviteRoomCode] = useState('');

  useEffect(() => {
    const mount = mountRef.current;
    const overlay = overlayRef.current;
    if (!mount || !overlay) return;

    const engine = new TftGameEngine((snap) => setHud(snap));
    engineRef.current = engine;

    const mp = new MultiplayerClient({
      onJoined: (room, selfId) => {
        setMpError(null);
        setMpRoom(room);
        setMpSelfId(selfId);
        if (room.status === 'playing') {
          engine.applyRemoteRoomState(room);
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
        });
      },
      onLeft: () => {
        setMpRoom(null);
        setMpSelfId('');
        setMpError(null);
      },
      onCarouselClaimed: () => {
        // Authoritative room:state broadcast updates carouselOffers
      },
      onCarouselRejected: () => {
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
    void mp.listPublicRooms().then(setPublicRooms);

    const scene = new TftArenaScene(
      mount,
      overlay,
      {
        onSelectUnit: (uid) => engine.selectUnit(uid),
        onMoveUnit: (uid, dest) => engine.moveUnit(uid, dest),
        onPickupOrb: (orbId) => engine.pickupOrb(orbId),
        onPickCarousel: (offerId) => engine.pickCarousel(offerId),
        onEquipOnUnit: (uid) => engine.equipSelectedItemOnUnit(uid),
      },
      (dt) => engine.tick(dt),
    );
    sceneRef.current = scene;

    engine.attachBridge({
      onPhaseChange: (phase, isTitle) => scene.setPhaseState(phase, isTitle),
      onSyncPlanning: (pu, eu) => scene.syncPlanningUnits(pu, eu),
      onSyncCombat: (cu) => scene.syncCombatUnits(cu),
      onRemoveUnit: (uid) => scene.removeUnitVisual(uid),
      onSyncCarousel: (offers) => scene.syncCarousel(offers),
      onSyncOrbs: (orbs) => scene.syncLootOrbs(orbs),
      onSelection: (uid, hasItem) => scene.setSelectionState(uid, hasItem),
      onVfx: (ev) => scene.emitCombatEvent(ev),
      onSwing: (uid) => scene.triggerUnitSwing(uid),
      onCast: (uid, spellKind) => scene.triggerUnitCast(uid, spellKind),
      onFlash: (uid) => scene.triggerUnitFlash(uid),
      onCameraPreset: (preset) => scene.setCameraPreset(preset),
      onHighQuality: (hq) => scene.setHighQuality(hq),
    });

    // Honor ?autostart=1 or ?room=CODE
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam && /^[A-Za-z0-9]{6}$/.test(roomParam.trim())) {
      setInviteRoomCode(roomParam.trim().toUpperCase());
    } else if (params.get('autostart') === '1') {
      engine.startMatch();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }

      const snap = engine.getSnapshot();
      if (snap.screen === 'title') {
        if ((e.key === 'Enter' || e.key === ' ') && !mp.getRoomCode()) {
          e.preventDefault();
          engine.startMatch();
        }
        return;
      }

      const k = e.key.toLowerCase();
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
    if (!hud || !sceneRef.current) return;
    const selfPlayer = hud.players.find((p) => p.isHuman);
    sceneRef.current.setTacticianLabel(hud.playerName, selfPlayer?.hp ?? 100);
  }, [hud]);

  const engine = engineRef.current;
  const mp = mpClientRef.current;
  const refreshRooms = () => {
    if (!mp) return;
    void mp.listPublicRooms().then(setPublicRooms);
  };

  return (
    <div className="tft-game-viewport relative w-full h-full overflow-hidden bg-[#09111a]">
      {/* Isolated WebGL 3D Arena Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="tft-canvas-mount"
        className="absolute inset-0 w-full h-full"
      />

      {/* World-to-screen floating HP/Mana bars & damage pops (direct DOM refs) */}
      <div
        ref={overlayRef}
        className="fixed inset-0 pointer-events-none overflow-hidden z-[5]"
      />

      {hud && hud.screen === 'title' && engine && !mpRoom && (
        <TitleOverlay
          playerName={hud.playerName}
          initialRoomCode={inviteRoomCode}
          publicRooms={publicRooms}
          mpError={mpError}
          onNameChange={(n) => engine.setPlayerName(n)}
          onStart={() => engine.startMatch()}
          onCreateRoom={({ roomName, maxPlayers, isPublic }) => {
            setMpError(null);
            mp?.createRoom({
              playerName: hud.playerName,
              roomName,
              maxPlayers,
              isPublic,
            });
          }}
          onJoinRoom={(code) => {
            setMpError(null);
            mp?.joinRoom(code, hud.playerName);
          }}
          onRefreshRooms={refreshRooms}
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
        />
      )}

      {hud && hud.screen !== 'title' && engine && (
        <>
          <GameHud
            hud={hud}
            onToggleMute={() => engine.toggleMute()}
            onPause={() => engine.togglePause()}
            onSelectItem={(idx) => engine.selectItem(idx)}
            onEquipOnSelected={() => {
              if (hud.selectedUnitUid) engine.equipSelectedItemOnUnit(hud.selectedUnitUid);
            }}
            onUnequipSelectedItem={(itemIndex) => {
              if (hud.selectedUnitUid) engine.unequipItemFromUnit(hud.selectedUnitUid, itemIndex);
            }}
            onDragEquipItem={(itemIndex, targetUid) => engine.equipItemIndexOnUnit(itemIndex, targetUid)}
            getUnitAtScreenPoint={(x, y) => sceneRef.current?.getUnitAtScreenPoint(x, y) ?? null}
            onItemDragHover={(uid) => sceneRef.current?.setItemDragHover(uid)}
            onScoutPlayer={(id) => engine.scoutPlayer(id)}
            onSellSelected={() => engine.sellSelectedUnit()}
            onToggleSelectedLocation={() => engine.toggleSelectedUnitLocation()}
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
            />
          )}

          {hud.phase === 'carousel' && (
            <CarouselOverlay
              hud={hud}
              onPickCarousel={(id) => engine.pickCarousel(id)}
            />
          )}

          {hud.phase === 'augment' && (
            <AugmentModal
              hud={hud}
              onChooseAugment={(id) => engine.chooseAugment(id)}
            />
          )}

          <ShopDock
            hud={hud}
            onBuyXp={() => engine.buyXp()}
            onReroll={() => engine.rerollShop()}
            onBuySlot={(idx) => engine.buyShopSlot(idx)}
            onToggleLock={() => engine.toggleShopLock()}
          />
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
    </div>
  );
}
