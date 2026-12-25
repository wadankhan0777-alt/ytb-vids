/* real photos free of copyright (public domain / CC0), blended with real clouds and coloured in one style; sources in bg/SOURCES.txt */
{
  const SND = {'arch': 'night', 'bench': 'wind', 'boat': 'waves', 'cliff': 'waves', 'dome': 'wind', 'door': 'wind', 'dune': 'wind', 'dusk': 'wind', 'frost': 'wind', 'graves': 'wind', 'hill': 'night', 'hood': 'wind', 'jetty': 'waves', 'lamp': 'wind', 'minaret': 'waves', 'moon': 'night', 'path': 'wind', 'pines': 'wind', 'reeds': 'wind', 'road': 'wind', 'row': 'waves', 'shore': 'waves', 'snow': 'wind', 'still': 'night', 'surge': 'waves', 'tide': 'waves', 'tree': 'wind', 'tunnel': 'wind', 'waves': 'waves'};
  const TONE = { '': ['#a9cbd9', '#5b7c8c'], '-grey': ['#d6d3ce', '#7c7b79'], '-red': ['#e6ab9d', '#8c5248'], '-sand': ['#dcc6a2', '#8c7758'], '-green': ['#b5cbb9', '#5f7d6c'] };
  for (const [k, snd] of Object.entries(SND)) for (const [t, [ac, fog]] of Object.entries(TONE)) PHOTO[k + t] = { w: 1080, h: 1920, x: .5, y: .5, ac, snd, fx: { fog: { a: .5, col: fog }, dust: { a: .5, n: 22, col: ac } } };
}
