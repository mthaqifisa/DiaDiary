// Scroll drives everything here: the film frame, the spoken sentence, and the phone whose screens pour out of
// their Home buttons (the same genie maths as the app's Metal shader).
(function () {
  var root = document.documentElement;
  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var ease = function (a, b, v) { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };

  // The film, with sound, on request
  var cinema = $("cinema"), film = $("cinema-film");
  $("watch").addEventListener("click", function () { cinema.showModal(); film.currentTime = 0; film.play(); });
  $("cinema-close").addEventListener("click", function () { cinema.close(); });
  cinema.addEventListener("close", function () { film.pause(); });

  // Messages, watch and car clips run only while they can be seen
  var spots = [].slice.call(document.querySelectorAll(".spot video"));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) spots.forEach(function (v) { v.controls = true; });
  else {
    var seen = new IntersectionObserver(function (list) {
      list.forEach(function (e) { if (e.isIntersecting) { var p = e.target.play(); if (p) p.catch(function () {}); } else e.target.pause(); });
    }, { threshold: 0.35 });
    spots.forEach(function (v) { seen.observe(v); });
  }

  var narrow = matchMedia("(max-width: 860px)");  // words above the phone: they appear once they have passed it
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  var genie = reduce.matches ? null : makeGenie($("genie"));
  if (!genie) {                                   // reduced motion or no WebGL: plain page with the clips
    root.classList.remove("js");
    document.querySelectorAll(".chapter video").forEach(function (v) { v.controls = true; });
    $("hero-film").autoplay = false;
    if (reduce.matches) { $("hero-film").pause(); return; }
  }

  // Sentence → words
  var line = $("speak-line");
  line.innerHTML = line.textContent.split(" ").map(function (w) { return "<span>" + w + "</span>"; }).join(" ");
  var words = [].slice.call(line.children);
  var wave = $("speak-wave"), bars = [];
  for (var i = 0; i < 27; i++) { bars.push(wave.appendChild(document.createElement("i"))); }
  var card = $("speak-card");

  var chapters = [].slice.call(document.querySelectorAll(".chapter")).map(function (el, i) {
    var v = el.querySelector("video");
    return { el: el, copy: el.querySelector(".chapter-copy"), video: v, still: v.poster, index: i };
  });

  function through(el) {                          // 0 when the section's top reaches the top, 1 when its end does
    var r = el.getBoundingClientRect();
    return clamp(-r.top / Math.max(r.height - innerHeight, 1));
  }

  var opening = $("opening"), frame = opening.firstElementChild, speak = $("say"), moods = $("moods"), fan = $("fan");
  function onScreen(el) { var r = el.getBoundingClientRect(); return r.bottom > -50 && r.top < innerHeight + 50; }

  function tick() {
    requestAnimationFrame(tick);
    if (document.hidden) return;

    if (onScreen(opening)) frame.style.setProperty("--k", ease(0.15, 1, through(opening)).toFixed(4));

    if (onScreen(speak)) {
      var p = through(speak), said = clamp((p - 0.05) / 0.5) * words.length, away = ease(0.62, 0.8, p);
      words.forEach(function (w, i) { w.style.setProperty("--on", clamp(said - i).toFixed(3)); });
      var talking = p > 0.04 && p < 0.58 ? 1 : 0;
      bars.forEach(function (b, i) {
        var h = 0.06 + talking * 0.85 * Math.abs(Math.sin(p * 90 + i * 1.7) * Math.sin(p * 37 + i * 0.6)) * (1 - Math.abs(i - 13) / 15);
        b.style.setProperty("--h", h.toFixed(3));
      });
      line.style.opacity = 1 - clamp(away * 2.2);
      line.style.transform = "scale(" + (1 - away * 0.55) + ")";
      card.style.opacity = clamp(away * 2 - 0.8);
      card.style.transform = "scale(" + (0.7 + away * 0.3) + ") translateY(" + (1 - away) * 60 + "px)";
      wave.style.opacity = 1 - away;
    }

    if (onScreen(shoulder)) lift();
    if (onScreen(moods)) fan.style.setProperty("--open", ease(0.02, 0.75, through(moods)).toFixed(4));
    if (genie) phone();
  }

  // Lock Screen cards: they sit exactly where they are on the phone, then lift off and land beside the words
  var shoulder = $("shoulder"), lockPhone = $("shoulder-phone"), land = $("shoulder-land");
  var cards = [].slice.call($("shoulder-cards").children), places = [[1413, 288], [1727, 196], [1948, 288]];
  function lift() {
    var p = through(shoulder), pin = shoulder.firstElementChild.getBoundingClientRect(), f = lockPhone.getBoundingClientRect(), l = land.getBoundingClientRect();
    var s = f.width / 1206, big = narrow.matches ? f.width * 1.14 : Math.min(l.width, 1118 / 556 * 260), gap = 12, y = 0;
    lockPhone.style.setProperty("--gone", ease(0.08, 0.16, p).toFixed(3));
    cards.forEach(function (c, i) {
      var k = ease(0.14 + i * 0.1, 0.52 + i * 0.1, p), w0 = 1118 * s, x0 = f.left + 43 * s, y0 = f.top + places[i][0] * s;
      var h1 = places[i][1] * big / 1118, x1 = narrow.matches ? f.left + (f.width - big) / 2 : l.left, y1 = narrow.matches ? y0 - (2 - i) * 14 - 10 : l.top + y;
      y += h1 + gap;
      var w = w0 + (big - w0) * k, x = x0 + (x1 - x0) * k, top = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 40;
      c.style.width = big + "px";
      c.style.transform = "translate(" + (x - pin.left).toFixed(1) + "px," + (top - pin.top).toFixed(1) + "px) scale(" + (w / big).toFixed(4) + ")";
      c.style.setProperty("--up", k.toFixed(3));
      c.style.opacity = ease(0.05, 0.08, p);
    });
  }

  function phone() {
    var stage = $("stage");
    if (!onScreen(stage)) { chapters.forEach(function (c) { c.video.pause(); }); return; }
    var now = null;
    chapters.forEach(function (c) {
      var r = c.el.getBoundingClientRect();
      var p = (innerHeight * 0.75 - r.top) / r.height;    // starts pouring as its words arrive
      c.copy.style.setProperty("--seen", (ease(narrow.matches ? 0.29 : 0.06, narrow.matches ? 0.36 : 0.2, p) * (1 - ease(0.8, 0.94, p))).toFixed(3));
      if (p > 0 && p < 1) now = { c: c, p: p };
      else c.video.pause();
      if (p > -0.6 && c.video.preload === "none") c.video.preload = "auto";
    });
    if (!now) { genie.draw(null, 1, 0); return; }
    // Out of the button, stay a while, back into the button
    var pour = 1 - ease(0.05, 0.3, now.p) + ease(0.78, 0.98, now.p);
    var v = now.c.video;
    if (pour < 0.98 && v.paused) { var t = v.play(); if (t) t.catch(function () {}); }
    if (pour >= 0.98 && !v.paused) v.pause();
    genie.draw(v, clamp(pour), now.c.index, now.c.still);
  }
  requestAnimationFrame(tick);

  function makeGenie(canvas) {
    var gl = canvas.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return null;
    var vs = "attribute vec2 a;varying vec2 p;void main(){p=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
    // p and target are 0–1 across the phone screen; see Genie.metal in the app.
    var fs = "precision highp float;varying vec2 p;uniform sampler2D home,shot;uniform vec4 t;uniform float k,px;" +
      "void main(){vec3 base=texture2D(home,p).rgb;" +
      "float bend=smoothstep(0.,.55,k),lead=mix(0.,t.y,smoothstep(0.,.5,k)),pull=smoothstep(.18,1.,k);" +
      "float tail=mix(1.,t.y+t.w,pull*pull*.35+pull*.65),v=(p.y-lead)/max(tail-lead,.001);" +
      "float neck=1.-pow(smoothstep(0.,1.,clamp((p.y-t.y)/(1.-t.y),0.,1.)),2.4),q=bend*mix(neck,1.,smoothstep(.75,1.,k));" +
      "float l=mix(0.,t.x,q),r=mix(1.,t.x+t.z,q),w=max(r-l,.001),u=(p.x-l)/w;vec3 c=base;" +
      "if(k<.999&&v>=0.&&v<=1.){if(u>=0.&&u<=1.){float d=px/w*.3;" +
      "vec3 s=(texture2D(shot,vec2(u-1.5*d,v)).rgb+texture2D(shot,vec2(u-.5*d,v)).rgb+texture2D(shot,vec2(u+.5*d,v)).rgb+texture2D(shot,vec2(u+1.5*d,v)).rgb)*.25;" +
      "c=mix(base,s,1.-smoothstep(.86,1.,k));}else{float g=u<0.?l-p.x:p.x-r;" +
      "c=base*(1.-.22*exp(-g/.035)*smoothstep(0.,.15,k)*(1.-smoothstep(.85,1.,k)));}}" +
      "gl_FragColor=vec4(c,1.);}";
    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var a = gl.getAttribLocation(prog, "a");
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    var u = {};
    ["home", "shot", "t", "k", "px"].forEach(function (n) { u[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(u.home, 0);
    gl.uniform1i(u.shot, 1);

    function texture() {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([233, 238, 244]));
      return t;
    }
    function fill(t, source) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source); }
    function still(src) {
      var t = texture(), im = new Image();
      im.onload = function () { gl.activeTexture(gl.TEXTURE1); fill(t, im); };
      im.src = src;
      return t;
    }
    gl.activeTexture(gl.TEXTURE1);
    var home = still("assets/media/home.jpg"), moving = texture(), stills = {};

    return {
      draw: function (video, k, index, poster) {
        var dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
        if (!w) return;
        if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
        gl.activeTexture(gl.TEXTURE1);
        var shot = home;
        if (video) {
          if (video.readyState > 1 && !video.seeking) { fill(moving, video); shot = moving; }
          else shot = stills[poster] || (stills[poster] = still(poster));
        }
        gl.bindTexture(gl.TEXTURE_2D, shot);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, home);
        // A dot at the bottom of each section button on Home (440 × 956 pt screen)
        gl.uniform4f(u.t, (16 + index * 104.5 + 44.25) / 440, 302.7 / 956, 6 / 440, 4 / 956);
        gl.uniform1f(u.k, video ? k : 1);
        gl.uniform1f(u.px, 1 / w);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
    };
  }
})();
