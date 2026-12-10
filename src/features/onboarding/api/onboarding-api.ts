import { z } from 'zod';
import { apiClient, toApiError } from '@/shared/api/client';
import { useAuthStore } from '@/features/session/model/auth-store';
import { addJourney, emptyState, personFor } from '../model/journey-adapter';
export { addJourney, emptyState, personFor } from '../model/journey-adapter';
const task = z.object({id:z.string(),title:z.string(),stageId:z.string(),resourceIds:z.array(z.string()),custom:z.boolean()});
const stage = z.object({id:z.string(),title:z.string(),subtitle:z.string(),tasks:z.array(task)});
const path = z.object({id:z.string(),job:z.string(),title:z.string(),stages:z.array(stage)});
const resource = z.object({id:z.string(),docId:z.string(),title:z.string(),time:z.string()});
const journey = z.object({assigned:z.boolean(),path:path.nullable(),stages:z.array(stage.extend({total:z.number(),count:z.number(),percent:z.number(),completed:z.boolean()})),resources:z.array(resource),done:z.array(z.string()),read:z.array(z.string()),total:z.number(),count:z.number(),percent:z.number(),finished:z.boolean(),activeIndex:z.number().optional(),completedStages:z.number().optional()});
const member = z.object({id:z.number().int(),name:z.string(),email:z.string(),roles:z.array(z.string())});
const report = z.object({user:z.object({id:z.number().int(),name:z.string(),email:z.string()}),job:z.string(),pathId:z.string(),total:z.number(),count:z.number(),percent:z.number(),finished:z.boolean()});
const document = z.object({id:z.string(),title:z.string(),published_version_id:z.string().nullable(),published_version:z.object({id:z.string(),version_number:z.number()}).nullable().optional()});
export type Journey = z.infer<typeof journey>;
export type PublishedDoc = z.infer<typeof document>;
export type Member = z.infer<typeof member>;
export type ReportRow = z.infer<typeof report>;
const enc = encodeURIComponent;
function headers(org: number) { const s=useAuthStore.getState(); if(s.organizationId!==org || !s.session) throw new Error('سازمان فعال تغییر کرده است.'); return {'X-Organization-ID':String(org)}; }
async function request<T>(org:number,method:string,url:string,schema:z.ZodType<T>,data?:unknown):Promise<T>{
  try { const res=await apiClient.request<unknown>({method,url,headers:headers(org),data}); return schema.parse(res.data); }
  catch(e){ if(e instanceof z.ZodError) throw new Error('ساختار پاسخ سرویس آنبوردینگ معتبر نیست.'); const mapped=toApiError(e); throw new Error(mapped.status===422?'اطلاعات ورودی معتبر نیست.':mapped.status===409?'تغییر مسیر تخصیص داده شده در این نسخه ممکن نیست.':mapped.message,{cause:e}); }
}
const base='/v1/onboarding';
export const onboardingApi={
  paths:(o:number)=>request(o,'GET',`${base}/paths`,z.array(path)),
  createPath:(o:number,job:string,title:string,stages: {id:string;title:string;subtitle:string}[])=>request(o,'POST',`${base}/paths`,path,{job,title,stages}),
  rename:(o:number,id:string,title:string)=>request(o,'PATCH',`${base}/paths/${enc(id)}`,path,{title}),
  saveTask:(o:number,p:string,s:string,t:string|undefined,title:string,resourceIds:string[])=>request(o,t?'PATCH':'POST',`${base}/paths/${enc(p)}/stages/${enc(s)}/tasks${t?`/${enc(t)}`:''}`,task,{title,resourceIds}),
  deleteTask:(o:number,p:string,s:string,t:string)=>request(o,'DELETE',`${base}/paths/${enc(p)}/stages/${enc(s)}/tasks/${enc(t)}`,z.unknown()),
  me:(o:number)=>request(o,'GET',`${base}/me`,journey),
  completion:(o:number,t:string,completed:boolean)=>request(o,'PUT',`${base}/me/tasks/${enc(t)}/completion`,journey,{completed}),
  read:(o:number,r:string,read:boolean)=>request(o,'PUT',`${base}/me/resources/${enc(r)}/read`,journey,{read}),
  members:(o:number)=>request(o,'GET','/v1/members',z.array(member)),
  report:(o:number)=>request(o,'GET',`${base}/reports/progress`,z.array(report)),
  person:(o:number,id:number)=>request(o,'GET',`${base}/people/${id}/journey`,journey),
  assign:(o:number,user_id:number,path_id:string)=>request(o,'POST',`${base}/path-assignments`,journey,{user_id,path_id:Number(path_id)}),
  customTask:(o:number,id:number,stageId:string,title:string,resourceIds:string[],t?:string)=>request(o,t?'PATCH':'POST',`${base}/people/${id}/custom-tasks${t?`/${enc(t)}`:''}`,task,t?{title,resourceIds}:{stageId,title,resourceIds}),
  async documents(o:number){const all:PublishedDoc[]=[];let page=1;for(;;){const result=await request(o,'GET',`/v1/documents?per_page=100&page=${page}`,z.object({data:z.array(document),last_page:z.number().int().positive()}));all.push(...result.data.filter(d=>d.published_version_id));if(page>=result.last_page) return all;page++;}},
  async download(o:number,id:string){const d=await request(o,'GET',`/v1/documents/${enc(id)}`,document);if(!d.published_version_id) throw new Error('نسخه منتشرشده موجود نیست.');const res=await apiClient.get<Blob>(`/v1/documents/${enc(id)}/versions/${enc(d.published_version_id)}/download`,{headers:headers(o),responseType:'blob'});const url=URL.createObjectURL(res.data);const a=documentGlobal().createElement('a');a.href=url;const disposition=res.headers['content-disposition'];const match=typeof disposition==='string'?/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i.exec(disposition):null;let filename=d.title;try{filename=match?.[1]?decodeURIComponent(match[1]):match?.[2]??filename;}catch{/* use title */}a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},
};
function documentGlobal(){return globalThis.document;}
export function useOnboardingScope(){const org=useAuthStore(s=>s.organizationId);const user=useAuthStore(s=>s.session?.user.id);return {org:org??0,user:user??0,key:['onboarding','api',org,user] as const};}
export async function managerSnapshot(o:number){const [paths,rows]=await Promise.all([onboardingApi.paths(o),onboardingApi.report(o)]);const people=rows.map(r=>personFor(String(r.user.id),r.user.name,r.job));const state=emptyState(paths);const journeys=await Promise.all(rows.map(r=>onboardingApi.person(o,r.user.id)));journeys.forEach((j,i)=>addJourney(state,String(rows[i]!.user.id),j));return {people,state,rows};}
