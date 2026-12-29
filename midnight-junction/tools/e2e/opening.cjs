// First minute of a career: the empty plot and laying a street.
module.exports = async (p, T) => {
  const G = (f, a) => p.evaluate(f, a); await p.click('text=New career'); await T.wait(650); await T.step(4); await T.shot('career-open'); await G(() => { app.useTool({ kind: 'pave', path: 1 }); app.tools.brush = 3; app.tools.begin({ x: 158, z: 12 }); app.tools.hover({ x: 158, z: 60 }); }); await T.step(12); await T.shot('paving'); 
};
