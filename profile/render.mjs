import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { renderCards } from './cards.mjs';

const dir = new URL('./', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', dir)));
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

const cards = await renderCards(config, user);
await mkdir(new URL('cards/', dir), { recursive: true });
for (const [filename, svg] of Object.entries(cards)) {
  await writeFile(new URL(`cards/${filename}.svg`, dir), svg);
}

const escape = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;').replaceAll('"', '&quot;');

function picture(card, alt, width = '100%', url) {
  const path = `profile/cards/${card}`;
  const markup = [
    '<picture>',
    `  <source media="(prefers-color-scheme: dark)" srcset="${path}-dark.svg">`,
    `  <source media="(prefers-color-scheme: light)" srcset="${path}-light.svg">`,
    `  <img alt="${escape(alt)}" src="${path}-light.svg" width="${width}">`,
    '</picture>',
  ].join('\n');
  return url ? `<a href="${escape(url)}">${markup}</a>` : markup;
}

function row(items) {
  return `<p align="center">\n${items.join('\n')}\n</p>`;
}

const projectCards = config.projects.map((project, index) => {
  const alt = `${project.name} · ${project.status}. ${project.description} ${project.stack.join(' · ')}`;
  return picture(`project-${index + 1}`, alt, '49%', project.url);
});
const projectRows = [];
for (let index = 0; index < projectCards.length; index += 2) {
  projectRows.push(row(projectCards.slice(index, index + 2)));
}

const stackAlt = Object.entries(config.stack).map(([name, tools]) => `${name} – ${tools.join(', ')}`).join('. ');
const sections = [
  '<!-- PROFILE:START -->',
  picture('header', `${config.greeting} ${config.location}. ${config.intro}`),
  picture('about', config.about.join(' ')),
  picture('stack', stackAlt),
  row([picture('stats', 'Public GitHub activity statistics', '49%'), picture('languages', 'Languages by public repository code size', '49%')]),
  picture('streak', 'GitHub contributions over the past year, including current and longest streaks'),
  picture('projects-heading', 'Projects'),
  ...projectRows,
  picture('projects', 'Check out all projects', '100%', config.projectsUrl),
  row(config.links.map(({ label, url }, index) => picture(`link-${index + 1}`, label, '23%', url))),
  '<!-- PROFILE:END -->',
];
const updated = readme.replace(profileSection, () => sections.join('\n\n'));
if (updated !== readme) await writeFile(readmePath, updated);
console.log('Rendered profile cards and updated the profile section in README.md.');
