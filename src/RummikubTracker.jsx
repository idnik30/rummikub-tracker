import React, { useEffect, useMemo, useRef, useState } from "react";
import { initializeApp, getApps } from "firebase/app";
import {
  getFirestore,
  doc,
  setDoc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";

const STORAGE_KEY = "rummikub_tracker_v1";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyAXcbI6PNBHk0IqC1ObjTRjtEmEuE3PLwM",
  authDomain: "rummikub-counter.firebaseapp.com",
  projectId: "rummikub-counter",
  storageBucket: "rummikub-counter.firebasestorage.app",
  messagingSenderId: "644999855736",
  appId: "1:644999855736:web:a902636f9f17a2402bb78d",
  measurementId: "G-DXGWNPEHJC",
};

const rkFirebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
const rkDb = getFirestore(rkFirebaseApp);

function getRoomDocRef(roomId) {
  const safeId = String(roomId || "default-room").trim() || "default-room";
  return doc(rkDb, "rummikub_rooms", safeId);
}

async function saveRoomState(roomId, payload) {
  const ref = getRoomDocRef(roomId);
  await setDoc(
    ref,
    {
      ...payload,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

function subscribeToRoomState(roomId, onData, onError) {
  const ref = getRoomDocRef(roomId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(snap.data());
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

function getRoomAndViewParams() {
  try {
    const params = new URLSearchParams(window.location.search);
    let room = (params.get("room") || "").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 24);
    const viewOnly = params.get("view") === "1" || params.get("readonly") === "1";
    if (!room) {
      room = Math.random().toString(36).slice(2, 8).toUpperCase();
      params.set("room", room);
      const nextUrl = `${window.location.pathname}?${params.toString()}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
    }
    return { roomId: room, isViewOnly: viewOnly };
  } catch {
    return { roomId: "RKROOM", isViewOnly: false };
  }
}

// Цвета костяшек Руммикуба: 1-й синий, 2-й красный, 3-й оранжевый, 4-й чёрный
const PLAYER_THEMES = [
  {
    name: "Синий",
    tileLabel: "Синяя костяшка",
    dot: "#2563eb",
    softBg: "rgba(37, 99, 235, 0.14)",
    softBgDark: "rgba(59, 130, 246, 0.22)",
    border: "rgba(37, 99, 235, 0.34)",
    borderDark: "rgba(96, 165, 250, 0.36)",
    text: "#1d4ed8",
    textDark: "#93c5fd",
    badgeBg: "rgba(37, 99, 235, 0.12)",
    badgeBgDark: "rgba(59, 130, 246, 0.20)",
    glow: "0 10px 28px -12px rgba(37, 99, 235, 0.36)",
  },
  {
    name: "Красный",
    tileLabel: "Красная костяшка",
    dot: "#dc2626",
    softBg: "rgba(220, 38, 38, 0.13)",
    softBgDark: "rgba(248, 113, 113, 0.20)",
    border: "rgba(220, 38, 38, 0.34)",
    borderDark: "rgba(248, 113, 113, 0.36)",
    text: "#b91c1c",
    textDark: "#fca5a5",
    badgeBg: "rgba(220, 38, 38, 0.11)",
    badgeBgDark: "rgba(248, 113, 113, 0.18)",
    glow: "0 10px 28px -12px rgba(220, 38, 38, 0.34)",
  },
  {
    name: "Оранжевый",
    tileLabel: "Оранжевая костяшка",
    dot: "#ff7a00",
    softBg: "rgba(255, 138, 0, 0.18)",
    softBgDark: "rgba(255, 145, 24, 0.26)",
    border: "rgba(255, 122, 0, 0.44)",
    borderDark: "rgba(255, 159, 64, 0.46)",
    text: "#d95700",
    textDark: "#ffae52",
    badgeBg: "rgba(255, 138, 0, 0.16)",
    badgeBgDark: "rgba(255, 145, 24, 0.24)",
    glow: "0 10px 28px -10px rgba(255, 122, 0, 0.46)",
  },
  {
    name: "Чёрный",
    tileLabel: "Чёрная костяшка",
    dot: "#18181b",
    softBg: "rgba(24, 24, 27, 0.11)",
    softBgDark: "rgba(24, 24, 27, 0.85)",
    border: "rgba(24, 24, 27, 0.34)",
    borderDark: "rgba(212, 212, 216, 0.34)",
    text: "#18181b",
    textDark: "#f4f4f5",
    badgeBg: "rgba(24, 24, 27, 0.10)",
    badgeBgDark: "rgba(39, 39, 42, 0.92)",
    glow: "0 10px 28px -12px rgba(24, 24, 27, 0.32)",
  },
];

const DEFAULT_NAMES = ["Игрок 1", "Игрок 2", "Игрок 3", "Игрок 4"];

function getDefaultPlayers(count) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p-${idx + 1}`,
    name: DEFAULT_NAMES[idx] || `Игрок ${idx + 1}`,
    colorIdx: idx,
  }));
}

function createMatch(title, playerCount, games = []) {
  return {
    id: `match-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: (title || "Партия 1").trim() || "Партия 1",
    playerCount,
    createdAt: new Date().toISOString(),
    games: Array.isArray(games) ? games : [],
  };
}

function formatTime(isoOrDate) {
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

function formatDateShort(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });
}

function getDefaultState() {
  const count = 3;
  return {
    isConfigured: false,
    playerCount: count,
    players: getDefaultPlayers(count),
    currentMatch: createMatch("Партия 1", count, []),
    archive: [],
    settings: {
      theme: "light", // "light" | "dark"
      largeFont: false,
      hideSummary: false,
    },
  };
}

function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return getDefaultState();

    const rawCount = Number(parsed.playerCount);
    const count = rawCount >= 2 && rawCount <= 4 ? rawCount : 3;

    const savedPlayers = Array.isArray(parsed.players) ? parsed.players : [];
    const players = Array.from({ length: count }, (_, idx) => {
      const sp = savedPlayers[idx] || {};
      const cleanName =
        typeof sp.name === "string" && sp.name.trim()
          ? sp.name.trim().slice(0, 18)
          : DEFAULT_NAMES[idx] || `Игрок ${idx + 1}`;
      return {
        id: typeof sp.id === "string" ? sp.id : `p-${idx + 1}`,
        name: cleanName,
        colorIdx: idx,
      };
    });

    const rawMatch = parsed.currentMatch && typeof parsed.currentMatch === "object"
      ? parsed.currentMatch
      : null;

    const currentMatch = rawMatch
      ? {
          id:
            typeof rawMatch.id === "string" && rawMatch.id
              ? rawMatch.id
              : `match-${Date.now()}`,
          title:
            typeof rawMatch.title === "string" && rawMatch.title.trim()
              ? rawMatch.title.trim().slice(0, 32)
              : "Партия 1",
          playerCount: count,
          createdAt:
            typeof rawMatch.createdAt === "string"
              ? rawMatch.createdAt
              : new Date().toISOString(),
          games: Array.isArray(rawMatch.games) ? rawMatch.games : [],
        }
      : createMatch("Партия 1", count, []);

    const archive = Array.isArray(parsed.archive)
      ? parsed.archive.filter((m) => m && typeof m === "object")
      : [];

    const s = parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {};

    return {
      isConfigured: parsed.isConfigured === false ? false : Boolean(parsed.isConfigured),
      playerCount: count,
      players,
      currentMatch,
      archive,
      settings: {
        theme: s.theme === "dark" ? "dark" : "light",
        largeFont: Boolean(s.largeFont),
        hideSummary: Boolean(s.hideSummary),
      },
    };
  } catch {
    return getDefaultState();
  }
}

function computeTotals(games, count) {
  const totals = new Array(count).fill(0);
  (games || []).forEach((g) => {
    (g.entries || []).forEach((e) => {
      if (
        typeof e.playerIdx === "number" &&
        e.playerIdx >= 0 &&
        e.playerIdx < count
      ) {
        const val = Number(e.delta);
        if (Number.isFinite(val)) {
          totals[e.playerIdx] += Math.round(val);
        }
      }
    });
  });
  return totals;
}

// «Лидер по играм»: считает, у кого больше всего игр прошло без записи очков в его адрес
function computeZeroPointGameCounts(games, count) {
  const zeroCounts = new Array(count).fill(0);
  (games || []).forEach((g) => {
    const entries = Array.isArray(g.entries) ? g.entries : [];
    if (entries.length === 0) return;
    const scoredSet = new Set(
      entries
        .map((e) => e.playerIdx)
        .filter((idx) => typeof idx === "number" && idx >= 0 && idx < count)
    );
    for (let i = 0; i < count; i += 1) {
      if (!scoredSet.has(i)) {
        zeroCounts[i] += 1;
      }
    }
  });
  return zeroCounts;
}

function computeSummaryStats(games, players) {
  const count = players.length;
  const gameList = Array.isArray(games) ? games : [];
  const gamesPlayed = gameList.length;
  const zeroCounts = computeZeroPointGameCounts(gameList, count);

  const maxZero = zeroCounts.reduce((acc, v) => (v > acc ? v : acc), 0);
  const zeroLeaders =
    maxZero > 0
      ? players
          .map((p, idx) => ({ player: p, idx, count: zeroCounts[idx] }))
          .filter((item) => item.count === maxZero)
      : [];

  let maxMove = null;
  gameList.forEach((g) => {
    (g.entries || []).forEach((e) => {
      if (
        typeof e.playerIdx === "number" &&
        e.playerIdx >= 0 &&
        e.playerIdx < count
      ) {
        const val = Math.round(Number(e.delta) || 0);
        if (val > 0 && (!maxMove || val > maxMove.delta)) {
          maxMove = {
            delta: val,
            playerIdx: e.playerIdx,
            player: players[e.playerIdx],
            gameNumber: g.number,
          };
        }
      }
    });
  });

  return {
    gamesPlayed,
    zeroCounts,
    maxZero,
    zeroLeaders,
    maxMove,
  };
}

function OdometerNumber({ value, className = "" }) {
  const [displayValue, setDisplayValue] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = to;

    if (from === to) {
      setDisplayValue(to);
      return;
    }

    let rafId = null;
    const duration = 360;
    const startTime = performance.now();

    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(from + (to - from) * eased);
      setDisplayValue(nextVal);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        setDisplayValue(to);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId) cancelAnimationFrame(step);
    };
  }, [value]);

  return <span className={className}>{displayValue}</span>;
}

function TileChip({ player, isDark, compact = false }) {
  if (!player) return null;
  const theme = PLAYER_THEMES[player.colorIdx % PLAYER_THEMES.length];
  const isBlackTile = player.colorIdx === 3;

  return (
    <span
      className={`rk-tile-chip ${compact ? "rk-tile-chip--compact" : ""} ${
        isBlackTile ? "rk-tile-chip--black" : ""
      }`}
      style={{
        backgroundColor: isDark ? theme.badgeBgDark : theme.badgeBg,
        borderColor: isDark ? theme.borderDark : theme.border,
        color: isDark ? theme.textDark : theme.text,
      }}
      title={`${player.name} (${theme.tileLabel})`}
    >
      <span
        className="rk-tile-chip__dot"
        style={{
          backgroundColor: isBlackTile && isDark ? "#f4f4f5" : theme.dot,
        }}
      />
      <span className="rk-tile-chip__name">{player.name}</span>
    </span>
  );
}

function PlayerSelect({ value, onChange, players, excludedIndices = [], isDark, ariaLabel }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("touchstart", onDocClick, { passive: true });
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("touchstart", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectedPlayer = players[value] || players[0];
  const selectedTheme =
    PLAYER_THEMES[(selectedPlayer?.colorIdx ?? 0) % PLAYER_THEMES.length];
  const selectedIsBlack = (selectedPlayer?.colorIdx ?? 0) === 3;

  const ddAccent =
    (selectedPlayer?.colorIdx ?? 0) === 3 && isDark ? "#e4e4e7" : selectedTheme.dot;
  const ddTint = isDark ? selectedTheme.softBgDark : selectedTheme.softBg;

  return (
    <div
      ref={wrapRef}
      className={`rk-dd ${open ? "rk-dd--open" : ""}`}
      style={{
        "--dd-accent": ddAccent,
        "--dd-tint": ddTint,
      }}
    >
      <button
        type="button"
        className="rk-dd__trigger"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="rk-dd__selected">
          <span
            className="rk-tile-dot"
            style={{
              backgroundColor:
                selectedIsBlack && isDark ? "#f4f4f5" : selectedTheme.dot,
            }}
          />
          <span className="rk-dd__selected-text">
            {selectedPlayer?.name || ""}
          </span>
        </span>
        <span className="rk-dd__arrow" aria-hidden="true">
          ▾
        </span>
      </button>

      {open && (
        <div className="rk-dd__menu" role="listbox" aria-label={ariaLabel}>
          {players
            .map((p, idx) => ({ p, idx }))
            .filter(({ idx }) => !excludedIndices.includes(idx))
            .map(({ p, idx }) => {
              const theme = PLAYER_THEMES[p.colorIdx % PLAYER_THEMES.length];
              const isBlack = p.colorIdx === 3;
              const active = idx === Number(value);
              return (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  className={`rk-dd__option ${
                    active ? "rk-dd__option--active" : ""
                  }`}
                  onClick={() => {
                    onChange(idx);
                    setOpen(false);
                  }}
                >
                  <span className="rk-dd__option-left">
                    <span
                      className="rk-tile-dot"
                      style={{
                        backgroundColor: isBlack && isDark ? "#f4f4f5" : theme.dot,
                      }}
                    />
                    <span>{p.name}</span>
                  </span>
                  {active && <span className="rk-dd__check">✓</span>}
                </button>
              );
            })}
        </div>
      )}
    </div>
  );
}

function ProgressionChart({ games, players, isDark, height = 220 }) {
  const [selectedStep, setSelectedStep] = useState(null);

  const seriesData = useMemo(() => {
    const count = players.length;
    const gameList = Array.isArray(games) ? games : [];
    const steps = [{ label: "Старт", gameNumber: 0, totals: new Array(count).fill(0) }];

    const running = new Array(count).fill(0);
    gameList.forEach((g, idx) => {
      (g.entries || []).forEach((e) => {
        if (
          typeof e.playerIdx === "number" &&
          e.playerIdx >= 0 &&
          e.playerIdx < count
        ) {
          running[e.playerIdx] += Math.round(Number(e.delta) || 0);
        }
      });
      steps.push({
        label: `И${g.number || idx + 1}`,
        gameNumber: g.number || idx + 1,
        totals: [...running],
      });
    });

    return steps;
  }, [games, players.length]);

  useEffect(() => {
    setSelectedStep(seriesData.length > 1 ? seriesData.length - 1 : null);
  }, [seriesData.length]);

  const width = 560;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = Math.max(10, width - padLeft - padRight);
  const plotH = Math.max(10, height - padTop - padBottom);

  const allValues = seriesData.flatMap((s) => s.totals);
  const maxVal = Math.max(10, ...allValues);
  const minVal = Math.min(0, ...allValues);
  const span = Math.max(1, maxVal - minVal);

  const getX = (idx) => {
    if (seriesData.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (seriesData.length - 1)) * plotW;
  };

  const getY = (val) => {
    const ratio = (val - minVal) / span;
    return padTop + plotH - ratio * plotH;
  };

  const activeIdx =
    selectedStep !== null && selectedStep >= 0 && selectedStep < seriesData.length
      ? selectedStep
      : seriesData.length - 1;
  const activePoint = seriesData[activeIdx];

  const yTicks = [0, 0.5, 1].map((t) => ({
    ratio: t,
    value: Math.round(minVal + t * span),
    y: padTop + plotH - t * plotH,
  }));

  if (games.length === 0) {
    return (
      <div className="rk-empty-chart">
        <span>Сыграйте первую игру, чтобы увидеть динамику счёта</span>
      </div>
    );
  }

  return (
    <div className="rk-chart-wrap">
      <div className="rk-chart-legend">
        {players.map((p, idx) => {
          const theme = PLAYER_THEMES[p.colorIdx % PLAYER_THEMES.length];
          const valNow = activePoint ? activePoint.totals[idx] : 0;
          return (
            <div key={p.id} className="rk-chart-legend-item">
              <span
                className="rk-chart-swatch"
                style={{
                  backgroundColor: p.colorIdx === 3 && isDark ? "#e4e4e7" : theme.dot,
                }}
              />
              <span className="rk-chart-legend-name">{p.name}</span>
              <strong className="rk-chart-legend-val">{valNow}</strong>
            </div>
          );
        })}
      </div>

      <div className="rk-chart-svg-box">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="rk-chart-svg"
          role="img"
          aria-label="Диаграмма набранных очков по играм"
        >
          <defs>
            {players.map((p, idx) => {
              const theme = PLAYER_THEMES[p.colorIdx % PLAYER_THEMES.length];
              const strokeColor = p.colorIdx === 3 && isDark ? "#e4e4e7" : theme.dot;
              return (
                <linearGradient
                  key={p.id}
                  id={`rk-grad-${idx}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
                </linearGradient>
              );
            })}
          </defs>

          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
                y2={tick.y}
                stroke={isDark ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.08)"}
                strokeDasharray={tick.value === 0 ? undefined : "4 4"}
              />
              <text
                x={padLeft - 8}
                y={tick.y + 4}
                textAnchor="end"
                className="rk-chart-axis-text"
              >
                {tick.value}
              </text>
            </g>
          ))}

          {activePoint && (
            <line
              x1={getX(activeIdx)}
              y1={padTop}
              x2={getX(activeIdx)}
              y2={padTop + plotH}
              stroke={isDark ? "rgba(255,255,255,0.26)" : "rgba(15,23,42,0.22)"}
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          )}

          {players.map((p, pIdx) => {
            const theme = PLAYER_THEMES[p.colorIdx % PLAYER_THEMES.length];
            const strokeColor = p.colorIdx === 3 && isDark ? "#e4e4e7" : theme.dot;
            const pts = seriesData.map((step, sIdx) => ({
              x: getX(sIdx),
              y: getY(step.totals[pIdx]),
              val: step.totals[pIdx],
            }));

            const linePath = pts
              .map((pt, i) => `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
              .join(" ");

            const baseY = getY(minVal);
            const areaPath =
              pts.length > 1
                ? `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${baseY.toFixed(
                    1
                  )} L ${pts[0].x.toFixed(1)} ${baseY.toFixed(1)} Z`
                : "";

            return (
              <g key={p.id}>
                {areaPath && (
                  <path d={areaPath} fill={`url(#rk-grad-${pIdx})`} />
                )}
                {pts.length > 1 && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}
                {pts.map((pt, sIdx) => {
                  const isActive = sIdx === activeIdx;
                  return (
                    <circle
                      key={sIdx}
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 5.2 : 3.2}
                      fill={isDark ? "#18181b" : "#ffffff"}
                      stroke={strokeColor}
                      strokeWidth={isActive ? 2.8 : 2}
                    />
                  );
                })}
              </g>
            );
          })}

          {seriesData.map((step, sIdx) => {
            const showLabel =
              seriesData.length <= 8 ||
              sIdx === 0 ||
              sIdx === seriesData.length - 1 ||
              sIdx % Math.ceil(seriesData.length / 6) === 0;
            return (
              <g key={sIdx}>
                {showLabel && (
                  <text
                    x={getX(sIdx)}
                    y={height - 8}
                    textAnchor="middle"
                    className={`rk-chart-axis-text ${
                      sIdx === activeIdx ? "rk-chart-axis-text--active" : ""
                    }`}
                  >
                    {step.label}
                  </text>
                )}
                <rect
                  x={getX(sIdx) - plotW / Math.max(1, seriesData.length * 2)}
                  y={padTop}
                  width={Math.max(24, plotW / Math.max(1, seriesData.length))}
                  height={plotH + padBottom}
                  fill="transparent"
                  style={{ cursor: "pointer" }}
                  onClick={() => setSelectedStep(sIdx)}
                  onMouseEnter={() => setSelectedStep(sIdx)}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {activePoint && (
        <div className="rk-chart-step-bar">
          <span className="rk-chart-step-label">
            {activeIdx === 0
              ? "Начало партии"
              : `После игры №${activePoint.gameNumber}`}
          </span>
          <div className="rk-chart-step-pills">
            {players.map((p, idx) => (
              <span key={p.id} className="rk-chart-step-pill">
                <TileChip player={p} isDark={isDark} compact />
                <strong>{activePoint.totals[idx]}</strong>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RummikubTracker() {
  const [state, setState] = useState(loadState);
  const [activeTab, setActiveTab] = useState("score"); // "score" | "chart" | "games" | "archive"

  // Настройка игроков и имён
  const [setupCount, setSetupCount] = useState(state.playerCount);
  const [setupNames, setSetupNames] = useState(() =>
    Array.from({ length: 4 }, (_, idx) => state.players[idx]?.name || DEFAULT_NAMES[idx])
  );
  const [editingNames, setEditingNames] = useState(false);
  const [nameDrafts, setNameDrafts] = useState(() =>
    state.players.map((p) => p.name)
  );

  // Редактирование названия текущей партии
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(state.currentMatch.title);

  // Форма ввода очков (N - 1 записей)
  const neededInputs = Math.max(1, state.playerCount - 1);
  const [rows, setRows] = useState(() =>
    Array.from({ length: neededInputs }, (_, idx) => ({
      playerIdx: idx < state.playerCount ? idx : 0,
      points: "",
    }))
  );
  const [formError, setFormError] = useState("");
  const [shakeSubmit, setShakeSubmit] = useState(false);
  const [recentBadges, setRecentBadges] = useState({});

  // Модальные окна и подтверждения
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [newMatchModalOpen, setNewMatchModalOpen] = useState(false);
  const [newMatchTitle, setNewMatchTitle] = useState("");
  const [newMatchCount, setNewMatchCount] = useState(state.playerCount);
  const [newMatchNames, setNewMatchNames] = useState(() =>
    Array.from({ length: 4 }, (_, idx) => state.players[idx]?.name || DEFAULT_NAMES[idx])
  );
  const [selectedArchiveId, setSelectedArchiveId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);

  const [{ roomId, isViewOnly }] = useState(getRoomAndViewParams);
  const [syncStatus, setSyncStatus] = useState("Подключение...");
  const [copiedLink, setCopiedLink] = useState(false);
  const skipNextRemoteSaveRef = useRef(false);

  useEffect(() => {
    let active = true;
    const unsub = subscribeToRoomState(
      roomId,
      (remoteData) => {
        if (!active) return;
        if (!remoteData) {
          setSyncStatus(`Комната ${roomId}`);
          return;
        }
        skipNextRemoteSaveRef.current = true;
        setState((prev) => ({
          ...prev,
          isConfigured:
            typeof remoteData.isConfigured === "boolean"
              ? remoteData.isConfigured
              : prev.isConfigured,
          playerCount:
            typeof remoteData.playerCount === "number" &&
            remoteData.playerCount >= 2 &&
            remoteData.playerCount <= 4
              ? remoteData.playerCount
              : prev.playerCount,
          players: Array.isArray(remoteData.players) && remoteData.players.length > 0
            ? remoteData.players
            : prev.players,
          currentMatch:
            remoteData.currentMatch && typeof remoteData.currentMatch === "object"
              ? remoteData.currentMatch
              : prev.currentMatch,
          archive: Array.isArray(remoteData.archive) ? remoteData.archive : prev.archive,
          settings:
            remoteData.settings && typeof remoteData.settings === "object"
              ? { ...prev.settings, ...remoteData.settings }
              : prev.settings,
        }));
        setSyncStatus(isViewOnly ? "Только чтение" : `Синхр. • ${roomId}`);
      },
      () => {
        if (!active) return;
        setSyncStatus("Локально (ошибка сети)");
      }
    );
    return () => {
      active = false;
      unsub();
    };
  }, [roomId, isViewOnly]);

  useEffect(() => {
    if (isViewOnly) return;
    if (skipNextRemoteSaveRef.current) {
      skipNextRemoteSaveRef.current = false;
      return;
    }
    const timer = window.setTimeout(() => {
      saveRoomState(roomId, {
        projectId: FIREBASE_CONFIG.projectId,
        isConfigured: state.isConfigured,
        playerCount: state.playerCount,
        players: state.players,
        currentMatch: state.currentMatch,
        archive: state.archive,
        settings: state.settings,
      })
        .then(() => setSyncStatus(`Сохранено • ${roomId}`))
        .catch(() => setSyncStatus("Локально"));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state, roomId, isViewOnly]);

  const handleCopyViewerLink = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("room", roomId);
      url.searchParams.set("view", "1");
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const isDark = state.settings.theme === "dark";

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Игнорируем ошибки квоты localStorage
    }
  }, [state]);

  // Синхронизируем строки формы при изменении числа игроков
  useEffect(() => {
    const req = Math.max(1, state.playerCount - 1);
    setRows((prev) =>
      Array.from({ length: req }, (_, idx) => {
        const existing = prev[idx];
        const safePlayerIdx =
          existing &&
          typeof existing.playerIdx === "number" &&
          existing.playerIdx >= 0 &&
          existing.playerIdx < state.playerCount
            ? existing.playerIdx
            : Math.min(idx, state.playerCount - 1);
        return {
          playerIdx: safePlayerIdx,
          points: existing ? existing.points : "",
        };
      })
    );
    setNameDrafts(state.players.map((p) => p.name));
  }, [state.playerCount, state.players]);

  useEffect(() => {
    setTitleDraft(state.currentMatch.title);
  }, [state.currentMatch.title]);

  const totals = useMemo(
    () => computeTotals(state.currentMatch.games, state.playerCount),
    [state.currentMatch.games, state.playerCount]
  );

  const summary = useMemo(
    () => computeSummaryStats(state.currentMatch.games, state.players),
    [state.currentMatch.games, state.players]
  );

  const minScore = useMemo(() => {
    if (totals.length === 0) return 0;
    return Math.min(...totals);
  }, [totals]);

  const triggerShake = (msg) => {
    setFormError(msg);
    setShakeSubmit(false);
    requestAnimationFrame(() => {
      setShakeSubmit(true);
    });
  };

  const handleCompleteSetup = (e) => {
    e.preventDefault();
    const count = setupCount >= 2 && setupCount <= 4 ? setupCount : 3;
    const nextPlayers = Array.from({ length: count }, (_, idx) => {
      const raw = (setupNames[idx] || "").trim();
      return {
        id: `p-${idx + 1}`,
        name: raw ? raw.slice(0, 18) : DEFAULT_NAMES[idx] || `Игрок ${idx + 1}`,
        colorIdx: idx,
      };
    });
    const nextMatch = createMatch("Партия 1", count, []);
    setState((prev) => ({
      ...prev,
      isConfigured: true,
      playerCount: count,
      players: nextPlayers,
      currentMatch: nextMatch,
    }));
    setTitleDraft(nextMatch.title);
    setActiveTab("score");
  };

  const handleSaveInlineNames = (e) => {
    e.preventDefault();
    setState((prev) => ({
      ...prev,
      players: prev.players.map((p, idx) => {
        const raw = (nameDrafts[idx] || "").trim();
        return {
          ...p,
          name: raw ? raw.slice(0, 18) : p.name || `Игрок ${idx + 1}`,
        };
      }),
    }));
    setEditingNames(false);
  };

  const handleSaveTitle = (e) => {
    e.preventDefault();
    const clean = (titleDraft || "").trim().slice(0, 32) || "Партия";
    setState((prev) => ({
      ...prev,
      currentMatch: {
        ...prev.currentMatch,
        title: clean,
      },
    }));
    setEditingTitle(false);
  };

  const handleRowPlayerChange = (rowIdx, nextPlayerIdx) => {
    setFormError("");
    setRows((prev) =>
      prev.map((r, i) =>
        i === rowIdx ? { ...r, playerIdx: Number(nextPlayerIdx) } : r
      )
    );
  };

  const handleRowPointsChange = (rowIdx, val) => {
    setFormError("");
    const digitsOnly = val.replace(/[^\d]/g, "");
    setRows((prev) =>
      prev.map((r, i) => (i === rowIdx ? { ...r, points: digitsOnly } : r))
    );
  };

  const handleAddGame = (e) => {
    e.preventDefault();
    const selectedIndices = rows.map((r) => Number(r.playerIdx));
    const uniqueSet = new Set(selectedIndices);

    if (uniqueSet.size !== rows.length) {
      triggerShake("Выберите разных игроков — дубликаты запрещены");
      return;
    }

    const parsedEntries = [];
    for (let i = 0; i < rows.length; i += 1) {
      const rawPts = rows[i].points.trim();
      if (!rawPts) {
        triggerShake("Введите очки для всех выбранных игроков");
        return;
      }
      const num = Number(rawPts);
      if (!Number.isInteger(num) || num <= 0) {
        triggerShake("Очки должны быть целым числом больше 0");
        return;
      }
      parsedEntries.push({
        playerIdx: selectedIndices[i],
        delta: num,
      });
    }

    const nextGameNumber =
      state.currentMatch.games.reduce(
        (maxN, g) => Math.max(maxN, Number(g.number) || 0),
        0
      ) + 1;

    const newGame = {
      id: `game-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      number: nextGameNumber,
      createdAt: new Date().toISOString(),
      entries: parsedEntries,
    };

    const badgeMap = {};
    parsedEntries.forEach((en) => {
      badgeMap[en.playerIdx] = `+${en.delta}`;
    });
    setRecentBadges(badgeMap);
    window.setTimeout(() => {
      setRecentBadges({});
    }, 1500);

    setState((prev) => ({
      ...prev,
      currentMatch: {
        ...prev.currentMatch,
        games: [...prev.currentMatch.games, newGame],
      },
    }));

    setFormError("");
    setRows((prev) => prev.map((r) => ({ ...r, points: "" })));
  };

  const openNewMatchModal = () => {
    const nextIdx =
      state.archive.length + 1 + (state.currentMatch.games.length > 0 ? 1 : 0);
    setNewMatchTitle(`Партия ${nextIdx}`);
    setNewMatchCount(state.playerCount);
    setNewMatchNames(
      Array.from({ length: 4 }, (_, idx) => state.players[idx]?.name || DEFAULT_NAMES[idx])
    );
    setNewMatchModalOpen(true);
  };

  const handleCreateNewMatch = (e) => {
    e.preventDefault();
    const title = (newMatchTitle || "").trim().slice(0, 32) || "Новая партия";
    const count = newMatchCount >= 2 && newMatchCount <= 4 ? newMatchCount : 3;
    const nextPlayers = Array.from({ length: count }, (_, idx) => {
      const raw = (newMatchNames[idx] || "").trim();
      return {
        id: `p-${idx + 1}`,
        name: raw ? raw.slice(0, 18) : DEFAULT_NAMES[idx] || `Игрок ${idx + 1}`,
        colorIdx: idx,
      };
    });

    setState((prev) => {
      const hasGames = prev.currentMatch.games.length > 0;
      const nextArchive = hasGames
        ? [
            {
              ...prev.currentMatch,
              finishedAt: new Date().toISOString(),
            },
            ...prev.archive,
          ]
        : prev.archive;

      return {
        ...prev,
        playerCount: count,
        players: nextPlayers,
        currentMatch: createMatch(title, count, []),
        archive: nextArchive,
      };
    });

    setNewMatchModalOpen(false);
    setActiveTab("score");
  };

  const handleContinueArchivedMatch = (archivedMatchId) => {
    setState((prev) => {
      const target = prev.archive.find((m) => m.id === archivedMatchId);
      if (!target) return prev;

      const remainingArchive = prev.archive.filter((m) => m.id !== archivedMatchId);
      const updatedArchive =
        prev.currentMatch.games.length > 0
          ? [
              {
                ...prev.currentMatch,
                finishedAt: new Date().toISOString(),
              },
              ...remainingArchive,
            ]
          : remainingArchive;

      const restoredMatch = {
        ...target,
        playerCount: prev.playerCount,
        games: Array.isArray(target.games) ? target.games : [],
      };

      return {
        ...prev,
        currentMatch: restoredMatch,
        archive: updatedArchive,
      };
    });

    setSelectedArchiveId(null);
    setActiveTab("score");
  };

  const executeConfirmedAction = () => {
    if (!confirmAction) return;

    if (confirmAction.type === "delete-game") {
      setState((prev) => ({
        ...prev,
        currentMatch: {
          ...prev.currentMatch,
          games: prev.currentMatch.games.filter((g) => g.id !== confirmAction.gameId),
        },
      }));
    } else if (confirmAction.type === "delete-archive") {
      setState((prev) => ({
        ...prev,
        archive: prev.archive.filter((m) => m.id !== confirmAction.matchId),
      }));
      if (selectedArchiveId === confirmAction.matchId) {
        setSelectedArchiveId(null);
      }
    } else if (confirmAction.type === "clear-archive") {
      setState((prev) => ({
        ...prev,
        archive: [],
      }));
      setSelectedArchiveId(null);
    }

    setConfirmAction(null);
  };

  const selectedArchiveMatch = useMemo(
    () => state.archive.find((m) => m.id === selectedArchiveId) || null,
    [state.archive, selectedArchiveId]
  );

  const gamesNewestFirst = useMemo(
    () => [...state.currentMatch.games].reverse(),
    [state.currentMatch.games]
  );

  const recentGames = useMemo(
    () => gamesNewestFirst.slice(0, 4),
    [gamesNewestFirst]
  );

  const rootClasses = [
    "rk-app",
    isDark ? "rk-theme--dark" : "rk-theme--light",
    state.settings.largeFont ? "rk-font--large" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rootClasses}>
      <style>{`
        .rk-app {
          --bg: #f3f5f9;
          --surface: #ffffff;
          --surface-2: #f8fafc;
          --glass: rgba(255, 255, 255, 0.86);
          --glass-modal: #ffffff;
          --dropdown-bg: #ffffff;
          --text: #0f172a;
          --text-muted: #64748b;
          --border: rgba(15, 23, 42, 0.12);
          --border-strong: rgba(15, 23, 42, 0.20);
          --primary: #2563eb;
          --primary-hover: #1d4ed8;
          --primary-text: #ffffff;
          --danger: #dc2626;
          --danger-soft: rgba(220, 38, 38, 0.10);
          --shadow-card: 0 4px 18px -6px rgba(15, 23, 42, 0.08);
          --shadow-float: 0 18px 44px -12px rgba(15, 23, 42, 0.24);

          min-height: 100dvh;
          background: var(--bg);
          color: var(--text);
          font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Segoe UI", Roboto, sans-serif;
          line-height: 1.4;
          transition: background-color 0.22s ease, color 0.22s ease;
          -webkit-tap-highlight-color: transparent;
        }

        .rk-theme--dark {
          --bg: #090b10;
          --surface: #121620;
          --surface-2: #181d2b;
          --glass: rgba(18, 22, 32, 0.90);
          --glass-modal: #141925;
          --dropdown-bg: #181d2b;
          --text: #f8fafc;
          --text-muted: #94a3b8;
          --border: rgba(255, 255, 255, 0.15);
          --border-strong: rgba(255, 255, 255, 0.26);
          --primary: #3b82f6;
          --primary-hover: #2563eb;
          --primary-text: #ffffff;
          --danger: #f87171;
          --danger-soft: rgba(248, 113, 113, 0.15);
          --shadow-card: 0 6px 22px -8px rgba(0, 0, 0, 0.55);
          --shadow-float: 0 22px 52px -12px rgba(0, 0, 0, 0.82);
        }

        .rk-app *, .rk-app *::before, .rk-app *::after {
          box-sizing: border-box;
        }

        @keyframes rkFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes rkModalPop {
          from {
            opacity: 0;
            transform: translateY(12px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes rkItemIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes rkShake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-6px); }
          40% { transform: translateX(6px); }
          60% { transform: translateX(-4px); }
          80% { transform: translateX(4px); }
        }

        @keyframes rkBadgePop {
          0% { opacity: 0; transform: translateY(4px) scale(0.9); }
          15% { opacity: 1; transform: translateY(0) scale(1); }
          85% { opacity: 1; transform: translateY(-2px) scale(1); }
          100% { opacity: 0; transform: translateY(-6px) scale(0.95); }
        }

        .rk-shell {
          max-width: 680px;
          margin: 0 auto;
          padding: 12px 14px 44px;
        }

        .rk-header {
          position: sticky;
          top: 0;
          z-index: 25;
          background: var(--glass);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid var(--border);
          border-radius: 22px;
          padding: 12px 14px;
          box-shadow: var(--shadow-card);
          margin-bottom: 12px;
        }

        .rk-header-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }

        .rk-brand-title {
          margin: 0;
          font-size: 1.18rem;
          font-weight: 800;
          letter-spacing: -0.02em;
        }

        .rk-header-actions {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }

        .rk-icon-btn {
          width: 38px;
          height: 38px;
          border-radius: 12px;
          border: 1px solid var(--border-strong);
          background: linear-gradient(180deg, var(--surface) 0%, var(--surface-2) 100%);
          color: var(--text);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          font-size: 1.05rem;
          box-shadow: 0 3px 0 var(--border-strong), 0 8px 16px -8px rgba(15, 23, 42, 0.22);
          transform: translateY(-1px);
          transition: transform 0.12s ease, background-color 0.16s ease, border-color 0.16s ease, box-shadow 0.12s ease;
        }

        .rk-icon-btn:hover {
          border-color: var(--primary);
          transform: translateY(-2px);
        }

        .rk-icon-btn:active {
          transform: translateY(2px);
          box-shadow: 0 1px 0 var(--border-strong);
        }

        .rk-new-btn {
          height: 38px;
          padding: 0 15px;
          border-radius: 999px;
          border: 1px solid rgba(255, 255, 255, 0.22);
          background: linear-gradient(180deg, #3b82f6 0%, #2563eb 60%, #1d4ed8 100%);
          color: #ffffff;
          font-weight: 700;
          font-size: 0.9rem;
          cursor: pointer;
          box-shadow: 0 3px 0 #1e40af, 0 8px 18px -6px rgba(37, 99, 235, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.35);
          transform: translateY(-1px);
          transition: transform 0.12s ease, background 0.16s ease, box-shadow 0.12s ease;
        }

        .rk-new-btn:hover {
          transform: translateY(-2px);
        }

        .rk-new-btn:active {
          transform: translateY(2px);
          box-shadow: 0 1px 0 #1e40af;
        }

        .rk-match-sub {
          margin-top: 6px;
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 26px;
        }

        .rk-match-name-btn {
          background: none;
          border: none;
          padding: 2px 4px;
          margin-left: -4px;
          border-radius: 8px;
          color: var(--text-muted);
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
        }

        .rk-match-name-btn:hover {
          color: var(--text);
          background: var(--surface-2);
        }

        .rk-inline-form {
          display: flex;
          align-items: center;
          gap: 6px;
          flex: 1;
        }

        .rk-input {
          width: 100%;
          height: 42px;
          padding: 0 12px;
          border-radius: 12px;
          border: 1px solid var(--border-strong);
          background: var(--surface-2);
          color: var(--text);
          font-size: 0.95rem;
          font-weight: 600;
          outline: none;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }

        .rk-input:focus {
          border-color: var(--primary);
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
        }

        .rk-input--compact {
          height: 32px;
          font-size: 0.88rem;
          padding: 0 10px;
        }

        /* Кастомный непрозрачный выпадающий список */
        .rk-dd {
          position: relative;
          width: 100%;
        }

        .rk-dd--open {
          z-index: 40;
        }

        .rk-dd__trigger {
          width: 100%;
          height: 42px;
          padding: 0 11px;
          border-radius: 12px;
          border: 1.5px solid color-mix(in srgb, var(--dd-accent, var(--primary)) 32%, var(--border-strong));
          background:
            linear-gradient(
              135deg,
              var(--dd-tint, transparent) 0%,
              var(--dropdown-bg) 85%
            );
          color: var(--text);
          font-size: 0.92rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          cursor: pointer;
          outline: none;
          box-shadow: 0 3px 0 color-mix(in srgb, var(--dd-accent, var(--border-strong)) 22%, transparent), 0 6px 14px -8px rgba(15, 23, 42, 0.18);
          transition: border-color 0.16s ease, transform 0.12s ease, box-shadow 0.12s ease;
        }

        .rk-dd__trigger:active {
          transform: translateY(1px);
          box-shadow: 0 1px 0 color-mix(in srgb, var(--dd-accent, var(--border-strong)) 22%, transparent);
        }

        .rk-dd__trigger:focus,
        .rk-dd--open .rk-dd__trigger {
          border-color: var(--primary);
        }

        .rk-dd__selected {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }

        .rk-dd__selected-text {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .rk-dd__arrow {
          font-size: 0.85rem;
          color: var(--text-muted);
          flex-shrink: 0;
        }

        .rk-dd__menu {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          z-index: 45;
          background: var(--dropdown-bg);
          border: 1px solid var(--border-strong);
          border-radius: 14px;
          padding: 5px;
          box-shadow: var(--shadow-float);
          display: flex;
          flex-direction: column;
          gap: 3px;
          animation: rkModalPop 0.16s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .rk-dd__option {
          width: 100%;
          border: none;
          background: transparent;
          color: var(--text);
          border-radius: 10px;
          padding: 9px 10px;
          font-size: 0.9rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          cursor: pointer;
          text-align: left;
          transition: background-color 0.14s ease;
        }

        .rk-dd__option:hover {
          background: var(--surface);
        }

        .rk-dd__option--active {
          background: var(--surface);
          color: var(--primary);
        }

        .rk-dd__option-left {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          min-width: 0;
        }

        .rk-dd__check {
          font-size: 0.86rem;
          font-weight: 800;
          color: var(--primary);
        }

        /* Вкладки */
        .rk-tabs {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 4px;
          padding: 4px;
          border-radius: 16px;
          background: var(--surface);
          border: 1px solid var(--border);
          margin-bottom: 12px;
          box-shadow: var(--shadow-card);
        }

        .rk-tab {
          border: 1px solid transparent;
          background: transparent;
          color: var(--text-muted);
          font-weight: 700;
          font-size: 0.84rem;
          padding: 9px 4px;
          border-radius: 12px;
          cursor: pointer;
          transition: background-color 0.16s ease, color 0.16s ease, transform 0.12s ease, box-shadow 0.12s ease;
          white-space: nowrap;
        }

        .rk-tab:active {
          transform: translateY(1px);
        }

        .rk-tab--active {
          background: linear-gradient(180deg, #3b82f6 0%, #2563eb 65%, #1d4ed8 100%);
          border-color: rgba(255, 255, 255, 0.2);
          color: #ffffff;
          box-shadow: 0 3px 0 #1e40af, 0 8px 16px -6px rgba(37, 99, 235, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.32);
          transform: translateY(-1px);
        }

        .rk-panel {
          animation: rkItemIn 0.22s ease;
        }

        .rk-toolbar-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 10px;
          padding: 0 2px;
        }

        .rk-mode-note {
          font-size: 0.84rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .rk-link-btn {
          background: none;
          border: none;
          padding: 4px 6px;
          border-radius: 8px;
          color: var(--primary);
          font-size: 0.86rem;
          font-weight: 700;
          cursor: pointer;
        }

        .rk-link-btn:hover {
          background: var(--surface-2);
        }

        /* Карточки игроков в стиле костяшек Руммикуба */
        .rk-players-grid {
          display: grid;
          gap: 10px;
          margin-bottom: 12px;
        }

        .rk-players-grid--2 {
          grid-template-columns: repeat(2, 1fr);
        }

        .rk-players-grid--3 {
          grid-template-columns: repeat(3, 1fr);
        }

        .rk-players-grid--4 {
          grid-template-columns: repeat(2, 1fr);
        }

        @media (min-width: 540px) {
          .rk-players-grid--4 {
            grid-template-columns: repeat(4, 1fr);
          }
        }

        .rk-tile-card {
          position: relative;
          border-radius: 18px;
          background:
            linear-gradient(
              165deg,
              var(--tile-tint, transparent) 0%,
              color-mix(in srgb, var(--tile-tint, transparent) 30%, transparent) 38%,
              var(--surface) 78%
            );
          border: 1.5px solid color-mix(in srgb, var(--tile-accent) 32%, var(--border));
          padding: 12px 10px 12px;
          box-shadow:
            0 10px 22px -12px rgba(15, 23, 42, 0.24),
            0 4px 0 -1px color-mix(in srgb, var(--tile-accent) 22%, transparent),
            inset 0 1px 0 rgba(255, 255, 255, 0.65);
          transition: transform 0.16s ease, border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
          overflow: hidden;
          animation: rkItemIn 0.24s ease;
        }

        .rk-theme--dark .rk-tile-card {
          background:
            linear-gradient(
              165deg,
              var(--tile-tint, transparent) 0%,
              color-mix(in srgb, var(--tile-tint, transparent) 35%, transparent) 42%,
              var(--surface) 82%
            );
          box-shadow:
            0 12px 26px -10px rgba(0, 0, 0, 0.82),
            0 4px 0 -1px color-mix(in srgb, var(--tile-accent) 32%, #000000),
            inset 0 1px 0 rgba(255, 255, 255, 0.10);
        }

        .rk-tile-card::before {
          content: "";
          position: absolute;
          top: 0;
          left: 0;
          right: 0;
          height: 5px;
          background: linear-gradient(90deg, var(--tile-accent), color-mix(in srgb, var(--tile-accent) 68%, transparent));
        }

        .rk-tile-card--leader {
          border-color: var(--tile-accent);
        }

        .rk-tile-card--target {
          transform: translateY(-2px);
          border-color: var(--tile-accent);
          background:
            linear-gradient(155deg, var(--tile-tint-strong, transparent) 0%, var(--surface) 78%),
            var(--surface);
        }

        .rk-tile-top {
          display: flex;
          align-items: center;
          gap: 6px;
          margin-top: 2px;
          margin-bottom: 6px;
          min-width: 0;
        }

        .rk-tile-dot {
          width: 10px;
          height: 10px;
          border-radius: 999px;
          flex-shrink: 0;
          border: 1px solid rgba(128, 128, 128, 0.35);
        }

        .rk-tile-name {
          font-size: 0.88rem;
          font-weight: 700;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .rk-font--large .rk-tile-name {
          font-size: 1.1rem;
          font-weight: 800;
        }

        .rk-tile-score-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 4px;
        }

        .rk-tile-score {
          font-size: 1.85rem;
          font-weight: 900;
          letter-spacing: -0.03em;
          font-variant-numeric: tabular-nums;
          line-height: 1.1;
        }

        .rk-font--large .rk-tile-score {
          font-size: 2.45rem;
        }

        .rk-delta-badge {
          font-size: 0.8rem;
          font-weight: 800;
          padding: 2px 6px;
          border-radius: 999px;
          background: var(--surface-2);
          border: 1px solid var(--border-strong);
          animation: rkBadgePop 1.5s ease forwards;
          font-variant-numeric: tabular-nums;
        }

        .rk-tile-footer {
          margin-top: 6px;
          font-size: 0.76rem;
          font-weight: 700;
          color: var(--text-muted);
          min-height: 18px;
          display: flex;
          align-items: center;
        }

        .rk-leader-tag {
          color: var(--primary);
          font-weight: 800;
        }

        .rk-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 20px;
          padding: 14px;
          box-shadow: var(--shadow-card);
          margin-bottom: 12px;
        }

        .rk-card-head {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 10px;
        }

        .rk-card-title {
          margin: 0;
          font-size: 1.02rem;
          font-weight: 800;
        }

        .rk-card-sub {
          font-size: 0.8rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .rk-score-rows {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 12px;
        }

        .rk-score-row {
          display: grid;
          grid-template-columns: 1.15fr 0.85fr;
          gap: 8px;
          align-items: center;
        }

        .rk-error-text {
          margin: 0 0 10px;
          font-size: 0.84rem;
          font-weight: 700;
          color: var(--danger);
        }

        .rk-submit-btn {
          width: 100%;
          height: 48px;
          border-radius: 15px;
          border: 1px solid rgba(255, 255, 255, 0.25);
          background: linear-gradient(180deg, #3b82f6 0%, #2563eb 58%, #1d4ed8 100%);
          color: #ffffff;
          font-size: 0.98rem;
          font-weight: 800;
          letter-spacing: 0.01em;
          cursor: pointer;
          box-shadow:
            0 5px 0 #1e40af,
            0 12px 22px -8px rgba(37, 99, 235, 0.55),
            inset 0 1px 0 rgba(255, 255, 255, 0.38);
          transform: translateY(-2px);
          transition: background 0.15s ease, transform 0.1s ease, box-shadow 0.1s ease;
        }

        .rk-submit-btn:hover {
          transform: translateY(-3px);
          box-shadow:
            0 6px 0 #1e40af,
            0 15px 26px -8px rgba(37, 99, 235, 0.65),
            inset 0 1px 0 rgba(255, 255, 255, 0.45);
        }

        .rk-submit-btn:active {
          transform: translateY(2px);
          box-shadow:
            0 1px 0 #1e40af,
            0 4px 10px -4px rgba(37, 99, 235, 0.45),
            inset 0 1px 0 rgba(255, 255, 255, 0.22);
        }

        .rk-submit-btn--shake {
          animation: rkShake 0.36s ease;
        }

        /* Сводка партии: всегда 3 горизонтальные плашки */
        .rk-summary-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 7px;
          margin-bottom: 12px;
        }

        .rk-summary-box {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 15px;
          padding: 9px 8px;
          box-shadow: var(--shadow-card);
          min-width: 0;
        }

        .rk-summary-label {
          font-size: 0.7rem;
          font-weight: 700;
          color: var(--text-muted);
          margin-bottom: 5px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .rk-summary-val {
          font-size: 0.9rem;
          font-weight: 800;
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 4px;
          font-variant-numeric: tabular-nums;
        }

        /* Мини-костяшки в списках игр */
        .rk-tile-chip {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 9px;
          border-radius: 9px;
          border: 1px solid;
          font-size: 0.82rem;
          font-weight: 700;
          line-height: 1.2;
          max-width: 100%;
        }

        .rk-tile-chip--compact {
          padding: 2px 6px;
          border-radius: 7px;
          font-size: 0.74rem;
          gap: 4px;
        }

        .rk-tile-chip__dot {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          flex-shrink: 0;
        }

        .rk-tile-chip--compact .rk-tile-chip__dot {
          width: 6px;
          height: 6px;
        }

        .rk-tile-chip__name {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .rk-section-eyebrow {
          font-size: 0.76rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: var(--text-muted);
          margin: 2px 2px 8px;
        }

        .rk-games-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .rk-game-item {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 11px 12px;
          box-shadow: var(--shadow-card);
          animation: rkItemIn 0.2s ease;
        }

        .rk-game-item__top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 8px;
        }

        .rk-game-item__meta {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 0.84rem;
        }

        .rk-game-item__num {
          font-weight: 800;
        }

        .rk-game-item__time {
          color: var(--text-muted);
          font-weight: 600;
        }

        .rk-del-btn {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--text-muted);
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease;
        }

        .rk-del-btn:hover {
          color: var(--danger);
          background: var(--danger-soft);
          border-color: rgba(220, 38, 38, 0.25);
        }

        .rk-game-item__entries {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .rk-game-entry-line {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 3px 2px;
          border-bottom: 1px solid var(--border);
        }

        .rk-game-entry-line:last-child {
          border-bottom: none;
        }

        .rk-game-delta {
          font-weight: 800;
          font-size: 0.94rem;
          font-variant-numeric: tabular-nums;
        }

        /* Диаграмма */
        .rk-empty-chart {
          padding: 36px 16px;
          text-align: center;
          color: var(--text-muted);
          font-size: 0.9rem;
          font-weight: 600;
          border: 1px dashed var(--border-strong);
          border-radius: 16px;
        }

        .rk-chart-legend {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 10px;
        }

        .rk-chart-legend-item {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 9px;
          border-radius: 10px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          font-size: 0.84rem;
        }

        .rk-chart-swatch {
          width: 9px;
          height: 9px;
          border-radius: 999px;
        }

        .rk-chart-legend-name {
          font-weight: 700;
        }

        .rk-chart-legend-val {
          font-variant-numeric: tabular-nums;
        }

        .rk-chart-svg-box {
          width: 100%;
          overflow: hidden;
          border-radius: 14px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          padding: 6px 4px;
        }

        .rk-chart-svg {
          width: 100%;
          height: auto;
          display: block;
        }

        .rk-chart-axis-text {
          fill: var(--text-muted);
          font-size: 11px;
          font-weight: 700;
        }

        .rk-chart-axis-text--active {
          fill: var(--text);
          font-weight: 800;
        }

        .rk-chart-step-bar {
          margin-top: 10px;
          padding-top: 10px;
          border-top: 1px solid var(--border);
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .rk-chart-step-label {
          font-size: 0.82rem;
          font-weight: 700;
          color: var(--text-muted);
        }

        .rk-chart-step-pills {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .rk-chart-step-pill {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 0.84rem;
          font-variant-numeric: tabular-nums;
        }

        /* Архив */
        .rk-archive-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 18px;
          padding: 13px 14px;
          box-shadow: var(--shadow-card);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          animation: rkItemIn 0.2s ease;
        }

        .rk-archive-main {
          flex: 1;
          min-width: 0;
          background: none;
          border: none;
          padding: 0;
          text-align: left;
          color: inherit;
          cursor: pointer;
        }

        .rk-archive-title {
          font-size: 0.98rem;
          font-weight: 800;
          margin-bottom: 3px;
        }

        .rk-archive-meta {
          font-size: 0.8rem;
          color: var(--text-muted);
          font-weight: 600;
          margin-bottom: 8px;
        }

        .rk-archive-scores {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .rk-archive-chip {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-size: 0.8rem;
          font-weight: 700;
          padding: 2px 7px 2px 3px;
          border-radius: 9px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          font-variant-numeric: tabular-nums;
        }

        .rk-archive-actions {
          display: flex;
          flex-direction: column;
          gap: 6px;
          flex-shrink: 0;
        }

        .rk-secondary-btn {
          height: 34px;
          padding: 0 12px;
          border-radius: 10px;
          border: 1px solid var(--border-strong);
          background: var(--surface-2);
          color: var(--text);
          font-size: 0.84rem;
          font-weight: 700;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease;
        }

        .rk-secondary-btn:hover {
          border-color: var(--primary);
        }

        .rk-danger-btn {
          height: 38px;
          padding: 0 14px;
          border-radius: 12px;
          border: 1px solid rgba(220, 38, 38, 0.35);
          background: var(--danger-soft);
          color: var(--danger);
          font-size: 0.88rem;
          font-weight: 800;
          cursor: pointer;
        }

        /* Модальные окна */
        .rk-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 50;
          background: rgba(2, 6, 23, 0.56);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          animation: rkFadeIn 0.18s ease;
        }

        .rk-modal-backdrop--top {
          z-index: 65;
        }

        .rk-modal-card {
          width: 100%;
          max-width: 460px;
          max-height: 88dvh;
          overflow-y: auto;
          background: var(--glass-modal);
          color: var(--text);
          border: 1px solid var(--border-strong);
          border-radius: 22px;
          padding: 18px;
          box-shadow: var(--shadow-float);
          animation: rkModalPop 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .rk-modal-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          margin-bottom: 14px;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--border);
        }

        .rk-modal-title {
          margin: 0;
          font-size: 1.12rem;
          font-weight: 800;
        }

        .rk-close-btn {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          border: 1px solid var(--border);
          background: var(--surface-2);
          color: var(--text);
          font-size: 1rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .rk-setting-block {
          padding: 12px;
          border-radius: 15px;
          background: var(--surface-2);
          border: 1px solid var(--border);
          margin-bottom: 10px;
        }

        .rk-setting-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .rk-setting-label {
          font-size: 0.94rem;
          font-weight: 800;
          margin-bottom: 2px;
        }

        .rk-setting-desc {
          font-size: 0.8rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .rk-seg-group {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 6px;
          margin-top: 8px;
        }

        .rk-seg-btn {
          height: 38px;
          border-radius: 11px;
          border: 1px solid var(--border-strong);
          background: var(--surface);
          color: var(--text);
          font-weight: 700;
          font-size: 0.88rem;
          cursor: pointer;
        }

        .rk-seg-btn--active {
          background: var(--primary);
          border-color: var(--primary);
          color: #ffffff;
        }

        .rk-switch {
          position: relative;
          width: 48px;
          height: 28px;
          flex-shrink: 0;
        }

        .rk-switch input {
          opacity: 0;
          width: 0;
          height: 0;
        }

        .rk-switch-slider {
          position: absolute;
          inset: 0;
          border-radius: 999px;
          background: var(--border-strong);
          cursor: pointer;
          transition: background-color 0.18s ease;
        }

        .rk-switch-slider::before {
          content: "";
          position: absolute;
          width: 22px;
          height: 22px;
          left: 3px;
          top: 3px;
          border-radius: 999px;
          background: #ffffff;
          transition: transform 0.18s ease;
          box-shadow: 0 2px 5px rgba(0, 0, 0, 0.25);
        }

        .rk-switch input:checked + .rk-switch-slider {
          background: var(--primary);
        }

        .rk-switch input:checked + .rk-switch-slider::before {
          transform: translateX(20px);
        }

        .rk-modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 14px;
          padding-top: 12px;
          border-top: 1px solid var(--border);
        }

        .rk-setup-wrap {
          min-height: 100dvh;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px 14px;
        }

        .rk-setup-card {
          width: 100%;
          max-width: 440px;
          background: var(--surface);
          border: 1px solid var(--border-strong);
          border-radius: 24px;
          padding: 20px 18px;
          box-shadow: var(--shadow-float);
          animation: rkModalPop 0.24s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .rk-setup-title {
          margin: 0 0 4px;
          font-size: 1.35rem;
          font-weight: 900;
        }

        .rk-setup-sub {
          margin: 0 0 16px;
          font-size: 0.88rem;
          color: var(--text-muted);
          font-weight: 600;
        }

        .rk-count-picker {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 8px;
          margin-bottom: 16px;
        }

        .rk-count-btn {
          height: 42px;
          border-radius: 12px;
          border: 1px solid var(--border-strong);
          background: linear-gradient(180deg, var(--surface) 0%, var(--surface-2) 100%);
          color: var(--text);
          font-weight: 800;
          font-size: 0.92rem;
          cursor: pointer;
          box-shadow: 0 3px 0 var(--border-strong), 0 6px 14px -8px rgba(15, 23, 42, 0.2);
          transform: translateY(-1px);
          transition: transform 0.12s ease, box-shadow 0.12s ease, background 0.15s ease;
        }

        .rk-count-btn:active {
          transform: translateY(2px);
          box-shadow: 0 1px 0 var(--border-strong);
        }

        .rk-count-btn--active {
          background: linear-gradient(180deg, #3b82f6 0%, #2563eb 60%, #1d4ed8 100%);
          border-color: rgba(255, 255, 255, 0.22);
          color: #ffffff;
          box-shadow: 0 3px 0 #1e40af, 0 8px 16px -6px rgba(37, 99, 235, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.34);
        }

        .rk-setup-players {
          display: flex;
          flex-direction: column;
          gap: 8px;
          margin-bottom: 18px;
        }

        .rk-setup-player-row {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 6px 8px;
          border-radius: 14px;
          background: var(--surface-2);
          border: 1px solid var(--border);
        }
      `}</style>

      {!state.isConfigured ? (
        <div className="rk-setup-wrap">
          <form className="rk-setup-card" onSubmit={handleCompleteSetup}>
            <h1 className="rk-setup-title">Руммикуб Трекер</h1>
            <p className="rk-setup-sub">
              Выберите число игроков и имена. Цвета костяшек фиксированы на матч.
            </p>

            <div className="rk-count-picker">
              {[2, 3, 4].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  className={`rk-count-btn ${
                    setupCount === cnt ? "rk-count-btn--active" : ""
                  }`}
                  onClick={() => setSetupCount(cnt)}
                >
                  {cnt} игрока
                </button>
              ))}
            </div>

            <div className="rk-setup-players">
              {Array.from({ length: setupCount }, (_, idx) => {
                const theme = PLAYER_THEMES[idx];
                return (
                  <div key={idx} className="rk-setup-player-row">
                    <span
                      className="rk-tile-dot"
                      style={{
                        backgroundColor: idx === 3 && isDark ? "#f4f4f5" : theme.dot,
                        width: 14,
                        height: 14,
                      }}
                      title={theme.tileLabel}
                    />
                    <input
                      type="text"
                      className="rk-input"
                      maxLength={18}
                      value={setupNames[idx] ?? ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSetupNames((prev) =>
                          prev.map((item, i) => (i === idx ? val : item))
                        );
                      }}
                      placeholder={`Игрок ${idx + 1} (${theme.name.toLowerCase()})`}
                    />
                  </div>
                );
              })}
            </div>

            <button type="submit" className="rk-submit-btn">
              Начать партию
            </button>
          </form>
        </div>
      ) : (
        <div className="rk-shell">
          <header className="rk-header">
            <div className="rk-header-top">
              <h1 className="rk-brand-title">
                Руммикуб • {state.playerCount}{" "}
                {state.playerCount === 2
                  ? "игрока"
                  : state.playerCount === 3
                  ? "игрока"
                  : "игроков"}
              </h1>
              <div className="rk-header-actions">
                <button
                  type="button"
                  className="rk-icon-btn"
                  onClick={() => setSettingsOpen(true)}
                  aria-label="Настройки"
                  title="Настройки"
                >
                  ⚙
                </button>
                {!isViewOnly && (
                  <button
                    type="button"
                    className="rk-new-btn"
                    onClick={openNewMatchModal}
                  >
                    Новая
                  </button>
                )}
              </div>
            </div>

            <div className="rk-match-sub">
              {editingTitle ? (
                <form className="rk-inline-form" onSubmit={handleSaveTitle}>
                  <input
                    type="text"
                    className="rk-input rk-input--compact"
                    maxLength={32}
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    autoFocus
                  />
                  <button type="submit" className="rk-secondary-btn">
                    Сохранить
                  </button>
                  <button
                    type="button"
                    className="rk-secondary-btn"
                    onClick={() => {
                      setTitleDraft(state.currentMatch.title);
                      setEditingTitle(false);
                    }}
                  >
                    Отмена
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  className="rk-match-name-btn"
                  onClick={() => {
                    setTitleDraft(state.currentMatch.title);
                    setEditingTitle(true);
                  }}
                >
                  <span>{state.currentMatch.title}</span>
                  <span>✎</span>
                </button>
              )}
            </div>
          </header>

          <nav className="rk-tabs" aria-label="Разделы трекера">
            <button
              type="button"
              className={`rk-tab ${activeTab === "score" ? "rk-tab--active" : ""}`}
              onClick={() => setActiveTab("score")}
            >
              Счёт
            </button>
            <button
              type="button"
              className={`rk-tab ${activeTab === "chart" ? "rk-tab--active" : ""}`}
              onClick={() => setActiveTab("chart")}
            >
              Диаграмма
            </button>
            <button
              type="button"
              className={`rk-tab ${activeTab === "games" ? "rk-tab--active" : ""}`}
              onClick={() => setActiveTab("games")}
            >
              Игры ({state.currentMatch.games.length})
            </button>
            <button
              type="button"
              className={`rk-tab ${activeTab === "archive" ? "rk-tab--active" : ""}`}
              onClick={() => setActiveTab("archive")}
            >
              Архив ({state.archive.length})
            </button>
          </nav>

          {activeTab === "score" && (
            <div className="rk-panel">
              <div className="rk-toolbar-row">
                <span className="rk-mode-note">
                  Режим: меньше очков — лучше
                </span>
                {!isViewOnly && !editingNames && (
                  <button
                    type="button"
                    className="rk-link-btn"
                    onClick={() => {
                      setNameDrafts(state.players.map((p) => p.name));
                      setEditingNames(true);
                    }}
                  >
                    Имена игроков
                  </button>
                )}
              </div>

              {editingNames && (
                <form className="rk-card" onSubmit={handleSaveInlineNames}>
                  <div className="rk-card-head">
                    <h2 className="rk-card-title">Имена игроков</h2>
                  </div>
                  <div className="rk-score-rows">
                    {state.players.map((p, idx) => {
                      const theme = PLAYER_THEMES[p.colorIdx % PLAYER_THEMES.length];
                      return (
                        <div key={p.id} className="rk-setup-player-row">
                          <span
                            className="rk-tile-dot"
                            style={{
                              backgroundColor:
                                idx === 3 && isDark ? "#f4f4f5" : theme.dot,
                            }}
                          />
                          <input
                            type="text"
                            className="rk-input rk-input--compact"
                            maxLength={18}
                            value={nameDrafts[idx] ?? ""}
                            onChange={(e) => {
                              const v = e.target.value;
                              setNameDrafts((prev) =>
                                prev.map((item, i) => (i === idx ? v : item))
                              );
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="rk-inline-form">
                    <button type="submit" className="rk-submit-btn" style={{ height: 38 }}>
                      Сохранить имена
                    </button>
                    <button
                      type="button"
                      className="rk-secondary-btn"
                      style={{ height: 38 }}
                      onClick={() => setEditingNames(false)}
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              )}

              <div
                className={`rk-players-grid rk-players-grid--${state.playerCount}`}
              >
                {state.players.map((p, idx) => {
                  const theme = PLAYER_THEMES[p.colorIdx % PLAYER_THEMES.length];
                  const score = totals[idx] ?? 0;
                  const isLeader =
                    state.currentMatch.games.length > 0 && score === minScore;
                  const isTargeted =
                    !isViewOnly && rows.some((r) => Number(r.playerIdx) === idx);
                  const diffFromLeader = score - minScore;
                  const badgeText = recentBadges[idx];
                  const accentColor =
                    p.colorIdx === 3 && isDark ? "#e4e4e7" : theme.dot;
                  const softTint = isDark ? theme.softBgDark : theme.softBg;
                  const strongTint = isDark ? theme.badgeBgDark : theme.badgeBg;
                  const combinedShadow = isTargeted
                    ? `${theme.glow}, 0 0 0 2px ${isDark ? theme.borderDark : theme.border}`
                    : isLeader
                    ? theme.glow
                    : undefined;

                  return (
                    <div
                      key={p.id}
                      className={`rk-tile-card ${
                        isLeader ? "rk-tile-card--leader" : ""
                      } ${isTargeted ? "rk-tile-card--target" : ""}`}
                      style={{
                        "--tile-accent": accentColor,
                        "--tile-tint": softTint,
                        "--tile-tint-strong": strongTint,
                        boxShadow: combinedShadow,
                      }}
                    >
                      <div className="rk-tile-top">
                        <span
                          className="rk-tile-dot"
                          style={{ backgroundColor: accentColor }}
                        />
                        <span className="rk-tile-name">{p.name}</span>
                      </div>

                      <div className="rk-tile-score-row">
                        <OdometerNumber
                          value={score}
                          className="rk-tile-score"
                        />
                        {badgeText && (
                          <span
                            key={badgeText + idx}
                            className="rk-delta-badge"
                            style={{ color: accentColor }}
                          >
                            {badgeText}
                          </span>
                        )}
                      </div>

                      <div className="rk-tile-footer">
                        {state.currentMatch.games.length === 0 ? (
                          <span>0 очк.</span>
                        ) : isLeader ? (
                          <span className="rk-leader-tag">★ Лидер</span>
                        ) : (
                          <span>+{diffFromLeader} очк.</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {!isViewOnly && (
              <form className="rk-card" onSubmit={handleAddGame}>
                <div className="rk-card-head">
                  <h2 className="rk-card-title">
                    Игра {state.currentMatch.games.length + 1}
                  </h2>
                  <span className="rk-card-sub">
                    {neededInputs}{" "}
                    {neededInputs === 1 ? "игрок" : "игрока"} • целые &gt; 0
                  </span>
                </div>

                <div className="rk-score-rows">
                  {rows.map((row, rIdx) => (
                    <div key={rIdx} className="rk-score-row">
                      <PlayerSelect
                        value={row.playerIdx}
                        onChange={(val) => handleRowPlayerChange(rIdx, val)}
                        players={state.players}
                        excludedIndices={rows
                          .map((otherRow, otherIdx) =>
                            otherIdx !== rIdx ? Number(otherRow.playerIdx) : null
                          )
                          .filter((x) => x !== null)}
                        isDark={isDark}
                        ariaLabel={`Игрок ${rIdx + 1}`}
                      />

                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        className="rk-input"
                        placeholder="Кол-во очков"
                        value={row.points}
                        onChange={(e) =>
                          handleRowPointsChange(rIdx, e.target.value)
                        }
                        aria-label={`Очки игрока ${rIdx + 1}`}
                      />
                    </div>
                  ))}
                </div>

                {formError && <p className="rk-error-text">{formError}</p>}

                <button
                  type="submit"
                  className={`rk-submit-btn ${
                    shakeSubmit ? "rk-submit-btn--shake" : ""
                  }`}
                  onAnimationEnd={() => setShakeSubmit(false)}
                >
                  Добавить очки
                </button>
              </form>
              )}

              {!state.settings.hideSummary && (
                <div className="rk-summary-grid">
                  <div className="rk-summary-box">
                    <div className="rk-summary-label">Сыграно игр</div>
                    <div className="rk-summary-val">{summary.gamesPlayed}</div>
                  </div>

                  <div className="rk-summary-box">
                    <div className="rk-summary-label">Лидер по играм</div>
                    <div className="rk-summary-val">
                      {summary.zeroLeaders.length === 0 ? (
                        <span>—</span>
                      ) : (
                        <>
                          {summary.zeroLeaders.map((item) => (
                            <TileChip
                              key={item.player.id}
                              player={item.player}
                              isDark={isDark}
                              compact
                            />
                          ))}
                          <span>({summary.maxZero})</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="rk-summary-box">
                    <div className="rk-summary-label">Макс. ход</div>
                    <div className="rk-summary-val">
                      {!summary.maxMove ? (
                        <span>—</span>
                      ) : (
                        <>
                          <span>+{summary.maxMove.delta}</span>
                          <TileChip
                            player={summary.maxMove.player}
                            isDark={isDark}
                            compact
                          />
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {recentGames.length > 0 && (
                <div className="rk-card">
                  <div className="rk-section-eyebrow">Последние игры</div>
                  <div className="rk-games-list">
                    {recentGames.map((g) => (
                      <div key={g.id} className="rk-game-item">
                        <div className="rk-game-item__top">
                          <div className="rk-game-item__meta">
                            <span className="rk-game-item__num">
                              Игра {g.number}
                            </span>
                            <span className="rk-game-item__time">
                              {formatTime(g.createdAt)}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="rk-del-btn"
                            title="Удалить запись игры"
                            aria-label={`Удалить игру ${g.number}`}
                            onClick={() =>
                              setConfirmAction({
                                type: "delete-game",
                                gameId: g.id,
                                gameNumber: g.number,
                              })
                            }
                          >
                            ✕
                          </button>
                        </div>

                        <div className="rk-game-item__entries">
                          {(g.entries || []).map((en, idx) => {
                            const pl = state.players[en.playerIdx];
                            return (
                              <div key={idx} className="rk-game-entry-line">
                                <TileChip
                                  player={pl}
                                  isDark={isDark}
                                  compact
                                />
                                <span className="rk-game-delta">
                                  +{en.delta}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === "chart" && (
            <div className="rk-panel">
              <div className="rk-card">
                <div className="rk-card-head">
                  <h2 className="rk-card-title">Динамика счёта</h2>
                  <span className="rk-card-sub">меньше очков — лучше</span>
                </div>
                <ProgressionChart
                  games={state.currentMatch.games}
                  players={state.players}
                  isDark={isDark}
                />
              </div>
            </div>
          )}

          {activeTab === "games" && (
            <div className="rk-panel">
              {gamesNewestFirst.length === 0 ? (
                <div className="rk-card">
                  <div className="rk-empty-chart">
                    В текущей партии пока нет записанных игр
                  </div>
                </div>
              ) : (
                <div className="rk-games-list">
                  {gamesNewestFirst.map((g) => (
                    <div key={g.id} className="rk-game-item">
                      <div className="rk-game-item__top">
                        <div className="rk-game-item__meta">
                          <span className="rk-game-item__num">
                            Игра {g.number}
                          </span>
                          <span className="rk-game-item__time">
                            {formatTime(g.createdAt)}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="rk-del-btn"
                          title="Удалить запись игры"
                          aria-label={`Удалить игру ${g.number}`}
                          onClick={() =>
                            setConfirmAction({
                              type: "delete-game",
                              gameId: g.id,
                              gameNumber: g.number,
                            })
                          }
                        >
                          ✕
                        </button>
                      </div>

                      <div className="rk-game-item__entries">
                        {(g.entries || []).map((en, idx) => {
                          const pl = state.players[en.playerIdx];
                          return (
                            <div key={idx} className="rk-game-entry-line">
                              <TileChip player={pl} isDark={isDark} compact />
                              <span className="rk-game-delta">+{en.delta}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "archive" && (
            <div className="rk-panel">
              {state.archive.length === 0 ? (
                <div className="rk-card">
                  <div className="rk-empty-chart">
                    Архив пока пуст. Завершённые партии появятся здесь при
                    создании новой партии.
                  </div>
                </div>
              ) : (
                <>
                  <div className="rk-toolbar-row">
                    <span className="rk-mode-note">
                      Сохранённые партии: {state.archive.length}
                    </span>
                    <button
                      type="button"
                      className="rk-link-btn"
                      style={{ color: "var(--danger)" }}
                      onClick={() =>
                        setConfirmAction({ type: "clear-archive" })
                      }
                    >
                      Очистить архив
                    </button>
                  </div>

                  <div className="rk-games-list">
                    {state.archive.map((m) => {
                      const mTotals = computeTotals(m.games, state.playerCount);
                      return (
                        <div key={m.id} className="rk-archive-card">
                          <button
                            type="button"
                            className="rk-archive-main"
                            onClick={() => setSelectedArchiveId(m.id)}
                          >
                            <div className="rk-archive-title">{m.title}</div>
                            <div className="rk-archive-meta">
                              {formatDateShort(m.createdAt)} •{" "}
                              {(m.games || []).length} игр
                            </div>
                            <div className="rk-archive-scores">
                              {state.players.map((p, idx) => (
                                <span key={p.id} className="rk-archive-chip">
                                  <TileChip
                                    player={p}
                                    isDark={isDark}
                                    compact
                                  />
                                  <span>{mTotals[idx] ?? 0}</span>
                                </span>
                              ))}
                            </div>
                          </button>

                          <div className="rk-archive-actions">
                            <button
                              type="button"
                              className="rk-secondary-btn"
                              onClick={() =>
                                handleContinueArchivedMatch(m.id)
                              }
                            >
                              Продолжить
                            </button>
                            <button
                              type="button"
                              className="rk-secondary-btn"
                              style={{ color: "var(--danger)" }}
                              onClick={() =>
                                setConfirmAction({
                                  type: "delete-archive",
                                  matchId: m.id,
                                  title: m.title,
                                })
                              }
                            >
                              Удалить
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {settingsOpen && (
        <div
          className="rk-modal-backdrop"
          onClick={() => setSettingsOpen(false)}
        >
          <div
            className="rk-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rk-modal-head">
              <h2 className="rk-modal-title">Настройки</h2>
              <button
                type="button"
                className="rk-close-btn"
                onClick={() => setSettingsOpen(false)}
                aria-label="Закрыть настройки"
              >
                ✕
              </button>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label">Тема оформления</div>
              <div className="rk-seg-group">
                <button
                  type="button"
                  className={`rk-seg-btn ${
                    state.settings.theme === "dark" ? "rk-seg-btn--active" : ""
                  }`}
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, theme: "dark" },
                    }))
                  }
                >
                  Тёмная
                </button>
                <button
                  type="button"
                  className={`rk-seg-btn ${
                    state.settings.theme === "light" ? "rk-seg-btn--active" : ""
                  }`}
                  onClick={() =>
                    setState((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, theme: "light" },
                    }))
                  }
                >
                  Светлая
                </button>
              </div>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-row">
                <div>
                  <div className="rk-setting-label">Крупный шрифт</div>
                  <div className="rk-setting-desc">
                    Увеличивает имена и счёт на карточках
                  </div>
                </div>
                <label className="rk-switch">
                  <input
                    type="checkbox"
                    checked={state.settings.largeFont}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          largeFont: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span className="rk-switch-slider" />
                </label>
              </div>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-row">
                <div>
                  <div className="rk-setting-label">Скрывать сводку</div>
                  <div className="rk-setting-desc">
                    Убирает блок «Сыграно игр • Лидер по играм • Макс. ход» на
                    вкладке «Счёт»
                  </div>
                </div>
                <label className="rk-switch">
                  <input
                    type="checkbox"
                    checked={state.settings.hideSummary}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          hideSummary: e.target.checked,
                        },
                      }))
                    }
                  />
                  <span className="rk-switch-slider" />
                </label>
              </div>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label">Ссылка для друзей (только чтение)</div>
              <div className="rk-setting-desc" style={{ marginBottom: 8 }}>
                Статус: {syncStatus} • Комната: {roomId}
              </div>
              <button
                type="button"
                className="rk-secondary-btn"
                style={{ width: "100%" }}
                onClick={handleCopyViewerLink}
              >
                {copiedLink ? "Ссылка скопирована ✓" : "Скопировать ссылку просмотра"}
              </button>
            </div>

            <div className="rk-setting-desc" style={{ padding: "4px 4px 0" }}>
              Подсчёт очков: меньше очков — лучше.
            </div>
          </div>
        </div>
      )}

      {newMatchModalOpen && (
        <div
          className="rk-modal-backdrop"
          onClick={() => setNewMatchModalOpen(false)}
        >
          <form
            className="rk-modal-card"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateNewMatch}
          >
            <div className="rk-modal-head">
              <h2 className="rk-modal-title">Новая партия</h2>
              <button
                type="button"
                className="rk-close-btn"
                onClick={() => setNewMatchModalOpen(false)}
                aria-label="Закрыть окно"
              >
                ✕
              </button>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label">Количество игроков</div>
              <div className="rk-count-picker" style={{ marginTop: 8, marginBottom: 0 }}>
                {[2, 3, 4].map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    className={`rk-count-btn ${
                      newMatchCount === cnt ? "rk-count-btn--active" : ""
                    }`}
                    onClick={() => setNewMatchCount(cnt)}
                  >
                    {cnt} игрока
                  </button>
                ))}
              </div>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label" style={{ marginBottom: 8 }}>
                Имена игроков
              </div>
              <div className="rk-setup-players" style={{ marginBottom: 0 }}>
                {Array.from({ length: newMatchCount }, (_, idx) => {
                  const theme = PLAYER_THEMES[idx];
                  return (
                    <div key={idx} className="rk-setup-player-row">
                      <span
                        className="rk-tile-dot"
                        style={{
                          backgroundColor: idx === 3 && isDark ? "#f4f4f5" : theme.dot,
                          width: 14,
                          height: 14,
                        }}
                        title={theme.tileLabel}
                      />
                      <input
                        type="text"
                        className="rk-input"
                        maxLength={18}
                        value={newMatchNames[idx] ?? ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNewMatchNames((prev) =>
                            prev.map((item, i) => (i === idx ? val : item))
                          );
                        }}
                        placeholder={`Игрок ${idx + 1} (${theme.name.toLowerCase()})`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label">Название партии</div>
              <div className="rk-setting-desc" style={{ marginBottom: 8 }}>
                {state.currentMatch.games.length > 0
                  ? "Текущая партия будет сохранена в архив."
                  : "Текущая партия ещё не содержит игр."}
              </div>
              <input
                type="text"
                className="rk-input"
                maxLength={32}
                value={newMatchTitle}
                onChange={(e) => setNewMatchTitle(e.target.value)}
                placeholder="Например, Партия 2"
                autoFocus
              />
            </div>

            <div className="rk-modal-footer">
              <button
                type="button"
                className="rk-secondary-btn"
                onClick={() => setNewMatchModalOpen(false)}
              >
                Отмена
              </button>
              <button type="submit" className="rk-new-btn">
                Создать
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedArchiveMatch && (
        <div
          className="rk-modal-backdrop"
          onClick={() => setSelectedArchiveId(null)}
        >
          <div
            className="rk-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rk-modal-head">
              <div>
                <h2 className="rk-modal-title">{selectedArchiveMatch.title}</h2>
                <div className="rk-setting-desc">
                  {formatDateShort(selectedArchiveMatch.createdAt)} •{" "}
                  {(selectedArchiveMatch.games || []).length} игр
                </div>
              </div>
              <button
                type="button"
                className="rk-close-btn"
                onClick={() => setSelectedArchiveId(null)}
                aria-label="Закрыть просмотр архива"
              >
                ✕
              </button>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label" style={{ marginBottom: 8 }}>
                Итоговый счёт
              </div>
              <div className="rk-archive-scores">
                {state.players.map((p, idx) => {
                  const mTotals = computeTotals(
                    selectedArchiveMatch.games,
                    state.playerCount
                  );
                  return (
                    <span key={p.id} className="rk-archive-chip">
                      <TileChip player={p} isDark={isDark} compact />
                      <strong>{mTotals[idx] ?? 0}</strong>
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="rk-setting-block">
              <div className="rk-setting-label" style={{ marginBottom: 8 }}>
                Динамика партии
              </div>
              <ProgressionChart
                games={selectedArchiveMatch.games || []}
                players={state.players}
                isDark={isDark}
                height={180}
              />
            </div>

            {(selectedArchiveMatch.games || []).length > 0 && (
              <div className="rk-games-list" style={{ marginTop: 10 }}>
                {[...(selectedArchiveMatch.games || [])].reverse().map((g) => (
                  <div key={g.id} className="rk-game-item">
                    <div className="rk-game-item__top">
                      <span className="rk-game-item__num">Игра {g.number}</span>
                      <span className="rk-game-item__time">
                        {formatTime(g.createdAt)}
                      </span>
                    </div>
                    <div className="rk-game-item__entries">
                      {(g.entries || []).map((en, idx) => (
                        <div key={idx} className="rk-game-entry-line">
                          <TileChip
                            player={state.players[en.playerIdx]}
                            isDark={isDark}
                            compact
                          />
                          <span className="rk-game-delta">+{en.delta}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="rk-modal-footer">
              <button
                type="button"
                className="rk-danger-btn"
                onClick={() =>
                  setConfirmAction({
                    type: "delete-archive",
                    matchId: selectedArchiveMatch.id,
                    title: selectedArchiveMatch.title,
                  })
                }
              >
                Удалить
              </button>
              <button
                type="button"
                className="rk-new-btn"
                onClick={() =>
                  handleContinueArchivedMatch(selectedArchiveMatch.id)
                }
              >
                Продолжить
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmAction && (
        <div
          className="rk-modal-backdrop rk-modal-backdrop--top"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="rk-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rk-modal-head">
              <h2 className="rk-modal-title">Подтверждение</h2>
              <button
                type="button"
                className="rk-close-btn"
                onClick={() => setConfirmAction(null)}
                aria-label="Закрыть подтверждение"
              >
                ✕
              </button>
            </div>

            <p className="rk-setting-desc" style={{ fontSize: "0.92rem" }}>
              {confirmAction.type === "delete-game" &&
                `Удалить запись «Игра ${confirmAction.gameNumber}»? Итоговый счёт пересчитается автоматически.`}
              {confirmAction.type === "delete-archive" &&
                `Удалить партию «${confirmAction.title}» из архива? Это действие нельзя отменить.`}
              {confirmAction.type === "clear-archive" &&
                "Удалить все партии из архива? Текущая партия останется сохранённой."}
            </p>

            <div className="rk-modal-footer">
              <button
                type="button"
                className="rk-secondary-btn"
                onClick={() => setConfirmAction(null)}
              >
                Отмена
              </button>
              <button
                type="button"
                className="rk-danger-btn"
                onClick={executeConfirmedAction}
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
