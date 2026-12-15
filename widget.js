// SpaceX Launches widget for the Claude iPhone app
// Author: Paulo Cassin (@pccassin) - https://github.com/pccassin/claude-widget-spacex
// Data: Launch Library 2 (ll.thespacedevs.com)
const API = "https://ll.thespacedevs.com/2.3.0/launches/";
const HOUR = 3600000, DAY = 86400000;
// SpaceX design system: black and white only, uppercase tracked condensed type, hairlines, ghost pills
const GROUND = "#000000", INK = "#FFFFFF", GRAY = "#F0F0FAB3", HAIR = "#3A3A3F";
const CAPS = { textCase: "uppercase", fontWidth: "condensed", tracking: 0.6 };

const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const dayOf = (when, zone) => {
  const p = {};
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(new Date(when))) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};

const shortName = (s) => {
  const flight = /Starship (Flight \d+)/.exec(s);
  if (flight) return "Starship " + flight[1].replace("Flight ", "");
  return s.replace(/\s*\(.*\)/, "").replace("Starlink Group", "Starlink").replace(/ Mission \d+$/, "").replace("SDA Tranche 1", "SDA").replace("CRS-2 ", "").replace(" Layer", "");
};
const siteOf = (s) => ["Canaveral", "Kennedy", "Vandenberg", "Starbase"].find((n) => s.includes(n)) ?? s.split(",")[0];
const pick = (r) => ({
  id: r.id,
  slug: r.slug,
  net: Date.parse(r.net),
  p: r.net_precision?.abbrev ?? "",
  status: r.status?.abbrev ?? "",
  name: shortName(r.mission?.name ?? r.name.split("|").pop().trim()),
  rocket: r.rocket?.configuration?.name ?? "Rocket",
  site: siteOf(r.pad?.location?.name ?? "Site to be named"),
  orbit: r.mission?.orbit?.abbrev ?? "",
});

const EXACT = ["SEC", "MIN", "HR"];
const exact = (x) => EXACT.includes(x.p);
const link = (x) => "https://spacelaunchnow.app/launch/" + x.slug + "/";

// the date of a launch, only as exact as the source gives it
const whenText = (x, ctx, withTime) => {
  const zone = exact(x) ? ctx.timeZone : "UTC";
  const say = (o) => formatOf(ctx.locale, { ...o, timeZone: zone }).format(x.net);
  if (exact(x)) return say({ month: "short", day: "numeric" }) + (withTime ? ", " + say({ hour: "numeric", minute: "2-digit", hour12: ctx.units.hours === 12 }) : "");
  if (x.p === "DAY") return say({ month: "short", day: "numeric" });
  if (x.p === "M") return say({ month: "long" });
  if (/^Q[1-4]$/.test(x.p)) return x.p + " " + say({ year: "numeric" });
  if (x.p === "Y") return say({ year: "numeric" });
  return "Date open";
};
const RESULT = { Success: "Success", Failure: "Failed", "Partial Failure": "Partial" };

const rule = () => Rectangle({ fill: HAIR, height: 1, maxWidth: "infinity" });
const t = (s, font, weight, color = INK, o = {}) => Text(s, { font, weight, color, lineLimit: 1, ...CAPS, ...o });
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const refresh = () => Button({ action: "refresh" }, Icon("arrow-clockwise", { font: 17, color: INK, width: 32, height: 32, clip: "capsule", border: { color: INK, width: 1 }, label: "Refresh" }));
const upcomingOf = (ctx) => (ctx.state.next ?? []).filter((x) => x.net > ctx.now - HOUR || !exact(x)).sort((a, b) => a.net - b.net);

// webcast-style parts: T-minus clock, engine cluster, arc gauges, flight track
const clock = (x, ctx, size, color = INK) => {
  const style = { font: size, weight: "bold", color, lineLimit: 1, ...CAPS, accentable: true };
  if (x.result !== undefined) return Text(x.result, { ...style, minScale: 0.7 });
  const left = x.net - ctx.now;
  if (exact(x) && left < DAY) return Text({ date: x.net, style: "timer" }, { ...style, monospacedDigit: true, minScale: 0.7, textAlign: "center" });
  if (exact(x) || x.p === "DAY") {
    const n = dayOf(x.net, ctx.timeZone) - dayOf(ctx.now, ctx.timeZone);
    return Text(n <= 0 ? "Today" : "T− " + n + (n === 1 ? " day" : " days"), { ...style, minScale: 0.7 });
  }
  return Text(whenText(x, ctx), { ...style, minScale: 0.7 });
};

// one dot for each first-stage engine: Falcon 9 has 9, Falcon Heavy 27, Super Heavy 33
const ring = (cx, cy, at, n, r) => Array.from({ length: n }, (_, i) => {
  const a = 2 * Math.PI * i / n, x = cx + at * Math.cos(a), y = cy + at * Math.sin(a);
  return [["M", x + r, y], ["A", x, y, r, 0, 360], ["Z"]];
}).flat();
const nine = (cx, cy, k) => [...ring(cx, cy, 0, 1, 0.095 * k), ...ring(cx, cy, 0.3 * k, 8, 0.095 * k)];
const engines = (rocket, size) => {
  const d = /Starship/.test(rocket) ? [...ring(0.5, 0.5, 0.075, 3, 0.042), ...ring(0.5, 0.5, 0.2, 10, 0.042), ...ring(0.5, 0.5, 0.33, 20, 0.042)]
    : /Heavy/.test(rocket) ? [...nine(0.22, 0.5, 0.36), ...nine(0.5, 0.5, 0.36), ...nine(0.78, 0.5, 0.36)]
    : /Falcon/.test(rocket) ? nine(0.5, 0.5, 0.95) : null;
  if (!d) return Icon("rocket-launch", { font: Math.round(size / 2), style: "fill", color: INK, width: size, height: size, label: "Rocket" });
  return ZStack({ width: size, height: size, label: rocket + " engines" },
    Path({ d: [["A", 0.5, 0.5, 0.48, 135, 405]], stroke: INK, lineWidth: 1.5, width: size, height: size }),
    Path({ d, fill: INK, width: size - 10, height: size - 10 }));
};

