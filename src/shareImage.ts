import { formatTime, radarPoint, radarScale, type Progress } from './progress';
import { TOPICS } from './topics';

const WIDTH = 1080;
const CREAM = '#fff6e3';
const GOLD = '#f4c55c';
const DISPLAY = "'Grandstander Variable', sans-serif";
const TEXT = "'Sofia Sans Semi Condensed Variable', sans-serif";

/** Megosztható kép az eredményről. A mezők szövege szándékosan nem kerül rá. */
export async function drawResult(progress: Progress, playerName: string): Promise<Blob> {
  const sample = 'Árvíztűrő tükörfúrógép 0123';
  await Promise.all([`700 60px ${DISPLAY}`, `600 40px ${TEXT}`].map(font => document.fonts.load(font, sample)));

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  // Az útvonallal együtt álló, 9:16-os kép lesz, a telefonos történetek mérete.
  const { path } = progress;
  const hasPath = path.length > 1;
  const HEIGHT = hasPath ? 1920 : 1350;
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
    if (Math.hypot(((i * 397) % WIDTH) - WIDTH / 2, ((i * 733) % HEIGHT) - 780) < 290) continue;
    if (hasPath && (i * 733) % HEIGHT > 1210 && (i * 733) % HEIGHT < 1690) continue;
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
  const cy = 780;
  const radius = 255;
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
    const top = cy + y + (middle ? (y < 0 ? -36 : 26) : 0);
    const room = middle ? 400 : cx - Math.abs(x) - 30;
    write(topic.name, cx + x, top, `600 36px ${TEXT}`, CREAM, room);
    write(`${topic.done}/${topic.total}`, cx + x, top + 38, `600 34px ${TEXT}`, '#f3d3c8', room);
  });
  ctx.textAlign = 'center';

  if (hasPath) {
    const left = 350;
    const right = WIDTH - 80;
    const top = 1235;
    const lane = 52;
    const x = (i: number) => left + (i / (path.length - 1)) * (right - left);
    const y = (topic: number) => top + (topic + 0.5) * lane;
    write(`Az útvonalam: ${path.length} pipa sorrendben`, cx, 1205, `700 40px ${DISPLAY}`);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 246, 227, 0.25)';
    ctx.textAlign = 'right';
    TOPICS.forEach((topic, i) => {
      ctx.beginPath();
      ctx.moveTo(left, y(i));
      ctx.lineTo(right, y(i));
      ctx.stroke();
      write(topic.name, left - 28, y(i) + 11, `600 34px ${TEXT}`, CREAM, left - 90);
    });
    ctx.beginPath();
    path.forEach((step, i) => ctx[i ? 'lineTo' : 'moveTo'](x(i), y(step.topic)));
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = path.length > 60 ? 3 : 5;
    ctx.stroke();
    ctx.fillStyle = GOLD;
    path.forEach((step, i) => {
      ctx.beginPath();
      ctx.arc(x(i), y(step.topic), path.length > 60 ? 5 : 9, 0, Math.PI * 2);
      ctx.fill();
    });
    const axis = top + TOPICS.length * lane + 34;
    ctx.textAlign = 'left';
    write(formatTime(path[0].at), left, axis, `600 30px ${TEXT}`, '#f3d3c8', 320);
    ctx.textAlign = 'right';
    write(formatTime(path[path.length - 1].at), right, axis, `600 30px ${TEXT}`, '#f3d3c8', 320);
    ctx.textAlign = 'center';
  }

  if (earned.length) {
    const shown = earned.slice(-4).map(badge => badge.name);
    const more = earned.length - shown.length;
    write(shown.join('  ·  ') + (more ? `  ·  +${more}` : ''), cx, HEIGHT - 130, `700 40px ${DISPLAY}`, GOLD);
  }
  write(location.host + location.pathname.replace(/\/$/, ''), cx, HEIGHT - 55, `600 36px ${TEXT}`, '#f3d3c8');

  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('A kép nem készült el.'))), 'image/png'),
  );
}
