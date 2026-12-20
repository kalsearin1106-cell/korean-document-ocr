// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {labeled,parseValue,auditDocuments,nativeCells,zones} from '../src/rules.mjs';
import {catalog} from '../src/structure.mjs';
test('known edition coverage and table ambiguity',()=>{
 assert.equal(Object.keys(catalog).length,34);
 for(const kind of Object.keys(zones))assert.ok(catalog[kind]);
 const token={text:'128,320',x:418,y:294};
 assert.equal(nativeCells('reimburse',[token])[0].value,128320);
 assert.deepEqual(nativeCells('reimburse',[token,token]),[]);
 assert.deepEqual(nativeCells('reimburse',[{...token,x:470}]),[]);
});
test('label order, split lines, calendar and issuer constraints',()=>{
 const row=labeled('발 급 일 : 2024년 2월 29일\n2025년 귀속\n발급기관\n가상병원\n납입금액 2,159,000원');
 assert.equal(row.year,'2025');
 assert.deepEqual(row.fields.map(x=>x.value),['가상병원','2024-02-29',2159000]);
 assert.equal(parseValue('20250229','date'),null);
 assert.equal(parseValue('김가상','issuer'),null);
 assert.equal(parseValue('20260315','date'),'2026-03-15');
 assert.deepEqual(labeled('생년월일 19990101\n개정 2026.3.1\n등록번호 123456789').fields,[]);
});
test('ambiguous amounts held and arithmetic checked',()=>{
 for(const s of ['1,2,300','-5000','100.50','1O0','01','1 000','1234567890123'])assert.equal(parseValue(s),null);
 assert.deepEqual(labeled('합계 100\n합계 200').fields,[]);
 assert.match(labeled('공급가액 12000\n부가세 1200\n합계 1000').issues.join(),/불일치/);
 assert.deepEqual(labeled('공급가액 12000\n부가세 1200\n합계 13200').issues,[]);
});
test('audit requires matching issuer, date, kind and field',()=>{
 const row={kind:'reimburse',year:2025,file:1,page:1,fingerprint:'a',
 entries:labeled('발급기관 가상보험\n지급일 20260315\n지급액 32000').fields};
 const other=structuredClone(row);
 other.fingerprint='b';other.file=2;
 assert.match(auditDocuments([row,other]).join(),/중복 가능성/);
 other.entries[2].value++;
 assert.match(auditDocuments([row,other]).join(),/금액 차이/);
 other.entries[0].value='기타보험';
 assert.deepEqual(auditDocuments([row,other]),[]);
 assert.match(auditDocuments([row,{...other,year:2026}]).join(),/귀속연도/);
 const nts={file:1,title:'교육비',total:315000,year:2025};
 assert.match(auditDocuments([nts,{...nts,file:2}]).join(),/중복 가능성/);
 assert.match(auditDocuments([row,{...row,file:2}]).join(),/동일 파일/);
});
