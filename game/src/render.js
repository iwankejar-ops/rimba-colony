// Rimba Colony — drawing only: the world's state in, pixels out. The
// playfield is a fixed 1280x720 logical area scaled to the window. Flat
// shapes and canvas text: grass and trees tinted by season, named
// colonists walking between nodes, a top bar with resources and the
// day/season readout, and the build menu floating open over the map.

import {
  BUILDINGS, INFOBAR, JOBS, MAP, PANEL, SEASON_COLORS, SEASONS, TILE,
  TOPBAR, VIEW,
} from './config.js';
import { buildingAt, tileCenter } from './world.js';
import { C_CARRY, C_WORK } from './sim.js';

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// Roster layout shared by the renderer and the input hit-test: rows
// tighten once the village grows past eight colonists, so the list
// never runs into the hint line at the panel's foot.
export function rosterLayout(count) {
  return { top: PANEL.y + 320, rowH: count > 8 ? 22 : 26 };
}

// Button geometry the input handler shares: every clickable rect the
// renderer draws is listed here, in logical coordinates.
export function uiZones(sim) {
  const zones = [];
  // Top bar: pause, speed, mute.
  zones.push({ id: 'pause', x: 1130, y: 18, w: 34, h: 34 });
  zones.push({ id: 'speed', x: 1170, y: 18, w: 34, h: 34 });
  zones.push({ id: 'mute', x: 1210, y: 18, w: 34, h: 34 });
  // Build menu buttons: two columns inside the panel.
  const types = Object.keys(BUILDINGS).filter((t) => t !== 'stockpile');
  types.forEach((type, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    zones.push({
      id: `build:${type}`,
      x: PANEL.x + 12 + col * 182,
      y: PANEL.y + 44 + row * 64,
      w: 170, h: 56,
    });
  });
  // Colonist roster rows (the panel shows at most ten; see drawBuildPanel).
  const layout = rosterLayout(sim.state.colonists.length);
  sim.state.colonists.slice(0, 10).forEach((c, i) => {
    zones.push({
      id: `colonist:${i}`,
      x: PANEL.x + 12,
      y: layout.top + i * layout.rowH,
      w: PANEL.w - 24, h: layout.rowH,
    });
  });
  // Job buttons in the info bar, when a colonist is selected.
  if (sim.state.selected) {
    Object.keys(JOBS).forEach((job, i) => {
      zones.push({
        id: `job:${job}`,
        x: 640 + i * 118,
        y: INFOBAR.y + 10,
        w: 108, h: 36,
      });
    });
  }
  return zones;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / VIEW.w, height / VIEW.h);
    view.x = (width - VIEW.w * view.scale) / 2;
    view.y = (height - VIEW.h * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  // ---- terrain ---------------------------------------------------------

  function drawTiles(world, seasonName) {
    const pal = SEASON_COLORS[seasonName];
    for (let row = 0; row < MAP.rows; row++) {
      for (let col = 0; col < MAP.cols; col++) {
        const t = world.tiles[row][col];
        const x = MAP.x + col * TILE;
        const y = MAP.y + row * TILE;
        if (t.kind === 'water') {
          context.fillStyle = '#4d8fd1';
          context.fillRect(x, y, TILE, TILE);
          context.fillStyle = '#6aa5dd';
          context.fillRect(x + 6, y + 10 + (t.shade * 8 | 0), 20, 3);
          context.fillRect(x + 18, y + 28, 22, 3);
          continue;
        }
        context.fillStyle = (col + row) % 2 === 0 ? pal.grass : pal.grass2;
        context.fillRect(x, y, TILE, TILE);
        // Specks of wildflowers and pebbles, seeded per tile.
        if (t.shade > 0.86) {
          context.fillStyle = seasonName === 'Winter' ? '#e8eef2' : '#e8e06a';
          context.fillRect(x + 8 + t.shade * 20, y + 10 + t.shade * 18, 3, 3);
        }
        if (t.kind === 'farm') {
          context.fillStyle = '#7a5230';
          context.fillRect(x + 3, y + 3, TILE - 6, TILE - 6);
          context.fillStyle = seasonName === 'Winter' ? '#a8b89a' : '#5da244';
          for (let r = 0; r < 3; r++) {
            for (let c = 0; c < 4; c++) {
              context.fillRect(x + 8 + c * 9, y + 10 + r * 12, 4, 8);
            }
          }
        } else if (t.kind === 'tree') {
          context.fillStyle = '#6b4a2f';
          context.fillRect(x + 21, y + 28, 6, 14);
          context.fillStyle = pal.tree;
          context.beginPath();
          context.arc(x + 24, y + 22, 17, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = pal.tree2;
          context.beginPath();
          context.arc(x + 17, y + 16, 10, 0, Math.PI * 2);
          context.fill();
          context.beginPath();
          context.arc(x + 31, y + 15, 9, 0, Math.PI * 2);
          context.fill();
        } else if (t.kind === 'rock') {
          context.fillStyle = '#8d97a3';
          context.beginPath();
          context.moveTo(x + 10, y + 36);
          context.lineTo(x + 16, y + 16);
          context.lineTo(x + 30, y + 12);
          context.lineTo(x + 40, y + 30);
          context.lineTo(x + 34, y + 38);
          context.closePath();
          context.fill();
          context.fillStyle = '#aab4bf';
          context.beginPath();
          context.moveTo(x + 16, y + 16);
          context.lineTo(x + 30, y + 12);
          context.lineTo(x + 32, y + 22);
          context.lineTo(x + 20, y + 26);
          context.closePath();
          context.fill();
        } else if (t.kind === 'berry') {
          context.fillStyle = '#3f7a33';
          context.beginPath();
          context.arc(x + 24, y + 28, 14, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = '#d84a6a';
          context.beginPath();
          context.arc(x + 18, y + 24, 3, 0, Math.PI * 2);
          context.arc(x + 28, y + 30, 3, 0, Math.PI * 2);
          context.arc(x + 24, y + 20, 3, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
    // Map frame.
    context.strokeStyle = '#3d2f23';
    context.lineWidth = 3;
    context.strokeRect(MAP.x - 2, MAP.y - 2, MAP.cols * TILE + 4, MAP.rows * TILE + 4);
  }

  // ---- buildings -------------------------------------------------------

  function drawBuilding(b, world) {
    const c = tileCenter(b.col, b.row);
    const x = c.x - TILE / 2;
    const y = c.y - TILE / 2;
    if (b.progress < 1) {
      // Scaffold: wooden frame with a progress bar.
      context.strokeStyle = '#8a6a3f';
      context.lineWidth = 3;
      context.strokeRect(x + 6, y + 6, TILE - 12, TILE - 12);
      context.beginPath();
      context.moveTo(x + 6, y + 6); context.lineTo(x + TILE - 6, y + TILE - 6);
      context.moveTo(x + TILE - 6, y + 6); context.lineTo(x + 6, y + TILE - 6);
      context.stroke();
      context.fillStyle = '#2f2a24';
      context.fillRect(x + 4, y - 8, TILE - 8, 6);
      context.fillStyle = '#7fae4c';
      context.fillRect(x + 4, y - 8, (TILE - 8) * b.progress, 6);
      return;
    }
    switch (b.type) {
      case 'stockpile': {
        context.fillStyle = '#8a6a3f';
        context.fillRect(x + 6, y + 26, TILE - 12, 14);
        context.fillStyle = '#a8814c';
        for (let i = 0; i < 3; i++) context.fillRect(x + 9 + i * 11, y + 18, 9, 8);
        context.fillStyle = '#e8b64c';
        context.beginPath();
        context.arc(x + 32, y + 12, 5, 0, Math.PI * 2);
        context.fill();
        break;
      }
      case 'hut': {
        context.fillStyle = '#c9a06a';
        context.fillRect(x + 8, y + 20, TILE - 16, 22);
        context.fillStyle = '#8a5a2e';
        context.beginPath();
        context.moveTo(x + 4, y + 22);
        context.lineTo(x + TILE / 2, y + 6);
        context.lineTo(x + TILE - 4, y + 22);
        context.closePath();
        context.fill();
        context.fillStyle = '#4a3220';
        context.fillRect(x + 20, y + 28, 8, 14);
        break;
      }
      case 'farm': break; // the tilled tile is the farm
      case 'lumber': {
        context.fillStyle = '#7a5a34';
        context.fillRect(x + 6, y + 24, TILE - 12, 16);
        context.fillStyle = '#c9a06a';
        context.fillRect(x + 10, y + 14, 8, 12);
        context.fillRect(x + 30, y + 14, 8, 12);
        context.fillStyle = '#e8b64c';
        context.beginPath();
        context.arc(x + 24, y + 20, 4, 0, Math.PI * 2);
        context.fill();
        break;
      }
      case 'quarry': {
        context.fillStyle = '#6e7681';
        context.fillRect(x + 6, y + 26, TILE - 12, 14);
        context.fillStyle = '#9aa4ae';
        context.beginPath();
        context.moveTo(x + 12, y + 26);
        context.lineTo(x + 20, y + 10);
        context.lineTo(x + 32, y + 12);
        context.lineTo(x + 36, y + 26);
        context.closePath();
        context.fill();
        break;
      }
      case 'well': {
        context.fillStyle = '#9aa4ae';
        context.beginPath();
        context.arc(x + 24, y + 28, 13, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#3d6f9e';
        context.beginPath();
        context.arc(x + 24, y + 28, 9, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#8a5a2e';
        context.fillRect(x + 10, y + 8, 4, 12);
        context.fillRect(x + 34, y + 8, 4, 12);
        context.fillRect(x + 8, y + 6, 32, 4);
        break;
      }
      case 'workshop': {
        context.fillStyle = '#a8814c';
        context.fillRect(x + 6, y + 16, TILE - 12, 26);
        context.fillStyle = '#5a3a22';
        context.beginPath();
        context.moveTo(x + 4, y + 18);
        context.lineTo(x + TILE / 2, y + 6);
        context.lineTo(x + TILE - 4, y + 18);
        context.closePath();
        context.fill();
        context.fillStyle = '#e8b64c';
        context.fillRect(x + 20, y + 26, 8, 8);
        break;
      }
      case 'market': {
        context.fillStyle = '#c96a5a';
        context.fillRect(x + 4, y + 12, TILE - 8, 8);
        context.fillStyle = '#e8d8a8';
        context.fillRect(x + 6, y + 20, TILE - 12, 4);
        context.fillStyle = '#7a5230';
        context.fillRect(x + 8, y + 24, 4, 16);
        context.fillRect(x + 36, y + 24, 4, 16);
        context.fillStyle = '#7fae4c';
        context.beginPath();
        context.arc(x + 16, y + 22, 3, 0, Math.PI * 2);
        context.arc(x + 30, y + 22, 3, 0, Math.PI * 2);
        context.fill();
        break;
      }
      default: break;
    }
  }

  // ---- colonists -------------------------------------------------------

  function drawColonist(c, sim) {
    const bob = c.state === C_WORK ? Math.sin(c.bob * 2) * 2 : Math.abs(Math.sin(c.bob)) * 2;
    const y = c.y - bob;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.25)';
    context.beginPath();
    context.ellipse(c.x, c.y + 12, 10, 4, 0, 0, Math.PI * 2);
    context.fill();
    // Body: shirt-coloured tunic.
    context.fillStyle = c.shirt;
    roundRect(c.x - 8, y - 6, 16, 18, 5);
    context.fill();
    // Head.
    context.fillStyle = '#f0c8a0';
    context.beginPath();
    context.arc(c.x, y - 12, 8, 0, Math.PI * 2);
    context.fill();
    // Hair.
    context.fillStyle = '#2f2118';
    context.beginPath();
    context.arc(c.x, y - 14, 8, Math.PI, Math.PI * 2);
    context.fill();
    // Tool swing while working.
    if (c.state === C_WORK) {
      const swing = Math.sin(c.bob * 2) * 0.9;
      context.strokeStyle = '#5a3a22';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(c.x + 8 * c.facing, y - 2);
      context.lineTo(c.x + 8 * c.facing + Math.cos(swing) * 12, y - 2 + Math.sin(swing) * 10 - 6);
      context.stroke();
    }
    // Carried resource.
    if (c.state === C_CARRY && c.carryRes) {
      const colors = { wood: '#a8814c', food: '#7fae4c', stone: '#8d97a3', gold: '#e8b64c' };
      context.fillStyle = colors[c.carryRes] || '#e8b64c';
      context.fillRect(c.x - 14 * c.facing - 4, y - 10, 8, 8);
    }
    // Name label.
    context.font = `600 11px ${FONT}`;
    context.textAlign = 'center';
    context.fillStyle = 'rgba(20,16,10,0.75)';
    const w = context.measureText(c.name).width + 8;
    roundRect(c.x - w / 2, y - 34, w, 14, 4);
    context.fill();
    context.fillStyle = '#fff';
    context.fillText(c.name, c.x, y - 23);
    // Selection ring.
    if (sim.state.selected === c) {
      context.strokeStyle = '#ffd94c';
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(c.x, c.y + 12, 15, 7, 0, 0, Math.PI * 2);
      context.stroke();
    }
  }

  // ---- panels ----------------------------------------------------------

  function chip(x, y, label, value, color) {
    context.fillStyle = 'rgba(255,255,255,0.10)';
    roundRect(x, y, 108, 36, 8);
    context.fill();
    context.fillStyle = color;
    context.beginPath();
    context.arc(x + 16, y + 18, 7, 0, Math.PI * 2);
    context.fill();
    text(label, x + 28, y + 15, 11, '#c9d2dc', 'left');
    text(String(value), x + 28, y + 31, 16, '#fff', 'left', '700');
  }

  function drawTopbar(sim) {
    const s = sim.state;
    const seasonName = sim.season();
    context.fillStyle = '#2b2118';
    roundRect(TOPBAR.x, TOPBAR.y, TOPBAR.w, TOPBAR.h, 10);
    context.fill();
    text('RIMBA COLONY', TOPBAR.x + 16, TOPBAR.y + 35, 22, '#ffd94c', 'left', '800');
    text(`Day ${s.day} · ${seasonName}`, TOPBAR.x + 210, TOPBAR.y + 24, 16, '#fff', 'left', '700');
    // Day progress bar (sun travels across it).
    context.fillStyle = 'rgba(255,255,255,0.15)';
    roundRect(TOPBAR.x + 210, TOPBAR.y + 34, 150, 6, 3);
    context.fill();
    context.fillStyle = '#ffd94c';
    const frac = s.dayTime / 40;
    context.fillRect(TOPBAR.x + 210, TOPBAR.y + 34, 150 * frac, 6);
    context.beginPath();
    context.arc(TOPBAR.x + 210 + 150 * frac, TOPBAR.y + 37, 6, 0, Math.PI * 2);
    context.fill();
    const pop = s.colonists.length;
    text(`Pop ${pop}`, TOPBAR.x + 372, TOPBAR.y + 24, 14, '#c9d2dc', 'left');
    // Resource chips.
    chip(430, TOPBAR.y + 10, 'Wood', s.res.wood, '#a8814c');
    chip(546, TOPBAR.y + 10, 'Food', s.res.food, '#7fae4c');
    chip(662, TOPBAR.y + 10, 'Stone', s.res.stone, '#8d97a3');
    chip(778, TOPBAR.y + 10, 'Gold', s.res.gold, '#e8b64c');
    text(`Score ${s.score}`, 900, TOPBAR.y + 35, 16, '#fff', 'left', '700');
    // Pause / speed / mute buttons.
    const buttons = [
      { id: 'pause', label: s.paused ? '▶' : 'II' },
      { id: 'speed', label: `${s.speed}x` },
      { id: 'mute', label: s.muted ? '✕' : '♪' },
    ];
    buttons.forEach((b, i) => {
      const x = 1130 + i * 40;
      context.fillStyle = 'rgba(255,255,255,0.12)';
      roundRect(x, TOPBAR.y + 10, 34, 34, 8);
      context.fill();
      text(b.label, x + 17, TOPBAR.y + 33, 15, '#fff', 'center', '700');
    });
  }

  function drawBuildPanel(sim, world) {
    const s = sim.state;
    context.fillStyle = 'rgba(43,33,24,0.94)';
    roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
    context.fill();
    context.strokeStyle = '#ffd94c';
    context.lineWidth = 2;
    roundRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h, 12);
    context.stroke();
    text('BUILD  —  click, then click a tile', PANEL.x + 14, PANEL.y + 26, 15, '#ffd94c', 'left', '800');
    const types = Object.keys(BUILDINGS).filter((t) => t !== 'stockpile');
    types.forEach((type, i) => {
      const def = BUILDINGS[type];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = PANEL.x + 12 + col * 182;
      const y = PANEL.y + 44 + row * 64;
      const afford = Object.entries(def.cost).every(([k, v]) => (s.res[k] || 0) >= v);
      const chosen = s.buildChoice === type;
      context.fillStyle = chosen ? '#ffd94c' : afford ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.05)';
      roundRect(x, y, 170, 56, 8);
      context.fill();
      text(def.name, x + 10, y + 20, 14, chosen ? '#2b2118' : '#fff', 'left', '700');
      const cost = Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ') || 'free';
      text(cost, x + 10, y + 38, 12, chosen ? '#5a4a22' : afford ? '#c9d2dc' : '#e2574c', 'left');
      text(def.desc, x + 10, y + 52, 11, chosen ? '#5a4a22' : '#8b93a3', 'left');
    });
    // Roster of named colonists doing visible work.
    text('COLONISTS', PANEL.x + 14, PANEL.y + 316, 13, '#ffd94c', 'left', '800');
    const layout = rosterLayout(s.colonists.length);
    const shown = s.colonists.slice(0, 10);
    shown.forEach((c, i) => {
      const y = layout.top + i * layout.rowH;
      const sel = s.selected === c;
      if (sel) {
        context.fillStyle = 'rgba(255,217,76,0.18)';
        roundRect(PANEL.x + 12, y, PANEL.w - 24, layout.rowH, 6);
        context.fill();
      }
      context.fillStyle = c.shirt;
      context.beginPath();
      context.arc(PANEL.x + 26, y + layout.rowH / 2, 6, 0, Math.PI * 2);
      context.fill();
      const job = JOBS[c.job];
      const verbs = { lumberjack: 'chopping wood', farmer: 'farming', miner: 'mining stone', gatherer: 'gathering berries', builder: 'building' };
      const doing = c.state === 'work' ? verbs[c.job] || 'working' : c.state === 'carry' ? `carrying ${c.carry} ${c.carryRes}` : c.state === 'walk' ? 'walking' : 'idle';
      text(`${c.name} — ${job ? job.name : '?'} · ${doing}`, PANEL.x + 38, y + layout.rowH / 2 + 5, 13, sel ? '#ffd94c' : '#eef1f5', 'left');
    });
    if (s.colonists.length > 10) {
      text(`+${s.colonists.length - 10} more settlers…`, PANEL.x + 38, layout.top + 10 * layout.rowH + 5, 12, '#8b93a3', 'left');
    }
    // Hint line.
    text('B build · Space pause · 1/2/3 speed · M sound', PANEL.x + 14, PANEL.y + PANEL.h - 12, 11, '#8b93a3', 'left');
  }

  function drawInfobar(sim) {
    const s = sim.state;
    context.fillStyle = '#2b2118';
    roundRect(INFOBAR.x, INFOBAR.y, INFOBAR.w, INFOBAR.h, 10);
    context.fill();
    if (s.selected) {
      const c = s.selected;
      const job = JOBS[c.job];
      text(`${c.name} · ${job ? job.name : '?'} · ${c.state}`, INFOBAR.x + 16, INFOBAR.y + 34, 15, '#fff', 'left', '700');
      text('Assign job:', 640 - 110, INFOBAR.y + 34, 13, '#c9d2dc', 'left');
      Object.keys(JOBS).forEach((jobKey, i) => {
        const x = 640 + i * 118;
        const chosen = c.job === jobKey;
        context.fillStyle = chosen ? '#ffd94c' : 'rgba(255,255,255,0.10)';
        roundRect(x, INFOBAR.y + 10, 108, 36, 8);
        context.fill();
        text(JOBS[jobKey].name, x + 54, INFOBAR.y + 34, 13, chosen ? '#2b2118' : '#fff', 'center', '700');
      });
    } else {
      const lines = s.log.slice(0, 2);
      lines.forEach((line, i) => {
        text(line, INFOBAR.x + 16, INFOBAR.y + 22 + i * 20, 13, i === 0 ? '#fff' : '#8b93a3', 'left');
      });
      if (lines.length === 0) text('Click a colonist to select them. Press B to open the build menu.', INFOBAR.x + 16, INFOBAR.y + 34, 13, '#8b93a3', 'left');
    }
  }

  function drawGhost(sim, world) {
    const s = sim.state;
    if (!s.buildChoice || !s.ghost) return;
    const { col, row } = s.ghost;
    const x = MAP.x + col * TILE;
    const y = MAP.y + row * TILE;
    // Validity is computed by the input layer and stored on the sim.
    const ok = s.ghostOk !== false;
    context.fillStyle = ok ? 'rgba(127,174,76,0.45)' : 'rgba(226,87,76,0.45)';
    context.fillRect(x, y, TILE, TILE);
    context.strokeStyle = ok ? '#7fae4c' : '#e2574c';
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, TILE - 2, TILE - 2);
    text(BUILDINGS[s.buildChoice].name, x + TILE / 2, y - 6, 12, '#fff', 'center', '700');
  }

  function drawTitle(sim) {
    context.fillStyle = 'rgba(20,16,10,0.72)';
    context.fillRect(0, 0, VIEW.w, VIEW.h);
    text('RIMBA COLONY', VIEW.w / 2, 240, 64, '#ffd94c', 'center', '800');
    text('Six settlers. One clearing. Build a village that lasts the winter.', VIEW.w / 2, 290, 20, '#fff', 'center');
    text('Gather wood, food and stone · Raise huts, farms and workshops · Grow through four seasons', VIEW.w / 2, 322, 16, '#c9d2dc', 'center');
    context.fillStyle = '#ffd94c';
    roundRect(VIEW.w / 2 - 130, 360, 260, 52, 10);
    context.fill();
    text('Click to found the colony', VIEW.w / 2, 393, 18, '#2b2118', 'center', '700');
    text('B build · Space pause · 1/2/3 speed · Mouse + keyboard', VIEW.w / 2, 450, 14, '#8b93a3', 'center');
  }

  /** Paint one frame of the live game. */
  function draw(sim, world, screen) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#141210';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    const seasonName = sim.season();
    drawTiles(world, seasonName);
    // Buildings under the panel are dimmed where the panel floats over them.
    for (const b of world.buildings) drawBuilding(b, world);
    // Colonists, sorted so lower ones draw over higher ones.
    const sorted = [...sim.state.colonists].sort((a, b) => a.y - b.y);
    for (const c of sorted) drawColonist(c, sim);
    drawGhost(sim, world);
    drawBuildPanel(sim, world);
    drawTopbar(sim);
    drawInfobar(sim);
    if (screen === 'title') drawTitle(sim);
    if (sim.state.paused && screen !== 'title') {
      context.fillStyle = 'rgba(20,16,10,0.55)';
      context.fillRect(0, 0, VIEW.w, VIEW.h);
      text('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10, 48, '#fff', 'center', '800');
      text('Space to resume', VIEW.w / 2, VIEW.h / 2 + 30, 18, '#c9d2dc', 'center');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
