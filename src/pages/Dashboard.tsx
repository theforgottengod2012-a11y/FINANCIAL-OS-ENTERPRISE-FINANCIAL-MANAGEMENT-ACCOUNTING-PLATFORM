import {useStore} from '../store';
import {statements,monthlySeries,balances} from '../lib/engine';
import {fmt,D} from '../lib/money';
import {Card,Title,Badge} from '../components/ui';
import {BarChart,Bar,XAxis,YAxis,Tooltip,ResponsiveContainer,Legend,CartesianGrid} from 'recharts';
import {Link} from 'react-router-dom';
export default function Dashboard(){
 const s=useStore(); const bookId=s.currentBookId; const cur=s.settings.currency;
 const st=statements(s.accounts,s.journals,bookId,new Date().toISOString().slice(0,10));
 const series=monthlySeries(s.accounts,s.journals,bookId,6);
 const bal=balances(s.accounts,s.journals,bookId);
 const bankAccs=s.accounts.filter(a=>a.bookId===bookId&&a.bankKind);
 const ar=s.invoices.filter(i=>i.bookId===bookId&&i.kind==='invoice').reduce((a,i)=>a.plus(D(i.total).minus(s.payments.filter(p=>p.invoiceId===i.id).reduce((x,p)=>x.plus(D(p.amount)),D(0)))),D(0));
 const ap=s.invoices.filter(i=>i.bookId===bookId&&i.kind==='bill').reduce((a,i)=>a.plus(D(i.total).minus(s.payments.filter(p=>p.invoiceId===i.id).reduce((x,p)=>x.plus(D(p.amount)),D(0)))),D(0));
 const overdue=s.invoices.filter(i=>i.bookId===bookId&&i.due<new Date().toISOString().slice(0,10)&&D(i.total).minus(s.payments.filter(p=>p.invoiceId===i.id).reduce((x,p)=>x.plus(D(p.amount)),D(0))).greaterThan(0)).length;
 const kpis=[['Total Assets',st.totalAssets,''],['Total Liabilities',st.totalLiab,''],['Net Worth (Equity+retained)',st.equity,''],['Cash & Bank Position',st.cashPosition,''],['Revenue (to date)',st.income,'green'],['Expenses (to date)',st.expense,'red'],['Net Profit',st.net, D(st.net).greaterThanOrEqualTo(0)?'green':'red'],['Accounts Receivable open',ar,''],['Accounts Payable open',ap,'']];
 return <div>
  <Title sub="All figures derive live from posted journal entries in this book. Nothing here is illustrative.">Overview — {s.books.find(b=>b.id===bookId)?.name}</Title>
  <div className="flex flex-wrap gap-2 mb-4 items-center">
    <Badge tone="blue">{s.settings.basis==='accrual'?'Accrual basis':'Cash-basis view'}</Badge><Badge tone="gray">{cur} • {s.settings.timezone}</Badge>
    {s.journals.some(j=>j.isDemo&&j.bookId===bookId)&&<Badge tone="amber">DEMO data present — seeded journals are labelled DEMO</Badge>}
    {overdue>0&&<Badge tone="red">{overdue} overdue document(s)</Badge>}
    <button className="btn2 ml-auto" onClick={()=>s.loadDemo()}>Load labelled demo journals</button>
    <Link to="/transactions" className="btn">+ New transaction</Link>
  </div>
  <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-4">
   {kpis.map(([l,v,tone]:any)=><Card key={l}><div className="text-[11px] uppercase tracking-wide text-zinc-500">{l}</div><div className={`text-lg font-semibold mt-1 ${tone==='green'?'text-emerald-300':tone==='red'?'text-red-300':''}`}>{fmt(v,cur)}</div></Card>)}
  </div>
  <div className="grid lg:grid-cols-3 gap-4">
   <Card className="lg:col-span-2"><h3 className="font-medium mb-2">Income vs Expenses — last 6 months (Actual)</h3>
    <div style={{height:260}}><ResponsiveContainer><BarChart data={series}><CartesianGrid stroke="#2e2e38"/><XAxis dataKey="label" stroke="#A1A1AA"/><YAxis stroke="#A1A1AA"/><Tooltip contentStyle={{background:'#202027',border:'1px solid #34343f'}}/><Legend/><Bar dataKey="income" fill="#34d399" name="Income"/><Bar dataKey="expense" fill="#f87171" name="Expenses"/></BarChart></ResponsiveContainer></div>
   </Card>
   <Card><h3 className="font-medium mb-3">Cash & Bank Accounts</h3>
    {bankAccs.length===0?<p className="text-zinc-500 text-sm">No bank/cash accounts. Add one in Accounts.</p>:bankAccs.map(a=>{const b=bal.get(a.id)||D(0);return <div key={a.id} className="flex justify-between py-2 border-b border-zinc-800 text-sm"><span>{a.code} {a.name}</span><b className={b.isNegative()?'text-red-300':''}>{fmt(b,cur)}</b></div>})}
    <h3 className="font-medium mt-5 mb-2">Recent Activity</h3>
    {s.journals.filter(j=>j.bookId===bookId).slice(0,6).map(j=><div key={j.id} className="py-1.5 text-[13px] border-b border-zinc-800/60"><span className="text-indigo-300">{j.number}</span> {j.memo} <span className="text-zinc-500">• {j.accountingDate}</span> {j.isDemo&&<Badge tone="amber">DEMO</Badge>}</div>)}
    {s.journals.filter(j=>j.bookId===bookId).length===0&&<p className="text-zinc-500 text-sm">No journals yet. Record a transaction or load demo data.</p>}
   </Card>
  </div>
  <div className="grid md:grid-cols-3 gap-4 mt-4">
   <Card><h3 className="font-medium mb-2">Asset Distribution</h3>{st.assets.filter(r=>!r.v.isZero()).map(r=><div key={r.a.id} className="flex justify-between text-sm py-1"><span>{r.a.name}</span><span>{fmt(r.v,cur)}</span></div>)}{st.assets.every(r=>r.v.isZero())&&<p className="text-zinc-500 text-sm">No asset balances yet.</p>}</Card>
   <Card><h3 className="font-medium mb-2">Liability Distribution</h3>{st.liabs.filter(r=>!r.v.isZero()).map(r=><div key={r.a.id} className="flex justify-between text-sm py-1"><span>{r.a.name}</span><span>{fmt(r.v,cur)}</span></div>)}{st.liabs.every(r=>r.v.isZero())&&<p className="text-zinc-500 text-sm">No liability balances yet.</p>}</Card>
   <Card><h3 className="font-medium mb-2">Quick Actions</h3><div className="flex flex-col gap-2 text-sm"><Link className="text-indigo-300 hover:underline" to="/accounting">Open general ledger →</Link><Link className="text-indigo-300 hover:underline" to="/banking">Reconcile a bank account →</Link><Link className="text-indigo-300 hover:underline" to="/spreadsheet">Build a spreadsheet summary →</Link><Link className="text-indigo-300 hover:underline" to="/reports">View balance sheet →</Link></div></Card>
  </div>
 </div>;
}