const gauge = (label, value, share, size) => ZStack({ width: size, height: size },
  Path({ d: [["A", 0.5, 0.5, 0.48, 135, 405]], stroke: HAIR, lineWidth: 1.5, width: size, height: size }),
  share > 0 ? Path({ d: [["A", 0.5, 0.5, 0.48, 135, 135 + 270 * share]], stroke: INK, lineWidth: 1.5, width: size, height: size }) : null,
  VStack({ spacing: 4 }, t(label, 13, "regular", GRAY, { tracking: 0 }), t(value, 13, "bold", INK, { tracking: 0 })));
const record = (ctx, size) => {
  const past = ctx.state.past ?? [], done = past.filter((x) => x.result === "Success").length;
  return gauge("Flown", past.length ? done + "/" + past.length : "–", past.length ? done / past.length : 0, size);
};

// the usual order of a launch; it follows the clock, not live telemetry
const EVENTS = ["Startup", "Liftoff", "Max Q", "Stage sep"];
const track = (x, ctx, width) => {
  const flown = x.result === "Success", up = exact(x) && x.net <= ctx.now && x.result === undefined;
  const reached = flown ? 3 : up ? 1 : -1, focus = flown ? 3 : 1, w = width / 4;
  return ZStack({ align: "topLeading", width, height: 28 },
    Rectangle({ fill: HAIR, width: width - w, height: 1.5, offset: { x: w / 2, y: 4 } }),
    reached > 0 ? Rectangle({ fill: INK, width: w * reached, height: 1.5, offset: { x: w / 2, y: 4 } }) : null,
    HStack({ spacing: 0 }, EVENTS.map((name, i) => VStack({ spacing: 3, width: w },
      Circle({ width: 9, height: 9, fill: i <= reached || i === focus ? INK : GROUND, border: { color: GRAY, width: 1 }, cornerRadius: 5 }),
      t(name, 13, i === focus ? "bold" : "regular", i === focus ? INK : GRAY, { tracking: 0 })))));
};

// inside 24 hours the live timer stands alone, so the name line says T− or T+
const label = (x, ctx) => x.result === undefined && exact(x) && x.net - ctx.now < DAY ? (x.net > ctx.now ? "T− " : "T+ ") + x.name : x.name;

const hud = (x, ctx, width, size) => VStack({ spacing: 4, width },
  HStack({ spacing: 8, width, height: size },
    record(ctx, size),
    Link(link(x), VStack({ spacing: 0, width: width - 2 * size - 16 },
      clock(x, ctx, 28),
      t(label(x, ctx), 15, "regular", GRAY))),
    engines(x.rocket, size)),
  track(x, ctx, width));

const row = (x, ctx, height) => {
  const past = x.result !== undefined;
  return Link(link(x), HStack({ spacing: 8, height, maxWidth: "infinity" },
    t(x.name, 13, "bold", INK, LEFT),
    t(past ? x.result + " · " + whenText(x, ctx) : whenText(x, ctx), 13, "regular", past && x.result === "Success" ? GRAY : INK, { width: 112, frameAlign: "trailing" })));
};

