import Decimal from 'decimal.js';
import type {Account,JLine,Journal,Period,AssetRec} from './types';
import {D,m2} from './money';
export const normalOf=(t:Account['type'])=> (t==='asset'||t==='expense')?'debit':'credit';
export function validateLines(lines:JLine[]):string|null{
 const real=lines.filter(l=>D(l.debit).greaterThan(0)||D(l.credit).greaterThan(0));
 if(real.length<2) return 'A journal needs at least two non-zero lines.';
 for(const l of real){ if(!l.accountId) return 'Every line needs an account.'; if(D(l.debit).greaterThan(0)&&D(l.credit).greaterThan(0)) return 'A line cannot be both debit and credit.'; if(D(l.debit).isNegative()||D(l.credit).isNegative()) return 'Amounts cannot be negative.'; }
 const dr=real.reduce((s,l)=>s.plus(D(l.debit)),new Decimal(0)); const cr=real.reduce((s,l)=>s.plus(D(l.credit)),new Decimal(0));
 if(!dr.equals(cr)) return `Journal does not balance: debits ${m2(dr)} ≠ credits ${m2(cr)}.`;
 if(dr.isZero()) return 'Journal total is zero.';
 return null;
}
export function postedJournals(js:Journal[],bookId:string){return js.filter(j=>j.bookId===bookId&&j.status!=='draft')}
export function balances(accounts:Account[],js:Journal[],bookId:string,until?:string,from?:string){
 const map=new Map<string,Decimal>();
 accounts.filter(a=>a.bookId===bookId).forEach(a=>map.set(a.id,D(a.opening)));
 for(const j of postedJournals(js,bookId)){
   if(until&&j.accountingDate>until) continue; if(from&&j.accountingDate<from) continue;
   for(const l of j.lines){ const cur=map.get(l.accountId)??new Decimal(0); map.set(l.accountId,cur.plus(D(l.debit)).minus(D(l.credit))); }
 }
 return map; // signed: debit-positive
}
export function signedBalance(a:Account,bal:Decimal){ return normalOf(a.type)==='debit'?bal:bal.negated(); }
export function trialBalance(accounts:Account[],js:Journal[],bookId:string,periodStart:string,periodEnd:string){
 const open=balances(accounts,js,bookId,prevDay(periodStart)); const close=balances(accounts,js,bookId,periodEnd);
 const rows=accounts.filter(a=>a.bookId===bookId).map(a=>{
   const o=open.get(a.id)??new Decimal(0); const c=close.get(a.id)??new Decimal(0);
   let pd=new Decimal(0),pc=new Decimal(0);
   for(const j of postedJournals(js,bookId)) if(j.accountingDate>=periodStart&&j.accountingDate<=periodEnd) for(const l of j.lines) if(l.accountId===a.id){pd=pd.plus(D(l.debit));pc=pc.plus(D(l.credit));}
   return {account:a,openingDebit:o.greaterThan(0)?o:new Decimal(0),openingCredit:o.lessThan(0)?o.negated():new Decimal(0),periodDebit:pd,periodCredit:pc,closingDebit:c.greaterThan(0)?c:new Decimal(0),closingCredit:c.lessThan(0)?c.negated():new Decimal(0)};
 });
 return rows;
}
export function prevDay(iso:string){const d=new Date(iso+'T00:00:00');d.setDate(d.getDate()-1);return d.toISOString().slice(0,10)}
export function periodFor(periods:Period[],date:string,bookId:string){return periods.find(p=>p.bookId===bookId&&date>=p.start&&date<=p.end)}
export function statements(accounts:Account[],js:Journal[],bookId:string,until:string){
 const bal=balances(accounts,js,bookId,until);
 const sum=(types:Account['type'][])=>accounts.filter(a=>a.bookId===bookId&&types.includes(a.type)).reduce((s,a)=>{const b=bal.get(a.id)??new Decimal(0);return s.plus(normalOf(a.type)==='debit'?b:b.negated())},new Decimal(0));
 const assets=accounts.filter(a=>a.bookId===bookId&&a.type==='asset').map(a=>({a,v:signedBalance(a,bal.get(a.id)??new Decimal(0))}));
 const liabs=accounts.filter(a=>a.bookId===bookId&&a.type==='liability').map(a=>({a,v:signedBalance(a,bal.get(a.id)??new Decimal(0))}));
 const equityAccs=accounts.filter(a=>a.bookId===bookId&&a.type==='equity').map(a=>({a,v:signedBalance(a,bal.get(a.id)??new Decimal(0))}));
 const income=sum(['income']); const expense=sum(['expense']); const net=income.minus(expense);
 const totalAssets=assets.reduce((s,r)=>s.plus(r.v),new Decimal(0)); const totalLiab=liabs.reduce((s,r)=>s.plus(r.v),new Decimal(0)); const equity=equityAccs.reduce((s,r)=>s.plus(r.v),new Decimal(0)).plus(net);
 return {assets,liabs,equityAccs,income,expense,net,totalAssets,totalLiab,equity,cashPosition:assets.filter(r=>['cash','bank'].includes(r.a.subtype||'')).reduce((s,r)=>s.plus(r.v),new Decimal(0))};
}
export function monthlySeries(accounts:Account[],js:Journal[],bookId:string,months:number){
 const out:{label:string;income:string;expense:string;net:string}[]=[]; const now=new Date();
 for(let i=months-1;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);const key=d.toISOString().slice(0,7);const start=key+'-01';const end=new Date(d.getFullYear(),d.getMonth()+1,0).toISOString().slice(0,10);
  const inc=accounts.filter(a=>a.bookId===bookId&&a.type==='income').reduce((s,a)=>s.plus(periodNet(js,bookId,a.id,start,end).negated()),new Decimal(0));
  const exp=accounts.filter(a=>a.bookId===bookId&&a.type==='expense').reduce((s,a)=>s.plus(periodNet(js,bookId,a.id,start,end)),new Decimal(0));
  out.push({label:d.toLocaleDateString('en',{month:'short'}),income:m2(inc),expense:m2(exp),net:m2(inc.minus(exp))});}
 return out;
}
export function periodNet(js:Journal[],bookId:string,accountId:string,start:string,end:string){let s=new Decimal(0);for(const j of postedJournals(js,bookId))if(j.accountingDate>=start&&j.accountingDate<=end)for(const l of j.lines)if(l.accountId===accountId)s=s.plus(D(l.debit)).minus(D(l.credit));return s}
export function depreciation(asset:AssetRec,monthsElapsed:number){
 const cost=D(asset.cost),res=D(asset.residual);const life=Math.max(1,asset.lifeMonths);
 if(asset.method==='declining'){let v=cost;const rate=new Decimal(2).div(life);for(let i=0;i<Math.min(monthsElapsed,life);i++)v=v.minus(v.times(rate));const dep=cost.minus(v);return {accumulated:m2(dep.lessThan(cost.minus(res))?dep:cost.minus(res)),monthly:m2(v.times(rate))};}
 const monthly=cost.minus(res).div(life);const acc=monthly.times(Math.min(monthsElapsed,life));return {accumulated:m2(acc),monthly:m2(monthly)};
}
export function amortizationSchedule(principal:string,annualRatePct:string,termMonths:number){
 const P=D(principal),r=D(annualRatePct).div(100).div(12),n=Math.max(1,termMonths);let bal=P;const rows:any[]=[];
 const pmt=r.isZero()?P.div(n):P.times(r).div(new Decimal(1).minus(new Decimal(1).plus(r).pow(-n)));
 for(let i=1;i<=n;i++){const interest=bal.times(r);const principalPart=pmt.minus(interest);bal=bal.minus(principalPart);if(bal.isNegative())bal=new Decimal(0);rows.push({n:i,payment:m2(pmt),interest:m2(interest),principal:m2(principalPart),balance:m2(bal)});}
 return rows;
}
export function aging(items:{due:string;open:string;date:string}[],asOf:string){
 const buckets={'Current':new Decimal(0),'1–30 days overdue':new Decimal(0),'31–60 days overdue':new Decimal(0),'61–90 days overdue':new Decimal(0),'>90 days overdue':new Decimal(0)};
 for(const it of items){const amt=D(it.open);if(amt.isZero())continue;const days=Math.floor((new Date(asOf).getTime()-new Date(it.due).getTime())/864e5);
  if(days<=0)buckets['Current']=buckets['Current'].plus(amt);else if(days<=30)buckets['1–30 days overdue']=buckets['1–30 days overdue'].plus(amt);else if(days<=60)buckets['31–60 days overdue']=buckets['31–60 days overdue'].plus(amt);else if(days<=90)buckets['61–90 days overdue']=buckets['61–90 days overdue'].plus(amt);else buckets['>90 days overdue']=buckets['>90 days overdue'].plus(amt);}
 return Object.entries(buckets).map(([k,v])=>({bucket:k,amount:m2(v)}));
}
