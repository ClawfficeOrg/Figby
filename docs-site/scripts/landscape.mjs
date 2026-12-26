// Draw a title screen as upper-half blocks in a truecolour terminal.
// The still and the replay use the same pixel grid.
import { writeFileSync } from "node:fs";
const W = 216,
  H = 78;
const save = (name, s) =>
  writeFileSync(new URL("../public/" + name, import.meta.url), s);
const rgb = (c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
const fade = (a, b, t) =>
  rgb(a)
    .map((v, i) =>
      Math.round(v + (rgb(b)[i] - v) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const colors = [
  [0, "11133c"],
  [16, "33378c"],
  [30, "7350b4"],
  [39, "d967ab"],
  [46, "ff957b"],
  [52, "ffc483"],
  [62, "7956bb"],
  [77, "1c3167"],
];
const gradient = (y) => {
  const i = colors.findIndex(([v]) => v >= y);
  if (i < 1) return colors[0][1];
  const [v, a] = colors[i - 1],
    [z, b] = colors[i];
  return fade(a, b, (y - v) / (z - v));
};
const glyphs = {
  F: [
    "1111111",
    "1111111",
    "1100000",
    "1111110",
    "1111110",
    "1100000",
    "1100000",
    "1100000",
    "1100000",
  ],
  I: [
    "11111",
    "11111",
    "01110",
    "01110",
    "01110",
    "01110",
    "01110",
    "11111",
    "11111",
  ],
  G: [
    "0111110",
    "1111111",
    "1100011",
    "1100000",
    "1101111",
    "1100111",
    "1100011",
    "1111111",
    "0111110",
  ],
  B: [
    "1111110",
    "1111111",
    "1100011",
    "1100011",
    "1111110",
    "1100011",
    "1100011",
    "1111111",
    "1111110",
  ],
  Y: [
    "1100011",
    "1100011",
    "1100011",
    "0110110",
    "0111110",
    "0011100",
    "0011100",
    "0011100",
    "0011100",
  ],
};
const type = [];
let left = 53;
for (const letter of "FIGBY") {
  const grid = glyphs[letter];
  grid.forEach((row, y) =>
    [...row].forEach((c, x) => {
      if (c === "1") type.push([left + x * 3, 17 + y * 3]);
    }),
  );
  left += grid[0].length * 3 + 3;
}
function draw(frame) {
  let seed = 987;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const p = Array.from({ length: H }, (_, y) => Array(W).fill(gradient(y)));
  function rect(x, y, w, h, c) {
    for (let i = Math.max(0, y); i < Math.min(y + h, H); i++)
      p[i].fill(c, Math.max(0, x), Math.max(0, Math.min(W, x + w)));
  }
  const pixel = (x, y, c) => rect(x, y, 1, 1, c);
  for (let n = 0; n < 149; n++) {
    const x = ~~(rng() * W),
      y = ~~(rng() * 40),
      f = (n + frame) % 16;
    pixel(
      x,
      y,
      fade(gradient(y), "fff7de", 0.25 + (0.7 * Math.abs(8 - f)) / 8),
    );
  }
  for (const [i, [x, y]] of [
    [19, 18],
    [45, 8],
    [66, 11],
    [124, 6],
    [168, 18],
    [200, 9],
    [36, 32],
    [148, 12],
    [211, 24],
  ].entries()) {
    const len = (i * 3 + frame) % 16 < 6 ? 2 : 1;
    rect(x - len, y, len * 2 + 1, 1, "a1bfff");
    rect(x, y - len, len * 2 + 1, 1, "b7dbff");
    pixel(x, y, "fffeef");
  }
  for (let n = 0; n < 2; n++) {
    let x = 52 + n * 135 - ((frame * 2) % 32),
      y = 3 + ~~(frame / 2);
    for (let j = 0; j < 15; j++)
      pixel(x + j, y - ~~(j / 3), fade("d1fbff", "39397d", j / 14));
  }
  for (let y = -10; y <= 10; y++) {
    if ([4, 7, 9].includes(y)) continue;
    const r = Math.round(Math.sqrt(110 - y * y));
    rect(
      181 - r,
      40 + y,
      2 * r + 1,
      1,
      fade("fffbd2", "ff9f6c", (y + 10) / 20),
    );
  }
  for (let i = 0; i < 77; i++) {
    const x = ~~(rng() * W),
      y = 26 + ~~(rng() * 22);
    if (x < 49 || x > 163)
      rect(
        x,
        y,
        2 + ~~(rng() * 16),
        1,
        fade(gradient(y), "ffacaf", rng() * 0.55),
      );
  }
  function ridge(points, base, light) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        [u, v] = points[i];
      for (let x = a; x < u; x++) {
        const y = ~~(b + ((v - b) * (x - a)) / (u - a) + rng() * 1.8);
        rect(x, y, 1, 55 - y, base);
        if (v > b) rect(x, y, 1, ~~(rng() * 4 + 1), light);
      }
    }
  }
  ridge(
    [
      [0, 34],
      [28, 23],
      [55, 48],
      [72, 35],
      [89, 52],
      [107, 43],
      [125, 52],
      [146, 33],
      [159, 41],
      [171, 35],
      [184, 49],
      [208, 30],
      [216, 34],
    ],
    "644998",
    "bf6bb0",
  );
  ridge(
    [
      [0, 42],
      [19, 30],
      [31, 39],
      [38, 33],
      [57, 47],
      [71, 43],
      [93, 53],
      [103, 51],
      [126, 54],
      [155, 43],
      [167, 51],
      [194, 42],
      [207, 34],
      [216, 38],
    ],
    "3c3880",
    "785099",
  );
  ridge(
    [
      [0, 38],
      [19, 41],
      [36, 49],
      [44, 46],
      [77, 54],
      [132, 55],
      [163, 48],
      [176, 52],
      [216, 39],
    ],
    "222951",
    "45458f",
  );
  for (let y = 55; y < H; y++) {
    rect(0, y, W, 1, fade("ea89a7", "314687", (y - 55) / 22));
    for (let i = 0; i < 26; i++) {
      let x = ~~(rng() * W);
      const r =
        (x +
          (i % 2 ? 1 : -1) *
            Math.round(Math.sin(((frame + i) * Math.PI) / 8) * 3) +
          W) %
        W;
      rect(
        r,
        y,
        1 + ~~(rng() * 10),
        1,
        fade(gradient(y), "ffbdab", rng() * 0.68),
      );
    }
  }
  function pine(x, y, h, c) {
    rect(x, y - h, 1, h + 1, c);
    for (let n = 1; n < h; n++) {
      const d = Math.floor(n * 0.185) + (n % 4 === 1 ? -1 : 0);
      if (d > 0) rect(x - d, y - h + n, d * 2 + 1, 1, c);
    }
  }
  for (const m of [1, -1])
    for (let i = 0; i < 85; i++) {
      const x = m === 1 ? i : W - 1 - i,
        y = 48 + Math.floor(0.23 * i + Math.sin(i / 8) * 1.3);
      rect(x, y, 1, 80 - y, "18214e");
      if (i % 2 === 0) pine(x, y, ~~(rng() * (12 - i / 8)) + 2, "18214e");
    }
  for (const m of [1, -1])
    for (let i = 0; i < 103; i++) {
      const x = m === 1 ? i : W - 1 - i,
        y = Math.floor(56 + 0.25 * i + Math.sin(i / 8) * 1.6 + rng() * 1.7);
      rect(x, y, 1, 80 - y, "0c142e");
      if (i % 4 === 0) pine(x, y, ~~(rng() * (18 - i / 6)) + 3, "0c142e");
    }
  for (const [x, h] of [
    [5, 46],
    [14, 36],
    [23, 23],
    [31, 33],
    [41, 15],
    [193, 35],
    [203, 48],
    [213, 34],
    [179, 24],
  ])
    pine(x, 66, h, "0c142e");
  for (const [dx, dy, w, c] of [
    [1, 4, 6, "101634"],
    [0, 2, 5, "102043"],
    [0, 0, 5, "101732"],
    [1, 4, 3, "298695"],
    [1, 2, 3, "50cec1"],
    [0, 0, 3, "ffffff"],
  ]) {
    for (const [x, y] of type)
      rect(
        x + dx - ~~((w - 3) / 2),
        y + dy - ~~((w - 3) / 2),
        w,
        w,
        c === "ffffff" ? fade("f6fff1", "94f6d4", (y - 17) / 27) : c,
      );
  }
  return p;
}
let poster = "",
  cast = [
    { version: 3, term: { cols: W, rows: H / 2 }, title: "Figby · Dusk" },
  ],
  prev = [];
for (let i = 0; i < 48; i++) {
  const rows = draw(i % 16);
  let output = i ? "" : "\x1b[?25l\x1b[2J";
  for (let y = 0; y < H; y += 2) {
    let last = "",
      end = -1;
    for (let x = 0; x < W; x++) {
      const a = rows[y][x],
        b = rows[y + 1][x],
        pair = a + b;
      if (prev.length && a === prev[y][x] && b === prev[y + 1][x]) continue;
      if (x !== end) output += "\x1b[" + (1 + y / 2) + ";" + (x + 1) + "H";
      if (pair !== last)
        output +=
          "\x1b[38;2;" + rgb(a).join(";") + ";48;2;" + rgb(b).join(";") + "m";
      output += "▀";
      last = pair;
      end = x + 1;
    }
  }
  if (!i) {
    rows.forEach((r, y) => {
      let x = 0;
      while (x < W) {
        let end = x + 1;
        while (r[end] === r[x]) end++;
        poster +=
          '<path fill="#' +
          r[x] +
          '" d="M' +
          x +
          " " +
          y +
          "h" +
          (end - x) +
          "v1H" +
          x +
          'z"/>';
        x = end;
      }
    });
    save(
      "dusk.svg",
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
        W +
        " " +
        H +
        '" shape-rendering="crispEdges">' +
        poster +
        "</svg>",
    );
  }
  cast.push([i ? 0.25 : 0, "o", output]);
  prev = rows;
}
cast.push([0.25, "o", "\x1b[0m"]);
save("dusk.cast", cast.map((row) => JSON.stringify(row)).join("\n") + "\n");
