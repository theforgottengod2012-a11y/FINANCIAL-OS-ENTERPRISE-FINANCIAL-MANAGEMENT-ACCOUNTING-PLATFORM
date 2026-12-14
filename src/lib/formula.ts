import Decimal from 'decimal.js';
import {D} from './money';
// Safe spreadsheet formula engine — tokenizer + recursive-descent parser. No eval/Function.
type Get=(ref:string)=>string;
const REF=/^\$?([A-Z]+)\$?(\d+)$/i;
export function colToNum(col:string){let n=0;for(const c of col.toUpperCase())n=n*26+(c.charCodeAt(0)-64);return n}
export function numToCol(n:number){let s='';while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s}
export function parseRef(ref:string){const m=ref.replace(/\$/g,'').match(/^([A-Z]+)(\d+)$/i);return m?{col:colToNum(m[1]),row:+m[2],colL:m[1].toUpperCase()}:null}
export function expandRange(range:string,get:Get):string[]{const[a,b]=range.split(':').map(s=>s.trim());const pa=parseRef(a),pb=parseRef(b);if(!pa||!pb)return[];const out:string[]=[];for(let r=Math.min(pa.row,pb.row);r<=Math.max(pa.row,pb.row);r++)for(let c=Math.min(pa.col,pb.col);c<=Math.max(pa.col,pb.col);c++)out.push(numToCol(c)+r);return out}
class P{
 pos=0;constructor(public toks:any[],public get:Get,public depth=0){}
 peek(){return this.toks[this.pos]} next(){return this.toks[this.pos++]}
 expr():any{return this.cmp()}
 cmp():any{let l=this.add();while(this.peek()?.t==='op'&&['=','<>','>=','<=','>','<'].includes(this.peek().v)){const op=this.next().v;const r=this.add();l=cmpOp(l,r,op)}return l}
 add():any{let l=this.term();while(this.peek()?.t==='op'&&(this.peek().v==='+'||this.peek().v==='-')){const op=this.next().v;const r=this.term();l=op==='+'?num(l)+num(r):num(l)-num(r)}return l}
 term():any{let l=this.unary();while(this.peek()?.t==='op'&&['*','/','^','%'].includes(this.peek().v)){const op=this.next().v;const r=this.unary();l=op==='*'?num(l)*num(r):op==='/'?(num(r)===0?'#DIV/0!':num(l)/num(r)):op==='^'?Math.pow(num(l),num(r)):num(l)%num(r)}return l}
 unary():any{if(this.peek()?.t==='op'&&this.peek().v==='-'){this.next();return -num(this.unary())}if(this.peek()?.t==='op'&&this.peek().v==='+'){this.next();return this.unary()}return this.atom()}
 atom():any{const t=this.next();if(!t)return '#VALUE!';
  if(t.t==='num')return t.v; if(t.t==='str')return t.v;
  if(t.t==='op'&&t.v==='('){const v=this.expr();if(this.peek()?.v===')')this.next();return v}
  if(t.t==='ref'){
    if(this.peek()?.v===':'){this.next();const end=this.next();const range=t.val+':'+(end?.val||'');return {__range:range}}
    if(this.peek()?.v==='('){ // function
      this.next();const fname=t.val.toUpperCase();const args:any[]=[];
      if(this.peek()?.v!==')'){args.push(this.expr());while(this.peek()?.v===','){this.next();args.push(this.expr())}}
      if(this.peek()?.v===')')this.next();return callFn(fname,args,this.get,this.depth);
    }
    const raw=this.get(t.val.toUpperCase()); return raw===''||raw===undefined?0:(isNaN(Number(raw))?raw:Number(raw));
  }
  return '#VALUE!';
 }
}
function num(v:any):number{if(v&&typeof v==='object'&&v.__range)return 0;const n=Number(v);return isNaN(n)?0:n}
function cmpOp(l:any,r:any,op:string):boolean{const a=typeof l==='string'?l:num(l),b=typeof r==='string'?r:num(r);switch(op){case '=':return a===b;case '<>':return a!==b;case '>':return a>b;case '<':return a<b;case '>=':return a>=b;case '<=':return a<=b}return false}
function flatten(args:any[],get:Get):any[]{const out:any[]=[];for(const a of args){if(a&&a.__range)for(const ref of expandRange(a.__range,get)){const raw=get(ref);out.push(raw===''?'':(isNaN(Number(raw))?raw:Number(raw)))}else out.push(a)}return out}
function callFn(name:string,args:any[],get:Get,depth:number):any{
 try{
  const flat=()=>flatten(args,get);const nums=()=>flat().filter(v=>typeof v==='number'||!isNaN(Number(v))&&v!==''&&v!==true&&v!==false).map(Number);
  switch(name){
   case 'SUM':return nums().reduce((a,b)=>a+b,0);
   case 'AVERAGE':{const n=nums();return n.length?n.reduce((a,b)=>a+b,0)/n.length:'#DIV/0!'}
   case 'MIN':return Math.min(...nums()); case 'MAX':return Math.max(...nums());
   case 'COUNT':return nums().length; case 'COUNTA':return flat().filter(v=>v!==''&&v!==0).length;
   case 'PRODUCT':return nums().reduce((a,b)=>a*b,1);
   case 'ROUND':return Math.round(num(args[0])*Math.pow(10,num(args[1]||0)))/Math.pow(10,num(args[1]||0));
   case 'ABS':return Math.abs(num(args[0]));
   case 'IF':return truthy(args[0])?args[1]:(args[2]??false);
   case 'AND':return flat().every(truthy); case 'OR':return flat().some(truthy); case 'NOT':return !truthy(args[0]);
   case 'IFERROR':return (typeof args[0]==='string'&&args[0].startsWith('#'))?args[1]:args[0];
   case 'SUMIF':{const rng=args[0];const crit=args[1];const sumRng=args[2]||args[0];let s=0;const refs=rng.__range?expandRange(rng.__range,get):[];const srefs=sumRng.__range?expandRange(sumRng.__range,get):refs;refs.forEach((ref,i)=>{if(matchCrit(get(ref),crit))s+=num(get(srefs[i]||ref))});return s}
   case 'COUNTIF':{const rng=args[0];const refs=rng.__range?expandRange(rng.__range,get):[];return refs.filter(r=>matchCrit(get(r),args[1])).length}
   case 'SUMIFS':{const sumRng=args[0];const srefs=sumRng.__range?expandRange(sumRng.__range,get):[];let s=0;srefs.forEach((ref,i)=>{let ok=true;for(let k=1;k<args.length;k+=2){const rr=args[k];const refs=rr.__range?expandRange(rr.__range,get):[];if(!matchCrit(get(refs[i]||''),args[k+1]))ok=false}if(ok)s+=num(get(ref))});return s}
   case 'COUNTIFS':{let count=0;const first=args[0].__range?expandRange(args[0].__range,get):[];first.forEach((_,i)=>{let ok=true;for(let k=0;k<args.length;k+=2){const refs=args[k].__range?expandRange(args[k].__range,get):[];if(!matchCrit(get(refs[i]||''),args[k+1]))ok=false}if(ok)count++});return count}
   case 'AVERAGEIF':{const rng=args[0];const refs=rng.__range?expandRange(rng.__range,get):[];const sr=args[2]||args[0];const srefs=sr.__range?expandRange(sr.__range,get):refs;const vals:number[]=[];refs.forEach((r,i)=>{if(matchCrit(get(r),args[1]))vals.push(num(get(srefs[i]||r)))});return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:'#DIV/0!'}
   case 'XLOOKUP':case 'VLOOKUP':{const key=args[0];const rng=args[1];const colIdx=num(args[2]||1);const refs=rng.__range?expandRange(rng.__range,get):[];const p=parseRef(rng.__range?rng.__range.split(':')[0]:'A1');if(!p)return '#REF!';const cols=Math.max(...refs.map(r=>parseRef(r)!.col))-p.col+1;for(let i=0;i<refs.length;i+=cols){if(String(get(refs[i])).toLowerCase()===String(key).toLowerCase())return get(numToCol(p.col+colIdx-1)+(parseRef(refs[i])!.row))}return '#N/A'}
   case 'INDEX':{const rng=args[0];const refs=rng.__range?expandRange(rng.__range,get):[];const p=parseRef(rng.__range?rng.__range.split(':')[0]:'A1');if(!p)return '#REF!';const cols=Math.max(...refs.map(r=>parseRef(r)!.col))-p.col+1;const r=num(args[1]||1),c=num(args[2]||1);const ref=numToCol(p.col+c-1)+(p.row+r-1);const v=get(ref);return v===''?0:v}
   case 'MATCH':{const key=args[0];const rng=args[1];const refs=rng.__range?expandRange(rng.__range,get):[];const idx=refs.findIndex(r=>String(get(r)).toLowerCase()===String(key).toLowerCase());return idx<0?'#N/A':idx+1}
   case 'TODAY':return new Date().toISOString().slice(0,10); case 'NOW':return new Date().toISOString();
   case 'YEAR':{const d=dateOf(args[0]);return d?d.getFullYear():args[0]} case 'MONTH':{const d=dateOf(args[0]);return d?d.getMonth()+1:args[0]} case 'DAY':{const d=dateOf(args[0]);return d?d.getDate():args[0]}
   case 'DATE':return new Date(num(args[0]),num(args[1]||1)-1,num(args[2]||1)).toISOString().slice(0,10);
   case 'DATEDIF':{const a=dateOf(args[0]),b=dateOf(args[1]);if(!a||!b)return '#VALUE!';return Math.floor((b.getTime()-a.getTime())/864e5)}
   case 'CONCAT':return flat().join(''); case 'TEXT':return String(args[0]??'');
   case 'LEFT':return String(args[0]??'').slice(0,num(args[1]||1)); case 'RIGHT':{const s=String(args[0]??'');return s.slice(-num(args[1]||1))} case 'MID':return String(args[0]??'').slice(num(args[1]||1)-1,num(args[1]||1)-1+num(args[2]||1)); case 'LEN':return String(args[0]??'').length;
   case 'TRUE':return true; case 'FALSE':return false;
   default:return '#NAME?';
  }}catch(e:any){return '#VALUE!'}
}
function truthy(v:any){return v===true||(typeof v==='number'&&v!==0)||(typeof v==='string'&&v!=='FALSE'&&v!=='')}
function matchCrit(cell:string,crit:any):boolean{if(typeof crit==='string'){if(crit.startsWith('>='))return Number(cell)>=Number(crit.slice(2));if(crit.startsWith('<='))return Number(cell)<=Number(crit.slice(2));if(crit.startsWith('>'))return Number(cell)>Number(crit.slice(1));if(crit.startsWith('<'))return Number(cell)<Number(crit.slice(1));if(crit.startsWith('='))return String(cell)===crit.slice(1);if(crit.includes('*')){const re=new RegExp('^'+crit.replace(/\*/g,'.*')+'$','i');return re.test(String(cell))}return String(cell).toLowerCase()===crit.toLowerCase()}return Number(cell)===Number(crit)}
function dateOf(v:any){if(v instanceof Date)return v;const d=new Date(String(v));return isNaN(d.getTime())?null:d}
function tokenize(s:string){const toks:any[]=[];let i=0;while(i<s.length){const c=s[i];if(/\s/.test(c)){i++;continue}
 if(c==='"'){let j=i+1,str='';while(j<s.length&&s[j]!=='"'){str+=s[j++]}toks.push({t:'str',v:str});i=j+1;continue}
 if(/[0-9.]/.test(c)&&/[0-9]/.test(c)){let j=i,num='';while(j<s.length&&/[0-9.]/.test(s[j]))num+=s[j++];toks.push({t:'num',v:Number(num)});i=j;continue}
 const two=s.slice(i,i+2);if(['<>','>=','<='].includes(two)){toks.push({t:'op',v:two});i+=2;continue}
 if('+-*/^%(),:=<>'.includes(c)){toks.push({t:'op',v:c});i++;continue}
 if(/[A-Za-z_$]/.test(c)){let j=i,id='';while(j<s.length&&/[A-Za-z0-9_$]/.test(s[j]))id+=s[j++];
   // $A$1 style: $ already consumed? handle $-prefixed refs
   toks.push(/[A-Za-z]/.test(id)?{t:'ref',val:id}:{t:'ref',val:id});i=j;continue}
 i++}return toks}
export function evaluate(formula:string,getRaw:Get,depth=0):any{
 if(depth>20)return '#CYCLE!';
 if(!formula.startsWith('='))return formula;
 const body=formula.slice(1);
 const get=(ref:string):string=>{const raw=getRaw(ref.replace(/\$/g,'').toUpperCase());if(raw===undefined||raw==='')return '';if(raw.startsWith('=')&&depth<20){const v=evaluate(raw,getRaw,depth+1);return String(v)}return raw};
 try{const toks=tokenize(body);const p=new P(toks,get,depth);const v=p.expr();if(v&&v.__range)return '#VALUE!';return v}catch{return '#VALUE!'}
}
export const SUPPORTED_FUNCS=['SUM','AVERAGE','MIN','MAX','COUNT','PRODUCT','ROUND','ABS','IF','AND','OR','NOT','IFERROR','SUMIF','SUMIFS','COUNTIF','COUNTIFS','AVERAGEIF','XLOOKUP','VLOOKUP','INDEX','MATCH','TODAY','NOW','YEAR','MONTH','DAY','DATE','DATEDIF','CONCAT','TEXT','LEFT','RIGHT','MID','LEN'];
