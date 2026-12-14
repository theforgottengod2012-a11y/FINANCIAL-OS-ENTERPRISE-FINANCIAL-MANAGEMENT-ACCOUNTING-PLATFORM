import {useState,useEffect,useMemo} from 'react';
import {HashRouter,Routes,Route,NavLink,useNavigate} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {LayoutDashboard,ArrowLeftRight,Landmark,BookOpen,Calculator,ShoppingCart,ShoppingBag,Users,Building2,Package,TvMinimal,HandCoins,Target,FileBarChart,Table2,Grid3X3,FolderOpen,Bot,Settings,Search,Menu,X,ChevronLeft} from 'lucide-react';
import {useStore} from './store';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Accounts from './pages/Accounts';
import Accounting from './pages/Accounting';
import Banking from './pages/Banking';
import Commercial from './pages/Commercial';
import Reports from './pages/Reports';
import Spreadsheet,{FinancialTables} from './pages/Spreadsheet';
import {Documents,Automation,SettingsPage,ImportCenter} from './pages/System';
const qc=new QueryClient();
const NAV=[
 ['/','Overview',LayoutDashboard],['/transactions','Transactions',ArrowLeftRight],['/banking','Banking',Landmark],['/accounts','Accounts',BookOpen],['/accounting','Accounting',Calculator],
 ['/sales','Sales',ShoppingCart],['/purchases','Purchases',ShoppingBag],['/inventory','Inventory',Package],['/assets','Assets',TvMinimal],['/loans','Loans',HandCoins],['/budgets','Budgets',Target],
 ['/reports','Reports',FileBarChart],['/tables','Financial Tables',Table2],['/spreadsheet','Spreadsheet Studio',Grid3X3],['/documents','Documents',FolderOpen],['/automation','Automation',Bot],['/settings','Settings',Settings],
] as const;
function Shell(){
 const s=useStore(); const [collapsed,setCollapsed]=useState(false); const [mobile,setMobile]=useState(false); const [palette,setPalette]=useState(false); const [pq,setPq]=useState('');
 const nav=useNavigate();
 useEffect(()=>{const h=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setPalette(true)} if(e.key==='Escape')setPalette(false)};window.addEventListener('keydown',h);return()=>window.removeEventListener('keydown',h)},[]);
 useEffect(()=>{document.body.classList.toggle('light',s.settings.theme==='light')},[s.settings.theme]);
 const actions=useMemo(()=>[
  ...NAV.map(([to,l])=>({label:'Open '+l,run:()=>nav(to)})),
  {label:'Create transaction',run:()=>nav('/transactions')},{label:'Create invoice',run:()=>nav('/sales')},{label:'Create supplier bill',run:()=>nav('/purchases')},
  {label:'New journal entry',run:()=>nav('/accounting')},{label:'Start bank reconciliation',run:()=>nav('/banking')},{label:'Create workbook',run:()=>nav('/spreadsheet')},
  ...s.books.filter(b=>b.id!==s.currentBookId).map(b=>({label:'Switch entity: '+b.name,run:()=>s.switchBook(b.id)})),
  {label:'Open trial balance (Reports)',run:()=>nav('/reports')},{label:'Load demo journals',run:()=>{s.loadDemo();nav('/')}},
 ],[s.books,s.currentBookId]);
 const filtered=actions.filter(a=>a.label.toLowerCase().includes(pq.toLowerCase()));
 const go=(to:string)=>{nav(to);setMobile(false)};
 return <div className="min-h-screen flex">
  {/* Sidebar desktop */}
  <aside className={`sidebar hidden md:flex flex-col shrink-0 transition-all ${collapsed?'w-16':'w-60'}`} style={{height:'100vh',position:'sticky',top:0}}>
   <div className="flex items-center gap-2 px-3 py-4 border-b border-zinc-800">{!collapsed&&<div><div className="font-bold tracking-wide text-[15px]">FINANCIAL&nbsp;OS</div><div className="text-[11px] text-zinc-500">Everything financial. One system.</div></div>}<button className="ml-auto text-zinc-400" onClick={()=>setCollapsed(!collapsed)}>{collapsed?<Menu size={18}/>:<ChevronLeft size={18}/>}</button></div>
   <div className="px-3 py-2">{!collapsed&&<select className="inp !py-1.5 text-xs" value={s.currentBookId} onChange={e=>s.switchBook(e.target.value)}>{s.books.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>}</div>
   <nav className="flex-1 overflow-y-auto px-2 py-1 space-y-0.5">{NAV.map(([to,l,Icon])=><NavLink key={to} to={to} end={to==='/' } onClick={()=>setMobile(false)} className={({isActive})=>`side-link ${isActive?'active':''}`}>{/* @ts-ignore */}<Icon size={17} className="shrink-0"/>{!collapsed&&<span>{l}</span>}</NavLink>)}
    <NavLink to="/import" className={({isActive})=>`side-link ${isActive?'active':''}`}><Building2 size={17}/>{!collapsed&&<span>Data Management</span>}</NavLink>
   </nav>
   <div className="p-3 border-t border-zinc-800 text-xs text-zinc-500">{collapsed?'':<>{s.settings.userName} • {s.settings.role}<br/>Ctrl+K command palette</>}</div>
  </aside>
  {/* Mobile drawer */}
  {mobile&&<div className="fixed inset-0 z-40 bg-black/70 md:hidden" onClick={()=>setMobile(false)}><div className="sidebar w-64 h-full p-3 overflow-y-auto" onClick={e=>e.stopPropagation()}><div className="font-bold mb-3">FINANCIAL OS</div><select className="inp mb-3" value={s.currentBookId} onChange={e=>s.switchBook(e.target.value)}>{s.books.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}</select>{NAV.map(([to,l,Icon])=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setMobile(false)} className={({isActive})=>`side-link ${isActive?'active':''}`}>{/* @ts-ignore */}<Icon size={17}/><span>{l}</span></NavLink>)}<NavLink to="/import" onClick={()=>setMobile(false)} className="side-link"><Building2 size={17}/>Data Management</NavLink></div></div>}
  <div className="flex-1 min-w-0">
   <header className="flex items-center gap-2 px-4 py-3 border-b border-zinc-800 sticky top-0 z-30 bg-[#111114]/95 backdrop-blur noprint" style={{background:s.settings.theme==='light'?'#fff':'#111114'}}>
    <button className="md:hidden" onClick={()=>setMobile(true)}><Menu size={20}/></button>
    <button className="btn2 !py-1.5 flex-1 sm:flex-none sm:w-72 justify-start text-zinc-400" onClick={()=>setPalette(true)}><Search size={15}/> Search / commands… <kbd className="ml-auto text-[10px] border rounded px-1">Ctrl K</kbd></button>
    <span className="ml-auto hidden sm:flex items-center gap-2"><span className="text-xs text-zinc-500">{s.books.find(b=>b.id===s.currentBookId)?.name}</span><button className="btn2 !py-1.5" onClick={()=>go('/transactions')}>+ Quick entry</button></span>
   </header>
   <main className="p-4 sm:p-6 max-w-[1500px] mx-auto pb-24 md:pb-6">
    <Routes>
     <Route path="/" element={<Dashboard/>}/><Route path="/transactions" element={<Transactions/>}/><Route path="/banking" element={<Banking/>}/>
     <Route path="/accounts" element={<Accounts/>}/><Route path="/accounting" element={<Accounting/>}/>
     <Route path="/sales" element={<Commercial mode="sales"/>}/><Route path="/purchases" element={<Commercial mode="purchases"/>}/>
     <Route path="/inventory" element={<Commercial mode="inventory"/>}/><Route path="/assets" element={<Commercial mode="assets"/>}/>
     <Route path="/loans" element={<Commercial mode="loans"/>}/><Route path="/budgets" element={<Commercial mode="budgets"/>}/>
     <Route path="/reports" element={<Reports/>}/><Route path="/tables" element={<FinancialTables/>}/><Route path="/spreadsheet" element={<Spreadsheet/>}/>
     <Route path="/documents" element={<Documents/>}/><Route path="/automation" element={<Automation/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="/import" element={<ImportCenter/>}/>
     <Route path="*" element={<Dashboard/>}/>
    </Routes>
   </main>
   {/* mobile bottom nav */}
   <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-800 flex justify-around py-2 noprint" style={{background:s.settings.theme==='light'?'#fff':'#18181D'}}>
    {[['/',LayoutDashboard,'Home'],['/transactions',ArrowLeftRight,'Txns'],['/sales',ShoppingCart,'Sales'],['/reports',FileBarChart,'Reports'],['/spreadsheet',Grid3X3,'Sheets']].map(([to,Icon,l]:any)=><NavLink key={l} to={to} end={to==='/' } className={({isActive})=>`flex flex-col items-center text-[10px] ${isActive?'text-indigo-300':'text-zinc-400'}`}><Icon size={19}/>{l}</NavLink>)}
   </nav>
  </div>
  {palette&&<div className="fixed inset-0 z-50 bg-black/70 flex items-start justify-center pt-[12vh] px-3" onClick={()=>setPalette(false)}><div className="card w-full max-w-xl p-2" onClick={e=>e.stopPropagation()}>
   <div className="flex items-center gap-2 px-2 py-1"><Search size={16} className="text-zinc-400"/><input autoFocus className="flex-1 bg-transparent outline-none py-2" placeholder="Search records, jump to module, run action…" value={pq} onChange={e=>setPq(e.target.value)}/><button onClick={()=>setPalette(false)}><X size={16}/></button></div>
   <div className="max-h-80 overflow-y-auto">{filtered.slice(0,20).map((a,i)=><button key={i} className="w-full text-left px-3 py-2 rounded-lg hover:bg-zinc-800 text-sm" onClick={()=>{a.run();setPalette(false);setPq('')}}>{a.label}</button>)}{filtered.length===0&&<p className="text-zinc-500 text-sm px-3 py-4">No matches.</p>}</div>
  </div></div>}
 </div>;
}
export default function App(){return <QueryClientProvider client={qc}><HashRouter><Shell/></HashRouter></QueryClientProvider>}
