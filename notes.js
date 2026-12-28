import {uid,clone,by,sorted,textOf} from './engine.js';
import {packed,readLook,writeLook,carriesLook} from './design.js';
const field='jiaomo_editor_notes';
const norm=p=>textOf(p).replace(/\r\n?/g,'\n');
export const levels=['禁止改动','保留核心，可润色','可自由改写'];
const legacyLevels={
 '逐字保留所选内容':'禁止改动',
 '保留核心，表达可改':'保留核心，可润色',
 '允许完善核心':'保留核心，可润色',
 '仅供参考，按需修改':'可自由改写',
 '允许替换或删除核心':'可自由改写',
};
export function normLevel(lv){return levels.includes(lv)?lv:(legacyLevels[lv]||levels[1]);}
export function book(d){
 if(d.margin)return d.margin;
 const list=[];
 for(const [id,text] of Object.entries(d.notes||{}))if(text)list.push({key:uid(),id,text,kind:'private',base:norm(by(d.data,id))});
 try{
  const config=packed(d.data);
  for(const row of config?.rows||[]){
    const base=norm(by(d.data,row.id));
    if(row.note)list.push({id:row.id,kind:'public',key:uid(),text:String(row.note),base});
    for(const item of row.explain||[]){
      if(typeof item?.text!=='string')continue;
      list.push({id:row.id,kind:'public',key:typeof item.key==='string'?item.key:uid(),text:item.text,quote:String(item.quote||''),start:item.start,base});
    }
  }
  for(const r of d.appearance?.rows||[])if(r.note&&!list.some(a=>a.id===r.id&&a.text===r.note)){
    list.push({id:r.id,kind:'private',key:uid(),text:r.note,base:norm(by(d.data,r.id))});
  }
 }catch{}
 const ext=d.data.extensions?.[field];
 if(ext?.version===1&&Array.isArray(ext.items))for(const item of ext.items){
  if(!item||typeof item.id!=='string'||typeof item.text!=='string')continue;
  list.push({id:item.id,key:uid(),text:item.text,kind:'ai',start:item.start,level:normLevel(item.level),quote:String(item.quote||''),base:norm(by(d.data,item.id))});
 }
 return d.margin={list,aliases:{}};
}
export function anchor(d,a){
 const p=by(d.data,a.id);
 if(!p)return {status:'条目已移除'};
 const now=norm(p), q=a.quote;
 if(!q)return {status:now===a.base?'':'正文已改，待复核'};
 if(now===a.base&&Number.isInteger(a.start)&&now.slice(a.start,a.start+q.length)===q)return {start:a.start};
 const start=now.indexOf(q);
 if(start<0)return {status:'选文已改或删除，待重选'};
 if(now.indexOf(q,start+1)!==-1)return {status:'多处相同，待定位'};
 return {start};
}
export function output(d,includeAI=false){
 const data=clone(d.data), {list}=book(d);
 if(data.extensions?.[field]?.version===1)delete data.extensions[field];
 const active=list.filter(a=>a.kind!=='private'&&!anchor(d,a).status);
 if(includeAI){
  const items=active.filter(a=>a.kind==='ai').map(a=>({id:a.id,text:a.text,quote:a.quote,level:a.level,start:anchor(d,a).start}));
  if(items.length)(data.extensions??={})[field]={version:1,说明:'外部编辑指引。只约束标注的范围，正文与正式标题在 prompts 中按 identifier 对应。未标注内容可按本次任务修改。',items};
 }
 const explanations=active.filter(a=>a.kind==='public').map(a=>({...a,start:anchor(d,a).start}));
 if(explanations.length||carriesLook(data)){
   const look=readLook(d);
   if(!look.publish)look.share={style:false,hide:false,quick:false,group:false,notes:false};
   const config={...look,publish:true,explanations,scope:look.scope||d.key};
   writeLook(data,config);
 }
 const validIds = new Set((data.prompts || []).map(p => p?.identifier).filter(Boolean));
 if (Array.isArray(data.prompt_order)) {
   for (const grp of data.prompt_order) {
     if (Array.isArray(grp?.order)) grp.order = grp.order.filter(item => validIds.has(item?.identifier));
   }
 }
 if (data.extensions) {
   if (Array.isArray(data.extensions.regex_scripts) && !data.extensions.regex_scripts.length) delete data.extensions.regex_scripts;
   if (!Object.keys(data.extensions).length) delete data.extensions;
 }
 return data;
}
export function briefing(d,ids){
 const {list}=book(d);
 return ['# '+d.name+' · 外部编辑稿','请依据本次修改任务处理正文。正式标题用于定位。标注为「禁止改动」的范围必须逐字锁定；「保留核心，可润色」保留原意可优化表达；「可自由改写」可按本次任务重组或删改；未标注部分可正常处理。请将说明和批注留在正文之外。',...sorted(d.data,d.g).filter(p=>!p.marker&&(!ids||ids.has(p.identifier))).map(p=>{
 const a=list.filter(x=>x.kind==='ai'&&x.id===p.identifier&&!anchor(d,x).status);
 return ['## '+p.name,...a.map(x=>'编辑指引（'+x.level+'） '+(x.quote?'「'+x.quote+'」':'整条')+'\n'+x.text),'正文\n'+norm(p)].join('\n\n');
 })].join('\n\n');
}
export function withoutPresentation(raw){
 const data=clone(raw);
 const ext=data.extensions;
 if(!ext)return data;
 if(ext[field]?.version===1)delete ext[field];
 const helper=ext.tavern_helper;
 function clean(rows){
  if(!Array.isArray(rows))return rows;
  return rows.filter(r=>!r?.content?.startsWith?.('// Fushenglu.Jiaomo.PromptLook.v1\nconst jmLook = ')).map(r=>{if(r?.type==='folder')r.scripts=clean(r.scripts);return r});
 }
 if(helper&&Array.isArray(helper.scripts)){
  helper.scripts=clean(helper.scripts);
  if(!helper.scripts.length&&!Object.keys(helper.variables||{}).length&&Object.keys(helper).every(k=>['variables','scripts'].includes(k)))delete ext.tavern_helper;
 }
 if(!Object.keys(ext).length)delete data.extensions;
 return data;
}
export function restorePresentation(raw,original){
 const data=clone(raw);
 const ext=original.extensions;
 if(!ext)return data;
 if(ext[field]?.version===1)(data.extensions??={})[field]=clone(ext[field]);
 if(carriesLook(original)){
  const config=packed(original);
  const look=readLook({data:original,g:0});
  const explanations=config.rows.flatMap(r=>[...(r.explain||[]),...(r.note?[{text:r.note}]:[])].map(a=>({...a,id:r.id})));
  writeLook(data,{...look,explanations});
 }
 return data;
}
