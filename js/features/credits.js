// Credits: who made what the game borrows (models, scans, photographs, code), and under which licence. A small "Crédits" button
// at the foot of the help box opens the list. Several of these licences ask for exactly this: keep the list up to date when an
// asset is added or replaced.
const CREDITS = [
  ['Le cheval', [
    ['« FREE Horse 3D model » par DinoReplicas', 'CC BY 4.0', 'https://sketchfab.com/3d-models/none-e4ebd72418bb4256b04d0adca6324cdd', 'Modèle retouché : allégé, ajusté au squelette du jeu, crinière et queue refaites.'],
  ]],
  ['Les cavalières', [
    ['Microsoft Rocketbox Avatar Library © Microsoft', 'MIT', 'https://github.com/microsoft/Microsoft-Rocketbox', 'Modèle retouché : habits d’équitation, squelette du jeu.'],
  ]],
  ['Arbres, plantes, rochers, sols, murs, toits et ciels', [
    ['Poly Haven (modèles, textures et ciels)', 'CC0', 'https://polyhaven.com', ''],
    ['ambientCG (textures)', 'CC0', 'https://ambientcg.com', ''],
  ]],
  ['Les montagnes', [
    ['Terrain Tiles : relief réel du Cervin, du Mont Blanc, des Tre Cime, de l’Eiger, des Torres del Paine et des Écrins', 'sources ouvertes', 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md', 'Relief réduit et assemblé. Données : Mapzen, SRTM et GMTED2010 (USGS), EU-DEM (produit avec des données Copernicus, financées par l’Union européenne), © offene Daten Österreichs – Digitales Geländemodell (DGM) Österreich.'],
  ]],
  ['Les planètes', [
    ['Solar System Scope (cartes des planètes)', 'CC BY 4.0', 'https://www.solarsystemscope.com/textures/', 'Cartes réduites ; deux sont recolorées.'],
  ]],
  ['Le code', [
    ['three.js (moteur 3D, et l’image des vagues)', 'MIT', 'https://threejs.org', ''],
    ['N8AO par N8python (ombres de contact)', 'CC0', 'https://github.com/N8python/n8ao', ''],
  ]],
];
const LICENCES = { 'sources ouvertes': 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md', 'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/', 'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/', 'MIT': 'https://opensource.org/license/mit' };
const CSS = `
#su-credits { font: inherit; font-size: 11.5px; color: rgba(255,255,255,0.85); background: none; border: 0; padding: 0; margin: 0; cursor: pointer; text-decoration: underline; pointer-events: auto; }
#su-credits:hover { color: #fff; }
.su-credits h3 { margin: 14px 0 4px; font-size: 15px; } .su-credits h3:first-child { margin-top: 0; }
.su-credits p { margin: 2px 0 6px; } .su-credits small { opacity: .7; } .su-credits a { color: #1f5a3a; }
`;

export function init(SU) {
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  const help = document.getElementById('help'); if (!help || !SU.ui?.panel) return;
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const open = () => {
    const P = SU.ui.panel({ title: 'Crédits' });
    P.body.classList.add('su-credits');
    P.body.innerHTML = '<p>Ce jeu utilise le travail de ces personnes. Merci à elles !</p>' + CREDITS.map(([head, items]) =>
      `<h3>${esc(head)}</h3>` + items.map(([what, lic, url, note]) =>
        `<p><a href="${url}" target="_blank" rel="noopener">${esc(what)}</a> — licence <a href="${LICENCES[lic]}" target="_blank" rel="noopener">${lic}</a>${note ? `<br><small>${esc(note)}</small>` : ''}</p>`).join('')).join('');
  };
  const b = document.createElement('button'); b.id = 'su-credits'; b.type = 'button'; b.textContent = 'Crédits';
  b.addEventListener('click', (e) => { e.stopPropagation(); b.blur(); open(); });
  help.append(document.createElement('br'), b);
  SU.features.credits = { open, list: CREDITS };
}
