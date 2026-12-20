// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Hints in normalized page units. Use only inside a recognized edition.
export const zones={
 payroll:[['급여',118,436,49,13],['원천징수세액',509,436,43,13]],
 prior:[['총급여',204,420,78,13],['결정소득세',289,623,76,13],['결정지방소득세',376,623,74,13]],
 declaration:[['연금보험료계',407,151,74,14]],
 dependent:[['수입금액',312,557,62,16],['소득금액',380,557,61,16],['결정세액',447,557,61,16]],
 reimburse:[['실손보험금',418,294,49,18],['지급일',367,294,51,18,'date'],['보험회사',222,140,140,20,'issuer']],
 rent_contract:[['임대보증금',285,690,64,14],['월임대료',489,690,59,14]],
 title:[['공동주택가격',470,283,98,18]],
 invest:[['출자금액 계',339,608,68,14],['투자관리기관',302,366,155,20,'issuer']],
 foreign:[['국외소득',263,385,90,16]], withholding:[['지급액',220,225,68,13]],
 consent:[['회사명',130,211,114,16,'issuer']], disability:[['의료기관명',212,170,126,17,'issuer']],
 insurance:[['보험료 연간 합계',179,471,74,15]],education:[['교육비',491,419,95,18]],
 medical:[['환자부담액',506,281,76,14]],
 donation:[['기부금액',525,492,60,17],['기부일',253,492,88,17,'date'],['기부금단체',216,249,150,17,'issuer'],['두 번째 기부금액',525,512,60,17]],
 card:[['일반 소득공제 대상금액',414,586,80,16]],savings:[['연간 납입액',234,349,81,16]],
 rent_paid:[['납부금액',304,208,91,18]],lease_loan:[['원리금 연간 합계',246,334,85,18]],
 mortgage:[['이자 연간 합계',249,518,91,15]],retire:[['확인대상 납입액',358,511,90,18]],
 smallbiz:[['공제부금 연간 합계',219,513,78,16]],
 medical_list:[['지급 금액 합계',450,455,26,15]],gift_list:[['총계',118,421,42,19]],
 card_claim:[['최종공제금액',518,519,64,27]],retirement_detail:[['납입금액',396,224,86,9]],
 rent_detail:[['연간 월세액',444,313,63,20]],
 birth_support:[['출산지원금',317,405,127,27],['지급받은 날',216,405,92,27,'date']]
};
export function parseValue(raw,type='amount'){
 const s=raw.trim();
 if(type==='date'){
   const m=s.match(/^((?:19|20)\d\d)(?:(\d\d)(\d\d)|[년./-]\s*(\d{1,2})[월./-]\s*(\d{1,2})[일.]?)$/);
   if(!m)return null;
   const d=new Date(Date.UTC(+m[1],+(m[2]||m[4])-1,+(m[3]||m[5])));
   const iso=[m[1],(m[2]||m[4]).padStart(2,'0'),(m[3]||m[5]).padStart(2,'0')].join('-');
   return d.toISOString().startsWith(iso)?iso:null;
 }
 if(type==='issuer')return /^(?=.{3,45}$)(?:[가-힣A-Za-z()㈜ ]+(?:은행|보험|의원|병원|상사|산업|통상|재단|공단|협회|학교|센터|교회|주식회사|세무서|증권|대학교|시청|구청)|(?:주식회사|㈜|\(주\))[가-힣A-Za-z ]+)$/.test(s)?s:null;
 return /^(?:0|[1-9]\d{0,11}|[1-9]\d{0,2}(?:,\d{3}){1,3})(?:\s*원)?$/.test(s)?Number(s.replace(/\D/g,'')):null;
}
export function labeled(text){
 const fields=[],issues=[];
 const groups={issuer:['발급기관','발급기관명','의료기관명','보험회사','기부금단체','회사명'],
 date:['발급일','발급일자','지급일','지급일자','기부일','납입일','취업일','입사일','지급받은 날'],
 amount:['합계금액','합계','납입금액','지급액','공급가액','부가세','부가가치세','기부금액','의료비','월임대료','총액','납부금액']};
 const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
 for(const [type,keys] of Object.entries(groups))for(const name of keys){
   const rx=new RegExp('^'+name.replaceAll(' ','').split('').join('\\s*')+'(?:\\s*[:：]\\s*|\\s+|$)(.*)$');
   const values=[];
   for(const [i,line] of lines.entries()){
     const m=line.match(rx);
     if(!m)continue;
     const v=parseValue(m[1]||lines[i+1]||'',type);
     if(v!==null)values.push(v);
     else if(m[1]&&/\d/.test(m[1]))issues.push(name+' 형식 확인');
   }
   if(values.length===1)fields.push({name,type,value:values[0],source:'label'});
   if(values.length>1)issues.push(name+' 복수 항목 확인');
 }
 const f=Object.fromEntries(fields.map(x=>[x.name,x.value]));
 const tax=f.부가세??f.부가가치세,total=f.합계금액??f.총액??f.합계;
 if(tax!=null&&total!=null&&f.공급가액!=null&&total!==tax+f.공급가액)issues.push('공급가액과 부가세 합계 불일치');
 const years=[...new Set([...text.matchAll(/(20\d\d)\s*년(?:도)?\s*귀속|귀속(?:연도|년도)?\s*[:：]?\s*(20\d\d)/g)].map(m=>m[1]||m[2]))];
 if(years.length>1)issues.push('귀속연도 혼재');
 return {fields,issues,year:years.length===1?years[0]:null};
}
export function nativeCells(kind,tokens){
 const result=[];
 const split={roster:[204,242,279,301],employment:[262,308,341,359],relief:[140,186,231,353]}[kind];
 if(split){
   const parts=split.slice(0,3).map(x=>tokens.filter(t=>Math.abs(t.x-x)<15&&Math.abs(t.y-split[3])<7&&/^\d+$/.test(t.text.trim())));
   if(parts.every(a=>a.length===1)){
     const value=parseValue(parts.map(a=>a[0].text.trim()).join('-'),'date');
     if(value)result.push({name:kind==='relief'?'취업일':'입사일',type:'date',value,source:'cell'});
   }
 }
 for(const [name,x,y,w,h,type='amount'] of zones[kind]||[]){
   const hits=tokens.filter(t=>Math.abs(t.x-x)<w/2&&Math.abs(t.y-y)<h/2
     &&(type!=='amount'||!/^([가-힣]+|[①-⑳])$/.test(t.text.trim())));
   if(hits.length!==1)continue;
   const value=parseValue(hits[0].text,type);
   if(value===null||type==='amount'&&value<1000)continue;
   result.push({name,type,value,source:'cell'});
 }
 return result;
}
export function auditDocuments(rows){
 const seen=new Map(),years=new Set(),issues=[];
 for(const [i,r] of rows.entries()){
   const id=(r.file||i+1)+'번 '+(r.page||1)+'쪽';
   if(r.year)years.add(String(r.year));
   for(const msg of new Set((r.issues?.length?r.issues:[r.reason]).filter(Boolean)))issues.push(id+' · '+msg);
   const key=r.fingerprint&&'file/'+r.fingerprint+'/'+(r.page||1);
   if(key&&seen.has(key)){issues.push(id+' · '+seen.get(key).id+'과 동일 파일');continue}
   if(key)seen.set(key,{id});
   if(r.title&&r.year&&r.total>0){
     const signature=JSON.stringify([r.year.toString(),r.title,r.total]);
     const previous=seen.get(signature);
     if(previous&&previous.file!==r.file)issues.push(id+' · '+previous.id+'과 간소화 항목·연도·합계 동일 · 중복 가능성');
     else seen.set(signature,{id,file:r.file});
   }
   const entries=r.entries||[];
   const get=t=>entries.filter(x=>x.type===t);
   if(get('issuer').length!==1||get('date').length!==1||!r.kind)continue;
   for(const a of get('amount')){
     const k=JSON.stringify([r.kind,get('issuer')[0].value.replace(/\s/g,''),get('date')[0].value,a.name]);
     const old=seen.get(k);
     if(old)issues.push(id+' · '+old.id+'과 '+a.name+(old.value===a.value?' 중복 가능성':' 금액 차이 확인'));
     else seen.set(k,{id,value:a.value});
   }
 }
 if(years.size>1)issues.push('서류 간 귀속연도 불일치');
 return issues;
}
