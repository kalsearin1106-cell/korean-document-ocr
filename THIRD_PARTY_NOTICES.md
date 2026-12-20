# Third-party notices and sources

[Apache License 2.0](LICENSE) covers original project contributions, including the application code, training scripts, original model parameters, documentation and synthetic benchmark compilation. The glyph reference data described below is distributed under the SIL Open Font License 1.1. Third-party software, language data, font software and source documents retain their own terms. See [NOTICE](NOTICE) and the [npm dependency inventory](#npm-package-inventory).

This source distribution includes case-level synthetic test results. It includes a rendered blank statutory form in demo/insurance.png and an animated capture of the synthetic example. It excludes user documents, original PDF forms, training images, font files, installed dependencies and Tesseract language models. Installing dependencies and running optional data preparation commands can require downloads. The browser reader runs inference separately from these commands.

## Design references for the amount reader

The [ai-ocr project by SeonminKim1](https://github.com/SeonminKim1/ai-ocr/tree/de5584b049928738ae31593e8925780320d4fa2c) describes the preprocessing, detection, recognition and verification sequence. The [CRAFT notes](https://github.com/SeonminKim1/ai-ocr/blob/de5584b049928738ae31593e8925780320d4fa2c/OCR_CRAFT_PaperReview.ipynb) informed the decision to group nearby ink components. The [CRNN notes](https://github.com/SeonminKim1/ai-ocr/blob/de5584b049928738ae31593e8925780320d4fa2c/OCR_CRNN_PaperReview.ipynb) informed the CNN, bidirectional LSTM and CTC sequence design. No repository license was identified at that revision. This project independently implements its detector and inference code. No code, notebook, training data or model from that repository is bundled. The detector uses image statistics and geometry within registered cells. It does not run CRAFT.

## OCR engine and models

- [Tesseract.js](https://github.com/naptha/tesseract.js) and [Tesseract.js Core](https://github.com/naptha/tesseract.js-core) provide recognition and WebAssembly execution. See the [Apache-2.0 text](LICENSE).
- Korean and English data come from [naptha/tessdata](https://github.com/naptha/tessdata) via the 4.0.0_best_int directories of the two @tesseract.js-data packages. The package manifests declare MIT. For upstream model provenance see [Tesseract language data](https://github.com/tesseract-ocr/tessdata_best) and its [Apache-2.0 license](https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE). Package metadata alone does not relicense model files.
- [Playwright](https://github.com/microsoft/playwright) is used for Chrome tests. The npm package includes its own LICENSE and NOTICE.

## Font and glyph reference data

All six source font families use the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/). The linked notices preserve the upstream copyright statements, reserved names and license conditions. The family names identify the sources. No new font is offered under a reserved name.

| Source family | Copyright holder | Copyright and license |
| --- | --- | --- |
| [Pretendard 1.3.9](https://github.com/orioncactus/pretendard/blob/v1.3.9/LICENSE) | Kil Hyung-jin (2021) | [OFL 1.1](notices/Pretendard-OFL.txt) |
| [NanumGothic Regular](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/nanumgothic) | NHN Corporation (2010) | [OFL 1.1](notices/nanumgothic-OFL.txt) |
| [Carlito Regular](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/carlito) | The Carlito Project Authors (2013) | [OFL 1.1](notices/carlito-OFL.txt) |
| [NanumMyeongjo Regular](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/nanummyeongjo) | NHN Corporation (2010) | [OFL 1.1](notices/nanummyeongjo-OFL.txt) |
| [Lato Regular](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/lato) | tyPoland Lukasz Dziedzic (2010–2014) | [OFL 1.1](notices/lato-OFL.txt) |
| [Caladea Regular](https://github.com/google/fonts/tree/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/caladea) | The Caladea Project Authors (2012) | [OFL 1.1](notices/caladea-OFL.txt) |

Pretendard comes from the npm dependency pinned in [package-lock.json](package-lock.json). The browser demo uses its Medium and Bold files locally. The five other font files are optional development inputs from Google Fonts at revision [ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9](https://github.com/google/fonts/commit/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9). The preparation tool [tools/open_fonts.py](tools/open_fonts.py) checks their SHA-256 digests before use.

The following raster reference data is distributed under the SIL Open Font License 1.1. Preserve the source font notices and license texts in [notices/](notices/) when distributing the references. The original extraction and recognition code uses Apache-2.0.

- [src/photo-digits.mjs](src/photo-digits.mjs) contains 20 grayscale reference digits rendered from Pretendard Medium and SemiBold at 64 px, cropped to the drawn area and resized to 12 × 18 pixels with Lanczos resampling.
- [src/print-bank.mjs](src/print-bank.mjs) contains individual digit and comma reference images and metrics generated by [tools/print_bank.py](tools/print_bank.py) from Pretendard Regular, Medium and Bold and the five Regular fonts above. The verifier compares these samples against printed digits in a document cell.

## 서식 특징값 출처

src/photo-signatures.mjs는 빈 서식의 인쇄 문구 주변에서 밝고 어두운 점의 상대 위치를 기록합니다. src/form-photo.mjs와 src/form-text.mjs는 833 × 1177 기준 좌표를 사용합니다. 개정일은 분석에 쓴 판본을 뜻합니다.

| 코드 | 서식 | 근거 및 별지 | 개정일 | 분석 페이지 |
| --- | --- | --- | --- | --- |
| prior | 근로소득 원천징수영수증 | [소득세법 시행규칙](https://www.law.go.kr/법령/소득세법시행규칙) 제24호(1) | 2026-03-20 | 1 |
| declaration | 소득·세액공제신고서 | [소득세법 시행규칙](https://www.law.go.kr/법령/소득세법시행규칙) 제37호(1) | 2025-06-30 | 2 |
| medical | 진료비 계산서·영수증 | [국민건강보험 요양급여의 기준에 관한 규칙 제6호](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=171466913&gubun=) | 2024-07-18 | 1 |
| education | 교육비납입증명서 | [소득세법 시행규칙 제44호](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=160270971&gubun=) | 2023-12-29 | 1 |
| donation | 기부금영수증 | [소득세법 시행규칙](https://www.law.go.kr/법령/소득세법시행규칙) 제45호의2 | 2026-01-02 | 1 |

추가 8종은 src/annual-anchors.mjs에 빈 1쪽의 특징값만 저장합니다. 아래는 국가법령정보센터에서 받은 기준 판본입니다.

| 코드 | 서식 | 근거 및 별지 | 개정일 |
| --- | --- | --- | --- |
| insurance | 보험료납입증명서 | [소득세법 시행규칙 제42호(1)](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=164463411&gubun=) | 2011-03-28 |
| savings | 주택마련저축납입증명서 | [조세특례제한법 시행규칙 제58호의5](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=168816623&gubun=) | 2025-03-21 |
| smallbiz | 공제부금납입증명서 | [조세특례제한법 시행규칙 제58호의4](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=168823947&gubun=) | 2019-03-20 |
| mortgage | 장기주택저당차입금 이자상환증명서 | [소득세법 시행규칙 제44호의4](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=164463451&gubun=) | 2025-03-21 |
| rent_paid | 월차임 납부 확인서 | [별지 제2호](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=167495805&gubun=) | 원본 표기 없음 |
| lease_loan | 주택자금상환등증명서 | [소득세법 시행규칙 제44호의3](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=164463445&gubun=) | 2026-01-02 |
| retire | 연금계좌 납입확인서 | [소득세법 시행규칙 제38호의2](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=164463191&gubun=) | 2025-03-21 |
| card | 신용카드등사용금액확인서 | [조세특례제한법 시행규칙 제74호의5](https://www.law.go.kr/LSW/flDownload.do?bylClsCd=110202&flSeq=168817823&gubun=) | 2026-03-20 |

Additional fingerprints are pinned in tests/build_forms.py. The optional test generator uses [Pillow](https://pypi.org/project/pillow/) and [pypdfium2](https://pypi.org/project/pypdfium2/) installed separately.

The following SHA-256 digests identify the editions used for the five original photo signatures. The separate layout catalog below may use different editions of the same form. Its own digests are recorded in [tools/catalog.json](tools/catalog.json).

- prior `844a53ae235b7039807ad8380306f08225eb757015a27c7c69c23928434ae685`
- declaration `1d5524efcd1aa484a9809bdd4ec9cabfde55dd0643da173a310498f67ce1be43`
- medical `bbabea8f90ded27882c893455a1c4cde114cbe41626d772947e754a70a154413`
- education `5433089186a7aaa56fe9fc917de55031fc0d5fd9a86e35eb68ba7fc3464b3657`
- donation `6609660d4af8ff72bc8ad10a75d493e1a2d7cfa1b47a8270bf1ef1a512b63896`

## Model provenance

The project trains the following parameters on computer-generated numbers and amount strings. The browser loads the exported parameters for inference. The training tools run separately and take their examples from synthetic generators. Documents selected in the demo do not enter the training process.

| File | Training input and generation |
| --- | --- |
| [src/digit-weights.mjs](src/digit-weights.mjs) | [tests/train_digits.py](tests/train_digits.py) trains a digit verifier on Pretendard Medium and SemiBold. Bold is reserved for this verifier's separate test. |
| [src/recovery-weights.mjs](src/recovery-weights.mjs) | [tests/train_recovery.py](tests/train_recovery.py) trains the recovery classifier on Pretendard Light, Medium, SemiBold and ExtraBold. |
| [src/line-weights.mjs](src/line-weights.mjs) | [tools/train_line.py](tools/train_line.py) trains a convolutional CTC reader on randomized amount strings in the six font families above. |
| [src/optical-weights.mjs](src/optical-weights.mjs) | [tools/train_optical.py](tools/train_optical.py) fine-tunes a copy of the project's line reader using synthetically distorted and compressed print. |
| [src/context-weights.mjs](src/context-weights.mjs) | [tools/train_context.py](tools/train_context.py) trains a bidirectional LSTM on line-reader features. [tools/train_optical.py](tools/train_optical.py) then jointly trains the recurrent and optical components and exports the final recurrent weights. |

All three amount-line stages use Pretendard Regular, Medium and Bold and the other five Regular fonts identified above. They start from project training code and use no third-party pretrained CNN or LSTM checkpoints. Tesseract language data is a separate dependency and remains unchanged.

## Document and development tools

- [PDF.js](https://github.com/mozilla/pdf.js) by the Mozilla Foundation and contributors handles PDF rendering and text extraction. The local server loads its module and worker from the installed npm package. npm can also install optional canvas binaries for the host platform.
- The optional Python development tools use [Pillow](https://pypi.org/project/pillow/), [NumPy](https://numpy.org/), [pypdfium2](https://pypi.org/project/pypdfium2/), [pypdf](https://pypdf.readthedocs.io/), [ReportLab](https://www.reportlab.com/) and [PyTorch](https://github.com/pytorch/pytorch/blob/main/LICENSE). These packages are installed separately. The demo uses JavaScript and WebAssembly for inference.

## Official layout references for the rule engine

The 34 layout signatures in src/layouts.mjs use sparse contrast points from blank pages. Source PDFs are fetched locally from the Korean National Law Information Center. They are excluded from the source archive. See tools/catalog.json for the SHA-256 of each pinned edition. Three supplements share the declaration PDF. This catalog includes a historical edition. Source terms remain with the respective providers.

| Key | Official PDF | Page |
|---|---|---|
| roster | [근로자명부](https://www.law.go.kr/LSW/flDownload.do?flSeq=149281941) | 1 |
| consent | [일괄제공 신청서](https://www.law.go.kr/LSW/flDownload.do?flSeq=169584861) | 23 |
| employment | [재직증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=111425269) | 1 |
| payroll | [근로소득 원천징수부](https://www.law.go.kr/LSW/flDownload.do?flSeq=164462763) | 1 |
| prior | [근로소득 원천징수영수증](https://www.law.go.kr/LSW/flDownload.do?flSeq=164462657) | 1 |
| declaration | [소득·세액공제신고서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463127) | 2 |
| resident | [주민등록표 등본](https://www.law.go.kr/LSW/flDownload.do?flSeq=167818361) | 1 |
| dependent | [소득금액증명](https://www.law.go.kr/LSW/flDownload.do?flSeq=155626745) | 1 |
| disability | [장애인증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463185) | 1 |
| birth | [출생증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=162079341) | 1 |
| insurance | [보험료납입증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463411) | 1 |
| medical | [진료비 계산서·영수증](https://www.law.go.kr/LSW/flDownload.do?flSeq=171466913) | 1 |
| reimburse | [실손의료보험금 지급 결과 통보서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164464151) | 1 |
| education | [교육비납입증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463431) | 1 |
| donation | [기부금영수증](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463465) | 1 |
| card | [신용카드등사용금액확인서](https://www.law.go.kr/LSW/flDownload.do?flSeq=168817823) | 1 |
| savings | [주택마련저축납입증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=168816623) | 1 |
| rent_contract | [표준임대차계약서](https://www.law.go.kr/LSW/flDownload.do?flSeq=159325999) | 2 |
| rent_paid | [월차임 납부 확인서](https://www.law.go.kr/LSW/flDownload.do?flSeq=167495805) | 1 |
| lease_loan | [주택자금상환등증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463445) | 1 |
| mortgage | [장기주택저당차입금 이자상환증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463451) | 1 |
| title | [공동주택가격 확인서 구서식](https://www.law.go.kr/LSW/flDownload.do?flSeq=98914287) | 1 |
| retire | [연금계좌 납입확인서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463191) | 1 |
| smallbiz | [공제부금납입증명서](https://www.law.go.kr/LSW/flDownload.do?flSeq=168823947) | 1 |
| invest | [출자 또는 투자 확인서](https://www.law.go.kr/LSW/flDownload.do?flSeq=168815531) | 2 |
| relief | [중소기업 취업자 소득세 감면신청서](https://www.law.go.kr/LSW/flDownload.do?flSeq=168823235) | 1 |
| foreign | [외국납부세액공제신청서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164462243) | 1 |
| withholding | [원천징수이행상황신고서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164462493) | 1 |
| medical_list | [의료비지급명세서](https://www.law.go.kr/LSW/flDownload.do?flSeq=151084189) | 1 |
| gift_list | [기부금명세서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164444629) | 1 |
| card_claim | [신용카드 등 소득공제 신청서](https://www.law.go.kr/LSW/flDownload.do?flSeq=168825161) | 1 |
| retirement_detail | [연금·저축 등 소득·세액 공제명세서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463127) | 8 |
| rent_detail | [월세액·주택임차차입금 소득·세액공제 명세서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463127) | 9 |
| birth_support | [출산지원금 비과세 적용 명세서](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463127) | 10 |

## Demo design reference

The [Microsoft Document Intelligence Studio guide](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/studio-overview) informed the workflow of choosing an example or a file and comparing the extracted fields with a source preview. The independently implemented viewer pairs a source preview with extracted fields, following the [Microsoft sample analysis workflow](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/quickstarts/try-sample-label-tool?view=doc-intel-4.0.0). The same interface runs locally and on GitHub Pages. The Pages build contains installed browser dependencies, font files and language data served from the same origin. See the [deployed notices](https://kalsearin1106-cell.github.io/korean-document-ocr/licenses.html).

## npm package inventory

| Package | Version | Declared license | Scope |
| --- | --- | --- | --- |
| [@tesseract.js-data/eng](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0) | 1.0.0 | MIT | Direct |
| [@tesseract.js-data/kor](https://www.npmjs.com/package/@tesseract.js-data/kor/v/1.0.0) | 1.0.0 | MIT | Direct |
| [bmp-js](https://www.npmjs.com/package/bmp-js/v/0.1.0) | 0.1.0 | MIT | Transitive |
| [idb-keyval](https://www.npmjs.com/package/idb-keyval/v/6.3.0) | 6.3.0 | Apache-2.0 | Transitive |
| [is-url](https://www.npmjs.com/package/is-url/v/1.2.4) | 1.2.4 | MIT | Transitive |
| [node-fetch](https://www.npmjs.com/package/node-fetch/v/2.7.0) | 2.7.0 | MIT | Transitive |
| [opencollective-postinstall](https://www.npmjs.com/package/opencollective-postinstall/v/2.0.3) | 2.0.3 | MIT | Transitive |
| [pdfjs-dist](https://www.npmjs.com/package/pdfjs-dist/v/5.4.624) | 5.4.624 | Apache-2.0 | Direct |
| [@napi-rs/canvas](https://www.npmjs.com/package/@napi-rs/canvas) and target-specific binaries | 0.1.100 | MIT | Optional |
| [node-readable-to-web-readable-stream](https://www.npmjs.com/package/node-readable-to-web-readable-stream) | 0.4.2 | MIT | Optional |
| [playwright-core](https://www.npmjs.com/package/playwright-core/v/1.56.1) | 1.56.1 | Apache-2.0 | Direct |
| [pretendard](https://www.npmjs.com/package/pretendard/v/1.3.9) | 1.3.9 | OFL-1.1 | Direct |
| [regenerator-runtime](https://www.npmjs.com/package/regenerator-runtime/v/0.13.11) | 0.13.11 | MIT | Transitive |
| [tesseract.js](https://www.npmjs.com/package/tesseract.js/v/6.0.1) | 6.0.1 | Apache-2.0 | Direct |
| [tesseract.js-core](https://www.npmjs.com/package/tesseract.js-core/v/6.1.2) | 6.1.2 | Apache-2.0 | Direct |
| [tr46](https://www.npmjs.com/package/tr46/v/0.0.3) | 0.0.3 | MIT | Transitive |
| [wasm-feature-detect](https://www.npmjs.com/package/wasm-feature-detect/v/1.10.1) | 1.10.1 | Apache-2.0 | Transitive |
| [webidl-conversions](https://www.npmjs.com/package/webidl-conversions/v/3.0.1) | 3.0.1 | BSD-2-Clause | Transitive |
| [whatwg-url](https://www.npmjs.com/package/whatwg-url/v/5.0.0) | 5.0.0 | MIT | Transitive |
| [zlibjs](https://www.npmjs.com/package/zlibjs/v/0.3.1) | 0.3.1 | MIT | Transitive |

## Notices supplied with dependencies

The following texts are reproduced from the installed versions for attribution. The packages themselves are not included.

### node_modules/bmp-js/LICENSE

~~~~text
The MIT License (MIT)

Copyright (c) 2014 @丝刀口

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### node_modules/is-url/LICENSE-MIT

~~~~text
MIT LICENSE

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~~

### node_modules/node-fetch/LICENSE.md

~~~~text
The MIT License (MIT)

Copyright (c) 2016 David Frank

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### node_modules/opencollective-postinstall/LICENSE

~~~~text
MIT License

Copyright (c) 2018 Open Collective

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### node_modules/playwright-core/NOTICE

~~~~text
Playwright
Copyright (c) Microsoft Corporation

This software contains code derived from the Puppeteer project (https://github.com/puppeteer/puppeteer),
available under the Apache 2.0 license (https://github.com/puppeteer/puppeteer/blob/master/LICENSE).
~~~~

### node_modules/regenerator-runtime/LICENSE

~~~~text
MIT License

Copyright (c) 2014-present, Facebook, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
~~~~

### node_modules/webidl-conversions/LICENSE.md

~~~~text
# The BSD 2-Clause License

Copyright (c) 2014, Domenic Denicola
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
~~~~

### node_modules/whatwg-url/LICENSE.txt

~~~~text
The MIT License (MIT)

Copyright (c) 2015–2016 Sebastian Mayr

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
~~~~

### node_modules/zlibjs/LICENSE

~~~~text
/**
 * @license
 * zlib.js
 * JavaScript Zlib Library
 * https://github.com/imaya/zlib.js
 *
 * The MIT License
 *
 * Copyright (c) 2012 imaya
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
~~~~

### node_modules/tesseract.js/dist/tesseract.min.js.LICENSE.txt

~~~~text
/*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/facebook/regenerator/blob/main/LICENSE */
~~~~

### node_modules/tesseract.js/dist/worker.min.js.LICENSE.txt

~~~~text
/*!
 * The buffer module from node.js, for the browser.
 *
 * @author   Feross Aboukhadijeh <https://feross.org>
 * @license  MIT
 */

/*! ieee754. BSD-3-Clause License. Feross Aboukhadijeh <https://feross.org/opensource> */

/*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/facebook/regenerator/blob/main/LICENSE */

/** @license zlib.js 2012 - imaya [ https://github.com/imaya/zlib.js ] The MIT License */
~~~~


## Demo form

The demo includes a grayscale rendering of page 1 of the [insurance premium certificate, Income Tax Act Enforcement Rule, Form 42(1)](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463411), via the Korean National Law Information Center. The reference PDF digest is pinned under insurance in tools/catalog.json. The preview is rendered at scale 3 with PDFium. Only fictional entries and optical variations are drawn in the browser. This sample is not an issued certificate. No seal or signature is supplied.
