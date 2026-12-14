import {useState} from 'react';
import {useStore} from '../store';
import {fmt,today,uid,toCsv,download,D} from '../lib/money';
import {balances,trialBalance,postedJournals} from '../lib/engine';
import type {JLine} from '../lib/types';
import {Card,Title,Modal,Field,Badge,Err,Ok,Empty} from '../components/ui';
import {useForm} from 'react-hook-form';
export default function Accounting(){
 const s=useStore(); const bookId=s.currentBookId; const accs=s.accounts.filter(a=>a.bookId===bookId);
 const [tab,setTab]=useState<'journal'|'gl'|'tb'|'periods'>('journal');
 const [open,setOpen]=useState(false); const [err,setErr]=useState(''); const [ok,setOk]=useState('');
 const [lines,setLines]=useState<Partial<JLine>[]>([{accountId:accs[0]?.id,debit:'',credit:''},{accountId:accs[1]?.id,debit:'',credit:''}]);
 const [memo,setMemo]=useState(''); const [date,setDate]=useState(today()); const [jtype,setJtype]=useState('general'); const [ref,setRef]=useState('');
 const [glAcc,setGlAcc]=useState(accs[0]?.id||''); const [from,setFrom]=useState(''); const [to,setTo]=useState(today());
 const [sel,setSel]=useState<string|null>(null);
 const bal=balances(s.accounts,s.journals,bookId);
 const js=s.journals.filter(j=>j.bookId===bookId);
 const setLine=(i:number,k:string,v:string)=>setLines(ls=>ls.map((l,idx)=>idx===i?{...l,[k]:v}:l));
 const post=()=>{
   setErr('');setOk('');
   const clean:JLine[]=lines.filter(l=>D(l.debit||0).greaterThan(0)||D(l.credit||0).greaterThan(0)).map(l=>({accountId:l.accountId||'',debit:l.debit||'0',credit:l.credit||'0',memo:'',}));
   const res=s.postJournal({bookId,date,accountingDate:date,type:jtype,memo:memo||'Manual journal',reference:ref,createdBy:s.settings.userName,idempotencyKey:'manual_'+uid('k')},clean);
   if(!res.ok) setErr(res.error||'Posting failed'); else {setOk('Journal '+res.journal!.number+' posted and balanced.');setOpen(false);setLines([{accountId:accs[0]?.id,debit:'',credit:''},{accountId:accs[1]?.id,debit:'',credit:''}]);setMemo('')}
 };
 // GL
 const glRows:{j:typeof js[0];line:any;run:number}[]=[]; let run=D(accs.find(a=>a.id===glAcc)?.opening||0);
 postedJournals(s.journals,bookId).filter(j=>(!from||j.accountingDate>=from)&&(!to||j.accountingDate<=to)).sort((a,b)=>a.accountingDate.localeCompare(b.accountingDate)).forEach(j=>j.lines.filter(l=>l.accountId===glAcc).forEach(l=>{run=run.plus(D(l.debit)).minus(D(l.credit));glRows.push({j,line:l,run:run.toNumber()})}));
 const tb=trialBalance(s.accounts,s.journals,bookId,from||'2000-01-01',to||today());
 const tbDr=tb.reduce((a,r)=>a.plus(r.closingDebit),D(0)); const tbCr=tb.reduce((a,r)=>a.plus(r.closingCredit),D(0));
 return <div><Title sub="Posted journals are immutable. Correct mistakes with a reversal journal — history is never silently edited. Total debits must equal total credits.">Accounting — Journals, Ledger & Trial Balance</Title><Err msg={err}/><Ok msg={ok}/>
  <div className="flex gap-2 mb-3 flex-wrap">{[['journal','Journals'],['gl','General Ledger'],['tb','Trial Balance'],['periods','Periods & Closing']].map(([v,l])=><button key={v} onClick={()=>setTab(v as any)} className={tab===v?'btn':'btn2'}>{l}</button>)}
   <button className="btn ml-auto" onClick={()=>setOpen(true)}>+ New journal entry</button></div>
  {tab==='journal'&&<Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th>Number</th><th>Accounting date</th><th>Type</th><th>Memo</th><th className="!text-right">Total Dr = Cr</th><th>Status</th><th></th></tr></thead><tbody>
   {js.map(j=>{const tot=j.lines.reduce((a,l)=>a.plus(D(l.debit)),D(0));return <tr key={j.id} className="cursor-pointer hover:bg-zinc-800/40" onClick={()=>setSel(sel===j.id?null:j.id)}><td className="font-mono text-indigo-300">{j.number}{j.isDemo&&<Badge tone="amber">DEMO</Badge>}</td><td>{j.accountingDate}</td><td className="capitalize">{j.type}</td><td>{j.memo}<div className="text-zinc-500 text-xs">{j.reference}</div></td><td className="!text-right">{fmt(tot,s.settings.currency)}</td><td><Badge tone={j.status==='posted'?'green':j.status==='reversed'?'amber':'gray'}>{j.status}</Badge></td><td className="whitespace-nowrap">{j.status==='posted'&&<button className="btn2 !py-1" onClick={e=>{e.stopPropagation();const r=s.reverseJournal(j.id);if(!r.ok)setErr(r.error||'Failed');else setOk('Reversal posted. Original retained for audit.')}}>Reverse</button>}</td></tr>})}
   {js.length===0&&<tr><td colSpan={7}><Empty msg="No journals yet. Post one from Transactions or New journal entry."/></td></tr>}
  </tbody></table>
  {sel&&(()=>{const j=js.find(x=>x.id===sel)!;return <div className="border-t border-zinc-800 p-4"><h4 className="font-medium mb-2">{j.number} — lines (drill-down)</h4><table className="tbl"><tbody>{j.lines.map((l,i)=><tr key={i}><td>{accs.find(a=>a.id===l.accountId)?.code} {accs.find(a=>a.id===l.accountId)?.name}</td><td className="!text-right">{D(l.debit).greaterThan(0)?fmt(l.debit,s.settings.currency):'—'}</td><td className="!text-right">{D(l.credit).greaterThan(0)?fmt(l.credit,s.settings.currency):'—'}</td></tr>)}</tbody></table></div>})()}
  </Card>}
  {tab==='gl'&&<div><div className="flex gap-2 mb-3 flex-wrap"><select className="inp !w-72" value={glAcc} onChange={e=>setGlAcc(e.target.value)}>{accs.map(a=><option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</select><input type="date" className="inp !w-40" value={from} onChange={e=>setFrom(e.target.value)}/><input type="date" className="inp !w-40" value={to} onChange={e=>setTo(e.target.value)}/><button className="btn2" onClick={()=>download('general-ledger.csv',toCsv([['Date','Journal','Debit','Credit','Running balance'],...glRows.map(r=>[r.j.accountingDate,r.j.number,r.line.debit,r.line.credit,r.run])]))}>Export CSV</button></div>
   <Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th>Date</th><th>Journal</th><th>Memo</th><th className="!text-right">Debit</th><th className="!text-right">Credit</th><th className="!text-right">Running (Dr−Cr)</th></tr></thead><tbody>
   {glRows.map((r,i)=><tr key={i}><td>{r.j.accountingDate}</td><td className="text-indigo-300">{r.j.number}</td><td>{r.j.memo}</td><td className="!text-right">{D(r.line.debit).greaterThan(0)?fmt(r.line.debit,s.settings.currency):'—'}</td><td className="!text-right">{D(r.line.credit).greaterThan(0)?fmt(r.line.credit,s.settings.currency):'—'}</td><td className="!text-right">{fmt(r.run,s.settings.currency)}</td></tr>)}
   {glRows.length===0&&<tr><td colSpan={6}><Empty msg="No ledger activity for this account in the selected period."/></td></tr>}
   </tbody></table></Card></div>}
  {tab==='tb'&&<div><div className="flex gap-2 mb-3"><input type="date" className="inp !w-40" value={from} onChange={e=>setFrom(e.target.value)}/><input type="date" className="inp !w-40" value={to} onChange={e=>setTo(e.target.value)}/><button className="btn2" onClick={()=>download('trial-balance.csv',toCsv([['Code','Account','Opening Dr','Opening Cr','Period Dr','Period Cr','Closing Dr','Closing Cr'],...tb.map(r=>[r.account.code,r.account.name,r.openingDebit.toString(),r.openingCredit.toString(),r.periodDebit.toString(),r.periodCredit.toString(),r.closingDebit.toString(),r.closingCredit.toString()])]))}>Export CSV</button><Badge tone={tbDr.equals(tbCr)?'green':'red'}>Debits {fmt(tbDr,s.settings.currency)} = Credits {fmt(tbCr,s.settings.currency)} {tbDr.equals(tbCr)?'✓ balanced':'✗ OUT OF BALANCE'}</Badge></div>
   <Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th>Code</th><th>Account</th><th className="!text-right">Opening Dr</th><th className="!text-right">Opening Cr</th><th className="!text-right">Period Dr</th><th className="!text-right">Period Cr</th><th className="!text-right">Closing Dr</th><th className="!text-right">Closing Cr</th></tr></thead><tbody>
   {tb.filter(r=>!r.closingDebit.isZero()||!r.closingCredit.isZero()||!r.periodDebit.isZero()).map(r=><tr key={r.account.id}><td className="font-mono">{r.account.code}</td><td>{r.account.name}</td><td className="!text-right">{r.openingDebit.isZero()?'—':fmt(r.openingDebit,s.settings.currency)}</td><td className="!text-right">{r.openingCredit.isZero()?'—':fmt(r.openingCredit,s.settings.currency)}</td><td className="!text-right">{r.periodDebit.isZero()?'—':fmt(r.periodDebit,s.settings.currency)}</td><td className="!text-right">{r.periodCredit.isZero()?'—':fmt(r.periodCredit,s.settings.currency)}</td><td className="!text-right font-medium">{r.closingDebit.isZero()?'—':fmt(r.closingDebit,s.settings.currency)}</td><td className="!text-right font-medium">{r.closingCredit.isZero()?'—':fmt(r.closingCredit,s.settings.currency)}</td></tr>)}
   </tbody></table></Card></div>}
  {tab==='periods'&&<Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th>Period</th><th>Start</th><th>End</th><th>Status</th><th></th></tr></thead><tbody>
   {s.periods.filter(p=>p.bookId===bookId).map(p=><tr key={p.id}><td>{p.label}</td><td>{p.start}</td><td>{p.end}</td><td>{p.locked?<Badge tone="red">locked</Badge>:<Badge tone="green">open</Badge>}</td><td><button className="btn2 !py-1" onClick={()=>s.lockPeriod(p.id,!p.locked)}>{p.locked?'Reopen (authorized)':'Lock period'}</button></td></tr>)}
  </tbody></table><div className="p-3 text-xs text-zinc-500">Locking prevents posting into the period. Reopening requires owner role and is audit-logged. Year-end closing: lock all 12 periods after posting closing journals to Retained Earnings.</div></Card>}
  <Modal open={open} onClose={()=>setOpen(false)} title="New journal entry"><div className="grid sm:grid-cols-2 gap-3 mb-3">
    <Field label="Accounting date"><input type="date" className="inp" value={date} onChange={e=>setDate(e.target.value)}/></Field>
    <Field label="Entry type"><select className="inp" value={jtype} onChange={e=>setJtype(e.target.value)}><option value="general">General</option><option value="opening">Opening</option><option value="adjusting">Adjusting</option><option value="reversing">Reversing</option><option value="closing">Closing</option></select></Field>
    <Field label="Memo"><input className="inp" value={memo} onChange={e=>setMemo(e.target.value)}/></Field>
    <Field label="Reference"><input className="inp" value={ref} onChange={e=>setRef(e.target.value)}/></Field></div>
   <table className="tbl mb-2"><thead><tr><th>Account</th><th>Debit</th><th>Credit</th><th></th></tr></thead><tbody>
   {lines.map((l,i)=><tr key={i}><td><select className="inp" value={l.accountId} onChange={e=>setLine(i,'accountId',e.target.value)}>{accs.map(a=><option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</select></td><td><input className="inp" value={l.debit||''} onChange={e=>setLine(i,'debit',e.target.value)} placeholder="0.00"/></td><td><input className="inp" value={l.credit||''} onChange={e=>setLine(i,'credit',e.target.value)} placeholder="0.00"/></td><td><button className="text-zinc-400" onClick={()=>setLines(ls=>ls.filter((_,x)=>x!==i))}>×</button></td></tr>)}
   </tbody></table>
   <div className="flex justify-between items-center"><button className="btn2" onClick={()=>setLines(ls=>[...ls,{accountId:accs[0]?.id,debit:'',credit:''}])}>+ Add line</button>
   <span className="text-sm">Dr {fmt(lines.reduce((a,l)=>a.plus(D(l.debit||0)),D(0)),s.settings.currency)} = Cr {fmt(lines.reduce((a,l)=>a.plus(D(l.credit||0)),D(0)),s.settings.currency)}</span>
   <div className="flex gap-2"><button className="btn2" onClick={()=>setOpen(false)}>Cancel</button><button className="btn" onClick={post}>Validate & post</button></div></div>
  </Modal>
 </div>;
}
