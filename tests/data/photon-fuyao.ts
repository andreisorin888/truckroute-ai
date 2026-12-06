// Real Photon (OpenStreetMap) answers recorded on 2026-12-06 for the Fuyao example, trimmed to
// [name, type, country, lng, lat], in the order Photon returned them.
type Row = [string, string, string, number, number];
export const PHOTON: Record<string, Row[]> = {
  Irun: [["Irun","town","Spain",-1.7888095,43.3383176],["Irun","station","Spain",-1.800575,43.3392054],["Iran","country","Iran",54.5643516,32.6475314],["Pamplona","administrative","Spain",-1.6522353,42.815686]],
  BORDEAUX: [["Bordeaux","city","France",-0.5800364,44.841225],["Bordeaux","administrative","France",-0.6063086,44.7938402],["Bordeaux Island","island","United States",-90.5134364,34.7639877],["Bordeaux","hamlet","United States",-123.0864914,46.8932367]],
  ANGOULEME: [["Angouleme Lane","residential","United States",-88.2226899,42.0473718],["Angouleme","quarter","Mali",-6.2744784,13.4296381],["Angoulême","city","France",0.1561947,45.6484505],["Angoulême","administrative","France",0.2576207,45.5135064],["Angoulême","station","France",0.1643252,45.6537309],["Angoulême","village","France",-53.6557245,5.4106622]],
  CONFOLENS: [["Confolens","administrative","France",0.6673127,46.0163885],["Confolens","village","France",0.6728934,46.0150236],["Confolens","administrative","France",0.3371896,45.9163059],["Confolens","hamlet","France",3.3179125,45.1025287],["Confolens","isolated_dwelling","France",2.6621743,45.0178672],["Confolens","locality","France",2.8724068,45.7528635]],
  BELLAC: [["Bellac","town","France",1.0500627,46.1206219],["Bellac","administrative","France",1.1319706,46.1754118],["Bellac","station","France",1.0461448,46.1252222],["Bellach","village","Switzerland",7.4983313,47.2134073],["Bellac","isolated_dwelling","France",0.1662288,46.4498773]],
  GUERET: [["Gueret","isolated_dwelling","France",-0.3083038,45.5154894],["Guerete","village","Cameroon",12.9965101,9.4379799],["Guéret","town","France",1.8715763,46.1689521],["Guéret","administrative","France",1.7757276,46.111166],["Guéret","station","France",1.8792715,46.1740943]],
  MONTLUCON: [["Montluçon","town","France",2.6073963,46.3400296],["Montluçon","administrative","France",2.6293194,46.433735],["Montluçon-Ville","station","France",2.5960015,46.3378786]],
  DIGOIN: [["Digoin","village","France",3.9786291,46.4810422],["Digoin","station","France",3.9876537,46.4851604],["Digoin","political","France",3.8146127,46.5847991],["Digoin","motorway_junction","France",4.0019118,46.468183]],
  BEAUNE: [["Beaune","town","France",4.8380426,47.0239064],["Beaune","administrative","France",4.805853,47.1109409],["Beaune","station","France",4.8485402,47.0229402]],
  BESANCON: [["Besancon","residential","South Africa",25.507721,-33.9660552],["Besançon","city","France",6.0243622,47.2380222],["Besançon","administrative","France",6.0189231,47.2283679],["Besançon","wood","Germany",7.8259875,48.0230409]],
  MULHOUSE: [["Mulhouse","city","France",7.3389937,47.7467233],["Mulhouse","administrative","France",7.3977232,47.6901949],["Mulhouse","townhall","France",7.3359754,47.7505091]],
  STRASBOURG: [["Strasbourg","city","France",7.7507127,48.584614],["Strasbourg","administrative","France",7.6885972,48.5681009],["Strasbourg","town","Canada",-104.9568557,51.0704195]],
  HEILBRONN: [["Heilbronn","city","Germany",9.218655,49.142291],["Heilbronn","village","Germany",10.3611071,49.1674159],["Heilbronn","hamlet","United States",-82.1506634,30.0191286]],
};

export function photonResponse(q: string) {
  const rows = PHOTON[q] ?? [];
  return {
    type: "FeatureCollection",
    features: rows.map(([name, type, country, lng, lat]) => ({
      geometry: { coordinates: [lng, lat] },
      properties: { name, osm_value: type, country },
    })),
  };
}
