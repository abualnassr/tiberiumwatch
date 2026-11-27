const ZONES = [
  {
    key: 'yellow', name: 'Yellow Zone · Dustbowl', mapName: 'Tournament Dustbowl',
    earth: 0x7c6348, earthD: 0x4d3c2b, rock: 0x7d6e5e, rockD: 0x4a4138, road: 0x484b52,
    strata: [0xa6855e, 0x52463c, 0x826348, 0x928978, 0x684b36, 0x56504b, 0xb49670, 0x46362a],
    hemi: [0xb4cbe8, 0x4e3c28, 1.38], moon: [0xffe4b8, 2.55], fill: [0x6ca4c4, 0.58], moonPos: [26, 44, -26],
    clear: [0.04, 0.045, 0.055], bgTop: [0.14, 0.17, 0.22], bgBot: [0.055, 0.044, 0.036],
    mistAmb: [0.22, 0.19, 0.15], mist: [-0.2, 0.55, 0.45, 0.18],
    sky: [0.09, 0.11, 0.14], lift: [0.014, 0.013, 0.012], sat: 1.06, expo: 1.18,
    cover: [0.42, 0.65, 0.35, 0.28], coverCol: [0.44, 0.34, 0.24], coverP: [0.88, 0.42, 0.18, 0.0],
    wat: [0.35, 0.85, 0.85, 0.55], watA: [0.028, 0.062, 0.048], watB: [0.12, 0.44, 0.22],
    dustCol: [0.86, 0.74, 0.56], sporeCol: [0.35, 1.6, 0.55],
  },
  {
    key: 'blue', name: 'Blue Zone · Small Town', mapName: 'Small Town USA',
    earth: 0x5a685c, earthD: 0x38423a, rock: 0x727c8c, rockD: 0x485262, road: 0x444c58,
    strata: [0x8e9cb0, 0x465060, 0x6a7486, 0x9ea8b8, 0x505a6c, 0x748092, 0xb0bac8, 0x3e4652],
    hemi: [0x9ec4f4, 0x36404e, 1.42], moon: [0xedf5ff, 2.50], fill: [0x6e9ed4, 0.62], moonPos: [20, 48, -30],
    clear: [0.03, 0.05, 0.08], bgTop: [0.10, 0.16, 0.26], bgBot: [0.032, 0.048, 0.075],
    mistAmb: [0.16, 0.20, 0.26], mist: [-0.2, 0.52, 0.42, 0.16],
    sky: [0.08, 0.12, 0.18], lift: [0.011, 0.016, 0.024], sat: 1.04, expo: 1.16,
    cover: [0.22, 0.7, 0.3, 0.18], coverCol: [0.24, 0.34, 0.26], coverP: [0.82, 0.38, 0.14, 0.0],
    wat: [0.12, 1.1, 1.0, 0.35], watA: [0.022, 0.052, 0.088], watB: [0.22, 0.48, 0.66],
    dustCol: [0.74, 0.84, 0.96], sporeCol: [0.3, 1.35, 1.05],
  },
  {
    key: 'red', name: 'Red Zone · Rampage', mapName: 'Redzone Rampage',
    earth: 0x484244, earthD: 0x2c282b, rock: 0x5a5660, rockD: 0x36323c, road: 0x3a3b42,
    strata: [0x54525c, 0x2a362e, 0x664e44, 0x385c40, 0x6c463a, 0x32323a, 0x488250, 0x28262e],
    hemi: [0x7ebaa2, 0x342c28, 1.45], moon: [0xd6ffe4, 2.35], fill: [0x42e07c, 0.72], moonPos: [22, 42, -28],
    clear: [0.02, 0.042, 0.03], bgTop: [0.065, 0.14, 0.095], bgBot: [0.024, 0.036, 0.030],
    mistAmb: [0.10, 0.22, 0.14], mist: [-0.1, 0.62, 0.72, 0.18],
    sky: [0.05, 0.12, 0.08], lift: [0.010, 0.020, 0.014], sat: 1.08, expo: 1.20,
    cover: [0.48, 0.62, 0.42, 0.42], coverCol: [0.14, 0.28, 0.16], coverP: [0.72, 0.4, 0.28, 0.0],
    wat: [0.95, 0.65, 1.1, 0.85], watA: [0.022, 0.075, 0.032], watB: [0.22, 1.10, 0.40],
    dustCol: [0.56, 0.62, 0.56], sporeCol: [0.4, 2.0, 0.65],
  },
];

function applyZoneLook(z) {
  LT.hemi.color.setHex(z.hemi[0]); LT.hemi.groundColor.setHex(z.hemi[1]); LT.hemi.intensity = z.hemi[2];
  LT.moon.color.setHex(z.moon[0]); LT.moon.intensity = z.moon[1]; LT.moon.position.set(z.moonPos[0], z.moonPos[1], z.moonPos[2]);
  LT.fill.color.setHex(z.fill[0]); LT.fill.intensity = z.fill[1];
  R.renderer.setClearColor(new THREE.Color(z.clear[0], z.clear[1], z.clear[2]), 1);
  const a = R.mats.atmo.uniforms, c = R.mats.comp.uniforms;
  a.uMistAmb.value.set(z.mistAmb[0], z.mistAmb[1], z.mistAmb[2]);
  a.uMist.value.set(z.mist[0], z.mist[1], z.mist[2], z.mist[3]);
  if (a.uBgTop && z.bgTop) a.uBgTop.value.set(z.bgTop[0], z.bgTop[1], z.bgTop[2]);
  if (a.uBgBot && z.bgBot) a.uBgBot.value.set(z.bgBot[0], z.bgBot[1], z.bgBot[2]);
  SH.uSky.value.setRGB(z.sky[0], z.sky[1], z.sky[2]);
  c.uLift.value.set(z.lift[0], z.lift[1], z.lift[2]);
  c.uGrade.value.y = z.sat; R.exposure = z.expo;
  SH.uCover.value.fromArray(z.cover); SH.uCoverCol.value.fromArray(z.coverCol); SH.uCoverP.value.fromArray(z.coverP);
  SH.uWat.value.fromArray(z.wat); SH.uWatA.value.fromArray(z.watA); SH.uWatB.value.fromArray(z.watB);
  buildZoneEnv(z);
}
