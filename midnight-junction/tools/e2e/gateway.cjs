// The Neo Tokyo gateway waking up.
module.exports = async (p, T) => {
  const G = (f, a) => p.evaluate(f, a); await G(() => app.startShowcase()); await T.wait(600);
  await G(() => { const g = app.game, e = [...g.world.entities.values()].find((q) => q.def === 'neogate'); app.engine.rig.look({ x: e.x * 4 + 8, z: e.z * 4 + 14, dist: 80 }, true); g.events.emit('gateway', e); }); await G(() => app.engine.setQuality('medium')); await T.step(1); await G(() => { for (let i = 0; i < 9; i++) app.engine.rig.update(0.1); }); await T.step(12, 0.25); await T.shot('gate-a'); await T.step(17, 0.25); await T.shot('gate-b');
};
