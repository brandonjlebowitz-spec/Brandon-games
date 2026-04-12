// ─── Victory Animations ───────────────────────────────────────
(function () {
  const COLORS = ['#FFD700','#FF6D00','#E91E63','#00E5FF','#76FF03','#FF1744','#AA00FF','#FFFFFF','#FFEA00'];
  let canvas, ctx, particles, rafId;

  function init() {
    canvas = document.getElementById('victory-canvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    particles = [];
    rafId = null;
  }

  // ── Confetti piece ──────────────────────────────────────────
  function Confetti(type) {
    this.x  = Math.random() * canvas.width;
    this.y  = -20 - Math.random() * canvas.height * 0.3;
    this.vx = (Math.random() - 0.5) * 4;
    this.vy = Math.random() * 3 + 2;
    this.rot = Math.random() * Math.PI * 2;
    this.rotV= (Math.random() - 0.5) * 0.18;
    this.w  = Math.random() * 14 + 6;
    this.h  = type === 'star' ? this.w : Math.random() * 7 + 4;
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.alpha = 1;
    this.type  = type || 'rect'; // 'rect' | 'circle' | 'star'
  }
  Confetti.prototype.update = function () {
    this.x  += this.vx;
    this.y  += this.vy;
    this.vy += 0.06;
    this.vx *= 0.995;
    this.rot += this.rotV;
    if (this.y > canvas.height * 0.75) this.alpha -= 0.018;
    return this.alpha > 0;
  };
  Confetti.prototype.draw = function () {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rot);
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    if (this.type === 'circle') {
      ctx.beginPath(); ctx.arc(0, 0, this.w / 2, 0, Math.PI * 2); ctx.fill();
    } else if (this.type === 'star') {
      drawStar(ctx, 0, 0, 5, this.w / 2, this.w / 4);
    } else {
      ctx.fillRect(-this.w / 2, -this.h / 2, this.w, this.h);
    }
    ctx.restore();
  };

  // ── Spark (firework burst particle) ────────────────────────
  function Spark(x, y, color, speed) {
    const angle = Math.random() * Math.PI * 2;
    const sp = (speed || 6) * (Math.random() * 0.6 + 0.7);
    this.x  = x; this.y = y;
    this.vx = Math.cos(angle) * sp;
    this.vy = Math.sin(angle) * sp;
    this.color = color;
    this.alpha = 1;
    this.size  = Math.random() * 3.5 + 1.5;
    this.trail = [];
  }
  Spark.prototype.update = function () {
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 10) this.trail.shift();
    this.x  += this.vx; this.y += this.vy;
    this.vy += 0.12;
    this.vx *= 0.97; this.vy *= 0.97;
    this.alpha -= 0.022;
    return this.alpha > 0;
  };
  Spark.prototype.draw = function () {
    ctx.save();
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * this.alpha * 0.4;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(t.x, t.y, this.size * (i / this.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // ── Ring burst ──────────────────────────────────────────────
  function Ring(x, y, color) {
    this.x = x; this.y = y; this.color = color;
    this.r = 0; this.alpha = 0.8;
  }
  Ring.prototype.update = function () {
    this.r += 6; this.alpha -= 0.04;
    return this.alpha > 0;
  };
  Ring.prototype.draw = function () {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.alpha);
    ctx.strokeStyle = this.color;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  };

  // ── Rocket (flies up, then bursts) ─────────────────────────
  function Rocket(delay, speed, sparkCount) {
    this.x = canvas.width * (0.1 + Math.random() * 0.8);
    this.y = canvas.height + 10;
    this.vy = -(speed || (10 + Math.random() * 6));
    this.targetY = canvas.height * (0.08 + Math.random() * 0.35);
    this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
    this.delay = delay;
    this.launched = false;
    this.burst = false;
    this.sparkCount = sparkCount || 60;
    this.trail = [];
  }
  Rocket.prototype.update = function (now) {
    if (now < this.delay) return true; // still waiting
    if (!this.launched) this.launched = true;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 6) this.trail.shift();
    this.y += this.vy;
    this.vy += 0.28;
    if (this.y <= this.targetY || this.vy >= 0) {
      // Burst!
      for (let i = 0; i < this.sparkCount; i++) {
        particles.push(new Spark(this.x, this.y, this.color, 8));
        if (Math.random() < 0.25) particles.push(new Spark(this.x, this.y, '#FFFFFF', 5));
      }
      particles.push(new Ring(this.x, this.y, this.color));
      particles.push(new Ring(this.x, this.y, '#FFFFFF'));
      return false; // remove rocket
    }
    return true;
  };
  Rocket.prototype.draw = function () {
    if (!this.launched || this.burst) return;
    ctx.save();
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * 0.6;
      ctx.fillStyle = this.color;
      ctx.beginPath(); ctx.arc(t.x, t.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(this.x, this.y, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };

  // ── Helpers ─────────────────────────────────────────────────
  function drawStar(c, cx, cy, spikes, outer, inner) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    c.beginPath(); c.moveTo(cx, cy - outer);
    for (let i = 0; i < spikes; i++) {
      c.lineTo(cx + Math.cos(rot) * outer, cy + Math.sin(rot) * outer); rot += step;
      c.lineTo(cx + Math.cos(rot) * inner, cy + Math.sin(rot) * inner); rot += step;
    }
    c.lineTo(cx, cy - outer); c.closePath(); c.fill();
  }

  function spawnConfetti(count, types) {
    const t = types || ['rect', 'circle'];
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        if (canvas.style.display !== 'none') {
          particles.push(new Confetti(t[Math.floor(Math.random() * t.length)]));
        }
      }, i * 20);
    }
  }

  function spawnFireworks(count, baseDelay, sparkCount, speed) {
    for (let i = 0; i < count; i++) {
      particles.push(new Rocket(baseDelay + i * 380, speed, sparkCount));
    }
  }

  function animate(now) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles = particles.filter(p => {
      const alive = p.update(now);
      if (alive) p.draw();
      return alive;
    });
    if (particles.length > 0) {
      rafId = requestAnimationFrame(animate);
    } else {
      canvas.style.display = 'none';
      rafId = null;
    }
  }

  // ── Public API ───────────────────────────────────────────────
  window.startVictoryAnimation = function (type) {
    if (!canvas) init();
    if (!canvas) return;
    canvas.width  = window.innerWidth;
    canvas.height = window.innerHeight;
    canvas.style.display = 'block';
    particles = [];
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }

    if (type === 'backgammon') {
      spawnConfetti(320, ['rect', 'circle', 'star']);
      spawnFireworks(10, 0,   90, 12);
      spawnFireworks(5,  2000, 120, 15);
    } else if (type === 'gammon') {
      spawnConfetti(200, ['rect', 'circle', 'star']);
      spawnFireworks(6, 0,  70, 10);
      spawnFireworks(3, 2200, 80, 12);
    } else {
      spawnConfetti(110, ['rect', 'circle']);
      spawnFireworks(3, 0, 50, 9);
    }

    rafId = requestAnimationFrame(animate);
  };

  window.stopVictoryAnimation = function () {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (canvas) canvas.style.display = 'none';
    particles = [];
  };

  document.addEventListener('DOMContentLoaded', init);
})();
