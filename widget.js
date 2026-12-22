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
const upcomingOf = (ctx) => {
  const up = (ctx.state.next ?? []).filter((x) => x.net > ctx.now - HOUR || !exact(x)).sort((a, b) => a.net - b.net);
  const ship = [...(ctx.state.next ?? []), ...(ctx.state.past ?? [])].find((x) => /Starship/.test(x.rocket) && exact(x)
    && ctx.now >= x.net && ctx.now - x.net < endOf(x) * 1000 && !/Fail|Partial/.test(x.result ?? ""));
  if (!ship || up.some((x) => x.id !== ship.id && x.net > ctx.now && x.net - ctx.now < 2 * HOUR)) return up;
  return [{ ...ship, result: undefined, site: ship.site ?? "Starbase" }, ...up.filter((x) => x.id !== ship.id)];
};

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
// launches flown this year; the arc is the share of the year gone
const record = (ctx, size) => {
  const d = new Date(ctx.now), y = d.getFullYear(), start = new Date(y, 0, 1).getTime();
  const n = ctx.state.year?.y === y ? ctx.state.year.n : null;
  return gauge("Flown", n === null ? "–" : String(n), (ctx.now - start) / (new Date(y + 1, 0, 1).getTime() - start), size);
};

// planned seconds from liftoff; the steps follow the clock, not live telemetry
const eventsOf = (x) => /Starship/.test(x.rocket)
  ? [["Liftoff", 0], ["Max Q", 60], ["Sep", 150], ["Booster", 390], ["Ship", shipAt(x)]]
  : [["Startup", -600], ["Liftoff", 0], ["Max Q", 60], ["Stage sep", 150], ["Landing", 510]];
const track = (x, ctx, width) => {
  // before launch day nothing is lit; on launch day it follows the clock, stage by stage
  const events = eventsOf(x), names = events.map((e) => e[0]);
  if (x.result === "Success") return trackAt(names, names.length - 1, width);
  if (phaseOf(x, ctx) === null) return trackAt(names, -1, width);
  const s = FORCE ?? (ctx.now - x.net) / 1000;
  return trackAt(names, events.filter((e) => s >= e[1]).length - 1, width);
};

// inside 24 hours the live timer stands alone, so the name line says T− or T+
const label = (x, ctx) => x.result === undefined && exact(x) && x.net - ctx.now < DAY ? (x.net > ctx.now ? "T− " : "T+ ") + x.name : x.name;

const hud = (x, ctx, width, size) => VStack({ spacing: 4, width },
  HStack({ spacing: 8, width, height: size },
    record(ctx, size),
    Link(link(x), VStack({ spacing: 0, width: width - 2 * size - 16 },
      clock(x, ctx, 28),
      t(label(x, ctx), 15, "regular", GRAY))),
    /Starship/.test(x.rocket) && x.result === undefined && phaseOf(x, ctx) !== null && secsOf(x, ctx) >= 0 ? dial(pitchOf(x, secsOf(x, ctx)), size) : engines(x.rocket, size)),
  track(x, ctx, width));

const row = (x, ctx, height, isNext) => {
  const past = x.result !== undefined;
  return Link(link(x), HStack({ spacing: 8, height, maxWidth: "infinity" },
    t(x.name, 13, "bold", INK, LEFT),
    t(past ? x.result + " · " + whenText(x, ctx) : (isNext ? (x.net <= ctx.now ? "Now · " : "Next · ") : "") + whenText(x, ctx), 13, isNext ? "bold" : "regular", past && x.result === "Success" ? GRAY : INK, { width: 112, frameAlign: "trailing" })));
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
];
// Flight 16 flies for about 22.5 hours before the ship comes back; other ships about 65 minutes
const SHIP_AT = { "Starship 16": 22 * 3600 + 32 * 60 + 9 };
const shipAt = (x) => SHIP_AT[x.name] ?? 3900;
const phasesOf = (x) => [...PHASES, ...(/Starship/.test(x.rocket)
  ? [{ title: "Booster down", short: "Booster", from: 390 }, { title: "Ship landing", short: "Ship", from: shipAt(x) }]
  : [{ title: "Booster down", short: "Landing", from: 510 }])];
