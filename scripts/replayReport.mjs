import {readFileSync} from 'node:fs';
import {createServer} from 'vite';

const [file,competition,edition,zoneId] = process.argv.slice(2);
if (!file || !competition || !edition || !zoneId) {
  console.error('Usage: npm run replay:report -- timeline.json WORLD_CUP 2022 zone_UEFA');
  process.exitCode = 2;
} else {
  let server;
  try {
    const state = JSON.parse(readFileSync(file,'utf8'));
    const cup = [state.activeTournament,...(state.ongoingTournaments ?? []),...(state.tournaments ?? [])]
      .find(t => t?.type===competition && t.year===Number(edition) && t.qualificationZones?.some(z => z.id===zoneId));
    if (!cup) throw new Error('This timeline has no matching tournament and qualifying zone.');
    server = await createServer({server:{middlewareMode:true,hmr:false,ws:false},appType:'custom'});
    const {qualifyingReplayReport} = await server.ssrLoadModule('/src/engine/replayReport.ts');
    const zone = cup.qualificationZones.find(z => z.id===zoneId);
    const report = qualifyingReplayReport(competition,cup.year,zone,state.nations ?? {});
    console.log(competition,edition,zone.name);
    if (!report.covered) {
      console.log('No historical reference for this zone and edition.');
      process.exitCode = 2;
    } else if (report.finding) {
      const f = report.finding;
      console.log(f.kind+' · '+f.location+'\nHistorical · '+f.historical+'\nReplay · '+f.replay);
      process.exitCode = 1;
    } else {
      console.log(report.checked+' matching checkpoints.'+(report.pending ? ' Further checkpoints are pending.' : ''));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  } finally {
    await server?.close();
  }
}
