const ZONES = [
  {
    key: 'yellow', name: 'Yellow Zone · Dustbowl', mapName: 'Tournament Dustbowl',
    earth: 0x5c4a36, earthD: 0x382c20, rock: 0x62564a, rockD: 0x3c342e, road: 0x3b3d42,
    strata: [0x8b6f4e, 0x3f362e, 0x6c523c, 0x7c7466, 0x543c2c, 0x484440, 0x9c8260, 0x3c2e24],
    hemi: [0x7e8ba8, 0x2a2018, 1.15], moon: [0xffd8a8, 1.65], fill: [0x488068, 0.36], moonPos: [22, 46, -28],
    clear: [0.006, 0.006, 0.007], mistAmb: [0.06, 0.075, 0.06], mist: [-0.2, 0.55, 0.72, 0.13],
    sky: [0.022, 0.024, 0.03], lift: [0.014, 0.014, 0.016], sat: 0.96, expo: 1.05,
    cover: [0.45, 0.65, 0.35, 0.3], coverCol: [0.32, 0.25, 0.17], coverP: [0.92, 0.45, 0.2, 0.0],
    wat: [0.25, 0.8, 0.8, 0.5], watA: [0.018, 0.036, 0.024], watB: [0.08, 0.32, 0.14],
    dustCol: [0.75, 0.65, 0.48], sporeCol: [0.3, 1.4, 0.5],
  },
  {
    key: 'blue', name: 'Blue Zone · Small Town', mapName: 'Small Town USA',
    earth: 0x424a44, earthD: 0x262e2a, rock: 0x5c6472, rockD: 0x38404c, road: 0x343a44,
    strata: [0x768294, 0x353d4a, 0x545d6c, 0x8a94a2, 0x3e4756, 0x606b7c, 0x9aa4b4, 0x323842],
    hemi: [0x6e94cc, 0x1e2530, 1.18], moon: [0xc0d8ff, 1.62], fill: [0x4a76a8, 0.36], moonPos: [16, 48, -32],
    clear: [0.004, 0.007, 0.014], mistAmb: [0.05, 0.08, 0.12], mist: [-0.2, 0.52, 0.68, 0.12],
    sky: [0.016, 0.028, 0.052], lift: [0.010, 0.016, 0.028], sat: 0.94, expo: 1.04,
    cover: [0.25, 0.7, 0.3, 0.2], coverCol: [0.16, 0.22, 0.18], coverP: [0.85, 0.4, 0.15, 0.0],
    wat: [0.05, 1.1, 1.0, 0.25], watA: [0.012, 0.026, 0.044], watB: [0.16, 0.34, 0.46],
    dustCol: [0.65, 0.78, 0.96], sporeCol: [0.25, 1.2, 0.95],
  },
  {
    key: 'red', name: 'Red Zone · Rampage', mapName: 'Redzone Rampage',
    earth: 0x322f30, earthD: 0x1c1a1c, rock: 0x424046, rockD: 0x242228, road: 0x2a2a30,
    strata: [0x3d3c44, 0x1e2620, 0x4e3c34, 0x28422c, 0x52342a, 0x222228, 0x34643a, 0x1d1b20],
    hemi: [0x588a78, 0x22201c, 1.32], moon: [0xb8e6ce, 1.75], fill: [0x2ec864, 0.52], moonPos: [20, 42, -30],
    clear: [0.003, 0.008, 0.005], mistAmb: [0.04, 0.12, 0.06], mist: [-0.1, 0.65, 1.02, 0.14],
    sky: [0.012, 0.036, 0.020], lift: [0.008, 0.020, 0.012], sat: 0.98, expo: 1.06,
    cover: [0.55, 0.62, 0.42, 0.45], coverCol: [0.09, 0.18, 0.10], coverP: [0.72, 0.4, 0.3, 0.0],
    wat: [0.95, 0.65, 1.1, 0.85], watA: [0.016, 0.05, 0.02], watB: [0.18, 0.95, 0.32],
    dustCol: [0.42, 0.46, 0.42], sporeCol: [0.35, 1.8, 0.55],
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
  SH.uSky.value.setRGB(z.sky[0], z.sky[1], z.sky[2]);
  c.uLift.value.set(z.lift[0], z.lift[1], z.lift[2]);
  c.uGrade.value.y = z.sat; R.exposure = z.expo;
  SH.uCover.value.fromArray(z.cover); SH.uCoverCol.value.fromArray(z.coverCol); SH.uCoverP.value.fromArray(z.coverP);
  SH.uWat.value.fromArray(z.wat); SH.uWatA.value.fromArray(z.watA); SH.uWatB.value.fromArray(z.watB);
}
