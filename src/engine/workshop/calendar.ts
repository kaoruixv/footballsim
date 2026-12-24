import {check} from './match'

export const day = (date: string, n = 0) => new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10)
export function validDate(date: string) {
  check(/^\d{4}-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && day(date) === date, 'Invalid date ' + date)
}
