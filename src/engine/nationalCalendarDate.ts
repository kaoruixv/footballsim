import {firstStartDate,lastStartDate} from './club/calendarOrigin';
import {MAX_TIMELINE_YEAR} from '../data/timelineYears';
export {firstStartDate,lastStartDate};
export const lastNationalDate=MAX_TIMELINE_YEAR+'-12-31';
export function isCalendarDate(date:unknown):date is string{
  return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
}
export function isNationalStartDate(date:unknown):date is string{
  return isCalendarDate(date)&&date>=firstStartDate&&date<=lastStartDate;
}
