// Copyright 2026 kalsearin1106-cell
// SPDX-License-Identifier: Apache-2.0
import {annual} from './annual-anchors.mjs';
export const annualForms={
  rent_paid:{title:'월차임납부확인서',label:'납부금액',header:[275,98,551,138]},
  lease_loan:{title:'주택자금상환등증명서',label:'원리금 연간 합계',header:[216,72,575,101]},
  retire:{title:'연금계좌납입확인서',label:'확인대상 납입액',header:[43,265,402,296]},
  card:{title:'신용카드등사용금액확인서',label:'연간 일반 소득공제 대상금액',header:[210,95,637,137]},
  insurance:{title:'보험료납입증명서',label:'보험료 연간 합계',header:[60,114,771,177]},
  savings:{title:'주택마련저축납입증명서',label:'주택마련저축 연간 합계',header:[84,99,750,140]},
  smallbiz:{title:'공제부금납입증명서',label:'공제부금 연간 합계',header:[62,106,735,150]},
  mortgage:{title:'장기주택저당차입금이자상환증명서',label:'이자 연간 합계',header:[62,70,770,105]}
};
for(const [kind,fields] of Object.entries(annualForms))Object.assign(fields,annual[kind]);
