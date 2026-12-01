export type Locale='kk'|'ru'|'en';
export type Topic={id:string;title:string;section:string;goals:string;hours:number;min:number;priority:number;difficulty:number;deps:string[];kind:string};
export type Lesson={id:string;topic:string;date:string;hours:number;status:'planned'|'done'|'cancelled'|'recovered';fixed?:boolean;reason?:string;transfer?:boolean;notes?:string;actual?:string};
export type Plan={subject:string;className:string;term:string;topics:Topic[];lessons:Lesson[];slots:{date:string;extra:boolean}[];blocked:string[];schoolEvents?:{date:string;name:string;kind:'holiday'|'vacation'|'event'}[];dailyLimit:number};
export type Scenario={mode:string;moved:number;extra:number;changed:number;completion:number;end:string;scheduled:Lesson[];score:number};
export type Version={date:string;action:string;plan:Plan;original?:Plan};
export type Profile={name:string;school:string;subject:string;classes:string;language:string;year:string};
export type WorkspaceData={plan:Plan;original:Plan;history:Version[];profile:Profile};