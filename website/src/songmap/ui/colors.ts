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
