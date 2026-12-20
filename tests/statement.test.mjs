// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import test from 'node:test';
import assert from 'node:assert/strict';
import {statement,categories} from '../src/statement.mjs';

function header(title){
  return '2026년 귀속 소득 · 세액공제증명서류 : 기본(지출처별)내역\n[ '+title+' ]\n(조회기간 : 2026년 01~12월)\n';
}
test('all known categories preserve only a known title and no raw identifiers',()=>{
  assert.equal(new Set(categories).size,35);
  for(const k of categories){
    const r=statement(header(k)+'가상성명 X9999');
    assert.equal(r.title,k);
    assert.equal(r.total,null);
    assert.doesNotMatch(JSON.stringify(r),/가상성명|X9999/);
  }
});
test('annual amount requires a unique label, complete period and valid number',()=>{
  const s=header('월세액');
  assert.equal(statement(s+'합 계 1,234원').total,1234);
  for(const body of ['합계 1 234','합계 7,00','합계 10\n합계 20','합계 -250','합계 12.02']){
    assert.equal(statement(s+body).total,null);
  }
  assert.equal(statement(s.replace('01~','03~')+'합계 100').total,null);
  assert.equal(statement(s.replace('기본','상세')+'합계 100').total,null);
  assert.equal(statement(header('장애인증명서')+'합계 580').status,'evidence');
  assert.equal(statement(header('알수없는서식')+'합계 580').title,'기타 간소화 자료');
});
test('1,000 independent card rows and 1,000 mismatched totals',()=>{
  for(let i=0;i<1000;i++){
    const x=1889*i+49,y=i*23,z=i%31,w=i%17;
    const text=header('신용카드')+'일반 전통시장 대중교통 문화체육 합계금액\n'+[x,y,z,w].join(' ')+' ';
    assert.equal(statement(text+(x+y+z+w)).total,x+y+z+w);
    assert.equal(statement(text+(x+y+z+w+1)).total,null);
  }
});
test('medical and pension checks',()=>{
  const m=header('의료비')+'의료비 인별합계금액 100\n안경구입비 인별합계금액 50\n산후조리원 인별합계금액 30\n인별합계금액 ';
  assert.equal(statement(m+'180').total,180);
  assert.equal(statement(m+'179').total,null);
  const pension=header('국민연금보험료')+Array.from({length:12},(_,i)=>(i+1)+'월 30 20').join('\n')+'\n합계 360 240\n총합계 ';
  assert.equal(statement(pension+'600').total,600);
  assert.equal(statement(pension.replace('1월 30','1월 31')+'600').total,null);
});

test('synthetic schema fixtures exercise all 35 statement categories',()=>{
  const samples={
    '합계':['주택마련저축','월세액','주택임차차입금원리금상환액','장기주택저당차입금이자상환액',
      '소기업·소상공인공제부금','개인연금저축','장기집합투자증권저축','벤처기업투자신탁',
      '청년형장기집합투자증권저축','장애인특수교육비','산후조리원비용','안경구입비'],
    '인별합계금액':['보장성보험,장애인전용보장성보험','보장성보험','장애인전용보장성보험','실손의료보험금',
      '기부금','교복구입비','교육비:학자금대출원리금상환액'],
    '순납입금액 합계':['연금저축','퇴직연금'],'합계금액':['직업훈련비'],
    '대학입학전형료 등 합계금액':['수능응시료,대학입학전형료']
  };
  const seen=new Set();
  function check(k,body,value){
    const r=statement(header(k)+body);
    assert.equal(r.total,value,k);
    assert.equal(r.title,k);
    seen.add(k);
  }
  for(const [label,keys] of Object.entries(samples))for(const k of keys)check(k,label+' 78,000',78000);
  for(const k of ['장애인증명서','발달재활서비스이용증명','소득기준초과부양가족내역'])check(k,'',null);
  for(const k of ['신용카드','직불카드등','직불카드등(제로페이사용분)'])
    check(k,'일반 전통시장 대중교통 문화체육 합계금액\n1 2 3 4 10',10);
  check('현금영수증','일반 전통시장 대중교통 문화체육 주택임차료 합계금액\n1 2 3 4 5 15',15);
  check('교육비','일반교육비 합계금액 1,300\n현장학습비 합계금액 400',1700);
  check('의료비','의료비 인별합계금액 12\n안경구입비 인별합계금액 6\n산후조리원 인별합계금액 3\n인별합계금액 21',21);
  for(const [k,n] of [['건강보험료',4],['국민연금보험료',2],['고용보험료',1]]){
    const months=Array.from({length:12},(_,i)=>(i+1)+'월'+' 10'.repeat(n)).join('\n');
    check(k,months+'\n합계'+' 120'.repeat(n)+(n>1?'\n총합계 '+(n*120):''),n*120);
  }
  assert.deepEqual(seen,new Set(categories));
});
