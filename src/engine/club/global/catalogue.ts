export const cups={
  'AFC.elite':['AFC Champions League Elite',24],
  'AFC.two':['AFC Champions League Two',32],
  'AFC.challenge':['AFC Challenge League',20],
  'CAF.cl':['CAF Champions League',16],
  'CAF.cc':['CAF Confederation Cup',16],
  'CCAF.cc':['Concacaf Champions Cup',27],
  'CCAF.central':['Concacaf Central American Cup',20],
  'CCAF.caribbean':['Concacaf Caribbean Cup',10],
  'CONM.lib':['Copa Libertadores',47],
  'CONM.sud':['Copa Sudamericana',44],
  'CONM.rec':['Recopa Sudamericana',2],
  'OFC.pro':['OFC Professional League',8],
  'OFC.cl':["OFC Men's Champions League",8]
} as const
export type Cup=keyof typeof cups
export const continental=(code:string):code is Cup=>Object.hasOwn(cups,code)
export const season=(code:string,y:number)=>/^(AFC|CAF)\./.test(code)?(y-1)+'-'+String(y).slice(-2):String(y)
export const upstream:Partial<Record<Cup,Cup[]>>={
  'AFC.two':['AFC.elite'],'AFC.challenge':['AFC.elite','AFC.two'],
  'CONM.lib':['CONM.sud'],'CONM.sud':['CONM.lib'],'CONM.rec':['CONM.lib','CONM.sud'],
  'CAF.cc':['CAF.cl'],
  'CCAF.cc':['CCAF.central','CCAF.caribbean']
}
export type RecordGame=[string,string,string,number?,number?,[number,number]?]
export type Opening={
  rollover?:true
  pathways?:2
  centralPerformance?:'finalists-v1'
  regionalPools?:import("./january").JanuaryPools
  regional?:import('./regional').Regional
  professional?:'ofc-licensing-2027'
  calendar?:2027
  ocean?:Record<string,string[]>
  north?:import('./north').NorthScenario
  south?:import('./south').SouthScenario
  january?:import('./january').JanuaryPools
  qualifying?:RecordGame[]
  next?:string[]
  access?:import('./continental').Access[]
  games:Record<string,RecordGame[]>
  field:string[]
}
