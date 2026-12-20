# Korean Document OCR

**The local demo does not send your documents or results to external services. It never uses your inputs to train the models.**

Read amounts from Korean tax documents and compare selected fields in your browser. No hosted AI API, user account or API key is required. The local server serves static assets on the loopback interface. It has no upload endpoint. Model training is a separate developer workflow that generates synthetic inputs.

[한국어](README.md) · [Data handling](PRIVACY.md) · [Network test](benchmarks/privacy.json) · [Case-level CSV](benchmarks/cases.csv)

## Run

Use Node.js 24 and desktop Chrome.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm start
```

Open [the local demo](http://127.0.0.1:4173). Choose **예시 금액 읽기** to read 123,456 KRW from a fixed-position sample. **PDF·사진 선택** accepts a synthetic PDF (24 MB and 100 pages maximum), JPEG or PNG (12 MB per image). **화면 비우기** clears the displayed preview and results. Use synthetic data only and review each amount against its source.

The initial installation and optional preparation of training materials may require an internet connection. Once installed, the reader can run offline. In the supplied browser test, the sample, synthetic JPEG and PDF generated zero external HTTP requests and zero uploads. This finding applies to the tested app and inputs. It does not assess browser extensions, operating system behavior or modified deployments.

## Scope and verification

The reader identifies 34 layouts from 31 blank official PDFs. It targets specific amounts in 13 photographic layouts, including a second-pass local CNN and bidirectional LSTM for eight layouts. Simplified annual statements have a separate heading classifier. Missing values remain null, and recovered values require review.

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
