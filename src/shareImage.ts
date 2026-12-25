import { radarPoint, radarScale, type Progress } from './progress';
import { buildTree, starPoints, TREE } from './tree';

const WIDTH = 1080; // 9:16, a telefonos történetek mérete
const HEIGHT = 1920;
const CREAM = '#fff6e3';
const GOLD = '#f4c55c';
const GREEN = '#4b9a7c';
const DISPLAY = "'Grandstander Variable', sans-serif";
const TEXT = "'Sofia Sans Semi Condensed Variable', sans-serif";

/** Megosztható kép az eredményről. A mezők szövege szándékosan nem kerül rá. */
export async function drawResult(progress: Progress, playerName: string): Promise<Blob> {
  const sample = 'Árvíztűrő tükörfúrógép 0123';
  await Promise.all([`700 60px ${DISPLAY}`, `600 40px ${TEXT}`].map(font => document.fonts.load(font, sample)));

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d')!;

  const write = (text: string, x: number, y: number, font: string, color = CREAM, maxWidth = WIDTH - 120) => {
    ctx.fillStyle = color;
    let size = Number(/(\d+)px/.exec(font)![1]);
    do ctx.font = font.replace(/\d+px/, `${size}px`);
    while (ctx.measureText(text).width > maxWidth && --size > 20);
    ctx.fillText(text, x, y);
  };

  ctx.fillStyle = '#5c1020';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Hó, állandó mintával. A diagramok környéke kimarad, mert ott a pelyhek adatpontnak látszanának.
  for (let i = 0; i < 90; i++) {
    if ((i * 733) % HEIGHT > 400 && (i * 733) % HEIGHT < 1790) continue;
    ctx.fillStyle = `rgba(255, 241, 224, ${0.08 + (i % 5) * 0.03})`;
    ctx.beginPath();
    ctx.arc((i * 397) % WIDTH, (i * 733) % HEIGHT, 3 + (i % 4) * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const cx = WIDTH / 2;
  write(playerName ? `${playerName} karácsonyi bingója` : 'Nagy karácsonyi bingó', cx, 110, `600 48px ${DISPLAY}`);
  write(progress.levelName, cx, 215, `800 92px ${DISPLAY}`, GOLD);

  const earned = progress.badges.filter(badge => badge.earned);
  const stats: [string, string][] = [
    [`${progress.marked}/${progress.total}`, 'pipa'],
    [String(progress.bingos), 'bingó'],
    [`${earned.length}/${progress.badges.length}`, 'jelvény'],
  ];
  stats.forEach(([value, label], i) => {
    const x = cx + (i - 1) * 310;
    write(value, x, 335, `700 76px ${DISPLAY}`, CREAM, 290);
    write(label, x, 382, `600 36px ${TEXT}`, '#f3d3c8');
  });

  // Radar
  const { topics } = progress;
  const cy = 700;
  const radius = 170;
  const scale = radarScale(topics);
  const trace = (points: [number, number][]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(cx + x, cy + y) : ctx.moveTo(cx + x, cy + y)));
    ctx.closePath();
  };
  ctx.strokeStyle = 'rgba(255, 246, 227, 0.3)';
  ctx.lineWidth = 2;
  for (const step of [0.5, 1]) {
    trace(topics.map((_, i) => radarPoint(i, topics.length, radius * step)));
    ctx.stroke();
  }
  topics.forEach((_, i) => {
    const [x, y] = radarPoint(i, topics.length, radius);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + x, cy + y);
    ctx.stroke();
  });
  const values = topics.map((t, i) => radarPoint(i, topics.length, (t.done / (t.total || 1) / scale) * radius));
  trace(values);
  ctx.fillStyle = 'rgba(244, 197, 92, 0.35)';
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  topics.forEach((topic, i) => {
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.arc(cx + values[i][0], cy + values[i][1], 11, 0, Math.PI * 2);
    ctx.fill();
    const [x, y] = radarPoint(i, topics.length, radius + 30);
    const middle = Math.abs(x) < 5;
    ctx.textAlign = middle ? 'center' : x > 0 ? 'left' : 'right';
    const labelTop = cy + y + (middle ? (y < 0 ? -36 : 26) : 0);
    const room = middle ? 400 : cx - Math.abs(x) - 30;
    write(topic.name, cx + x, labelTop, `600 36px ${TEXT}`, CREAM, room);
    write(`${topic.done}/${topic.total}`, cx + x, labelTop + 38, `600 34px ${TEXT}`, '#f3d3c8', room);
  });
  ctx.textAlign = 'center';

  // Karácsonyfa
  const sx = 2.75;
  const sy = 2.1;
  const left = cx - TREE.trunk * sx;
  const top = 1003;
  const place = ([x, y]: [number, number]): [number, number] => [left + x * sx, top + y * sy];
  const line = (from: [number, number], to: [number, number], color: string, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(...place(from));
    ctx.lineTo(...place(to));
    ctx.stroke();
  };
  const star = (center: [number, number], size: number) => {
    ctx.beginPath();
    starPoints(...place(center), size).forEach(point => ctx.lineTo(...point));
    ctx.closePath();
  };
  const { branches, nodes } = buildTree(progress);
  ctx.lineCap = 'round';
  line([TREE.trunk, TREE.starY], [TREE.trunk, TREE.height - 8], GREEN, 12);
  // Az égő ágak kerülnek felülre.
  for (const lit of [false, true]) {
    for (const node of nodes.filter(n => (n.text !== undefined) === lit)) {
      line(node.from, [node.x, node.y], lit ? GOLD : GREEN, lit ? 6 : 4);
    }
  }
  for (const node of nodes) {
    const [x, y] = place([node.x, node.y]);
    if (node.milestone) star([node.x, node.y], 27);
    else {
      ctx.beginPath();
      ctx.arc(x, y, 16, 0, Math.PI * 2);
    }
    ctx.fillStyle = node.text === undefined ? '#5c1020' : GOLD;
    ctx.fill();
    ctx.strokeStyle = node.text === undefined ? GREEN : GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (node.order) write(String(node.order), x, y + 7, `700 19px ${TEXT}`, '#3a1219', 30);
  }
  star([TREE.trunk, TREE.starY], 38);
  const complete = progress.marked === progress.total;
  ctx.fillStyle = complete ? GOLD : '#5c1020';
  ctx.fill();
  ctx.strokeStyle = complete ? GOLD : GREEN;
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const branch of branches) {
    const [x, y] = place([branch.x, branch.y]);
    ctx.textAlign = branch.side < 0 ? 'right' : 'left';
    write(topics[branch.topic].name, x, y - 5, `600 32px ${TEXT}`, CREAM, 380);
  }
  ctx.textAlign = 'center';

  if (earned.length) {
    const shown = earned.slice(-4).map(badge => badge.name);
    const more = earned.length - shown.length;
    write(shown.join('  ·  ') + (more ? `  ·  +${more}` : ''), cx, HEIGHT - 95, `700 40px ${DISPLAY}`, GOLD);
  }
  write(location.host + location.pathname.replace(/\/$/, ''), cx, HEIGHT - 32, `600 36px ${TEXT}`, '#f3d3c8');

  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('A kép nem készült el.'))), 'image/png'),
  );
}
