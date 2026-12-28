/* Chalk tagline: pick up the eraser or the chalk from the tray and use them.

   The banner's <img> is swapped for a <canvas> of the same picture so strokes can
   be wiped out of it (and chalked back in). With JS off the <img> simply stays.

   The tray on the ledge doubles as the tool rack, and only one copy of a tool is
   ever visible — the one on the ledge, or the one in your hand:

     hover the ledge eraser   pick it up (or put it back, if already holding it)
     hover the ledge chalk    pick it up  — the other tool returns to the ledge
     move onto the tagline    picks up whatever you used last, if hand is empty

   On the homepage (data-drag-tools on the picture) a tool is pressed and dragged
   instead, and put down by letting go; hovering there starts the loop in board-play.js.
     leave the banner         sets the tool down on the ledge where you left

   The eraser only erases; the chalk only puts back what was erased. Neither one
   draws anything the tagline did not already have.

   Mouse and pen only — on a touch screen a "hover" is a scroll, and wiping the
   banner every time someone swipes the page would be a nuisance. */
(function () {
  var ERASER_W = 44;    /* the whole tray eraser, bevel included, in CSS px */
  var ERASER_H = 16.5;  /* same block as the cursor drawn in CSS */
  var CHALK_W = 26;     /* the chalk tip is finer than the eraser */
  var CHALK_H = 7;
  var STEP = 6;         /* max gap between stamps when the pointer moves fast */
  var DOCK_PAD = 5;     /* the tray tools are small; forgive a few px */
  var FADE_WAIT = 2000; /* quiet time before the chalk starts coming back */
  var FADE_MS = 900;    /* how long the fade itself takes */

  function init(img) {
    var masthead = img.closest ? img.closest('.masthead') : null;
    var tray = document.querySelector('.chalk-tray-deco');
    var dockEraser = tray && tray.querySelector('.tray-eraser');
    var dockChalk = tray && tray.querySelector('.tray-chalk');
    if (!masthead || !dockEraser || !dockChalk) return;
    /* how big the tray is drawn, in px per SVG unit: 1 on the slim banner, 2 on
       the homepage's large board (set by the tray's width in style.css) */
    function trayScale() {
      return tray.getBoundingClientRect().width / tray.viewBox.baseVal.width || 1;
    }

    var canvas = document.createElement('canvas');
    canvas.className = img.className;
    /* the image carries the tagline's words, so the canvas has to say them too */
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', img.alt);
    img.parentNode.insertBefore(canvas, img);
    img.style.display = 'none';

    var ctx = canvas.getContext('2d');
    var controls = {};       /* what board-play.js is given to work with */
    var rubbedOut = false;   /* is some chalk still missing? */
    var picture = img;    /* what the chalk looks like now; board-play.js swaps in moving versions */
    var w = 0, h = 0, ready = false;
    var tool = null;      /* null | 'eraser' | 'chalk' — what is in hand now */
    var lastTool = 'eraser';   /* what you reached for last, for when you come back */
    var inDock = null;    /* which dock the pointer is inside right now */
    var last = null;
    var fadeTimer = null, fading = false, fadeFrom = 0;
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

    function layout() {
      var r = canvas.getBoundingClientRect();
      if (!r.width) return false;
      var dpr = window.devicePixelRatio || 1;
      w = r.width;
      /* height comes from the picture's own proportions — a canvas has no
         intrinsic size to inherit, so height:auto would leave it 150px tall */
      h = w * img.naturalHeight / img.naturalWidth;
      canvas.style.height = h + 'px';
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(picture, 0, 0, w, h);
      ready = true;
      return true;
    }

    /* --- the tool in hand --------------------------------------------- */

    function setTool(next) {
      if (tool === next) return;
      tool = next;
      if (next) lastTool = next;
      last = null;
      masthead.classList.toggle('tool-eraser', tool === 'eraser');
      masthead.classList.toggle('tool-chalk', tool === 'chalk');
      /* a tool in hand is a tool missing from the ledge */
      dockEraser.classList.toggle('tool-in-hand', tool === 'eraser');
      dockChalk.classList.toggle('tool-in-hand', tool === 'chalk');
    }

    function hits(el, e) {
      var r = el.getBoundingClientRect();
      return e.clientX >= r.left - DOCK_PAD && e.clientX <= r.right + DOCK_PAD &&
             e.clientY >= r.top - DOCK_PAD && e.clientY <= r.bottom + DOCK_PAD;
    }

    /* --- marking the board -------------------------------------------- */

    function stamp(x, y) {
      var k = trayScale();
      var sw = (tool === 'chalk' ? CHALK_W : ERASER_W) * k;
      var sh = (tool === 'chalk' ? CHALK_H : ERASER_H) * k;
      var dpr = canvas.width / w;     /* whole pixels, so patches meet without seams */
      var left = Math.round((x - sw / 2) * dpr) / dpr, top = Math.round((y - sh / 2) * dpr) / dpr;
      sw = Math.round(sw * dpr) / dpr;
      sh = Math.round(sh * dpr) / dpr;
      if (controls.onmark) controls.onmark(tool, left / w, top / h, sw / w, sh / h);
      if (tool === 'eraser') {
        stopFade();   /* still wiping — restart the clock */
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000';
        ctx.fillRect(left, top, sw, sh);
        ctx.globalCompositeOperation = 'source-over';
        scheduleFade();
      } else {
        /* chalk puts back the original picture, and only within this patch */
        ctx.save();
        ctx.beginPath();
        ctx.rect(left, top, sw, sh);
        ctx.clip();
        ctx.clearRect(left, top, sw, sh);
        ctx.drawImage(picture, 0, 0, w, h);
        ctx.restore();
      }
    }

    /* --- the chalk writing itself back in ------------------------------ */

    /* Two seconds after the last wipe, the tagline fades back: a cross-fade from the
       canvas as it was left to the full picture. */
    var before = document.createElement('canvas');
    function fadeStep(now) {
      if (!fading) return;
      var p = Math.min((now - fadeFrom) / FADE_MS, 1);
      ctx.clearRect(0, 0, w, h);
      if (p < 1) {
        ctx.globalAlpha = 1 - p;
        ctx.drawImage(before, 0, 0, w, h);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = p;
        ctx.drawImage(picture, 0, 0, w, h);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        requestAnimationFrame(fadeStep);
      } else {
        fading = false;
        rubbedOut = false;
        ctx.drawImage(picture, 0, 0, w, h);   /* land exactly */
      }
    }

    function stopFade() {
      fading = false;
      rubbedOut = false;
      clearTimeout(fadeTimer);
    }

    function scheduleFade() {
      stopFade();
      rubbedOut = true;
      fadeTimer = setTimeout(function () {
        if (reduceMotion && reduceMotion.matches) {
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(picture, 0, 0, w, h);   /* no animation if motion is unwelcome */
          rubbedOut = false;
          return;
        }
        before.width = canvas.width;
        before.height = canvas.height;
        before.getContext('2d').drawImage(canvas, 0, 0);
        fading = true;
        fadeFrom = performance.now();
        requestAnimationFrame(fadeStep);
      }, FADE_WAIT);
    }

    /* stamp along the path, so a quick flick leaves a continuous band */
    function sweep(x, y) {
      if (last) {
        var dx = x - last.x, dy = y - last.y;
        var steps = Math.ceil(Math.sqrt(dx * dx + dy * dy) / STEP);
        for (var i = 1; i < steps; i++) stamp(last.x + dx * i / steps, last.y + dy * i / steps);
      }
      stamp(x, y);
      last = { x: x, y: y };
    }

    /* --- pointer ------------------------------------------------------- */

    masthead.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || !ready) return;

      if (dragToUse) { if (tool) wipeTo(e); return; }

      /* the tray docks act on entry only, so resting on one doesn't flicker
         between picking the tool up and putting it down */
      var dock = hits(dockEraser, e) ? 'eraser' : (hits(dockChalk, e) ? 'chalk' : null);
      if (dock !== inDock) {
        inDock = dock;
        if (dock === 'eraser') setTool(tool === 'eraser' ? null : 'eraser');
        else if (dock === 'chalk') setTool(tool === 'chalk' ? null : 'chalk');
      }
      if (dock) { last = null; return; }
      wipeTo(e);
    });

    function wipeTo(e) {
      var r = canvas.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var over = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      if (!over) { last = null; return; }

      /* reaching the tagline with an empty hand picks up whatever you used last */
      if (!tool) setTool(lastTool);
      sweep(x, y);
    }

    /* Put a tool down on the ledge below wherever the pointer left the banner —
       you set it down where you stopped, not back in its original spot. The shift
       is measured in px, so divide by the tray's scale to get SVG units. */
    function dropAt(which, clientX) {
      var g = which === 'chalk' ? dockChalk : dockEraser;
      g.removeAttribute('transform');            /* measure from its home spot */
      var r = g.getBoundingClientRect();
      var board = masthead.getBoundingClientRect();
      var half = r.width / 2;
      var target = Math.min(Math.max(clientX, board.left + half), board.right - half);
      var dx = (target - (r.left + half)) / trayScale();
      g.setAttribute('transform', 'translate(' + dx.toFixed(1) + ' 0)');
    }

    /* Homepage only: a tool works while you drag it. Press on it to pick it up, drag
       it over the chalk, and let go to put it down on the ledge below. */
    var dragToUse = img.hasAttribute('data-drag-tools');
    if (dragToUse) {
      masthead.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch' || e.button !== 0 || !ready) return;
        if (e.target.closest('.pinned-photo, .topnav li')) return;   /* something is lying on top */
        /* chalk first: it is drawn in front when the two overlap */
        var pick = hits(dockChalk, e) ? 'chalk' : (hits(dockEraser, e) ? 'eraser' : null);
        if (!pick) return;
        setTool(pick);
        masthead.setPointerCapture(e.pointerId);   /* keep hold of it off the board */
        e.preventDefault();
      });
      var putDown = function (e) {
        if (!tool) return;
        dropAt(tool, e.clientX);
        setTool(null);
      };
      masthead.addEventListener('pointerup', putDown);
      masthead.addEventListener('pointercancel', putDown);
    }

    masthead.addEventListener('pointerleave', function (e) {
      if (dragToUse) return;
      inDock = null;
      if (tool) dropAt(tool, e.clientX);
      setTool(null);      /* out of your hand, down on the ledge */
    });

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 150);
    });

    if (!layout()) {
      /* layout still settling — try once more on the next frame */
      requestAnimationFrame(layout);
    }

    /* controls for board-play.js */
    controls = {
      canvas: canvas,
      src: img.src,
      holding: function () { return tool !== null; },
      rubbedOut: function () { return rubbedOut; },
      show: function (next) {
        stopFade();
        picture = next;
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(picture, 0, 0, w, h);
      },
      onmark: null     /* called with (tool, x, y, width, height) for each mark, as fractions of the picture */
    };
    document.dispatchEvent(new CustomEvent('chalkready', { detail: controls }));
  }

  function start() {
    var img = document.querySelector('img.chalk-tagline');
    if (!img || !window.PointerEvent || !document.createElement('canvas').getContext) return;
    if (img.complete && img.naturalWidth) init(img);
    else img.addEventListener('load', function () { init(img); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