// ---------- studio view: a shaded rocket with labels, like the launch video ----------
const PARTS = {
  ss: [
    { key: "overview", title: "Starship", short: "Starship", fact: "52 m tall", rows: () => [["Height", "52 m"], ["Diameter", "9 m"], ["Raptor engines", "6"]], marks: [[0.5, 0.1, -1, "Nose"], [0.66, 0.6, 1, "Steel"]] },
    { key: "heat", title: "Heat shield", short: "Shield", fact: "18K tiles", rows: (c) => [["Tiles", "~18,000"], ["Coverage", "One side"], ["Peak", c ? "1,400 °C" : "2,600 °F"]], marks: [[0.5, 0.34, -1, "Tiles"], [0.6, 0.68, 1, "Windward"]] },
    { key: "flaps", title: "Flaps", short: "Flaps", fact: "4 flaps", rows: () => [["Count", "4"], ["Forward", "2"], ["Aft", "2"]], marks: [[0.22, 0.24, -1, "Forward"], [0.78, 0.24, 1, "Forward"], [0.13, 0.83, -1, "Aft"], [0.87, 0.83, 1, "Aft"]] },
    { key: "engines", title: "Engines", short: "Engines", fact: "6 Raptor", rows: () => [["Raptor", "6"], ["Sea level", "3"], ["Vacuum", "3"]], marks: [[0.5, 0.37, 1, "Sea level"], [0.24, 0.65, -1, "Vacuum"]] },
  ],
  sh: [
    { key: "overview", title: "Super Heavy", short: "Booster", fact: "71 m tall", rows: () => [["Height", "71 m"], ["Diameter", "9 m"], ["Raptor engines", "33"]], marks: [[0.5, 0.03, -1, "Hot ring"], [0.66, 0.6, 1, "Steel"]] },
    { key: "fins", title: "Grid fins", short: "Fins", fact: "4 fins", rows: () => [["Count", "4"], ["Role", "Steering"], ["Landing", "Tower catch"]], marks: [[0.21, 0.15, -1, "Grid fin"], [0.79, 0.15, 1, "Grid fin"]] },
    { key: "engines", title: "Engines", short: "Engines", fact: "33 Raptor", rows: () => [["Raptor", "33"], ["Inner", "13"], ["Outer", "20"]], marks: [[0.5, 0.5, -1, "Inner"], [0.9, 0.5, 1, "Outer"]] },
    { key: "hot", title: "Hot stage", short: "Hot ring", fact: "Vented ring", rows: () => [["Used by", "Starship"], ["Ship burn", "Early"], ["Ring", "Vented"]], marks: [[0.5, 0.03, -1, "Hot ring"], [0.66, 0.55, 1, "Booster"]] },
  ],
  f9: [
    { key: "overview", title: "Falcon 9", short: "Falcon 9", fact: "70 m tall", rows: () => [["Height", "70 m"], ["Diameter", "3.7 m"], ["Stages", "2"]], marks: [[0.45, 0.12, -1, "Fairing"], [0.55, 0.7, 1, "Booster"]] },
    { key: "fins", title: "Grid fins", short: "Fins", fact: "4 fins", rows: () => [["Count", "4"], ["On", "Booster"], ["Use", "Steering"]], marks: [[0.32, 0.4, -1, "Grid fin"], [0.68, 0.4, 1, "Grid fin"]] },
    { key: "fairing", title: "Fairing", short: "Fairing", fact: "13 m long", rows: () => [["Height", "13.1 m"], ["Width", "5.2 m"], ["Halves", "2"]], marks: [[0.5, 0.11, 1, "Fairing"]] },
    { key: "engines", title: "Engines", short: "Engines", fact: "9 Merlin", rows: () => [["Merlin", "9"], ["Ring", "8"], ["Center", "1"]], marks: [[0.5, 0.5, -1, "Center"]] },
  ],
};
const partOf = (ctx) => { const v = PARTS[ctx.state.vehicle] ? ctx.state.vehicle : "ss", list = PARTS[v], i = (ctx.state.part ?? 0) % list.length; return { v, part: list[i], after: list[(i + 1) % list.length] }; };

const steel = { linear: ["#2a2b2f", "#f2f3f5", "#77797f", "#b9bbc0", "#1b1c1f"], from: "leading", to: "trailing" };
const white = { linear: ["#6d6f75", "#ffffff", "#d7d8db", "#4a4b50"], from: "leading", to: "trailing" };
const tiles = { linear: ["#4a4b53", "#a6a8b2", "#6a6b74", "#383940"], from: "leading", to: "trailing" };
const carbon = { linear: ["#222327", "#56575d", "#191a1d"], from: "leading", to: "trailing" };

