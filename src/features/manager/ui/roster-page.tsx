import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { onboardingApi, useOnboardingScope, type Member, type PublishedDoc } from '@/features/onboarding/api/onboarding-api';
import type { LearningPath } from '@/features/onboarding/model/onboarding';
import { initials } from '@/features/session/model/roles';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTrigger } from '@/shared/ui/dialog';
import { ErrorState, LoadingState } from '@/shared/ui/state';
import { formatNumber } from '@/shared/lib/utils';
import './roster.css';

function Assignment({member,paths,org,refresh}:{member:Member;paths:LearningPath[];org:number;refresh:()=>Promise<void>}){
  const [path,setPath]=useState('');const [busy,setBusy]=useState(false);
  async function assign(){if(!path||busy)return;setBusy(true);try{await onboardingApi.assign(org,member.id,path);await refresh();toast.success('مسیر تخصیص داده شد.');}catch(e){toast.error(e instanceof Error?e.message:'تخصیص ناموفق بود.');}finally{setBusy(false);}}
  return <div className="row wrap"><select aria-label={`مسیر ${member.name}`} value={path} onChange={e=>setPath(e.target.value)}><option value="">انتخاب مسیر</option>{paths.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select><Button size="sm" disabled={!path||busy} onClick={()=>{void assign();}}>تخصیص</Button></div>;
}
function CustomForm({member,org,docs,refresh}:{member:Member;org:number;docs:PublishedDoc[];refresh:()=>Promise<void>}){
  const {key}=useOnboardingScope();const query=useQuery({queryKey:[...key,'person',member.id],queryFn:()=>onboardingApi.person(org,member.id)});
  const [task,setTask]=useState('');const [stage,setStage]=useState('');const [title,setTitle]=useState('');const [ids,setIds]=useState<string[]>([]);const [busy,setBusy]=useState(false);
  if(query.isPending)return <LoadingState/>;
  if(query.isError||!query.data)return <ErrorState onRetry={()=>{void query.refetch();}}/>;
  const stages=query.data.stages;const custom=stages.flatMap(s=>s.tasks.filter(t=>t.custom));
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();if(!stage||!title.trim()||busy)return;setBusy(true);try{await onboardingApi.customTask(org,member.id,stage,title.trim(),ids,task||undefined);await refresh();await query.refetch();setTask('');setStage('');setTitle('');setIds([]);toast.success('فعالیت ذخیره شد.');}catch(e){toast.error(e instanceof Error?e.message:'ذخیره ناموفق بود.');}finally{setBusy(false);}}
  return <form className="stack" onSubmit={submit}><label>فعالیت اختصاصی<select value={task} onChange={e=>{const id=e.target.value,t=custom.find(item=>item.id===id);setTask(id);setStage(t?.stageId??'');setTitle(t?.title??'');setIds(t?.resourceIds??[]);}}><option value="">فعالیت جدید</option>{custom.map(t=><option key={t.id} value={t.id}>{t.title}</option>)}</select></label><label>ایستگاه<select required disabled={!!task||busy} value={stage} onChange={e=>setStage(e.target.value)}><option value="">انتخاب ایستگاه</option>{stages.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label><label>عنوان<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)}/></label><div className="stack" style={{maxHeight:200,overflowY:'auto'}}>{docs.map(d=><label className="row" key={d.id}><input type="checkbox" checked={ids.includes(d.id)} onChange={e=>{const checked=e.target.checked;setIds(old=>checked?[...old,d.id]:old.filter(id=>id!==d.id));}}/>{d.title}</label>)}</div><Button type="submit" variant="primary" disabled={busy||!stage||!title.trim()}>ذخیره فعالیت</Button></form>;
}
export function RosterPage(){
  const {org,key}=useOnboardingScope();const client=useQueryClient();
  const query=useQuery({queryKey:[...key,'roster'],queryFn:async()=>{const [members,paths,report,docs]=await Promise.all([onboardingApi.members(org),onboardingApi.paths(org),onboardingApi.report(org),onboardingApi.documents(org)]);return {members,paths,report,docs};}});
  if(query.isPending)return <LoadingState/>;
  if(query.isError||!query.data)return <ErrorState onRetry={()=>{void query.refetch();}}/>;
  const {members,paths,report,docs}=query.data;const refresh=()=>client.invalidateQueries({queryKey:key});
  return <section className="stack roster-page" aria-labelledby="roster-title"><header className="row wrap"><div className="grow"><span className="overline">هوژان / مدیر تیم</span><h1 id="roster-title">فهرست تیم</h1><p className="muted">اعضای واقعی سازمان و تخصیص مسیر یادگیری</p></div><span className="pill teal"><Users size={17} aria-hidden="true"/> {formatNumber(members.length)} نفر</span></header><div className="card roster-table-wrap"><table className="roster-table"><thead><tr><th>نام</th><th>نقش دسترسی</th><th>مسیر یادگیری</th><th>فعالیت اختصاصی</th></tr></thead><tbody>{members.map(member=>{const assigned=report.find(r=>r.user.id===member.id),trainee=member.roles.includes('trainee');return <tr key={member.id}><td><div className="row"><span className="avatar" aria-hidden="true">{initials(member.name)}</span><strong>{member.name}</strong></div></td><td>{member.roles.map(r=>(({owner:'مدیر تیم',trainee:'نیروی جدید',member:'عضو تیم'} as Record<string,string>)[r]??r)).join('، ')}</td><td>{assigned?`${assigned.job} · ${formatNumber(assigned.percent)}٪`:trainee?<Assignment member={member} paths={paths} org={org} refresh={refresh}/>: '—'}</td><td>{assigned&&trainee?<Dialog><DialogTrigger asChild><Button size="sm">مدیریت فعالیت‌ها</Button></DialogTrigger><DialogContent title={`فعالیت اختصاصی ${member.name}`} description="افزودن یا ویرایش فعالیت تکمیلی"><CustomForm member={member} org={org} docs={docs} refresh={refresh}/></DialogContent></Dialog>:'—'}</td></tr>;})}</tbody></table>{!members.length&&<p>عضوی در سازمان ثبت نشده است.</p>}</div></section>;
}
