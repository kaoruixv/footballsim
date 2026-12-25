import dates from './historical/nationalBirths.json'

// Supplemental evidence supplies only missing dates. It grants no caps,
// eligibility window or additional nationality.
export function nationalBirth(id:string):string|undefined {
  return Object.hasOwn(dates,id) ? dates[id as keyof typeof dates] : undefined
}