const rocket = (v, part, w, h) => {
  const shape = (d, fill) => Path({ d, fill, width: w, height: h });
  const poly = (pts, fill) => shape([...pts.map(([x, y], i) => [i ? "L" : "M", x, y]), ["Z"]], fill);
  const bar = (x, y, bw, bh, fill) => poly([[x, y], [x + bw, y], [x + bw, y + bh], [x, y + bh]], fill);
  if (part === "engines") {
    const d = Math.min(w, h), disc = (x, y, r, fill) => Circle({ width: 2 * r * d, height: 2 * r * d, fill, offset: { x: (x - r) * d, y: (y - r) * d } });
    const nozzle = (x, y, r) => [disc(x, y, r, { radial: ["#05050a", "#2a2b31", "#c9cbd1"], radius: r * d }), disc(x, y, r * 0.45, "#000000")];
    const ringAt = (n, rad, r) => Array.from({ length: n }, (_, i) => nozzle(0.5 + rad * Math.cos(i * 6.2832 / n - 1.571), 0.5 + rad * Math.sin(i * 6.2832 / n - 1.571), r));
    const at = v === "sh" ? [ringAt(3, 0.09, 0.05), ringAt(10, 0.22, 0.05), ringAt(20, 0.4, 0.04)]
      : v === "ss"
      ? [0, 1, 2].flatMap((i) => { const a = i * 2.094 - 1.571, b = a + 1.047; return [nozzle(0.5 + 0.13 * Math.cos(a), 0.5 + 0.13 * Math.sin(a), 0.085), nozzle(0.5 + 0.3 * Math.cos(b), 0.5 + 0.3 * Math.sin(b), 0.14)]; })
      : [nozzle(0.5, 0.5, 0.105), ...Array.from({ length: 8 }, (_, i) => nozzle(0.5 + 0.31 * Math.cos(i * 0.785), 0.5 + 0.31 * Math.sin(i * 0.785), 0.105))];
    return ZStack({ align: "topLeading", frameAlign: "topLeading", width: d, height: d, label: "Engines seen from below" }, disc(0.5, 0.5, 0.48, { radial: ["#34353b", "#0d0d10"], radius: 0.48 * d }), at);
  }
  if (v === "ss") {
    const dark = part === "heat", skin = dark ? tiles : steel;
    const body = [["M", 0.28, 1], ["L", 0.28, 0.33], ["C", 0.28, 0.18, 0.38, 0.04, 0.5, 0], ["C", 0.62, 0.04, 0.72, 0.18, 0.72, 0.33], ["L", 0.72, 1], ["Z"]];
    return ZStack({ width: w, height: h, label: dark ? "Starship, heat shield side" : "Starship" },
      poly([[0.32, 0.17], [0.13, 0.27], [0.15, 0.31], [0.3, 0.31]], dark ? tiles : carbon),
      poly([[0.68, 0.17], [0.87, 0.27], [0.85, 0.31], [0.7, 0.31]], dark ? tiles : carbon),
      poly([[0.29, 0.69], [0.04, 0.82], [0.04, 0.98], [0.29, 0.98]], dark ? tiles : carbon),
      poly([[0.71, 0.69], [0.96, 0.82], [0.96, 0.98], [0.71, 0.98]], dark ? tiles : carbon),
      shape(body, skin),
      dark ? null : [shape([["M", 0.38, 0.09], ["C", 0.42, 0.04, 0.46, 0.015, 0.5, 0], ["C", 0.54, 0.015, 0.58, 0.04, 0.62, 0.09], ["Z"]], carbon),
        [0.4, 0.52, 0.64, 0.76, 0.88].map((y) => bar(0.28, y, 0.44, 0.006, "#00000066")),
        bar(0.43, 0.33, 0.025, 0.55, "#00000055"), bar(0.55, 0.33, 0.025, 0.55, "#00000055")]);
  }
  if (v === "sh") return ZStack({ width: w, height: h, label: "Super Heavy booster" },
    bar(0.15, 0.1, 0.13, 0.07, "#9a9ca1"), bar(0.72, 0.1, 0.13, 0.07, "#9a9ca1"),
    bar(0.28, 0, 0.44, 1, steel),
    bar(0.28, 0, 0.44, 0.07, carbon), [0.3, 0.4, 0.5, 0.6].map((x) => bar(x, 0.018, 0.06, 0.03, "#d7d8db")),
    [0.2, 0.32, 0.44, 0.56, 0.68, 0.8].map((y) => bar(0.28, y, 0.44, 0.005, "#00000066")),
    bar(0.28, 0.95, 0.44, 0.05, carbon));
  return ZStack({ width: w, height: h, label: "Falcon 9" },
    shape([["M", 0.33, 0.22], ["L", 0.33, 0.1], ["C", 0.33, 0.04, 0.42, 0, 0.5, 0], ["C", 0.58, 0, 0.67, 0.04, 0.67, 0.1], ["L", 0.67, 0.22], ["L", 0.6, 0.25], ["L", 0.4, 0.25], ["Z"]], white),
    bar(0.4, 0.25, 0.2, 0.13, white), bar(0.4, 0.38, 0.2, 0.07, carbon), bar(0.4, 0.45, 0.2, 0.53, white),
    bar(0.26, 0.39, 0.13, 0.022, "#9a9ca1"), bar(0.61, 0.39, 0.13, 0.022, "#9a9ca1"),
    bar(0.4, 0.93, 0.2, 0.05, carbon),
    poly([[0.4, 0.82], [0.32, 0.99], [0.4, 0.97]], carbon), poly([[0.6, 0.82], [0.68, 0.99], [0.6, 0.97]], carbon));
};

// the ship in the middle of a box of W by H, with leader lines to the labels at both sides
const scene = (v, part, W, H, labels) => {
  const engines = part.key === "engines", rw = engines ? Math.min(H, labels ? W - 156 : W) : Math.min(W, H * 0.5), rh = engines ? rw : H, x0 = (W - rw) / 2, y0 = (H - rh) / 2;
  const at = (x, y, ...kids) => ZStack({ align: "topLeading", offset: { x, y } }, kids);
  const corner = (x, y, sx, sy) => [Rectangle({ fill: GRAY, width: 12, height: 1, offset: { x: x - (sx < 0 ? 12 : 0), y } }), Rectangle({ fill: GRAY, width: 1, height: 12, offset: { x, y: y - (sy < 0 ? 12 : 0) } })];
  return ZStack({ align: "topLeading", frameAlign: "topLeading", width: W, height: H },
    at(x0, y0, rocket(v, part.key, rw, rh)),
    labels ? [corner(0, 0, 1, 1), corner(W - 1, 0, -1, 1), corner(0, H - 1, 1, -1), corner(W - 1, H - 1, -1, -1)] : null,
    labels ? part.marks.map(([mx, my, side, title]) => {
      const x = x0 + mx * rw, y = Math.min(H - 14, Math.max(14, y0 + my * rh)), edge = side < 0 ? 74 : W - 74;
      return [Rectangle({ fill: GRAY, width: Math.max(1, Math.abs(x - edge)), height: 1, offset: { x: Math.min(x, edge), y } }),
        Circle({ width: 7, height: 7, fill: INK, offset: { x: x - 3.5, y: y - 3 } }),
        at(side < 0 ? 4 : W - 70, y - 8, t(title, 13, "bold", INK, { width: 66, frameAlign: side < 0 ? "leading" : "trailing", minScale: 0.8, tracking: 0 }))];
    }) : null);
};

