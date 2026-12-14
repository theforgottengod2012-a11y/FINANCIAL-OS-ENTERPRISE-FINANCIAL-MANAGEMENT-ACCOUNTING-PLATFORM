import Decimal from 'decimal.js';
Decimal.set({precision:28,rounding:Decimal.ROUND_HALF_UP});
export const D=(v:any)=>{try{return new Decimal(v??0)}catch{return new Decimal(0)}};
export const m2=(v:any)=>D(v).toFixed(2);
export const fmt=(v:any,currency='BDT')=>{const n=D(v);const sym=currency==='BDT'?'৳ ':currency+' ';return sym+Math.abs(n.toNumber()).toLocaleString('en-BD',{minimumFractionDigits:2,maximumFractionDigits:2})};
export const uid=(p='id')=>p+'_'+Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
export const today=()=>new Date().toISOString().slice(0,10);
export const fmtDate=(d:string)=>d?new Date(d+'T00:00:00').toLocaleDateString('en-BD',{day:'2-digit',month:'short',year:'numeric'}):'';
export function download(name:string,content:string,type='text/csv'){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([content],{type}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
export function csvEscape(v:any){const s=String(v??'');return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}
export function toCsv(rows:any[][]){return rows.map(r=>r.map(csvEscape).join(',')).join('\n')}
export const safeCsvCell=(v:any)=>{const s=String(v??'');return /^[=+\-@|%]/.test(s)?"'"+s:s};
