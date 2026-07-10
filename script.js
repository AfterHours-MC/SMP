(() => {
      const root = document.documentElement;
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const progressBar = document.querySelector(".page-progress span");
      const skyCanvas = document.getElementById("skyCanvas");
      const skyCtx = skyCanvas.getContext("2d");
      const villageCanvas = document.getElementById("villageCanvas");
      const villageCtx = villageCanvas.getContext("2d");
      const revealNodes = document.querySelectorAll("[data-reveal]");
      const menuToggle = document.querySelector(".menu-toggle");
      const mobileMenu = document.getElementById("mobile-menu");
      const worldWindow = document.querySelector(".world-window");
      const hero = document.querySelector(".hero");
      const introScreen = document.getElementById("introScreen");
      let framePending = false;
      let introFinished = false;
      let waveActive = false;
      let waveLooping = false;
      const waves = [];
      const shootingStars = [];
      let lastStarSpawn = 0;

      const seeded = (seed) => {
        const value = Math.sin(seed * 12.9898) * 43758.5453;
        return value - Math.floor(value);
      };

      const stars = Array.from({ length: 92 }, (_, index) => ({
        x: seeded(index + 1),
        y: seeded(index + 23),
        size: 1 + Math.floor(seeded(index + 67) * 3),
        alpha: 0.24 + seeded(index + 91) * 0.66,
        phase: seeded(index + 47) * Math.PI * 2,
        speed: 0.4 + seeded(index + 113) * 1.6
      }));

      const particles = Array.from({ length: 16 }, (_, i) => ({
        x: seeded(i + 200),
        y: seeded(i + 230) * 0.58 + 0.08,
        size: 2 + seeded(i + 260) * 2.5,
        alpha: 0.1 + seeded(i + 290) * 0.18,
        phase: seeded(i + 320) * Math.PI * 2,
        driftX: 0.012 + seeded(i + 350) * 0.025,
        driftY: 0.008 + seeded(i + 380) * 0.018,
        pulseSpeed: 0.3 + seeded(i + 410) * 0.8
      }));

      function resizeCanvas(canvas, context) {
        const rect = canvas.getBoundingClientRect();
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(rect.width * ratio));
        canvas.height = Math.max(1, Math.round(rect.height * ratio));
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.imageSmoothingEnabled = false;
        return { width: rect.width, height: rect.height };
      }

      function polygon(context, points, fill) {
        context.beginPath();
        context.moveTo(points[0].x, points[0].y);
        for (let index = 1; index < points.length; index += 1) {
          context.lineTo(points[index].x, points[index].y);
        }
        context.closePath();
        context.fillStyle = fill;
        context.fill();
      }

      function drawPixelCrescent(context, centerX, centerY, size) {
        const outer = [
          "001111100",
          "011111110",
          "111111111",
          "111111111",
          "111111111",
          "111111111",
          "111111111",
          "011111110",
          "001111100"
        ];
        const cutout = [
          "000000000",
          "000011111",
          "000111111",
          "001111111",
          "001111111",
          "001111111",
          "000111111",
          "000011111",
          "000000000"
        ];
        const cell = size / outer.length;
        const startX = centerX - (outer[0].length * cell) / 2;
        const startY = centerY - (outer.length * cell) / 2;
        outer.forEach((row, rowIndex) => {
          for (let column = 0; column < row.length; column += 1) {
            if (row[column] !== "1" || cutout[rowIndex][column] === "1") continue;
            context.fillStyle = rowIndex > 5 ? "#e88a2c" : "#ffe38a";
            context.fillRect(Math.floor(startX + column * cell), Math.floor(startY + rowIndex * cell), Math.ceil(cell) + 1, Math.ceil(cell) + 1);
          }
        });
      }

      function drawSky() {
        const { width, height } = resizeCanvas(skyCanvas, skyCtx);
        const heroHeight = Math.max(hero.offsetHeight, 1);
        const localScroll = Math.min(window.scrollY / heroHeight, 1);
        const background = skyCtx.createLinearGradient(0, 0, 0, height);
        background.addColorStop(0, "#05070d");
        background.addColorStop(0.58, "#081321");
        background.addColorStop(1, "#11130f");
        skyCtx.fillStyle = background;
        skyCtx.fillRect(0, 0, width, height);

        const gridOffset = (window.scrollY * 0.035) % 48;
        skyCtx.fillStyle = "rgba(255, 245, 216, 0.035)";
        for (let x = -48; x < width + 48; x += 48) skyCtx.fillRect(x, 0, 1, height);
        for (let y = -48 + gridOffset; y < height; y += 48) skyCtx.fillRect(0, y, width, 1);

        const now = performance.now() * 0.001;
        stars.forEach((star) => {
          const x = star.x * width;
          const y = star.y * height * 0.72 - window.scrollY * 0.018;
          if (y < -8 || y > height * 0.8) return;
          const twinkle = 0.5 + 0.5 * Math.sin(now * star.speed + star.phase);
          const a = star.alpha * (0.35 + 0.65 * twinkle);
          skyCtx.fillStyle = `rgba(255, 241, 190, ${a.toFixed(3)})`;
          skyCtx.fillRect(Math.round(x), Math.round(y), star.size, star.size);
        });

        const isMobile = width < 700;
        const moonX = width * (isMobile ? 0.77 : 0.34) - (isMobile ? localScroll * width * 0.035 : 0);
        const moonY = height * (isMobile ? 0.19 : 0.365) + (isMobile ? localScroll * 24 : 0);
        const moonSize = isMobile ? 76 : 110;
        const innerSize = isMobile ? 52 : 75;

        const moonPulse = 0.5 + 0.5 * Math.sin(now * 1.5);
        const outerAlpha = (0.04 + 0.05 * moonPulse).toFixed(3);
        const innerAlpha = (0.10 + 0.08 * moonPulse).toFixed(3);

        skyCtx.fillStyle = `rgba(255, 206, 91, ${outerAlpha})`;
        skyCtx.fillRect(moonX - moonSize, moonY - moonSize, moonSize * 2, moonSize * 2);
        skyCtx.fillStyle = `rgba(255, 206, 91, ${innerAlpha})`;
        skyCtx.fillRect(moonX - innerSize, moonY - innerSize, innerSize * 2, innerSize * 2);
        drawPixelCrescent(skyCtx, moonX, moonY, moonSize);

        particles.forEach((p) => {
          const px = (p.x + Math.sin(now * p.driftX + p.phase) * 0.06) * width;
          const py = (p.y + Math.cos(now * p.driftY + p.phase * 1.3) * 0.04) * height;
          if (py < 0 || py > height * 0.72) return;
          const pulse = 0.5 + 0.5 * Math.sin(now * p.pulseSpeed + p.phase);
          const a = p.alpha * (0.25 + 0.75 * pulse);
          const s = p.size * (0.7 + 0.3 * pulse);
          skyCtx.fillStyle = `rgba(255, 214, 120, ${(a * 0.2).toFixed(3)})`;
          skyCtx.fillRect(px - s * 2, py - s * 2, s * 4, s * 4);
          skyCtx.fillStyle = `rgba(255, 232, 160, ${a.toFixed(3)})`;
          skyCtx.fillRect(px - s * 0.5, py - s * 0.5, s, s);
        });

        if (!reduceMotion) {
          if (now - lastStarSpawn > 1.5 && Math.random() < 0.005) {
            lastStarSpawn = now;
            shootingStars.push({
              startX: Math.random() * 0.75 + 0.25,
              startY: Math.random() * 0.25,
              dx: -0.3 - Math.random() * 0.3,
              dy: 0.15 + Math.random() * 0.2,
              birth: now,
              duration: 1.0 + Math.random() * 0.8
            });
          }

          for (let i = shootingStars.length - 1; i >= 0; i--) {
            const star = shootingStars[i];
            const age = now - star.birth;
            const progress = age / star.duration;

            if (progress >= 1) {
              shootingStars.splice(i, 1);
              continue;
            }

            const easeLife = (1 - progress) * (1 - progress);
            const currentX = star.startX + star.dx * age;
            const currentY = star.startY + star.dy * age;
            
            const headX = currentX * width;
            const headY = currentY * height * 0.72 - window.scrollY * 0.018;
            
            const tailLengthX = star.dx * 0.35 * easeLife;
            const tailLengthY = star.dy * 0.35 * easeLife;
            const tailX = (currentX - tailLengthX) * width;
            const tailY = (currentY - tailLengthY) * height * 0.72 - window.scrollY * 0.018;

            const grad = skyCtx.createLinearGradient(tailX, tailY, headX, headY);
            grad.addColorStop(0, "rgba(255, 235, 170, 0)");
            grad.addColorStop(1, `rgba(255, 245, 210, ${easeLife.toFixed(2)})`);
            
            skyCtx.strokeStyle = grad;
            skyCtx.lineWidth = 1.8;
            skyCtx.beginPath();
            skyCtx.moveTo(tailX, tailY);
            skyCtx.lineTo(headX, headY);
            skyCtx.stroke();

            skyCtx.fillStyle = `rgba(255, 255, 255, ${easeLife.toFixed(2)})`;
            skyCtx.beginPath();
            skyCtx.arc(headX, headY, 1.5, 0, Math.PI * 2);
            skyCtx.fill();
            skyCtx.fillStyle = `rgba(255, 245, 210, ${(easeLife * 0.5).toFixed(2)})`;
            skyCtx.beginPath();
            skyCtx.arc(headX, headY, 4, 0, Math.PI * 2);
            skyCtx.fill();
          }
        }

        const horizon = height * (0.72 + localScroll * 0.08);
        polygon(skyCtx, [
          { x: 0, y: horizon }, { x: width * 0.14, y: horizon - 70 }, { x: width * 0.3, y: horizon - 22 },
          { x: width * 0.45, y: horizon - 98 }, { x: width * 0.62, y: horizon - 28 }, { x: width * 0.8, y: horizon - 82 },
          { x: width, y: horizon - 24 }, { x: width, y: height }, { x: 0, y: height }
        ], "rgba(49, 69, 44, 0.33)");
        polygon(skyCtx, [
          { x: 0, y: horizon + 34 }, { x: width * 0.22, y: horizon - 12 }, { x: width * 0.42, y: horizon + 28 },
          { x: width * 0.66, y: horizon - 4 }, { x: width, y: horizon + 40 }, { x: width, y: height }, { x: 0, y: height }
        ], "rgba(18, 31, 24, 0.72)");

        skyCtx.fillStyle = "rgba(4, 7, 9, 0.56)";
        skyCtx.fillRect(0, horizon + 62, width, height - horizon);
      }

      function drawVillage() {
        const { width, height } = resizeCanvas(villageCanvas, villageCtx);
        const context = villageCtx;
        const sky = context.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, "#b9dff0");
        sky.addColorStop(0.55, "#f3ddb3");
        sky.addColorStop(1, "#bbcd70");
        context.fillStyle = sky;
        context.fillRect(0, 0, width, height);

        context.fillStyle = "rgba(255, 244, 177, 0.8)";
        context.fillRect(width * 0.75, height * 0.13, Math.max(22, width * 0.09), Math.max(22, width * 0.09));
        context.fillStyle = "rgba(255, 244, 177, 0.18)";
        context.fillRect(width * 0.69, height * 0.07, Math.max(62, width * 0.22), Math.max(62, width * 0.22));

        polygon(context, [
          { x: 0, y: height * 0.5 }, { x: width * 0.2, y: height * 0.39 }, { x: width * 0.42, y: height * 0.49 },
          { x: width * 0.63, y: height * 0.36 }, { x: width, y: height * 0.5 }, { x: width, y: height }, { x: 0, y: height }
        ], "rgba(90, 116, 67, 0.2)");

        const unit = Math.max(26, Math.min(width / 10.4, height / 8.2));
        const centerX = width * 0.5;
        const baseY = height * 0.49;
        const project = (i, j, z) => ({
          x: centerX + (i - j) * unit * 0.55,
          y: baseY + (i + j) * unit * 0.285 - z * unit * 0.61
        });
        const cube = (i, j, z, sx, sy, sz, colors) => {
          const topA = project(i, j, z + sz);
          const topB = project(i + sx, j, z + sz);
          const topC = project(i + sx, j + sy, z + sz);
          const topD = project(i, j + sy, z + sz);
          const lowB = project(i + sx, j, z);
          const lowC = project(i + sx, j + sy, z);
          const lowD = project(i, j + sy, z);
          polygon(context, [topB, topC, lowC, lowB], colors.right);
          polygon(context, [topD, topC, lowC, lowD], colors.left);
          polygon(context, [topA, topB, topC, topD], colors.top);
        };
        const plane = (i, j, z, sx, sy, color) => {
          polygon(context, [project(i, j, z), project(i + sx, j, z), project(i + sx, j + sy, z), project(i, j + sy, z)], color);
        };
        const faceOnJ = (i, j, z, sx, sy, x0, x1, z0, z1, color) => {
          polygon(context, [
            project(i + sx * x0, j + sy, z + z0), project(i + sx * x1, j + sy, z + z0),
            project(i + sx * x1, j + sy, z + z1), project(i + sx * x0, j + sy, z + z1)
          ], color);
        };
        const faceOnI = (i, j, z, sx, sy, y0, y1, z0, z1, color) => {
          polygon(context, [
            project(i + sx, j + sy * y0, z + z0), project(i + sx, j + sy * y1, z + z0),
            project(i + sx, j + sy * y1, z + z1), project(i + sx, j + sy * y0, z + z1)
          ], color);
        };

        const grass = [
          { top: "#91c94d", left: "#4e812d", right: "#376827" },
          { top: "#7fb840", left: "#46792b", right: "#315e23" },
          { top: "#a3d95a", left: "#5b9131", right: "#416c27" }
        ];
        const terrain = [];
        const map = new Map();
        for (let i = 0; i < 8; i += 1) {
          for (let j = 0; j < 8; j += 1) {
            const dx = i - 3.5;
            const dy = j - 3.5;
            const distance = dx * dx * 0.9 + dy * dy * 1.08;
            if (distance > 15.9) continue;
            const raised = distance < 4.7 ? 0.24 : (distance < 9.4 ? 0.1 : 0);
            const depth = 0.84 + (distance > 11.8 ? 0.14 : 0);
            const tile = { i, j, top: raised, depth, key: `${i}:${j}` };
            terrain.push(tile);
            map.set(tile.key, tile);
          }
        }
        if (waves.length > 0) {
          const now = performance.now();
          while (waves.length > 0 && (now - waves[0].start) * 0.001 > 3.2) {
            waves.shift();
          }
          if (waves.length === 0) {
            waveActive = false;
          } else {
            terrain.forEach((t) => {
              let offset = 0;
              waves.forEach((wave) => {
                const elapsed = (now - wave.start) * 0.001;
                const di = t.i + 0.5 - wave.originI;
                const dj = t.j + 0.5 - wave.originJ;
                const dist = Math.sqrt(di * di + dj * dj);
                const delay = dist * 0.18;
                const localT = elapsed - delay;
                if (localT < 0) return;
                const amplitude = 0.32 * Math.exp(-localT * 1.4);
                offset += Math.sin(localT * 7) * amplitude;
              });
              t.top += offset;
            });
          }
        }
        terrain.sort((a, b) => (a.i + a.j) - (b.i + b.j)).forEach((tile) => {
          const palette = grass[(tile.i * 3 + tile.j * 5) % grass.length];
          cube(tile.i, tile.j, tile.top - tile.depth, 1, 1, tile.depth, palette);
        });

        const tile = (i, j) => map.get(`${i}:${j}`) || { top: 0 };
        const at = (i, j) => tile(i, j).top;
        const water = [[3, 3], [4, 3], [3, 4]];
        water.forEach(([i, j], index) => {
          plane(i + 0.1, j + 0.1, at(i, j) + 0.018, 0.8, 0.8, index === 1 ? "#66c3d3" : "#93dce4");
          const sparkle = project(i + 0.42, j + 0.35, at(i, j) + 0.025);
          context.fillStyle = "rgba(255, 255, 255, 0.45)";
          context.fillRect(sparkle.x - unit * 0.08, sparkle.y - 1, unit * 0.17, 2);
        });
        [[2, 5], [3, 5], [4, 4], [5, 3], [5, 2]].forEach(([i, j], index) => {
          plane(i + 0.11, j + 0.11, at(i, j) + 0.019, 0.78, 0.78, index % 2 ? "#cfa652" : "#ddb967");
        });
        [[1, 4], [2, 3], [5, 4], [6, 3]].forEach(([i, j]) => {
          plane(i + 0.23, j + 0.23, at(i, j) + 0.02, 0.54, 0.54, "#d9b15d");
        });

        const wood = { top: "#b9783e", left: "#8e552d", right: "#684020" };
        const roof = { top: "#8e4728", left: "#a75b2d", right: "#5b2b1d" };
        const roofLight = { top: "#a7552c", left: "#bf6b32", right: "#6d3020" };
        const bark = { top: "#815126", left: "#663a20", right: "#4a2a18" };
        const leaves = { top: "#74b740", left: "#3e7c2a", right: "#2b6023" };
        const leavesLight = { top: "#91ce52", left: "#4f9132", right: "#386d27" };

        const drawCabin = (i, j, scale) => {
          const ground = at(Math.floor(i), Math.floor(j));
          const sx = 1.05 * scale;
          const sy = 0.96 * scale;
          const bodyHeight = 0.92 * scale;
          cube(i, j, ground, sx, sy, bodyHeight, wood);
          faceOnJ(i, j, ground, sx, sy, 0.24, 0.54, 0.04, bodyHeight * 0.72, "#42271a");
          faceOnI(i, j, ground, sx, sy, 0.56, 0.78, bodyHeight * 0.42, bodyHeight * 0.69, "#ffd56a");
          cube(i - 0.14 * scale, j - 0.14 * scale, ground + bodyHeight, sx + 0.28 * scale, sy + 0.28 * scale, 0.22 * scale, roof);
          cube(i + 0.05 * scale, j + 0.05 * scale, ground + bodyHeight + 0.22 * scale, sx * 0.72, sy * 0.72, 0.2 * scale, roofLight);
          cube(i + 0.24 * scale, j + 0.24 * scale, ground + bodyHeight + 0.42 * scale, sx * 0.37, sy * 0.37, 0.16 * scale, roof);
          cube(i + sx * 0.68, j + sy * 0.14, ground + bodyHeight + 0.42 * scale, 0.15 * scale, 0.15 * scale, 0.5 * scale, bark);
        };
        const drawTree = (i, j, scale) => {
          const ground = at(Math.floor(i), Math.floor(j));
          cube(i + 0.44 * scale, j + 0.44 * scale, ground, 0.14 * scale, 0.14 * scale, 0.9 * scale, bark);
          cube(i + 0.16 * scale, j + 0.16 * scale, ground + 0.62 * scale, 0.7 * scale, 0.7 * scale, 0.25 * scale, leaves);
          cube(i + 0.25 * scale, j + 0.25 * scale, ground + 0.87 * scale, 0.52 * scale, 0.52 * scale, 0.26 * scale, leavesLight);
          cube(i + 0.34 * scale, j + 0.34 * scale, ground + 1.1 * scale, 0.34 * scale, 0.34 * scale, 0.24 * scale, leaves);
        };
        const drawFlower = (i, j, blossom, scale) => {
          const ground = at(Math.floor(i), Math.floor(j));
          const stem = { top: "#5a9a3d", left: "#31672d", right: "#245324" };
          cube(i + 0.46 * scale, j + 0.46 * scale, ground, 0.08 * scale, 0.08 * scale, 0.6 * scale, stem);
          cube(i + 0.31 * scale, j + 0.31 * scale, ground + 0.56 * scale, 0.36 * scale, 0.36 * scale, 0.2 * scale, blossom);
        };

        const yellowFlower = { top: "#ffe37b", left: "#d89a35", right: "#a76525" };
        const whiteFlower = { top: "#fff5cf", left: "#d9dfb9", right: "#aebf95" };

        [
          { i: 1, j: 1, draw: () => drawTree(1, 1, 1.0) },
          { i: 6, j: 2, draw: () => drawTree(6, 2, 0.72) },
          { i: 4, j: 1, draw: () => drawCabin(4, 1, 1.05) },
          { i: 1, j: 5, draw: () => drawCabin(1, 5, 0.76) },
          { i: 1, j: 3, draw: () => drawFlower(1, 3, whiteFlower, 0.78) },
          { i: 2, j: 6, draw: () => drawFlower(2, 6, yellowFlower, 0.9) },
          { i: 4, j: 6, draw: () => drawFlower(4, 6, whiteFlower, 0.82) },
          { i: 6, j: 4, draw: () => drawFlower(6, 4, yellowFlower, 0.8) },
          { i: 6, j: 5, draw: () => drawTree(6, 5, 0.62) }
        ].sort((a, b) => (a.i + a.j) - (b.i + b.j)).forEach((item) => item.draw());

        context.fillStyle = "rgba(255, 255, 255, 0.16)";
        context.fillRect(0, 0, width, 4);
        context.fillStyle = "rgba(55, 88, 43, 0.22)";
        context.fillRect(0, height - 7, width, 7);
      }

      function setupReveal() {
        if (!("IntersectionObserver" in window) || reduceMotion) {
          revealNodes.forEach((node) => node.classList.add("is-visible"));
          return;
        }
        document.querySelectorAll(".feature-grid, .rule-grid").forEach((grid) => {
          Array.from(grid.querySelectorAll("[data-reveal]")).forEach((node, i) => {
            node.style.setProperty("--reveal-delay", `${i * 120}ms`);
          });
        });
        const observer = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          });
        }, { threshold: 0.14, rootMargin: "0px 0px -6% 0px" });
        revealNodes.forEach((node) => observer.observe(node));
      }

      function setupScrollEnhancements() {
        const rulesTitle = document.querySelector(".rules-title");
        const trackedSections = Array.from(document.querySelectorAll("#world, #features, #launch, #rules"));
        const navLinks = Array.from(document.querySelectorAll(".desktop-nav a, .mobile-menu a"));
        if (reduceMotion || !("IntersectionObserver" in window)) {
          rulesTitle.classList.add("is-marked");
          return;
        }

        const markerObserver = new IntersectionObserver((entries) => {
          entries.forEach((entry) => rulesTitle.classList.toggle("is-marked", entry.isIntersecting));
        }, { rootMargin: "-38% 0px -38% 0px", threshold: 0 });
        markerObserver.observe(rulesTitle);

        const sectionObserver = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = `#${entry.target.id}`;
            navLinks.forEach((link) => link.classList.toggle("is-active", link.getAttribute("href") === target));
          });
        }, { rootMargin: "-42% 0px -48% 0px", threshold: 0 });
        trackedSections.forEach((section) => sectionObserver.observe(section));
      }

      function updateScroll() {
        framePending = false;
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        root.style.setProperty("--scroll-progress", progress.toFixed(4));
        progressBar.style.transform = `scaleX(${progress})`;
        drawSky();
      }

      function requestScrollUpdate() {
        if (framePending) return;
        framePending = true;
        window.requestAnimationFrame(updateScroll);
      }

      function finishIntro(immediate = false) {
        if (introFinished || !introScreen) return;
        introFinished = true;
        const label = introScreen.querySelector('.intro-label');
        if (label) label.classList.add('is-ready');
        if (immediate) {
          document.body.classList.remove("intro-active");
          introScreen.remove();
          return;
        }
        introScreen.classList.add("is-leaving");
        window.setTimeout(() => {
          document.body.classList.remove("intro-active");
          introScreen.remove();
        }, 840);
      }

      function closeMenu() {
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open navigation");
        mobileMenu.classList.remove("is-open");
        mobileMenu.setAttribute("aria-hidden", "true");
      }

      menuToggle.addEventListener("click", () => {
        const opening = menuToggle.getAttribute("aria-expanded") !== "true";
        if (opening) {
          menuToggle.setAttribute("aria-expanded", "true");
          menuToggle.setAttribute("aria-label", "Close navigation");
          mobileMenu.classList.add("is-open");
          mobileMenu.setAttribute("aria-hidden", "false");
        } else {
          closeMenu();
        }
      });

      mobileMenu.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));

      document.addEventListener("pointerdown", (event) => {
        if (!mobileMenu.classList.contains("is-open")) return;
        if (mobileMenu.contains(event.target) || menuToggle.contains(event.target)) return;
        closeMenu();
      });

      if (!reduceMotion) {
        const cursorGlow = document.querySelector('.cursor-glow');
        window.addEventListener("pointermove", (event) => {
          if (window.innerWidth >= 621) {
            const x = (event.clientX / window.innerWidth - 0.5) * 2;
            const y = (event.clientY / window.innerHeight - 0.5) * 2;
            worldWindow.style.setProperty("--pointer-x", x.toFixed(3));
            worldWindow.style.setProperty("--pointer-y", y.toFixed(3));
          }
          if (cursorGlow) {
            cursorGlow.style.left = event.clientX + 'px';
            cursorGlow.style.top = event.clientY + 'px';
            if (!cursorGlow.classList.contains('is-visible')) cursorGlow.classList.add('is-visible');
          }
        }, { passive: true });
        if (cursorGlow) {
          document.addEventListener('mouseleave', () => cursorGlow.classList.remove('is-visible'));
        }
      }

      window.addEventListener("scroll", requestScrollUpdate, { passive: true });
      window.addEventListener("resize", () => {
        closeMenu();
        drawVillage();
        requestScrollUpdate();
      }, { passive: true });

      function waveLoop() {
        if (!waveActive) {
          waveLooping = false;
          drawVillage();
          return;
        }
        drawVillage();
        requestAnimationFrame(waveLoop);
      }

      if (!reduceMotion) {
        villageCanvas.addEventListener("click", (e) => {
          const rect = villageCanvas.getBoundingClientRect();
          const w = rect.width;
          const h = rect.height;
          const clickX = e.clientX - rect.left;
          const clickY = e.clientY - rect.top;
          const unit = Math.max(26, Math.min(w / 10.4, h / 8.2));
          const cX = w * 0.5;
          const bY = h * 0.49;
          const dx = (clickX - cX) / (unit * 0.55);
          const dy = (clickY - bY) / (unit * 0.285);
          let oi = (dx + dy) / 2;
          let oj = (dy - dx) / 2;
          const di = oi - 3.5;
          const dj = oj - 3.5;
          const r = Math.sqrt(di * di + dj * dj);
          if (r > 3.8) {
            oi = 3.5 + (di / r) * 3.8;
            oj = 3.5 + (dj / r) * 3.8;
          }
          waves.push({
            originI: oi,
            originJ: oj,
            start: performance.now()
          });
          waveActive = true;
          if (!waveLooping) {
            waveLooping = true;
            requestAnimationFrame(waveLoop);
          }
        });
      }

      document.querySelectorAll(".button--discord").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          const href = btn.getAttribute("href");
          const target = btn.getAttribute("target") || "_self";
          btn.classList.add("is-pressed");
          setTimeout(() => {
            btn.classList.remove("is-pressed");
            btn.classList.add("is-glowing");
            setTimeout(() => {
              btn.classList.remove("is-glowing");
              if (href) window.open(href, target);
            }, 300);
          }, 180);
        });
      });

      setupReveal();
      setupScrollEnhancements();
      drawVillage();
      updateScroll();
      if (!reduceMotion) {
        (function twinkleLoop() {
          drawSky();
          requestAnimationFrame(twinkleLoop);
        })();
      }
      if (reduceMotion) {
        finishIntro(true);
      } else {
        const introStatus = introScreen.querySelector(".intro-status");
        if (introStatus) {
          const msgs = ["Generating terrain", "Placing trees", "Opening the world"];
          let mi = 0;
          const statusCycle = setInterval(() => {
            mi++;
            if (mi >= msgs.length) { clearInterval(statusCycle); return; }
            introStatus.style.opacity = "0";
            setTimeout(() => {
              introStatus.textContent = msgs[mi];
              introStatus.style.opacity = "1";
            }, 180);
          }, 700);
        }
        introScreen.addEventListener("pointerdown", () => finishIntro(), { once: true });
        window.setTimeout(() => finishIntro(), 2200);
      }
    })();