const endOf = (x) => /Starship/.test(x.rocket) ? shipAt(x) + 1800 : 3600;
const FORCE = null; // test hook: seconds from liftoff
const phaseOf = (x, ctx) => {
  const s = FORCE ?? (ctx.now - x.net) / 1000;
  if (!exact(x) || x.result !== undefined || s < -7200 || s > endOf(x)) return null;
  return phasesOf(x).reduce((k, p, i) => s >= p.from ? i : k, 0);
};
const watchOf = (x) => x.watch ?? link(x);
const watchBtn = (x, label) => Link(watchOf(x), label
  ? HStack({ width: 110, height: 32, clip: "capsule", border: { color: INK, width: 1 } }, t("Watch live", 13, "bold", INK, { minScale: 0.8, tracking: 0.6 }))
  : Icon("play", { font: 17, style: "fill", color: INK, width: 32, height: 32, clip: "capsule", border: { color: INK, width: 1 }, label: "Watch live" }));

const trackAt = (names, reached, width) => {
  const w = width / names.length;
  return ZStack({ align: "topLeading", width, height: 28 },
    Rectangle({ fill: HAIR, width: width - w, height: 1.5, offset: { x: w / 2, y: 4 } }),
    reached > 0 ? Rectangle({ fill: INK, width: w * reached, height: 1.5, offset: { x: w / 2, y: 4 } }) : null,
    HStack({ spacing: 0 }, names.map((name, i) => VStack({ spacing: 3, width: w },
      Circle({ width: 9, height: 9, fill: i <= reached ? INK : GROUND, border: { color: GRAY, width: 1 }, cornerRadius: 5 }),
      t(name, 13, i === reached ? "bold" : "regular", i === reached ? INK : GRAY, { tracking: 0 })))));
};

