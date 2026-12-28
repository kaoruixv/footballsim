import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';

const hints:Record<string,string>={
  pos:'Current position after points and the competition’s tiebreakers. Arrows show movement since the previous matchday.',
  team:'Select a team to see its squad, results and honours.',
  pld:'Matches counted in this table. Annulled results are excluded.',
  w:'Wins in the group.',d:'Draws in the group.',l:'Losses in the group.',
  gf:'Goals scored in counted matches.',ga:'Goals conceded in counted matches.',
  gd:'Goal difference equals goals scored minus goals conceded.',
  gr:'Goal ratio divides goals scored by goals conceded. No goals conceded gives infinity if the team has scored.',
  pts:'Points from wins and draws under this edition’s rules. A draw earns one point.',
  qualification:'Shows the route to the next stage. Some places depend on results across several groups.',
  elo:'Strength estimate updated after rated games. Beating a strong opponent is usually worth more.',
  prestige:'A measure of international pedigree based on past achievements. Open the team for its breakdown.',
  'fifa pts':'The simulator’s FIFA-style points estimate. This ranking can differ from Elo.',
  'uefa coeff':'European coefficient that weights recent competition cycles more heavily.',
  'fifa affiliation':'First year of membership in the simulator’s association records.',
  'all titles':'Titles credited to the association across competitions.',wc:'World Cup titles.',
  ovr:'Overall player ability in the selected era. Squad estimates fill gaps in the historical record.',
  xg:'Derived chance estimate using scoring intensity and the final score. This is a match summary, independent of how extra time is simulated.',
  possession:'Share of simulated possession so far. The split can swing sharply early in the game.',
  shots:'Attempts on goal, including attempts that missed the target.',
  'on target':'Shots that scored or were stopped by the goalkeeper.',
  corners:'Corner kicks awarded to each side.', 'yellow cards':'Cautions shown during this match.',
  'red cards':'Dismissals, including players sent off for a second caution.',
  'match stats':'Bars compare the two teams. The numbers above them are the actual totals.',
  highlights:'Goals, cards, substitutions, injuries and period changes. Choose All events for attempts and corners.',
  'all events':'Includes saves, missed chances and corners as well as major highlights.',
  'playback speed':'Cycle between 1×, 2× and 4×. A 90-minute match takes about 11 seconds at 1×.',
  'next highlight':'Jump to the next event in the selected feed. A paused match stays paused.',
  'skip to result':'Reveal the recorded result immediately. Playback never rerolls a fixture.',
  'sim remaining matchday':'Play the outstanding fixtures in this matchday.',
  'historical host drift':'At zero, host selection follows recorded hosts where available. Higher settings give the vote more influence.',
  'chaos / upset factor':'Increases variation in match performance and gives underdogs more opportunities.',
  'annual elo drift':'Controls the annual pull toward each team’s historical strength. Zero disables annual pullback. Match results still change Elo.',
  'host advantage':'Extra strength when playing at home. Venue and travel can also affect the matchup.',
  'goal scoring rate':'Scales expected goals for both teams. A value of 1 keeps the era baseline.',
  'era strength disparity scaling':'Adjusts how strongly differences in team strength affect scoring in different eras.',
  'group tiebreaker rule':'Sets how equal points are resolved in new draws. Head-to-head compares the entire tied group first.',
  'world cup sizing mode':'Use historical expansion, a fixed field or your own timeline to set the finals size.',
  'tournament hub':'Start an edition, resume a parked tournament or change competition rules.',
  'hold congress host vote':'Run a host vote for this edition. Review its winner or choose a host manually before starting.',
  'sim zone':'Play this region’s remaining fixtures and prepare the next qualifying round when available.',
  'sim all qualifiers':'Play across regions until the draw or a review needs your input.',
  'sim all playoffs':'Finish all remaining qualification playoff rounds.',
  'swap teams':'Choose two entrants to exchange their draw positions. Check which results will be cleared before confirming.',
  'fixtures':'Open this group’s fixture list alongside the table.',
  'watch next fixture':'Simulate the next game and reveal its recorded events in the match viewer.',
  'host bidding':'Run a hosting vote and compare the shortlisted bids before starting a tournament.',
  'archive games':'Revisit completed tournaments, results, standings and individual matches.',
  'chronicle & trophies':'Review the timeline of events and the honours won by each association.',
  'world rankings':'Compare team strength, ranking points, prestige and European coefficients.',
  'world & what-if':'Change future events or create an alternate history for the current timeline.',
  'world map':'Explore football territories for the selected year. Switch lenses to compare strength, titles and tournament results.',
  'metrics & formulas':'See how the simulator calculates ratings, match probabilities and player awards.',
  'save and recovery':'Check the latest save, recover a previous checkpoint or download a portable timeline.',
  'interface colors':'Preview a palette or adjust individual colours. The choice is stored on this device.',
  'fast-forward 12 years':'Simulate seasons automatically with recoverable checkpoints. Finish active competitions first.',
  'next event':'Jump to the next enabled competition on the calendar.',
  'custom cups':'Build a tournament with your own field, hosts, qualifying places and format.',
  'park to calendar':'Keep the current competition in progress and resume it from the calendar.',
  'sim matchday':'Play the next available matchday and update the table.',
  'sim group':'Play the remaining fixtures in this group only. Other groups and the next round wait for you.',
  'sim all groups':'Finish the remaining group fixtures before generating the next stage.',
  'generate knockout':'Lock completed group standings and advance the qualifying teams.',
  'british home championship':'The four Home Nations play a single table. Early eligibility is independent of FIFA membership.',
  'confederations':'Colours show regional football membership. Inactive and map-only territories have no playable team here.',
  'world elo':'Colour teams by their current strength rating.',trophies:'Compare trophy totals by association.',
  'tournament results':'Colour each team by its furthest stage in the selected competition.',
  willingness:'Estimated readiness to travel. It affects the draw weight, not team strength.',
  weight:'Relative chance in each remaining draw. This is not a guaranteed invitation.',
  'full table':'Expand the compact standings to see additional columns.',
  'fixed league phase':'Every team plays the same number of matches. Opponents are drawn before the first game.',
};
hints['expected goals']=hints.xg;
hints['derived xg']=hints.xg;
hints['host boost']=hints['host advantage'];
hints['goal pace']=hints['goal scoring rate'];
hints['annual rating drift']=hints['annual elo drift'];
hints['team strength drift rate']=hints['annual elo drift'];
hints['historical drift']=hints['historical host drift'];
hints['host historical drift']=hints['historical host drift'];
hints['upset factor']=hints['chaos / upset factor'];
hints['scoring rate']=hints['goal scoring rate'];
const normalize=(label:string)=>label.toLowerCase().replace(/\s+/g,' ').replace(/\s*\(?\d+\)?$/,'').trim();

