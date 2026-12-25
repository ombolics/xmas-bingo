import { radarPoint, radarScale, type Progress } from './progress';
import type { Style, Theme } from './themes';
import { buildTree, starPoints, TREE } from './tree';

const WIDTH = 1080; // 9:16, a telefonos történetek mérete
const HEIGHT = 1920;
const CX = WIDTH / 2;
const DISPLAY = "'Grandstander Variable', sans-serif";
const TEXT = "'Sofia Sans Semi Condensed Variable', sans-serif";

type Point = [number, number];

function createPainter(ctx: CanvasRenderingContext2D, { theme, pattern }: Style) {
  const write = (text: string, x: number, y: number, font: string, color = theme.ink, maxWidth = WIDTH - 120) => {
    ctx.fillStyle = color;
    let size = Number(/(\d+)px/.exec(font)![1]);
    do ctx.font = font.replace(/\d+px/, `${size}px`);
    while (ctx.measureText(text).width > maxWidth && --size > 20);
    ctx.fillText(text, x, y);
  };

  /** Háttér mintával. A `quiet` sáv kimarad, mert a diagramokon a pontok adatnak látszanának. */
  const background = (quiet: Point) => {
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = theme.snow;
    if (pattern === 'csik') {
      // Halvány, átlós cukorkacsíkok.
      ctx.globalAlpha = 0.07;
      for (let x = -HEIGHT; x < WIDTH; x += 130) {
        ctx.beginPath();
        ctx.moveTo(x, HEIGHT);
        ctx.lineTo(x + HEIGHT, 0);
        ctx.lineTo(x + HEIGHT + 60, 0);
        ctx.lineTo(x + 60, HEIGHT);
        ctx.fill();
      }
    } else {
      for (let i = 0; i < 90; i++) {
        const x = (i * 397) % WIDTH;
        const y = (i * 733) % HEIGHT;
        if (y > quiet[0] && y < quiet[1]) continue;
        const size = 3 + (i % 4) * 2;
        ctx.globalAlpha = 0.12 + (i % 5) * 0.04;
        ctx.beginPath();
        if (pattern === 'csillag') starPoints(x, y, size * 2.2).forEach(point => ctx.lineTo(...point));
        else if (pattern === 'ho') ctx.arc(x, y, size, 0, Math.PI * 2);
        else {
          ctx.fillStyle = [theme.snow, theme.accent, theme.line][i % 3];
          ctx.globalAlpha = 0.4;
          ctx.ellipse(x, y, size * 1.7, size * 0.7, i, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
  };

  const radar = ({ topics }: Progress, cy: number, radius: number, font: number) => {
    const scale = radarScale(topics);
    const trace = (points: Point[]) => {
      ctx.beginPath();
      points.forEach(([x, y], i) => (i ? ctx.lineTo(CX + x, cy + y) : ctx.moveTo(CX + x, cy + y)));
      ctx.closePath();
    };
    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2;
    for (const step of [0.5, 1]) {
      trace(topics.map((_, i) => radarPoint(i, topics.length, radius * step)));
      ctx.stroke();
    }
    topics.forEach((_, i) => {
      const [x, y] = radarPoint(i, topics.length, radius);
      ctx.beginPath();
      ctx.moveTo(CX, cy);
      ctx.lineTo(CX + x, cy + y);
      ctx.stroke();
    });
    const values = topics.map((t, i) => radarPoint(i, topics.length, (t.done / (t.total || 1) / scale) * radius));
    trace(values);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke();
    topics.forEach((topic, i) => {
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(CX + values[i][0], cy + values[i][1], 11, 0, Math.PI * 2);
      ctx.fill();
      const [x, y] = radarPoint(i, topics.length, radius + 30);
      const middle = Math.abs(x) < 5;
      ctx.textAlign = middle ? 'center' : x > 0 ? 'left' : 'right';
      const top = cy + y + (middle ? (y < 0 ? -font : font * 0.7) : 0);
      const room = middle ? 400 : CX - Math.abs(x) - 30;
      write(topic.name, CX + x, top, `600 ${font}px ${TEXT}`, theme.ink, room);
      write(`${topic.done}/${topic.total}`, CX + x, top + font + 2, `600 ${font - 2}px ${TEXT}`, theme.muted, room);
    });
    ctx.textAlign = 'center';
  };

  const tree = (progress: Progress, top: number, sx: number, sy: number, size: number) => {
    const place = ([x, y]: Point): Point => [CX + (x - TREE.trunk) * sx, top + y * sy];
    const line = (from: Point, to: Point, color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(...place(from));
      ctx.lineTo(...place(to));
      ctx.stroke();
    };
    const star = (center: Point, radius: number) => {
      ctx.beginPath();
      starPoints(...place(center), radius).forEach(point => ctx.lineTo(...point));
      ctx.closePath();
    };
    const finish = (lit: boolean, width: number) => {
      ctx.fillStyle = lit ? theme.accent : theme.background;
      ctx.fill();
      ctx.strokeStyle = lit ? theme.accent : theme.line;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const { branches, nodes } = buildTree(progress);
    ctx.lineCap = 'round';
    line([TREE.trunk, TREE.starY], [TREE.trunk, TREE.height - 8], theme.line, 12);
    // Az égő ágak kerülnek felülre.
    for (const lit of [false, true]) {
      for (const node of nodes.filter(n => (n.text !== undefined) === lit)) {
        line(node.from, [node.x, node.y], lit ? theme.accent : theme.line, lit ? 6 : 4);
      }
    }
    for (const node of nodes) {
      const [x, y] = place([node.x, node.y]);
      if (node.milestone) star([node.x, node.y], size * 1.7);
      else {
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
      }
      finish(node.text !== undefined, 3);
      if (node.order) {
        const font = Math.round(size * 1.2);
        write(String(node.order), x, y + font * 0.36, `700 ${font}px ${TEXT}`, theme.onAccent, size * 1.9);
      }
    }
    star([TREE.trunk, TREE.starY], 38);
    finish(progress.marked === progress.total, 4);
    for (const branch of branches) {
      const [x, y] = place([branch.x, branch.y]);
      ctx.textAlign = branch.side < 0 ? 'right' : 'left';
      write(progress.topics[branch.topic].name, x, y - 5, `600 32px ${TEXT}`, theme.ink, 380);
    }
    ctx.textAlign = 'center';
  };

  const footer = () =>
    write(location.host + location.pathname.replace(/\/$/, ''), CX, HEIGHT - 32, `600 36px ${TEXT}`, theme.muted);

  return { write, background, radar, tree, footer };
}

type Painter = ReturnType<typeof createPainter>;

interface Design {
  id: string;
  label: string;
  draw: (paint: Painter, theme: Theme, progress: Progress, owner: string) => void;
}

const DESIGNS: Design[] = [
  {
    id: 'osszes',
    label: 'Minden egyben',
    draw({ write, background, radar, tree, footer }, theme, progress, owner) {
      background([400, 1790]);
      write(owner, CX, 110, `600 48px ${DISPLAY}`);
      write(progress.levelName, CX, 215, `800 92px ${DISPLAY}`, theme.accent);
      const earned = progress.badges.filter(badge => badge.earned);
      const stats: [string, string][] = [
        [`${progress.marked}/${progress.total}`, 'pipa'],
        [String(progress.bingos), 'bingó'],
        [`${earned.length}/${progress.badges.length}`, 'jelvény'],
      ];
      stats.forEach(([value, label], i) => {
        const x = CX + (i - 1) * 310;
        write(value, x, 335, `700 76px ${DISPLAY}`, theme.ink, 290);
        write(label, x, 382, `600 36px ${TEXT}`, theme.muted);
      });
      radar(progress, 700, 170, 36);
      tree(progress, 1003, 2.75, 2.1, 16);
      if (earned.length) {
        const shown = earned.slice(-4).map(badge => badge.name);
        const more = earned.length - shown.length;
        const text = shown.join('  ·  ') + (more ? `  ·  +${more}` : '');
        write(text, CX, HEIGHT - 95, `700 40px ${DISPLAY}`, theme.accent);
      }
      footer();
    },
  },
  {
    id: 'fa',
    label: 'Karácsonyfa',
    draw({ write, background, tree, footer }, theme, progress, owner) {
      background([310, 1720]);
      write(owner, CX, 110, `600 48px ${DISPLAY}`);
      write(`${progress.marked} dísz már ég`, CX, 220, `800 96px ${DISPLAY}`, theme.accent);
      write(`${progress.total} közül, a számok a sorrendet mutatják`, CX, 282, `600 38px ${TEXT}`, theme.muted);
      tree(progress, 330, 3.05, 3.65, 18);
      write(progress.levelName, CX, 1800, `700 60px ${DISPLAY}`);
      footer();
    },
  },
  {
    id: 'temak',
    label: 'Témák',
    draw({ write, background, radar, footer }, theme, progress, owner) {
      background([480, 1500]);
      const best = [...progress.topics].sort((a, b) => b.done / (b.total || 1) - a.done / (a.total || 1))[0];
      write(owner, CX, 110, `600 48px ${DISPLAY}`);
      write(best.done ? 'Nálunk ez ment a legjobban:' : 'Nálunk még csak most kezdődik', CX, 240, `600 50px ${TEXT}`);
      if (best.done) write(best.name, CX, 370, `800 120px ${DISPLAY}`, theme.accent);
      radar(progress, 960, 315, 42);
      if (best.done) {
        write(`${best.done}/${best.total}`, CX, 1640, `800 130px ${DISPLAY}`, theme.accent);
        write(`${best.name} témában kipipálva`, CX, 1710, `600 44px ${TEXT}`, theme.muted);
      }
      footer();
    },
  },
  {
    id: 'szamok',
    label: 'Számokban',
    draw({ write, background, footer }, theme, progress, owner) {
      background([HEIGHT, HEIGHT]);
      write(owner, CX, 110, `600 48px ${DISPLAY}`);
      write(String(progress.marked), CX, 620, `800 460px ${DISPLAY}`, theme.accent, 960);
      write(`pipa a ${progress.total} mezőből`, CX, 720, `600 60px ${TEXT}`);
      write(String(progress.bingos), CX - 240, 960, `800 170px ${DISPLAY}`, theme.accent, 400);
      write('bingó', CX - 240, 1025, `600 48px ${TEXT}`);
      const earned = progress.badges.filter(badge => badge.earned);
      write(String(earned.length), CX + 240, 960, `800 170px ${DISPLAY}`, theme.accent, 400);
      write('jelvény', CX + 240, 1025, `600 48px ${TEXT}`);
      write(progress.levelName, CX, 1210, `800 84px ${DISPLAY}`);
      const shown = earned.slice(-6);
      shown.forEach((badge, i) => {
        // Két oszlop; ha páratlan, az utolsó középre kerül.
        const alone = i === shown.length - 1 && i % 2 === 0;
        const x = alone ? CX : CX + (i % 2 ? 240 : -240);
        write(`★ ${badge.name}`, x, 1350 + Math.floor(i / 2) * 110, `700 46px ${DISPLAY}`, theme.accent, 450);
      });
      if (earned.length > shown.length) {
        write(`és még ${earned.length - shown.length} jelvény`, CX, 1680, `600 40px ${TEXT}`, theme.muted);
      }
      footer();
    },
  },
];

export const CARD_COUNT = DESIGNS.length;

export interface ShareCard {
  id: string;
  label: string;
  file: File;
}

/** Megosztható kártyák, mindegyik a saját stílusában. A mezők szövege szándékosan nem kerül rájuk. */
export async function drawCards(progress: Progress, playerName: string, styles: Style[]): Promise<ShareCard[]> {
  const sample = 'Árvíztűrő tükörfúrógép 0123';
  await Promise.all([`700 60px ${DISPLAY}`, `600 40px ${TEXT}`].map(font => document.fonts.load(font, sample)));
  const owner = playerName ? `${playerName} karácsonyi bingója` : 'Nagy karácsonyi bingó';

  const cards: ShareCard[] = [];
  for (const [i, { id, label, draw }] of DESIGNS.entries()) {
    const canvas = document.createElement('canvas');
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext('2d')!;
    draw(createPainter(ctx, styles[i]), styles[i].theme, progress, owner);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('A kép nem készült el.');
    cards.push({ id, label, file: new File([blob], `karacsonyi-bingo-${id}.png`, { type: 'image/png' }) });
  }
  return cards;
}
