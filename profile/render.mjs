import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { renderCards } from './cards.mjs';
import { discordProfile, fetchDiscordPresence } from './discord.mjs';
import { fetchWakaTime } from './wakatime.mjs';

const dir = new URL('./', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', dir)));
const discord = discordProfile(config.links);
let user;
try {
  user = JSON.parse(await readFile(new URL('data/github.json', dir)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const readmePath = new URL('../README.md', dir);
const readme = await readFile(readmePath, 'utf8');
const profileSection = /<!-- PROFILE:START -->[\s\S]*?<!-- PROFILE:END -->/g;
if ([...readme.matchAll(profileSection)].length !== 1) {
  throw new Error('Expected exactly one profile section in README.md');
}

let presence;
if (discord && process.argv.includes('--refresh-discord')) {
  try {
    presence = await fetchDiscordPresence(discord.id);
  } catch (error) {
    console.warn('Discord presence unavailable:', error.message);
  }
}
let wakatime;
const wakaToken = process.env.WAKATIME_API_KEY?.trim();
if (wakaToken) {
  try {
    wakatime = await fetchWakaTime(wakaToken);
  } catch (error) {
    console.warn('WakaTime stats unavailable:', error.message);
  }
}
const cards = await renderCards(config, user, discord ? (presence ?? {}) : null, wakatime);
await mkdir(new URL('cards/', dir), { recursive: true });
const liveCards = /^(stats|languages|streak)-(dark|light)$/;
for (const [filename, svg] of Object.entries(cards)) {
  const keepSnapshot = (!user && liveCards.test(filename))
    || (!presence && filename.startsWith('discord-'))
    || (!wakatime && filename.startsWith('wakatime-'));
  const flag = keepSnapshot ? 'wx' : 'w';
  try {
    await writeFile(new URL(`cards/${filename}.svg`, dir), svg, { flag });
  } catch (error) {
    if (flag !== 'wx' || error.code !== 'EEXIST') throw error;
  }
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function picture({ dark, light }, alt, url, width) {
  const markup = [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="${escape(dark)}">`,
    `  <source media="(prefers-color-scheme: light)" srcset="${escape(light)}">`,
    `  <img alt="${escape(alt)}" src="${escape(light)}" width="${width ?? '100%'}"${width ? ' align="top"' : ''}>`,
    '</picture>',
  ].map((line) => width ? line.trim() : line).join(width ? '' : '\n');
  const decorative = alt ? '' : ' aria-hidden="true" tabindex="-1"';
  return url ? `<a href="${escape(url)}"${decorative}>${markup}</a>` : markup;
}

function card(name, alt, url, width) {
  const path = `profile/cards/${name}`;
  return picture({ dark: `${path}-dark.svg`, light: `${path}-light.svg` }, alt, url, width);
}

function socialGrid(links) {
  const columnWidth = discord ? '25%' : '50%';
  const buttons = links.map(({ label, url }, index) => card(`link-${index + 1}`, label, url, columnWidth));
  const rows = [];
  // Adjacent images fill the row without inline whitespace or table borders.
  for (let index = 0; index < buttons.length; index += 2) {
    const cells = buttons.slice(index, index + 2);
    if (discord) {
      const alt = index === 0 ? 'Discord presence and activity' : '';
      cells.unshift(card(`discord-row-${index / 2 + 1}`, alt, discord.url, '50%'));
    }
    rows.push(cells.join(''));
  }
  return rows.length ? `<p>${rows.join('<br>\n')}</p>` : '';
}

const projectCards = config.projects.map((project, index) => {
  const alt = `${project.name} · ${project.status}. ${project.description} ${project.stack.join(' · ')}`;
  return card(`project-${index + 1}`, alt, project.url);
});

const stackAlt = Object.entries(config.stack).map(([name, tools]) => `${name} – ${tools.join(', ')}`).join('. ');
const sections = [
  '<!-- PROFILE:START -->',
  card('header', `${config.greeting} ${config.location}. ${config.intro}`),
  card('about', config.about.join(' ')),
  card('stack', stackAlt),
  card('stats', 'Public GitHub activity statistics'),
  card('languages', 'Languages by public repository code size'),
  card('streak', 'GitHub contributions over the past year, including current and longest streaks'),
  card('projects-heading', 'Projects'),
  ...projectCards,
  card('projects', 'Check out all projects', config.projectsUrl),
  socialGrid(config.links),
  card('wakatime', 'WakaTime coding time and share by language over the last seven days'),
  '<!-- PROFILE:END -->',
];
const updated = readme.replace(profileSection, () => sections.join('\n\n'));
if (updated !== readme) await writeFile(readmePath, updated);
console.log('Rendered profile cards and updated the profile section in README.md.');
