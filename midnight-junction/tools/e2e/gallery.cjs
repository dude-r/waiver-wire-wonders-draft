// Screenshots for people. SET=0..2 picks a third of them, so they can run side by side.
const L = [
  ['01-district', { x: 166, z: 34, dist: 175, yaw: 0.62, pitch: 0.6 }], ['02-wide', { x: 164, z: 44, dist: 290, yaw: 0.62, pitch: 0.66 }], ['03-walkway', { x: 176, z: 52, dist: 66, yaw: 0.62, pitch: 0.5 }],
  ['04-street-kitchen', { x: 146, z: 66, dist: 62, yaw: 0.35, pitch: 0.42 }], ['05-street', { x: 168, z: 34, dist: 26, yaw: 0.5, pitch: 0.4 }], ['06-neo-tokyo', { x: 216, z: 30, dist: 105, yaw: -0.5, pitch: 0.42 }],
];
module.exports = async (p, T) => { const G = (f, a) => p.evaluate(f, a), k = +(process.env.SET || 0); await G(() => app.startShowcase()); await T.wait(600); await G(() => { app.uiHidden = true; app.syncUi(); for (let i = 0; i < 250; i++) { app.game.step(0.1); app.engine.environs.updateTrain(0.1); } }); for (let i = k; i < L.length; i += 3) { await G((v) => app.engine.rig.look(v, true), L[i][1]); await T.step(2, 0.05); await T.shot(L[i][0]); } };
