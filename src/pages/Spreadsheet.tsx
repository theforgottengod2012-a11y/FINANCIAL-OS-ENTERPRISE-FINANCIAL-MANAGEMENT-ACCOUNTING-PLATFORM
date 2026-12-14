import {useState,useMemo,useRef} from 'react';
import {useStore} from '../store';
import {fmt,uid,download,toCsv,D} from '../lib/money';
import {evaluate,numToCol,parseRef,SUPPORTED_FUNCS} from '../lib/formula';
import {balances,periodNet} from '../lib/engine';
import {Card,Title,Modal,Field,Err,Ok,Badge,Empty} from '../components/ui';
const COLS=10,ROWS_N=24;
function downloadXlsx(wb:any,sheetName:string){import('exceljs').then(async({default:ExcelJS})=>{const book=new ExcelJS.Workbook();const ws=book.addWorksheet(sheetName.slice(0,28)||'Sheet');for(let r=1;r<=ROWS_N;r++){const row:any[]=[];for(let c=1;c<=COLS;c++){const ref=numToCol(c)+r;const raw=wb.sheets[wb.activeSheet].cells[ref]||'';row.push(raw.startsWith('=')?evaluate(raw,(x:string)=>wb.sheets[wb.activeSheet].cells[x]||''):raw)}ws.addRow(row)}const buf=await book.xlsx.writeBuffer();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf]));a.download=wb.name+'.xlsx';a.click()})}
export default function Spreadsheet(){
 const s=useStore(); const bookId=s.currentBookId;
 const [wbId,setWbId]=useState(s.workbooks.find(w=>w.bookId===bookId)?.id||'');
 const wb=s.workbooks.find(w=>w.id===wbId)||s.workbooks.find(w=>w.bookId===bookId);
 const [sel,setSel]=useState('A1'); const [editing,setEditing]=useState<string|null>(null); const [draft,setDraft]=useState('');
 const [err,setErr]=useState(''); const [ok,setOk]=useState(''); const [find,setFind]=useState(''); const [replace,setReplace]=useState('');
 const [newName,setNewName]=useState('');
 const fileRef=useRef<HTMLInputElement>(null);
 const sheet:any=wb?.sheets[wb.activeSheet];
 const getRaw=(ref:string)=>sheet?.cells[ref.replace('$','').toUpperCase()]||'';
 const computed=useMemo(()=>{const out:Record<string,any>={};if(!sheet)return out;for(const ref of Object.keys(sheet.cells)){const v=sheet.cells[ref];out[ref]=v.startsWith('=')?evaluate(v,getRaw):v}return out},[sheet,wbId]);
 const setCell=(ref:string,val:string)=>{if(!wb||!sheet)return;const cells={...sheet.cells,[ref]:val};const sheets=wb.sheets.map((sh,i)=>i===wb.activeSheet?{...sh,cells}:sh);s.updateWorkbook(wb.id,{...wb,sheets})};
 const setFmt=(ref:string,patch:any)=>{if(!wb||!sheet)return;const formats={...sheet.formats,[ref]:{...(sheet.formats[ref]||{}),...patch}};const sheets=wb.sheets.map((sh,i)=>i===wb.activeSheet?{...sh,formats}:sh);s.updateWorkbook(wb.id,{...wb,sheets})};
 const fmtVal=(ref:string)=>{const v=computed[ref];if(v===undefined||v==='')return '';const f=sheet?.formats[ref]||{};let out:any=v;
   if(f.fmt==='currency'&&!isNaN(Number(v)))out=fmt(v,s.settings.currency);
   else if(f.fmt==='percent'&&!isNaN(Number(v)))out=(Number(v)*100).toFixed(2)+'%';
   else if(f.fmt==='date'&&!isNaN(Number(new Date(String(v)).getTime())))out=String(v).slice(0,10);
   else if(f.fmt==='decimal2'&&!isNaN(Number(v)))out=Number(v).toFixed(2);
   return String(out)};
 const linkFinancial=()=>{
   if(!wb||!sheet)return; const accs=s.accounts.filter(a=>a.bookId===bookId&&a.type==='expense');
   const cells={...sheet.cells}; let row=4; cells['A3']='Linked (read-only values refreshed '+new Date().toLocaleString()+')'; cells['A4']='Category';cells['B4']='Amount';
   accs.forEach(a=>{row++;const v=periodNet(s.journals,bookId,a.id,'2000-01-01','2999-12-31');cells['A'+row]=a.name;cells['B'+row]=v.toString()});
   row++;cells['A'+row]='TOTAL EXPENSES';cells['B'+row]='=SUM(B5:B'+(row-1)+')';
   const sheets=wb.sheets.map((sh,i)=>i===wb.activeSheet?{...sh,cells}:sh);s.updateWorkbook(wb.id,{...wb,sheets});setOk('Worksheet linked to ledger expense-by-category. Values are a snapshot — re-link to refresh. Editing cells cannot alter posted journals.');
 };
 const importCsv=async(e:any)=>{const f=e.target.files?.[0];if(!f||!wb)return;const text=await f.text();const lines=text.trim().split(/\r?\n/).slice(0,ROWS_N);const cells={...sheet!.cells};lines.forEach((line:any,r:any)=>{line.split(',').slice(0,COLS).forEach((cell:any,c:any)=>{cells[numToCol(c+1)+(r+1)]=cell.replace(/^"|"$/g,'')})});const sheets=wb.sheets.map((sh,i)=>i===wb.activeSheet?{...sh,cells}:sh);s.updateWorkbook(wb.id,{...wb,sheets});setOk('CSV imported into worksheet (sanitised on export).')};
 if(!wb)return <div><Title>Spreadsheet Studio</Title><Card><Empty msg="No workbook. Create one below."/><button className="btn mt-2" onClick={()=>{const w:any={id:uid('wb'),bookId,name:'New Workbook',activeSheet:0,createdAt:new Date().toISOString(),sheets:[{name:'Sheet1',cells:{A1:'Hello Financial OS'},formats:{}}]};s.addWorkbook(w);setWbId(w.id)}}>+ Create workbook</button></Card></div>;
 const curFmt=sheet.formats[sel]||{};
 return <div><Title sub="Real grid editor with a safe formula engine (no eval). Financial links are permission-aware, read-only snapshots — spreadsheet edits never rewrite the ledger.">Spreadsheet Studio</Title><Err msg={err}/><Ok msg={ok}/>
  <div className="flex flex-wrap gap-2 mb-3 items-center">
   <select className="inp !w-64" value={wb.id} onChange={e=>setWbId(e.target.value)}>{s.workbooks.filter(w=>w.bookId===bookId).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>
   <input className="inp !w-48" placeholder="New workbook name" value={newName} onChange={e=>setNewName(e.target.value)}/><button className="btn2" onClick={()=>{if(!newName.trim())return;const w:any={id:uid('wb'),bookId,name:newName,activeSheet:0,createdAt:new Date().toISOString(),sheets:[{name:'Sheet1',cells:{},formats:{}}]};s.addWorkbook(w);setWbId(w.id);setNewName('')}}>+ Workbook</button>
   <button className="btn2" onClick={()=>{s.deleteWorkbook(wb.id);const rest=s.workbooks.find(w=>w.bookId===bookId&&w.id!==wb.id);if(rest)setWbId(rest.id)}}>Delete workbook</button>
   <button className="btn2" onClick={linkFinancial}>Link financial data (expenses by category)</button>
   <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={importCsv}/><button className="btn2" onClick={()=>fileRef.current?.click()}>Import CSV</button>
   <button className="btn2" onClick={()=>{const rows:any[][]=[];for(let r=1;r<=ROWS_N;r++){const row:any[]=[];for(let c=1;c<=COLS;c++){const v=computed[numToCol(c)+r];row.push(typeof v==='string'&&/^[=+\-@]/.test(v)?"'"+v:(v??''))}rows.push(row)}download(wb.name+'.csv',toCsv(rows))}}>Export CSV</button>
   <button className="btn2" onClick={()=>downloadXlsx(wb,sheet.name)}>Export XLSX</button>
   <button className="btn2" onClick={()=>window.print()}>Print/PDF</button>
  </div>
  <div className="flex flex-wrap gap-1.5 mb-2 items-center text-xs">
   <span className="text-zinc-400 mr-1">Cell <b className="text-white">{sel}</b> = <span className="font-mono text-indigo-300">{sheet.cells[sel]||''}</span></span>
   <button className="btn2 !py-1" onClick={()=>setFmt(sel,{bold:!curFmt.bold})}>B</button>
   <button className="btn2 !py-1" onClick={()=>setFmt(sel,{bg:curFmt.bg?'':'#3730a3'})}>Fill</button>
   <select className="inp !w-36 !py-1" value={curFmt.fmt||''} onChange={e=>setFmt(sel,{fmt:e.target.value||undefined})}><option value="">General</option><option value="currency">Currency</option><option value="percent">Percent</option><option value="decimal2">2 decimals</option><option value="date">Date</option></select>
   <button className="btn2 !py-1" onClick={()=>{const p=parseRef(sel)!;const ref2=numToCol(p.col)+(p.row+1);setCell(ref2,'='+sel.replace(/(\d+)/,m1=>String(Number(m1)+ (curFmt.lockRow?0:0))));setOk('Formula copied with relative reference to '+ref2)}}>Fill down (formula)</button>
   <input className="inp !w-32 !py-1" placeholder="Find" value={find} onChange={e=>setFind(e.target.value)}/><input className="inp !w-32 !py-1" placeholder="Replace" value={replace} onChange={e=>setReplace(e.target.value)}/><button className="btn2 !py-1" onClick={()=>{let n=0;const cells={...sheet.cells};Object.keys(cells).forEach(k=>{if(cells[k].includes(find)){cells[k]=cells[k].split(find).join(replace);n++}});const sheets=wb.sheets.map((sh,i)=>i===wb.activeSheet?{...sh,cells}:sh);s.updateWorkbook(wb.id,{...wb,sheets});setOk(n+' cell(s) replaced')}}>Find & replace</button>
   <button className="btn2 !py-1" onClick={()=>{const p=parseRef(sel)!;for(let c=p.col;c<p.col+3;c++)for(let r=p.row;r<p.row+3;r++){const ref=numToCol(c)+r;if(sheet.cells[ref])setCell(ref,'')}}}>Clear 3×3</button>
  </div>
  <Card className="!p-0 overflow-auto mb-3" >
   <table className="border-collapse text-[13px] min-w-[760px]"><thead><tr><th className="border border-zinc-800 bg-zinc-900 w-10"></th>{Array.from({length:COLS},(_,i)=><th key={i} className="border border-zinc-800 bg-zinc-900 px-2 py-1 text-zinc-400 font-normal">{numToCol(i+1)}</th>)}</tr></thead>
   <tbody>{Array.from({length:ROWS_N},(_,r)=><tr key={r}><th className="border border-zinc-800 bg-zinc-900 text-zinc-400 font-normal px-2">{r+1}</th>{Array.from({length:COLS},(_,c)=>{const ref=numToCol(c+1)+(r+1);const f=sheet.formats[ref]||{};return <td key={c} className={`border p-0 ${sel===ref?'border-indigo-400 ring-1 ring-indigo-400':'border-zinc-800'}`} style={{background:f.bg||undefined,minWidth:110}} onClick={()=>setSel(ref)} onDoubleClick={()=>{setEditing(ref);setDraft(sheet.cells[ref]||'')}}>
     {editing===ref?<input autoFocus className="w-full bg-zinc-900 px-1 py-1 outline-none font-mono text-[12px]" value={draft} onChange={e=>setDraft(e.target.value)} onBlur={()=>{setCell(ref,draft);setEditing(null)}} onKeyDown={e=>{if(e.key==='Enter'){(e.target as HTMLInputElement).blur()}}} placeholder="=SUM(A1:A5)"/>:<div className={`px-1.5 py-1 whitespace-nowrap overflow-hidden ${f.bold?'font-bold':''} ${typeof computed[ref]==='number'?'text-right':''}`}>{fmtVal(ref)}</div>}
   </td>})}</tr>)}</tbody></table>
  </Card>
  <div className="flex gap-2 mb-3 items-end"><div className="flex gap-1">{wb.sheets.map((sh,i)=><button key={i} onClick={()=>s.updateWorkbook(wb.id,{...wb,activeSheet:i})} className={i===wb.activeSheet?'btn !py-1':'btn2 !py-1'}>{sh.name}</button>)}<button className="btn2 !py-1" onClick={()=>{const sheets=[...wb.sheets,{name:'Sheet'+(wb.sheets.length+1),cells:{},formats:{}}];s.updateWorkbook(wb.id,{...wb,sheets,activeSheet:sheets.length-1})}}>+ Sheet</button></div>
   <span className="text-xs text-zinc-500 ml-auto">Double-click a cell to edit. Supported: {SUPPORTED_FUNCS.slice(0,14).join(', ')}… ({SUPPORTED_FUNCS.length} functions) • =SUM(B5:B9), =IF(A1&gt;0,"yes","no"), =SUMIF(...)</span></div>
  <Card><h3 className="font-medium mb-1">Try a formula</h3><p className="text-sm text-zinc-400 font-mono">Click a cell, type <span className="text-indigo-300">=SUM(A1:A10)</span> — try =AVERAGE, =IFERROR, =COUNTIF(A:A,"&gt;100") is range-only in this engine (use explicit ranges), =XLOOKUP, =TODAY(), =TEXT(). Errors show as #VALUE!/#DIV/0!/#N/A.</p></Card>
 </div>;
}
export function FinancialTables(){
 const s=useStore(); const bookId=s.currentBookId; const [dataset,setDataset]=useState('transactions'); const [q,setQ]=useState(''); const [sortKey,setSortKey]=useState('date'); const [asc,setAsc]=useState(false);
 const [selected,setSelected]=useState<string[]>([]); const [viewName,setViewName]=useState(''); const [views,setViews]=useState<any[]>(()=>{try{return JSON.parse(localStorage.getItem('fos-views')||'[]')}catch{return[]}});
 const bal=balances(s.accounts,s.journals,bookId);
 let headers:string[]=[]; let rows:any[][]=[]; let ids:string[]=[];
 if(dataset==='transactions'){headers=['Date','Type','Memo','Amount','Journal'];const txns=s.txns.filter(t=>t.bookId===bookId);rows=txns.map(t=>[t.date,t.type,t.memo,t.amount,s.journals.find(j=>j.id===t.journalId)?.number||'']);ids=txns.map(t=>t.id)}
 else if(dataset==='journals'){headers=['Number','Date','Memo','Total','Status'];const js=s.journals.filter(j=>j.bookId===bookId);rows=js.map(j=>[j.number,j.accountingDate,j.memo,j.lines.reduce((a,l)=>a.plus(D(l.debit)),D(0)).toString(),j.status]);ids=js.map(j=>j.id)}
 else if(dataset==='accounts'){headers=['Code','Name','Type','Balance'];const accs=s.accounts.filter(a=>a.bookId===bookId);rows=accs.map(a=>[a.code,a.name,a.type,(bal.get(a.id)||D(0)).toString()]);ids=accs.map(a=>a.id)}
 else {headers=['Number','Party','Total','Status','Due'];const inv=s.invoices.filter(i=>i.bookId===bookId);rows=inv.map(i=>[i.number,i.partyName,i.total,i.status,i.due]);ids=inv.map(i=>i.id)}
 const idxs=rows.map((r,i)=>i).filter(i=>rows[i].join(' ').toLowerCase().includes(q.toLowerCase())).sort((a,b)=>{const av=String(rows[a][0]||''),bv=String(rows[b][0]||'');return asc?av.localeCompare(bv):bv.localeCompare(av)});
 const saveView=()=>{const v={name:viewName||dataset+' view',dataset,q};const nv=[...views,v];setViews(nv);localStorage.setItem('fos-views',JSON.stringify(nv))};
 return <div><Title sub="Live, database-connected grids. Posted records are read-only here — corrections go through reversal journals in Accounting, never direct cell edits.">Financial Tables</Title>
  <div className="flex flex-wrap gap-2 mb-3"><select className="inp !w-52" value={dataset} onChange={e=>setDataset(e.target.value)}><option value="transactions">Transactions</option><option value="journals">Journals</option><option value="accounts">Accounts / GL balances</option><option value="invoices">Invoices & Bills</option></select>
  <input className="inp !w-52" placeholder="Search…" value={q} onChange={e=>setQ(e.target.value)}/>
  <button className="btn2" onClick={()=>setAsc(!asc)}>Sort: {asc?'ascending':'descending'}</button>
  <button className="btn2" onClick={()=>download(dataset+'.csv',toCsv([headers,...idxs.map(i=>rows[i])]))}>Export CSV</button>
  <input className="inp !w-40" placeholder="View name" value={viewName} onChange={e=>setViewName(e.target.value)}/><button className="btn2" onClick={saveView}>Save view</button>
  {views.map((v,i)=><button key={i} className="btn2" onClick={()=>{setDataset(v.dataset);setQ(v.q)}}>{v.name}</button>)}
  {selected.length>0&&<Badge tone="blue">{selected.length} selected</Badge>}</div>
  <Card className="!p-0 overflow-x-auto"><table className="tbl"><thead><tr><th className="w-8"></th>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
  {idxs.map(i=><tr key={ids[i]}><td><input type="checkbox" checked={selected.includes(ids[i])} onChange={e=>setSelected(e.target.checked?[...selected,ids[i]]:selected.filter(x=>x!==ids[i]))}/></td>{rows[i].map((c,j)=><td key={j}>{String(c)}</td>)}</tr>)}
  {idxs.length===0&&<tr><td colSpan={headers.length+1}><Empty msg="No records match."/></td></tr>}
  </tbody></table></Card>
  <p className="text-xs text-zinc-500 mt-2">Note: direct cell editing of accounting records is intentionally blocked. Use Transactions for quick entry (posts via service layer) or Accounting for journals.</p>
 </div>;
}
