import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as icons from 'simple-icons';
import sharp from 'sharp';
import subsetFont from 'subset-font';

const font = await readFile(new URL(import.meta.resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2')));
const themes = {
  dark: {
    bg: '#0c1624', tile: '#111f30', line: '#20344c', fg: '#eaf3ff', muted: '#9eb3cc', copy: '#d8dee4', accent: '#6bb5ff',
    heat: ['#14263b', '#164177', '#205faa', '#2b83de', '#6bb5ff'],
    portrait: ['#14263b', '#193955', '#20537d', '#2a71a8', '#4495d1', '#79bdf0', '#b5e1ff'],
    languages: ['#6bb5ff', '#68d4e4', '#b3a5ff', '#72c7a6', '#e3b467', '#8ba3bf'],
  },
  light: {
    bg: '#f3f8ff', tile: '#eaf2fe', line: '#d8e6f7', fg: '#132c48', muted: '#486383', copy: '#486383', accent: '#075bb3',
    heat: ['#e1ebf8', '#c4dcf8', '#90bdf0', '#438cdb', '#075bb3'],
    portrait: ['#e1ebf8', '#d2e5fc', '#a8cdf5', '#77b1eb', '#488fd7', '#246db8', '#125395'],
    languages: ['#0969da', '#087b95', '#6852ae', '#217d65', '#92600a', '#627c9b'],
  },
};

const letters = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10001', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '10101', '01010'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
};
const iconAliases = {
  SQL: 'postgresql', HTML: 'html5', SwiftUI: 'swift', 'Node.js': 'nodedotjs', 'Next.js': 'nextdotjs',
};
const brandIcons = new Map(Object.entries(icons).map(([key, value]) => [key.slice(2).toLowerCase(), value]));
const lineIcons = {
  Mail: '<rect x="2" y="4" width="20" height="16" rx="3"/><path d="m3 6 9 7 9-7"/>',
  Web: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>',
  Windows: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M12 3v18M3 12h18"/>',
  'VS Code': '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m9 9-3 3 3 3m6-6 3 3-3 3"/>',
};

function escape(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

function square(x, y, size, fill, animation = '', delay = 0) {
  const motion = animation ? ` class="${animation}" style="--i:${delay}"` : '';
  return `<rect x="${x}" y="${y}" width="${size}" height="${size}" rx="${size < 10 ? 1 : 3}" fill="${fill}"${motion}/>`;
}

function label(value, x, y, size = 22, fill = 'fg', anchor = 'start') {
  const fillValue = fill.startsWith('#') || fill.startsWith('var(')
    ? fill
    : `var(--${fill})`;
  return `<text x="${x}" y="${y}" font-size="${size}" fill="${fillValue}" text-anchor="${anchor}">${escape(value)}</text>`;
}

function wrap(value, width, size) {
  const max = Math.floor(width / (size * .63));
  const lines = [];
  let line = '';
  for (const word of value.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length > max) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  return [...lines, line];
}

function paragraph(value, x, y, width, size, fill = 'fg') {
  const lines = wrap(value, width, size);
  return {
    svg: lines.map((line, index) => label(line, x, y + index * (size + 8), size, fill)).join(''),
    nextY: y + lines.length * (size + 8),
  };
}

function heading(name, command = '') {
  const offset = 56 + Math.ceil(name.length * 22 * .65) + 18;
  return square(38, 35, 10, 'var(--accent)') + label(name, 57, 46, 22)
    + (command ? label(command, offset, 46, 17, 'muted') : '');
}

function icon(name, x, y, size, theme) {
  const mark = brandIcons.get(iconAliases[name] ?? name.toLowerCase().replaceAll(/[^a-z0-9]/g, ''));
  let body;
  if (lineIcons[name]) {
    body = `<g fill="none" stroke="var(--accent)" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${lineIcons[name]}</g>`;
  } else if (mark?.path) {
    const rgb = mark.hex.match(/../g).map((value) => parseInt(value, 16));
    const luminance = .299 * rgb[0] + .587 * rgb[1] + .114 * rgb[2];
    const color = (theme === 'dark' && luminance < 105) || (theme === 'light' && luminance > 175)
      ? 'var(--accent)' : `#${mark.hex}`;
    body = `<path d="${mark.path}" fill="${color}"/>`;
  } else {
    return label(name === 'iOS' ? 'iOS' : name.split(' ').map((word) => word[0]).join('').slice(0, 3), x + size / 2, y + size * .72, size * .58, 'accent', 'middle');
  }
  return `<g transform="translate(${x} ${y}) scale(${size / 24})">${body}</g>`;
}

async function frame(theme, width, height, body, viewport = [0, 0, width, height]) {
  const { bg, tile, line, fg, muted, copy, accent } = themes[theme];
  const colors = { tile, line, fg, muted, copy, accent };
  const text = [...body.matchAll(/<text\b[^>]*>(.*?)<\/text>/gs)].map((match) => match[1]).join(' ')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&amp;', '&');
  const woff = (await subsetFont(font, text, { targetFormat: 'woff2' })).toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${viewport[2]}" height="${viewport[3]}" viewBox="${viewport.join(' ')}">
  <style>
    @font-face{font-family:Profile Mono;src:url(data:font/woff2;base64,${woff}) format("woff2");font-weight:500}
    text{font-family:Profile Mono,Menlo,monospace;font-weight:500}
    @keyframes reveal{0%,4%{opacity:0}19%,87%{opacity:1}96%,100%{opacity:0}}
    @keyframes flip{0%,4%{opacity:0;transform:scaleX(.15)}19%,87%{opacity:1;transform:scaleX(1)}96%,100%{opacity:0;transform:scaleX(.15)}}
    @keyframes drop{0%,4%{opacity:0;transform:translateY(-13px)}19%,87%{opacity:1;transform:translateY(0)}96%,100%{opacity:0;transform:translateY(-9px)}}
    @keyframes trace{0%,4%{transform:scaleY(0)}43%,87%{transform:scaleY(1)}96%,100%{transform:scaleY(0)}}
    @keyframes scatter{0%,6%{opacity:.42}21%,91%{opacity:0}100%{opacity:.42}}
    .reveal,.flip,.drop,.trace,.scatter{animation:reveal 12s ease-in-out infinite both;animation-delay:calc(var(--i,0)*35ms)}
    .flip{transform-box:fill-box;transform-origin:center;animation-name:flip}
    .drop{animation-name:drop}.trace{transform-box:fill-box;transform-origin:top;animation-name:trace}.scatter{opacity:0;animation-name:scatter}
    @media(prefers-reduced-motion:reduce){.reveal,.flip,.drop,.trace,.scatter{animation:none}}
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="17" fill="${bg}" stroke="${line}"/>
  ${body.replaceAll(/var\(--(tile|line|fg|muted|copy|accent)\)/g, (_, property) => colors[property])}
</svg>\n`;
}

function headerCard(theme, config, pixels) {
  const palette = themes[theme];
  const resolution = 80;
  const pitch = 360 / resolution;
  const portrait = [];
  for (let index = 0; index < resolution ** 2; index++) {
    const column = index % resolution;
    const row = Math.floor(index / resolution);
    const x = 43 + column * pitch;
    const y = 31 + row * pitch;
    const alpha = pixels[index * 4 + 3];
    const shade = Math.min(6, Math.floor((255 - pixels[index * 4]) * 7 / 256));
    portrait.push(square(x, y, pitch * .85, palette.portrait[0]));
    if (alpha >= 128 && shade > 0) {
      portrait.push(square(x, y, pitch * .85, palette.portrait[shade], 'reveal', Math.floor((column + row) / 3)));
    }
  }

  const letterRows = Array.from({ length: 7 }, (_, row) => [...config.name.toUpperCase()].map((letter) => letters[letter]?.[row] ?? '00000').join('0'));
  const gridWidth = Math.max(39, letterRows[0].length + 4);
  const cell = Math.min(21, Math.floor(766 / gridWidth));
  const grid = [];
  for (let row = 0; row < 9; row++) {
    for (let column = 0; column < gridWidth; column++) {
      const x = 464 + column * cell;
      const y = 32 + row * cell;
      grid.push(square(x, y, cell - 3, palette.heat[0]));
      if (letterRows[row - 1]?.[column - 2] === '1') {
        grid.push(square(x, y, cell - 3, (column + row) % 7 === 0 ? palette.heat[3] : palette.heat[4], 'reveal', column));
      } else if ((column * 13 + row * 7 + column * row) % 9 < 2) {
        grid.push(square(x, y, cell - 3, palette.heat[3], 'scatter', Math.floor(column / 3)));
      }
    }
  }
  const intro = paragraph(config.intro, 464, 259, 765, 24);
  const locationY = Math.max(370, intro.nextY + 1);
  return frame(theme, 1280, Math.max(420, locationY + 39), portrait.join('') + grid.join('')
    + label(config.greeting, 464, 229, 22, 'accent') + intro.svg
    + square(464, locationY - 13, 10, 'var(--accent)') + label(config.location, 486, locationY, 20, 'muted'));
}

function aboutCard(theme, messages) {
  let y = 100;
  let last = y;
  const log = messages.map((message, index) => {
    const hash = createHash('sha1').update(message).digest('hex').slice(0, 7);
    const copy = paragraph(message, 212, y + (index === 0 ? 28 : 0), 1025, 23);
    const ref = index === 0 ? label('(HEAD → main)', 212, y, 18, 'accent') : '';
    const marker = square(40, y - 14, 14, 'var(--accent)');
    const entry = `<g class="reveal" style="--i:${index * 8}">${marker}${label(hash, 76, y, 20, 'muted')}${ref}${copy.svg}</g>`;
    last = y;
    y = copy.nextY + 14;
    return entry;
  });
  const branch = `<rect class="trace" x="46" y="92" width="2" height="${last - 92}" fill="var(--accent)"/>`;
  return frame(theme, 1280, y + 8, heading('about', 'git log --graph') + branch + log.join(''));
}

function stackCard(theme, groups) {
  const tools = Object.values(groups).flat();
  const tiles = tools.map((name, index) => {
    const x = 37 + (index % 8) * 152;
    const y = 71 + Math.floor(index / 8) * 116;
    return `<g class="flip" style="--i:${index * 2}">
      <rect x="${x}" y="${y}" width="140" height="104" rx="11" fill="var(--tile)" stroke="var(--line)"/>
      ${icon(name, x + 51, y + 15, 38, theme)}${label(name, x + 70, y + 81, 19, 'fg', 'middle')}
    </g>`;
  });
  return frame(theme, 1280, 74 + Math.ceil(tools.length / 8) * 116, heading('stack') + tiles.join(''));
}

function statsCard(theme, user) {
  const contributions = user?.contributionsCollection;
  const repositories = user?.repositories;
  const stats = contributions && repositories ? [
    contributions.totalCommitContributions, contributions.totalPullRequestContributions, contributions.totalIssueContributions,
    repositories.nodes.reduce((total, repo) => total + repo.stargazerCount, 0), repositories.totalCount,
  ] : [];
  const base = 238;
  const step = 19;
  const levels = 9;
  const max = Math.max(1, ...stats.map((count) => Math.log2(count + 1)));
  let body = heading('stats', 'GitHub activity');
  for (const [index, category] of ['Commits', 'PRs', 'Issues', 'Stars', 'Repos'].entries()) {
    const x = 132 + index * 248;
    const count = stats[index];
    const height = count ? Math.ceil(Math.log2(count + 1) / max * levels) : 0;
    for (let level = 0; level < levels; level++) {
      const y = base - level * step;
      if (!stats.length) body += square(x, y, 16, themes[theme].heat[0]);
      if (level < height) body += square(x, y, 16, themes[theme].heat[level === height - 1 ? 4 : 3], 'drop', index * 6 + level * 3);
    }
    const numberY = base - (stats.length ? Math.max(height - 1, 0) : levels - 1) * step - 11;
    body += label(count ?? '–', x + 8, numberY, 27, 'accent', 'middle') + label(category, x + 8, 285, 24, 'muted', 'middle');
  }
  if (!stats.length) body += label('GitHub data unavailable', 38, 318, 18, 'muted');
  else if (repositories.totalCount > repositories.nodes.length) body += label(`Stars across ${repositories.nodes.length} scanned repositories`, 38, 318, 18, 'muted');
  return frame(theme, 1280, 340, body);
}

function languageCard(theme, user) {
  const bytes = new Map();
  for (const repo of user?.repositories?.nodes ?? []) {
    for (const { size, node } of repo.languages.edges) {
      bytes.set(node.name, (bytes.get(node.name) ?? 0) + size);
    }
  }
  const ranked = [...bytes].filter(([, size]) => size > 0).sort((a, b) => b[1] - a[1]);
  const grouped = ranked.slice(0, 5);
  if (ranked.length > 5) grouped.push(['Other', ranked.slice(5).reduce((sum, [, size]) => sum + size, 0)]);
  const total = grouped.reduce((sum, [, size]) => sum + size, 0);
  const shares = grouped.map(([name, size], index) => {
    const exact = size * 100 / total;
    return { name, exact, count: Math.floor(exact), color: themes[theme].languages[index] };
  });
  if (shares.length) {
    const spare = 100 - shares.reduce((sum, share) => sum + share.count, 0);
    const byRemainder = [...shares].sort((a, b) => (b.exact - b.count) - (a.exact - a.count));
    for (const share of byRemainder.slice(0, spare)) share.count++;
  }
  const cells = shares.flatMap(({ color, count }) => Array(count).fill(color));
  let body = heading('languages', 'public code by size');
  for (let index = 0; index < 100; index++) {
    const x = 38 + (index % 10) * 23;
    const y = 77 + Math.floor(index / 10) * 23;
    body += square(x, y, 19, themes[theme].heat[0]);
    if (cells[index]) body += square(x, y, 19, cells[index], 'reveal', Math.floor(index / 2));
  }
  shares.forEach(({ name, color, count }, index) => {
    const x = 340 + Math.floor(index / 3) * 463;
    const y = 114 + (index % 3) * 74;
    const shortName = name.length > 18 ? `${name.slice(0, 17)}…` : name;
    body += square(x, y - 17, 15, color) + label(shortName, x + 28, y, 25, color)
      + label(`${count}%`, x + 398, y, 24, 'muted', 'end');
  });
  if (!shares.length) body += label('GitHub language data unavailable', 340, 114, 22, 'muted');
  return frame(theme, 1280, 340, body);
}

function streakCard(theme, calendar) {
  const weeks = calendar?.weeks ?? [];
  const days = weeks.flatMap((week) => week.contributionDays);
  let run = 0;
  let longest = 0;
  let longestEnd = -1;
  days.forEach(({ contributionCount }, index) => {
    run = contributionCount ? run + 1 : 0;
    if (run > longest) {
      longest = run;
      longestEnd = index;
    }
  });
  let current = 0;
  const end = days.at(-1)?.contributionCount ? days.length - 1 : days.length - 2;
  for (let index = end; index >= 0 && days[index].contributionCount; index--) current++;
  const start = longestEnd - longest + 1;
  const highlighted = new Set(days.slice(start, longestEnd + 1).map(({ date }) => date));
  let body = heading('streak', 'past year');
  let ripple = 0;
  const displayWeeks = weeks.length ? weeks : Array.from({ length: 53 }, () => ({ contributionDays: Array.from({ length: 7 }, () => ({})) }));
  displayWeeks.forEach((week, x) => week.contributionDays.forEach(({ date, contributionCount: count = 0 }, row) => {
    const weekday = date ? new Date(`${date}T00:00:00Z`).getUTCDay() : row;
    const level = count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4;
    const xPos = 39 + x * 17;
    const yPos = 78 + weekday * 20;
    body += square(xPos, yPos, 14, themes[theme].heat[level]);
    if (highlighted.has(date)) body += square(xPos, yPos, 14, 'var(--accent)', 'reveal', Math.floor(ripple++ * 55 / longest));
  }));
  body += label('Contributions', 984, 97, 17, 'muted') + label(calendar?.totalContributions ?? '–', 1235, 97, 22, 'fg', 'end')
    + label('Current streak', 984, 141, 17, 'muted') + label(days.length ? `${current} d` : '–', 1235, 141, 22, 'fg', 'end')
    + label('Longest streak', 984, 185, 17, 'muted') + label(days.length ? `${longest} d` : '–', 1235, 185, 22, 'fg', 'end');
  if (longest) body += label(`${days[start].date} → ${days[longestEnd].date}`, 1235, 217, 14, 'muted', 'end');
  if (!days.length) body += label('GitHub contribution data unavailable', 39, 253, 18, 'muted');
  return frame(theme, 1280, 279, body);
}

function projectsCard(theme, projects, username, repositories = []) {
  const palette = themes[theme];
  let y = 100;
  let last = y;
  const entries = projects.map((project, index) => {
    const color = palette.languages[index % palette.languages.length];
    const url = new URL(project.url);
    const [owner, name] = url.pathname.split('/').filter(Boolean);
    const repository = url.hostname.toLowerCase() === 'github.com'
      && owner?.toLowerCase() === username.toLowerCase()
      ? repositories.find((item) => item.name.toLowerCase() === name?.toLowerCase())
      : undefined;
    const commit = repository?.defaultBranchRef?.target;
    const commitDate = commit?.committedDate?.slice(0, 10) ?? repository?.pushedAt?.slice(0, 10);
    const activity = repository
      ? [commitDate && `updated ${commitDate}`, `${repository.stargazerCount} stars`].filter(Boolean)
      : [];
    const details = [project.stack.join(' · '), ...activity].join(' · ');
    const description = paragraph(project.description, 212, y + 34, 1025, 22, 'copy');
    const metadata = paragraph(details, 212, description.nextY + 7, 1025, 17, 'muted');
    const entry = `<g class="reveal" style="--i:${index * 8}">${square(40, y - 14, 14, color)}`
      + label(commit?.oid?.slice(0, 7) ?? '—', 76, y, 20, color)
      + label(project.name, 212, y, 29)
      + label(project.status, 1242, y, 19, color, 'end')
      + description.svg + metadata.svg + '</g>';
    last = metadata.nextY + 14;
    if (index < projects.length - 1) {
      y = last + 38;
      return entry + `<rect x="76" y="${last}" width="1166" height="1" fill="var(--line)"/>`;
    }
    return entry;
  });
  const branch = `<rect class="trace" x="46" y="92" width="2" height="${Math.max(0, last - 92)}" fill="var(--accent)"/>`;
  const body = heading('projects', 'latest commits') + branch
    + (entries.length ? entries.join('') : label('No projects configured', 76, 100, 19, 'muted'));
  return frame(theme, 1280, last + 16, body);
}

function discordCards(theme, presence, rows, rowHeight) {
  const fit = (text, limit) => {
    const characters = [...text.replace(/\s+/gu, ' ').trim()];
    return characters.length <= limit ? characters.join('') : `${characters.slice(0, limit - 1).join('')}…`;
  };
  const statuses = {
    online: ['Online', '#2ea043'],
    idle: ['Idle', '#bf8700'],
    dnd: ['Do not disturb', '#da3633'],
    offline: ['Offline', 'var(--muted)'],
  };
  const [status, color] = Object.hasOwn(statuses, presence.status)
    ? statuses[presence.status] : ['Status unavailable', 'var(--muted)'];
  const avatar = presence.avatar
    ? `<defs><clipPath id="discord-avatar"><rect x="38" y="76" width="118" height="118" rx="25"/></clipPath></defs>
       <image x="38" y="76" width="118" height="118" href="data:image/png;base64,${presence.avatar}" clip-path="url(#discord-avatar)"/>`
    : icon('Discord', 43, 82, 106, theme);
  let body = heading('Discord') + avatar + label(fit(presence.name || 'Discord profile', 21), 181, 111, 31);
  if (presence.username) body += label(fit(`@${presence.username}`, 29), 181, 147, 22, 'muted');
  body += square(182, 170, 15, color) + label(status, 209, 184, 22, 'muted');
  if (presence.status) body += label(fit(presence.activity || 'No activity reported', 39), 39, 253, 22);
  if (presence.details) body += label(fit(presence.details, 45), 39, 280, 19, 'muted');
  return Array.from({ length: rows }, (_, row) => frame(
    theme, 628, rowHeight * rows, body, [0, row * rowHeight, 640, rowHeight],
  ));
}

function wakatimeCard(theme, stats) {
  let body = heading('WakaTime', 'Last 7 days');
  const languages = stats?.languages ?? [];
  if (stats) body += label(stats.range, 1241, 46, 20, 'muted', 'end');
  if (!languages.length) {
    body += label(stats ? 'No coding activity recorded' : 'WakaTime stats unavailable', 38, 101, 22, 'muted');
  }
  const count = 40;
  languages.forEach(({ name, duration, percent }, index) => {
    const y = 101 + index * 46;
    const characters = [...name];
    const shortName = characters.length > 19 ? `${characters.slice(0, 18).join('')}…` : name;
    body += label(shortName, 38, y, 24) + label(duration, 352, y, 22, 'muted')
      + label(`${percent.toFixed(2)}%`, 1241, y, 22, 'fg', 'end');
    for (let column = 0; column < count; column++) {
      const x = 570 + column * 14;
      const filled = Math.max(0, Math.min(1, percent * count / 100 - column));
      body += square(x, y - 15, 11, themes[theme].heat[0]);
      if (filled > 0) {
        const width = (11 * filled).toFixed(2);
        body += `<rect x="${x}" y="${y - 15}" width="${width}" height="11" rx="1" fill="var(--accent)" class="reveal" style="--i:${column + index * 2}"/>`;
      }
    }
  });
  const height = 133 + Math.max(0, languages.length - 1) * 46;
  return frame(theme, 1280, height, body, [0, -6, 1280, height + 6]);
}

function footerCard(theme) {
  const progress = Array.from({ length: 24 }, (_, index) => {
    const x = 40 + index * 33;
    return square(x, 71, 22, themes[theme].heat[0]) + square(x, 71, 22, 'var(--accent)', 'reveal', index * 2);
  });
  return frame(theme, 1280, 126, label('$ git push origin main', 40, 47, 22, 'accent') + progress.join('')
    + `<g class="reveal" style="--i:48">${label('Everything up-to-date', 1238, 89, 21, 'muted', 'end')}</g>`);
}

export async function renderCards(config, user, presence, wakatime) {
  const resolution = 80;
  const pixels = await sharp(fileURLToPath(new URL('avatar.png', import.meta.url))).resize(resolution, resolution, { fit: 'cover' })
    .toColourspace('srgb').ensureAlpha().raw().toBuffer();
  const cards = {};
  const rows = Math.ceil(config.links.length / 2);
  const rowHeight = presence && rows === 1 ? 312 : 156;
  const buttonWidth = presence ? 320 : 640;
  for (const theme of Object.keys(themes)) {
    const jobs = {
      header: headerCard(theme, config, pixels),
      about: aboutCard(theme, config.about),
      stack: stackCard(theme, config.stack),
      stats: statsCard(theme, user),
      languages: languageCard(theme, user),
      streak: streakCard(theme, user?.contributionsCollection?.contributionCalendar),
      'projects-list': projectsCard(theme, config.projects, config.username, user?.repositories?.nodes),
      projects: frame(theme, 1280, 69, heading('Check out all projects →')),
      wakatime: wakatimeCard(theme, wakatime),
      footer: footerCard(theme),
    };
    config.links.forEach((link, index) => {
      const row = Math.floor(index / 2);
      const height = rowHeight - (rows === 1 ? 0 : 6);
      const center = (buttonWidth - 6) / 2;
      const middleY = Math.floor((height - 150) / 2);
      const button = icon(link.icon, center - 23, 24 + middleY, 46, theme)
        + label(link.label, center, 116 + middleY, 30, 'fg', 'middle');
      const viewport = [index % 2 === 0 ? 0 : -6, row === 0 ? 0 : -6, buttonWidth, rowHeight];
      jobs[`link-${index + 1}`] = frame(theme, buttonWidth - 6, height, button, viewport);
    });
    if (presence) {
      discordCards(theme, presence, rows, rowHeight).forEach((job, index) => {
        jobs[`discord-row-${index + 1}`] = job;
      });
    }
    for (const [name, job] of Object.entries(jobs)) cards[`${name}-${theme}`] = await job;
  }
  return cards;
}