export function helpHint(label:string):string|undefined{
  return hints[normalize(label)];
}

// A focusable metric name doubles as its touch target. No additional table column.
export function HelpText({children}:{children:string}){
  const hint=helpHint(children);
  if(!hint) return <>{children}</>;
  return <span className="help-term" role="button" tabIndex={0} data-hint={hint}
    aria-description={hint} onKeyDown={e=>{
      if(e.key===' '||e.key==='Enter'){e.preventDefault();e.currentTarget.click()}
    }}>{children}</span>;
}

export function FeatureHelp(){
  const [anchor,setAnchor]=useState<{node:HTMLElement;text:string}|null>(null);
  const tip=useRef<HTMLDivElement>(null);
  const id=useId();
  useEffect(()=>{
    let timer=0;
    let current:HTMLElement|null=null;
    const hide=()=>{clearTimeout(timer);current=null;setAnchor(null)};
    const show=(event:Event,delay:number)=>{
      const target=event.target;
      const node=target instanceof Element?target.closest<HTMLElement>('[data-hint],th,button,select,input,summary'):null;
      if(!node){hide();return}
      if(current===node&&delay) return;
      const labels=[node.getAttribute('aria-label'),node.title,node.textContent];
      const text=node.dataset.hint||labels.map(k=>k&&helpHint(k)).find(Boolean);
      hide();
      if(!text) return;
      current=node;
      timer=window.setTimeout(()=>{if(node.isConnected)setAnchor({node,text})},delay);
    };
    const hover=(e:PointerEvent)=>{if(e.pointerType!=='touch')show(e,330)};
    const focus=(e:FocusEvent)=>show(e,0);
    const out=(e:Event)=>{if(current&&e instanceof MouseEvent&&e.relatedTarget instanceof Node&&current.contains(e.relatedTarget))return;hide()};
    const press=(e:MouseEvent)=>{
      if(e.target instanceof Element&&e.target.closest('[data-hint]'))show(e,0);
      else hide();
    };
    const escape=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&current){
        if(tip.current&&current.matches('[data-hint]')){e.stopPropagation();e.preventDefault()}
        hide();
      }
    };
    document.addEventListener('pointerover',hover);
    document.addEventListener('pointerout',out);
    document.addEventListener('focusin',focus);
    document.addEventListener('focusout',out);
    document.addEventListener('click',press,true);
    document.addEventListener('keydown',escape,true);
    window.addEventListener('scroll',hide,true);
    window.addEventListener('resize',hide);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('pointerover',hover);
      document.removeEventListener('pointerout',out);
      document.removeEventListener('focusin',focus);
      document.removeEventListener('focusout',out);
      document.removeEventListener('click',press,true);
      document.removeEventListener('keydown',escape,true);
      window.removeEventListener('scroll',hide,true);
      window.removeEventListener('resize',hide);
    };
  },[]);
  useLayoutEffect(()=>{
    const el=tip.current;
    if(!anchor||!el)return;
    const node=anchor.node,box=node.getBoundingClientRect();
    const x=Math.max(8,Math.min(innerWidth-el.offsetWidth-8,box.left+(box.width-el.offsetWidth)/2));
    const y=box.bottom+el.offsetHeight+10<innerHeight?box.bottom+7:Math.max(8,box.top-el.offsetHeight-7);
    el.style.left=x+'px';el.style.top=y+'px';
    const prior=node.getAttribute('aria-describedby');
    node.setAttribute('aria-describedby',[prior,id].filter(Boolean).join(' '));
    const watcher=new MutationObserver(()=>{if(!node.isConnected)setAnchor(null)});
    watcher.observe(document.body,{childList:true,subtree:true});
    return ()=>{watcher.disconnect();if(prior)node.setAttribute('aria-describedby',prior);else node.removeAttribute('aria-describedby')};
  },[anchor,id]);
  return anchor?createPortal(<div role="tooltip" id={id} ref={tip} className="feature-tip">{anchor.text}</div>,
    anchor.node.closest('dialog')??document.body):null;
}