// ---------- in flight: an ESTIMATE from the published flight plan, not telemetry ----------
// continent outlines (Natural Earth, public domain), lon -180..180 and lat 75..-60 as 0..1
const LAND = [[["M",0.55,0.81],["L",0.523,0.523],["L",0.478,0.525],["L",0.465,0.503],["L",0.45,0.447],["L",0.452,0.393],["L",0.483,0.29],["L",0.475,0.283],["L",0.473,0.236],["L",0.494,0.232],["L",0.486,0.194],["L",0.494,0.193],["L",0.494,0.185],["L",0.497,0.188],["L",0.503,0.182],["L",0.504,0.179],["L",0.483,0.186],["L",0.491,0.156],["L",0.483,0.126],["L",0.492,0.12],["L",0.505,0.176],["L",0.523,0.156],["L",0.523,0.131],["L",0.534,0.138],["L",0.515,0.123],["L",0.513,0.095],["L",0.553,0.036],["L",0.578,0.026],["L",0.615,0.055],["L",0.596,0.064],["L",0.598,0.077],["L",0.602,0.08],["L",0.622,0.064],["L",0.621,0.045],["L",0.69,0.049],["L",0.684,0.029],["L",0.694,0.012],["L",0.703,0.02],["L",0.701,0.026],["L",0.702,0.043],["L",0.705,0.049],["L",0.701,0.063],["L",0.707,0.053],["L",0.707,0.014],["L",0.74,0.0],["L",0.853,0.008],["L",0.864,0.029],["L",0.895,0.006],["L",1.0,0.042],["L",0.998,0.096],["L",0.955,0.114],["L",0.936,0.18],["L",0.932,0.134],["L",0.954,0.101],["L",0.955,0.095],["L",0.878,0.148],["L",0.897,0.151],["L",0.903,0.192],["L",0.895,0.217],["L",0.905,0.236],["L",0.894,0.242],["L",0.89,0.297],["L",0.863,0.328],["L",0.859,0.309],["L",0.887,0.271],["L",0.893,0.172],["L",0.884,0.214],["L",0.855,0.262],["L",0.859,0.298],["L",0.851,0.303],["L",0.838,0.255],["L",0.828,0.269],["L",0.841,0.277],["L",0.832,0.296],["L",0.839,0.348],["L",0.805,0.423],["L",0.804,0.399],["L",0.795,0.41],["L",0.804,0.471],["L",0.792,0.494],["L",0.779,0.458],["L",0.776,0.482],["L",0.795,0.597],["L",0.822,0.62],["L",0.795,0.612],["L",0.781,0.578],["L",0.764,0.519],["L",0.782,0.538],["L",0.77,0.437],["L",0.761,0.438],["L",0.753,0.389],["L",0.724,0.44],["L",0.715,0.499],["L",0.701,0.4],["L",0.636,0.334],["L",0.645,0.375],["L",0.657,0.358],["L",0.667,0.391],["L",0.621,0.464],["L",0.643,0.477],["L",0.613,0.577],["L",0.614,0.665],["L",0.579,0.8],["Z"],["M",0.387,0.719],["L",0.314,0.894],["L",0.309,0.932],["L",0.319,0.966],["L",0.292,0.949],["L",0.304,0.702],["L",0.274,0.602],["L",0.281,0.493],["L",0.275,0.504],["L",0.256,0.46],["L",0.212,0.422],["L",0.182,0.323],["L",0.197,0.381],["L",0.194,0.388],["L",0.156,0.268],["L",0.153,0.198],["L",0.127,0.127],["L",0.078,0.109],["L",0.075,0.134],["L",0.042,0.154],["L",0.062,0.123],["L",0.034,0.111],["L",0.052,0.082],["L",0.033,0.071],["L",0.045,0.06],["L",0.036,0.048],["L",0.065,0.025],["L",0.176,0.043],["L",0.169,0.02],["L",0.149,0.024],["L",0.162,0.002],["L",0.21,0.01],["L",0.22,0.037],["L",0.208,0.046],["L",0.226,0.051],["L",0.232,0.027],["L",0.215,0.015],["L",0.23,0.007],["L",0.232,0.026],["L",0.23,0.0],["L",0.241,0.0],["L",0.257,0.055],["L",0.262,0.039],["L",0.251,0.012],["L",0.277,0.007],["L",0.329,0.059],["L",0.312,0.067],["L",0.321,0.085],["L",0.316,0.099],["L",0.281,0.079],["L",0.297,0.057],["L",0.274,0.041],["L",0.262,0.066],["L",0.278,0.085],["L",0.257,0.087],["L",0.26,0.071],["L",0.239,0.106],["L",0.278,0.174],["L",0.287,0.136],["L",0.283,0.092],["L",0.312,0.122],["L",0.321,0.106],["L",0.355,0.204],["L",0.335,0.205],["L",0.34,0.177],["L",0.329,0.194],["L",0.318,0.185],["L",0.31,0.194],["L",0.335,0.216],["L",0.295,0.257],["L",0.275,0.324],["L",0.277,0.371],["L",0.266,0.335],["L",0.239,0.338],["L",0.229,0.389],["L",0.238,0.419],["L",0.259,0.394],["L",0.255,0.436],["L",0.27,0.443],["L",0.273,0.487],["L",0.301,0.461],["L",0.331,0.473],["L",0.358,0.523],["L",0.36,0.554],["L",0.403,0.595],["Z"]],[["M",0.824,0.817],["L",0.817,0.715],["L",0.866,0.637],["L",0.88,0.642],["L",0.877,0.665],["L",0.889,0.684],["L",0.896,0.632],["L",0.927,0.77],["L",0.917,0.834],["L",0.899,0.845],["L",0.865,0.791],["Z"],["M",0.446,0.0],["L",0.438,0.038],["L",0.39,0.073],["L",0.376,0.113],["L",0.356,0.086],["L",0.349,0.058],["L",0.357,0.041],["L",0.336,0.0],["Z"],["M",0.862,0.562],["L",0.911,0.599],["L",0.919,0.635],["L",0.882,0.62],["L",0.883,0.597],["Z"],["M",0.824,0.502],["L",0.823,0.587],["L",0.805,0.579],["L",0.802,0.544],["Z"],["M",0.637,0.643],["L",0.632,0.742],["L",0.622,0.742],["L",0.623,0.674],["Z"],["M",0.962,0.9],["L",0.986,0.855],["L",0.979,0.809],["L",0.997,0.834],["L",0.974,0.897],["Z"],["M",0.835,0.417],["L",0.849,0.465],["L",0.849,0.516],["L",0.838,0.503],["L",0.838,0.466],["L",0.846,0.468],["L",0.833,0.457],["Z"],["M",0.029,0.067],["L",0.0,0.076],["L",0.0,0.042],["Z"],["M",0.432,0.071],["L",0.455,0.061],["L",0.463,0.073],["L",0.448,0.087],["Z"],["M",0.835,0.598],["L",0.833,0.55],["L",0.848,0.541],["L",0.835,0.556],["L",0.843,0.56],["L",0.843,0.596],["Z"]]];
// orbit of Flight 16: inclination 30.49 deg, period 89.59 min, over Starbase at liftoff
const DEORBIT = 77727;
const pointAt = (s) => {
  const rad = Math.PI / 180, inc = 30.49 * rad, u = (120.2 + 360 * Math.max(0, s - 270) / 5375.4) * rad;
  let lat = Math.asin(Math.sin(inc) * Math.sin(u)) / rad;
  let lon = 139.67 + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) / rad - 0.004256 * s;
  lon = ((lon + 540) % 360 + 360) % 360 - 180;
  // the last hour is steered to the tower: ease the estimate to Starbase
  const k = Math.min(1, Math.max(0, (s - DEORBIT) / (81129 - DEORBIT)));
  if (k > 0) { lat += (26 - 20.8) * k; lon += (-97.2 + 65.8) * k; }
  return { lat, lon };
};
const xy = ({ lat, lon }) => [(lon + 180) / 360, Math.min(1, Math.max(0, (75 - lat) / 135))];
const trackPath = (from, to) => {
  const d = [];
  let last = null;
  for (let t = from; t <= to; t += 150) {
    const [x, y] = xy(pointAt(Math.max(600, t)));
    d.push([last === null || Math.abs(x - last) > 0.5 ? "M" : "L", x, y]);
    last = x;
  }
  return d;
};
const worldMap = (s, width) => {
  const height = Math.round(width * 135 / 360), [x, y] = xy(pointAt(s));
  const line = (d, stroke, dash) => Path({ d, stroke, lineWidth: 1.5, ...(dash ? { dash } : {}), width, height });
  const spot = (size, o) => Circle({ width: size, height: size, offset: { x: x * width - size / 2, y: y * height - size / 2 }, ...o });
  return ZStack({ align: "topLeading", frameAlign: "topLeading", width, height, label: "Estimated ship position " + regionOf(pointAt(s)) },
    LAND.map((d) => Path({ d, fill: "#3f4046", width, height })),
    line(trackPath(s - 1800, s), "#FFFFFF"), line(trackPath(s, s + 3000), GRAY, [3, 3]),
    spot(22, { fill: "#000000", border: { color: INK, width: 1.5 }, cornerRadius: 11 }), spot(10, { fill: INK }));
};
const REGIONS = [["North America", 15, 70, -130, -60], ["South America", -55, 12, -82, -35], ["Europe", 36, 70, -10, 40], ["Africa", -35, 36, -17, 50],
  ["the Middle East", 12, 40, 35, 62], ["India", 7, 35, 68, 90], ["China", 22, 45, 90, 122], ["Australia", -39, -11, 113, 154]];
