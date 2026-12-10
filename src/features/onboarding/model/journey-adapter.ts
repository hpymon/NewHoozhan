import type { Journey } from '../api/onboarding-api';
import type { JourneyState, LearningPath } from './onboarding';
import type { Person } from '../../session/model/roles';
export function emptyState(paths:LearningPath[]=[]):JourneyState{return {paths:Object.fromEntries(paths.map(p=>[p.job,p])),resources:[],done:{},read:{},overrides:{}};}
export function addJourney(state:JourneyState,id:string,j:Journey){if(j.path)Object.defineProperty(state.paths,j.path.job,{value:j.path,enumerable:true,writable:true,configurable:true});state.done[id]=j.done;state.read[id]=j.read;state.overrides[id]=j.stages.flatMap(s=>s.tasks.filter(t=>t.custom));state.resources=[...new Map([...state.resources,...j.resources].map(r=>[r.id,r])).values()];return state;}
export function personFor(id:string,name:string,job:string):Person{return {id,name,job,appRole:'new',team:'',leader:'',mentor:'',start:'',employeeCode:''};}
