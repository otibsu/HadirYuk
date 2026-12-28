import type {auth as primaryAuth} from './supabase';
type Auth=typeof primaryAuth;
export function requestRecovery(auth:Auth,email:string):Promise<string>;
export function verifyRecovery(auth:Auth,email:string,token:string,expectedUid?:string):Promise<{uid:string;factorId:string|null}>;
export function verifyRecoveryMfa(auth:Auth,email:string,uid:string,factorId:string,code:string):Promise<void>;
export function saveRecoveryPassword(auth:Auth,email:string,uid:string,password:string,confirmation:string):Promise<{signedOut:boolean}>;
