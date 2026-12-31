(function () {
  "use strict";

  var canvas = document.getElementById("cursor-trail");
  var ctx = canvas.getContext("2d");
  var particles = [];
  var width = 0;
  var height = 0;
  var dpr = 1;
  var raf = 0;
  var lastFrame = 0;
  var frameInterval = 1000 / 40;
  var lastPointer = null;
  var hidden = false;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var colors = ["#ff9fc5", "#f6e9ee", "#dca9c7"];

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawn(x, y, dx, dy) {
    if (particles.length >= 84) particles.shift();
    particles.push({
      x: x,
      y: y,
      vx: -dx * .018 + (Math.random() - .5) * 11,
      vy: -dy * .018 + (Math.random() - .5) * 11,
      age: 0,
      life: (reducedMotion ? .28 : .48) + Math.random() * (reducedMotion ? .12 : .3),
      size: 1.1 + Math.random() * 2.2,
      sparkle: Math.random() > .58,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  function drawSparkle(particle, size) {
    ctx.beginPath();
    ctx.moveTo(particle.x, particle.y - size);
    ctx.lineTo(particle.x + size * .28, particle.y - size * .28);
    ctx.lineTo(particle.x + size, particle.y);
    ctx.lineTo(particle.x + size * .28, particle.y + size * .28);
    ctx.lineTo(particle.x, particle.y + size);
    ctx.lineTo(particle.x - size * .28, particle.y + size * .28);
    ctx.lineTo(particle.x - size, particle.y);
    ctx.lineTo(particle.x - size * .28, particle.y - size * .28);
    ctx.closePath();
    ctx.fill();
  }

  function frame(now) {
    raf = 0;
    if (hidden) return;
    if (lastFrame && now - lastFrame < frameInterval) {
      raf = requestAnimationFrame(frame);
      return;
    }
    var dt = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 1 / 60;
    lastFrame = now;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        continue;
      }
      var progress = p.age / p.life;
      var fade = 1 - progress;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= .985;
      p.vy = p.vy * .985 + 5 * dt;
      ctx.globalAlpha = fade * .78;
      ctx.fillStyle = p.color;
      if (p.sparkle) drawSparkle(p, p.size * fade);
      else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * fade, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    if (particles.length) raf = requestAnimationFrame(frame);
    else lastFrame = 0;
  }

  function move(event) {
    if (document.body.classList.contains("awaiting-fullscreen")) return;
    var x = event.clientX;
    var y = event.clientY;
    if (lastPointer) {
      var dx = x - lastPointer.x;
      var dy = y - lastPointer.y;
      var distance = Math.sqrt(dx * dx + dy * dy);
      if (distance > 2) {
        var steps = Math.min(12, Math.max(1, Math.ceil(distance / 16)));
        for (var i = 1; i <= steps; i++) {
          var t = i / steps;
          spawn(lastPointer.x + dx * t, lastPointer.y + dy * t, dx / steps, dy / steps);
        }
      }
    } else {
      spawn(x, y, 0, 0);
    }
    lastPointer = { x: x, y: y };
    if (!raf && particles.length) raf = requestAnimationFrame(frame);
  }

  resize();
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerleave", function () {
    lastPointer = null;
  });
  window.addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", function () {
    hidden = document.hidden;
    if (hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      particles.length = 0;
      lastFrame = 0;
      ctx.clearRect(0, 0, width, height);
    }
  });
}());