const regionOf = ({ lat, lon }) => {
  const land = REGIONS.find(([, a, b, c, d]) => lat >= a && lat <= b && lon >= c && lon <= d);
  if (land) return "over " + land[0];
  return "over the " + (lon > 30 && lon < 115 ? "Indian Ocean" : lon > -70 && lon <= 30 ? "Atlantic" : "Pacific");
};
const pitchOf = (x, s) => s >= shipAt(x) ? 90 : s >= shipAt(x) - 1800 ? 60 : s < 540 ? Math.round(90 - 90 * Math.max(0, s) / 540) : 0;
// our shaded Starship, turned by its attitude: nose up is 0 degrees of turn, level flight points right
const dial = (pitch, size) => {
  const h = Math.round(size * 0.86), w = Math.round(size * 0.46);
  return ZStack({ width: size, height: size, label: "Estimated ship attitude, nose " + pitch + " degrees up" },
    Circle({ width: size, height: size, fill: GROUND, border: { color: HAIR, width: 1.5 }, cornerRadius: size / 2 }),
    Path({ d: [["M", 0.06, 0.5], ["L", 0.94, 0.5]], stroke: GRAY, lineWidth: 1, dash: [2, 3], width: size, height: size }),
    ZStack({ width: w, height: h, rotation: 90 - pitch }, rocket("ss", "overview", w, h)));
};
const secsOf = (x, ctx) => FORCE ?? (ctx.now - x.net) / 1000;
const inOrbit = (x, ctx) => /Starship/.test(x.rocket) && x.result === undefined && exact(x) && secsOf(x, ctx) >= 600 && secsOf(x, ctx) < shipAt(x);
const orbitView = (ctx, root, next) => {
  const hero = next[0], f = ctx.family, s = secsOf(hero, ctx), down = s >= shipAt(hero) - 3600, us = ctx.units.system !== "metric";
  const head = down ? "Reentry" : "In orbit";
  const alt = down ? "Descending" : us ? "~170 mi" : "~275 km", speed = down ? "Slowing" : us ? "~16,400 mph" : "~26,400 km/h";
  const stat = (k, v, w) => VStack({ align: "leading", spacing: 2, width: w }, t(k, 13, "regular", GRAY), t(v, 15, "bold", INK, { tracking: 0 }));
  const buttons = [watchBtn(hero), round("list-checks", "schedule", "Schedule")];
  if (f === "small") return VStack({ ...root, spacing: 6 },
    HStack({ spacing: 8, width: 122 }, dial(pitchOf(hero, s), 56), VStack({ align: "leading", spacing: 2, width: 58 }, t(down ? "Reentry" : "Orbit", 13, "bold"), clock(hero, ctx, 13))),
    t("Est. " + alt, 13, "regular", GRAY, { tracking: 0 }),
    Spacer({ minLength: 0 }),
    HStack({ spacing: 8 }, buttons));
  if (f === "medium") return HStack({ ...root, align: "top", spacing: 8 },
    VStack({ align: "leading", spacing: 4, width: 194, height: 122 }, t(head + " · estimated", 13, "bold"), worldMap(s, 194), Spacer({ minLength: 0 }), t("Now " + regionOf(pointAt(s)), 13, "regular", INK, { tracking: 0 })),
    VStack({ align: "center", spacing: 8, width: 60 }, dial(pitchOf(hero, s), 56), clock(hero, ctx, 13)),
    VStack({ spacing: 8, width: 32 }, buttons));
  const width = ctx.width - 40;
  const others = [...next.slice(1), ...[...(ctx.state.past ?? [])].filter((x) => x.id !== hero.id).sort((a, b) => b.net - a.net)].slice(0, 4);
  return VStack({ ...root, align: "leading", spacing: 4 },
    HStack({ width, height: 44, spacing: 8 },
      VStack({ align: "leading", spacing: 4, ...LEFT }, clock(hero, ctx, 20), t(hero.name, 15, "regular", GRAY)),
      t(head, 20, "bold", INK, { width: 150, frameAlign: "trailing", tracking: 1.4 })),
    track(hero, ctx, width),
    worldMap(s, width),
    HStack({ spacing: 12, width }, dial(pitchOf(hero, s), 48), stat("Altitude", alt, 90), stat("Speed", speed, 124)),
    HStack({ spacing: 4, width }, t(regionOf(pointAt(s)), 13, "bold", INK, LEFT), t("Est.", 13, "regular", GRAY, { tracking: 0 }), Text({ date: ctx.now, style: "time" }, { font: 13, color: GRAY, lineLimit: 1 })),
    f === "extraLarge" ? VStack({ spacing: 0, width }, others.map((x) => row(x, ctx, 32))) : null,
    Spacer({ minLength: 0 }),
    HStack({ spacing: 8, width }, watchBtn(hero, true), ghost("Inspect", "inspect", 88), ghost("Schedule", "schedule", 88)));
};

