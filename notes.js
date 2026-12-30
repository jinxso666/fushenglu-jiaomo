import {uid,clone,by,sorted,textOf} from './engine.js';
import {packed,readLook,writeLook,carriesLook} from './design.js?v=1.4.31';
const field='jiaomo_editor_notes';
const norm=p=>textOf(p).replace(/\r\n?/g,'\n');
export const levels=['底层原理','核心规定','叙事规范','结构与格式','仅作参考'];
export function normLevel(lv){const t=String(lv||'').trim();return t||levels[0];}
export function book(d){
 if(d.margin){
  for(const x of d.margin.list||[])if(x?.kind==='ai')x.level=normLevel(x.level);
  return d.margin;
 }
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
 const brief=(ext?.version===1&&ext.brief&&typeof ext.brief==='object')?clone(ext.brief):{};
 return d.margin={list,aliases:{},brief};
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
  const briefObj=book(d).brief&&typeof book(d).brief==='object'?book(d).brief:{};
  const hasBrief=Object.values(briefObj).some(v=>String(v||'').trim());
  if(items.length||hasBrief)(data.extensions??={})[field]={version:1,说明:'外部编辑指引。只约束标注的范围，正文与正式标题在 prompts 中按 identifier 对应。未标注内容可按本次任务修改。',...(hasBrief?{brief:clone(briefObj)}:{}),items};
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
export const BRIEF_FIELDS=[
 ['purpose','预设用途','例如：RP 角色扮演 / 世界模拟 / 剧情推进'],
 ['style','偏好的 RP 与互动风格','例如：{{user}} 作为其中一名参与者，{{char}} 扮演除 {{user}} 外所有人物，世界保持独立运行'],
 ['model','目标运行模型','例如：Gemini 4n / Gemini 4 系列 / Claude'],
 ['habits','模型常见惯性（需针对性规避）','例如：偏保守、喜欢强行点亮旧线索、爱当上帝视角剧透、过度迎合/媚 {{user}}、爱替 {{user}} 抢话'],
 ['core','预设核心目标','例如：让模型更像真实人类、捋清容易混淆的逻辑边界、从底层原理解决问题'],
 ['reject','明确拒绝 / 修改红线','例如：拒绝带歪模型、拒绝过度限制、拒绝不解决源头只针对个案打补丁、拒绝擅自文学美化'],
 ['method','行文与修改原则','例如：从「是什么 → 为什么 → 怎么做」入手；表达简洁克制、直指底层逻辑'],
 ['terms','专业词汇与宏规范','例如：统一使用 {{char}} / {{user}}，禁止出现「旁白」「小说」「读者」「作者」「扮演」等出戏词汇'],
 ['extra','其他补充 / 本次修改重点','自由填写世界观前提、特殊约束或本次想重点优化的方向'],
];
export function formatBriefSection(brief){
 if(!brief||typeof brief!=='object')return '';
 const lines=[];
 for(const [k,label] of BRIEF_FIELDS){
  const v=String(brief[k]||'').trim();
  if(v)lines.push('- **'+label+'**：'+v.replace(/\r\n?/g,'\n').replace(/\n+/g,' '));
 }
 return lines.length?('## 给修改 AI 的总纲与注意事项\n'+lines.join('\n')):'';
}
export function briefing(d,ids){
 const b=book(d), {list}=b;
 const briefBlock=formatBriefSection(b.brief);
 return ['# '+d.name+' · 外部编辑稿','请依据本次修改任务处理正文。正式标题用于定位。每条前的「编辑指引（定位标签）」说明该条目/选段的定位属性与作者要求，请严格按标签定位处理，不要擅自美化或偏离定位。请将说明和批注留在正文之外。',...(briefBlock?[briefBlock]:[]),...sorted(d.data,d.g).filter(p=>!p.marker&&(!ids||ids.has(p.identifier))).map(p=>{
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
