import {check} from '../engine/club/match'
import {validDate} from '../engine/club/calendar'

export const kinds = {groups:'Group stage', league:'Round robin', phase:'League phase', cup:'Knockout', playoff:'Playoff round'}
export const draws = {seeded:'Seed by Elo', ranked:'Seed by list position', random:'Random', manual:'Manual order', pots:'Custom pots', regional:'Regional'}
export const criteria = {gd:'Goal difference', gf:'Goals scored', won:'Wins', headPoints:'Head-to-head points',
  headAwayGoals:'Head-to-head away goals',awayWins:'Away wins',headGd:'Head-to-head difference', headGoals:'Head-to-head goals', awayGoals:'Away goals', oppPoints:'Opponent points'}
export const limits = {teams:128, stages:12, fixtures:4096, bytes:65536}
export type Kind = keyof typeof kinds
export type Entry = {id:string; entry:string; pot:number; region:string}
export type Path = {from:string; rank:number; through:number; skip:number; take:number}
export type Swap = {upper:string; lower:string; count:number}
export type Stage = {
  id:string; name:string; kind:Kind; paths:Path[]; groups:number; games:number
  legs:1|2; draw:keyof typeof draws; separate:boolean; awayGoals:boolean
  trophy:boolean; neutral:boolean; third:boolean; replay:boolean; extra:boolean; penalties:boolean
  carry:'reset'|'half'|'full'; offset:number
}
export type Template = {
  version:1; name:string; seed:number; start:string; interval:number; frequency:number
  teams:Entry[]; hosts:string[]; venues:string[]; neutral:boolean
  points:[number,number,number]; order:(keyof typeof criteria)[]; rated:boolean
  stages:Stage[]; swaps:Swap[]
}

type Rule = (v:unknown, path:string)=>void
const integer=(min:number,max:number):Rule=>(v,p)=>check(typeof v==='number' && Number.isSafeInteger(v) && v>=min && v<=max,
  p+' must be a whole number from '+min+' to '+max+'.')
const flag:Rule=(v,p)=>check(typeof v==='boolean',p+' must be true or false.')
const label=(length:number,empty=false):Rule=>(v,p)=>check(typeof v==='string' && v.length<=length &&
  (empty || v.trim()) && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(v),p+' needs plain text up to '+length+' characters.')
const key:Rule=(v,p)=>check(typeof v==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,79}$/.test(v)
  && !Object.hasOwn(Object.prototype,v),p+' is not a valid ID.')
const oneOf=(values:unknown[]):Rule=>(v,p)=>check(values.includes(v),p+' must be one of '+values.join(', ')+'.')
const list=(rule:Rule,min:number,max:number):Rule=>(v,p)=>{
  check(Array.isArray(v) && v.length>=min && v.length<=max,p+' requires '+min+'–'+max+' entries.')
  v.forEach((item,i)=>rule(item,p+'['+(i+1)+']'))
}
function record<T>(fields:Record<keyof T,Rule>):Rule {
  return (v,p)=>{
    check(v && typeof v==='object' && Object.getPrototypeOf(v)===Object.prototype,p+' must be an object.')
    for(const k of Object.keys(v))check(Object.hasOwn(fields,k),p+' contains an unsupported field.')
    for(const k in fields){
      check(Object.hasOwn(v,k),p+' is missing '+k+'.')
      fields[k]((v as T)[k],p+'.'+k)
    }
  }
}
const size=integer(1,limits.teams)
const shape=record<Template>({
  version:oneOf([1]),name:label(80),seed:integer(0,0xffffffff),start:label(10),interval:integer(1,30),frequency:integer(0,10),
  teams:list(record<Entry>({id:key,entry:key,pot:size,region:label(32,true)}),2,limits.teams),
  hosts:list(key,0,limits.teams),venues:list(label(60),0,64),neutral:flag,rated:flag,
  points:list(integer(-10,20),3,3),order:list(oneOf(Object.keys(criteria)),0,10),
  stages:list(record<Stage>({
    id:key,name:label(48),kind:oneOf(Object.keys(kinds)),groups:integer(1,64),games:size,legs:oneOf([1,2]),
    draw:oneOf(Object.keys(draws)),separate:flag,awayGoals:flag,trophy:flag,neutral:flag,third:flag,replay:flag,extra:flag,penalties:flag,
    offset:integer(-1,5000),carry:oneOf(['reset','half','full']),
    paths:list(record<Path>({from:key,rank:size,through:size,skip:integer(0,127),take:integer(0,128)}),0,24)
  }),1,limits.stages),
  swaps:list(record<Swap>({upper:key,lower:key,count:size}),0,11)
})
export function distinct(values:string[],label:string){
  check(new Set(values).size===values.length,'Duplicate '+label+'.')
}
export function assertShape(value:unknown):asserts value is Template {
  shape(value,'Competition')
  const t=value as Template
  validDate(t.start)
  check(t.start>='1800-01-01' && t.start<'9900-01-01','Choose a date from 1800 through 9899.')
  distinct(t.teams.map(e=>e.id),'team')
  distinct(t.stages.map(s=>s.id),'stage ID')
  distinct(t.venues.map(v=>v.trim().toLowerCase()),'venue')
  distinct(t.hosts,'host')
  distinct(t.order,'tiebreaker')
  check(t.hosts.every(id=>t.teams.some(e=>e.id===id)),'Each host must be a participant.')
  check(t.neutral || (!t.hosts.length && !t.venues.length),'Choose central grounds to use hosts or named venues.')
  check(t.points[0]>t.points[1] && t.points[1]>=t.points[2],'Win points must exceed draw points. Draws cannot earn less than losses.')
}
export function decode(raw:string):Template {
  check(new TextEncoder().encode(raw).length<=limits.bytes,'Use a template no larger than 64 KiB.')
  let value:unknown
  try { value=JSON.parse(raw) } catch {throw new Error('This file is not valid JSON.')}
  assertShape(value)
  return value
}
export const knockout=(s:Stage)=>s.kind==='cup'||s.kind==='playoff'
export const entry=(id:string,stage='s1'):Entry=>({id,entry:stage,pot:1,region:''})
export function stage(id:string,kind:Kind,name=kinds[kind],paths:Path[]=[]):Stage {
  return {id,name,kind,paths,groups:2,games:4,legs:1,draw:'seeded',separate:false,awayGoals:false,trophy:true,neutral:false,third:false,
    replay:false,extra:true,penalties:true,carry:'reset',offset:-1}
}
export const path=(from:string,rank=1,through=rank,take=0,skip=0):Path=>({from,rank,through,take,skip})
