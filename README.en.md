# Korean Document OCR

**The local demo does not send your documents or results to external services. It never uses your inputs to train the models.**

[**Try in your browser**](undefined) · [한국어](README.md) · [Benchmarks](benchmarks/README.md) · [Project overview](docs/community.md)

The preview opens on the official blank insurance certificate. Click **가상 작성본 보기** for fictional entries or **공식 원본 보기** for the original form.

Choose **기본** (original), **저해상도** (low resolution) or **구김** (fold shadow), then click **예시 금액 읽기**. Compare the recognized amount with the 123,456 KRW reference. No installation, document or account required.

[![Three browser OCR runs on the same synthetic medical payment](docs/demo.gif)](undefined)

These are browser captures with edited timing. The demo reads an entire [insurance certificate](https://www.law.go.kr/LSW/flDownload.do?flSeq=164463411) populated with fictional data. Compare the magnified annual total with the OCR result. The simulated variations use downsampling to 960 pixels wide or a crease shadow. The full-page benchmarks below use different inputs. GitHub Pages serves the code and models and [logs visitor IP addresses](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages). Use synthetic files only.

Read amounts from Korean tax documents and compare selected fields in your browser. No hosted AI API, user account or API key is required. The local server serves static assets on the loopback interface. It has no upload endpoint. Model training is a separate developer workflow that generates synthetic inputs.

[한국어](README.md) · [Data handling](PRIVACY.md) · [Network test](benchmarks/privacy.json) · [Case-level CSV](benchmarks/cases.csv)

## Run

Use Node.js 24 and desktop Chrome.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

Open [the local demo](http://127.0.0.1:4173). Choose **예시 금액 읽기** to read 123,456 KRW from the full-page example. **PDF·사진 선택** accepts a synthetic PDF (24 MB and 100 pages maximum), JPEG or PNG (12 MB per image). **화면 비우기** clears the displayed preview and results. Use synthetic data only and review each amount against its source.

The initial installation and optional preparation of training materials may require an internet connection. Once installed, the reader can run offline. In the supplied browser test, the sample, synthetic JPEG and PDF generated zero external HTTP requests and zero uploads. This finding applies to the tested app and inputs. It does not assess browser extensions, operating system behavior or modified deployments.

## Scope and verification

The reader identifies 34 layouts from 31 blank official PDFs. It targets specific amounts in 13 photographic layouts, including a second-pass local CNN and bidirectional LSTM for eight layouts. Simplified annual statements have a separate heading classifier. Missing values remain null, and recovered values require review.

| Synthetic test | Before | After |
|---|---:|---:|
| Simulated camera, bidirectional recovery | 233/288 exact | 237/288 exact |
| Folded subset of simulated camera | 122/144 exact | 125/144 exact |
| Folded mortgage receipt in this subset | Withheld | 893,116 KRW exact |
| 460 px rental receipt, conservative width rule | 213,429 KRW incorrect | Withheld |
| Stress rerun, same width rule | 760 exact, 1 wrong, 7 withheld | 754 exact, 0 wrong, 14 withheld |

Across seven synthetic sets, 1,355 of 1,424 amounts matched (95.15%), 69 were withheld and all 480 blanks remained empty. A subset with both folds and downsampling scored 319/320. The stress rerun reused cases that informed the width rule. Rows overlap and must not be added.

On 288 simulated camera amounts, the number of exact matches increased from 233 to 237 with the additional reader. 51 amounts were withheld. One incorrect amount in an earlier low-resolution stress run prompted a conservative size check. The reader skips neural line recovery below a full-page width of 550 pixels. See the [before and after data](benchmarks/width-check.json). These are synthetic full-page tests. Real phone photos and tax eligibility have not been evaluated.

```sh
npm test
npm run test:browser
npm run test:privacy
python -B tools/verify.py
python -B tools/benchmark_rows.py
```

[Evaluation](benchmarks/README.md) · [Training and reproduction](REPRODUCE.md) · [Model details](benchmarks/training.json)

## License

Original code, documentation, model parameters and the synthetic evaluation compilation are licensed under [Apache 2.0](LICENSE). Raster glyph references carry the [SIL Open Font License 1.1](notices/). See [NOTICE](NOTICE) and [third-party sources and terms](THIRD_PARTY_NOTICES.md).
