// Rimba Colony — keyboard and pointer input. Clicks are hit-tested
// against the renderer's uiZones (top-bar buttons, build menu, roster,
// job buttons); a click on the map selects a colonist or, with a build
// chosen, places a building. Keys: B build menu, Space pause, 1/2/3
// speed, M mute, Escape cancels placement.

import { tileAt } from './world.js';
import { placementCheck } from './world.js';
import { uiZones } from './render.js';

export function createInput(canvas, sim, world, view, audio) {
  // Convert a pointer event to logical 1280x720 coordinates.
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 720 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function inside(zone, x, y) {
    return x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h;
  }

  function nearestColonist(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const c of sim.state.colonists) {
      const d = (c.x - x) ** 2 + (c.y - y) ** 2;
      if (d < bestD) { bestD = d; best = c; }
    }
    return bestD < 26 * 26 ? best : null;
  }

  function onPointerDown(event) {
    const { x, y } = toLogical(event);
    const s = sim.state;
    audio.unlock();
    // UI zones first.
    for (const zone of uiZones(sim)) {
      if (!inside(zone, x, y)) continue;
      if (zone.id === 'pause') {
        s.paused = !s.paused;
        return;
      }
      if (zone.id === 'speed') {
        s.speed = s.speed === 1 ? 2 : s.speed === 2 ? 3 : 1;
        return;
      }
      if (zone.id === 'mute') {
        s.muted = !s.muted;
        audio.setMuted(s.muted);
        return;
      }
      if (zone.id.startsWith('build:')) {
        const type = zone.id.slice(6);
        s.buildChoice = s.buildChoice === type ? null : type;
        s.ghost = null;
        return;
      }
      if (zone.id.startsWith('colonist:')) {
        const i = Number(zone.id.slice(10));
        s.selected = sim.state.colonists[i] || null;
        return;
      }
      if (zone.id.startsWith('job:')) {
        if (s.selected) sim.assignJob(s.selected, zone.id.slice(4));
        return;
      }
    }
    // Map clicks: place a building, or select a colonist.
    const tile = tileAt(x, y);
    if (s.buildChoice && tile) {
      if (sim.tryPlace(world, s.buildChoice, tile.col, tile.row)) {
        s.buildChoice = null;
        s.ghost = null;
      }
      return;
    }
    if (tile) {
      const c = nearestColonist(x, y);
      s.selected = c;
      if (!c) s.buildChoice = null;
    }
  }

  function onPointerMove(event) {
    const { x, y } = toLogical(event);
    const s = sim.state;
    if (!s.buildChoice) { s.ghost = null; return; }
    const tile = tileAt(x, y);
    if (!tile) { s.ghost = null; return; }
    s.ghost = tile;
    s.ghostOk = placementCheck(world, s.res, s.buildChoice, tile.col, tile.row) === null;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const s = sim.state;
    if (event.code === 'Space') {
      s.paused = !s.paused;
      event.preventDefault();
    } else if (event.code === 'KeyB') {
      // B toggles the menu by clearing (or re-picking) the build choice.
      if (s.buildChoice) { s.buildChoice = null; s.ghost = null; }
      else s.buildChoice = 'hut';
    } else if (event.code === 'Digit1') s.speed = 1;
    else if (event.code === 'Digit2') s.speed = 2;
    else if (event.code === 'Digit3') s.speed = 3;
    else if (event.code === 'KeyM') {
      s.muted = !s.muted;
      audio.setMuted(s.muted);
    } else if (event.code === 'Escape') {
      s.buildChoice = null;
      s.ghost = null;
      s.selected = null;
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);
  return {};
}
