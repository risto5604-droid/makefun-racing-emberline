// Emberline GP — rendering.
// One job: draw the world to the canvas. Camera follows the player; the
// track, scenery, cars, tyre marks, smoke and speed lines are all drawn
// here from game state. No game logic lives in this file.

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  // Pre-render the static world (grass, track, curbs, scenery) once to an
  // offscreen canvas; each frame only blits the visible part, then draws
  // the moving cars, marks and particles on top.
  function buildWorldLayer(track, decor, world) {
    const layer = document.createElement('canvas');
    layer.width = world.w;
    layer.height = world.h;
    const c = layer.getContext('2d');

    // Dusk grass: deep green with mown stripes and texture flecks.
    c.fillStyle = '#2c5a2e';
    c.fillRect(0, 0, world.w, world.h);
    c.fillStyle = '#2a552c';
    for (let y = 0; y < world.h; y += 120) c.fillRect(0, y, world.w, 60);
    c.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 900; i++) {
      c.fillRect(Math.random() * world.w, Math.random() * world.h, 3, 3);
    }

    // Infield lake.
    c.fillStyle = '#2f6f8f';
    c.beginPath();
    c.ellipse(decor.lake.x, decor.lake.y, decor.lake.rx, decor.lake.ry, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#c9e8f5';
    c.lineWidth = 3;
    c.stroke();

    // Track ribbon: asphalt with a darker edge, then white edge lines.
    const pts = track.centerline;
    const strokePath = (width, style) => {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath();
      c.lineWidth = width;
      c.strokeStyle = style;
      c.lineJoin = 'round';
      c.stroke();
    };
    strokePath(track.width + 14, '#1c1c22'); // runoff edge
    strokePath(track.width, '#3a3a42'); // asphalt
    strokePath(track.width - 10, '#41414b');
    // Centre dashed line.
    c.setLineDash([26, 30]);
    strokePath(4, 'rgba(255,255,255,0.55)');
    c.setLineDash([]);
    // Edge lines.
    strokePath(track.width - 4, 'rgba(255,255,255,0.0)'); // keep path warm
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,255,255,0.75)';
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const nx = -track.dirs[i * 2 + 1];
      const ny = track.dirs[i * 2];
      const off = track.halfWidth - 4;
      if (i === 0) c.moveTo(p[0] + nx * off, p[1] + ny * off);
      else c.lineTo(p[0] + nx * off, p[1] + ny * off);
    }
    c.closePath();
    c.stroke();
    c.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const nx = -track.dirs[i * 2 + 1];
      const ny = track.dirs[i * 2];
      const off = -(track.halfWidth - 4);
      if (i === 0) c.moveTo(p[0] + nx * off, p[1] + ny * off);
      else c.lineTo(p[0] + nx * off, p[1] + ny * off);
    }
    c.closePath();
    c.stroke();

    // Red-white curbs on the corners: short painted blocks along both edges.
    for (let i = 0; i < pts.length; i += 2) {
      const p = pts[i];
      const prog = track.cum[i];
      if (!track.isCorner(prog)) continue;
      const nx = -track.dirs[i * 2 + 1];
      const ny = track.dirs[i * 2];
      const red = (Math.floor(i / 2) % 2) === 0;
      c.fillStyle = red ? '#d33' : '#f5f5f5';
      for (const side of [1, -1]) {
        const ox = p[0] + nx * side * (track.halfWidth - 2);
        const oy = p[1] + ny * side * (track.halfWidth - 2);
        c.save();
        c.translate(ox, oy);
        c.rotate(Math.atan2(track.dirs[i * 2 + 1], track.dirs[i * 2]));
        c.fillRect(-7, -7, 14, 14);
        c.restore();
      }
    }

    // Checkered start/finish line across the straight (progress 0).
    const s0 = track.pointAt(0);
    const nx = -Math.sin(s0.heading);
    const ny = Math.cos(s0.heading);
    const cell = track.width / 8;
    for (let r = 0; r < 2; r++) {
      for (let k = 0; k < 8; k++) {
        c.fillStyle = (r + k) % 2 === 0 ? '#111' : '#fff';
        const cx = s0.x + nx * (-track.halfWidth + k * cell);
        const cy = s0.y + ny * (-track.halfWidth + k * cell);
        c.save();
        c.translate(cx, cy);
        c.rotate(s0.heading);
        c.fillRect(0, r * 9 - 9, cell, 9);
        c.restore();
      }
    }

    // Grandstands: stepped rows with a crowd of dots.
    for (const st of decor.stands) {
      c.fillStyle = '#5a5148';
      c.fillRect(st.x, st.y, st.w, st.h);
      c.fillStyle = '#7a6f63';
      for (let r = 0; r < 3; r++) c.fillRect(st.x + 6, st.y + 6 + r * 13, st.w - 12, 9);
      const crowd = ['#ff5a3c', '#2e9bff', '#ffd23e', '#37c978', '#fff', '#b06bff'];
      for (let i = 0; i < st.w / 9; i++) {
        c.fillStyle = crowd[i % crowd.length];
        c.fillRect(st.x + 6 + i * 9, st.y + 8 + (i % 3) * 13, 5, 6);
      }
      c.fillStyle = '#fff';
      c.font = 'bold 13px sans-serif';
      c.textAlign = 'center';
      c.fillText(st.label, st.x + st.w / 2, st.y - 8);
    }
    // Pit building.
    c.fillStyle = '#8a7f72';
    c.fillRect(decor.pitBuilding.x, decor.pitBuilding.y, decor.pitBuilding.w, decor.pitBuilding.h);
    c.fillStyle = '#ff5a3c';
    c.fillRect(decor.pitBuilding.x, decor.pitBuilding.y, decor.pitBuilding.w, 10);
    c.fillStyle = '#fff';
    c.font = 'bold 12px sans-serif';
    c.textAlign = 'center';
    c.fillText('PIT LANE', decor.pitBuilding.x + decor.pitBuilding.w / 2, decor.pitBuilding.y + 34);

    // Trees: dark canopy circles with a trunk dot.
    for (const [tx, ty] of decor.trees) {
      c.fillStyle = '#1d4a22';
      c.beginPath();
      c.arc(tx, ty, 22, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2f6b34';
      c.beginPath();
      c.arc(tx - 4, ty - 4, 15, 0, Math.PI * 2);
      c.fill();
    }

    // Dusk vignette: warm horizon glow on the west edge.
    const grad = c.createLinearGradient(0, 0, world.w, 0);
    grad.addColorStop(0, 'rgba(255,140,60,0.10)');
    grad.addColorStop(0.35, 'rgba(255,140,60,0)');
    c.fillStyle = grad;
    c.fillRect(0, 0, world.w, world.h);
    return layer;
  }

  function drawCar(car, isPlayer) {
    const s = car.spec;
    const [r, g, b] = hexToRgb(s.color);
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.heading);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 3, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body by silhouette — four cars, four outlines, told apart by shape
    // as well as colour: dart = pointed nose, wedge = flat nose and wide
    // tail, bullet = rounded single-seater, formula = open-wheel with a
    // narrow body, exposed wheels and a tall rear wing.
    ctx.fillStyle = s.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (s.shape === 'dart') {
      ctx.moveTo(26, 0);
      ctx.lineTo(10, -11);
      ctx.lineTo(-20, -12);
      ctx.lineTo(-24, -8);
      ctx.lineTo(-24, 8);
      ctx.lineTo(-20, 12);
      ctx.lineTo(10, 11);
    } else if (s.shape === 'wedge') {
      ctx.moveTo(24, -7);
      ctx.lineTo(24, 7);
      ctx.lineTo(-18, 13);
      ctx.lineTo(-25, 9);
      ctx.lineTo(-25, -9);
      ctx.lineTo(-18, -13);
    } else if (s.shape === 'formula') {
      // Narrow open-wheel body: long nose, slim cockpit, wide flat tail.
      ctx.moveTo(28, 0);
      ctx.lineTo(14, -4);
      ctx.lineTo(6, -7);
      ctx.lineTo(-14, -8);
      ctx.lineTo(-24, -6);
      ctx.lineTo(-24, 6);
      ctx.lineTo(-14, 8);
      ctx.lineTo(6, 7);
      ctx.lineTo(14, 4);
    } else {
      ctx.ellipse(0, 0, 25, 12, 0, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cockpit + driver helmet.
    ctx.fillStyle = '#14141c';
    ctx.beginPath();
    ctx.ellipse(2, 0, 9, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = s.accent;
    ctx.beginPath();
    ctx.arc(4, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Rear wing: tall and wide on the formula car, wide and low on the
    // dart, a small lip on the wedge, none on the rounded bullet.
    ctx.fillStyle = `rgb(${Math.max(0, r - 40)},${Math.max(0, g - 40)},${Math.max(0, b - 40)})`;
    if (s.shape === 'formula') {
      ctx.fillRect(-29, -15, 5, 30);
      ctx.fillRect(-26, -15, 3, 30);
    } else if (s.shape === 'dart') {
      ctx.fillRect(-27, -14, 5, 28);
    } else if (s.shape === 'wedge') {
      ctx.fillRect(-27, -12, 4, 24);
    }
    // Wheels: exposed and outboard on the formula car, tucked under the
    // body on the others.
    ctx.fillStyle = '#0c0c0e';
    if (s.shape === 'formula') {
      for (const [wx, wy] of [[16, -13], [16, 13], [-16, -13], [-16, 13]]) {
        ctx.beginPath();
        ctx.arc(wx, wy, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      for (const [wx, wy] of [[14, -12], [14, 12], [-14, -12], [-14, 12]]) {
        ctx.fillRect(wx - 4, wy - 3, 8, 6);
      }
    }
    // Player marker: small chevron above the car.
    if (isPlayer) {
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(0, -26);
      ctx.lineTo(-7, -34);
      ctx.lineTo(7, -34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    buildWorldLayer,
    draw(state) {
      const { track, decor, world, cars, player, marks, particles, camera } = state;
      ctx.fillStyle = '#2c5a2e'; // dusk grass: fills any view past the world edge
      ctx.fillRect(0, 0, W, H);
      const zoom = camera.zoom;
      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(zoom, zoom);
      ctx.translate(-camera.x, -camera.y);
      // World layer (static).
      ctx.drawImage(state.worldLayer, 0, 0);
      // Tyre marks.
      ctx.strokeStyle = 'rgba(10,10,12,0.55)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (const m of marks) {
        ctx.beginPath();
        ctx.moveTo(m.x1, m.y1);
        ctx.lineTo(m.x2, m.y2);
        ctx.stroke();
      }
      // Smoke puffs.
      for (const p of particles) {
        ctx.fillStyle = `rgba(230,230,230,${Math.max(0, p.life / p.max) * 0.5})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      // Cars: opponents first, player on top.
      for (const car of cars) if (car !== player) drawCar(car, false);
      drawCar(player, true);
      // Speed lines when the player is flat out.
      const spd = Math.abs(player.speed);
      if (spd > 260) {
        ctx.strokeStyle = 'rgba(255,255,255,0.35)';
        ctx.lineWidth = 2;
        const n = Math.floor((spd - 260) / 12);
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const d = 120 + Math.random() * 220;
          const x = player.x + Math.cos(a) * d;
          const y = player.y + Math.sin(a) * d;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x - Math.cos(player.heading) * 26, y - Math.sin(player.heading) * 26);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Off-track dust warning at the screen edge (racing only).
      if (state.mode === 'racing' && player.offTrack && spd > 40) {
        ctx.fillStyle = 'rgba(255,200,80,0.9)';
        ctx.font = 'bold 20px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('OFF TRACK — GRASS SLOWS YOU', W / 2, H - 26);
      }
    },
  };
}
