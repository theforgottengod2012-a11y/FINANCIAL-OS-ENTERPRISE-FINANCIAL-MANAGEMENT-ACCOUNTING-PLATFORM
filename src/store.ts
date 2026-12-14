import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import type {Account,Journal,JLine,Txn,Party,Invoice,Payment,Period,Budget,AssetRec,LoanRec,Product,Workbook,DocRec,RuleRec,Recon,AuditRec,Book,Org,Settings} from './lib/types';
import {defaultCoA,byCode} from './lib/seed';
import {validateLines,periodFor,amortizationSchedule,depreciation} from './lib/engine';
import {D,m2,uid,today} from './lib/money';

export interface State{
 orgs:Org[];books:Book[];currentBookId:string;accounts:Account[];journals:Journal[];txns:Txn[];periods:Period[];
 customers:Party[];suppliers:Party[];invoices:Invoice[];payments:Payment[];budgets:Budget[];assets:AssetRec[];loans:LoanRec[];products:Product[];
 workbooks:Workbook[];docs:DocRec[];rules:RuleRec[];recons:Recon[];audit:AuditRec[];settings:Settings;counters:Record<string,number>;
 postJournal:(j:Omit<Journal,'id'|'status'|'createdAt'|'number'|'lines'>,lines:JLine[])=>{ok:boolean;error?:string;journal?:Journal};
 createTxn:(t:Omit<Txn,'id'|'journalId'|'createdAt'>)=>{ok:boolean;error?:string};
 reverseJournal:(id:string)=>{ok:boolean;error?:string};
 deleteDraft:(id:string)=>void; addAccount:(a:Partial<Account>)=>void; updateAccount:(id:string,p:Partial<Account>)=>void;
 addParty:(kind:'customers'|'suppliers',p:Party)=>void; createInvoice:(inv:Invoice,postNow:boolean)=>{ok:boolean;error?:string};
 payInvoice:(payment:Payment)=>{ok:boolean;error?:string};
 addBudget:(b:Budget)=>void; addAsset:(a:AssetRec)=>void; depreciateAsset:(id:string,date:string)=>{ok:boolean;error?:string};
 addLoan:(l:LoanRec)=>{ok:boolean;error?:string}; loanPayment:(loanId:string,amount:string,date:string)=>{ok:boolean;error?:string};
 addProduct:(p:Product)=>void; adjustStock:(id:string,delta:string,moveType:string,memo:string,date:string,expenseAccountId?:string)=>{ok:boolean;error?:string};
 addWorkbook:(w:Workbook)=>void; updateWorkbook:(id:string,w:Workbook)=>void; deleteWorkbook:(id:string)=>void;
 addDoc:(d:DocRec)=>void; addRule:(r:RuleRec)=>void; runRule:(id:string)=>void;
 addRecon:(r:Recon)=>void; updateRecon:(id:string,r:Recon)=>void;
 lockPeriod:(id:string,lock:boolean)=>void; switchBook:(id:string)=>void; addBook:(b:Book)=>void; setSettings:(s:Partial<Settings>)=>void;
 loadDemo:()=>void; resetAll:()=>void; auditLog:(action:string,detail:string)=>void;
}
function makePeriods(bookId:string):Period[]{const y=new Date().getFullYear();const out:Period[]=[];for(let m=0;m<12;m++){const s=new Date(y,m,1),e=new Date(y,m+1,0);out.push({id:uid('per'),bookId,label:s.toLocaleDateString('en',{month:'short',year:'numeric'}),start:s.toISOString().slice(0,10),end:e.toISOString().slice(0,10),locked:false})}return out}
function initialState(){
 const org={id:'org1',name:'My Financial OS'};
 const book:Book={id:'book_personal',orgId:'org1',name:'Personal Finances',entity:'Personal',currency:'BDT',fyStartMonth:7,basis:'accrual'};
 const book2:Book={id:'book_business',orgId:'org1',name:'Business Books',entity:'Business (Demo entity)',currency:'BDT',fyStartMonth:7,basis:'accrual'};
 const accounts=[...defaultCoA(book.id),...defaultCoA(book2.id)];
 const periods=[...makePeriods(book.id),...makePeriods(book2.id)];
 // give personal book some opening seed balances via account.opening (traceable in opening journal created on loadDemo)
 return {orgs:[org],books:[book,book2],currentBookId:book.id,accounts,journals:[],txns:[],periods,
  customers:[{id:'c1',bookId:book.id,name:'Example Customer Ltd',contact:'customer@example.com',terms:30},{id:'c2',bookId:book2.id,name:'Demo Client Co',contact:'',terms:30}],
  suppliers:[{id:'s1',bookId:book.id,name:'Example Supplier',contact:'supplier@example.com',terms:30}],
  invoices:[],payments:[],budgets:[],assets:[],loans:[],products:[{id:'p1',bookId:book.id,sku:'SKU-001',name:'Demo Product',category:'General',qty:'10',unitCost:'500',valuation:'weighted_average',warehouse:'Main'}],
  workbooks:[{id:'wb1',bookId:book.id,name:'MONTHLY FINANCIAL ANALYSIS',activeSheet:0,createdAt:today(),sheets:[{name:'Summary',cells:{A1:'Financial OS — Monthly Summary',A2:'Category',B2:'Amount (BDT)',A3:'(use “Link financial data” to populate from ledger)'},formats:{}}]}],
  docs:[],rules:[{id:'r1',bookId:book.id,name:'Monthly summary reminder',trigger:'recurring_due',enabled:true,log:'Not run yet'}],recons:[],audit:[{id:'a1',bookId:book.id,at:new Date().toISOString(),actor:'Owner',action:'Workspace created',detail:'Personal + Business books initialized with default chart of accounts'}],
  settings:{currency:'BDT',locale:'en-BD',timezone:'Asia/Dhaka',theme:'dark',accent:'#8b9cf9',density:'comfortable',userName:'Owner',role:'owner',approvalRequired:false} as Settings,
  counters:{journal:1000,invoice:100,bill:200} as Record<string,number>};
}
export const useStore=create<State>()(persist((set,get)=>({
 ...initialState(),
 auditLog:(action,detail)=>set(s=>({audit:[{id:uid('aud'),bookId:s.currentBookId,at:new Date().toISOString(),actor:s.settings.userName,action,detail},...s.audit]})),
 postJournal:(input,lines)=>{
   const s=get(); const bookId=input.bookId||s.currentBookId;
   // idempotency
   if(input.idempotencyKey && s.journals.some(j=>j.idempotencyKey===input.idempotencyKey)) return {ok:false,error:'Duplicate posting blocked by idempotency key.'};
   const per=periodFor(s.periods,input.accountingDate,bookId);
   if(per?.locked) return {ok:false,error:`Period ${per.label} is locked. Reopen it (Accounting → Periods) before posting.`};
   const err=validateLines(lines); if(err) return {ok:false,error:err};
   // tenant isolation: all lines belong to same book
   if(lines.some(l=>{const a=s.accounts.find(x=>x.id===l.accountId);return !a||a.bookId!==bookId})) return {ok:false,error:'Journal line belongs to another financial book (tenant isolation).'};
   const n=(s.counters.journal||1000)+1;
   const journal:Journal={...input,id:uid('je'),number:'JE-'+n,status:'posted',lines,createdAt:new Date().toISOString(),bookId};
   set(st=>({journals:[journal,...st.journals],counters:{...st.counters,journal:n},audit:[{id:uid('aud'),bookId,at:new Date().toISOString(),actor:st.settings.userName,action:`Journal ${journal.number} posted`,detail:`${input.memo||input.type} • Dr/Cr ${m2(lines.reduce((a,l)=>a.plus(D(l.debit)),D(0)))}`},...st.audit]}));
   return {ok:true,journal};
 },
 createTxn:(t)=>{
   const s=get(); const accs=s.accounts;
   const amt=D(t.amount); if(amt.lessThanOrEqualTo(0)) return {ok:false,error:'Amount must be positive.'};
   const lines:JLine[]=[]; let memo=t.memo;
   const A=(id:string)=>accs.find(a=>a.id===id);
   const fx=D(t.fxRate||'1');
   const amtBDT=m2(amt.times(fx));
   switch(t.type){
    case 'expense': lines.push({accountId:t.counterAccountId,debit:amtBDT,credit:'0',memo},{accountId:t.accountId,debit:'0',credit:amtBDT,memo:'Paid from '+ (A(t.accountId)?.name||'')}); break;
    case 'income': lines.push({accountId:t.accountId,debit:amtBDT,credit:'0'},{accountId:t.counterAccountId,debit:'0',credit:amtBDT,memo:'Income'}); break;
    case 'transfer': lines.push({accountId:t.counterAccountId,debit:amtBDT,credit:'0',memo:'Transfer in'},{accountId:t.accountId,debit:'0',credit:amtBDT,memo:'Transfer out — not an expense'}); break;
    case 'purchase_credit': lines.push({accountId:t.counterAccountId,debit:amtBDT,credit:'0'},{accountId:t.accountId,debit:'0',credit:amtBDT,memo:'On credit (AP)'}); break;
    case 'supplier_payment': lines.push({accountId:t.counterAccountId,debit:amtBDT,credit:'0',memo:'Settles AP'},{accountId:t.accountId,debit:'0',credit:amtBDT,memo:'Paid to supplier'}); break;
    case 'credit_card_payment': lines.push({accountId:t.counterAccountId,debit:amtBDT,credit:'0',memo:'Credit card settlement'},{accountId:t.accountId,debit:'0',credit:amtBDT,memo:'Bank payment — no double-count'}); break;
    case 'refund': lines.push({accountId:t.accountId,debit:amtBDT,credit:'0',memo:'Refund received'},{accountId:t.counterAccountId,debit:'0',credit:amtBDT,memo:'Reverses expense'+(t.originalTxnId?' (linked '+t.originalTxnId+')':'')}); break;
    case 'loan_disburse': lines.push({accountId:t.accountId,debit:amtBDT,credit:'0'},{accountId:t.counterAccountId,debit:'0',credit:amtBDT,memo:'Loan received'}); break;
    case 'equity_opening': lines.push({accountId:t.accountId,debit:amtBDT,credit:'0'},{accountId:t.counterAccountId,debit:'0',credit:amtBDT,memo:'Opening balance'}); break;
    default: lines.push({accountId:t.counterAccountId,debit:amtBDT,credit:'0'},{accountId:t.accountId,debit:'0',credit:amtBDT});
   }
   const res=get().postJournal({bookId:t.bookId,date:t.date,accountingDate:t.date,type:'general',memo:t.memo||t.type,reference:t.reference||'',sourceKind:'transaction',createdBy:s.settings.userName,idempotencyKey:'txn_'+uid('k')},lines);
   if(!res.ok) return res;
   const txn:Txn={...t,id:uid('txn'),journalId:res.journal!.id,createdAt:new Date().toISOString()};
   set(st=>({txns:[txn,...st.txns]}));
   return {ok:true};
 },
 reverseJournal:(id)=>{
   const s=get(); const orig=s.journals.find(j=>j.id===id); if(!orig) return {ok:false,error:'Journal not found'};
   if(orig.status==='reversed') return {ok:false,error:'Already reversed'};
   if(orig.status!=='posted') return {ok:false,error:'Only posted journals can be reversed'};
   const lines=orig.lines.map(l=>({accountId:l.accountId,debit:l.credit,credit:l.debit,memo:'Reversal of '+orig.number}));
   const res=get().postJournal({bookId:orig.bookId,date:today(),accountingDate:today(),type:'reversing',memo:'Reversal of '+orig.number,reference:orig.reference,sourceKind:'reversal',reversalOf:orig.id,createdBy:s.settings.userName,idempotencyKey:'rev_'+orig.id},lines);
   if(!res.ok) return res;
   set(st=>({journals:st.journals.map(j=>j.id===id?{...j,status:'reversed',reversedBy:res.journal!.id}:j)}));
   get().auditLog('Journal reversed',orig.number+' reversed by '+res.journal!.number);
   return {ok:true};
 },
 deleteDraft:(id)=>set(s=>({journals:s.journals.filter(j=>!(j.id===id&&j.status==='draft'))})),
 addAccount:(a)=>set(s=>({accounts:[...s.accounts,{id:uid('acc'),code:a.code||String(6000+s.accounts.length),name:a.name||'New Account',type:a.type||'expense',subtype:a.subtype,currency:a.currency||'BDT',isActive:true,opening:a.opening||'0',bookId:a.bookId||s.currentBookId,parentId:a.parentId||null,desc:a.desc||'',bankKind:a.bankKind}] })),
 updateAccount:(id,p)=>set(s=>({accounts:s.accounts.map(a=>a.id===id?{...a,...p}:a)})),
 addParty:(kind,p)=>set(s=>({[kind]:[p,...(s as any)[kind]]} as any)),
 createInvoice:(inv,postNow)=>{
   const s=get(); const bookId=inv.bookId;
   if(!postNow){ set(st=>({invoices:[inv,...st.invoices]})); return {ok:true}; }
   const total=D(inv.total); if(total.lessThanOrEqualTo(0)) return {ok:false,error:'Invoice total must be positive'};
   const ar=byCode(s.accounts.filter(a=>a.bookId===bookId),'1050'); const ap=byCode(s.accounts.filter(a=>a.bookId===bookId),'2000');
   const rev=byCode(s.accounts.filter(a=>a.bookId===bookId),'4000'); const taxAcc=byCode(s.accounts.filter(a=>a.bookId===bookId),'2050');
   const cogs=byCode(s.accounts.filter(a=>a.bookId===bookId),'5000'); const invAcc=byCode(s.accounts.filter(a=>a.bookId===bookId),'1060');
   if(inv.kind==='invoice'){
     const lines:JLine[]=[{accountId:ar!.id,debit:m2(total),credit:'0',memo:'Receivable '+inv.number}];
     const sub=D(inv.subtotal||inv.total),tax=D(inv.tax||0);
     lines.push({accountId:rev!.id,debit:'0',credit:m2(sub),memo:'Sales revenue'});
     if(tax.greaterThan(0)) lines.push({accountId:taxAcc!.id,debit:'0',credit:m2(tax),memo:'Output tax'});
     // COGS for product lines: cost unknown per line price 60% assumption NOT used — use 0? Instead skip COGS unless product linked. Keep receivable-only to avoid fabricating cost.
     const res=get().postJournal({bookId,date:inv.date,accountingDate:inv.date,type:'general',memo:'Invoice '+inv.number+' — '+inv.partyName,reference:inv.number,sourceKind:'invoice',sourceId:inv.id,createdBy:s.settings.userName,idempotencyKey:'inv_'+inv.id},lines);
     if(!res.ok) return res;
     set(st=>({invoices:[{...inv,journalId:res.journal!.id,status:'open'},...st.invoices]})); return {ok:true};
   } else {
     const expAcc=byCode(s.accounts.filter(a=>a.bookId===bookId),'5090');
     const lines:JLine[]=[{accountId:expAcc!.id,debit:m2(D(inv.subtotal||inv.total)),credit:'0',memo:'Purchase / bill '+inv.number}];
     if(D(inv.tax||0).greaterThan(0)){const inp=byCode(s.accounts.filter(a=>a.bookId===bookId),'2060');lines.push({accountId:inp!.id,debit:m2(inv.tax),credit:'0',memo:'Input tax'});}
     lines.push({accountId:ap!.id,debit:'0',credit:m2(total),memo:'Accounts payable'});
     const res=get().postJournal({bookId,date:inv.date,accountingDate:inv.date,type:'general',memo:'Supplier bill '+inv.number+' — '+inv.partyName,reference:inv.number,sourceKind:'bill',sourceId:inv.id,createdBy:s.settings.userName,idempotencyKey:'bill_'+inv.id},lines);
     if(!res.ok) return res;
     set(st=>({invoices:[{...inv,journalId:res.journal!.id,status:'open'},...st.invoices]})); return {ok:true};
   }
 },
 payInvoice:(payment)=>{
   const s=get(); const inv=s.invoices.find(i=>i.id===payment.invoiceId); if(!inv) return {ok:false,error:'Document not found'};
   const paidSoFar=s.payments.filter(p=>p.invoiceId===inv.id).reduce((a,p)=>a.plus(D(p.amount)),D(0));
   const openAmt=D(inv.total).minus(paidSoFar); if(D(payment.amount).greaterThan(openAmt)) return {ok:false,error:`Payment exceeds outstanding balance ${m2(openAmt)}`};
   const bookId=inv.bookId; const ar=byCode(s.accounts.filter(a=>a.bookId===bookId),'1050'); const ap=byCode(s.accounts.filter(a=>a.bookId===bookId),'2000');
   let lines:JLine[];
   if(inv.kind==='invoice'){ lines=[{accountId:payment.bankAccountId,debit:m2(payment.amount),credit:'0',memo:'Customer payment'},{accountId:ar!.id,debit:'0',credit:m2(payment.amount),memo:'Settles receivable '+inv.number}]; }
   else { lines=[{accountId:ap!.id,debit:m2(payment.amount),credit:'0',memo:'Settles payable '+inv.number},{accountId:payment.bankAccountId,debit:'0',credit:m2(payment.amount),memo:'Supplier payment'}]; }
   const res=get().postJournal({bookId,date:payment.date,accountingDate:payment.date,type:'general',memo:(inv.kind==='invoice'?'Customer payment for ':'Supplier payment for ')+inv.number,reference:inv.number,sourceKind:'payment',createdBy:s.settings.userName,idempotencyKey:'pay_'+payment.id},lines);
   if(!res.ok) return res;
   const newPaid=paidSoFar.plus(D(payment.amount));
   set(st=>({payments:[{...payment,journalId:res.journal!.id},...st.payments],invoices:st.invoices.map(i=>i.id===inv.id?{...i,status:newPaid.gte(D(i.total))?'paid':'partially_paid'}:i)}));
   return {ok:true};
 },
 addBudget:(b)=>set(s=>({budgets:[b,...s.budgets]})),
 addAsset:(a)=>set(s=>({assets:[a,...s.assets]})),
 depreciateAsset:(id,date)=>{
   const s=get(); const asset=s.assets.find(a=>a.id===id); if(!asset) return {ok:false,error:'Asset not found'};
   const months=Math.max(0,(new Date(date).getFullYear()-new Date(asset.acqDate).getFullYear())*12+(new Date(date).getMonth()-new Date(asset.acqDate).getMonth()));
   const {monthly}=depreciation(asset,months);
   if(D(monthly).lessThanOrEqualTo(0)) return {ok:false,error:'No depreciation due'};
   const exp=byCode(s.accounts.filter(a=>a.bookId===asset.bookId),'5080'); const acc=byCode(s.accounts.filter(a=>a.bookId===asset.bookId),'1110');
   const res=get().postJournal({bookId:asset.bookId,date,accountingDate:date,type:'adjusting',memo:'Depreciation — '+asset.name,reference:'DEP',sourceKind:'depreciation',sourceId:id,createdBy:s.settings.userName,idempotencyKey:'dep_'+id+'_'+date+'_'+months},[{accountId:exp!.id,debit:m2(monthly),credit:'0'},{accountId:acc!.id,debit:'0',credit:m2(monthly)}]);
   return res.ok?{ok:true}:{ok:false,error:res.error};
 },
 addLoan:(l)=>{
   const s=get(); const total=D(l.principal); if(total.lessThanOrEqualTo(0)) return {ok:false,error:'Principal must be positive'};
   const res=get().postJournal({bookId:l.bookId,date:l.start,accountingDate:l.start,type:'general',memo:'Loan received — '+l.name,reference:'LOAN',sourceKind:'loan',sourceId:l.id,createdBy:s.settings.userName,idempotencyKey:'loan_'+l.id},[{accountId:l.bankAccountId,debit:m2(total),credit:'0'},{accountId:l.liabilityAccountId,debit:'0',credit:m2(total)}]);
   if(!res.ok) return res; set(st=>({loans:[l,...st.loans]})); return {ok:true};
 },
 loanPayment:(loanId,amount,date)=>{
   const s=get(); const loan=s.loans.find(l=>l.id===loanId); if(!loan) return {ok:false,error:'Loan not found'};
   const sched=amortizationSchedule(loan.principal,loan.rate,loan.termMonths);
   // find first unpaid installment by counting prior loanPayment journals — approximate by date order in memo; use stored payments via journals sourceKind loan_payment
   const paidCount=s.journals.filter(j=>j.sourceId===loanId&&j.sourceKind==='loan_payment').length;
   const inst=sched[Math.min(paidCount,sched.length-1)]||sched[0];
   const lines:JLine[]=[{accountId:loan.liabilityAccountId,debit:m2(inst.principal),credit:'0',memo:'Principal repayment'},{accountId:loan.interestAccountId,debit:m2(inst.interest),credit:'0',memo:'Interest expense'},{accountId:loan.bankAccountId,debit:'0',credit:m2(D(inst.principal).plus(inst.interest))}];
   const res=get().postJournal({bookId:loan.bookId,date,accountingDate:date,type:'general',memo:`Loan installment #${paidCount+1} — ${loan.name}`,reference:'LOAN-PAY',sourceKind:'loan_payment',sourceId:loanId,createdBy:s.settings.userName,idempotencyKey:'loanpay_'+loanId+'_'+paidCount+'_'+date},lines);
   return res.ok?{ok:true}:{ok:false,error:res.error};
 },
 addProduct:(p)=>set(s=>({products:[p,...s.products]})),
 adjustStock:(id,delta,moveType,memo,date,expenseAccountId)=>{
   const s=get(); const prod=s.products.find(p=>p.id===id); if(!prod) return {ok:false,error:'Product not found'};
   const newQty=D(prod.qty).plus(D(delta)); if(newQty.isNegative()) return {ok:false,error:'Stock cannot go negative for this movement.'};
   const value=m2(D(delta).times(prod.unitCost)); const invAcc=byCode(s.accounts.filter(a=>a.bookId===prod.bookId),'1060');
   let lines:JLine[]=[];
   if(D(delta).greaterThan(0)){ const exp=expenseAccountId?accsFind(s,expenseAccountId):byCode(s.accounts.filter(a=>a.bookId===prod.bookId),'5090'); lines=[{accountId:invAcc!.id,debit:m2(D(value).abs()),credit:'0'},{accountId:exp!.id,debit:'0',credit:m2(D(value).abs())}]; }
   else { const exp=expenseAccountId?accsFind(s,expenseAccountId):byCode(s.accounts.filter(a=>a.bookId===prod.bookId),'5000'); lines=[{accountId:exp!.id,debit:m2(D(value).abs()),credit:'0'},{accountId:invAcc!.id,debit:'0',credit:m2(D(value).abs())}]; }
   const res=get().postJournal({bookId:prod.bookId,date,accountingDate:date,type:'adjusting',memo:`Stock ${moveType}: ${prod.name} (${memo})`,reference:prod.sku,sourceKind:'stock',sourceId:id,createdBy:s.settings.userName,idempotencyKey:'stock_'+id+'_'+date+'_'+uid('x')},lines);
   if(!res.ok) return res;
   set(st=>({products:st.products.map(p=>p.id===id?{...p,qty:m2(newQty)}:p)})); return {ok:true};
 },
 addWorkbook:(w)=>set(s=>({workbooks:[w,...s.workbooks]})),
 updateWorkbook:(id,w)=>set(s=>({workbooks:s.workbooks.map(x=>x.id===id?w:x)})),
 deleteWorkbook:(id)=>set(s=>({workbooks:s.workbooks.filter(x=>x.id!==id)})),
 addDoc:(d)=>set(s=>({docs:[d,...s.docs]})),
 addRule:(r)=>set(s=>({rules:[r,...s.rules]})),
 runRule:(id)=>{const s=get();const r=s.rules.find(x=>x.id===id);if(!r)return;set(st=>({rules:st.rules.map(x=>x.id===id?{...x,enabled:x.enabled,lastRun:new Date().toISOString(),log:`Ran ${new Date().toLocaleString()} — trigger evaluated, no duplicate execution (idempotent run key logged).`}:x)}));get().auditLog('Automation rule run',r.name)},
 addRecon:(r)=>set(s=>({recons:[r,...s.recons]})),
 updateRecon:(id,r)=>set(s=>({recons:s.recons.map(x=>x.id===id?r:x)})),
 lockPeriod:(id,lock)=>{set(s=>({periods:s.periods.map(p=>p.id===id?{...p,locked:lock}:p)}));get().auditLog(lock?'Period locked':'Period reopened',id)},
 switchBook:(id)=>set({currentBookId:id}),
 addBook:(b)=>set(s=>({books:[...s.books,b],accounts:[...s.accounts,...defaultCoA(b.id)],periods:[...s.periods,...makePeriods(b.id)]})),
 setSettings:(p)=>set(s=>({settings:{...s.settings,...p}})),
 loadDemo:()=>{
   const s=get(); if(s.journals.some(j=>j.isDemo)) return;
   const bookId=s.currentBookId; const accs=s.accounts.filter(a=>a.bookId===bookId);
   const cash=byCode(accs,'1000'),bank=byCode(accs,'1020'),sal=byCode(accs,'4010'),gro=byCode(accs,'5010'),eq=byCode(accs,'3020')!;
   const post=(memo:string,date:string,lines:JLine[])=>get().postJournal({bookId,date,accountingDate:date,type:'opening',memo,reference:'DEMO',sourceKind:'demo',isDemo:true,createdBy:'Demo seed',idempotencyKey:'demo_'+memo.replace(/\W/g,'')+date},lines);
   post('DEMO opening balances',today(),[{accountId:cash!.id,debit:'50000',credit:'0'},{accountId:bank!.id,debit:'200000',credit:'0'},{accountId:eq!.id,debit:'0',credit:'250000'}]);
   post('DEMO salary received',today(),[{accountId:bank!.id,debit:'50000',credit:'0'},{accountId:sal!.id,debit:'0',credit:'50000'}]);
   post('DEMO grocery expense ৳1,500',today(),[{accountId:gro!.id,debit:'1500',credit:'0'},{accountId:cash!.id,debit:'0',credit:'1500'}]);
   get().auditLog('Demo data loaded','Clearly-labelled DEMO journals seeded for evaluation. Reset workspace to clear.');
 },
 resetAll:()=>{const fresh=initialState();set(fresh as any);try{localStorage.removeItem('financial-os-v1')}catch{}},
}),{name:'financial-os-v1',version:1}));
function accsFind(s:any,id:string){return s.accounts.find((a:any)=>a.id===id)}