// the vehicle of the launch, drawn as pieces: the whole stack, the upper part or the booster
// Starship on launch day: our shaded drawings, large, with the tower and its catch arms
const starshipScene = (ph, W, H, key) => {
  const ground = H - 8, S = H * 0.76, bw = Math.min(W * 0.17, S * 0.13), fw = bw / 0.44, cx = W * 0.4;
  const at = (x, y, node) => ZStack({ align: "topLeading", offset: { x, y } }, node);
  const R = (x, y, w, h, fill) => Rectangle({ fill, width: w, height: h, offset: { x, y } });
  const ship = (top, h) => at(cx - fw / 2, top, rocket("ss", "overview", fw, h));
  const boost = (top, h) => at(cx - fw / 2, top, rocket("sh", "overview", fw, h));
  const glow = (y, r) => Circle({ width: 2 * r, height: 2 * r, fill: { radial: ["#FFFFFF59", "#FFFFFF00"], radius: r }, offset: { x: cx - r, y: y - r } });
  const flame = (y, w, h) => [glow(y + h * 0.2, w * 1.5),
    Path({ d: [["M", 0.08, 0], ["L", 0.92, 0], ["Q", 0.8, 0.55, 0.5, 1], ["Q", 0.2, 0.55, 0.08, 0], ["Z"]], fill: { linear: ["#FFFFFF", "#FFFFFF00"], from: "top", to: "bottom" }, width: w, height: h, offset: { x: cx - w / 2, y } })];
  const tx = cx + bw * 1.9, tw = bw * 0.8, th = ground - H * 0.08;
  const zig = Array.from({ length: 11 }, (_, i) => [i ? "L" : "M", i % 2, i / 10]);
  const tower = [R(tx, ground - th, 1.5, th, GRAY), R(tx + tw, ground - th, 1.5, th, GRAY),
    Path({ d: zig, stroke: HAIR, lineWidth: 1.5, width: tw, height: th, offset: { x: tx, y: ground - th } })];
  const arms = (y) => [R(cx - bw * 0.95, y, tx - cx + bw * 0.95, 3, INK), R(cx - bw * 0.95, y - 4, 3, 7, INK)];
  const puffs = [-2.4, -1.3, 0.2].map((k, i) => Ellipse({ fill: "#8A8B9059", width: bw * (2 + i * 0.4), height: bw * 0.9, offset: { x: cx + k * bw, y: ground - bw * 0.8 } }));
  const hU = S * 0.42, hB = S - hU, stack = (top) => [ship(top, hU), boost(top + hU, hB)];
  const free = ground - S;
  let bits;
  if (ph <= 1) bits = [stack(free), ph === 1 ? puffs : null];
  else if (ph === 2) { const top = free * 0.5; bits = [flame(top + S - 2, bw * 1.5, ground - top - S + 2), stack(top), puffs]; }
  else if (ph === 3) bits = [flame(S - 2, bw * 1.3, ground - S), stack(0)];
  else if (ph === 4) bits = [flame(hU - 2, bw, H * 0.12), ship(0, hU), boost(hU + H * 0.16, hB * 0.8)];
  else if (ph === 5) { const h = hB; bits = [flame(hU * 0.8 - 2, bw * 0.8, H * 0.08), ship(0, hU * 0.8), boost(ground - h - 6, h), arms(ground - h + h * 0.1)]; }
  else { const h = H * 0.64, top = H * 0.14; bits = [flame(top + h - 2, bw * 1.3, ground - top - h + 2), ship(top, h), arms(top + h * 0.3)]; }
  return ZStack({ align: "topLeading", frameAlign: "topLeading", width: W, height: H, label: key + ", Starship" },
    R(0, ground, W, 1.5, HAIR), tower, bits);
};

