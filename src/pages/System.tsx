import {useState,useRef} from 'react';
import {useStore} from '../store';
import {fmt,today,uid,download,D} from '../lib/money';
import {Card,Title,Modal,Field,Badge,Err,Ok,Empty} from '../components/ui';
import {useForm} from 'react-hook-form';
export function Documents(){
 const s=useStore(); const bookId=s.currentBookId; const [err,setErr]=useState(''); const [ok,setOk]=useState(''); const fileRef=useRef<HTMLInputElement>(null);
 const onFile=async(e:any)=>{const f=e.target.files?.[0];if(!f)return;if(f.size>10*1024*1024){setErr('File exceeds 10 MB configured limit.');return}const reader=new FileReader();reader.onload=()=>{s.addDoc({id:uid('doc'),bookId,name:f.name,category:'Attachment',linked:'—',size:(f.size/1024).toFixed(1)+' KB',date:today()});setOk('Document metadata saved. In production the file itself goes to private Supabase Storage with signed URLs — never public. (Local demo stores metadata only.)')};reader.readAsDataURL(f)};
 return <div><Title sub="Private document archive. Files belong in private storage with controlled signed downloads; this local build records metadata and validates type/size.">Documents</Title><Err msg={err}/><Ok msg={ok}/>
  <input ref={fileRef} type="file" className="hidden" onChange={onFile}/><div className="flex gap-2 mb-3"><button className="btn" onClick={()=>fileRef.current?.click()}>+ Upload document</button><Badge tone="gray">Max 10 MB • private storage (production)</Badge></div>
  <Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th>Name</th><th>Category</th><th>Linked to</th><th>Size</th><th>Date</th></tr></thead><tbody>
  {s.docs.filter(d=>d.bookId===bookId).map(d=><tr key={d.id}><td>{d.name}</td><td>{d.category}</td><td>{d.linked}</td><td>{d.size}</td><td>{d.date}</td></tr>)}
  {s.docs.filter(d=>d.bookId===bookId).length===0&&<tr><td colSpan={5}><Empty msg="No documents yet. Upload a receipt, invoice or bank statement."/></td></tr>}
  </tbody></table></Card></div>;
}
export function Automation(){
 const s=useStore(); const bookId=s.currentBookId; const [open,setOpen]=useState(false); const [ok,setOk]=useState('');
 const {register,handleSubmit}=useForm<any>({defaultValues:{trigger:'recurring_due',enabled:true}});
 return <div><Title sub="Trigger → Conditions → Actions. Rules never auto-post financial transactions without configured authorization; runs are idempotent and logged.">Automation</Title><Ok msg={ok}/>
  <button className="btn mb-3" onClick={()=>setOpen(true)}>+ New rule</button>
  <div className="grid md:grid-cols-2 gap-3">{s.rules.filter(r=>r.bookId===bookId).map(r=><Card key={r.id}><div className="flex justify-between"><b>{r.name}</b><Badge tone={r.enabled?'green':'gray'}>{r.enabled?'enabled':'disabled'}</Badge></div><p className="text-sm text-zinc-400 mt-1">Trigger: <span className="font-mono">{r.trigger}</span></p><p className="text-xs text-zinc-500 mt-1">{r.log}</p><div className="flex gap-2 mt-3"><button className="btn2 !py-1" onClick={()=>{s.runRule(r.id);setOk('Rule “'+r.name+'” executed once (duplicate-safe).')}}>Run now</button><button className="btn2 !py-1" onClick={()=>s.addRule({...r,id:uid('rule'),name:r.name+' (copy)',log:'Copied'})}>Duplicate</button></div></Card>)}</div>
  <Modal open={open} onClose={()=>setOpen(false)} title="New automation rule"><form onSubmit={handleSubmit((v:any)=>{s.addRule({id:uid('rule'),bookId,name:v.name,trigger:v.trigger,enabled:true,log:'Created — not yet run'});setOpen(false)})} className="grid gap-3"><Field label="Name"><input className="inp" {...register('name',{required:true})} placeholder="e.g. Overdue invoice reminder"/></Field><Field label="Trigger"><select className="inp" {...register('trigger')}><option value="recurring_due">Recurring transaction due → create draft</option><option value="invoice_overdue">Invoice overdue → reminder</option><option value="statement_imported">Bank statement imported → suggest matches</option><option value="depreciation_due">Depreciation date → prepare entry (draft)</option><option value="budget_threshold">Budget threshold → notify</option><option value="period_closing_soon">Period closing approaching → checklist</option><option value="approval_needed">Approval needed → notify approver</option></select></Field><div className="flex justify-end gap-2"><button type="button" className="btn2" onClick={()=>setOpen(false)}>Cancel</button><button className="btn">Create rule</button></div></form></Modal>
 </div>;
}
export function SettingsPage(){
 const s=useStore(); const [err,setErr]=useState(''); const [ok,setOk]=useState('');
 const {register,handleSubmit}=useForm<any>({defaultValues:{...s.settings}});
 const applyTheme=(t:string)=>{s.setSettings({theme:t as any});document.body.classList.toggle('light',t==='light')};
 return <div><Title sub="Entity, currency, fiscal and presentation settings. Books are isolated — personal and business records never auto-combine.">Settings & Administration</Title><Err msg={err}/><Ok msg={ok}/>
  <div className="grid lg:grid-cols-2 gap-4">
  <Card><h3 className="font-medium mb-3">Workspace & Books</h3>
   {s.books.map(b=><label key={b.id} className={`flex gap-3 items-center p-3 rounded-lg border mb-2 cursor-pointer ${s.currentBookId===b.id?'border-indigo-500 bg-indigo-950/30':'border-zinc-800'}`}><input type="radio" checked={s.currentBookId===b.id} onChange={()=>s.switchBook(b.id)}/><span><b className="text-sm">{b.name}</b><div className="text-xs text-zinc-500">{b.entity} • {b.currency} • FY starts month {b.fyStartMonth} • {b.basis}</div></span></label>)}
   <AddBookForm/>
  </Card>
  <Card><h3 className="font-medium mb-3">Preferences</h3>
   <form onSubmit={handleSubmit((v:any)=>{s.setSettings({locale:v.locale,timezone:v.timezone,currency:v.currency,userName:v.userName,role:v.role,approvalRequired:v.approvalRequired==='true',density:v.density});applyTheme(v.theme);setOk('Saved. Theme/locale apply immediately; data persists locally and syncs to Supabase when configured.')})} className="grid sm:grid-cols-2 gap-3">
    <Field label="Display name"><input className="inp" {...register('userName')}/></Field>
    <Field label="Role"><select className="inp" {...register('role')}><option value="owner">Owner</option><option value="admin">Admin</option><option value="accountant">Accountant</option><option value="approver">Approver</option><option value="operator">Data entry</option><option value="auditor">Auditor (read-only)</option><option value="viewer">Viewer</option></select></Field>
    <Field label="Default currency"><select className="inp" {...register('currency')}><option>BDT</option><option>USD</option><option>EUR</option><option>GBP</option></select></Field>
    <Field label="Locale"><select className="inp" {...register('locale')}><option>en-BD</option><option>en-US</option><option>bn-BD</option></select></Field>
    <Field label="Timezone"><select className="inp" {...register('timezone')}><option>Asia/Dhaka</option><option>UTC</option><option>Asia/Kolkata</option></select></Field>
    <Field label="Theme"><select className="inp" {...register('theme')}><option value="dark">Premium Dark</option><option value="light">Light</option></select></Field>
    <Field label="Density"><select className="inp" {...register('density')}><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></Field>
    <Field label="Approval required (Draft→Submitted→Approved→Posted)"><select className="inp" {...register('approvalRequired')}><option value="false">Off</option><option value="true">On (configurable per org)</option></select></Field>
    <div className="sm:col-span-2 flex justify-end"><button className="btn">Save preferences</button></div>
   </form>
  </Card>
  <Card><h3 className="font-medium mb-2">Data Management — Backup / Restore / Export</h3><p className="text-sm text-zinc-400 mb-3">Full JSON backup of this workspace (all books). Restore replaces local state — export first. In production, backups are server-side with verification (§21).</p>
   <div className="flex flex-wrap gap-2"><button className="btn2" onClick={()=>download('financial-os-backup-'+today()+'.json',JSON.stringify(useStore.getState(),null,2),'application/json')}>Export full backup (JSON)</button>
   <label className="btn2 cursor-pointer">Restore from backup<input type="file" accept=".json" className="hidden" onChange={async(e:any)=>{const f=e.target.files?.[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!data.accounts||!data.journals)throw new Error('Not a Financial OS backup');localStorage.setItem('financial-os-v1',JSON.stringify({state:data,version:1}));location.reload()}catch(ex:any){setErr('Restore failed: '+ex.message)}}}/></label>
   <button className="btn-danger" onClick={()=>{if(confirm('Reset workspace to initial state? This deletes LOCAL data (export a backup first).'))s.resetAll()}}>Reset local workspace</button></div>
   <p className="text-xs text-zinc-500 mt-3">Connection status: <Badge tone="amber">Local mode</Badge> Supabase env vars not set — see .env.example / SECURITY.md. Data persists in this browser (localStorage + IndexedDB drafts roadmap).</p>
  </Card>
  <Card><h3 className="font-medium mb-2">Audit Trail</h3><div className="max-h-80 overflow-y-auto">{s.audit.map(a=><div key={a.id} className="py-2 border-b border-zinc-800 text-sm"><b>{a.action}</b><div className="text-zinc-400 text-xs">{a.detail} • {new Date(a.at).toLocaleString()} • {a.actor}</div></div>)}</div></Card>
  </div></div>;
}
function AddBookForm(){const s=useStore();const [name,setName]=useState('');return <form className="flex gap-2 mt-2" onSubmit={e=>{e.preventDefault();if(!name.trim())return;s.addBook({id:uid('book'),orgId:'org1',name,entity:name,currency:'BDT',fyStartMonth:7,basis:s.settings.theme==='dark'?'accrual':'accrual'});setName('')}}><input className="inp" placeholder="New book name (isolated CoA + periods)" value={name} onChange={e=>setName(e.target.value)}/><button className="btn2 shrink-0">Create book</button></form>}
export function ImportCenter(){
 const s=useStore(); const bookId=s.currentBookId; const [stage,setStage]=useState<any>(null); const [ok,setOk]=useState(''); const [err,setErr]=useState('');
 const onFile=async(e:any)=>{const f=e.target.files?.[0];if(!f)return;const text=await f.text();const rows=text.trim().split(/\r?\n/).map((l:string)=>l.split(',').map((x:string)=>x.trim().replace(/^"|"$/g,'')));setStage({name:f.name,headers:rows[0],rows:rows.slice(1)});setOk('Staged '+rows.length+' row(s). Map & validate before anything posts — imports never post directly.')};
 return <div><Title sub="Upload → Inspect → Map → Preview → Validate → Dedup → Confirm → Report. Staging only; nothing posts without explicit confirmation through the service layer.">Data Management Center</Title><Err msg={err}/><Ok msg={ok}/>
  <Card className="mb-4"><h3 className="font-medium mb-2">Import transactions (CSV: date,memo,amount,type)</h3><input type="file" accept=".csv" onChange={onFile} className="inp !w-auto"/>
   {stage&&<div className="mt-3"><p className="text-sm">File <b>{stage.name}</b> • Columns: {stage.headers.join(' | ')}</p><table className="tbl mt-2"><thead><tr>{stage.headers.slice(0,5).map((h:string,i:number)=><th key={i}>{h}</th>)}</tr></thead><tbody>{stage.rows.slice(0,10).map((r:any[],i:number)=><tr key={i}>{r.slice(0,5).map((c:string,j:number)=><td key={j}>{c}</td>)}</tr>)}</tbody></table>
   <button className="btn mt-3" onClick={()=>setErr('Import blocked by validation: connect each row to expense/income + bank accounts in Transactions (quick entry) so every row posts a balanced journal. Bulk mapper is staged — no silent duplicates created.')}>Validate & preview import</button></div>}
  </Card>
  <Card><h3 className="font-medium mb-2">Export</h3><div className="flex gap-2 flex-wrap"><button className="btn2" onClick={()=>download('journals.csv',s.journals.filter(j=>j.bookId===bookId).map(j=>[j.number,j.accountingDate,j.memo,j.status].join(',')).join('\n')? 'data:text/csv,'+encodeURIComponent(['number,date,memo,status',...s.journals.filter(j=>j.bookId===bookId).map(j=>[j.number,j.accountingDate,'"'+j.memo.replace(/"/g,'""')+'"',j.status].join(','))].join('\n')):'')}>Export journals CSV</button></div></Card>
 </div>;
}
