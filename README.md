# FHIR Quality Lab

[![Quality checks](https://github.com/lluukas/fhir-quality-lab/actions/workflows/ci.yml/badge.svg)](https://github.com/lluukas/fhir-quality-lab/actions/workflows/ci.yml)

**A lightweight data-quality gate for healthcare interoperability and downstream analytics.**

FHIR Quality Lab demonstrates how a healthcare data pipeline can catch structural and semantic problems before a synthetic dataset is handed to analytics or machine learning. It is an engineering prototype, not a medical device or full FHIR validator.

## Try it locally

Requirements: Node.js 22+ and Python 3 (for the demo server). No npm dependencies, accounts, API keys, or patient records.

```bash
npm test
npm start
```

Open **http://127.0.0.1:8000** in your browser. On Windows, if `python3` is unavailable, run `py -m http.server 8000 --bind 127.0.0.1` instead.

Choose one of three deterministic synthetic datasets:

| Scenario | Resources | Entries without findings | Expected result |
|---|---:|---:|---|
| Clean batch | 16 | 16 (100%) | Pass |
| Mixed-quality batch | 16 | 10 (63%, rounded) | Block: 3 errors, 3 warnings |
| Duplicate identities | 18 | 12 (67%) | Block: duplicate identities and ambiguous references |

Inspect individual findings and their JSON paths, filter by severity, and export a machine-readable audit report. Entry quality is the percentage with **no findings**, not a clinical accuracy or model-performance metric.

### Command-line interface

The same audit engine runs in Node.js without the UI.

```bash
npm run audit
node src/cli.js path/to/synthetic-bundle.json
```

Exit codes: **0** = no blocking findings; **1** = blocked batch; **2** = input could not be read or parsed. The default CLI run intentionally returns 1 (mixed-quality fixture).

## Architecture

```mermaid
flowchart LR
    A[Synthetic FHIR collection] --> B[Pass 1: index identities]
    B --> C[Pass 2: resolve references and check observations]
    C --> D[Structured findings]
    D --> E[Browser dashboard]
    D --> F[CLI / JSON report]
```

| Module | Responsibility |
|---|---|
| `src/audit.js` | Pure, deterministic audit engine; stable finding codes and resource paths |
| `src/fixtures.js` | Reproducible sample Bundles with seeded defects (fixed, not random) |
| `src/app.js` | Browser interaction, inspection and export |
| `src/cli.js` | Automation-friendly command line and process exit codes |
| `test/` | Regression tests for normal and adversarial inputs |

## What is actually checked?

The prototype implements a small **local ingestion contract** for FHIR R4 collection Bundles with Patient-linked numeric Observation resources. Some restrictions are application-specific, not universal FHIR requirements.

| Check | Severity |
|---|---|
| Collection shape, entry structure, resource identity and fullUrl presence | Error |
| Duplicate local resource identities or fullUrls | Error |
| Observation status and unambiguous in-batch Patient reference | Error |
| Numeric quantity or documented absence reason; no simultaneous value and absence reason | Error |
| Missing LOINC coding | Warning |
| Missing UCUM unit code/system | Warning |
| Unit inconsistent with the small supported LOINC mapping | Warning |

### Engineering decisions

- **Two-pass indexing:** maps make it possible to resolve a Patient reference even when its resource appears later in the file. The algorithm performs expected O(n) entry-indexing and reference lookups, using O(n) additional memory for indexes. Reading nested fields and building findings adds work proportional to their size. It does not scan the whole collection for every observation.
- **Deterministic findings:** each result has a stable rule identifier, severity, entry index and field path. This makes regressions testable and allows automation without parsing human-facing messages.
- **No silent correction:** the engine reports inconsistencies rather than inventing a clinical value or changing the input. Warnings require review; errors block ingestion.
- **Privacy by design for the demo:** generated synthetic records only, no server-side ingestion, no analytics SDKs, no external scripts, no real patient identifiers. Reports omit raw values and local resource contents. The CLI still reads local files; never use real patient information in this prototype.
- **Small dependency surface:** the UI and CLI share standard JavaScript modules; Node's built-in test runner avoids third-party runtime and testing dependencies.

## Testing

```bash
npm test
```

Cases cover valid and malformed collections, duplicate identities, out-of-order resources, fullUrl and relative references, wrong resource types, zero numeric values, documented absence, warning-vs-error policy, and non-mutation of data. GitHub Actions runs the unit tests on push and pull request. The workflow is included; its remote execution depends on repository setup.

### Reproduce the reference-lookup experiment

```bash
node scripts/benchmark.js
```

The benchmark compares repeated linear scans with a Map index across 100, 1,000 and 5,000 synthetic Patient records and the same number of references. Both approaches must resolve the same expected match count before the timing is printed. The timing includes index construction and reports the median of five runs after warm-up.

For equal numbers of patients and references, repeated scans have worst-case quadratic work; indexing and lookups use expected linear work with additional memory. This isolates unique relative-reference lookup only, not the full audit, clinical validity or end-to-end throughput. Timings depend on the machine.

The CLI integration suite checks clean, blocked, warning-only, malformed and unreadable inputs using actual subprocess exit codes alongside the in-process audit tests.

## Scope and limitations

- Not a standards-complete FHIR validator. Only collection Bundles, unversioned relative Patient references and exact fullUrl references are within the demo's reference-resolution contract.
- No terminology service, implementation-guide/profile validation, remote reference resolution, authentication, persistence, transaction handling, or clinical interpretation.
- Only a deliberately small mapping of heart rate, body temperature and body weight unit codes. The audit checks unit consistency, not physiological normality or clinical suitability. It does not convert values.
- Real-world integration would require validated profiles, terminology services, a threat model, role-based access, audit logging, and domain-expert review.
- A clean result means only that the implemented checks produced no findings.

## Standards references

- [HL7 FHIR R4 — Bundle](https://hl7.org/fhir/R4/bundle.html)
- [HL7 FHIR R4 — Observation](https://hl7.org/fhir/R4/observation.html)
- [HL7 FHIR R4 — References](https://hl7.org/fhir/R4/references.html)
- [LOINC](https://loinc.org/) and [UCUM](https://ucum.org/)

## Next experiments

1. Validate against an official FHIR profile with its validator and compare findings.
2. Add terminology-service validation and a unit-testable normalization layer.
3. Extend the isolated reference-lookup benchmark to full audit throughput and memory profiling.
4. Implement a synthetic multi-site data quality comparison before a federated-learning experiment.

See [the Finnish interview walkthrough](docs/interview-fi.md) for a practical guide to understand and extend the project.
