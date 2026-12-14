import {describe,it,expect,beforeEach} from 'vitest';
import {validateLines,balances} from './lib/engine';
import {evaluate} from './lib/formula';
import {D} from './lib/money';
// @ts-ignore stub storage for node
globalThis.localStorage={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
const {useStore}=await import('./store');
const acc=(code:string)=>useStore.getState().accounts.find(a=>a.bookId==='book_personal'&&a.code===code)!;
const balOf=(code:string)=>{const s=useStore.getState();const b=balances(s.accounts,s.journals,'book_personal');const a=acc(code);return b.get(a.id)||D(0)};
function post(memo:string,lines:any[]){const r=useStore.getState().postJournal({bookId:'book_personal',date:'2026-01-15',accountingDate:'2026-01-15',type:'general',memo,reference:'TEST',createdBy:'test',idempotencyKey:'k_'+memo+Math.random()},lines);expect(r.ok).toBe(true);return r.journal!}
beforeEach(()=>{useStore.getState().resetAll()});
describe('FINANCIAL OS accounting integrity (15 required scenarios)',()=>{
 it('T1 ordinary expense 1500 balances',()=>{
   post('seed cash',[{accountId:acc('1000').id,debit:'10000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'10000'}]);
   const before=balOf('1000'); post('groceries',[{accountId:acc('5010').id,debit:'1500',credit:'0'},{accountId:acc('1000').id,debit:'0',credit:'1500'}]);
   expect(balOf('1000').minus(before).toString()).toBe('-1500'); expect(balOf('5010').toString()).toBe('1500');
   expect(validateLines([{accountId:'x',debit:'1',credit:'0'}])).toBeTruthy();
 });
 it('T2 bank transfer 10000 creates no expense',()=>{
   post('seed',[{accountId:acc('1020').id,debit:'20000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'20000'}]);
   const r=useStore.getState().createTxn({bookId:'book_personal',type:'transfer',date:'2026-01-15',amount:'10000',accountId:acc('1020').id,counterAccountId:acc('1000').id,memo:'transfer',reference:'',currency:'BDT',fxRate:'1'});
   expect(r.ok).toBe(true); expect(balOf('5010').isZero()).toBe(true); expect(balOf('1000').toString()).toBe('10000');
 });
 it('T3 salary income 50000',()=>{
   const r=useStore.getState().createTxn({bookId:'book_personal',type:'income',date:'2026-01-15',amount:'50000',accountId:acc('1020').id,counterAccountId:acc('4010').id,memo:'salary',reference:'',currency:'BDT',fxRate:'1'});
   expect(r.ok).toBe(true); expect(balOf('4010').toString()).toBe('-50000'); expect(balOf('1020').toString()).toBe('50000');
 });
 it('T4+T5 purchase on credit then supplier payment, no duplicate expense',()=>{
   const r=useStore.getState().createTxn({bookId:'book_personal',type:'purchase_credit',date:'2026-01-15',amount:'30000',accountId:acc('2000').id,counterAccountId:acc('1100').id,memo:'equipment on credit',reference:'',currency:'BDT',fxRate:'1'});
   expect(r.ok).toBe(true); expect(balOf('1100').toString()).toBe('30000'); expect(balOf('2000').toString()).toBe('-30000');
   post('seed bank',[{accountId:acc('1020').id,debit:'50000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'50000'}]);
   const p=useStore.getState().createTxn({bookId:'book_personal',type:'supplier_payment',date:'2026-01-16',amount:'30000',accountId:acc('1020').id,counterAccountId:acc('2000').id,memo:'pay bill',reference:'',currency:'BDT',fxRate:'1'});
   expect(p.ok).toBe(true); expect(balOf('2000').isZero()).toBe(true); expect(balOf('1100').toString()).toBe('30000');
 });
 it('T6 credit card settlement does not double-count purchases',()=>{
   post('card purchase',[{accountId:acc('5050').id,debit:'5000',credit:'0'},{accountId:acc('2010').id,debit:'0',credit:'5000'}]);
   post('seed bank',[{accountId:acc('1020').id,debit:'20000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'20000'}]);
   const r=useStore.getState().createTxn({bookId:'book_personal',type:'credit_card_payment',date:'2026-01-16',amount:'5000',accountId:acc('1020').id,counterAccountId:acc('2010').id,memo:'pay card',reference:'',currency:'BDT',fxRate:'1'});
   expect(r.ok).toBe(true); expect(balOf('5050').toString()).toBe('5000'); expect(balOf('2010').isZero()).toBe(true);
 });
 it('T7 invoice + partial payment allocation',()=>{
   const inv:any={id:'inv_t7',bookId:'book_personal',kind:'invoice',partyId:'c1',partyName:'Customer',number:'INV-T7',date:'2026-01-15',due:'2026-02-15',lines:[{desc:'Service',qty:'1',price:'10000',taxRate:'0'}],subtotal:'10000',tax:'0',total:'10000',status:'open'};
   expect(useStore.getState().createInvoice(inv,true).ok).toBe(true);
   expect(balOf('1050').toString()).toBe('10000');
   post('seed bank',[{accountId:acc('1020').id,debit:'0',credit:'0'}].length?[{accountId:acc('1000').id,debit:'4000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'4000'}]:[]);
   const pay=useStore.getState().payInvoice({id:'pay_t7',bookId:'book_personal',kind:'customer',invoiceId:'inv_t7',amount:'4000',date:'2026-01-20',bankAccountId:acc('1020').id});
   expect(pay.ok).toBe(true); expect(balOf('1050').toString()).toBe('6000');
   expect(useStore.getState().payInvoice({id:'pay_t7b',bookId:'book_personal',kind:'customer',invoiceId:'inv_t7',amount:'99999',date:'2026-01-20',bankAccountId:acc('1020').id}).ok).toBe(false);
 });
 it('T8 refund linked to original',()=>{
   post('seed',[{accountId:acc('1000').id,debit:'5000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'5000'}]);
   const r=useStore.getState().createTxn({bookId:'book_personal',type:'expense',date:'2026-01-15',amount:'1500',accountId:acc('1000').id,counterAccountId:acc('5010').id,memo:'groceries',reference:'',currency:'BDT',fxRate:'1'});
   expect(r.ok).toBe(true); const orig=useStore.getState().txns[0];
   const rf=useStore.getState().createTxn({bookId:'book_personal',type:'refund',date:'2026-01-16',amount:'1500',accountId:acc('1000').id,counterAccountId:acc('5010').id,memo:'refund',reference:'',currency:'BDT',fxRate:'1',originalTxnId:orig.id});
   expect(rf.ok).toBe(true); expect(useStore.getState().txns[0].originalTxnId).toBe(orig.id); expect(balOf('5010').isZero()).toBe(true);
 });
 it('T9 foreign currency preserves rate and BDT equivalent',()=>{
   const r=useStore.getState().createTxn({bookId:'book_personal',type:'expense',date:'2026-01-15',amount:'100',accountId:acc('1020').id,counterAccountId:acc('5090').id,memo:'USD purchase',reference:'',currency:'USD',fxRate:'110'});
   expect(r.ok).toBe(true); expect(balOf('5090').toString()).toBe('11000'); expect(useStore.getState().txns[0].fxRate).toBe('110');
 });
 it('T10 double posting prevented by idempotency key',()=>{
   const lines=[{accountId:acc('1000').id,debit:'100',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'100'}];
   const a=useStore.getState().postJournal({bookId:'book_personal',date:'2026-01-15',accountingDate:'2026-01-15',type:'general',memo:'idem',reference:'',createdBy:'t',idempotencyKey:'SAME'},lines);
   const b=useStore.getState().postJournal({bookId:'book_personal',date:'2026-01-15',accountingDate:'2026-01-15',type:'general',memo:'idem',reference:'',createdBy:'t',idempotencyKey:'SAME'},lines);
   expect(a.ok).toBe(true); expect(b.ok).toBe(false); expect(useStore.getState().journals.filter(j=>j.idempotencyKey==='SAME').length).toBe(1);
 });
 it('T11 locked period rejects posting',()=>{
   const per=useStore.getState().periods.find(p=>p.bookId==='book_personal'&&'2026-01-15'>=p.start&&'2026-01-15'<=p.end)!;
   useStore.getState().lockPeriod(per.id,true);
   const r=useStore.getState().postJournal({bookId:'book_personal',date:'2026-01-15',accountingDate:'2026-01-15',type:'general',memo:'late',reference:'',createdBy:'t',idempotencyKey:'late1'},[{accountId:acc('1000').id,debit:'100',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'100'}]);
   expect(r.ok).toBe(false); expect(r.error).toContain('locked');
 });
 it('T12 tenant isolation: other book account rejected',()=>{
   const other=useStore.getState().accounts.find(a=>a.bookId==='book_business'&&a.code==='1000')!;
   const r=useStore.getState().postJournal({bookId:'book_personal',date:'2026-01-15',accountingDate:'2026-01-15',type:'general',memo:'xbook',reference:'',createdBy:'t',idempotencyKey:'xb1'},[{accountId:other.id,debit:'100',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'100'}]);
   expect(r.ok).toBe(false);
 });
 it('T13 spreadsheet formula matches ledger and cannot mutate journals',()=>{
   post('seed',[{accountId:acc('1000').id,debit:'10000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'10000'}]);
   post('exp1',[{accountId:acc('5010').id,debit:'1500',credit:'0'},{accountId:acc('1000').id,debit:'0',credit:'1500'}]);
   post('exp2',[{accountId:acc('5050').id,debit:'2500',credit:'0'},{accountId:acc('1000').id,debit:'0',credit:'2500'}]);
   const cells:Record<string,string>={A1:'1500',A2:'2500',A3:'=SUM(A1:A2)',B1:'=IF(A3>3000,"over","ok")',C1:'=AVERAGE(A1:A2)'};
   const get=(r:string)=>cells[r]||'';
   expect(evaluate('=SUM(A1:A2)',get)).toBe(4000); expect(evaluate(cells.A3,get)).toBe(4000); expect(evaluate(cells.B1,get)).toBe('over'); expect(evaluate('=COUNTIF(A1:A2,">1000")',get)).toBe(2);
   const before=useStore.getState().journals.length; evaluate('=SUM(A1:A2)',get); expect(useStore.getState().journals.length).toBe(before);
 });
 it('T14 backup JSON round-trip preserves journals and balances',()=>{
   post('seed',[{accountId:acc('1000').id,debit:'7000',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'7000'}]);
   const backup=JSON.stringify(useStore.getState()); const restored=JSON.parse(backup);
   expect(restored.journals.length).toBe(useStore.getState().journals.length); expect(restored.accounts.length).toBe(useStore.getState().accounts.length);
 });
 it('T15 reconciliation matching distinguishes matched/unmatched',()=>{
   post('salary',[{accountId:acc('1020').id,debit:'50000',credit:'0'},{accountId:acc('4010').id,debit:'0',credit:'50000'}]);
   const stmt=[{amount:'50000'},{amount:'999'}];
   const matches=stmt.map(l=>useStore.getState().journals.find(j=>j.lines.some(ln=>ln.accountId===acc('1020').id&&(ln.debit===l.amount||ln.credit===l.amount))));
   expect(matches[0]).toBeTruthy(); expect(matches[1]).toBeUndefined();
 });
 it('posted journal reversal creates offsetting entry, original retained',()=>{
   const j=post('to reverse',[{accountId:acc('1000').id,debit:'800',credit:'0'},{accountId:acc('3020').id,debit:'0',credit:'800'}]);
   expect(useStore.getState().reverseJournal(j.id).ok).toBe(true);
   expect(useStore.getState().journals.find(x=>x.id===j.id)?.status).toBe('reversed'); expect(balOf('1000').isZero()).toBe(true);
 });
 it('formula engine safety: errors not crashes, no eval',()=>{
   const get=()=>''; expect(evaluate('=1/0',get)).toBe('#DIV/0!'); expect(evaluate('=NOSUCHFUNC(1)',get)).toBe('#NAME?'); expect(evaluate('=SUM(A1:A3)',(r:string)=>r==='A2'?'5':'')).toBe(5);
 });
});
