/* Homepage chalkboard: the three playful bits.

   1. THE LOOP. The brain and book travel clockwise along the arrows. At an arrow's
      head each one fades out and comes back at the tail of the other arrow. When the
      page opens they swap ends — each travels to the middle of the opposite arrow and
      stops. After that they move only while the pointer is over the tagline (anywhere
      inside the ring of arrows, or on the word above it), and stop where they are when
      it leaves. A tap does one full lap on a touch screen.

   2. DRAGGING. With a mouse or pen, the photo and the sticky notes can be picked up
      and put anywhere on the board. A plain click on a note still opens its page.
      Reloading the page puts everything back.

   3. COLORING IN. Drag the chalk over the brain, book or apple to shade it. The
      shading moves with the drawing; the eraser takes it off again.

   The first two are off while the eraser or chalk is in hand; chalk-eraser.js owns the canvas
   and hands over a small set of controls through its "chalkready" event. The loop is
   also off for people who ask for reduced motion. */
(function () {
  var masthead = document.querySelector('body.home .masthead');
  if (!masthead || !window.PointerEvent) return;

  /* ---- settings ---- */
  var SPEED = 0.42;        /* arrows travelled per second; bigger is faster */
  var SHADE = [255, 255, 255];   /* color of the shading, as red, green, blue */
  var FADE = 0.08;         /* how much of each arrow's end is spent fading */
  var OPENING = 1;         /* arrows travelled when the page opens; 1 is half the loop,
                              so each drawing ends on the middle of the opposite arrow */

  /* ---- the tagline picture's own geometry (chalktext_home_loop.png is 796 x 366) ---- */
  var W = 796, H = 366, PAD = 38;
  var R = 104, SWEEP = 151 * Math.PI / 180;               /* the arrows are circular arcs */
  var LEFT = { x: PAD + 108.5, y: 229 }, RIGHT = { x: PAD + 608.5, y: 229 };
  var TOP_WORD = [253, 0, 465, 105];                      /* "Bringing", above the ring */
  /* outlines used to rub out the arrow under each drawing, measured from its centre */
  var OUTLINE = {
    brain: [[38.5,-14],[40,-3],[34.5,5],[-14,34],[-23,32.5],[-36.5,23.5],[-39.5,19.5],[-41.5,-7],[-34.5,-19],[-18,-30.5],[-0.5,-33.5],[19,-30.5],[26.5,-27]],
    book: [[39.5,4],[39.5,16.5],[27.5,29],[-35.5,29],[-39,25],[-38.5,17.5],[-13.5,-17],[5.5,-29],[18.5,-27.5]]
  };

  var board = null;        /* controls from chalk-eraser.js, once it is ready */
  var layers = null;       /* words, arrows, brain, book */
  var hovering = false, inHand = function () { return board && board.holding(); };

  /* ================= 1. the loop ================= */

  /* u runs 0 to 1 up the left arrow, then 1 to 2 down the right one */
  function place(u) {
    u = ((u % 2) + 2) % 2;
    var onRight = u >= 1, along = onRight ? u - 1 : u;
    var a = SWEEP * (onRight ? 1 - along : along);        /* angle round from the bottom end */
    var end = Math.min(1, Math.min(along, 1 - along) / FADE);
    return {
      x: onRight ? RIGHT.x + R * Math.sin(a) : LEFT.x - R * Math.sin(a),
      y: LEFT.y + R * Math.cos(a),
      show: end * end * (3 - 2 * end)
    };
  }

  var picture = document.createElement('canvas'), arrows = document.createElement('canvas');
  picture.width = arrows.width = W * 2;
  picture.height = arrows.height = H * 2;
  var pc = picture.getContext('2d'), ac = arrows.getContext('2d');
  var phase = 0, speed = 0, running = false, lastTime = 0, lapEnd = null, waiting = null;
  var opening = false;     /* true only for the lap the page opens with */

  function spots() { return { brain: place(0.5 + phase), book: place(1.5 + phase) }; }

  function draw() {
    compose();
    board.show(picture);
  }

  /* put the picture together for the current moment of the lap */
  function compose() {
    var at = spots();
    ac.setTransform(1, 0, 0, 1, 0, 0);
    ac.globalCompositeOperation = 'source-over';
    ac.globalAlpha = 1;
    ac.clearRect(0, 0, W * 2, H * 2);
    ac.drawImage(layers.arrows, 0, 0);
    ac.globalCompositeOperation = 'destination-out';
    ac.lineJoin = 'round';
    ac.lineWidth = 18;                                    /* 9px of clear board all round */
    ['brain', 'book'].forEach(function (name) {
      var p = at[name], s = 0.55 + 0.45 * p.show;
      ac.setTransform(2 * s, 0, 0, 2 * s, 2 * p.x, 2 * p.y);
      ac.globalAlpha = p.show;
      ac.beginPath();
      OUTLINE[name].forEach(function (q, i) { ac[i ? 'lineTo' : 'moveTo'](q[0], q[1]); });
      ac.closePath();
      ac.fill();
      ac.stroke();
    });
    pc.globalAlpha = 1;
    pc.clearRect(0, 0, W * 2, H * 2);
    pc.drawImage(layers.words, 0, 0);
    pc.drawImage(arrows, 0, 0);
    ['brain', 'book'].forEach(function (name) {
      var p = at[name], size = 192 * (0.55 + 0.45 * p.show);
      pc.globalAlpha = p.show;
      if (shading[name].any) pc.drawImage(shading[name].look, 2 * p.x - size / 2, 2 * p.y - size / 2, size, size);
      pc.drawImage(layers[name], 2 * p.x - size / 2, 2 * p.y - size / 2, size, size);
    });
  }

  /* ================= 3. coloring in ================= */

  /* the insides of the drawings: the same curves they were drawn with. Each drawing's
     picture is 192px square; "zoom", "flip" and "mid" fit these curves to it
     (the brain is flipped to show the right hemisphere). */
  var INSIDE = {
    brain: { zoom: 0.8, flip: -1, mid: [114, 91], shapes: [
      'M78 112C62 114 46 112 34 104C20 98 13 84 17 70C18 56 26 44 38 38C46 26 62 17 78 18C92 10 112 9 126 14C142 12 160 18 171 28C187 34 200 47 205 62C215 72 218 88 211 100C208 110 200 116 190 117C176 120 164 120 154 124C140 134 118 140 98 138C82 138 68 130 68 120C68 115 72 112 78 112Z',
      'M160 122C156 134 162 148 176 152C192 156 208 148 210 134C211 126 206 118 198 115Z',
      'M138 132C140 146 142 159 148 173L167 171C163 162 160 152 159 140L160 122Z'] },
    book: { zoom: 0.96, flip: 1, mid: [94, 78], shapes: [
      'M98 43C86 31 62 37 64 63C66 87 84 100 98 93C112 100 130 87 132 63C134 37 110 31 98 43Z',
      'M103 33C110 20 124 19 132 23C127 35 113 39 103 33Z',
      'M78 88L48 88L20 112C13 118 13 130 20 136L150 136L174 111L174 88L118 88Z'] }
  };

  function square() {
    var c = document.createElement('canvas');
    c.width = c.height = 192;
    return c;
  }

  /* a patch of chalky, streaky shading to cut the colored areas out of */
  var grain = square();
  (function () {
    var g = grain.getContext('2d'), d = g.createImageData(192, 192), streak = [], i, x, y, a;
    for (i = 0; i < 400; i++) streak.push(Math.random());
    for (y = 0; y < 192; y++) for (x = 0; x < 192; x++) {
      a = 0.40 + 0.22 * (streak[(x + y) >> 1] - 0.5) + 0.34 * (Math.random() - 0.5);
      i = 4 * (y * 192 + x);
      d.data[i] = SHADE[0];
      d.data[i + 1] = SHADE[1];
      d.data[i + 2] = SHADE[2];
      d.data[i + 3] = 255 * Math.max(0.06, a);
    }
    g.putImageData(d, 0, 0);
  }());

  var shading = {};
  ['brain', 'book'].forEach(function (name) {
    shading[name] = {
      any: false,
      area: square(),        /* where it has been colored, as solid shapes */
      look: square(),        /* the same, as chalk */
      shapes: INSIDE[name].shapes.map(function (d) { return new Path2D(d); })
    };
  });

  /* a mark was made on the board: color in, or rub the color out, wherever it landed */
  function mark(tool, fx, fy, fw, fh) {
    if (!layers) return;
    var at = spots(), changed = false;
    ['brain', 'book'].forEach(function (name) {
      var p = at[name], s = 0.55 + 0.45 * p.show, z = INSIDE[name], sh = shading[name];
      /* from the tagline picture to this drawing's own 192px square */
      var x = (fx * W - p.x) * 2 / s + 96, y = (fy * H - p.y) * 2 / s + 96;
      var w = fw * W * 2 / s, h = fh * H * 2 / s;
      if (x > 192 || y > 192 || x + w < 0 || y + h < 0 || p.show < 0.5) return;
      if (tool === 'eraser' && !sh.any) return;
      var c = sh.area.getContext('2d');
      if (tool === 'eraser') c.clearRect(x, y, w, h);
      else sh.shapes.forEach(function (shape) {
        c.save();
        c.setTransform(z.zoom * z.flip, 0, 0, z.zoom, 96 - z.mid[0] * z.zoom * z.flip, 96 - z.mid[1] * z.zoom);
        c.clip(shape);
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.fillRect(x, y, w, h);
        c.restore();
      });
      sh.any = true;
      var l = sh.look.getContext('2d');
      l.globalCompositeOperation = 'source-over';
      l.clearRect(0, 0, 192, 192);
      l.drawImage(sh.area, 0, 0);
      l.globalCompositeOperation = 'source-in';
      l.drawImage(grain, 0, 0);
      changed = true;
    });
    if (changed) compose();
  }

  function frame(now) {
    if (inHand()) { running = false; speed = 0; return; }  /* freeze while erasing */
    var dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    if (hovering || lapEnd !== null) speed = Math.min(SPEED, speed + SPEED * 3 * dt);
    else speed = Math.max(partFaded() ? SPEED / 2 : 0, speed - SPEED * 5 * dt);  /* stop, but never half-faded */
    phase += speed * dt;
    if (lapEnd !== null && phase >= lapEnd) {
      phase = lapEnd;
      lapEnd = null;
      speed = 0;
      /* The opening lap ends in a full stop. Moving the mouse during those few
         seconds would otherwise have left `hovering` set, and the lap would run
         straight on into a hover — looking like it never stopped. Clearing it
         means only a fresh move over the tagline starts it again. */
      if (opening) {
        opening = false;
        hovering = false;
      }
    }
    if (!speed) { running = false; phase %= 2; draw(); return; }
    draw();
    requestAnimationFrame(frame);
  }

  function partFaded() { return spots().brain.show < 1; }   /* the book is always in step */

  function run() {
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (running || !board || !layers || calm || inHand()) return;
    if (board.rubbedOut()) {        /* let erased chalk stay erased until it fades back */
      clearTimeout(waiting);
      waiting = setTimeout(function () { if (hovering || partFaded()) run(); }, 250);
      return;
    }
    running = true;
    lastTime = performance.now();
    requestAnimationFrame(frame);
  }

  /* is this point over the tagline? */
  function onChalk(e) {
    if (!board) return false;
    var r = board.canvas.getBoundingClientRect(), edge = R + 42;   /* 42: half a drawing */
    var x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height;
    var w = TOP_WORD;
    if (x >= w[0] + PAD - 8 && x <= w[2] + PAD + 8 && y >= w[1] - 8 && y <= w[3]) return true;
    if (y < 90 || y > 356) return false;
    if (x < LEFT.x) return Math.hypot(x - LEFT.x, y - LEFT.y) < edge;
    if (x > RIGHT.x) return Math.hypot(x - RIGHT.x, y - RIGHT.y) < edge;
    return true;
  }

  /* ================= 2. dragging ================= */

  var SLOP = 5;            /* px the pointer must travel before a click counts as a drag */
  /* style.css stacks the photo's group at 2 and the menu at 3, so start above both */
  var pieces = [], drag = null, topmost = 3, justDragged = false, pressed = null;

  /* Each piece is picked up with its group: .board-id and .topnav each make their own
     stacking context, so raising a piece alone can never lift it past the other group. */
  masthead.querySelectorAll('.pinned-photo, .topnav li').forEach(function (el) {
    pieces.push({ el: el, group: el.closest('.board-id, .topnav'), x: 0, y: 0 });
  });

  function pieceOf(target) {
    if (!window.matchMedia('(min-width: 861px)').matches) return null;   /* phone layout: nothing to move */
    return pieces.filter(function (p) { return p.el.contains(target); })[0] || null;
  }

  function moveTo(p, x, y) {
    p.x = x;
    p.y = y;
    p.el.style.translate = x || y ? x + 'px ' + y + 'px' : '';
  }

  var lastPointer = '';
  masthead.addEventListener('pointerdown', function (e) {
    lastPointer = e.pointerType;
    justDragged = false;
    pressed = null;
    if (e.pointerType === 'touch' || e.button !== 0 || e.ctrlKey || inHand()) return;  /* touch must still scroll */
    var p = pieceOf(e.target);
    if (!p) return;
    var r = p.el.getBoundingClientRect(), b = masthead.getBoundingClientRect();
    drag = {
      piece: p, moving: false, startX: e.clientX, startY: e.clientY, x: p.x, y: p.y,
      /* how far it can go before it would leave the board */
      minX: b.left - r.left, maxX: b.right - r.right, minY: b.top - r.top, maxY: b.bottom - r.bottom
    };
    pressed = e.target.closest('a');
    p.group.style.zIndex = ++topmost;   /* the group first, then the piece inside it */
    p.el.style.zIndex = ++topmost;
    p.el.classList.add('lifted');   /* style.css peels a note up as soon as it is pressed */
  });

  masthead.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    if (drag) {
      var dx = e.clientX - drag.startX, dy = e.clientY - drag.startY;
      if (!drag.moving) {
        if (Math.hypot(dx, dy) < SLOP) return;
        drag.moving = true;
        hovering = false;
        masthead.classList.add('dragging');
        /* keep following the pointer off the board; not before now, or a plain click
           would go to the board instead of the link */
        masthead.setPointerCapture(e.pointerId);
      }
      moveTo(drag.piece, drag.x + Math.min(Math.max(dx, drag.minX), drag.maxX),
                         drag.y + Math.min(Math.max(dy, drag.minY), drag.maxY));
      return;
    }
    hovering = !inHand() && !pieceOf(e.target) && onChalk(e);
    if (hovering) run();
  });

  function drop() {
    if (drag) {
      justDragged = drag.moving;
      drag.piece.el.classList.remove('lifted');
    }
    if (!running && partFaded()) setTimeout(run, 0);   /* the eraser froze them mid-fade */
    drag = null;
    masthead.classList.remove('dragging');
  }
  window.addEventListener('pointerup', drop);
  window.addEventListener('pointercancel', drop);
  window.addEventListener('contextmenu', drop);
  masthead.addEventListener('pointerleave', function () { hovering = false; });

  /* letting go of a note must not open its page */
  masthead.addEventListener('click', function (e) {
    var link = pressed;
    pressed = null;
    if (link && !justDragged && !link.contains(e.target)) {
      /* pressed on the part of the note that peeled away from under the pointer */
      link.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, view: window, metaKey: e.metaKey, shiftKey: e.shiftKey
      }));
      return;
    }
    if (!justDragged) return;
    justDragged = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  /* the browser's own link and image dragging would get in the way */
  masthead.addEventListener('dragstart', function (e) { e.preventDefault(); });

  /* a tap on a touch screen runs one lap */
  masthead.addEventListener('click', function (e) {
    if (lastPointer === 'touch' && onChalk(e)) { if (!running) lapEnd = phase + 2; run(); }
  });

  /* the board is laid out afresh at a new size, so put everything back */
  var width = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === width) return;
    width = window.innerWidth;
    pieces.forEach(function (p) { moveTo(p, 0, 0); p.el.style.zIndex = p.group.style.zIndex = ''; });
    topmost = 3;
  });

  /* ================= start ================= */

  document.addEventListener('chalkready', function (e) {
    board = e.detail;
    board.onmark = mark;
    /* the layers sit in /chalk/, next to the tagline picture */
    var base = board.src.replace(/[^\/]*$/, 'chalk/'), names = ['words', 'arrows', 'brain', 'book'];
    var got = {}, left = names.length;
    names.forEach(function (n) {
      var im = new Image();
      im.onload = function () {
        got[n] = im;
        if (--left) return;
        layers = got;
        if (inHand() || board.rubbedOut()) return;
        draw();
        /* On arrival each drawing travels to the middle of the opposite arrow and
           stops there — half a turn, enough to show the loop and the fade at the
           arrowhead. After that it only runs on hover. run() sits this out for
           anyone who has asked for reduced motion. */
        opening = true;
        lapEnd = phase + OPENING;
        run();
      };
      im.src = base + n + '.png';
    });
  });
}());
