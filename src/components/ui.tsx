import React from 'react';
export const Card=({children,className=''}:any)=><div className={`card p-4 ${className}`}>{children}</div>;
export const Title=({children,sub}:any)=><div className="mb-4"><h1 className="text-xl font-semibold">{children}</h1>{sub&&<p className="text-[13px] text-zinc-400 mt-1">{sub}</p>}</div>;
export function Modal({open,onClose,title,children}:any){if(!open)return null;return <div className="fixed inset-0 z-50 bg-black/70 flex items-end sm:items-center justify-center p-3" onClick={onClose}><div className="card w-full max-w-2xl max-h-[92vh] overflow-auto p-5" onClick={e=>e.stopPropagation()}><div className="flex justify-between items-center mb-4"><h2 className="font-semibold">{title}</h2><button onClick={onClose} className="text-zinc-400 text-xl leading-none">×</button></div>{children}</div></div>}
export const Field=({label,children}:any)=><div><label className="lbl">{label}</label>{children}</div>;
export const Badge=({tone,children}:any)=>{const m:any={green:'bg-emerald-900/60 text-emerald-300',red:'bg-red-900/60 text-red-300',amber:'bg-amber-900/60 text-amber-200',blue:'bg-indigo-900/60 text-indigo-200',gray:'bg-zinc-800 text-zinc-300'};return <span className={`badge ${m[tone]||m.gray}`}>{children}</span>};
export const Empty=({msg}:any)=><div className="text-center py-8 text-zinc-500 text-sm">{msg}</div>;
export function Err({msg}:any){if(!msg)return null;return <div className="bg-red-950/60 border border-red-800 text-red-200 rounded-lg px-3 py-2 text-[13px] mb-3">{msg}</div>}
export function Ok({msg}:any){if(!msg)return null;return <div className="bg-emerald-950/60 border border-emerald-800 text-emerald-200 rounded-lg px-3 py-2 text-[13px] mb-3">{msg}</div>}
