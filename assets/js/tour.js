// "Take me on the tour": the page scrolls itself, at the pace of what is on screen. Each phone clip gets as long as it
// runs, text gets reading time. The visitor scrolling, tapping or pressing a key hands the page straight back.
(function () {
  var root = document.documentElement, start = document.getElementById("tour-start"), pill = document.getElementById("tour"), label = pill.querySelector("span");
  if (!root.classList.contains("js") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  root.classList.add("can-tour");

  var path = [], clock = 0, length = 0, at = 0, last = 0, playing = false, touched = false, built = 0;
  var el = function (id) { return document.getElementById(id); };
  var chapters = [].slice.call(document.querySelectorAll(".chapter"));

  // The route: scroll positions with the seconds it takes to get there
  function build() {
    var vh = innerHeight, y0 = pageYOffset, end = root.scrollHeight - vh, stops = [[0, 0]], video = null;
    var box = function (e) { var r = e.getBoundingClientRect(); return { top: r.top + y0, h: r.height }; };
    var go = function (y, seconds) { stops.push([Math.min(Math.max(y, stops[stops.length - 1][0]), end), seconds, video]); video = null; };
    var inside = function (id, p, seconds) { var b = box(el(id)); go(b.top + p * (b.h - vh), seconds); };
    inside("opening", 1, 1.6);   // quick, so the tap visibly does something
    inside("say", 0, 1.6); inside("say", 0.58, 5); inside("say", 0.82, 1.8); inside("say", 1, 2.8);
    chapters.forEach(function (c) {
      var b = box(c), v = c.querySelector("video"), y = function (p) { return b.top + p * b.h - 0.75 * vh; };
      go(y(0.3), 2.4);
      video = v; go(y(0.78), Math.min(Math.max(v.duration || 9, 6), 20));   // the clip plays from its start
      go(y(0.98), 1.5);
    });
    inside("shoulder", 0, 1.4); inside("shoulder", 0.1, 1.2); inside("shoulder", 0.75, 5); inside("shoulder", 1, 4);
    [].slice.call(document.querySelectorAll(".spot")).forEach(function (s) { var b = box(s); go(b.top - (vh - b.h) / 2, 2); go(b.top - (vh - b.h) / 2 + 30, 7); });
    inside("moods", 0, 1.8); inside("moods", 0.75, 3.5); inside("moods", 1, 2.5);
    var sections = [].slice.call(document.querySelectorAll("#moods ~ section"));
    sections.forEach(function (s) {
      var b = box(s), words = s.classList.contains("closing") ? 8 : s.querySelector(".faq") ? 30 : s.innerText.split(/\s+/).length;
      go(b.top - (b.h < vh ? (vh - b.h) / 2 : 56), 1.8);
      go(b.top + Math.max(0, b.h - vh), Math.min(Math.max(words / 4.5, 3.5), 14));
    });
    path = []; length = 0;
    stops.forEach(function (s, i) { if (i) { path.push({ from: stops[i - 1][0], to: s[0], t: length, d: s[1], video: s[2] }); length += s[1]; } });
    built = root.scrollHeight + innerWidth;
  }

  function place(t) {
    for (var i = 0; i < path.length; i++) {
      var s = path[i];
      if (t < s.t + s.d) { var k = (t - s.t) / s.d; return { y: s.from + (s.to - s.from) * (!i ? k * (2 - k) : s.d < 2.5 ? k * k * (3 - 2 * k) : k), leg: s }; }
    }
    return { y: path[path.length - 1].to, leg: null };
  }
  function timeAt(y) {                              // where a visitor who scrolled on their own joins the route
    for (var i = 0; i < path.length; i++) { var s = path[i]; if (y <= s.to && s.to > s.from) return s.t + s.d * Math.max(0, (y - s.from) / (s.to - s.from)); }
    return length;
  }

  function show() {
    var done = clock >= length && !playing;
    pill.classList.toggle("playing", playing);
    label.textContent = playing ? "Pause" : touched && !done ? "Carry on" : "Scroll for me";
    pill.setAttribute("aria-label", playing ? "Pause the tour" : touched && !done ? "Carry on with the tour" : "Let the page scroll by itself");
    var y = pageYOffset, end = root.scrollHeight - innerHeight;
    pill.classList.toggle("out", !(playing || (y > innerHeight * 0.45 && y < end - innerHeight * 0.4)));
  }

  function play(fromTop) {
    chapters.forEach(function (c) { var v = c.querySelector("video"); if (v.preload === "none") v.preload = "auto"; });
    build();
    at = pageYOffset; clock = fromTop ? 0 : timeAt(at); if (clock >= length) clock = 0;
    playing = touched = true; last = 0; leg = null; show();
    requestAnimationFrame(step);
  }
  function pause() { if (playing) { playing = false; show(); } }

  var leg = null;
  function step(now) {
    if (!playing) return;
    var dt = last ? Math.min((now - last) / 1000, 0.1) : 0; last = now;
    if (built !== root.scrollHeight + innerWidth) { var y = at; build(); clock = timeAt(y); }
    clock += dt;
    var p = place(clock);
    if (p.leg !== leg) { leg = p.leg; if (leg && leg.video && clock - leg.t < 0.5) { try { leg.video.currentTime = 0; } catch (e) {} } }
    at += (p.y - at) * (1 - Math.exp(-dt * 7));     // rounds off the changes of speed
    scrollTo({ top: at, behavior: "instant" });
    pill.style.setProperty("--done", Math.min(clock / length, 1).toFixed(4));
    if (clock > length + 0.6) { pause(); return; }
    requestAnimationFrame(step);
  }

  // A clip's length is known only once it starts loading: plan the rest of the route again
  chapters.forEach(function (c) { c.querySelector("video").addEventListener("loadedmetadata", function () { built = 0; }); });
  start.addEventListener("click", function () { play(true); pill.focus({ preventScroll: true }); });
  pill.addEventListener("click", function () { playing ? pause() : play(false); });
  // Any sign that the visitor wants the wheel
  addEventListener("wheel", pause, { passive: true });
  addEventListener("touchmove", pause, { passive: true });
  addEventListener("pointerdown", function (e) { if (!pill.contains(e.target) && !start.contains(e.target)) pause(); });
  addEventListener("keydown", function (e) { if (e.target === pill && (e.key === " " || e.key === "Enter")) return; if (e.key !== "Shift" && e.key !== "Meta") pause(); });
  document.addEventListener("visibilitychange", function () { last = 0; });
  addEventListener("scroll", show, { passive: true });
  show();
})();