const ghost = (label, action, width) => Button({ action }, HStack({ width, height: 32, clip: "capsule", border: { color: INK, width: 1 } }, t(label, 13, "bold", INK, { minScale: 0.8, tracking: 0.6 })));
const round = (icon, action, label) => Button({ action }, Icon(icon, { font: 17, color: INK, width: 32, height: 32, clip: "capsule", border: { color: INK, width: 1 }, label }));

const studioView = (ctx, root, next, liveOn) => {
  const { v, part, after } = partOf(ctx), f = ctx.family, celsius = ctx.units.temperature === "celsius";
  const flight = next.find((x) => /Starship/.test(x.rocket) === (v !== "f9") && (v !== "f9" || /Falcon 9/.test(x.rocket)));
  const time = (size) => flight ? clock(flight, ctx, size) : t("No date", size, "bold");
  const name = flight ? label(flight, ctx) : "Not scheduled";
  const rows = part.rows(celsius);
  const line = ([a, b], width, size = 13) => HStack({ spacing: 8, width }, t(a, size, "regular", GRAY, LEFT), t(b, size, "bold", INK, { tracking: 0 }));
  if (f === "small") return HStack({ ...root, align: "top", spacing: 6 },
    scene(v, part, 44, 122, false),
    VStack({ align: "leading", spacing: 8, width: 72, height: 122 },
      t(part.short, 15, "bold", INK, { minScale: 0.8 }),
      time(15),
      t(part.fact, 13, "regular", GRAY, { minScale: 0.8, tracking: 0 }),
      Spacer({ minLength: 0 }),
      HStack({ spacing: 8 }, round("arrow-right", "part", "Next view"), round("list-checks", "schedule", "Schedule"))));
  if (f === "medium") return HStack({ ...root, align: "top", spacing: 8 },
    scene(v, part, 72, 122, false),
    VStack({ align: "leading", spacing: 8, width: 180, height: 122 },
      t(part.title, 15, "bold"),
      time(17),
      Spacer({ minLength: 0 }),
      line(rows[0], 160, 15), line(rows[1], 160, 15)),
    VStack({ spacing: 8, width: 32 }, round("arrow-right", "part", "Next view"), round("arrows-clockwise", "vehicle", "Change rocket"), liveOn ? round("broadcast", "ship", "Live view") : round("list-checks", "schedule", "Schedule")));
  const width = ctx.width - 40, xl = f === "extraLarge", more = xl ? next.filter((x) => x !== flight).slice(0, 3) : [];
  const body = ctx.height - 40 - 170 - (more.length ? more.length * 32 + 6 : 0);
  return VStack({ ...root, align: "leading", spacing: 6 },
    HStack({ width, height: 44, spacing: 8 },
      VStack({ align: "leading", spacing: 6, ...LEFT }, time(17), t(name, 15, "regular", GRAY)),
      t(part.title, 20, "bold", INK, { width: 150, frameAlign: "trailing", minScale: 0.7, tracking: 1.4 })),
    scene(v, part, width, body, true),
    VStack({ spacing: 8, width, height: 70, margin: { bottom: 4 } }, rows.map((r) => line(r, width, 15))),
    more.length ? VStack({ spacing: 0, width }, more.map((x) => row(x, ctx, 32))) : null,
    HStack({ spacing: 8, width }, ghost(after.key === "overview" ? "Overview" : after.title, "part", 110), ghost({ ss: "Booster", sh: "Falcon 9", f9: "Starship" }[v], "vehicle", 88), liveOn ? ghost("Live", "ship", 88) : ghost("Schedule", "schedule", 88)));
};

// ---------- launch day: the drawing follows the usual order of a launch, by the clock ----------
const PHASES = [
  { title: "On the pad", short: "Pad", from: -7200, reached: -1 },
  { title: "Countdown", short: "T− 10", from: -600, reached: 0 },
  { title: "Liftoff", short: "Liftoff", from: 0, reached: 1 },
  { title: "Max Q", short: "Max Q", from: 60, reached: 2 },
  { title: "Stage sep", short: "Sep", from: 150, reached: 3 },
  { title: "In space", short: "Space", from: 480, reached: 3 },
];
const FORCE = null; // test hook: seconds from liftoff
const phaseOf = (x, ctx) => {
  const s = FORCE ?? (ctx.now - x.net) / 1000;
  if (!exact(x) || x.result !== undefined || s < -7200 || s > 3600) return null;
  return PHASES.reduce((k, p, i) => s >= p.from ? i : k, 0);
};
const watchOf = (x) => x.watch ?? link(x);
const watchBtn = (x, label) => Link(watchOf(x), label
  ? HStack({ width: 110, height: 32, clip: "capsule", border: { color: INK, width: 1 } }, t("Watch live", 13, "bold", INK, { minScale: 0.8, tracking: 0.6 }))
  : Icon("play", { font: 17, style: "fill", color: INK, width: 32, height: 32, clip: "capsule", border: { color: INK, width: 1 }, label: "Watch live" }));

const trackAt = (reached, focus, width) => {
  const w = width / 4;
  return ZStack({ align: "topLeading", width, height: 28 },
    Rectangle({ fill: HAIR, width: width - w, height: 1.5, offset: { x: w / 2, y: 4 } }),
    reached > 0 ? Rectangle({ fill: INK, width: w * reached, height: 1.5, offset: { x: w / 2, y: 4 } }) : null,
    HStack({ spacing: 0 }, EVENTS.map((name, i) => VStack({ spacing: 3, width: w },
      Circle({ width: 9, height: 9, fill: i <= reached || i === focus ? INK : GROUND, border: { color: GRAY, width: 1 }, cornerRadius: 5 }),
      t(name, 13, i === focus ? "bold" : "regular", i === focus ? INK : GRAY, { tracking: 0 })))));
};

