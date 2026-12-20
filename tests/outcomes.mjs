// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
export function classify(amount,found,values){
  const expected=Array.isArray(amount)?amount:[amount];
  return expected.map((value,i)=>{
    const actual=values?.[i];
    if(value===null)return actual==null?'held':'falseAmount';
    return actual==null?'miss':found&&actual===value?'exact':'wrong';
  });
}
export function summarize(rows){
    const s={pages:rows.length,identified:rows.filter(r=>r.found).length,exact:0,miss:0,wrong:0,held:0,falseAmount:0};
    for(const r of rows)for(const field of r.fields)s[field]++;
    return s;
  }
