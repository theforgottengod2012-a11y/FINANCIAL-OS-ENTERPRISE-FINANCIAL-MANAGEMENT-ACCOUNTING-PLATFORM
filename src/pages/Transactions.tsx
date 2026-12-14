import {useState} from 'react';
import {useStore} from '../store';
import {fmt,today,uid,toCsv,download,D} from '../lib/money';
import {balances} from '../lib/engine';
import {Card,Title,Modal,Field,Err,Ok,Badge,Empty} from '../components/ui';
import {useForm} from 'react-hook-form';
const TYPES=[['expense','Expense'],['income','Income'],['transfer','Bank / Cash Transfer'],['purchase_credit','Purchase on Credit'],['supplier_payment','Supplier Payment'],['credit_card_payment','Credit Card Payment'],['refund','Refund Received'],['loan_disburse','Loan Received']];
export default function Transactions(){
 const s=useStore(); const bookId=s.currentBookId; const accs=s.accounts.filter(a=>a.bookId===bookId&&a.isActive);
 const [open,setOpen]=useState(false); const [err,setErr]=useState(''); const [ok,setOk]=useState(''); const [q,setQ]=useState(''); const [ftype,setFtype]=useState('all');
 const {register,handleSubmit,reset}=useForm<any>({defaultValues:{type:'expense',date:today(),currency:s.settings.currency,fxRate:'1'}});
 const bal=balances(s.accounts,s.journals,bookId);
 const bankLike=accs.filter(a=>['cash','bank'].includes(a.subtype||''));
 const expAccs=accs.filter(a=>a.type==='expense'); const incAccs=accs.filter(a=>a.type==='income');
 const rows=s.txns.filter(t=>t.bookId===bookId).filter(t=>(ftype==='all'||t.type===ftype)&&(t.memo+t.reference+t.party||'').toLowerCase().includes(q.toLowerCase()));
 const exportCsv=()=>download('transactions.csv',toCsv([['Date','Type','Amount','Currency','From/To','Memo','Journal'],...rows.map(t=>[t.date,t.type,t.amount,t.currency,s.accounts.find(a=>a.id===t.accountId)?.name,t.memo,s.journals.find(j=>j.id===t.journalId)?.number])]));
 return <div><Title sub="Every entry posts a balanced double-entry journal atomically. Transfers are not expenses; credit-card payments do not double-count.">Transactions</Title>
  <Err msg={err}/><Ok msg={ok}/>
  <div className="flex flex-wrap gap-2 mb-3"><input className="inp !w-56" placeholder="Search memo, reference, party…" value={q} onChange={e=>setQ(e.target.value)}/><select className="inp !w-48" value={ftype} onChange={e=>setFtype(e.target.value)}><option value="all">All types</option>{TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
  <button className="btn2" onClick={exportCsv}>Export CSV</button><button className="btn ml-auto" onClick={()=>setOpen(true)}>+ Record transaction</button></div>
  <Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th>Category / Account</th><th className="!text-right">Amount</th><th>Journal</th></tr></thead><tbody>
   {rows.map(t=><tr key={t.id}><td className="whitespace-nowrap">{t.date}</td><td><Badge tone={t.type==='income'?'green':t.type==='expense'?'red':'blue'}>{t.type.replace(/_/g,' ')}</Badge></td><td>{t.memo}{t.originalTxnId&&<span className="text-zinc-500"> (refund of {t.originalTxnId})</span>}</td><td>{s.accounts.find(a=>a.id===t.counterAccountId)?.name||s.accounts.find(a=>a.id===t.accountId)?.name}</td><td className="!text-right whitespace-nowrap">{fmt(t.amount,t.currency)}{D(t.fxRate).equals(1)===false&&<span className="text-zinc-500 text-xs"> @ {t.fxRate}</span>}</td><td><button className="text-indigo-300 hover:underline" onClick={()=>location.hash=''}>{s.journals.find(j=>j.id===t.journalId)?.number}</button></td></tr>)}
   {rows.length===0&&<tr><td colSpan={6}><Empty msg="No transactions yet. Record your first income, expense or transfer."/></td></tr>}
  </tbody></table></Card>
  <p className="text-xs text-zinc-500 mt-2">Balanced journal posted per transaction • Idempotency key per posting • Locked periods reject posting • Posted journals immutable (reverse to correct).</p>
  <Modal open={open} onClose={()=>setOpen(false)} title="Record transaction">
   <form onSubmit={handleSubmit((v:any)=>{
     setErr('');setOk('');
     // Map generic form to service semantics depending on type
     let accountId=v.fromAccount, counterAccountId=v.toAccount||v.categoryAccount;
     const type=v.type;
     if(type==='expense'||type==='purchase_credit'||type==='supplier_payment'||type==='credit_card_payment'){ accountId=v.fromAccount; counterAccountId=v.categoryAccount; }
     if(type==='income'||type==='loan_disburse'||type==='refund'){ accountId=v.fromAccount; counterAccountId=v.categoryAccount; }
     if(type==='transfer'){ accountId=v.fromAccount; counterAccountId=v.toAccount; }
     const res=s.createTxn({bookId,type,date:v.date,amount:v.amount,accountId,counterAccountId,party:v.party,memo:v.memo,reference:v.reference,currency:v.currency,fxRate:v.fxRate,originalTxnId:v.originalTxn||undefined});
     if(!res.ok) setErr(res.error||'Failed'); else {setOk('Transaction posted and journal balanced.');setOpen(false);reset({type:'expense',date:today(),currency:s.settings.currency,fxRate:'1'});}
   })} className="grid sm:grid-cols-2 gap-3">
    <Field label="Type"><select className="inp" {...register('type')}>{TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></Field>
    <Field label="Date (accounting date)"><input type="date" className="inp" {...register('date',{required:true})}/></Field>
    <Field label="Amount"><input className="inp" type="number" step="0.01" min="0.01" {...register('amount',{required:true})}/></Field>
    <div className="grid grid-cols-2 gap-2"><Field label="Currency"><select className="inp" {...register('currency')}><option>BDT</option><option>USD</option><option>EUR</option><option>GBP</option><option>INR</option></select></Field><Field label="FX rate to BDT"><input className="inp" {...register('fxRate')}/></Field></div>
    <Field label="Paid from / Received into (bank/cash)"><select className="inp" {...register('fromAccount')}>{bankLike.map(a=><option key={a.id} value={a.id}>{a.code} {a.name} — bal {fmt(bal.get(a.id)||0,s.settings.currency)}</option>)}</select></Field>
    <Field label="Transfer destination (only for transfers)"><select className="inp" {...register('toAccount')}>{accs.map(a=><option key={a.id} value={a.id}>{a.code} {a.name}</option>)}</select></Field>
    <Field label="Category / counterpart account"><select className="inp" {...register('categoryAccount')}>{[...expAccs,...incAccs,...accs.filter(a=>a.type==='liability')].map(a=><option key={a.id} value={a.id}>{a.code} {a.name} ({a.type})</option>)}</select></Field>
    <Field label="Payee / Payer"><input className="inp" {...register('party')} placeholder="Name"/></Field>
    <Field label="Memo"><input className="inp" {...register('memo')} placeholder="Description"/></Field>
    <Field label="Reference"><input className="inp" {...register('reference')} placeholder="Invoice / cheque no"/></Field>
    <Field label="Original transaction (refunds only)"><input className="inp" {...register('originalTxn')} placeholder="txn id from list"/></Field>
    <div className="sm:col-span-2 text-xs bg-zinc-800/60 rounded-lg p-3 text-zinc-300">
      <b>How it posts:</b> Expense → Dr expense / Cr bank. Income → Dr bank / Cr income. Transfer → Dr destination / Cr source (no expense). Purchase on credit → Dr expense / Cr Accounts Payable. Supplier/Credit-card payment → Dr liability / Cr bank. Refund → Dr bank / Cr expense, linked to original. Loan received → Dr bank / Cr loan liability.
    </div>
    <div className="sm:col-span-2 flex gap-2 justify-end"><button type="button" className="btn2" onClick={()=>setOpen(false)}>Cancel</button><button className="btn">Post transaction</button></div>
   </form></Modal>
 </div>;
}
