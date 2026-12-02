// Emberline GP — HUD and menus.
// One job: the DOM overlay — lap, speed, position, race time, minimap,
// countdown lights, menu and results screens. Kept at the screen edges so
// the road stays clear. No physics here.

export function createHud(root, tracks = []) {
  const trackButtons = tracks
    .map(
      (t, i) =>
        `<button type="button" class="track-btn${i === 0 ? ' selected' : ''}" data-track="${i}">${t.name}<span>${t.blurb}</span></button>`,
    )
    .join('');
  root.innerHTML = `
    <div id="hud-top-left" class="hud-panel">
      <div class="hud-row"><span class="hud-label">LAP</span><span id="hud-lap" class="hud-big">1/3</span></div>
      <div class="hud-row"><span class="hud-label">POS</span><span id="hud-pos" class="hud-big">4th</span></div>
      <div class="hud-row"><span class="hud-label">TIME</span><span id="hud-time">0:00.0</span></div>
      <div class="hud-row"><span class="hud-label">BEST LAP</span><span id="hud-best">—</span></div>
    </div>
    <div id="hud-top-right" class="hud-panel">
      <div id="hud-speed">0</div>
      <div class="hud-label">KM/H</div>
      <button id="hud-mute" type="button" title="Mute (M)">SOUND ON</button>
    </div>
    <div id="hud-minimap-wrap" class="hud-panel">
      <canvas id="hud-minimap" width="220" height="140"></canvas>
      <div class="hud-label" id="hud-track-name">EMBERLINE COAST CIRCUIT</div>
    </div>
    <div id="hud-lights" class="hidden">
      <div class="light"></div><div class="light"></div><div class="light"></div>
      <div id="hud-go" class="hidden">GO!</div>
    </div>
    <div id="hud-toast" class="hidden"></div>
    <div id="menu" class="overlay">
      <h1>EMBERLINE GP</h1>
      <p class="subtitle">Dusk racing — 3 laps, 4 cars, one winner. Pick a circuit:</p>
      <div id="track-select">${trackButtons}</div>
      <p class="keys">↑/W accelerate &nbsp; ↓/S brake &nbsp; ←/→ steer &nbsp; SPACE handbrake<br>
      P pause &nbsp; R restart &nbsp; M mute</p>
      <button id="btn-start" type="button">START RACE</button>
      <p class="hint">Corners reward braking early. The grass is slow. The field stays close — race it.</p>
    </div>
    <div id="results" class="overlay hidden">
      <h1 id="results-title">RACE COMPLETE</h1>
      <p id="results-pos" class="results-pos">1st place</p>
      <div id="results-body" class="results-body"></div>
      <button id="btn-again" type="button">RACE AGAIN</button>
    </div>
    <div id="paused" class="overlay hidden">
      <h1>PAUSED</h1>
      <p class="subtitle">Press P to resume, or restart the race.</p>
      <button id="btn-resume" type="button">RESUME</button>
      <button id="btn-restart" type="button">RESTART</button>
    </div>`;

  const $ = (id) => root.querySelector('#' + id);
  const lapEl = $('hud-lap');
  const posEl = $('hud-pos');
  const timeEl = $('hud-time');
  const bestEl = $('hud-best');
  const speedEl = $('hud-speed');
  const muteBtn = $('hud-mute');
  const lightsEl = $('hud-lights');
  const goEl = $('hud-go');
  const toastEl = $('hud-toast');
  const menuEl = $('menu');
  const resultsEl = $('results');
  const pausedEl = $('paused');
  const minimap = $('hud-minimap');
  const mctx = minimap.getContext('2d');
  const trackNameEl = $('hud-track-name');
  const trackBtns = [...root.querySelectorAll('.track-btn')];

  function fmtTime(ms) {
    if (ms == null || !isFinite(ms)) return '—';
    const total = Math.max(0, ms) / 1000;
    const m = Math.floor(total / 60);
    const s = (total % 60).toFixed(1).padStart(4, '0');
    return `${m}:${s}`;
  }
  function ordinal(n) {
    return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : '4th';
  }

  let toastTimer = 0;
  return {
    showMenu() {
      menuEl.classList.remove('hidden');
      resultsEl.classList.add('hidden');
      pausedEl.classList.add('hidden');
    },
    hideMenu() {
      menuEl.classList.add('hidden');
    },
    showResults(place, totalMs, bestMs, lapTimes) {
      $('results-title').textContent = place === 1 ? 'YOU WIN!' : 'RACE COMPLETE';
      $('results-pos').textContent = `${ordinal(place)} place`;
      $('results-body').innerHTML =
        `<div class="results-row"><span>Total time</span><b>${fmtTime(totalMs)}</b></div>` +
        `<div class="results-row"><span>Best lap</span><b>${fmtTime(bestMs)}</b></div>` +
        lapTimes.map((t, i) => `<div class="results-row"><span>Lap ${i + 1}</span><b>${fmtTime(t)}</b></div>`).join('');
      resultsEl.classList.remove('hidden');
    },
    hideResults() {
      resultsEl.classList.add('hidden');
    },
    showPaused(show) {
      pausedEl.classList.toggle('hidden', !show);
    },
    setLights(count, go) {
      lightsEl.classList.remove('hidden');
      const lights = lightsEl.querySelectorAll('.light');
      lights.forEach((el, i) => {
        el.classList.toggle('on', i < count);
        el.classList.toggle('red', i < count);
      });
      goEl.classList.toggle('hidden', !go);
    },
    hideLights() {
      lightsEl.classList.add('hidden');
      goEl.classList.add('hidden');
    },
    toast(text, ms = 1800) {
      toastEl.textContent = text;
      toastEl.classList.remove('hidden');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.add('hidden'), ms);
    },
    setMute(muted) {
      muteBtn.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
    },
    setTrackName(name) {
      trackNameEl.textContent = name.toUpperCase();
    },
    setTrackSelection(i) {
      trackBtns.forEach((b, j) => b.classList.toggle('selected', j === i));
    },
    update(state) {
      const { player, cars, raceMs, totalLaps } = state;
      lapEl.textContent = `${Math.min(player.lap, totalLaps)}/${totalLaps}`;
      const sorted = [...cars].sort((a, b) => b.totalProgress - a.totalProgress);
      const pos = sorted.indexOf(player) + 1;
      posEl.textContent = ordinal(pos);
      timeEl.textContent = fmtTime(raceMs);
      const best = player.lapTimes.length ? Math.min(...player.lapTimes) : null;
      bestEl.textContent = fmtTime(best);
      speedEl.textContent = String(Math.round(Math.abs(player.speed) * 0.55));
    },
    drawMinimap(track, cars, player) {
      const w = minimap.width;
      const h = minimap.height;
      mctx.clearRect(0, 0, w, h);
      // Fit the world bounds into the minimap.
      const xs = track.centerline.map((p) => p[0]);
      const ys = track.centerline.map((p) => p[1]);
      const minX = Math.min(...xs) - 120;
      const maxX = Math.max(...xs) + 120;
      const minY = Math.min(...ys) - 120;
      const maxY = Math.max(...ys) + 120;
      const scale = Math.min(w / (maxX - minX), h / (maxY - minY));
      const ox = (w - (maxX - minX) * scale) / 2 - minX * scale;
      const oy = (h - (maxY - minY) * scale) / 2 - minY * scale;
      const px = (x) => x * scale + ox;
      const py = (y) => y * scale + oy;
      mctx.lineWidth = 5;
      mctx.strokeStyle = '#8a8a96';
      mctx.beginPath();
      track.centerline.forEach((p, i) => {
        if (i === 0) mctx.moveTo(px(p[0]), py(p[1]));
        else mctx.lineTo(px(p[0]), py(p[1]));
      });
      mctx.closePath();
      mctx.stroke();
      for (const car of cars) {
        mctx.fillStyle = car.spec.color;
        mctx.beginPath();
        mctx.arc(px(car.x), py(car.y), car === player ? 5 : 3.5, 0, Math.PI * 2);
        mctx.fill();
        if (car === player) {
          mctx.strokeStyle = '#fff';
          mctx.lineWidth = 1.5;
          mctx.stroke();
        }
      }
    },
    onStart(fn) {
      $('btn-start').addEventListener('click', fn);
    },
    onTrackSelect(fn) {
      trackBtns.forEach((b) =>
        b.addEventListener('click', () => fn(Number(b.dataset.track))),
      );
    },
    onAgain(fn) {
      $('btn-again').addEventListener('click', fn);
    },
    onResume(fn) {
      $('btn-resume').addEventListener('click', fn);
    },
    onRestart(fn) {
      $('btn-restart').addEventListener('click', fn);
    },
    onMute(fn) {
      muteBtn.addEventListener('click', fn);
    },
  };
}