// the vehicle of the launch, drawn as pieces: the whole stack, the upper part or the booster
const launchScene = (rocketName, ph, W, H) => {
  const starship = /Starship/.test(rocketName), key = PHASES[ph].title;
  const ground = H - 6, sh = Math.min(H * 0.6, 170), w = Math.max(starship ? 8 : 7, sh * (starship ? 0.1 : 0.085));
  const rest = ground - sh - 2, cx = W * 0.42, pad = ground - sh;
  const R = (x, y, rw, rh, fill) => Rectangle({ fill, width: rw, height: rh, offset: { x, y } });
  const shape = (d, x, y, pw, ph2, fill) => Path({ d, fill, width: pw, height: ph2, offset: { x, y } });
  const flame = (x, y, fw, fh) => shape([["M", 0, 0], ["L", 1, 0], ["L", 0.5, 1]], x - fw / 2, y, fw, fh, { linear: ["#FFFFFF", "#FFFFFF00"], from: "top", to: "bottom" });
  const hU = sh * (starship ? 0.42 : 0.33), hB = sh - hU;
  const upper = (top) => starship ? [
    shape([["M", 1, 0], ["L", 0, 1], ["L", 1, 1], ["Z"]], cx - w * 1.7, top + hU * 0.72, w * 1.2, hU * 0.28, carbon),
    shape([["M", 0, 0], ["L", 1, 1], ["L", 0, 1], ["Z"]], cx + w * 0.5, top + hU * 0.72, w * 1.2, hU * 0.28, carbon),
    shape([["M", 0, 1], ["L", 0, 0.5], ["C", 0, 0.2, 0.3, 0, 0.5, 0], ["C", 0.7, 0, 1, 0.2, 1, 0.5], ["L", 1, 1], ["Z"]], cx - w / 2, top, w, hU * 0.3, steel),
    R(cx - w / 2, top + hU * 0.3, w, hU * 0.7, steel)]
    : [shape([["M", 0, 1], ["L", 0, 0.5], ["C", 0, 0.2, 0.3, 0, 0.5, 0], ["C", 0.7, 0, 1, 0.2, 1, 0.5], ["L", 1, 1], ["Z"]], cx - w * 0.65, top, w * 1.3, hU * 0.36, white),
      R(cx - w / 2, top + hU * 0.36, w, hU * 0.64, white)];
  const booster = (top) => [
    R(cx - w / 2, top, w, hB, starship ? steel : white),
    R(cx - w / 2, top, w, starship ? 2 : hB * 0.08, carbon),
    R(cx - w * 0.9, top + hB * 0.1, w * 0.4, 3, "#9a9ca1"), R(cx + w * 0.5, top + hB * 0.1, w * 0.4, 3, "#9a9ca1"),
    R(cx - w / 2, top + hB - 3, w, 3, carbon)];
  const smoke = (n) => Array.from({ length: n }, (_, i) => Ellipse({ fill: "#4a4a50", width: w * (4 + i * 1.5), height: w * (1.1 + i * 0.3), offset: { x: cx - w * (2 + i * 0.75) + (i - 1) * w * 1.4, y: ground - w * (0.9 + i * 0.1) } }));
  const tower = [R(cx + w * 2.4, ground - sh * 1.04, 3, sh * 1.04, HAIR), R(cx + w * 0.6, ground - sh * 0.62, w * 1.8, 2, HAIR), R(cx + w * 0.6, ground - sh * 0.3, w * 1.8, 2, HAIR)];
  const base = [R(0, ground, W, 1, HAIR), tower];
  let top = pad, bits;
  if (ph <= 1) bits = [upper(pad), booster(pad + hU), ph === 1 ? [Circle({ width: 3, height: 3, fill: "#9a9ca1", offset: { x: cx - w * 1.3, y: pad + hU * 0.6 } }), Circle({ width: 3, height: 3, fill: "#9a9ca1", offset: { x: cx + w * 1.0, y: pad + hU * 0.9 } })] : null];
  else if (ph === 2) { top = ground - sh - 0.12 * rest * 1; top = pad - 0.12 * rest; bits = [upper(top), booster(top + hU), flame(cx, top + sh, w * 1.2, sh * 0.28), smoke(2)]; }
  else if (ph === 3) { top = pad - 0.5 * rest; bits = [upper(top), booster(top + hU), flame(cx, top + sh, w * 1.3, sh * 0.34), shape([["A", 0.5, 0.5, 0.48, 0, 360]], cx - w * 1.6, top + hU * 0.5, w * 3.2, w * 1.1, "#00000000"), Path({ d: [["A", 0.5, 0.5, 0.48, 0, 360]], stroke: GRAY, lineWidth: 1, width: w * 3.2, height: w * 1.1, offset: { x: cx - w * 1.6, y: top + hU * 0.5 } })]; }
  else if (ph === 4) { top = pad - 0.92 * rest; bits = [upper(top), flame(cx, top + hU, w, hU * 0.5), booster(top + hU + hU * 0.45)]; }
  else { top = pad - rest; bits = [upper(top), Path({ d: [["M", 0.5, 0], ["L", 0.5, 1]], stroke: HAIR, lineWidth: 1, dash: [3, 4], width: 2, height: Math.max(4, ground - top - hU), offset: { x: cx - 1, y: top + hU } }), booster(ground - hB)]; }
  return ZStack({ align: "topLeading", frameAlign: "topLeading", width: W, height: H, label: key + ", " + rocketName }, base, bits);
};

