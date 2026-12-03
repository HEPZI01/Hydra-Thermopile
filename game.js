/* ==========================================================================
   G0789: HYDRA THERMOPILE — Core Simulation Engine & Level Logic
   Pure Vanilla JavaScript + HTML5 Canvas + Web Audio API
   ========================================================================== */

(() => {
  "use strict";

  // ==================== CONSTANTS & WORLD DIMENSIONS ====================
  const WORLD_W = 1000;
  const WORLD_H = 620;
  const PLAYER_RADIUS = 16;
  const PLAYER_SPEED = 235;
  const PICKUP_RADIUS = 64;
  const INTERACT_RADIUS = 78;
  const STORAGE_KEY_UNLOCK = "hydra_thermopile_l2_unlocked";
  const STORAGE_KEY_PROGRESS = "hydra_thermopile_progress_v2";

  // ==================== DOM REFERENCES ====================
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const menuBgCanvas = document.getElementById("menuBgCanvas");
  const menuBgCtx = menuBgCanvas.getContext("2d");

  const gameplayShell = document.getElementById("gameplay-shell");
  const screens = {
    menu: document.getElementById("screen-menu"),
    briefing: document.getElementById("screen-briefing"),
    levelComplete: document.getElementById("screen-level-complete"),
    victory: document.getElementById("screen-victory"),
    gameover: document.getElementById("screen-gameover"),
    pause: document.getElementById("screen-pause"),
  };

  // HUD Elements
  const hudLevelName = document.getElementById("hud-level-name");
  const hudDifficulty = document.getElementById("hud-difficulty");
  const hudScore = document.getElementById("hud-score");
  const hudTimer = document.getElementById("hud-timer");
  const hudReserveText = document.getElementById("hud-reserve-text");
  const hudReserveBar = document.getElementById("hud-reserve-bar");
  const hudCarried = document.getElementById("hud-carried");
  const hudEmbers = document.getElementById("hud-embers");
  const hudEmpCard = document.getElementById("hud-emp-card");
  const hudEmpStatus = document.getElementById("hud-emp-status");
  const hudSwitches = document.getElementById("hud-switches");
  const hudDoors = document.getElementById("hud-doors");
  const hudFloodgatesWrap = document.getElementById("hud-floodgates-wrap");
  const hudFloodgates = document.getElementById("hud-floodgates");
  const hintBanner = document.getElementById("hint-banner");
  const hintText = document.getElementById("hint-text");
  const empAlertBanner = document.getElementById("emp-alert-banner");
  const empAlertText = document.getElementById("emp-alert-text");

  // Buttons & Controls
  const btnPlayL1 = document.getElementById("btn-play-l1");
  const btnPlayL2 = document.getElementById("btn-play-l2");
  const btnPlayL3 = document.getElementById("btn-play-l3");
  const btnPlayL4 = document.getElementById("btn-play-l4");
  const l2LockLabel = document.getElementById("l2-lock-label");
  const l3LockLabel = document.getElementById("l3-lock-label");
  const l4LockLabel = document.getElementById("l4-lock-label");
  const btnOpenBriefing = document.getElementById("btn-open-briefing");
  const btnMenuSound = document.getElementById("btn-menu-sound");
  const btnBriefingBack = document.getElementById("btn-briefing-back");
  const btnBriefingStart = document.getElementById("btn-briefing-start");
  const btnHint = document.getElementById("btn-hint");
  const btnCloseHint = document.getElementById("btn-close-hint");
  const btnSound = document.getElementById("btn-sound");
  const soundIcon = document.getElementById("sound-icon");
  const btnRestart = document.getElementById("btn-restart");
  const btnPause = document.getElementById("btn-pause");

  const btnProceedL2 = document.getElementById("btn-proceed-l2");
  const btnL1Replay = document.getElementById("btn-l1-replay");
  const btnL1Menu = document.getElementById("btn-l1-menu");
  const btnVicReplayL4 = document.getElementById("btn-vic-replay-l4");
  const btnVicReplay = document.getElementById("btn-vic-replay");
  const btnVicMenu = document.getElementById("btn-vic-menu");
  const btnGoRetry = document.getElementById("btn-go-retry");
  const btnGoMenu = document.getElementById("btn-go-menu");
  const btnPauseResume = document.getElementById("btn-pause-resume");
  const btnPauseBriefing = document.getElementById("btn-pause-briefing");
  const btnPauseRestart = document.getElementById("btn-pause-restart");
  const btnPauseMenu = document.getElementById("btn-pause-menu");

  // Touch Controls
  const touchControlsEl = document.getElementById("touch-controls");
  const joystickBase = document.getElementById("touch-joystick-base");
  const joystickKnob = document.getElementById("touch-joystick-knob");
  const touchBtnCollect = document.getElementById("touch-btn-collect");
  const touchBtnInteract = document.getElementById("touch-btn-interact");

  // ==================== WEB AUDIO SOUND SYNTHESIZER ====================
  const AudioFX = (() => {
    let ctxAudio = null;
    let enabled = true;

    function ensureContext() {
      if (!enabled) return null;
      if (!ctxAudio) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) ctxAudio = new AudioCtx();
      }
      if (ctxAudio && ctxAudio.state === "suspended") {
        ctxAudio.resume().catch(() => {});
      }
      return ctxAudio;
    }

    function playTone(freq, duration, type = "sine", volume = 0.12, slideTo = null, delay = 0) {
      const ac = ensureContext();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        return enabled;
      },
      collect() {
        playTone(540, 0.12, "triangle", 0.14, 880);
        playTone(880, 0.16, "sine", 0.1, 1180, 0.06);
      },
      transfer() {
        playTone(220, 0.25, "sawtooth", 0.08, 440);
        playTone(330, 0.32, "sine", 0.12, 660, 0.06);
      },
      switchOn() {
        playTone(300, 0.07, "square", 0.09, 460);
        playTone(620, 0.22, "triangle", 0.13, 920, 0.05);
      },
      doorOpen() {
        playTone(130, 0.35, "sawtooth", 0.09, 240);
        playTone(260, 0.28, "sine", 0.1, 390, 0.08);
      },
      floodgateClear() {
        playTone(180, 0.22, "triangle", 0.12, 95);
        playTone(420, 0.28, "sine", 0.11, 680, 0.08);
      },
      empWarn() {
        playTone(760, 0.11, "square", 0.07, 680);
      },
      empDischarge() {
        playTone(240, 0.45, "sawtooth", 0.15, 55);
        playTone(900, 0.18, "square", 0.08, 180, 0.02);
      },
      empRestore() {
        playTone(480, 0.12, "sine", 0.1, 640);
        playTone(640, 0.22, "triangle", 0.12, 960, 0.09);
      },
      error() {
        playTone(170, 0.12, "square", 0.09, 130);
        playTone(140, 0.15, "square", 0.09, 100, 0.1);
      },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
          playTone(f, 0.26, "triangle", 0.13, f * 1.02, idx * 0.09);
        });
      },
      lose() {
        [360, 290, 220, 150].forEach((f, idx) => {
          playTone(f, 0.25, "sawtooth", 0.09, f * 0.85, idx * 0.11);
        });
      },
    };
  })();

  // ==================== DETERMINISTIC LEVEL CONFIGURATIONS ====================
  const LEVEL_CONFIGS = {
    1: {
      id: 1,
      name: "LEVEL 1: THE FIRST FLOW",
      difficulty: "EASY",
      timeLimit: 180,
      empEnabled: false,
      maxReserveDisplay: 120,
      playerSpawn: { x: 96, y: 310 },
      generator: { x: 275, y: 310, r: 34, initialEnergy: 0 },
      coreTarget: { x: 890, y: 310, label: "MAIN DISCHARGE CORE" },
      canals: [
        // Braided West -> East delta channels
        { points: [{ x: 24, y: 110 }, { x: 220, y: 110 }, { x: 350, y: 270 }, { x: 480, y: 270 }, { x: 600, y: 110 }, { x: 740, y: 270 }, { x: 976, y: 270 }], width: 52 },
        { points: [{ x: 24, y: 510 }, { x: 220, y: 510 }, { x: 350, y: 350 }, { x: 480, y: 350 }, { x: 600, y: 510 }, { x: 740, y: 350 }, { x: 976, y: 350 }], width: 52 },
        { points: [{ x: 24, y: 310 }, { x: 976, y: 310 }], width: 60 },
      ],
      walls: [
        // Outer perimeter
        { x: 0, y: 0, w: 1000, h: 24 },
        { x: 0, y: 596, w: 1000, h: 24 },
        { x: 0, y: 24, w: 24, h: 572 },
        { x: 976, y: 24, w: 24, h: 572 },
        // Central Bulkhead (Door A sits in y: 250..370)
        { x: 420, y: 24, w: 32, h: 226 },
        { x: 420, y: 370, w: 32, h: 226 },
        // Central Basin aqueduct piers
        { x: 525, y: 196, w: 150, h: 24 },
        { x: 525, y: 400, w: 150, h: 24 },
        // East Bulkhead (Door B sits in y: 240..380)
        { x: 765, y: 24, w: 32, h: 216 },
        { x: 765, y: 380, w: 32, h: 216 },
      ],
      embers: [
        { id: "E1", x: 165, y: 110, value: 30 },
        { id: "E2", x: 165, y: 510, value: 30 },
        { id: "E3", x: 600, y: 110, value: 30 },
        { id: "E4", x: 600, y: 510, value: 30 },
      ],
      switches: [
        { id: "SW-1", x: 335, y: 170, cost: 40, doorId: "DOOR-A", label: "SW-1" },
        { id: "SW-2", x: 600, y: 310, cost: 65, doorId: "DOOR-B", label: "SW-2" },
      ],
      doors: [
        { id: "DOOR-A", x: 420, y: 250, w: 32, h: 120, label: "DOOR-A" },
        { id: "DOOR-B", x: 765, y: 240, w: 32, h: 140, label: "DOOR-B" },
      ],
      floodgates: [],
      hints: [
        "Walk to the glowing amber Cooling Embers in the West canals and press [SPACE] to collect them.",
        "Approach the spinning Thermopile Generator and press [E] to transfer your carried thermal energy.",
        "Click Switch SW-1 (or press [E] near it) to spend 40 TE and open Auxiliary Door A.",
        "Pass through Door A to harvest the remaining 2 embers, deposit at the Generator, and activate SW-2 (65 TE).",
      ],
    },

    2: {
      id: 2,
      name: "LEVEL 2: DELTA OVERLOAD",
      difficulty: "MEDIUM",
      timeLimit: 240,
      empEnabled: true,
      empInterval: 22,
      empWarningLead: 5,
      empLockDuration: 7,
      maxReserveDisplay: 220,
      playerSpawn: { x: 86, y: 310 },
      generator: { x: 215, y: 310, r: 34, initialEnergy: 10 },
      coreTarget: { x: 880, y: 310, label: "DELTA REACTOR NEXUS" },
      canals: [
        // Braided multi-lane aqueduct pathways
        { points: [{ x: 24, y: 105 }, { x: 435, y: 105 }, { x: 575, y: 115 }, { x: 976, y: 115 }], width: 52 },
        { points: [{ x: 24, y: 310 }, { x: 976, y: 310 }], width: 56 },
        { points: [{ x: 24, y: 515 }, { x: 435, y: 515 }, { x: 575, y: 505 }, { x: 976, y: 505 }], width: 52 },
        // Cross-canals linking the three lanes
        { points: [{ x: 105, y: 105 }, { x: 105, y: 515 }], width: 44 },
        { points: [{ x: 350, y: 105 }, { x: 350, y: 515 }], width: 44 },
        { points: [{ x: 560, y: 115 }, { x: 560, y: 505 }], width: 46 },
        { points: [{ x: 695, y: 115 }, { x: 695, y: 505 }], width: 44 },
      ],
      walls: [
        // Outer perimeter
        { x: 0, y: 0, w: 1000, h: 24 },
        { x: 0, y: 596, w: 1000, h: 24 },
        { x: 0, y: 24, w: 24, h: 572 },
        { x: 976, y: 24, w: 24, h: 572 },
        // West Aqueduct Piers
        { x: 145, y: 165, w: 155, h: 26 },
        { x: 145, y: 430, w: 155, h: 26 },
        // Mid-Facility Bulkhead (North open y:60..155, FG-1 y:265..355, South open y:465..560)
        { x: 420, y: 24, w: 30, h: 36 },
        { x: 420, y: 155, w: 30, h: 110 },
        { x: 420, y: 355, w: 30, h: 110 },
        { x: 420, y: 560, w: 30, h: 36 },
        // Central-South Aqueduct Divider (FG-2 at x:515..605, Alternate Open Spillway at x:655..740)
        { x: 450, y: 400, w: 65, h: 28 },
        { x: 605, y: 400, w: 50, h: 28 },
        // East Substation Bulkhead (Doors A, C, B)
        { x: 740, y: 24, w: 32, h: 46 },
        { x: 740, y: 165, w: 32, h: 95 },
        { x: 740, y: 360, w: 32, h: 95 },
        { x: 740, y: 550, w: 32, h: 46 },
        // East Chamber Dividers
        { x: 772, y: 200, w: 204, h: 24 },
        { x: 772, y: 396, w: 204, h: 24 },
      ],
      embers: [
        { id: "E1", x: 105, y: 95, value: 35 },
        { id: "E2", x: 105, y: 525, value: 35 },
        { id: "E3", x: 330, y: 95, value: 35 },
        { id: "E4", x: 875, y: 115, value: 35 },
        { id: "E5", x: 875, y: 505, value: 35 },
        { id: "E6", x: 560, y: 520, value: 35 },
      ],
      switches: [
        { id: "SW-1", x: 345, y: 310, cost: 40, doorId: "DOOR-A", label: "SW-1" },
        { id: "SW-2", x: 575, y: 110, cost: 50, doorId: "DOOR-B", label: "SW-2" },
        { id: "SW-3", x: 575, y: 300, cost: 60, doorId: "DOOR-C", label: "SW-3" },
      ],
      doors: [
        { id: "DOOR-A", x: 740, y: 70, w: 32, h: 95, label: "DOOR-A" },
        { id: "DOOR-C", x: 740, y: 260, w: 32, h: 100, label: "DOOR-C" },
        { id: "DOOR-B", x: 740, y: 455, w: 32, h: 95, label: "DOOR-B" },
      ],
      floodgates: [
        { id: "FG-1", x: 420, y: 265, w: 30, h: 90, cost: 20, label: "FG-1", orientation: "vertical" },
        { id: "FG-2", x: 515, y: 400, w: 90, h: 28, cost: 25, label: "FG-2", orientation: "horizontal" },
      ],
      hints: [
        "Harvest nearby West & South-Central embers first, then deposit them at the Thermopile Generator [E].",
        "Silted Floodgates (FG-1, FG-2) block direct canals. Route around via the North/South/East channels OR clear them with [E]!",
        "Watch the EMP GRID timer: every 22s, an EMP pulse locks ONLY the most recently used switch for 7s before auto-restoring.",
        "Activate all three switches (SW-1, SW-2, SW-3) so all three auxiliary doors are online simultaneously to win!",
      ],
    },

    3: {
      id: 3,
      name: "LEVEL 3: THERMAL CONVERGENCE",
      difficulty: "MEDIUM-HARD",
      timeLimit: 270,
      empEnabled: true,
      empInterval: 20,
      empWarningLead: 5,
      empLockDuration: 7,
      maxReserveDisplay: 255,
      theme: {
        floorBg: "#091122",
        gridColor: "rgba(56, 189, 248, 0.065)",
        canalRim: "#1a3150",
        canalWater: "#0b376b",
        wallFill: "#1c2a44",
        wallStroke: "#3b5882",
        pattern: "vents",
      },
      playerSpawn: { x: 90, y: 310 },
      generator: { x: 240, y: 310, r: 34, initialEnergy: 15 },
      coreTarget: { x: 915, y: 530, label: "CONVERGENCE MANIFOLD" },
      canals: [
        // 3 main interconnected horizontal canal pathways
        { points: [{ x: 24, y: 95 }, { x: 425, y: 95 }, { x: 675, y: 95 }, { x: 976, y: 92 }], width: 50 },
        { points: [{ x: 24, y: 310 }, { x: 675, y: 310 }, { x: 976, y: 238 }], width: 52 },
        { points: [{ x: 24, y: 525 }, { x: 675, y: 525 }, { x: 976, y: 530 }], width: 50 },
        // Interconnecting vertical cross-canals
        { points: [{ x: 110, y: 95 }, { x: 110, y: 525 }], width: 42 },
        { points: [{ x: 365, y: 95 }, { x: 365, y: 525 }], width: 42 },
        { points: [{ x: 565, y: 95 }, { x: 565, y: 525 }], width: 44 },
        { points: [{ x: 680, y: 95 }, { x: 680, y: 525 }], width: 44 },
        { points: [{ x: 680, y: 384 }, { x: 976, y: 384 }], width: 46 },
      ],
      walls: [
        // Outer perimeter
        { x: 0, y: 0, w: 1000, h: 24 },
        { x: 0, y: 596, w: 1000, h: 24 },
        { x: 0, y: 24, w: 24, h: 572 },
        { x: 976, y: 24, w: 24, h: 572 },
        // West Divider Piers
        { x: 150, y: 155, w: 170, h: 26 },
        { x: 150, y: 440, w: 170, h: 26 },
        // Central Bulkhead (Upper open y:56..145, FG-1 y:265..355, Lower open y:475..564)
        { x: 410, y: 24, w: 30, h: 32 },
        { x: 410, y: 145, w: 30, h: 120 },
        { x: 410, y: 355, w: 30, h: 120 },
        { x: 410, y: 564, w: 30, h: 32 },
        // Central-North Braided Pier
        { x: 500, y: 170, w: 140, h: 24 },
        // Central-South Cross-Divider (FG-2 at x:520..610, Open Bypass at x:640..720)
        { x: 440, y: 390, w: 80, h: 28 },
        { x: 610, y: 390, w: 30, h: 28 },
        // East Sector Bulkhead (Doors A, B, C, D)
        { x: 720, y: 24, w: 30, h: 26 },
        { x: 720, y: 134, w: 30, h: 62 },
        { x: 720, y: 280, w: 30, h: 62 },
        { x: 720, y: 426, w: 30, h: 62 },
        { x: 720, y: 572, w: 30, h: 24 },
        // East Chamber Dividers
        { x: 750, y: 152, w: 226, h: 22 },
        { x: 750, y: 298, w: 226, h: 22 },
        { x: 750, y: 444, w: 226, h: 22 },
      ],
      embers: [
        { id: "E1", x: 110, y: 95, value: 30 },
        { id: "E2", x: 110, y: 525, value: 30 },
        { id: "E3", x: 485, y: 95, value: 30 },
        { id: "E4", x: 485, y: 525, value: 30 },
        { id: "E5", x: 675, y: 295, value: 30 },
        { id: "E6", x: 865, y: 92, value: 30 },
        { id: "E7", x: 865, y: 238, value: 30 },
        { id: "E8", x: 865, y: 384, value: 30 },
      ],
      switches: [
        { id: "SW-1", x: 355, y: 225, cost: 40, doorId: "DOOR-A", label: "SW-1" },
        { id: "SW-2", x: 575, y: 110, cost: 45, doorId: "DOOR-B", label: "SW-2" },
        { id: "SW-3", x: 565, y: 305, cost: 55, doorId: "DOOR-C", label: "SW-3" },
        { id: "SW-4", x: 565, y: 515, cost: 60, doorId: "DOOR-D", label: "SW-4" },
      ],
      doors: [
        { id: "DOOR-A", x: 720, y: 50, w: 30, h: 84, label: "DOOR-A", orientation: "vertical" },
        { id: "DOOR-B", x: 720, y: 196, w: 30, h: 84, label: "DOOR-B", orientation: "vertical" },
        { id: "DOOR-C", x: 720, y: 342, w: 30, h: 84, label: "DOOR-C", orientation: "vertical" },
        { id: "DOOR-D", x: 720, y: 488, w: 30, h: 84, label: "DOOR-D", orientation: "vertical" },
      ],
      floodgates: [
        { id: "FG-1", x: 410, y: 265, w: 30, h: 90, cost: 20, label: "FG-1", orientation: "vertical" },
        { id: "FG-2", x: 520, y: 390, w: 90, h: 28, cost: 25, label: "FG-2", orientation: "horizontal" },
      ],
      hints: [
        "5 embers are reachable immediately across the 3 canal lanes (E1–E5). Harvest and deposit them at the Generator [E].",
        "Use the Upper/Lower canals or East spillway to bypass Silted Floodgates FG-1 and FG-2, or clear them with [E].",
        "Opening DOOR-A, DOOR-B, and DOOR-C unlocks inner chambers containing E6, E7, and E8 for your final switches!",
        "EMP pulses strike every 20s and lock ONLY the most recently used switch for 7s before automatically restoring it.",
      ],
    },

    4: {
      id: 4,
      name: "LEVEL 4: HYDRA CORE",
      difficulty: "HARD",
      timeLimit: 320,
      empEnabled: true,
      empInterval: 18,
      empWarningLead: 5,
      empLockDuration: 7,
      maxReserveDisplay: 315,
      finalRestorationRequired: true,
      theme: {
        floorBg: "#060d19",
        gridColor: "rgba(34, 211, 238, 0.07)",
        canalRim: "#132946",
        canalWater: "#082d5a",
        wallFill: "#17253b",
        wallStroke: "#2e4b73",
        pattern: "core",
      },
      playerSpawn: { x: 90, y: 310 },
      generator: { x: 500, y: 310, r: 36, initialEnergy: 15 },
      coreTarget: { x: 500, y: 310, label: "HYDRA CENTRAL CORE" },
      canals: [
        // Radial & braided core network converging at Central Generator (500, 310)
        { points: [{ x: 24, y: 100 }, { x: 976, y: 100 }], width: 48 },
        { points: [{ x: 24, y: 310 }, { x: 976, y: 310 }], width: 54 },
        { points: [{ x: 24, y: 520 }, { x: 976, y: 520 }], width: 48 },
        // Vertical feeder & cross-connect canals
        { points: [{ x: 237, y: 100 }, { x: 237, y: 520 }], width: 44 },
        { points: [{ x: 350, y: 100 }, { x: 350, y: 520 }], width: 44 },
        { points: [{ x: 500, y: 100 }, { x: 500, y: 520 }], width: 46 },
        { points: [{ x: 650, y: 100 }, { x: 650, y: 520 }], width: 44 },
      ],
      walls: [
        // Outer perimeter
        { x: 0, y: 0, w: 1000, h: 24 },
        { x: 0, y: 596, w: 1000, h: 24 },
        { x: 0, y: 24, w: 24, h: 572 },
        { x: 976, y: 24, w: 24, h: 572 },
        // NW Vault (DOOR-A horizontal at x:70..160, y:165..191)
        { x: 24, y: 165, w: 46, h: 26 },
        { x: 160, y: 165, w: 34, h: 26 },
        { x: 170, y: 24, w: 24, h: 141 },
        // SW Vault (DOOR-B horizontal at x:70..160, y:429..455)
        { x: 24, y: 429, w: 46, h: 26 },
        { x: 160, y: 429, w: 34, h: 26 },
        { x: 170, y: 455, w: 24, h: 141 },
        // West Bulkhead (NW open y:60..145, FG-1 y:265..355, SW open y:475..560)
        { x: 280, y: 24, w: 28, h: 36 },
        { x: 280, y: 145, w: 28, h: 120 },
        { x: 280, y: 355, w: 28, h: 120 },
        { x: 280, y: 560, w: 28, h: 36 },
        // Central-North Pier (FG-2 at x:460..540, Open bypasses at x:308..390 & x:610..692)
        { x: 390, y: 175, w: 70, h: 26 },
        { x: 540, y: 175, w: 70, h: 26 },
        // Central-South Pier (FG-3 at x:460..540, Open bypasses at x:308..390 & x:610..692)
        { x: 390, y: 419, w: 70, h: 26 },
        { x: 540, y: 419, w: 70, h: 26 },
        // East Bulkhead (Doors C, D, E)
        { x: 692, y: 24, w: 30, h: 36 },
        { x: 692, y: 145, w: 30, h: 120 },
        { x: 692, y: 355, w: 30, h: 120 },
        { x: 692, y: 560, w: 30, h: 36 },
        // East Chamber Dividers
        { x: 722, y: 188, w: 254, h: 24 },
        { x: 722, y: 408, w: 254, h: 24 },
      ],
      embers: [
        { id: "E1", x: 105, y: 90, value: 30 },
        { id: "E2", x: 105, y: 525, value: 30 },
        { id: "E3", x: 237, y: 95, value: 30 },
        { id: "E4", x: 237, y: 520, value: 30 },
        { id: "E5", x: 350, y: 100, value: 30 },
        { id: "E6", x: 650, y: 100, value: 30 },
        { id: "E7", x: 350, y: 520, value: 30 },
        { id: "E8", x: 650, y: 520, value: 30 },
        { id: "E9", x: 865, y: 102, value: 30 },
        { id: "E10", x: 865, y: 515, value: 30 },
      ],
      switches: [
        { id: "SW-1", x: 235, y: 225, cost: 35, doorId: "DOOR-A", label: "SW-1" },
        { id: "SW-2", x: 235, y: 395, cost: 40, doorId: "DOOR-B", label: "SW-2" },
        { id: "SW-3", x: 500, y: 95, cost: 50, doorId: "DOOR-C", label: "SW-3" },
        { id: "SW-4", x: 625, y: 310, cost: 60, doorId: "DOOR-D", label: "SW-4" },
        { id: "SW-5", x: 500, y: 520, cost: 55, doorId: "DOOR-E", label: "SW-5" },
      ],
      doors: [
        { id: "DOOR-A", x: 70, y: 165, w: 90, h: 26, label: "DOOR-A", orientation: "horizontal" },
        { id: "DOOR-B", x: 70, y: 429, w: 90, h: 26, label: "DOOR-B", orientation: "horizontal" },
        { id: "DOOR-C", x: 692, y: 60, w: 30, h: 85, label: "DOOR-C", orientation: "vertical" },
        { id: "DOOR-D", x: 692, y: 265, w: 30, h: 90, label: "DOOR-D", orientation: "vertical" },
        { id: "DOOR-E", x: 692, y: 475, w: 30, h: 85, label: "DOOR-E", orientation: "vertical" },
      ],
      floodgates: [
        { id: "FG-1", x: 280, y: 265, w: 28, h: 90, cost: 20, label: "FG-1", orientation: "vertical" },
        { id: "FG-2", x: 460, y: 175, w: 80, h: 26, cost: 20, label: "FG-2", orientation: "horizontal" },
        { id: "FG-3", x: 460, y: 419, w: 80, h: 26, cost: 25, label: "FG-3", orientation: "horizontal" },
      ],
      hints: [
        "6 embers (E3–E8) are reachable in the main canals. Collect & deposit them at the Central Generator (500, 310)!",
        "Every Silted Floodgate (FG-1, FG-2, FG-3) has open alternate routes around it, or can be cleared with [E].",
        "Opening DOOR-A, DOOR-B, DOOR-C, and DOOR-E reveals vault embers (E1, E2, E9, E10) to power all 5 switches.",
        "FINAL OBJECTIVE: Once all 5 doors are online simultaneously, return to the Central Generator and press [E] to complete Hydra Core Restoration!",
      ],
    },
  };

  // ==================== MUTABLE GAME STATE ====================
  const state = {
    mode: "menu", // menu | briefing | playing | paused | levelComplete | victory | gameover
    previousModeBeforeBriefing: "menu",
    currentLevelId: 1,
    progress: {
      unlockedLevel: 1,
      completedLevels: [],
      levelScores: { 1: 0, 2: 0, 3: 0, 4: 0 },
    },
    score: 0,
    timeRemaining: 180,
    simTime: 0,
    hintCollapsed: false,
    manualHintIndex: 0,
    completionPending: false,
    completionTimer: 0,
    finalRestorationReady: false,
    finalRestored: false,
    screenShake: 0,

    // Player
    player: {
      x: 96,
      y: 310,
      vx: 0,
      vy: 0,
      angle: 0,
      carriedThermal: 0,
      stepWave: 0,
    },

    // Active level entities
    generator: null,
    embers: [],
    switches: [],
    doors: [],
    floodgates: [],
    walls: [],
    canals: [],
    coreTarget: null,

    // EMP state (Level 2)
    emp: {
      enabled: false,
      cooldown: 22,
      interval: 22,
      warningLead: 5,
      lockDuration: 7,
      lastUsedSwitchId: null,
      lockedSwitchId: null,
      lockTimer: 0,
      warningActive: false,
      warnBeepTick: 0,
      shockwaveRadius: 0,
      shockwaveAlpha: 0,
    },

    // Visual VFX arrays
    particles: [],
    energyArcs: [],
    floatingTexts: [],
    hoverSwitchId: null,

    // Input state
    keys: Object.create(null),
    joystick: { active: false, dx: 0, dy: 0, touchId: null },
  };

  // ==================== INITIALIZATION & PERSISTENCE ====================
  function loadProgress() {
    const base = {
      unlockedLevel: 1,
      completedLevels: [],
      levelScores: { 1: 0, 2: 0, 3: 0, 4: 0 },
    };
    try {
      const raw = localStorage.getItem(STORAGE_KEY_PROGRESS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          base.unlockedLevel = Math.max(1, Math.min(4, Number(parsed.unlockedLevel) || 1));
          if (Array.isArray(parsed.completedLevels)) {
            base.completedLevels = parsed.completedLevels.filter((n) => [1, 2, 3, 4].includes(n));
          }
          if (parsed.levelScores && typeof parsed.levelScores === "object") {
            for (const id of [1, 2, 3, 4]) {
              base.levelScores[id] = Math.max(0, Number(parsed.levelScores[id]) || 0);
            }
          }
        }
      } else if (localStorage.getItem(STORAGE_KEY_UNLOCK) === "1") {
        // Migrate legacy v1 unlock flag
        base.unlockedLevel = 2;
        base.completedLevels = [1];
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
    state.progress = base;
    updateMenuUnlockUI();
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY_PROGRESS, JSON.stringify(state.progress));
      if (state.progress.unlockedLevel >= 2) {
        localStorage.setItem(STORAGE_KEY_UNLOCK, "1");
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }

  function recordLevelCompletion(levelId, score) {
    if (!state.progress.completedLevels.includes(levelId)) {
      state.progress.completedLevels.push(levelId);
    }
    if (score > (state.progress.levelScores[levelId] || 0)) {
      state.progress.levelScores[levelId] = score;
    }
    if (levelId < 4 && state.progress.unlockedLevel < levelId + 1) {
      state.progress.unlockedLevel = levelId + 1;
    }
    saveProgress();
    updateMenuUnlockUI();
  }

  function updateMenuUnlockUI() {
    const cards = [
      { id: 1, btn: btnPlayL1, lockLabel: null, ctaEl: document.getElementById("l1-cta") },
      { id: 2, btn: btnPlayL2, lockLabel: l2LockLabel, ctaEl: l2LockLabel },
      { id: 3, btn: btnPlayL3, lockLabel: l3LockLabel, ctaEl: l3LockLabel },
      { id: 4, btn: btnPlayL4, lockLabel: l4LockLabel, ctaEl: l4LockLabel },
    ];

    for (const item of cards) {
      const unlocked = state.progress.unlockedLevel >= item.id;
      const completed = state.progress.completedLevels.includes(item.id);
      const best = state.progress.levelScores[item.id] || 0;
      const doneBadge = document.getElementById(`l${item.id}-done-badge`);
      const bestTag = document.getElementById(`l${item.id}-best-score`);

      if (doneBadge) {
        doneBadge.classList.toggle("hidden", !completed);
      }
      if (bestTag) {
        bestTag.textContent = best > 0 ? `BEST: ${best}` : "";
      }

      item.btn.classList.toggle("completed", completed);

      if (unlocked) {
        item.btn.classList.remove("locked");
        item.btn.classList.add("unlocked");
        item.btn.disabled = false;
        item.ctaEl.textContent = completed ? "REPLAY ▶" : "DEPLOY ▶";
        item.ctaEl.classList.remove("locked-cta");
      } else {
        item.btn.classList.add("locked");
        item.btn.classList.remove("unlocked");
        item.btn.disabled = true;
        item.ctaEl.textContent = `🔒 COMPLETE LEVEL ${item.id - 1} TO UNLOCK`;
        item.ctaEl.classList.add("locked-cta");
      }
    }
  }

  function setupCanvasHiDPI() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = WORLD_W * dpr;
    canvas.height = WORLD_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    menuBgCanvas.width = window.innerWidth;
    menuBgCanvas.height = window.innerHeight;
  }

  function detectTouchDevice() {
    const hasTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (hasTouch || window.innerWidth <= 820) {
      touchControlsEl.classList.add("visible");
    }
  }

  // ==================== LEVEL LOADING ====================
  function startLevel(levelId) {
    const cfg = LEVEL_CONFIGS[levelId];
    if (!cfg) return;

    state.currentLevelId = levelId;
    state.score = 0;
    state.timeRemaining = cfg.timeLimit;
    state.simTime = 0;
    state.completionPending = false;
    state.completionTimer = 0;
    state.finalRestorationReady = false;
    state.finalRestored = false;
    state.screenShake = 0;
    state.manualHintIndex = 0;
    state.hintCollapsed = false;
    hintBanner.classList.remove("collapsed");

    state.player = {
      x: cfg.playerSpawn.x,
      y: cfg.playerSpawn.y,
      vx: 0,
      vy: 0,
      angle: 0,
      carriedThermal: 0,
      stepWave: 0,
    };

    state.generator = {
      x: cfg.generator.x,
      y: cfg.generator.y,
      r: cfg.generator.r,
      energy: cfg.generator.initialEnergy,
      rotorAngle: 0,
      pulse: 0,
    };

    state.embers = cfg.embers.map((e, idx) => ({
      ...e,
      collected: false,
      bobOffset: idx * 1.4,
    }));

    state.switches = cfg.switches.map((s) => ({
      ...s,
      on: false,
      empLocked: false,
      animPulse: 0,
    }));

    state.doors = cfg.doors.map((d) => ({
      ...d,
      open: false,
      openProgress: 0, // 0 = closed, 1 = fully open
    }));

    state.floodgates = cfg.floodgates.map((fg) => ({
      ...fg,
      cleared: false,
      clearProgress: 0,
    }));

    state.walls = cfg.walls.map((w) => ({ ...w }));
    state.canals = cfg.canals.map((c) => ({ ...c }));
    state.coreTarget = { ...cfg.coreTarget };

    state.emp = {
      enabled: cfg.empEnabled,
      cooldown: cfg.empInterval || 22,
      interval: cfg.empInterval || 22,
      warningLead: cfg.empWarningLead || 5,
      lockDuration: cfg.empLockDuration || 7,
      lastUsedSwitchId: null,
      lockedSwitchId: null,
      lockTimer: 0,
      warningActive: false,
      warnBeepTick: 0,
      shockwaveRadius: 0,
      shockwaveAlpha: 0,
    };

    state.particles = [];
    state.energyArcs = [];
    state.floatingTexts = [];
    state.keys = Object.create(null);

    showScreen("playing");
    updateGuidedHint();
    syncHUD();
  }

  function showScreen(mode) {
    state.mode = mode;
    Object.values(screens).forEach((el) => el.classList.remove("active"));

    if (mode === "playing" || mode === "paused") {
      gameplayShell.classList.remove("hidden");
    } else {
      gameplayShell.classList.add("hidden");
    }

    if (mode !== "playing") {
      empAlertBanner.classList.add("hidden");
    }

    if (mode === "menu") screens.menu.classList.add("active");
    if (mode === "briefing") screens.briefing.classList.add("active");
    if (mode === "paused") screens.pause.classList.add("active");
    if (mode === "levelComplete") screens.levelComplete.classList.add("active");
    if (mode === "victory") screens.victory.classList.add("active");
    if (mode === "gameover") screens.gameover.classList.add("active");
  }

  // ==================== COLLISION & GEOMETRY HELPERS ====================
  function circleRectOverlap(cx, cy, cr, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function resolveCircleRect(entity, radius, rect) {
    const closestX = Math.max(rect.x, Math.min(entity.x, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(entity.y, rect.y + rect.h));
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= radius * radius) return;

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const overlap = radius - dist;
      entity.x += (dx / dist) * overlap;
      entity.y += (dy / dist) * overlap;
    } else {
      // Center is inside rect: push out along shortest axis
      const leftPen = entity.x - rect.x;
      const rightPen = rect.x + rect.w - entity.x;
      const topPen = entity.y - rect.y;
      const bottomPen = rect.y + rect.h - entity.y;
      const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
      if (minPen === leftPen) entity.x = rect.x - radius;
      else if (minPen === rightPen) entity.x = rect.x + rect.w + radius;
      else if (minPen === topPen) entity.y = rect.y - radius;
      else entity.y = rect.y + rect.h + radius;
    }
  }

  function resolvePlayerCollisions() {
    const p = state.player;
    // Solid walls
    for (const w of state.walls) {
      resolveCircleRect(p, PLAYER_RADIUS, w);
    }
    // Closed or closing auxiliary doors
    for (const d of state.doors) {
      if (!d.open && d.openProgress < 0.75) {
        resolveCircleRect(p, PLAYER_RADIUS, d);
      }
    }
    // Uncleared silted floodgates
    for (const fg of state.floodgates) {
      if (!fg.cleared) {
        resolveCircleRect(p, PLAYER_RADIUS, fg);
      }
    }
    // Solid inner core of Thermopile Generator
    const g = state.generator;
    const dx = p.x - g.x;
    const dy = p.y - g.y;
    const minDist = PLAYER_RADIUS + g.r * 0.72;
    const dist = Math.hypot(dx, dy);
    if (dist < minDist && dist > 0.001) {
      p.x = g.x + (dx / dist) * minDist;
      p.y = g.y + (dy / dist) * minDist;
    }
  }

  function distToRect(px, py, rect) {
    const cx = Math.max(rect.x, Math.min(px, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(py, rect.y + rect.h));
    return Math.hypot(px - cx, py - cy);
  }

  // ==================== VFX HELPERS ====================
  function spawnParticles(x, y, color, count = 14, speed = 110, life = 0.6) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      state.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 2 + Math.random() * 3,
        color,
        life,
        maxLife: life,
      });
    }
  }

  function addFloatingText(x, y, text, color = "#67e8f9") {
    state.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 1.35,
      maxLife: 1.35,
    });
  }

  function spawnEnergyArc(x1, y1, x2, y2, color = "#22d3ee") {
    state.energyArcs.push({
      x1,
      y1,
      x2,
      y2,
      color,
      progress: 0,
      duration: 0.42,
    });
  }

  // ==================== PLAYER ACTIONS & MECHANICS ====================
  function collectNearbyEmbers() {
    if (state.mode !== "playing" || state.completionPending) return false;
    const p = state.player;
    let collectedAny = false;

    for (const ember of state.embers) {
      if (ember.collected) continue;
      if (Math.hypot(p.x - ember.x, p.y - ember.y) <= PICKUP_RADIUS) {
        ember.collected = true;
        p.carriedThermal += ember.value;
        state.score += 100;
        collectedAny = true;

        spawnParticles(ember.x, ember.y, "#fbbf24", 18, 130, 0.65);
        spawnEnergyArc(ember.x, ember.y, p.x, p.y, "#fbbf24");
        addFloatingText(ember.x, ember.y - 18, `+${ember.value} THERMAL`, "#fbbf24");
        AudioFX.collect();
      }
    }

    if (collectedAny) {
      updateGuidedHint();
      syncHUD();
    }
    return collectedAny;
  }

  function transferToGenerator() {
    const p = state.player;
    const g = state.generator;
    if (Math.hypot(p.x - g.x, p.y - g.y) > INTERACT_RADIUS + g.r * 0.4) {
      return false;
    }

    // If carried embers exist, always deposit them first
    if (p.carriedThermal > 0) {
      const amount = p.carriedThermal;
      g.energy += amount;
      g.pulse = 1;
      p.carriedThermal = 0;
      state.score += amount * 3;

      spawnEnergyArc(p.x, p.y, g.x, g.y, "#22d3ee");
      spawnParticles(g.x, g.y, "#22d3ee", 22, 150, 0.75);
      addFloatingText(g.x, g.y - 46, `+${amount} TE STORED`, "#22d3ee");
      AudioFX.transfer();
      updateGuidedHint();
      syncHUD();
      if (state.finalRestorationReady) {
        triggerFinalCoreRestoration();
      }
      return true;
    }

    // Level 4 Final Generator Restoration Sequence
    if (LEVEL_CONFIGS[state.currentLevelId].finalRestorationRequired) {
      const allDoorsOpen = state.doors.every((d) => d.open);
      const allSwitchesOnline = state.switches.every((s) => s.on && !s.empLocked);
      if (allDoorsOpen && allSwitchesOnline) {
        triggerFinalCoreRestoration();
        return true;
      }
      if (state.doors.every((d) => d.open || state.emp.lockedSwitchId)) {
        addFloatingText(g.x, g.y - 46, "RESTORE ALL 5 DOORS FIRST", "#fbbf24");
        AudioFX.error();
        return true;
      }
    }

    addFloatingText(g.x, g.y - 45, "NO CARRIED EMBERS", "#94a3b8");
    AudioFX.error();
    return true;
  }

  function triggerFinalCoreRestoration() {
    if (state.completionPending || state.finalRestored) return;
    const allDoorsOpen = state.doors.every((d) => d.open);
    const allSwitchesOnline = state.switches.every((s) => s.on && !s.empLocked);
    if (!allDoorsOpen || !allSwitchesOnline) {
      addFloatingText(state.generator.x, state.generator.y - 48, "WAIT FOR EMP RECOVERY!", "#c084fc");
      AudioFX.error();
      return;
    }

    state.finalRestored = true;
    state.completionPending = true;
    state.completionTimer = 1.4;
    const restorationBonus = 500;
    const timeBonus = Math.round(state.timeRemaining * 5);
    state.score += restorationBonus + timeBonus;
    state.generator.pulse = 1.5;

    spawnParticles(state.generator.x, state.generator.y, "#22d3ee", 40, 210, 1.1);
    spawnParticles(state.generator.x, state.generator.y, "#fbbf24", 26, 170, 0.95);
    addFloatingText(
      state.generator.x,
      state.generator.y - 52,
      `HYDRA CORE RESTORED! +${restorationBonus + timeBonus}`,
      "#34d399"
    );
    AudioFX.win();
    syncHUD();
  }

  function operateSwitch(sw) {
    if (state.mode !== "playing" || state.completionPending) return;

    // EMP Lock check
    if (sw.empLocked) {
      addFloatingText(sw.x, sw.y - 26, `EMP LOCKED (${state.emp.lockTimer.toFixed(1)}s)`, "#c084fc");
      spawnParticles(sw.x, sw.y, "#c084fc", 8, 70, 0.4);
      AudioFX.error();
      return;
    }

    // Already active check (latches ON so player cannot waste energy)
    if (sw.on) {
      addFloatingText(sw.x, sw.y - 24, `${sw.label} ALREADY ONLINE`, "#34d399");
      return;
    }

    // Energy sufficiency check
    if (state.generator.energy < sw.cost) {
      const needed = sw.cost - state.generator.energy;
      addFloatingText(sw.x, sw.y - 26, `NEED +${needed} TE`, "#f87171");
      AudioFX.error();
      return;
    }

    // Activate switch and open linked door
    state.generator.energy -= sw.cost;
    sw.on = true;
    sw.animPulse = 1;
    state.emp.lastUsedSwitchId = sw.id;
    state.score += 200;

    const door = state.doors.find((d) => d.id === sw.doorId);
    if (door) {
      door.open = true;
      spawnEnergyArc(sw.x, sw.y, door.x + door.w / 2, door.y + door.h / 2, "#34d399");
      AudioFX.doorOpen();
    }

    spawnEnergyArc(state.generator.x, state.generator.y, sw.x, sw.y, "#22d3ee");
    spawnParticles(sw.x, sw.y, "#34d399", 18, 125, 0.65);
    addFloatingText(sw.x, sw.y - 26, `${sw.label} ON (-${sw.cost} TE)`, "#34d399");
    AudioFX.switchOn();

    updateGuidedHint();
    syncHUD();
    checkWinCondition();
  }

  function clearFloodgate(fg) {
    if (fg.cleared) return false;
    const p = state.player;
    if (distToRect(p.x, p.y, fg) > INTERACT_RADIUS) {
      addFloatingText(fg.x + fg.w / 2, fg.y - 14, "MOVE CLOSER TO CLEAR", "#fbbf24");
      AudioFX.error();
      return true;
    }

    if (state.generator.energy < fg.cost) {
      addFloatingText(fg.x + fg.w / 2, fg.y - 14, `NEED ${fg.cost} TE`, "#f87171");
      AudioFX.error();
      return true;
    }

    state.generator.energy -= fg.cost;
    fg.cleared = true;
    state.score += 120;

    const cx = fg.x + fg.w / 2;
    const cy = fg.y + fg.h / 2;
    spawnEnergyArc(state.generator.x, state.generator.y, cx, cy, "#22d3ee");
    spawnParticles(cx, cy, "#b45309", 24, 140, 0.7);
    spawnParticles(cx, cy, "#38bdf8", 16, 120, 0.65);
    addFloatingText(cx, cy - 20, `${fg.label} CLEARED (-${fg.cost} TE)`, "#22d3ee");
    AudioFX.floodgateClear();
    updateGuidedHint();
    syncHUD();
    return true;
  }

  function performContextInteract() {
    if (state.mode !== "playing" || state.completionPending) return;
    const p = state.player;
    const g = state.generator;

    // Collect all actionable targets in range and interact with the closest one
    const candidates = [];

    const genDist = Math.hypot(p.x - g.x, p.y - g.y) - g.r * 0.4;
    if (genDist <= INTERACT_RADIUS) {
      const genReady = p.carriedThermal > 0 || state.finalRestorationReady;
      candidates.push({
        dist: genReady ? Math.max(0, genDist) : genDist + 50,
        action: () => transferToGenerator(),
      });
    }

    for (const sw of state.switches) {
      const d = Math.hypot(p.x - sw.x, p.y - sw.y);
      if (d <= INTERACT_RADIUS) {
        candidates.push({
          dist: sw.on && !sw.empLocked ? d + 60 : d,
          action: () => operateSwitch(sw),
        });
      }
    }

    for (const fg of state.floodgates) {
      if (fg.cleared) continue;
      const d = distToRect(p.x, p.y, fg);
      if (d <= INTERACT_RADIUS) {
        candidates.push({
          dist: d,
          action: () => clearFloodgate(fg),
        });
      }
    }

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.dist - b.dist);
      candidates[0].action();
      return;
    }

    // Fallback: if next to an ember and pressing E, collect it cleanly too
    collectNearbyEmbers();
  }

  function handleCanvasPointer(clientX, clientY) {
    if (state.mode !== "playing" || state.completionPending) return;
    const rect = canvas.getBoundingClientRect();
    const wx = ((clientX - rect.left) / rect.width) * WORLD_W;
    const wy = ((clientY - rect.top) / rect.height) * WORLD_H;

    // Click on any switch directly (remote facility grid link)
    for (const sw of state.switches) {
      if (Math.hypot(wx - sw.x, wy - sw.y) <= 28) {
        operateSwitch(sw);
        return;
      }
    }

    // Click on Generator if player is near it
    const g = state.generator;
    if (Math.hypot(wx - g.x, wy - g.y) <= g.r + 14) {
      if (!transferToGenerator()) {
        addFloatingText(g.x, g.y - 45, "WALK CLOSER TO DEPOSIT [E]", "#22d3ee");
      }
      return;
    }

    // Click on Floodgate if player is near it
    for (const fg of state.floodgates) {
      if (!fg.cleared && distToRect(wx, wy, fg) <= 22) {
        clearFloodgate(fg);
        return;
      }
    }

    // Click on Ember if player is near it
    for (const ember of state.embers) {
      if (!ember.collected && Math.hypot(wx - ember.x, wy - ember.y) <= 28) {
        if (!collectNearbyEmbers()) {
          addFloatingText(ember.x, ember.y - 20, "MOVE CLOSER [SPACE]", "#fbbf24");
        }
        return;
      }
    }
  }

  // ==================== EMP PULSE SYSTEM (LEVEL 2) ====================
  function updateEMPSystem(dt) {
    const emp = state.emp;
    if (!emp.enabled) return;

    // Update shockwave visual
    if (emp.shockwaveAlpha > 0) {
      emp.shockwaveRadius += 780 * dt;
      emp.shockwaveAlpha = Math.max(0, emp.shockwaveAlpha - dt * 1.15);
    }

    // Active lock countdown
    if (emp.lockedSwitchId) {
      emp.lockTimer -= dt;
      if (emp.lockTimer <= 0) {
        const restored = state.switches.find((s) => s.id === emp.lockedSwitchId);
        if (restored) {
          restored.empLocked = false;
          const door = state.doors.find((d) => d.id === restored.doorId);
          if (door && restored.on) {
            door.open = true;
          }
          spawnParticles(restored.x, restored.y, "#34d399", 18, 120, 0.65);
          addFloatingText(restored.x, restored.y - 28, `${restored.label} RESTORED!`, "#34d399");
          AudioFX.empRestore();
        }
        emp.lockedSwitchId = null;
        emp.lockTimer = 0;
        checkWinCondition();
      }
    }

    // Next EMP pulse timer
    emp.cooldown -= dt;

    if (emp.cooldown <= emp.warningLead && emp.cooldown > 0) {
      emp.warningActive = true;
      emp.warnBeepTick -= dt;
      if (emp.warnBeepTick <= 0) {
        emp.warnBeepTick = 1.0;
        AudioFX.empWarn();
      }
      empAlertBanner.classList.remove("hidden");
      const targetName = emp.lastUsedSwitchId || "NONE";
      empAlertText.textContent = `EMP PULSE IN ${emp.cooldown.toFixed(1)}s — AT RISK: ${targetName}`;
    } else if (!emp.lockedSwitchId) {
      emp.warningActive = false;
      empAlertBanner.classList.add("hidden");
    }

    if (emp.cooldown <= 0) {
      triggerEMPPulse();
      emp.cooldown = emp.interval;
      emp.warningActive = false;
    }
  }

  function triggerEMPPulse() {
    const emp = state.emp;
    emp.shockwaveRadius = 20;
    emp.shockwaveAlpha = 0.95;
    state.screenShake = 0.25;
    AudioFX.empDischarge();

    // Only lock the MOST RECENTLY USED switch
    const target = state.switches.find((s) => s.id === emp.lastUsedSwitchId);
    if (target) {
      target.empLocked = true;
      emp.lockedSwitchId = target.id;
      emp.lockTimer = emp.lockDuration;

      // Temporarily take linked door offline until switch restores
      const door = state.doors.find((d) => d.id === target.doorId);
      if (door) {
        door.open = false;
      }

      spawnParticles(target.x, target.y, "#c084fc", 24, 150, 0.8);
      addFloatingText(target.x, target.y - 30, `EMP LOCKED (${emp.lockDuration}s)`, "#c084fc");
      empAlertBanner.classList.remove("hidden");
      empAlertText.textContent = `EMP DISCHARGED — ${target.label} LOCKED (${emp.lockDuration.toFixed(1)}s)`;
    } else {
      addFloatingText(state.generator.x, state.generator.y - 52, "EMP PULSE: NO ACTIVE SWITCH", "#c084fc");
    }

    syncHUD();
  }

  // ==================== WIN / LOSS & GUIDED HINTS ====================
  function checkWinCondition() {
    if (state.completionPending || state.mode !== "playing") return;
    const cfg = LEVEL_CONFIGS[state.currentLevelId];
    const allDoorsOpen = state.doors.every((d) => d.open);
    const allSwitchesOnline = state.switches.every((s) => s.on && !s.empLocked);

    if (allDoorsOpen && allSwitchesOnline) {
      if (cfg.finalRestorationRequired && !state.finalRestored) {
        if (!state.finalRestorationReady) {
          state.finalRestorationReady = true;
          state.generator.pulse = 1.2;
          spawnParticles(state.generator.x, state.generator.y, "#fbbf24", 24, 150, 0.85);
          addFloatingText(
            state.generator.x,
            state.generator.y - 52,
            "ALL DOORS ONLINE! RESTORE CORE [E]",
            "#fbbf24"
          );
          AudioFX.empRestore();
          updateGuidedHint();
        }
        return;
      }

      state.completionPending = true;
      state.completionTimer = 1.25;
      const timeBonus = Math.round(state.timeRemaining * 5);
      state.score += timeBonus;
      spawnParticles(state.coreTarget.x, state.coreTarget.y, "#22d3ee", 36, 190, 1.0);
      addFloatingText(state.coreTarget.x, state.coreTarget.y - 36, `GRID ONLINE! +${timeBonus} TIME BONUS`, "#34d399");
      AudioFX.win();
      syncHUD();
    } else if (cfg.finalRestorationRequired) {
      state.finalRestorationReady = false;
    }
  }

  function finishLevelWin() {
    const levelId = state.currentLevelId;
    const collectedCount = state.embers.filter((e) => e.collected).length;
    const totalEmbers = state.embers.length;
    const formattedTime = formatTime(state.timeRemaining);

    recordLevelCompletion(levelId, state.score);

    if (levelId < 4) {
      const nextCfg = LEVEL_CONFIGS[levelId + 1];
      const completionNotes = {
        1: `The First Flow is stabilized! Both auxiliary doors are powered. Level 2: Delta Overload is now unlocked.`,
        2: `Delta Overload stabilized! All three conduits are online. Level 3: Thermal Convergence is now unlocked.`,
        3: `Thermal Convergence restored! All four sectors are linked. Final Sector — Level 4: Hydra Core is now unlocked!`,
      };

      document.getElementById("lc-title").textContent = `LEVEL ${levelId} COMPLETE`;
      document.getElementById("lc-desc").textContent = completionNotes[levelId] || "";
      document.getElementById("l1-stat-score").textContent = state.score;
      document.getElementById("lc-stat-best").textContent = state.progress.levelScores[levelId];
      document.getElementById("l1-stat-time").textContent = formattedTime;
      document.getElementById("l1-stat-embers").textContent = `${collectedCount} / ${totalEmbers}`;
      document.getElementById("l1-stat-reserve").textContent = `${state.generator.energy} TE`;
      btnL1Replay.textContent = `REPLAY LEVEL ${levelId}`;
      btnProceedL2.textContent = `PROCEED TO LEVEL ${levelId + 1}: ${nextCfg.name.split(": ")[1]} ▶`;
      showScreen("levelComplete");
    } else {
      const totalBest = [1, 2, 3, 4].reduce((sum, id) => sum + (state.progress.levelScores[id] || 0), 0);
      document.getElementById("vic-stat-score").textContent = state.score;
      document.getElementById("vic-stat-total").textContent = totalBest;
      document.getElementById("vic-stat-time").textContent = formattedTime;
      document.getElementById("vic-stat-embers").textContent = `${collectedCount} / ${totalEmbers}`;
      document.getElementById("vic-stat-reserve").textContent = `${state.generator.energy} TE`;

      const breakdownEl = document.getElementById("vic-level-breakdown");
      if (breakdownEl) {
        breakdownEl.innerHTML = [1, 2, 3, 4]
          .map(
            (id) =>
              `<div class="breakdown-cell"><span>LEVEL ${id}</span><strong>${state.progress.levelScores[id] || 0}</strong></div>`
          )
          .join("");
      }
      showScreen("victory");
    }
  }

  function triggerGameOver(reason) {
    AudioFX.lose();
    const collectedCount = state.embers.filter((e) => e.collected).length;
    const openDoors = state.doors.filter((d) => d.open).length;
    document.getElementById("gameover-reason").textContent = reason;
    document.getElementById("go-stat-level").textContent = state.currentLevelId;
    document.getElementById("go-stat-score").textContent = state.score;
    document.getElementById("go-stat-doors").textContent = `${openDoors} / ${state.doors.length}`;
    document.getElementById("go-stat-embers").textContent = `${collectedCount} / ${state.embers.length}`;
    showScreen("gameover");
  }

  function updateGuidedHint() {
    const cfg = LEVEL_CONFIGS[state.currentLevelId];
    if (state.currentLevelId === 1) {
      const collected = state.embers.filter((e) => e.collected).length;
      const sw1 = state.switches[0];
      const sw2 = state.switches[1];
      if (collected < 2 && state.player.carriedThermal === 0 && state.generator.energy < 40) {
        hintText.textContent = cfg.hints[0];
      } else if (state.player.carriedThermal > 0) {
        hintText.textContent = cfg.hints[1];
      } else if (!sw1.on) {
        hintText.textContent = cfg.hints[2];
      } else if (!sw2.on) {
        hintText.textContent = cfg.hints[3];
      } else {
        hintText.textContent = "All auxiliary doors powered! Stabilizing discharge core...";
      }
    } else if (cfg.finalRestorationRequired && state.finalRestorationReady) {
      state.hintCollapsed = false;
      hintBanner.classList.remove("collapsed");
      hintText.textContent =
        "FINAL OBJECTIVE: All 5 auxiliary doors are online! Approach the Central Generator (500, 310) and press [E] to complete Hydra Core Restoration!";
    } else {
      hintText.textContent = cfg.hints[state.manualHintIndex % cfg.hints.length];
    }
  }

  function cycleManualHint() {
    const cfg = LEVEL_CONFIGS[state.currentLevelId];
    state.manualHintIndex = (state.manualHintIndex + 1) % cfg.hints.length;
    state.hintCollapsed = false;
    hintBanner.classList.remove("collapsed");
    hintText.textContent = cfg.hints[state.manualHintIndex];
  }

  // ==================== UPDATE SIMULATION LOOP ====================
  function updateSimulation(dt) {
    if (state.mode !== "playing") return;

    state.simTime += dt;
    if (state.screenShake > 0) {
      state.screenShake = Math.max(0, state.screenShake - dt);
    }

    // Handle post-win surge delay before switching screen
    if (state.completionPending) {
      state.completionTimer -= dt;
      updateParticlesAndVFX(dt);
      state.generator.rotorAngle += dt * 5.2;
      if (state.completionTimer <= 0) {
        finishLevelWin();
      }
      return;
    }

    // Countdown timer
    state.timeRemaining -= dt;
    if (state.timeRemaining <= 0) {
      state.timeRemaining = 0;
      syncHUD();
      triggerGameOver("Countdown timer expired before all auxiliary doors could be powered.");
      return;
    }

    // Player movement (Keyboard + Virtual Joystick)
    let mx = 0;
    let my = 0;
    if (state.keys["KeyW"] || state.keys["ArrowUp"]) my -= 1;
    if (state.keys["KeyS"] || state.keys["ArrowDown"]) my += 1;
    if (state.keys["KeyA"] || state.keys["ArrowLeft"]) mx -= 1;
    if (state.keys["KeyD"] || state.keys["ArrowRight"]) mx += 1;

    if (state.joystick.active) {
      mx += state.joystick.dx;
      my += state.joystick.dy;
    }

    const mag = Math.hypot(mx, my);
    if (mag > 0.05) {
      const nx = mx / Math.max(1, mag);
      const ny = my / Math.max(1, mag);
      state.player.vx = nx * PLAYER_SPEED;
      state.player.vy = ny * PLAYER_SPEED;
      state.player.x += state.player.vx * dt;
      state.player.y += state.player.vy * dt;
      state.player.angle = Math.atan2(ny, nx);
      state.player.stepWave += dt * 8;
    } else {
      state.player.vx = 0;
      state.player.vy = 0;
    }

    resolvePlayerCollisions();

    // Animate Generator
    const g = state.generator;
    const speedFactor = 1.4 + Math.min(3.5, g.energy * 0.025);
    g.rotorAngle += dt * speedFactor;
    if (g.pulse > 0) g.pulse = Math.max(0, g.pulse - dt * 2.2);

    // Animate Doors (smooth slide open/close)
    for (const d of state.doors) {
      const target = d.open ? 1 : 0;
      d.openProgress += (target - d.openProgress) * Math.min(1, dt * 8);
    }

    // Animate Floodgates
    for (const fg of state.floodgates) {
      const target = fg.cleared ? 1 : 0;
      fg.clearProgress += (target - fg.clearProgress) * Math.min(1, dt * 6);
    }

    // Animate Switches
    for (const sw of state.switches) {
      if (sw.animPulse > 0) sw.animPulse = Math.max(0, sw.animPulse - dt * 2.5);
    }

    // Update EMP system (Level 2)
    updateEMPSystem(dt);

    // Update VFX
    updateParticlesAndVFX(dt);

    syncHUD();
  }

  function updateParticlesAndVFX(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.94;
      pt.vy *= 0.94;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    for (let i = state.energyArcs.length - 1; i >= 0; i--) {
      const arc = state.energyArcs[i];
      arc.progress += dt / arc.duration;
      if (arc.progress >= 1) state.energyArcs.splice(i, 1);
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floatingTexts.splice(i, 1);
    }
  }

  // ==================== HUD SYNCHRONIZATION ====================
  function formatTime(sec) {
    const clamped = Math.max(0, Math.ceil(sec));
    const m = Math.floor(clamped / 60);
    const s = clamped % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function syncHUD() {
    const cfg = LEVEL_CONFIGS[state.currentLevelId];
    hudLevelName.textContent = cfg.name;
    hudDifficulty.textContent = cfg.difficulty;
    const diffClass = cfg.id === 2 ? " med" : cfg.id === 3 ? " medhard" : cfg.id === 4 ? " hard" : "";
    hudDifficulty.className = "difficulty-pill" + diffClass;

    hudScore.textContent = state.score;
    hudTimer.textContent = formatTime(state.timeRemaining);
    hudTimer.className = "metric-value" + (state.timeRemaining <= 30 ? " timer-low" : "");

    const reserve = state.generator.energy;
    hudReserveText.textContent = `${reserve} TE`;
    const pct = Math.min(100, (reserve / cfg.maxReserveDisplay) * 100);
    hudReserveBar.style.width = `${pct}%`;

    hudCarried.textContent = `+${state.player.carriedThermal} TE`;

    const collected = state.embers.filter((e) => e.collected).length;
    hudEmbers.textContent = `${collected} / ${state.embers.length}`;

    // EMP Status
    hudEmpCard.classList.remove("emp-warning", "emp-active");
    if (!state.emp.enabled) {
      hudEmpStatus.textContent = "DORMANT";
      hudEmpStatus.style.color = "#64748b";
    } else if (state.emp.lockedSwitchId) {
      hudEmpCard.classList.add("emp-active");
      hudEmpStatus.textContent = `LOCK ${state.emp.lockedSwitchId} (${state.emp.lockTimer.toFixed(1)}s)`;
      hudEmpStatus.style.color = "#e9d5ff";
    } else if (state.emp.warningActive) {
      hudEmpCard.classList.add("emp-warning");
      hudEmpStatus.textContent = `WARN ${state.emp.cooldown.toFixed(1)}s`;
      hudEmpStatus.style.color = "#fbbf24";
    } else {
      hudEmpStatus.textContent = `NEXT ${Math.ceil(state.emp.cooldown)}s`;
      hudEmpStatus.style.color = "#22d3ee";
    }

    // Switch Chips
    hudSwitches.innerHTML = state.switches
      .map((sw) => {
        if (sw.empLocked) {
          return `<span class="status-chip emp-locked">${sw.label}: EMP ${state.emp.lockTimer.toFixed(0)}s</span>`;
        }
        return `<span class="status-chip ${sw.on ? "on" : ""}">${sw.label}: ${sw.on ? "ON" : `OFF (${sw.cost})`}</span>`;
      })
      .join("");

    // Door Chips
    hudDoors.innerHTML = state.doors
      .map((d) => `<span class="status-chip ${d.open ? "on" : ""}">${d.label}: ${d.open ? "OPEN" : "SEALED"}</span>`)
      .join("");

    // Floodgate Chips
    if (state.floodgates.length === 0) {
      hudFloodgatesWrap.classList.add("hidden");
    } else {
      hudFloodgatesWrap.classList.remove("hidden");
      hudFloodgates.innerHTML = state.floodgates
        .map(
          (fg) =>
            `<span class="status-chip ${fg.cleared ? "cleared" : "blocked"}">${fg.label}: ${
              fg.cleared ? "CLEARED" : `SILTED (${fg.cost})`
            }</span>`
        )
        .join("");
    }
  }

  // ==================== CANVAS RENDERING ====================
  function renderWorld() {
    const theme = LEVEL_CONFIGS[state.currentLevelId].theme || {};
    ctx.save();
    if (state.screenShake > 0) {
      const mag = state.screenShake * 16;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Industrial Facility Floor & Metallic Grid
    ctx.fillStyle = theme.floorBg || "#0b1320";
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.strokeStyle = theme.gridColor || "rgba(56, 189, 248, 0.055)";
    ctx.lineWidth = 1;
    for (let x = 24; x < WORLD_W - 24; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, WORLD_H - 24);
      ctx.stroke();
    }
    for (let y = 24; y < WORLD_H - 24; y += 40) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(WORLD_W - 24, y);
      ctx.stroke();
    }

    // Level-specific subtle industrial floor markings
    if (theme.pattern === "vents") {
      ctx.strokeStyle = "rgba(245, 158, 11, 0.08)";
      ctx.lineWidth = 2;
      for (const vx of [240, 570, 860]) {
        ctx.beginPath();
        ctx.arc(vx, 310, 88, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (theme.pattern === "core") {
      for (const r of [90, 165, 250]) {
        ctx.strokeStyle = state.finalRestorationReady
          ? "rgba(251, 191, 36, 0.16)"
          : "rgba(34, 211, 238, 0.09)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(500, 310, r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 2. Animated Braided Water Canals
    renderCanals();

    // 3. Power Conduits (Generator -> Switch -> Door)
    renderPowerConduits();

    // 4. Discharge Core Target (East Chamber)
    renderCoreTarget();

    // 5. Aqueduct Walls & Bulkheads
    renderWalls();

    // 6. Silted Floodgates
    renderFloodgates();

    // 7. Auxiliary Doors
    renderDoors();

    // 8. Thermopile Generator
    renderGenerator();

    // 9. Electrical Switches
    renderSwitches();

    // 10. Cooling Embers
    renderEmbers();

    // 11. Player Rig
    renderPlayer();

    // 12. Energy Arcs, Particles, EMP Shockwave & Floating Texts
    renderVFX();

    ctx.restore();
  }

  function renderCanals() {
    const theme = LEVEL_CONFIGS[state.currentLevelId].theme || {};
    for (const canal of state.canals) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Canal metallic trench rim
      ctx.strokeStyle = theme.canalRim || "#162a45";
      ctx.lineWidth = canal.width + 10;
      tracePolyline(canal.points);
      ctx.stroke();

      // Deep blue canal water
      ctx.strokeStyle = theme.canalWater || "#0a335c";
      ctx.lineWidth = canal.width;
      tracePolyline(canal.points);
      ctx.stroke();

      // Inner glowing stream
      ctx.strokeStyle = "rgba(14, 165, 233, 0.25)";
      ctx.lineWidth = canal.width * 0.52;
      tracePolyline(canal.points);
      ctx.stroke();

      // Animated water flow dash streaks
      ctx.strokeStyle = "rgba(103, 232, 249, 0.34)";
      ctx.lineWidth = 3;
      ctx.setLineDash([18, 28]);
      ctx.lineDashOffset = -(state.simTime * 58);
      tracePolyline(canal.points);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();
    }
  }

  function tracePolyline(pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  }

  function renderPowerConduits() {
    const g = state.generator;
    for (const sw of state.switches) {
      const door = state.doors.find((d) => d.id === sw.doorId);
      const isPowered = sw.on && !sw.empLocked;
      const isEmp = sw.empLocked;

      ctx.save();
      ctx.lineWidth = 3;
      ctx.strokeStyle = isEmp
        ? "rgba(192, 132, 252, 0.75)"
        : isPowered
        ? "rgba(34, 211, 238, 0.75)"
        : "rgba(100, 116, 139, 0.35)";

      if (isPowered || isEmp) {
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -(state.simTime * (isEmp ? 90 : 48));
      }

      // Generator -> Switch
      ctx.beginPath();
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(sw.x, sw.y);
      ctx.stroke();

      // Switch -> Door
      if (door) {
        ctx.beginPath();
        ctx.moveTo(sw.x, sw.y);
        ctx.lineTo(door.x + door.w / 2, door.y + door.h / 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function renderCoreTarget() {
    const core = state.coreTarget;
    const allOpen = state.doors.every((d) => d.open);
    ctx.save();
    const glowR = allOpen ? 54 + Math.sin(state.simTime * 5) * 6 : 38;
    const grad = ctx.createRadialGradient(core.x, core.y, 4, core.x, core.y, glowR);
    grad.addColorStop(0, allOpen ? "rgba(52, 211, 153, 0.85)" : "rgba(56, 189, 248, 0.25)");
    grad.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(core.x, core.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = allOpen ? "#34d399" : "#334155";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(core.x, core.y, 24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = allOpen ? "#6ee7b7" : "#475569";
    ctx.font = "700 10px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(allOpen ? "CORE ONLINE" : "CORE STANDBY", core.x, core.y + 42);
    ctx.restore();
  }

  function renderWalls() {
    const theme = LEVEL_CONFIGS[state.currentLevelId].theme || {};
    for (const w of state.walls) {
      ctx.save();
      ctx.fillStyle = theme.wallFill || "#1a283d";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = theme.wallStroke || "#334e70";
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);

      // Subtle metallic bevel highlight
      ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
      ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, 4);
      ctx.restore();
    }
  }

  function renderDoors() {
    for (const d of state.doors) {
      ctx.save();
      const slide = d.openProgress;
      const isHorizontal = d.orientation === "horizontal";

      // Door frame glow
      ctx.strokeStyle = d.open ? "rgba(52, 211, 153, 0.7)" : "rgba(239, 68, 68, 0.5)";
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x, d.y, d.w, d.h);

      if (isHorizontal) {
        // Sliding left & right blast leaves for horizontal doors
        const halfW = d.w / 2;
        const leafW = halfW * (1 - slide * 0.92);
        if (leafW > 2) {
          ctx.fillStyle = d.open ? "#065f46" : "#334155";
          ctx.fillRect(d.x + 1, d.y + 2, leafW, d.h - 4);
          ctx.fillRect(d.x + d.w - leafW - 1, d.y + 2, leafW, d.h - 4);

          ctx.fillStyle = d.open ? "#34d399" : "#f59e0b";
          ctx.fillRect(d.x + leafW - 3, d.y + 5, 3, d.h - 10);
          ctx.fillRect(d.x + d.w - leafW, d.y + 5, 3, d.h - 10);
        }
      } else {
        // Sliding upper & lower blast leaves for vertical doors
        const halfH = d.h / 2;
        const leafH = halfH * (1 - slide * 0.92);
        if (leafH > 2) {
          ctx.fillStyle = d.open ? "#065f46" : "#334155";
          ctx.fillRect(d.x + 2, d.y + 1, d.w - 4, leafH);
          ctx.fillRect(d.x + 2, d.y + d.h - leafH - 1, d.w - 4, leafH);

          // Hazard stripe accent
          ctx.fillStyle = d.open ? "#34d399" : "#f59e0b";
          ctx.fillRect(d.x + 5, d.y + leafH - 4, d.w - 10, 3);
          ctx.fillRect(d.x + 5, d.y + d.h - leafH + 1, d.w - 10, 3);
        }
      }

      // Label badge
      ctx.fillStyle = d.open ? "#34d399" : "#fca5a5";
      ctx.font = "700 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(d.label, d.x + d.w / 2, d.y - 6);
      ctx.restore();
    }
  }

  function renderFloodgates() {
    const p = state.player;
    for (const fg of state.floodgates) {
      ctx.save();
      const cx = fg.x + fg.w / 2;
      const cy = fg.y + fg.h / 2;

      if (!fg.cleared) {
        // Silted barrier
        ctx.fillStyle = "#45270d";
        ctx.fillRect(fg.x, fg.y, fg.w, fg.h);
        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 2;
        ctx.strokeRect(fg.x, fg.y, fg.w, fg.h);

        // Silt texture bars
        ctx.fillStyle = "rgba(245, 158, 11, 0.45)";
        if (fg.orientation === "vertical") {
          for (let y = fg.y + 8; y < fg.y + fg.h - 6; y += 16) {
            ctx.fillRect(fg.x + 4, y, fg.w - 8, 6);
          }
        } else {
          for (let x = fg.x + 8; x < fg.x + fg.w - 6; x += 16) {
            ctx.fillRect(x, fg.y + 4, 6, fg.h - 8);
          }
        }

        const near = distToRect(p.x, p.y, fg) <= INTERACT_RADIUS;
        ctx.fillStyle = near ? "#fde68a" : "#fbbf24";
        ctx.font = "700 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(
          near ? `[E] CLEAR ${fg.label} (${fg.cost} TE)` : `${fg.label}: SILTED (${fg.cost} TE)`,
          cx,
          fg.y - 8
        );
      } else {
        // Cleared sluice outline
        ctx.strokeStyle = "rgba(34, 211, 238, 0.4)";
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(fg.x, fg.y, fg.w, fg.h);
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(103, 232, 249, 0.7)";
        ctx.font = "700 9px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`${fg.label} OPEN`, cx, fg.y - 6);
      }
      ctx.restore();
    }
  }

  function renderGenerator() {
    const g = state.generator;
    const p = state.player;
    const near = Math.hypot(p.x - g.x, p.y - g.y) <= INTERACT_RADIUS + g.r * 0.4;

    ctx.save();
    // Outer energy aura
    const auraR = g.r + 22 + g.pulse * 16 + Math.sin(state.simTime * 3.5) * 4;
    const grad = ctx.createRadialGradient(g.x, g.y, g.r * 0.3, g.x, g.y, auraR);
    grad.addColorStop(0, "rgba(34, 211, 238, 0.55)");
    grad.addColorStop(1, "rgba(14, 165, 233, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(g.x, g.y, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Metallic turbine housing
    ctx.fillStyle = "#122238";
    ctx.strokeStyle = near ? "#67e8f9" : "#22d3ee";
    ctx.lineWidth = near ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spinning rotor coils
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.rotorAngle);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(g.r - 6, 0);
      ctx.stroke();
    }
    ctx.restore();

    // Glowing inner plasma core
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.arc(g.x, g.y, 11, 0, Math.PI * 2);
    ctx.fill();

    // Stored energy label
    ctx.fillStyle = "#e0f2fe";
    ctx.font = "700 11px Consolas, monospace";
    ctx.textAlign = "center";
    ctx.fillText(`THERMOPILE: ${g.energy} TE`, g.x, g.y - g.r - 12);

    if (state.finalRestorationReady) {
      ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 + 0.4 * Math.sin(state.simTime * 8)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r + 12, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#fde68a";
      ctx.fillText(near ? "[E] RESTORE HYDRA CORE!" : "ALL DOORS ONLINE — RESTORE CORE [E]", g.x, g.y + g.r + 17);
    } else if (near && p.carriedThermal > 0) {
      ctx.fillStyle = "#fbbf24";
      ctx.fillText(`[E] TRANSFER +${p.carriedThermal} TE`, g.x, g.y + g.r + 16);
    } else if (near) {
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("GENERATOR READY", g.x, g.y + g.r + 16);
    }
    ctx.restore();
  }

  function renderSwitches() {
    const p = state.player;
    for (const sw of state.switches) {
      const near = Math.hypot(p.x - sw.x, p.y - sw.y) <= INTERACT_RADIUS;
      const hovered = state.hoverSwitchId === sw.id;
      const atRisk = state.emp.warningActive && state.emp.lastUsedSwitchId === sw.id;

      ctx.save();
      // Base pad
      ctx.fillStyle = "#162438";
      ctx.strokeStyle = sw.empLocked
        ? "#c084fc"
        : sw.on
        ? "#34d399"
        : hovered || near
        ? "#67e8f9"
        : "#475569";
      ctx.lineWidth = hovered || near || sw.empLocked ? 3 : 2;

      ctx.beginPath();
      ctx.arc(sw.x, sw.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner LED indicator
      ctx.fillStyle = sw.empLocked ? "#c084fc" : sw.on ? "#10b981" : "#f59e0b";
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, 8 + sw.animPulse * 4, 0, Math.PI * 2);
      ctx.fill();

      // EMP warning ring or lock countdown arc
      if (sw.empLocked) {
        const frac = Math.max(0, state.emp.lockTimer / state.emp.lockDuration);
        ctx.strokeStyle = "#e879f9";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        ctx.stroke();
      } else if (atRisk) {
        ctx.strokeStyle = `rgba(251, 191, 36, ${0.5 + 0.5 * Math.sin(state.simTime * 14)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, 27, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Labels
      ctx.font = "700 10px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = sw.empLocked ? "#e9d5ff" : sw.on ? "#6ee7b7" : "#f8fafc";
      const statusText = sw.empLocked
        ? `LOCKED ${state.emp.lockTimer.toFixed(1)}s`
        : sw.on
        ? `${sw.label} [ON]`
        : `${sw.label} (${sw.cost} TE)`;
      ctx.fillText(statusText, sw.x, sw.y - 27);

      if ((near || hovered) && !sw.on && !sw.empLocked) {
        ctx.fillStyle = "#67e8f9";
        ctx.fillText(hovered ? "CLICK TO ACTIVATE" : "[E] / CLICK", sw.x, sw.y + 34);
      }
      ctx.restore();
    }
  }

  function renderEmbers() {
    const p = state.player;
    for (const ember of state.embers) {
      if (ember.collected) continue;
      const bobY = ember.y + Math.sin(state.simTime * 3.4 + ember.bobOffset) * 4;
      const inRange = Math.hypot(p.x - ember.x, p.y - ember.y) <= PICKUP_RADIUS;

      ctx.save();
      // Glow halo
      const grad = ctx.createRadialGradient(ember.x, bobY, 2, ember.x, bobY, 26);
      grad.addColorStop(0, "rgba(251, 191, 36, 0.85)");
      grad.addColorStop(1, "rgba(245, 158, 11, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ember.x, bobY, 26, 0, Math.PI * 2);
      ctx.fill();

      // Pickup range ring
      if (inRange) {
        ctx.strokeStyle = "rgba(251, 191, 36, 0.8)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(ember.x, bobY, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Rotating thermal crystal diamond
      ctx.translate(ember.x, bobY);
      ctx.rotate(state.simTime * 1.8 + ember.bobOffset);
      ctx.fillStyle = "#fbbf24";
      ctx.strokeStyle = "#fffbeb";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (inRange) {
        ctx.save();
        ctx.fillStyle = "#fde68a";
        ctx.font = "700 10px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(`[SPACE] +${ember.value} TE`, ember.x, bobY - 22);
        ctx.restore();
      }
    }
  }

  function renderPlayer() {
    const p = state.player;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Water wake ripple when moving
    if (Math.hypot(p.vx, p.vy) > 10) {
      const wakeR = 20 + Math.sin(p.stepWave) * 4;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, wakeR, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(p.angle);

    // Directional headlamp beam
    const beamGrad = ctx.createLinearGradient(8, 0, 58, 0);
    beamGrad.addColorStop(0, "rgba(103, 232, 249, 0.25)");
    beamGrad.addColorStop(1, "rgba(103, 232, 249, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.lineTo(58, -22);
    ctx.lineTo(58, 22);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();

    // Thermal backpack tank (glows amber if carrying embers)
    ctx.fillStyle = p.carriedThermal > 0 ? "#f59e0b" : "#0ea5e9";
    ctx.fillRect(-15, -8, 7, 16);

    // Hydro-rig body
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS - 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Visor
    ctx.fillStyle = "#67e8f9";
    ctx.beginPath();
    ctx.arc(6, 0, 5, -Math.PI / 2, Math.PI / 2);
    ctx.fill();

    ctx.restore();
  }

  function renderVFX() {
    // Energy transfer arcs
    for (const arc of state.energyArcs) {
      ctx.save();
      const t = arc.progress;
      const px = arc.x1 + (arc.x2 - arc.x1) * t;
      const py = arc.y1 + (arc.y2 - arc.y1) * t;

      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 1 - t * 0.5;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // EMP expanding shockwave
    if (state.emp.shockwaveAlpha > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(192, 132, 252, ${state.emp.shockwaveAlpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(state.generator.x, state.generator.y, state.emp.shockwaveRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Floating feedback texts
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, ft.life / ft.maxLife + 0.2);
      ctx.fillStyle = ft.color;
      ctx.font = "700 12px Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // Animated background for Main Menu
  function renderMenuBackground(timeSec) {
    if (state.mode !== "menu") return;
    const w = menuBgCanvas.width;
    const h = menuBgCanvas.height;
    menuBgCtx.clearRect(0, 0, w, h);

    menuBgCtx.strokeStyle = "rgba(34, 211, 238, 0.12)";
    menuBgCtx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const baseY = (h / 7) * (i + 1);
      menuBgCtx.beginPath();
      for (let x = 0; x <= w; x += 36) {
        const y = baseY + Math.sin(x * 0.008 + timeSec * 1.2 + i) * 26;
        if (x === 0) menuBgCtx.moveTo(x, y);
        else menuBgCtx.lineTo(x, y);
      }
      menuBgCtx.stroke();
    }
  }

  // ==================== MAIN ANIMATION LOOP ====================
  let lastTimestamp = 0;
  function gameLoop(timestamp) {
    if (!lastTimestamp) lastTimestamp = timestamp;
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;

    if (state.mode === "playing") {
      updateSimulation(dt);
      renderWorld();
    } else if (state.mode === "paused") {
      renderWorld();
    } else if (state.mode === "menu") {
      renderMenuBackground(timestamp / 1000);
    }

    requestAnimationFrame(gameLoop);
  }

  // ==================== INPUT & EVENT LISTENERS ====================
  window.addEventListener("keydown", (e) => {
    state.keys[e.code] = true;

    if (state.mode === "playing") {
      if (e.code === "Space") {
        e.preventDefault();
        collectNearbyEmbers();
      } else if (e.code === "KeyE") {
        e.preventDefault();
        performContextInteract();
      } else if (e.code === "KeyP" || e.code === "Escape") {
        e.preventDefault();
        showScreen("paused");
      } else if (e.code === "KeyR") {
        e.preventDefault();
        startLevel(state.currentLevelId);
      } else if (e.code === "KeyH") {
        e.preventDefault();
        cycleManualHint();
      } else if (e.code === "KeyM") {
        e.preventDefault();
        AudioFX.toggle();
        syncSoundUI();
      }
    } else if (state.mode === "paused") {
      if (e.code === "KeyP" || e.code === "Escape") {
        e.preventDefault();
        showScreen("playing");
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    state.keys[e.code] = false;
  });

  canvas.addEventListener("mousemove", (e) => {
    if (state.mode !== "playing") return;
    const rect = canvas.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const wy = ((e.clientY - rect.top) / rect.height) * WORLD_H;

    let found = null;
    for (const sw of state.switches) {
      if (Math.hypot(wx - sw.x, wy - sw.y) <= 28) {
        found = sw.id;
        break;
      }
    }
    state.hoverSwitchId = found;
    canvas.style.cursor = found ? "pointer" : "crosshair";
  });

  canvas.addEventListener("click", (e) => {
    handleCanvasPointer(e.clientX, e.clientY);
  });

  // Virtual Touch Joystick
  function updateJoystickFromTouch(touch) {
    const rect = joystickBase.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = touch.clientX - cx;
    let dy = touch.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    state.joystick.dx = dx / maxR;
    state.joystick.dy = dy / maxR;
  }

  joystickBase.addEventListener("touchstart", (e) => {
    e.preventDefault();
    const touch = e.changedTouches[0];
    state.joystick.active = true;
    state.joystick.touchId = touch.identifier;
    updateJoystickFromTouch(touch);
  });

  window.addEventListener("touchmove", (e) => {
    if (!state.joystick.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === state.joystick.touchId) {
        updateJoystickFromTouch(t);
        break;
      }
    }
  });

  window.addEventListener("touchend", (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === state.joystick.touchId) {
        state.joystick.active = false;
        state.joystick.dx = 0;
        state.joystick.dy = 0;
        state.joystick.touchId = null;
        joystickKnob.style.transform = "translate(0px, 0px)";
        break;
      }
    }
  });

  touchBtnCollect.addEventListener("click", (e) => {
    e.stopPropagation();
    collectNearbyEmbers();
  });

  touchBtnInteract.addEventListener("click", (e) => {
    e.stopPropagation();
    performContextInteract();
  });

  // UI Button Bindings
  btnPlayL1.addEventListener("click", () => startLevel(1));
  btnPlayL2.addEventListener("click", () => {
    if (state.progress.unlockedLevel >= 2) startLevel(2);
  });
  btnPlayL3.addEventListener("click", () => {
    if (state.progress.unlockedLevel >= 3) startLevel(3);
  });
  btnPlayL4.addEventListener("click", () => {
    if (state.progress.unlockedLevel >= 4) startLevel(4);
  });

  btnOpenBriefing.addEventListener("click", () => {
    state.previousModeBeforeBriefing = "menu";
    btnBriefingStart.textContent = "START LEVEL 1 ▶";
    showScreen("briefing");
  });

  btnPauseBriefing.addEventListener("click", () => {
    state.previousModeBeforeBriefing = "paused";
    btnBriefingStart.textContent = "RESUME SIMULATION ▶";
    showScreen("briefing");
  });

  btnBriefingBack.addEventListener("click", () => {
    showScreen(state.previousModeBeforeBriefing);
  });

  btnBriefingStart.addEventListener("click", () => {
    if (state.previousModeBeforeBriefing === "paused") {
      showScreen("playing");
    } else {
      startLevel(1);
    }
  });

  function syncSoundUI() {
    const on = AudioFX.isEnabled();
    soundIcon.textContent = on ? "🔊" : "🔇";
    btnMenuSound.textContent = `SOUND: ${on ? "ON" : "OFF"}`;
  }

  btnSound.addEventListener("click", () => {
    AudioFX.toggle();
    syncSoundUI();
  });

  btnMenuSound.addEventListener("click", () => {
    AudioFX.toggle();
    syncSoundUI();
  });

  btnHint.addEventListener("click", cycleManualHint);
  btnCloseHint.addEventListener("click", () => {
    state.hintCollapsed = true;
    hintBanner.classList.add("collapsed");
  });

  btnRestart.addEventListener("click", () => startLevel(state.currentLevelId));
  btnPause.addEventListener("click", () => showScreen("paused"));

  btnProceedL2.addEventListener("click", () => startLevel(Math.min(4, state.currentLevelId + 1)));
  btnL1Replay.addEventListener("click", () => startLevel(state.currentLevelId));
  btnL1Menu.addEventListener("click", () => showScreen("menu"));

  btnVicReplayL4.addEventListener("click", () => startLevel(4));
  btnVicReplay.addEventListener("click", () => startLevel(1));
  btnVicMenu.addEventListener("click", () => showScreen("menu"));

  btnGoRetry.addEventListener("click", () => startLevel(state.currentLevelId));
  btnGoMenu.addEventListener("click", () => showScreen("menu"));

  btnPauseResume.addEventListener("click", () => showScreen("playing"));
  btnPauseRestart.addEventListener("click", () => startLevel(state.currentLevelId));
  btnPauseMenu.addEventListener("click", () => showScreen("menu"));

  window.addEventListener("resize", () => {
    setupCanvasHiDPI();
    detectTouchDevice();
  });

  // ==================== BOOTSTRAP ====================
  setupCanvasHiDPI();
  detectTouchDevice();
  loadProgress();
  syncSoundUI();
  showScreen("menu");
  requestAnimationFrame(gameLoop);
})();
