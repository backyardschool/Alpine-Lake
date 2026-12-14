(() => {
  "use strict";
  const canvas = document.querySelector("#lake");
  const context = canvas.getContext("2d");
  const scene = document.querySelector(".scene-wrap");
  const coordinateLabel = document.querySelector("#coordinates");
  const mapGrid = document.querySelector("#map-grid");
  const edgeNote = document.querySelector("#edge-note");
  const SIZE = 11;
  const center = 5.5;
  const keys = new Set();
  const visited = new Set(["5,5"]);
  const mapCells = [];
  let width = 0;
  let height = 0;
  let pixelRatio = 1;
  let camera = { x: center, y: center };
  let target = { x: center, y: center };
  let drag = null;
  let noteTimer;
  let audioContext;
  let sound = false;
  let lastFrame = 0;
  let mapPosition = "";
  for (let index = 0; index < SIZE * SIZE; index += 1) {
    const cell = document.createElement("span");
    cell.className = "map-cell";
    mapGrid.append(cell);
    mapCells.push(cell);
  }
  function resize() {
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }
  function random(seed) {
    let value = seed >>> 0;
    return () => {
      value += 0x6d2b79f5;
      let next = value;
      next = Math.imul(next ^ (next >>> 15), next | 1);
      next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
      return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(x, y, salt = 0) {
    return Math.imul(x + 1, 374761393) + Math.imul(y + 1, 668265263) + Math.imul(salt + 1, 1442695041) >>> 0;
  }
  function ellipse(x, y, rx, ry, fill, rotation = 0) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
    context.fillStyle = fill;
    context.fill();
  }
  function drawMountains(time) {
    const shift = -((camera.x - center) * width * 0.045) % width;
    const horizon = height * 0.54;
    const palettes = [
      { color: "#b1c6c2", height: .39 },
      { color: "#d4d7ca", height: .31 },
      { color: "#e5e5dc", height: .25 },
    ];
    palettes.forEach((layer, layerIndex) => {
      for (let repeat = -1; repeat <= 1; repeat += 1) {
        const offset = shift + repeat * width;
        const mountain = random(hash(layerIndex + 25, 1));
        const peaks = [];
        for (let point = 0; point <= 12; point += 1) {
          const heightFactor = point === 0 || point === 12 ? .25 : .38 + mountain() * .62;
          peaks.push({
            x: offset + (point / 12) * width,
            y: horizon - height * layer.height * heightFactor,
          });
        }
        context.beginPath();
        context.moveTo(offset, horizon);
        for (let point = 0; point < peaks.length - 1; point += 1) {
          const current = peaks[point];
          const next = peaks[point + 1];
          const middleX = (current.x + next.x) / 2;
          const middleY = (current.y + next.y) / 2;
          context.quadraticCurveTo(current.x, current.y, middleX, middleY);
        }
        context.quadraticCurveTo(peaks.at(-1).x, peaks.at(-1).y, offset + width, horizon);
        context.lineTo(offset, height * .63);
        context.closePath();
        context.fillStyle = layer.color;
        context.fill();
        if (layerIndex === 2) {
          context.globalAlpha = .88;
          context.fillStyle = "#fffdf3";
          for (let point = 2; point < peaks.length - 1; point += 3) {
            const peak = peaks[point];
            const size = height * layer.height * .12;
            context.beginPath();
            context.moveTo(peak.x, peak.y);
            context.lineTo(peak.x - width * .025, peak.y + size);
            context.lineTo(peak.x - width * .004, peak.y + size * .72);
            context.lineTo(peak.x + width * .025, peak.y + size * 1.08);
            context.lineTo(peak.x + width * .009, peak.y + size * .47);
            context.closePath();
            context.fill();
          }
          context.globalAlpha = 1;
        }
      }
    });
    const lake = context.createLinearGradient(0, horizon - 6, 0, height);
    lake.addColorStop(0, "#bedde0");
    lake.addColorStop(.55, "#a9d2dc");
    lake.addColorStop(1, "#80bacb");
    context.fillStyle = lake;
    context.fillRect(0, horizon - 2, width, height - horizon + 2);
    const glow = context.createRadialGradient(width * .36, height * .22, 0, width * .36, height * .22, width * .8);
    glow.addColorStop(0, "rgba(255, 217, 222, .82)");
    glow.addColorStop(.52, "rgba(243, 211, 226, .35)");
    glow.addColorStop(1, "rgba(243, 211, 226, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, horizon);
    context.globalAlpha = .23;
    for (let index = 0; index < 17; index += 1) {
      const x = ((index * width / 13 + time * .004) % (width + 30)) - 15;
      const y = horizon + height * (.08 + (index % 5) * .075);
      const length = width * (.018 + (index % 4) * .008);
      context.beginPath();
      context.moveTo(x, y);
      context.quadraticCurveTo(x + length * .5, y - 1.5, x + length, y);
      context.strokeStyle = "#f4ffff";
      context.lineWidth = index % 4 === 0 ? 2 : 1;
      context.stroke();
    }
    context.globalAlpha = 1;
  }
  function drawPine(x, y, scale, shade) {
    context.save();
    context.translate(x, y);
    context.scale(scale, scale);
    context.fillStyle = "#785f4c";
    context.fillRect(-2, -1, 4, 17);
    context.fillStyle = shade;
    for (let tier = 0; tier < 4; tier += 1) {
      const top = -35 + tier * 11;
      const spread = 8 + tier * 5;
      context.beginPath();
      context.moveTo(0, top - 13);
      context.lineTo(-spread, top + 8);
      context.lineTo(spread, top + 8);
      context.closePath();
      context.fill();
    }
    context.restore();
  }
  function drawIsland(x, y, size, seed, time) {
    const wobble = Math.sin(time * .00045 + seed) * 2;
    ellipse(x + 8, y + 9, size * 1.12, size * .37, "rgba(47, 112, 127, .17)", -.08);
    ellipse(x, y, size, size * .34, "#738f86", -.08);
    ellipse(x - size * .04, y - 3, size * .9, size * .27, "#d3d3bf", -.08);
    ellipse(x, y - 7 + wobble, size * .7, size * .19, "#eef0e1", -.08);
    const rnd = random(seed);
    const treeCount = 1 + Math.floor(rnd() * 4);
    for (let tree = 0; tree < treeCount; tree += 1) {
      const px = x + (rnd() - .5) * size * 1.1;
      const py = y - 8 - rnd() * size * .06;
      drawPine(px, py, .55 + rnd() * .8, tree % 2 ? "#496d61" : "#54786a");
    }
    if (size > 60) {
      for (let rock = 0; rock < 3; rock += 1) {
        const rx = x + (rnd() - .5) * size * 1.2;
        ellipse(rx, y - 7 - rnd() * 7, 5 + rnd() * 7, 3 + rnd() * 4, rock % 2 ? "#f2f0e2" : "#a8ada0");
      }
    }
  }
  function drawShore(x, y, size, seed) {
    const rnd = random(seed);
    const count = 4 + Math.floor(rnd() * 5);
    for (let item = 0; item < count; item += 1) {
      const px = x + (rnd() - .5) * size * 1.8;
      const py = y + (rnd() - .5) * size * .52;
      const rockSize = 9 + rnd() * size * .2;
      const color = ["#9eada4", "#c7cabb", "#e7e7d8", "#71877e"][Math.floor(rnd() * 4)];
      ellipse(px + 3, py + 4, rockSize, rockSize * .58, "rgba(51, 91, 94, .16)", -.18);
      ellipse(px, py, rockSize, rockSize * .55, color, -.18);
      if (rnd() > .5) {
        context.beginPath();
        context.moveTo(px - rockSize * .7, py);
        context.lineTo(px, py - rockSize * .42);
        context.lineTo(px + rockSize * .35, py - rockSize * .15);
        context.lineTo(px + rockSize * .1, py + 1);
        context.closePath();
        context.fillStyle = "#f2f0e7";
        context.fill();
      }
    }
  }
  function drawFeatureTile(tileX, tileY, time, cameraX, cameraY) {
    const rnd = random(hash(tileX, tileY, 8));
    const originX = tileX * width - cameraX;
    const originY = tileY * height - cameraY;
    const count = 2 + Math.floor(rnd() * 3);
    for (let item = 0; item < count; item += 1) {
      const x = originX + width * (.05 + rnd() * .9);
      const y = originY + height * (.49 + rnd() * .45);
      const size = 25 + rnd() * Math.min(width, height) * .22;
      if (rnd() > .47) drawIsland(x, y, size, hash(tileX, tileY, item), time);
      else drawShore(x, y, size, hash(tileX, tileY, item));
    }
  }
  function draw(time) {
    const delta = Math.min((time - lastFrame) / 1000 || 0, .05);
    lastFrame = time;
    const directions = {
      ArrowLeft: [-1, 0], a: [-1, 0], A: [-1, 0],
      ArrowRight: [1, 0], d: [1, 0], D: [1, 0],
      ArrowUp: [0, -1], w: [0, -1], W: [0, -1],
      ArrowDown: [0, 1], s: [0, 1], S: [0, 1],
    };
    let dx = 0;
    let dy = 0;
    keys.forEach((key) => {
      const direction = directions[key];
      if (direction) [dx, dy] = [dx + direction[0], dy + direction[1]];
    });
    if (dx || dy) {
      const magnitude = Math.hypot(dx, dy);
      target.x += (dx / magnitude) * delta * 1.8;
      target.y += (dy / magnitude) * delta * 1.8;
      target.x = Math.max(.5, Math.min(SIZE - .5, target.x));
      target.y = Math.max(.5, Math.min(SIZE - .5, target.y));
    }
    camera.x += (target.x - camera.x) * Math.min(1, delta * 7);
    camera.y += (target.y - camera.y) * Math.min(1, delta * 7);
    const cameraX = (camera.x - .5) * width;
    const cameraY = (camera.y - .5) * height;
    context.clearRect(0, 0, width, height);
    const sky = context.createLinearGradient(0, 0, 0, height * .58);
    sky.addColorStop(0, "#e9cbdc");
    sky.addColorStop(.45, "#f5dce0");
    sky.addColorStop(1, "#e3dfe2");
    context.fillStyle = sky;
    context.fillRect(0, 0, width, height);
    drawMountains(time);
    const startX = Math.floor(cameraX / width);
    const startY = Math.floor(cameraY / height);
    for (let tileY = Math.max(0, startY); tileY <= Math.min(SIZE - 1, startY + 1); tileY += 1) {
      for (let tileX = Math.max(0, startX); tileX <= Math.min(SIZE - 1, startX + 1); tileX += 1) {
        drawFeatureTile(tileX, tileY, time, cameraX, cameraY);
      }
    }
    updateMap();
    requestAnimationFrame(draw);
  }
  function updateMap() {
    const x = Math.min(SIZE - 1, Math.max(0, Math.floor(camera.x)));
    const y = Math.min(SIZE - 1, Math.max(0, Math.floor(camera.y)));
    const key = `${x},${y}`;
    if (key === mapPosition) return;
    mapPosition = key;
    visited.add(key);
    coordinateLabel.innerHTML = `${String(x + 1).padStart(2, "0")} <i>·</i> ${String(y + 1).padStart(2, "0")}`;
    const current = y * SIZE + x;
    mapCells.forEach((cell, index) => {
      const cellX = index % SIZE;
      const cellY = Math.floor(index / SIZE);
      cell.className = `map-cell${visited.has(`${cellX},${cellY}`) ? " visited" : ""}${index === current ? " current" : ""}`;
    });
  }
  function showEdgeNote() {
    edgeNote.textContent = "THE LAKE ENDS HERE";
    edgeNote.classList.add("visible");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => edgeNote.classList.remove("visible"), 1100);
  }
  document.addEventListener("keydown", (event) => {
    const navigates = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "a", "s", "d", "W", "A", "S", "D"].includes(event.key);
    if (navigates && !event.repeat) {
      event.preventDefault();
      const before = { ...target };
      keys.add(event.key);
      requestAnimationFrame(() => {
        if ((before.x === target.x && ["ArrowLeft", "a", "A", "ArrowRight", "d", "D"].includes(event.key)) ||
            (before.y === target.y && ["ArrowUp", "w", "W", "ArrowDown", "s", "S"].includes(event.key))) showEdgeNote();
      });
    }
  });
  document.addEventListener("keyup", (event) => keys.delete(event.key));
  window.addEventListener("blur", () => keys.clear());
  scene.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".mobile-controls")) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, targetX: target.x, targetY: target.y };
    scene.classList.add("is-dragging");
    scene.setPointerCapture(event.pointerId);
  });
  scene.addEventListener("pointermove", (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    target.x = Math.max(.5, Math.min(SIZE - .5, drag.targetX - (event.clientX - drag.x) / width));
    target.y = Math.max(.5, Math.min(SIZE - .5, drag.targetY - (event.clientY - drag.y) / height));
  });
  const endDrag = () => {
    drag = null;
    scene.classList.remove("is-dragging");
  };
  scene.addEventListener("pointerup", endDrag);
  scene.addEventListener("pointercancel", endDrag);
  document.querySelectorAll(".mobile-controls button").forEach((button) => {
    const direction = button.dataset.direction;
    const key = ({ up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight" })[direction];
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      keys.add(key);
      button.setPointerCapture(event.pointerId);
    });
    const release = () => keys.delete(key);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
  });
  document.querySelector("#sound-toggle").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    if (!sound) {
      audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
      await audioContext.resume();
      const buffer = audioContext.createBuffer(1, audioContext.sampleRate * 2, audioContext.sampleRate);
      const noise = buffer.getChannelData(0);
      for (let index = 0; index < noise.length; index += 1) noise[index] = Math.random() * 2 - 1;
      const source = audioContext.createBufferSource();
      const gain = audioContext.createGain();
      const filter = audioContext.createBiquadFilter();
      source.buffer = buffer;
      source.loop = true;
      filter.type = "lowpass";
      filter.frequency.value = 380;
      gain.gain.value = .025;
      source.connect(filter).connect(gain).connect(audioContext.destination);
      source.start();
      button._soundSource = source;
      sound = true;
    } else {
      button._soundSource?.stop();
      sound = false;
    }
    button.setAttribute("aria-pressed", String(sound));
    button.querySelector(".sound-label").textContent = sound ? "SOUND ON" : "SOUND OFF";
  });
  new ResizeObserver(resize).observe(scene);
  resize();
  requestAnimationFrame(draw);
})();
