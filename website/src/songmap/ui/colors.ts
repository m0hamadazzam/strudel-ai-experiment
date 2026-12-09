const NAMED: Array<[RegExp, string]> = [
  [/kick|bd|drum/, '#ff8a65'],
  [/hat|hh|cym|ride/, '#ffcc00'],
  [/bass|sub/, '#89ddff'],
  [/chord|keys|pad|piano|stab/, '#c792ea'],
  [/lead|melod|arp|vox|voc/, '#c3e88d'],
];
const THEME = ['#82aaff', '#f78c6c', '#ffcb6b', '#7fdbca', '#f07178', '#decb6b', '#a6accd', '#ff5370'];

export function laneColor(name: string, index: number) {
  const lower = name.toLowerCase();
  return NAMED.find(([pattern]) => pattern.test(lower))?.[1] ?? THEME[index % THEME.length];
}

const SECTIONS: Record<string, string> = {
  intro: '#82aaff',
  verse: '#89ddff',
  build: '#ffcb6b',
  drop: '#f07178',
  chorus: '#f78c6c',
  break: '#7fdbca',
  bridge: '#c3e88d',
  outro: '#c792ea',
};

// Same name, same colour, so repeated sections read as one.
export function sectionColor(name: string) {
  const known = SECTIONS[name.toLowerCase().replace(/\d+$/, '')];
  if (known) return known;
  const hash = [...name].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return THEME[hash % THEME.length];
}
