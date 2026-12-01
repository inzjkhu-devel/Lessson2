import type {Plan,Topic,Scenario,Version} from './model';
export function metrics(plan:Plan):{total:number;done:number;cancelled:number;recovered:number;available:number;deficit:number};
export function topology(topics:Topic[]):Topic[]|null;
export function recover(plan:Plan,limit?:number):{scenarios:Scenario[];issues:string[];deficit:number};
export function approve(plan:Plan,scenario:Scenario):Plan;
export function cancel(plan:Plan,id:string,hours:number,reason:string,transfer?:boolean,notes?:string):Plan;
export function undo(history:Version[],current:Plan):{plan:Plan;history:Version[];original?:Plan};