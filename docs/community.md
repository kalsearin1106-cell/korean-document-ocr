# 브라우저에서 연말정산 증빙 금액을 읽는 한국어 OCR

[설치 없이 체험하기](https://kalsearin1106-cell.github.io/korean-document-ocr/) · [GitHub](https://github.com/kalsearin1106-cell/korean-document-ocr) · [검증 데이터](../benchmarks/README.md)

흐릿하게 찍힌 영수증에서 218,429원을 213,429원으로 읽으면 어떻게 해야 할까요? 가로 460픽셀 합성 서류에서 실제로 발생한 오독입니다. 여섯 가지 보정 결과가 모두 같은 오답이었습니다. 이 사례를 계기로 작은 이미지에서 신경망 재판독을 제한했습니다. 같은 시험에서 오독 한 건이 사라졌고, 기존 정답 여섯 건도 보류됐습니다.

한국어 연말정산 증빙과 간소화 PDF에서 금액을 추출하는 오픈소스 프로젝트입니다. Tesseract.js와 숫자 인식 모델을 브라우저에서 실행합니다. 선택한 파일이나 판독 결과를 업로드하지 않고, 입력을 모델 학습에 사용하지 않습니다. 공개 데모는 GitHub Pages에서 프로그램과 모델을 내려받습니다.

**구김**을 선택하고 **예시 금액 읽기**를 눌러 보세요. 보험료납입증명서에 기입한 가상 납입 내역과 ㉑ 연간합계액을 확대해 판독값과 비교할 수 있습니다. 전체 합성 시험에서는 금액 1,424건 중 1,355건이 일치했고 69건은 보류됐습니다. 촬영 모사만 보면 288건 중 237건이 일치했습니다. 실제 스마트폰 촬영 성능은 아직 검증하지 못했습니다.

재현 가능한 오류나 사용성 제안은 [Issues](https://github.com/kalsearin1106-cell/korean-document-ocr/issues)에 남겨 주세요. 브라우저 버전과 예시 종류, 재현 절차만으로도 도움이 됩니다. 개인 서류나 식별 정보는 첨부하지 마세요.

## In English

Try reading a Korean payment amount without uploading a file. Select **구김** (fold shadow) and click **예시 금액 읽기**. The app runs OCR in your browser and never uses your documents for training. We publish case-level synthetic results, including misreads observed during development and the trade-off between recovery and abstention. Feedback on reproducible synthetic examples is welcome. Please keep personal information out of issues.
