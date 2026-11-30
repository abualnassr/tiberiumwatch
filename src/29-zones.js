const ZONES = [
  {
    key: 'yellow', name: 'Yellow Zone · Dustbowl', mapName: 'Tournament Dustbowl',
    earth: 0x92704e, earthD: 0x523b26, rock: 0x866d56, rockD: 0x42352a, road: 0x3e4249,
    strata: [0xb48c60, 0x4a3d33, 0x886446, 0x988b76, 0x644630, 0x4e4842, 0xc29e72, 0x3c2e22],
    hemi: [0x9ec0e8, 0x382618, 0.82], moon: [0xffdfa8, 3.45], fill: [0x5890b8, 0.36], moonPos: [38, 26, -34],
    clear: [0.032, 0.036, 0.045], bgTop: [0.13, 0.17, 0.24], bgBot: [0.055, 0.042, 0.032],
    mistAmb: [0.20, 0.16, 0.12], mist: [-0.2, 0.48, 0.38, 0.13],
    sky: [0.08, 0.11, 0.16], lift: [0.004, 0.005, 0.007], sat: 1.16, expo: 1.24,
    cover: [0.34, 0.66, 0.32, 0.24], coverCol: [0.48, 0.36, 0.24], coverP: [0.88, 0.35, 0.18, 0.0],
    wat: [0.32, 0.90, 0.90, 0.52], watA: [0.018, 0.052, 0.058], watB: [0.12, 0.52, 0.44],
    dustCol: [0.92, 0.76, 0.54], sporeCol: [0.32, 1.55, 0.52],
  },
  {
    key: 'blue', name: 'Blue Zone · Small Town', mapName: 'Small Town USA',
    earth: 0x566a54, earthD: 0x2f3d30, rock: 0x6c7a8c, rockD: 0x3a4454, road: 0x38404c,
    strata: [0x8e9cb0, 0x3e4858, 0x626e80, 0x9ea8b8, 0x485264, 0x6c788a, 0xb0bac8, 0x363e4a],
    hemi: [0x8cb8f2, 0x26303c, 0.88], moon: [0xf4f8ff, 3.35], fill: [0x588cc8, 0.42], moonPos: [34, 28, -36],
    clear: [0.022, 0.038, 0.068], bgTop: [0.09, 0.16, 0.28], bgBot: [0.028, 0.044, 0.072],
    mistAmb: [0.14, 0.18, 0.26], mist: [-0.2, 0.46, 0.36, 0.12],
    sky: [0.07, 0.12, 0.20], lift: [0.004, 0.007, 0.012], sat: 1.14, expo: 1.22,
    cover: [0.22, 0.7, 0.3, 0.18], coverCol: [0.22, 0.34, 0.24], coverP: [0.82, 0.35, 0.14, 0.0],
    wat: [0.14, 1.1, 1.0, 0.35], watA: [0.016, 0.045, 0.088], watB: [0.18, 0.50, 0.74],
    dustCol: [0.74, 0.84, 0.96], sporeCol: [0.3, 1.35, 1.05],
  },
  {
    key: 'red', name: 'Red Zone · Rampage', mapName: 'Redzone Rampage',
    earth: 0x444044, earthD: 0x242026, rock: 0x565260, rockD: 0x2c2834, road: 0x30323a,
    strata: [0x54525c, 0x24322a, 0x664e44, 0x32583c, 0x6c463a, 0x2c2c34, 0x447e4e, 0x222028],
    hemi: [0x6cb096, 0x241e1c, 0.90], moon: [0xcaffdf, 3.15], fill: [0x38d874, 0.48], moonPos: [34, 26, -34],
    clear: [0.014, 0.032, 0.022], bgTop: [0.055, 0.13, 0.085], bgBot: [0.018, 0.030, 0.024],
    mistAmb: [0.08, 0.20, 0.12], mist: [-0.1, 0.56, 0.64, 0.14],
    sky: [0.04, 0.12, 0.08], lift: [0.004, 0.010, 0.006], sat: 1.18, expo: 1.25,
    cover: [0.38, 0.62, 0.40, 0.35], coverCol: [0.12, 0.26, 0.15], coverP: [0.74, 0.35, 0.24, 0.0],
    wat: [0.72, 0.65, 1.1, 0.78], watA: [0.016, 0.068, 0.028], watB: [0.18, 0.95, 0.38],
    dustCol: [0.56, 0.62, 0.56], sporeCol: [0.4, 1.9, 0.62],
  },
  {
    key: 'pipeline', name: 'Industrial Zone · Pipeline', mapName: 'Pipeline Problems',
    earth: 0x725e4a, earthD: 0x3c3026, rock: 0x545e68, rockD: 0x2e353d, road: 0x353c46,
    strata: [0x826c54, 0x424a52, 0x6c5442, 0x58626c, 0x765038, 0x363c44, 0x947a5c, 0x2c2824],
    hemi: [0x9ebcd8, 0x3a2c20, 0.85], moon: [0xffcc88, 3.45], fill: [0x48a4be, 0.40], moonPos: [38, 25, -30],
    clear: [0.028, 0.036, 0.046], bgTop: [0.14, 0.16, 0.22], bgBot: [0.045, 0.036, 0.030],
    mistAmb: [0.18, 0.16, 0.13], mist: [-0.2, 0.48, 0.40, 0.14],
    sky: [0.08, 0.10, 0.14], lift: [0.004, 0.005, 0.007], sat: 1.16, expo: 1.24,
    cover: [0.30, 0.64, 0.36, 0.24], coverCol: [0.34, 0.30, 0.26], coverP: [0.86, 0.35, 0.16, 0.0],
    wat: [0.48, 0.78, 0.92, 0.62], watA: [0.018, 0.062, 0.042], watB: [0.14, 0.74, 0.36],
    dustCol: [0.84, 0.72, 0.56], sporeCol: [0.38, 1.75, 0.55],
  },
  {
    key: 'barstow', name: 'Canyon Zone · Barstow', mapName: 'Barstow Badlands',
    earth: 0xa8643c, earthD: 0x5c301c, rock: 0x965034, rockD: 0x4c261a, road: 0x423d3c,
    strata: [0xc4784c, 0x643422, 0xa25432, 0xd48e5e, 0x542c1e, 0x8a462c, 0xd89c68, 0x422218],
    hemi: [0xdcb898, 0x4c2816, 0.86], moon: [0xffdda6, 3.55], fill: [0x6ca2cc, 0.38], moonPos: [36, 26, -32],
    clear: [0.044, 0.028, 0.022], bgTop: [0.22, 0.14, 0.10], bgBot: [0.064, 0.036, 0.026],
    mistAmb: [0.24, 0.15, 0.10], mist: [-0.2, 0.46, 0.38, 0.13],
    sky: [0.12, 0.08, 0.06], lift: [0.005, 0.004, 0.004], sat: 1.20, expo: 1.22,
    cover: [0.38, 0.62, 0.34, 0.22], coverCol: [0.58, 0.34, 0.22], coverP: [0.88, 0.35, 0.16, 0.0],
    wat: [0.24, 0.92, 0.88, 0.45], watA: [0.020, 0.060, 0.068], watB: [0.16, 0.58, 0.56],
    dustCol: [0.96, 0.64, 0.42], sporeCol: [0.42, 1.65, 0.52],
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
  SH.uZone.value = Math.max(0, ZONES.indexOf(z));
  SH.uCover.value.fromArray(z.cover); SH.uCoverCol.value.fromArray(z.coverCol); SH.uCoverP.value.fromArray(z.coverP);
  SH.uWat.value.fromArray(z.wat); SH.uWatA.value.fromArray(z.watA); SH.uWatB.value.fromArray(z.watB);
  buildZoneEnv(z);
}
