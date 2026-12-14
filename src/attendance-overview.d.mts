export type DailyRow=Record<string,unknown>;
export function shiftDate(date:string,offset:number):string;
export function weekDates(end:string):string[];
export function count(row:DailyRow|undefined,key:string):number;
export function dailyTotals(row:DailyRow|undefined):{students:number;staff:number;in:number;out:number;late:number};
export function shortDate(date:string):string;
export function longDate(date:string):string;