const liveView = (ctx, root, next, ph) => {
  const hero = next[0], f = ctx.family, phase = PHASES[ph], time = (size) => clock(hero, ctx, size);
  const inspect = (kind) => kind === "pill" ? ghost("Inspect", "inspect", 88) : round("rocket-launch", "inspect", "Inspect the rocket");
  if (f === "small") return HStack({ ...root, align: "top", spacing: 6 },
    launchScene(hero.rocket, ph, 44, 122),
    VStack({ align: "leading", spacing: 8, width: 72, height: 122 },
      t(phase.short, 15, "bold", INK, { minScale: 0.8 }),
      time(15),
      t(hero.name, 13, "regular", GRAY, { minScale: 0.8, tracking: 0 }),
      Spacer({ minLength: 0 }),
      HStack({ spacing: 8 }, watchBtn(hero), round("list-checks", "schedule", "Schedule"))));
  if (f === "medium") return HStack({ ...root, align: "top", spacing: 8 },
    launchScene(hero.rocket, ph, 72, 122),
    VStack({ align: "leading", spacing: 8, width: 180, height: 122 },
      t(phase.title, 15, "bold"),
      time(17),
      Spacer({ minLength: 0 }),
      t(ph < 5 ? "Next · " + PHASES[ph + 1].title : hero.site, 13, "regular", GRAY, { tracking: 0 }),
      t(hero.name, 15, "regular", INK)),
    VStack({ spacing: 8, width: 32 }, watchBtn(hero), inspect(), round("list-checks", "schedule", "Schedule")));
  const width = ctx.width - 40, more = f === "extraLarge" ? next.slice(1, 4) : [];
  const body = ctx.height - 40 - 88 - 4 - (more.length ? more.length * 32 + 6 : 0);
  const stages = VStack({ align: "leading", spacing: 8, width: 104 }, PHASES.map((p, i) => HStack({ spacing: 8, ...LEFT },
    Circle({ width: 9, height: 9, fill: i <= ph ? INK : GROUND, border: { color: GRAY, width: 1 }, cornerRadius: 5 }),
    t(p.title, 13, i === ph ? "bold" : "regular", i === ph ? INK : GRAY, { tracking: 0, minScale: 0.8 }))));
  return VStack({ ...root, align: "leading", spacing: 6 },
    HStack({ width, height: 44, spacing: 8 },
      VStack({ align: "leading", spacing: 6, ...LEFT }, time(17), t(hero.name, 15, "regular", GRAY)),
      t(phase.title, 20, "bold", INK, { width: 150, frameAlign: "trailing", minScale: 0.7, tracking: 1.4 })),
    HStack({ width, height: body, spacing: 8 }, launchScene(hero.rocket, ph, width - 112, body), stages),
    more.length ? VStack({ spacing: 0, width }, more.map((x) => row(x, ctx, 32))) : null,
    HStack({ spacing: 8, width }, watchBtn(hero, true), inspect("pill"), ghost("Schedule", "schedule", 88)));
};

