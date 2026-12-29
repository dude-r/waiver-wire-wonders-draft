import * as require_fs from 'node:fs';
import { it } from 'vitest';
import { Game } from '../src/sim/game';
import { buildShowcase } from '../src/sim/showcase';
it('career pace', () => {
  const g = new Game(); g.reset('career'); const rows: string[] = [];
  const r = (x0:number,z0:number,x1:number,z1:number)=>{const c=[];for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++)c.push({x,z});return c;};
  g.pave(r(38,2,41,12),1); g.place('coffee',42,3,3); g.place('pavilion',35,3,1); g.place('convenience',42,7,3); 
  const log=(m:number)=>rows.push(`${m}m cr=${g.economy.credits.toFixed(0)} pop=${g.visitors.list.length} tgt=${g.visitors.target.toFixed(0)} rate=${g.economy.incomeRate.toFixed(0)}/min lvl=${g.progression.level} xp=${g.progression.xp|0} rep=${g.reputation.toFixed(0)} served=${g.stats.served} hr=${g.clock.label} open=${g.connectedBusinesses()} biz=${[...g.economy.businesses.values()].map(b=>`${b.def}:${b.customersTotal}/${g.economy.net(b).toFixed(0)}/r${b.rating.toFixed(1)}`).join(' ')}`);
  for(let m=1;m<=30;m++){ for(let i=0;i<600;i++) g.step(.1); if(m===3) g.place('diner',42,9,3); if(m%3===0) log(m); if(m===10) g.place('market',34,9,1); }
  const s=new Game(); s.reset('showcase'); buildShowcase(s); s.visitors.populate(300); const t0=performance.now(); for(let m=0;m<6;m++){for(let i=0;i<600;i++) s.step(.1); rows.push(`show ${m} pop=${s.visitors.list.length} tgt=${s.visitors.target.toFixed(0)} rate=${s.economy.incomeRate.toFixed(0)} rep=${s.reputation.toFixed(0)} upper=${s.visitors.list.filter(v=>v.upper||v.link).length} q=${[...s.economy.businesses.values()].map(b=>b.queue.length).join(',')} in=${[...s.economy.businesses.values()].map(b=>`${b.def}${b.inside}`).join(',')}`);}
  rows.push(`ms/step ${((performance.now()-t0)/3600).toFixed(3)} fields=${s.nav.builds}`); rows.push(...s.happenings.journal.map(j=>j.time+' '+j.text));
  require_fs.writeFileSync(process.env.OUT ?? '/dev/null', rows.join('\n'));
}, 60000);
