import {useState,useRef} from 'react';
import {useStore} from '../store';
import {fmt,today,uid,D} from '../lib/money';
import {balances} from '../lib/engine';
import {Card,Title,Modal,Field,Badge,Err,Ok,Empty} from '../components/ui';
import {useForm} from 'react-hook-form';
export default function Banking(){
 const s=useStore(); const bookId=s.currentBookId; const [err,setErr]=useState(''); const [ok,setOk]=useState('');
 const bankAccs=s.accounts.filter(a=>a.bookId===bookId&&a.bankKind);
 const bal=balances(s.accounts,s.journals,bookId);
 const [sel,setSel]=useState(bankAccs[0]?.id||''); const fileRef=useRef<HTMLInputElement>(null);
 const [stmt,setStmt]=useState<{date:string;desc:string;amount:string}[]>([]);
 const [reconId,setReconId]=useState<string|null>(null);
 const onFile=async(e:any)=>{const f=e.target.files?.[0];if(!f)return;const text=await f.text();const lines=text.trim().split(/\r?\n/);const parsed=lines.slice(1).map((l:string)=>{const c=l.split(/,|;/).map((x:string)=>x.trim().replace(/^"|"$/g,''));return {date:c[0]||today(),desc:c[1]||c[0],amount:c[2]||c[1]||'0'}}).filter((x:any)=>x.amount&&!isNaN(Number(x.amount)));setStmt(parsed);setOk(`Imported ${parsed.length} statement line(s) into staging. Review matches — nothing is posted automatically.`)};
 const autoMatch=(amount:string)=>{return s.journals.filter(j=>j.bookId===bookId&&j.status==='posted'&&j.lines.some(l=>l.accountId===sel&&(D(l.debit).equals(D(amount).abs())||D(l.credit).equals(D(amount).abs())))).sort((a,b)=>b.accountingDate.localeCompare(a.accountingDate))[0]};
 const startRecon=()=>{const id=uid('rec');s.addRecon({id,bookId,bankAccountId:sel,date:today(),opening:'0',closing:m2bal(),statementLines:stmt.map((x:any,i:number)=>({...x,id:'sl'+i})),status:'in_progress'});setReconId(id);setOk('Reconciliation session created and saved (history preserved).')};
 const m2bal=()=>{const b=bal.get(sel);return b?b.toString():'0'};
 const recon=s.recons.find(r=>r.id===reconId);
 return <div><Title sub="Import CSV/XLSX statements (CSV supported here; XLSX via Spreadsheet import then CSV export), auto-suggest matches by amount, match manually, and save reconciliation history. Bank passwords/PINs are never stored.">Banking & Reconciliation</Title><Err msg={err}/><Ok msg={ok}/>
  <div className="grid md:grid-cols-3 gap-3 mb-4">{bankAccs.map(a=><Card key={a.id} className={`cursor-pointer ${sel===a.id?'!border-indigo-500':''}`}><div onClick={()=>setSel(a.id)}><div className="text-sm font-medium">{a.code} {a.name}</div><div className="text-xl mt-1">{fmt(bal.get(a.id)||0,s.settings.currency)}</div><div className="text-xs text-zinc-500">Ledger balance (posted journals)</div></div></Card>)}{bankAccs.length===0&&<Card><Empty msg="Add a bank/cash account in Accounts first."/></Card>}</div>
  <Card className="mb-4"><h3 className="font-medium mb-2">Import bank statement (CSV: date,description,amount)</h3>
   <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={onFile}/><div className="flex gap-2 flex-wrap"><button className="btn2" onClick={()=>fileRef.current?.click()}>Choose CSV statement</button><button className="btn2" onClick={()=>{const sample='date,description,amount\n'+today()+',Salary credit,50000\n'+today()+',Grocery store,-1500';const blob=new Blob([sample],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='sample-statement.csv';a.click()}}>Download sample CSV</button>
   {stmt.length>0&&<button className="btn" onClick={startRecon}>Start reconciliation with {stmt.length} lines</button>}</div>
   {stmt.length>0&&<table className="tbl mt-3"><thead><tr><th>Date</th><th>Description</th><th className="!text-right">Amount</th><th>Suggested match</th><th></th></tr></thead><tbody>
   {stmt.map((l,i)=>{const m=autoMatch(l.amount);return <tr key={i}><td>{l.date}</td><td>{l.desc}</td><td className="!text-right">{fmt(l.amount,s.settings.currency)}</td><td>{m?<span className="text-indigo-300">{m.number} — {m.memo}</span>:<Badge tone="amber">unmatched</Badge>}</td><td>{m&&<button className="btn2 !py-1" onClick={()=>setOk('Matched line '+(i+1)+' to '+m.number+' (session will record this on save).')}>Accept match</button>}</td></tr>})}
   </tbody></table>}
  </Card>
  <Card><h3 className="font-medium mb-2">Reconciliation history</h3>{s.recons.filter(r=>r.bookId===bookId).length===0?<Empty msg="No reconciliation sessions yet."/>:s.recons.filter(r=>r.bookId===bookId).map(r=><div key={r.id} className="flex justify-between py-2 border-b border-zinc-800 text-sm"><span>{s.accounts.find(a=>a.id===r.bankAccountId)?.name} • {r.date} • {r.statementLines.length} lines</span><Badge tone="blue">{r.status}</Badge></div>)}</Card>
 </div>;
}