widget = {
  layout: 2,
  initialState: { next: [], past: [], vehicle: "ss", part: 0, list: false, inspect: false },
  refreshMinutes: 60,
  async load(ctx) {
    const get = async (kind) => {
      const r = await fetch(API + kind + "/?lsp__id=121&limit=12");
      if (!r.ok) throw new Error("HTTP " + r.status + " for launches: " + (await r.text()).slice(0, 200));
      return (await r.json()).results;
    };
    const [next, past] = await Promise.all([get("upcoming"), get("previous")]);
    const known = new Map((ctx.state.next ?? []).map((x) => [x.id, x.watch]));
    ctx.state.next = next.map(pick).map((x) => ({ ...x, watch: known.get(x.id) }));
    const near = ctx.state.next.filter((x) => exact(x) && x.net - ctx.now < 3 * DAY && x.net > ctx.now - HOUR).slice(0, 2);
    await Promise.all(near.map(async (x) => {
      try {
        const r = await fetch(API + x.id + "/");
        if (!r.ok) return;
        const urls = ((await r.json()).vid_urls ?? []).filter((u) => /^https:\/\//.test(u.url ?? ""));
        const best = urls.find((u) => u.type?.name === "Official Webcast") ?? urls.sort((a, b) => a.priority - b.priority)[0];
        if (best) x.watch = best.url;
      } catch (e) { /* the schedule page stays the fallback */ }
    }));
    ctx.state.past = past.map((r) => ({ ...pick(r), result: RESULT[r.status?.abbrev] ?? r.status?.abbrev ?? "Flown" }));
  },
  timeline(ctx) {
    const at = [];
    for (const x of ctx.state.next ?? []) if (exact(x)) at.push(x.net - DAY, x.net + HOUR, ...PHASES.map((p) => x.net + p.from * 1000));
    const soon = at.filter((a) => a > ctx.now && a < ctx.now + 2 * DAY);
    const d = new Date(ctx.now);
    for (let i = 1; i <= 2; i++) soon.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime() + 1000);
    return soon.sort((a, b) => a - b).slice(0, 40).map((a) => ({ at: a, state: {} }));
  },
  relevantNow(ctx) {
    return (ctx.state.next ?? []).some((x) => exact(x) && x.net - ctx.now < HOUR && ctx.now - x.net < HOUR / 2);
  },
  render(ctx) {
    const f = ctx.family;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, color: INK, tint: INK, padding: 4, maxWidth: "infinity", maxHeight: "infinity" };
    const next = upcomingOf(ctx), past = [...(ctx.state.past ?? [])].sort((a, b) => b.net - a.net), earlier = past.slice(0, 2).reverse(), all = [...next.slice(0, 5), ...earlier];
    const hero = next[0];
    if (!hero) return VStack(root, VStack({ spacing: 8, maxWidth: "infinity", maxHeight: "infinity" }, engines("Falcon 9", 40), t("No data yet", 13, "bold", GRAY)), f === "small" ? null : refresh());
    const ph = phaseOf(hero, ctx);
    if (!ctx.state.list) return ph !== null && !ctx.state.inspect ? liveView(ctx, root, next, ph) : studioView(ctx, root, next, ph !== null);
    const title = (o = {}) => t("SpaceX", 15, "bold", INK, { ...LEFT, minScale: 0.87, tracking: 2, ...o });

    if (f === "small") {
      const slide = (x) => VStack({ align: "leading", spacing: 2, height: 86, ...LEFT },
        t(label(x, ctx), 13, "bold", INK, LEFT),
        clock(x, ctx, 28),
        HStack({ align: "bottom", spacing: 8, maxWidth: "infinity" },
          t(whenText(x, ctx), 13, "regular", GRAY, LEFT),
          engines(x.rocket, 32)));
      return VStack(root, List({ id: "small", spacing: 0 }, Header({ height: 36 }, HStack({ ...LEFT }, round("rocket-launch", "ship", "Rocket view"))), all.map(slide)));
    }

    const width = ctx.width - 40;
    if (f === "medium") {
      const two = (x) => Link(link(x), VStack({ align: "leading", spacing: 5, height: 45, ...LEFT },
        t(x.name, 13, "bold", INK),
        t((x.result !== undefined ? x.result + " · " + whenText(x, ctx) : whenText(x, ctx) + " · " + x.site), 13, "regular", GRAY)));
      return HStack({ ...root, align: "top", spacing: 12 },
        VStack({ align: "leading", spacing: 2, width: 112, height: 122 },
          HStack({ spacing: 8 }, engines(hero.rocket, 52), round("rocket-launch", "ship", "Rocket view")),
          Spacer({ minLength: 0 }),
          Link(link(hero), VStack({ align: "leading", spacing: 2, ...LEFT }, t(hero.rocket, 15, "regular", GRAY, { minScale: 0.87 }), clock(hero, ctx, 20)))),
        List({ id: "medium", spacing: 0 }, Header({ height: 32 }, title()), all.map(two)));
    }

    const rest = [...earlier, ...next.slice(1, 5)];
    const top = hud(hero, ctx, width, 64);
    const pitch = 36;
    const list = ZStack({ align: "topTrailing" },
      List({ id: "large", spacing: 0 },
        Header({ height: 32, padding: { trailing: 80 } }, t("Schedule", 17, "bold", INK, { ...LEFT, tracking: 2 })),
        rest.map((x) => row(x, ctx, pitch))),
      HStack({ spacing: 8 }, round("rocket-launch", "ship", "Rocket view"), refresh()));

    if (f === "large") return VStack({ ...root, spacing: 4 }, top, rule(), list);

    const sites = [...new Set(next.map((x) => x.site))].map((s) => ({ s, n: next.filter((x) => x.site === s).length })).sort((a, b) => b.n - a.n).slice(0, 3);
    const where = VStack({ align: "leading", spacing: 6, height: 84, maxWidth: "infinity" },
      t("Launch sites, next " + next.length, 15, "bold", INK, LEFT),
      sites.map(({ s, n }) => HStack({ spacing: 8, maxWidth: "infinity" },
        t(s, 13, "regular", GRAY, { width: 108, frameAlign: "leading" }),
        ZStack({ align: "leading", width: 150, height: 10 },
          Capsule({ fill: HAIR, width: 150, height: 2 }),
          Capsule({ fill: INK, width: Math.max(10, 150 * n / next.length), height: 4 })),
        t(String(n), 13, "bold", INK, { width: 28, frameAlign: "trailing" }))));
    return VStack({ ...root, spacing: 6 }, top, rule(), list, where);
  },
  actions: {
    part(ctx) { ctx.state.part = ((ctx.state.part ?? 0) + 1) % 4; },
    vehicle(ctx) { ctx.state.vehicle = { ss: "sh", sh: "f9", f9: "ss" }[ctx.state.vehicle] ?? "ss"; ctx.state.part = 0; },
    schedule(ctx) { ctx.state.list = true; },
    ship(ctx) { ctx.state.list = false; ctx.state.inspect = false; },
    inspect(ctx) { ctx.state.list = false; ctx.state.inspect = true; },
    async refresh(ctx) { await widget.load(ctx); },
  },
  leftOut: { small: ["refresh", "vehicle", "inspect"], medium: ["refresh"] },
};
