import type {TimelineState,SimulationStream} from '../types';

type World = Pick<TimelineState,'settings'|'customStadiums'|'playerRatingOffsets'|'startYear'>;
function rules(world?:World,naturalOnly=true,legacyQualificationDraws=false,startYear=world?.startYear) {
  return Object.freeze({
    naturalOnly,
    startYear,
    legacyQualificationDraws,
    ranking:world?.settings.tiebreakerOverride ?? 'ERA_AUTO',
    venues:world?.customStadiums ?? [],
    ratings:world?.playerRatingOffsets ?? {},
  });
}
type Context = Readonly<{seed?:number; rules:ReturnType<typeof rules>; random:()=>number; identifier:()=>number}>;

// A synchronous bridge for the original positional engine APIs. Scope belongs to
// one command, including nested calls. Workers never patch the platform RNG.
let current:Context|undefined;
export const simulationRules=()=>current?.rules;
export const simulationRandom=()=>current ? current.random() : Math.random();
export const simulationId=()=>current ? current.identifier() : Date.now();

function scoped<T>(context:Context, operation:()=>T):T {
  const parent=current;
  try {
    current=context;
    const value=operation();
    if(value instanceof Promise) throw new Error('Simulation commands must finish synchronously.');
    return value;
  } finally {current=parent}
}

// Refresh rule inputs after a calendar change while continuing the same stream.
export function withWorld<T>(world:World,operation:()=>T,naturalOnly=current?.rules.naturalOnly??true):T {
  return scoped({seed:current?.seed,random:current?.random??Math.random,identifier:current?.identifier??Date.now,
    rules:rules(world,naturalOnly,current?.rules.legacyQualificationDraws??false,world.startYear??current?.rules.startYear)},operation);
}

// Pin the previously recorded shared qualification behavior per command.
export function withLegacyQualificationDraws<T>(legacy:boolean,operation:()=>T):T {
  return scoped({seed:current?.seed,random:current?.random??Math.random,identifier:current?.identifier??Date.now,
    rules:Object.freeze({...(current?.rules??rules()),legacyQualificationDraws:legacy})},operation);
}

export function stream(seed:number):SimulationStream {
  return {version:1,seed:seed>>>0,cursor:seed>>>0,sequence:0};
}

// Reservations must not consume the next chronological fixture's random
// numbers or identifiers. Regeneration advances only this fixture's revision.
export function withPrediction<T>(key:string, revision:number, operation:()=>T):T {
  let cursor=current?.seed??0;
  for(const char of key+'#'+revision)cursor=Math.imul(cursor^char.charCodeAt(0),16777619);
  let sequence=0;
  return scoped({rules:current?.rules??rules(),seed:cursor>>>0,identifier:()=>++sequence,
    random:()=>{
      cursor=(Math.imul(cursor,1664525)+1013904223)>>>0;
      return cursor/4294967296;
    }},operation);
}

// Legacy timelines need no migration or change to a completed result. Derive
// the first seed from saved identity so two imports can continue identically.
export function streamFor(state:TimelineState):SimulationStream {
  if(state.simulation) return state.simulation;
  let seed=state.currentYear;
  for(const char of state.scenarioId+'|'+state.chronicle?.[0]?.id+'|'+state.tournaments?.length)
    seed=Math.imul(seed^char.charCodeAt(0),16777619);
  return stream(seed);
}

function execute(world:World|undefined,initial:SimulationStream,operation:()=>TimelineState){
  let {cursor,sequence}=initial;
  const next=scoped(Object.freeze({
    seed:initial.seed,rules:rules(world),
    random:()=>{
      cursor=(Math.imul(cursor,1664525)+1013904223)>>>0;
      return cursor/4294967296;
    },
    // Generating an ID must never use a draw from the match stream.
    identifier:()=>initial.seed*1000000+(++sequence),
  }),operation);
  if(next===world) return next;
  return {...next,nationalPolicy:2 as const,simulation:{...initial,cursor,sequence}};
}

export function startTimeline(create:()=>TimelineState,seed=crypto.getRandomValues(new Uint32Array(1))[0]){
  return execute(undefined,stream(seed),create);
}

export function runCommand(state:TimelineState,operation:(state:TimelineState)=>TimelineState){
  return execute(state,streamFor(state),()=>operation(state));
}

// Direct CLI entry points also accept a seeded state. Within an existing
// transaction the caller commits its cursor once, after all steps succeed.
export function continueTimeline(state:TimelineState,operation:(state:TimelineState)=>TimelineState){
  return state.simulation && !current ? runCommand(state,operation) : operation(state);
}

// Existing fast-forward checkpoints restart a season from this exact LCG seed.
// Keep their annual stream separate from the interactive timeline.
export function runSeason(state:TimelineState,operation:()=>TimelineState){
  const seed=state.forward!.seed ^ Math.imul(state.currentYear,2654435761);
  const next=execute(state,stream(seed),operation);
  return {...next,nationalPolicy:2 as const,simulation:state.simulation};
}
