# 설치와 재현 절차

## 이미 배포된 결과 확인

브라우저를 실행하지 않고 Python 표준 라이브러리로 확인할 수 있습니다. 프로젝트 최상위 폴더에서 실행합니다.

```sh
python -B tools/verify.py
python -B tools/benchmark_rows.py
```

첫 명령은 기록된 파일과 비교해 내용이 달라진 파일을 찾습니다. 파일 지문 목록은 서명이나 배포자 인증을 대신하지 않습니다. 두 번째 명령은 중복 시험 번호, 정답·보류·공란 집계와 촬영 모사 조건별 결과를 확인합니다.

## 로컬 판독과 기능 검사

Node.js 24와 데스크톱 Chrome을 사용합니다. Windows에서 PowerShell의 실행 정책이 npm 실행을 제한하면 `npm.cmd`를 사용하세요. 최초 설치 후에는 브라우저에서 외부 AI 서비스 없이 판독할 수 있습니다.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run test:browser
npm run test:privacy
npm start
```

브라우저에서 [로컬 화면](http://127.0.0.1:4173)을 엽니다. 서버 종료는 Ctrl+C입니다. 권한이 없는 실물 문서나 개인정보를 사용하지 마세요.

## 합성 시험 다시 실행

기본 판독에는 Python이 필요하지 않습니다. 아래 작업은 개발용이며 원본 가중치와 분리된 새 폴더에서 실행됩니다. 재현 환경은 Windows, Python 3.14, Node.js 24, Chrome입니다. [개발 의존성](requirements-dev.txt)은 버전을 고정했습니다. CPU용 PyTorch와 글꼴 렌더러 차이로 숫자가 달라질 수 있습니다.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
.\.venv\Scripts\python.exe -B tools/pipeline.py v1.0.0-eval
.\.venv\Scripts\python.exe -B tools/verify.py scratch/models/v1.0.0-eval
```

[실행 도구](tools/pipeline.py)는 지정한 폴더가 이미 존재하면 멈춥니다. 다시 실행할 때는 다른 이름을 지정하세요. npm 패키지, 공식 PDF, 글꼴을 내려받을 수 있어야 합니다. 공식 빈 서식과 개발용 글꼴은 각각 [서식 목록](tools/catalog.json)과 [글꼴 목록](tools/open_fonts.py)의 SHA-256 지문을 확인합니다. 원본이 변경되면 해당 판본을 확인한 후 새 평가로 구분하세요.

1. 빈 PDF 31개에서 34개 서식의 기준점을 구성하고 OFL 글꼴로 숫자 특징을 생성합니다.
2. 숫자와 서식 분류를 검사하고 인쇄 글자 대조군을 확인합니다.
3. 공식 빈 서식 8종에 가상 금액을 넣어 조건별 7개 세트를 생성합니다. 파일을 입력할 때 정답은 판독기에 전달하지 않습니다.
4. 세 세트는 `--no-context`를 적용한 경우와 기본 설정을 같은 이미지에 실행합니다. 이 비교에서는 기본 CNN 판독기를 양쪽에 유지합니다.
5. 첨부 명세서, 단위 테스트, 화면 동작 및 로컬 통신 검사를 실행합니다. 시험 결과와 모델 지문은 새 폴더 아래의 `scratch/`와 `manifest.json`에 기록합니다. 실패한 검사는 성공으로 처리하지 않습니다.

## 선택적 재학습

```powershell
.\.venv\Scripts\python.exe -B tools/pipeline.py v1.0.0-retrain --train
```

재학습은 명시적으로 위 명령을 실행할 때만 시작합니다. 웹 화면에서 선택한 문서를 가져오는 기능은 없습니다. 설치와 모델 학습에는 추가 디스크 공간, 메모리와 시간이 필요합니다.

- `tests/train_digits.py`, `tests/train_recovery.py`에서 가상 숫자 보조 모델을 만듭니다.
- `tools/train_line.py`가 숫자열 CNN을 초기화하고 학습합니다.
- `tools/train_context.py`가 CNN 특징으로 양방향 LSTM을 학습합니다.
- `tools/train_optical.py`는 이 두 모델의 복사본에 축소, 회전, 노이즈와 JPEG 압축을 적용한 가상 문자열을 추가로 학습시킵니다.
- 각 단계에서 PyTorch와 자바스크립트가 같은 문자열을 출력하는지 확인합니다. 학습에 사용한 체크포인트와 이미지 파일은 배포하지 않습니다.

공개판에 수록한 수치는 [모델 학습 기록](benchmarks/training.json)과 [검증 결과](benchmarks/README.md)에서 확인할 수 있습니다. 공개판에 반영한 가중치를 교체하려면 별도 버전으로 전체 평가를 다시 수행하세요.

## 공개 데모 확인

Node.js 24와 Chrome에서 의존성을 설치한 뒤 다음 명령을 실행합니다.

```sh
node tests/demo.mjs
node tools/pages.mjs
node tests/demo.mjs undefined
```

첫 번째와 세 번째 명령은 세 가지 가상 예시에서 금액과 대조 문구를 확인하고 화면 폭 320, 390, 768, 960, 1280px에서 가로 넘침을 점검합니다. 마지막 명령은 공개 사이트에 접속합니다. 두 번째 명령은 로컬 서버가 제공하는 파일과 라이선스만 scratch/site에 생성합니다. 배포는 빈 출력 폴더에서 빌드한 뒤 공개 저장소 gh-pages 브랜치의 루트를 사용합니다. 경로 변경은 정적 배포본에만 적용됩니다.

### 판독 진행 표시

[IBM Carbon 진행 막대 가이드](https://carbondesignsystem.com/components/progress-bar/usage/)를 참고했습니다. 전체 처리 시간을 예측하기 어려운 OCR 작업에는 백분율 없이 움직이는 막대를 사용합니다. 버튼과 결과 영역에서 판독 중임을 알리고, 여러 파일의 순서와 PDF에서 처리를 마친 쪽을 표시합니다. 운영체제에서 움직임 줄이기를 설정하면 문구와 정지 표시만 사용합니다.

예시 판독 버튼을 누른 직후 버튼, 결과 상태, 정답 대조 문구가 모두 판독 중으로 바뀌고 진행 막대가 나타나는지 tests/demo.mjs에서 확인합니다. 완료 후에는 진행 막대가 사라지고 버튼을 다시 사용할 수 있어야 합니다.

### 모바일 판독과 확대

[SAP Fiori의 진행 중 표시 지침](https://www.sap.com/design-system/fiori-design-web/v1-145/ui-elements/busy-indicator-web-component)을 참고해 처리 상태를 판독 버튼과 결과 영역에 표시합니다. [Apple의 접근성 지침](https://developer.apple.com/design/human-interface-guidelines/accessibility)을 참고해 모바일 웹의 주요 조작 영역을 최소 44 × 44 CSS 픽셀로 설계했습니다. 원본은 화면 폭에 맞춰 열리며 크게 보기로 세부 항목을 확인할 수 있습니다.

`node tests/mobile.mjs`는 Chrome 터치 에뮬레이션으로 여섯 화면 크기에서 진행 막대와 결과 금액의 위치, 원본 확대, 터치 영역을 확인합니다. 공개 사이트를 확인할 때는 명령 뒤에 체험 URL을 붙입니다. 실물 기기에서의 시험은 별도입니다.
