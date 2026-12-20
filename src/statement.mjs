// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
// Keep only known labels, year and amounts. Never emit free-form personal text.
const nonNumeric=['장애인증명서','발달재활서비스이용증명','소득기준초과부양가족내역'];
const cards=['신용카드','직불카드등','현금영수증','직불카드등(제로페이사용분)'];
const social={국민연금보험료:2,건강보험료:4,고용보험료:1};
const individual=['보장성보험,장애인전용보장성보험','보장성보험','장애인전용보장성보험','의료비','실손의료보험금','기부금','교복구입비','교육비:학자금대출원리금상환액'];
const other=['주택마련저축','월세액','주택임차차입금원리금상환액','장기주택저당차입금이자상환액','소기업·소상공인공제부금','개인연금저축','장기집합투자증권저축','벤처기업투자신탁','청년형장기집합투자증권저축','장애인특수교육비','산후조리원비용','안경구입비'];
export const categories=[...nonNumeric,...cards,...Object.keys(social),...individual,...other,
  '교육비','연금저축','퇴직연금','직업훈련비','수능응시료,대학입학전형료'];
const amount=/^(?:0|[1-9]\d{0,11}|[1-9]\d{0,2}(?:,\d{3}){1,3})$/;
const compact=s=>s.replace(/\s+/g,'');
function numbers(s,n){
  const tokens=s.trim().replace(/\s*원$/,'').split(/\s+/);
  if(tokens.length!==n||!tokens.every(x=>amount.test(x)))throw Error('금액 형식 확인');
  return tokens.map(x=>Number(x.replaceAll(',','')));
}
const sum=a=>a.reduce((s,n)=>s+n,0);
export function statement(text){
  const lines=text.normalize('NFKC').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
  const head=compact(lines.slice(0,9).join('')).slice(0,250);
  const m=head.match(/(20\d\d)년귀속[^[]*?증명(?:서류|자료)[^[]*?\[([^\]]{1,55})\]/);
  if(!m)return null;
  const title=m[2].replace(/[ㆍ・]/g,'·');
  const row={title:categories.includes(title)?title:'기타 간소화 자료',year:Number(m[1]),total:null,fields:{}};
  const review=reason=>({...row,status:'review',reason});
  if(!categories.includes(title))return review('미지원 항목');
  if(nonNumeric.includes(title))return {...row,status:'evidence',reason:'금액 없는 증빙'};
  if(head.includes('상세')||!new RegExp('조회기간:?'+m[1]+'년0?1[~∼〜-]12월').test(head))
    return review('귀속연도·조회기간 또는 상세 내역 확인');
  if(lines.some(s=>/(?:^|\s)[−-]\s*\d/.test(s)&&!/^-\s*\d+\s*-$/.test(s)))return review('음수·조정액 확인');
  function get(label,n=1){
    const rows=lines.map(line=>line.match(/^([^0-9]*?)\s*:?\s*(\d[\d, \t]*원?)$/))
      .filter(x=>x&&compact(x[1]).replace(/:$/,'')===label);
    if(rows.length!==1)throw Error('합계 누락 또는 중복');
    return numbers(rows[0][2],n);
  }
  let total,fields={};
  try{
    if(cards.includes(title)){
      const keys=['일반','전통시장','대중교통','문화체육',...(title==='현금영수증'?['주택임차료']:[])];
      const idx=lines.map((l,i)=>compact(l)===keys.join('')+'합계금액'?i:-1).filter(i=>i>=0);
      if(idx.length!==1||!lines[idx[0]+1])return review('카드 합계표 확인');
      const group=numbers(lines[idx[0]+1],keys.length+1);
      total=group.pop();
      if(sum(group)!==total)return review('카드 합계 불일치');
      fields=Object.fromEntries(keys.map((k,i)=>[k,group[i]]));
    }else if(social[title]){
      const n=social[title],cols=get('합계',n);
      const months=Array.from({length:12},(_,i)=>{
        const rx=new RegExp('^0?'+(i+1)+'\\s*월\\s*(.*)$');
        const rows=lines.map(l=>l.match(rx)).filter(Boolean);
        if(rows.length!==1)throw Error('월별 내역 확인');
        return numbers(rows[0][1],n);
      });
      total=n===1?cols[0]:get('총합계')[0];
      if(sum(cols)!==total||cols.some((v,i)=>sum(months.map(r=>r[i]))!==v))return review('월별 합계 불일치');
      fields=Object.fromEntries(cols.map((v,i)=>['합계 열 '+(i+1),v]));
    }else if(title==='교육비'){
      fields={일반교육비:get('일반교육비합계금액')[0],현장학습비:get('현장학습비합계금액')[0]};
      total=sum(Object.values(fields));
    }else if(individual.includes(title)){
      total=get('인별합계금액')[0];
      if(title==='의료비'){
        for(const key of ['의료비','안경구입비','산후조리원'])fields[key]=get(key+'인별합계금액')[0];
        if(sum(Object.values(fields))!==total)return review('의료비 합계 불일치');
      }
    }else{
      const key=({'연금저축':'순납입금액합계','퇴직연금':'순납입금액합계','직업훈련비':'합계금액',
        '수능응시료,대학입학전형료':'대학입학전형료등합계금액'})[title]||'합계';
      total=get(key)[0];
    }
    const caution=title.includes('제로페이')||fields.주택임차료>0;
    return {...row,status:caution?'review':'read',total,fields,reason:caution?'중복 여부 확인':''};
  }catch(e){return review(e.message)}
}
