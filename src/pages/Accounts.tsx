import {useState} from 'react';
import {useStore} from '../store';
import {fmt,uid} from '../lib/money';
import {balances,signedBalance} from '../lib/engine';
import {Card,Title,Modal,Field,Badge,Err} from '../components/ui';
import {useForm} from 'react-hook-form';
import {Link} from 'react-router-dom';
export default function Accounts(){
 const s=useStore(); const bookId=s.currentBookId; const [open,setOpen]=useState(false); const [err,setErr]=useState('');
 const {register,handleSubmit,reset}=useForm<any>({defaultValues:{type:'expense',currency:'BDT',opening:'0'}});
 const bal=balances(s.accounts,s.journals,bookId);
 const accs=s.accounts.filter(a=>a.bookId===bookId);
 const groups:Record<string,any[]>={asset:[],liability:[],equity:[],income:[],expense:[]}; accs.forEach(a=>groups[a.type].push(a));
 const [name,setName]=useState(''); const [code,setCode]=useState('');
 const filtered=accs.filter(a=>(a.name+a.code).toLowerCase().includes((name||code).toLowerCase()));
 return <div><Title sub="Customizable hierarchical chart of accounts. Opening balances are traceable via account.opening and the opening journal.">Chart of Accounts</Title><Err msg={err}/>
  <div className="flex gap-2 mb-3 flex-wrap"><input className="inp !w-64" placeholder="Filter by code or name…" value={name} onChange={e=>setName(e.target.value)}/><button className="btn ml-auto" onClick={()=>setOpen(true)}>+ Add account</button><Link to="/banking" className="btn2">Banking & reconciliation →</Link></div>
  {['asset','liability','equity','income','expense'].map(t=><Card key={t} className="mb-4 !p-0 overflow-x-auto"><div className="px-4 py-2.5 font-medium capitalize border-b border-zinc-800 flex gap-2 items-center">{t}s <Badge tone="gray">{groups[t].length}</Badge><span className="text-zinc-500 text-xs font-normal">normal balance: {['asset','expense'].includes(t)?'debit':'credit'}</span></div>
   <table className="tbl"><thead><tr><th>Code</th><th>Name</th><th>Subtype</th><th>Currency</th><th className="!text-right">Balance</th><th>Status</th><th></th></tr></thead><tbody>
   {(name?filtered.filter(a=>a.type===t):groups[t]).map(a=>{const b=bal.get(a.id);const sv=b?signedBalance(a,b):undefined;return <tr key={a.id}><td className="font-mono text-indigo-300">{a.code}</td><td>{a.name}{a.bankKind&&<Badge tone="blue"> bank/cash</Badge>}</td><td className="text-zinc-400">{a.subtype||'—'}</td><td>{a.currency}</td><td className="!text-right">{sv!==undefined?fmt(sv,s.settings.currency):'—'}</td><td>{a.isActive?<Badge tone="green">active</Badge>:<Badge tone="gray">inactive</Badge>}</td><td><button className="text-zinc-400 hover:text-white text-xs" onClick={()=>s.updateAccount(a.id,{isActive:!a.isActive})}>{a.isActive?'Deactivate':'Activate'}</button></td></tr>})}
   </tbody></table></Card>)}
  <Modal open={open} onClose={()=>setOpen(false)} title="Add account"><form onSubmit={handleSubmit((v:any)=>{if(accs.some(a=>a.code===v.code)){setErr('Code already exists in this book.');return} s.addAccount({code:v.code,name:v.name,type:v.type,subtype:v.subtype,currency:v.currency,opening:v.opening||'0',desc:v.desc,parentId:v.parentId||null});setOpen(false);reset()})} className="grid sm:grid-cols-2 gap-3">
   <Field label="Code"><input className="inp font-mono" {...register('code',{required:true})} placeholder="e.g. 5130"/></Field>
   <Field label="Name"><input className="inp" {...register('name',{required:true})} placeholder="Account name"/></Field>
   <Field label="Type"><select className="inp" {...register('type')}><option value="asset">Asset</option><option value="liability">Liability</option><option value="equity">Equity</option><option value="income">Income</option><option value="expense">Expense</option></select></Field>
   <Field label="Subtype / bank kind"><select className="inp" {...register('subtype')}><option value="">—</option><option value="bank">Bank account</option><option value="cash">Cash</option><option value="receivable">Receivable</option><option value="payable">Payable</option><option value="creditcard">Credit card</option><option value="loan">Loan</option><option value="fixed">Fixed asset</option><option value="other">Other</option></select></Field>
   <Field label="Currency"><select className="inp" {...register('currency')}><option>BDT</option><option>USD</option><option>EUR</option></select></Field>
   <Field label="Opening balance (normal-balance signed)"><input className="inp" {...register('opening')} placeholder="0"/></Field>
   <Field label="Description"><input className="inp" {...register('desc')}/></Field>
   <div className="sm:col-span-2 flex justify-end gap-2"><button type="button" className="btn2" onClick={()=>setOpen(false)}>Cancel</button><button className="btn">Create account</button></div>
  </form></Modal>
 </div>;
}
