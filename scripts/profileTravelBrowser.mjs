// Targeted rendering check for the national counterpart of club profiles.
// Use the built stylesheet and real catalogue data without creating a save.
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createServer} from 'vite';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
let browser;
try{
  const {NationalSquad}=await server.ssrLoadModule('/src/components/NationalSquad.tsx');
  const {MatchTravel}=await server.ssrLoadModule('/src/components/MatchTravel.tsx');
  const {createBaseNations}=await server.ssrLoadModule('/src/data/nations.ts');
  const {getSquadForNation}=await server.ssrLoadModule('/src/engine/squads.ts');
  const nations=createBaseNations(),year=2024;
  const squad=getSquadForNation(nations.france,year);
  const players=renderToStaticMarkup(React.createElement(NationalSquad,{squad,year,allNations:nations}));
  const match={id:'travel-qa',stage:'QUAL',homeId:'france',awayId:'belgium'};
  const travel=renderToStaticMarkup(React.createElement(MatchTravel,{match,year,nations,hosts:[],strength:48,world:{settings:{}}}));
  const legacy={id:'unl2027_england_spain',stage:'GROUP',homeId:'england',awayId:'spain',fixtureDate:'2026-09-26',played:true,venueId:'ger_waldstadion'};
  const corrected=renderToStaticMarkup(React.createElement(MatchTravel,{match:legacy,year:2026,nations,hosts:['germany'],strength:48,world:{settings:{}},competition:'NATIONS_LEAGUE'}));
  assert.match(corrected,/Wembley Stadium/);
  assert.match(corrected,/Corrected location; original result and rating effects retained/);
  assert.doesNotMatch(corrected,/Waldstadion/);
  const css=(await readdir('dist/assets')).find(name=>/^index-.*\.css$/.test(name));
  const style=await readFile('dist/assets/'+css,'utf8');
  browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:850}});
    await page.setContent('<style>'+style+'</style><main class="p-3">'+travel+players+'</main>');
    await page.locator('main > details > summary').click();
    const map=page.locator('svg[aria-label^="Team journeys"]');
    assert(await map.isVisible());
    assert.equal(await map.locator('circle').count(),3);
    assert(await map.locator('path').evaluateAll(paths=>paths.length===3&&paths.every(p=>p.getAttribute('d')?.length&&!p.getAttribute('d').includes('NaN'))));
    await page.locator('li details summary').first().click();
    assert(await page.locator('li details[open]').count());
    const journey=page.getByRole('region',{name:'Journey distance and rating adjustments'});
    const table=journey.getByRole('table',{name:'Journey distance and match rating adjustments in Elo'});
    assert.deepEqual(await table.getByRole('columnheader').evaluateAll(headers=>headers.map(h=>h.querySelector('button')?.getAttribute('aria-label'))),['Team','km','Travel','Climate','Altitude','Home','Net Elo']);
    assert.equal(await table.locator('tbody tr').count(),2);
    const scroll=await journey.evaluate(el=>{
      const position={width:el.clientWidth,content:el.scrollWidth,overflow:getComputedStyle(el).overflowX};
      el.scrollLeft=el.scrollWidth;
      return {...position,scrolled:el.scrollLeft};
    });
    assert.equal(scroll.overflow,'auto');
    if(scroll.content>scroll.width)assert(scroll.scrolled>0,'All journey columns must be reachable by scrolling');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    await page.close();
    console.log(width+'px · national player details and regional travel passed');
  }
}finally{await browser?.close();await server.close()}
