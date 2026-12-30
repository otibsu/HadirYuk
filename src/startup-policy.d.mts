export type KeyKind='missing'|'publishable'|'anon'|'secret'|'invalid';
export type StartupConfig={ok:true;code:'READY';message:'';url:string;key:string}|{ok:false;code:'KEY_SECRET'|'KEY_INVALID'|'CONFIG_MISSING'|'URL_INVALID';message:string};
export function keyKind(raw:unknown):KeyKind;
export function readStartupConfig(urlValue:unknown,keyValue:unknown):StartupConfig;
export function sessionStorageOrNull(win:Pick<Window,'sessionStorage'>|undefined):Storage|null;