const launchScene = (rocketName, ph, W, H) => {
  const starship = /Starship/.test(rocketName), key = [...PHASES, { title: "Booster down" }, { title: "Ship landing" }][ph].title;
  if (starship) return starshipScene(ph, W, H, key);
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
  else if (ph === 6) bits = [upper(ground - hU)];
  else { top = pad - rest; bits = [upper(top), Path({ d: [["M", 0.5, 0], ["L", 0.5, 1]], stroke: HAIR, lineWidth: 1, dash: [3, 4], width: 2, height: Math.max(4, ground - top - hU), offset: { x: cx - 1, y: top + hU } }), booster(ground - hB)]; }
  return ZStack({ align: "topLeading", frameAlign: "topLeading", width: W, height: H, label: key + ", " + rocketName }, base, bits);
};

const liveView = (ctx, root, next, ph) => {
  const hero = next[0], f = ctx.family, phases = phasesOf(hero), phase = phases[ph], time = (size) => clock(hero, ctx, size);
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
      t(ph < phases.length - 1 ? "Next · " + phases[ph + 1].title : hero.site, 13, "regular", GRAY, { tracking: 0 }),
      t(hero.name, 15, "regular", INK)),
    VStack({ spacing: 8, width: 32 }, watchBtn(hero), inspect(), round("list-checks", "schedule", "Schedule")));
  const width = ctx.width - 40, more = f === "extraLarge" ? next.slice(1, 4) : [];
  const body = ctx.height - 40 - 88 - 4 - (more.length ? more.length * 32 + 6 : 0);
  const stages = VStack({ align: "leading", spacing: 8, width: 104 }, phases.map((p, i) => HStack({ spacing: 8, ...LEFT },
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
  initialState: { next: [], past: [], year: null, vehicle: "ss", part: 0, list: false, inspect: false },
  refreshMinutes: 60,
  async load(ctx) {
    const get = async (kind) => {
      const r = await fetch(API + kind + "/?lsp__id=121&limit=12");
      if (!r.ok) throw new Error("HTTP " + r.status + " for launches: " + (await r.text()).slice(0, 200));
      return (await r.json()).results;
    };
    const y = new Date(ctx.now).getFullYear();
    const count = async () => {
      if (ctx.state.year?.y === y && ctx.now - ctx.state.year.at < 3 * HOUR) return;
      try {
        const r = await fetch(API + "previous/?lsp__id=121&net__gte=" + y + "-01-01&limit=1&mode=list");
        if (r.ok) { const n = (await r.json()).count; if (typeof n === "number") ctx.state.year = { y, n, at: ctx.now }; }
      } catch (e) { /* the last count stays */ }
    };
    const [next, past] = await Promise.all([get("upcoming"), get("previous"), count()]);
    const known = new Map([...(ctx.state.past ?? []), ...(ctx.state.next ?? [])].filter((x) => x.watch).map((x) => [x.id, x.watch]));
    // a launch that just lifted off can be in neither list for a while: keep it for 6 hours
    const ids = new Set([...next, ...past].map((r) => r.id));
    const gone = (ctx.state.next ?? []).filter((x) => !ids.has(x.id) && x.net <= ctx.now && ctx.now - x.net < 6 * HOUR);
    ctx.state.next = [...next.map(pick).map((x) => ({ ...x, watch: known.get(x.id) })), ...gone];
    const near = ctx.state.next.filter((x) => exact(x) && x.net - ctx.now < 3 * DAY && x.net > ctx.now - HOUR && !x.watch).slice(0, 2);
    await Promise.all(near.map(async (x) => {
      try {
        const r = await fetch(API + x.id + "/");
        if (!r.ok) return;
        const urls = ((await r.json()).vid_urls ?? []).filter((u) => /^https:\/\//.test(u.url ?? ""));
        const best = urls.find((u) => u.type?.name === "Official Webcast") ?? urls.sort((a, b) => a.priority - b.priority)[0];
        if (best) x.watch = best.url;
      } catch (e) { /* the schedule page stays the fallback */ }
    }));
    ctx.state.past = [...past.map((r) => ({ ...pick(r), site: undefined, orbit: undefined, watch: known.get(r.id), result: RESULT[r.status?.abbrev] ?? r.status?.abbrev ?? "Flown" })),
      ...gone.map((x) => ({ ...x, site: undefined, orbit: undefined, watch: undefined, result: "Flown" }))];
  },
  timeline(ctx) {
    const at = [];
    // stage steps only for the launch in the clock: two launches minutes apart would crowd the timeline
    const hero = upcomingOf(ctx)[0];
    for (const x of ctx.state.next ?? []) if (exact(x)) at.push(x.net - DAY, x.net + HOUR);
    if (hero && exact(hero)) at.push(...phasesOf(hero).map((p) => hero.net + p.from * 1000), hero.net + endOf(hero) * 1000);
    const soon = at.filter((a) => a > ctx.now && a < ctx.now + 2 * DAY);
    // while the ship is in orbit, move the estimate every 5 minutes (the next reload adds more)
    if (hero && /Starship/.test(hero.rocket) && hero.net < ctx.now) for (let i = 1; i <= 12; i++) soon.push(ctx.now + i * 5 * 60000);
    const d = new Date(ctx.now);
    for (let i = 1; i <= 2; i++) soon.push(new Date(d.getFullYear(), d.getMonth(), d.getDate() + i).getTime() + 1000);
    // iOS wants entries about 5 minutes apart, so Max Q and stage sep (1 to 3 min after liftoff) only show at a refresh
    const kept = [];
    for (const a of soon.sort((a, b) => a - b)) if (!kept.length || a - kept.at(-1) >= 5 * 60000) kept.push(a);
    return kept.slice(0, 40).map((a) => ({ at: a, state: {} }));
  },
  relevantNow(ctx) {
    return (ctx.state.next ?? []).some((x) => exact(x) && x.net - ctx.now < HOUR && ctx.now - x.net < HOUR / 2);
  },
  render(ctx) {
    const f = ctx.family;
    const root = { containerBackground: { linear: [GROUND, GROUND] }, color: INK, tint: INK, padding: 4, maxWidth: "infinity", maxHeight: "infinity" };
    const next = upcomingOf(ctx), past = [...(ctx.state.past ?? [])].filter((x) => !next.some((n) => n.id === x.id)).sort((a, b) => b.net - a.net), earlier = past.slice(0, 2).reverse(), all = [...next.slice(0, 5), ...earlier];
    const hero = next[0];
    if (!hero) return VStack(root, VStack({ spacing: 8, maxWidth: "infinity", maxHeight: "infinity" }, engines("Falcon 9", 40), t("No data yet", 13, "bold", GRAY)), f === "small" ? null : refresh());
    const ph = phaseOf(hero, ctx);
    if (!ctx.state.list) return ph !== null && !ctx.state.inspect ? inOrbit(hero, ctx) ? orbitView(ctx, root, next) : liveView(ctx, root, next, ph) : studioView(ctx, root, next, ph !== null);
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

    // the launch in the clock above stays in the list too, so the timeline has no gap
    const rest = [...earlier, ...next.slice(0, 5)];
    const top = hud(hero, ctx, width, 64);
    const pitch = 36;
    const list = ZStack({ align: "topTrailing" },
      List({ id: "large", spacing: 0 },
        Header({ height: 32, padding: { trailing: 80 } }, t("Schedule", 17, "bold", INK, { ...LEFT, tracking: 2 })),
        rest.map((x) => row(x, ctx, pitch, x === hero))),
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
