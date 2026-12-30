// Production-build desktop and mobile interaction regression.
// Requires PLAYWRIGHT_MODULE and CHROME_BIN when Playwright is not installed locally.
import assert from 'node:assert/strict';
import {preview} from 'vite';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE??'playwright');
const server=await preview({preview:{host:'127.0.0.1',port:0,strictPort:true}});
let browser;
try{
 browser=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});
 for(const width of [320,390,1280,1440]){
  const context=await browser.newContext({viewport:{width,height:860},isMobile:width<600,hasTouch:width<600});
  try {
   const p=await context.newPage();p.setDefaultTimeout(45000);
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const profileRequests=[];p.on('request',r=>{if(r.url().includes('/club-profiles/'))profileRequests.push(r.url())});
   await p.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   const click=name=>p.getByRole('button',{name,exact:typeof name==='string'}).first().click();
   const fits=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+'px page overflow');
   const scheme=[320,1280].includes(width)?'light':'dark'
   await p.addInitScript(value=>localStorage.setItem('chronicle-pitch-theme',value),scheme)
   await p.goto(`http://127.0.0.1:${server.httpServer.address().port}/`);
   await p.getByRole('navigation',{name:'Game mode'}).getByRole('button',{name:'Clubs',exact:true}).click();
   await p.getByLabel('Search competitions').fill('Arsenal');
   await click(/^Add ENG\.1 /);
   await p.locator('.selection-row').filter({hasText:'ENG.1'}).locator('select').selectOption('background');
   await p.getByLabel('Timeline name').fill('Club UI QA');
   await click('Create club timeline');await p.getByText('Saved · Revision 1',{exact:true}).waitFor();
   const nav=p.getByRole('navigation',{name:'Club navigation'});
   assert(await nav.isVisible());await fits();
   assert.equal(await p.locator('.club-standings tbody tr').count(),20);
   assert(await p.locator('.club-standings tbody tr').last().isVisible());
   assert.equal(await p.locator('.club-standings tbody tr').first().locator('.club-form > span').count(),5);
   await p.waitForFunction(()=>[...document.querySelectorAll('.club-standings img')].some(m=>m.naturalWidth>0));
   const tab=p.getByRole('navigation',{name:'Competition views'});
   await tab.getByRole('button',{name:'Table',exact:true}).click();
   assert.equal(await p.locator('.club-standings tbody tr').count(),20);await fits();
   assert.equal(await p.locator('.club-standings .club-mark.ucl').count(),0,'Opening standings have no confirmed entries');
   assert(await p.locator('.club-standings .club-position').count()>0);
   const markers=await p.locator('.club-standings .club-position').evaluateAll(nodes=>nodes.map(node=>{
     const box=node.getBoundingClientRect()
     return {x:box.left,width:box.width,icon:node.textContent,color:getComputedStyle(node).color}
   }))
   for(const m of markers){
     assert(m.width>0&&Math.abs(m.x-markers[0].x)<0.5&&m.width===markers[0].width,'aligned movement column')
     const [r,g]=m.color.match(/\d+/g).map(Number)
     if(m.icon==='↑')assert(g>r,'green upward arrow')
     if(m.icon==='↓')assert(r>g,'red downward arrow')
   }
   await p.getByText(/^UEFA access ·/).click();await p.getByText('How UEFA coefficients work').click();await fits();
   assert.equal(profileRequests.length,0,'profile data fetched before opening profile');
   const opener=p.locator('.club-standings tbody').getByRole('button',{name:/^View profile for Arsenal\b/});
   await opener.click();
   const profile=p.getByRole('dialog',{name:/^Club profile:/});await profile.waitFor();
   const reputation=profile.getByRole('region',{name:'Opening reputation estimate'});
   await reputation.getByText('Domestic',{exact:true}).waitFor();
   assert(await reputation.getByText('Worldwide',{exact:true}).isVisible());
   assert.match(await reputation.innerText(),/2026-(01|07)-01 · (high|medium|low) confidence/);
   assert.match(await reputation.innerText(),/Fixed opening reference/);
   assert.equal(profileRequests.filter(url=>url.includes('/reputation/')).length,1);
   await fits();
   const inspectMatch=async()=>{
     const trigger=profile.getByRole('button',{name:/^Match details/}).first();
     await trigger.click();
     const dialog=p.getByRole('dialog',{name:'Club match centre'});
     await dialog.waitFor();await fits();
     assert.equal(await dialog.getByRole('button',{name:/Edit result|Play match|Regen/}).count(),0);
     await p.keyboard.press('Escape');
     await dialog.waitFor({state:'hidden'});
     assert(await trigger.evaluate(el=>document.activeElement===el));
   };
   // Internal links open a nested view without replacing the source profile.
   await profile.getByRole('button',{name:'England',exact:true}).click();
   const association=p.getByRole('dialog',{name:'Association: England'});
   await association.getByRole('heading',{name:'Domestic competitions'}).waitFor();
   await association.getByRole('button',{name:'Premier League',exact:true}).click();
   const linked=p.getByRole('dialog',{name:'Competition: Premier League'});
   await linked.getByLabel('Linked competition season').waitFor();
   const panel=linked.locator('[data-entity-panel=competition]');
   const standings=linked.getByRole('region',{name:'Competition standings'});
   await standings.waitFor();
   assert(await panel.evaluate(el=>el.clientWidth<=innerWidth),'linked competition modal overflows viewport');
   if(width>=1280)assert(await panel.evaluate(el=>el.clientWidth>=1000),'linked competition modal remains cramped');
   assert(await standings.locator('tbody tr:first-child td:nth-child(4)').evaluate(el=>getComputedStyle(el).whiteSpace==='nowrap'),'numeric cells must not wrap');
   assert(await standings.locator('thead th:nth-child(2)').evaluate(el=>getComputedStyle(el).whiteSpace==='nowrap'),'INF heading must not wrap');
   await fits();
   await linked.getByRole('button',{name:'Back to previous profile'}).click();
   await linked.waitFor({state:'hidden'});
   await p.keyboard.press('Escape');
   await association.waitFor({state:'hidden'});
   assert(await profile.isVisible());
   await profile.getByText('Results behind this form').click();
   await inspectMatch();
   await fits();
   await profile.getByRole('button',{name:'Squad',exact:true}).click();
   const search=profile.getByRole('searchbox').first();
   await search.fill('no player by this name');
   await profile.getByText('No matching players').first().waitFor();
   await search.fill('');
   const player=profile.locator('li details summary').first();
   await player.click();
   assert(await player.evaluate(el=>el.parentElement.open));await fits();
   await profile.getByRole('button',{name:'View player observations'}).click();
   await profile.getByText(/Dated observations/).first().waitFor();
   await player.click();
   await profile.getByText(/Last seen/).first().waitFor();
   await fits();
   await profile.getByRole('button',{name:'Back to squad'}).click();
   await profile.getByRole('button',{name:'Fixtures',exact:true}).click();
   const schedule=profile.getByRole('region',{name:'Club schedule'})
   await schedule.waitFor();await fits()
   assert.equal(await p.locator('html').getAttribute('data-theme'),scheme)
   assert(await profile.getByLabel('Fixture season').isVisible())
   assert(await schedule.locator('li').count()>10)
   assert(await schedule.locator('h3').count()>1)
   assert(await schedule.locator('[data-next]').evaluate(el=>el.closest('[role=region]').scrollTop>0))
   if(process.env.QA_DIR)await schedule.screenshot({path:process.env.QA_DIR+'/profile-schedule-'+width+'.png'})
   assert(await schedule.locator('[data-next] .club-schedule-row>span:first-child').evaluate(el=>el.clientHeight<24&&el.scrollWidth<=el.clientWidth))
   const expand=schedule.getByRole('button',{name:/Fixture information/}).first()
   await expand.click()
   assert.equal(await expand.getAttribute('aria-expanded'),'true')
   if((await profile.getAttribute('aria-label'))?.includes('Arsenal'))
     assert(await schedule.getByRole('link',{name:/Emirates Stadium/,includeHidden:true}).count()>0)
   await fits()
   const competition=profile.getByLabel('Filter profile fixtures by competition');
   await competition.selectOption('ENG.1');
   await inspectMatch();
   const compLink=schedule.locator('[data-next]').getByRole('button',{name:'Premier League',exact:true}).first();
   await compLink.scrollIntoViewIfNeeded();
   const scroll=await schedule.evaluate(el=>el.scrollTop);
   await compLink.click();
   await linked.getByLabel('Linked competition season').waitFor();
   await p.keyboard.press('Escape');await linked.waitFor({state:'hidden'});
   assert.equal(await competition.inputValue(),'ENG.1');
   assert.equal(await schedule.evaluate(el=>el.scrollTop),scroll);
   await profile.getByRole('button',{name:'History',exact:true}).click();
   await profile.getByText('League season results',{exact:true}).waitFor();
   await profile.getByRole('img',{name:'League position by recorded match date'}).waitFor();await fits();
   await profile.getByLabel('Compare clubs').selectOption({index:1})
   const chart=profile.locator('svg.league-chart')
   assert.equal(await chart.locator('g path[stroke-linejoin]').count(),2)
   assert(await chart.locator('[data-zone=RELEGATED]').count()>0)
   const selected=profile.getByRole('region',{name:'Selected date'})
   const latest=await selected.innerText()
   const box=await chart.boundingBox()
   if(width<600)await chart.tap({position:{x:box.width*.13,y:30}})
   else await chart.hover({position:{x:box.width*.13,y:30}})
   assert.notEqual(await selected.innerText(),latest)
   if(process.env.QA_DIR)await chart.locator('..').screenshot({path:process.env.QA_DIR+'/profile-history-'+width+'.png'})
   await profile.getByRole('button',{name:'Points',exact:true}).click()
   await profile.getByRole('img',{name:'League points by recorded match date'}).waitFor()
   await profile.getByRole('button',{name:'Elo',exact:true}).click()
   await profile.getByText('No saved Elo checkpoints for this season.').waitFor()
   await fits()
   assert(await profile.locator('.club-profile').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   await profile.getByRole('button',{name:'Stadium',exact:true}).click();
   await profile.getByText('Sourced ground history',{exact:true}).waitFor();
   assert(profileRequests.length>0);assert.equal(await profile.getByText('Elo',{exact:true}).count(),0);
   await p.keyboard.press('Escape');await profile.waitFor({state:'hidden'});assert(await opener.evaluate(el=>document.activeElement===el));
   await tab.getByRole('button',{name:'Matches',exact:true}).click();
   // Opening packs list published fixtures before the recorded results.
   await p.locator('.club-fixture-tile').getByText('Published fixture',{exact:true}).first().waitFor();
   await p.getByLabel('Match filter').selectOption('played');
   await p.locator('.club-fixture-tile').first().getByRole('button',{name:/Match report/}).click();
   const centre=p.getByRole('dialog',{name:'Club match centre'});
   await centre.waitFor();await fits();
   const hit=locator=>width<600?locator.tap():locator.click();
   const lineup=centre.getByRole('button',{name:'Lineups',exact:true});
   await hit(lineup);
   const link=centre.getByRole('button',{name:/View profile for/}).first();
   await hit(link);
   await profile.waitFor();await fits();
   assert.equal(await profile.getByRole('heading',{level:2}).first().innerText(),
     (await link.getAttribute('aria-label')).replace(/^View profile for /,''));
   await hit(profile.getByRole('button',{name:'Close club profile'}));
   await profile.waitFor({state:'hidden'});assert(await centre.isVisible());
   assert.equal(await lineup.getAttribute('aria-pressed'),'true');
   await centre.getByText('Lineups unavailable.',{exact:true}).waitFor();
   await centre.getByRole('button',{name:'Stats',exact:true}).click();
   await centre.getByText('Match statistics unavailable.',{exact:true}).waitFor();
   assert.equal(await centre.getByRole('button',{name:'Watch replay'}).count(),0);
   await centre.getByRole('button',{name:'Edit result'}).click();
   await p.getByLabel('Home goals').fill('12');await p.getByRole('button',{name:'Save score'}).click();
   await p.getByText('Saved · Revision 2',{exact:true}).waitFor();await fits();
   await centre.getByRole('button',{name:'Close match centre'}).click();
   await nav.getByRole('button',{name:'Coefficients',exact:true}).click();await p.getByLabel('Search club coefficients').fill('Arsenal');
   assert.equal(await p.locator('tbody tr').count(),1);await fits();
   await p.getByRole('button',{name:'Association rankings & access'}).click();
   assert(await p.locator('tbody tr').count()>45);await fits();
   for(const name of ['Coefficient rank','5-season total','Access rank','2025/26 gain'])assert(await p.getByRole('columnheader',{name,exact:true}).isVisible());
   assert(await p.locator('tbody [title="England"]').count()>0);
   assert.equal(await p.getByText('Elo',{exact:true}).count(),0);
   assert.equal(await p.getByRole('button',{name:/Developer mode/}).count(),0);
   assert.equal(await nav.getByRole('button',{name:/club rankings|club elo/i}).count(),0);
   await nav.getByRole('button',{name:'Settings',exact:true}).click();
   assert.equal(await p.getByRole('button',{name:/Developer mode/}).count(),0);
   await p.getByLabel('Search simulation settings').fill('nonexistent-league');await p.getByText('No competitions match.').waitFor();
   await p.getByLabel('Search simulation settings').fill('Premier League');
   await p.getByLabel('Filter simulation settings').selectOption('detailed');await p.getByText('No competitions match.').waitFor();
   await p.getByLabel('Filter simulation settings').selectOption('all');await fits();
   const theme=p.getByRole('button',{name:/Switch to (light|dark) mode/}).last();
   const label=await theme.getAttribute('aria-label');await theme.click();
   assert.equal(await p.getByRole('button',{name:label,exact:true}).count(),0);await theme.click();
   await p.getByLabel('Premier League simulation level').selectOption('detailed');
   await p.getByText('Saved · Revision 3',{exact:true}).waitFor();
   await nav.getByRole('button',{name:'Club competitions'}).click();
   await click('Start simulation');await p.getByText('Saved · Revision 4',{exact:true}).waitFor();
   await nav.getByRole('button',{name:'Season timeline'}).click();await p.locator('.schedule-row').first().waitFor();
   await p.locator('.schedule-row').first().getByRole('button',{name:/Open fixture:/}).click();
   await centre.waitFor();await fits();
   await centre.getByRole('button',{name:'Sim Match',exact:true}).click();
   await p.getByText('Saved · Revision 5',{exact:true}).waitFor();
   // Complete player reports can use the same playback as national teams.
   const watch=centre.getByRole('button',{name:'Watch replay'});
   if(await watch.count()){
     await watch.click();const replay=p.getByRole('dialog',{name:'Fixture playback'});
     await replay.waitFor();await replay.getByRole('button',{name:'Skip to result'}).click();
     await replay.getByRole('button',{name:'Match report'}).click();
   }
   await centre.getByRole('button',{name:'Close match centre'}).click();
   await p.locator('.club-advance-options summary').click();
   const target=p.getByLabel('Advance to date',{exact:true})
   await target.fill('2026-01-03');await fits()
   await click('Advance calendar')
   await p.getByText('Saved · Revision 6',{exact:true}).waitFor()
   const clock=p.locator('.club-clock time')
   assert.equal(await clock.getAttribute('datetime'),'2026-01-03')
   assert(await p.getByRole('button',{name:'Advance calendar',exact:true}).isDisabled())
   await click('Play through date')
   await p.getByText('Saved · Revision 7',{exact:true}).waitFor()
   assert.equal(await clock.getAttribute('datetime'),'2026-01-04')
   await fits()
   // Profile controls must act on live data, even after the result changes.
   await nav.getByRole('button',{name:'Club competitions'}).click()
   await tab.getByRole('button',{name:'Table',exact:true}).click()
   await opener.click()
   await profile.getByRole('button',{name:'Fixtures',exact:true}).click()
   const next=schedule.locator('[data-next] .club-schedule-row')
   const opponent=await next.getByRole('button',{name:/^View profile for /}).getAttribute('aria-label')
   assert(opponent,'Next fixture must link to the opponent profile')
   const details=next.getByRole('button',{name:/^Match details/})
   const fixtureLabel=(await details.getAttribute('aria-label')).split(' · ')
   const fixtureDate=fixtureLabel[2],home=fixtureLabel[4]==='H'
   assert.equal(fixtureLabel[3],'Premier League')
   assert.match(fixtureLabel[4],/^[HA]$/)
   const perspective=home?'9–0':'0–9'
   const matchPrefix=fixtureLabel.slice(0,5).join(' · ')
   await hit(details)
   await hit(centre.getByRole('button',{name:'Watch Match',exact:true}))
   const playback=p.getByRole('dialog',{name:'Fixture playback'})
   await playback.waitFor()
   await p.getByText('Saved · Revision 8',{exact:true}).waitFor()
   await hit(playback.getByRole('button',{name:'Skip to result'}))
   await hit(playback.getByRole('button',{name:'Match report'}))
   await hit(centre.getByRole('button',{name:'Close match centre'}))
   const watched=schedule.locator('.club-schedule-row')
     .filter({has:p.getByRole('button',{name:opponent,exact:true})})
     .getByRole('button',{name:new RegExp('^Match details · .* · '+fixtureDate+' · ')})
   assert(await watched.evaluate(el=>document.activeElement===el),'Return focus to the watched fixture')
   assert(await watched.evaluate(el=>{
     const box=el.closest('[role=region]').getBoundingClientRect()
     const row=el.getBoundingClientRect()
     return row.top>=box.top&&row.bottom<=box.bottom
   }),'Watched fixture must remain visible')
   await hit(watched)
   await centre.getByRole('button',{name:'Edit result',exact:true}).click()
   await centre.getByLabel('Home goals').fill('9')
   await centre.getByLabel('Away goals').fill('0')
   await centre.getByRole('button',{name:'Save score'}).click()
   await p.getByText('Saved · Revision 9',{exact:true}).waitFor()
   await centre.getByRole('button',{name:'Close match centre'}).click()
   // The editable score is visible and labelled. No W/L or position
   // change is effective until the calendar has played through matchday.
   assert.equal(await watched.innerText(),'Predetermined\n'+perspective)
   assert.equal(await watched.getAttribute('aria-label'),matchPrefix+' · Predetermined · '+perspective)
   assert.equal(await details.getAttribute('aria-label'),await watched.getAttribute('aria-label'))
   await profile.getByRole('button',{name:'History',exact:true}).click()
   const before=await selected.innerText()
   assert((await selected.locator('strong').first().innerText())<fixtureDate)
   const totals=text=>text.match(/#\d+ · (\d+) pts · (\d+) played/).slice(1).map(Number)
   const [points,played]=totals(before)
   await p.keyboard.press('Escape')
   await profile.waitFor({state:'hidden'})
   assert.equal(await clock.getAttribute('datetime'),'2026-01-04')
   if(!await target.isVisible())await p.locator('.club-advance-options summary').click()
   await target.fill(fixtureDate)
   await click('Play through date')
   await p.getByText('Saved · Revision 10',{exact:true}).waitFor()
   assert.equal(await clock.getAttribute('datetime'),new Date(Date.parse(fixtureDate)+86400000).toISOString().slice(0,10))
   await opener.click()
   await profile.getByRole('button',{name:'Fixtures',exact:true}).click()
   const updated=watched.filter({hasText:perspective})
   assert.equal(await updated.count(),1)
   const editedMatch=await updated.getAttribute('aria-label')
   assert.equal(editedMatch,matchPrefix+' · Completed · '+(home?'W':'L')+' · '+perspective)
   await profile.getByRole('button',{name:'History',exact:true}).click()
   const after=await selected.innerText()
   assert.equal(await selected.locator('strong').first().innerText(),fixtureDate)
   assert.match(after,/9–0/)
   assert.deepEqual(totals(after),[points+(home?3:0),played+1])
   await profile.getByRole('button',{name:'Elo',exact:true}).click()
   await profile.getByRole('img',{name:'League elo by recorded match date'}).waitFor()
   assert.match(await selected.innerText(),/\d+\.\d Elo/)
   await fits()
   const previous=await profile.getByLabel('Position history season').inputValue()
   const club=await opener.getAttribute('aria-label')
   const reopenEditedSeason=async()=>{
     await p.locator('.club-standings:visible').getByRole('button',{name:club,exact:true}).first().click()
     await profile.getByRole('button',{name:'History',exact:true}).click()
     await profile.getByLabel('Position history season').selectOption(previous)
     await profile.getByRole('img',{name:'League position by recorded match date'}).waitFor()
     const slider=profile.getByRole('slider',{name:'History date'})
     const dayIndex=await profile.locator('details tbody tr').evaluateAll((rows,date)=>rows.findIndex(r=>r.cells[0].textContent===date),fixtureDate)
     assert(dayIndex>=0)
     await slider.fill(String(dayIndex))
     assert.equal(await slider.getAttribute('aria-valuetext'),fixtureDate)
     assert.match(await selected.innerText(),/9–0/)
     await profile.getByRole('button',{name:'Fixtures',exact:true}).click()
     await profile.getByLabel('Fixture season').selectOption(previous.split('/')[1])
     assert.equal(await updated.count(),1)
     const completed=await updated.getAttribute('aria-label')
     assert.match(completed,/ · Completed · [WL] · /)
     assert.equal(completed,editedMatch)
     assert.equal(await schedule.locator('[data-next]').count(),0)
     await inspectMatch()
     await fits()
   }
   await p.keyboard.press('Escape')
   await profile.waitFor({state:'hidden'})
   await click('+1 Season')
   const rolledOver=p.getByText('Saved · Revision 11',{exact:true})
   await rolledOver.waitFor({timeout:120000})
   await reopenEditedSeason()
   await p.reload()
   await p.getByRole('navigation',{name:'Game mode'}).getByRole('button',{name:'Clubs',exact:true}).click()
   await p.getByText(/^Continue a timeline/).click()
   await click(/^Club UI QA/)
   await rolledOver.waitFor()
   await nav.getByRole('button',{name:'Club competitions'}).click()
   await tab.getByRole('button',{name:'Table',exact:true}).click()
   await reopenEditedSeason()
   console.log(width+'px · edited fixture retained after rollover and reload:',editedMatch)
   assert.deepEqual(errors,[]);
   console.log(width+'px · club shell, form, crests, match centre, edit, rankings, settings, schedule and playback passed');
  }finally{await context.close()}
 }
}finally{await browser?.close();server.httpServer.close()}
