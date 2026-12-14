import type {Account} from './types';
import {uid} from './money';
export function defaultCoA(bookId:string):Account[]{
 const rows:[string,string,Account['type'],string,string?][]=[
  ['1000','Cash on Hand','asset','cash'],['1010','Petty Cash','asset','cash'],['1020','Bank — Operating (current)','asset','bank'],['1030','Bank — Savings','asset','bank'],['1040','Mobile Financial Service (bKash/Nagad)','asset','bank'],['1050','Accounts Receivable','asset','receivable'],['1060','Inventory','asset','inventory'],['1070','Prepaid Expenses','asset','other'],['1100','Fixed Assets — Equipment','asset','fixed'],['1110','Accumulated Depreciation','asset','contra'],['1200','Credit Card Receivables / Other Assets','asset','other'],
  ['2000','Accounts Payable','liability','payable'],['2010','Credit Card Liability','liability','creditcard'],['2020','Loans — Long Term','liability','loan'],['2030','Loans — Short Term','liability','loan'],['2040','Tax Payable','liability','tax'],['2050','VAT / Tax Control — Output','liability','tax'],['2060','VAT / Tax Control — Input','asset','tax'],
  ['3000','Owner Equity / Capital','equity','capital'],['3010','Retained Earnings','equity','retained'],['3020','Opening Balance Equity','equity','opening'],
  ['4000','Sales Revenue','income','revenue'],['4010','Salary Income','income','salary'],['4020','Interest Income','income','interest'],['4030','Other Income','income','other'],['4040','Exchange Gain','income','fx'],
  ['5000','Cost of Goods Sold','expense','cogs'],['5010','Groceries & Household','expense','household'],['5020','Rent','expense','housing'],['5030','Utilities','expense','housing'],['5040','Transport','expense','living'],['5050','Food & Dining','expense','living'],['5060','Salary Expense','expense','payroll'],['5070','Interest Expense','expense','finance'],['5080','Depreciation Expense','expense','depreciation'],['5090','Office & Equipment Expense','expense','operating'],['5100','Tax Expense','expense','tax'],['5110','Exchange Loss','expense','fx'],['5120','Other Expenses','expense','other']];
 return rows.map(([code,name,type,subtype])=>({id:uid('acc'),bookId,code,name,type,subtype,currency:'BDT',isActive:true,isSystem:true,opening:'0',bankKind:subtype==='bank'||subtype==='cash'?subtype:undefined,desc:''}));
}
export const byCode=(accs:Account[],code:string)=>accs.find(a=>a.code===code);
