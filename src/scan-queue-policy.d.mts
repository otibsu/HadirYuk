import type {Queued} from './queue';
export function validQR(value:unknown):boolean;
export function validDevice(value:unknown):boolean;
export function queueDay(value:string):string;
export function scoped(rows:Queued[],schoolId:string,uid:string):Queued[];
export function enqueueDecision(rows:Queued[],event:Queued):'added'|'duplicate'|'full';
export function errorKind(code:unknown,online:boolean):'retry'|'review';
export function queueGroups(rows:Queued[]):{id:string;pending:number;failed:number}[];
