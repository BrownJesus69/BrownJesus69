<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/hero-dark.svg">
    <img src="assets/hero-light.svg" width="888" alt="Aditya Bidappa. A drafting-sheet banner with a terminal that types whoami, cat now.txt and ./work --honest, while a line below cycles through: cybersecurity researcher, full-stack security builder, zero-trust systems, ML for defensive security.">
  </picture>
</p>

**Third-year cybersecurity undergrad in Bengaluru.** Right now: research and development intern in DSU's AI Factory, and president of the Cybersecurity Club.

I read the standard, then make it run. Zero trust, LLM security, ML that has to survive a held-out set, and the occasional rewrite of someone else's Python project in Rust. I like work where the answer can be wrong in a way you can measure, so almost everything below ships with its caveat attached. Including the parts that didn't work.

[Résumé](https://adityabidappa.netlify.app/) · [PDF](https://adityabidappa.netlify.app/resume.pdf) · [LinkedIn](https://www.linkedin.com/in/aditya-bidappa-513291287) · [Email](mailto:adityabidappa@gmail.com)

---

## Pick the version of me you need

The résumé site rewrites itself for a role. Choose one and the projects, skills and the PDF re-order around it. Each tile deep-links into that view.

<!--SWITCH:START-->
<p align="center">
<a href="https://adityabidappa.netlify.app/?role=security-engineer"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/roles/security-engineer-dark.svg"><img src="assets/roles/security-engineer-light.svg" width="288" alt="Security Engineer. Standards turned into tools: zero-trust scorer, injection classifier, network auditor. Opens the résumé tailored for this role."></picture></a>
<a href="https://adityabidappa.netlify.app/?role=penetration-tester"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/roles/penetration-tester-dark.svg"><img src="assets/roles/penetration-tester-light.svg" width="288" alt="Penetration Tester. Authorised web and API testing. 16 findings, 2 critical, each validated. Opens the résumé tailored for this role."></picture></a>
<a href="https://adityabidappa.netlify.app/?role=security-researcher"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/roles/security-researcher-dark.svg"><img src="assets/roles/security-researcher-light.svg" width="288" alt="Security Researcher. Four papers: zero trust, IoMT security, deepfakes, DDoS baselines. Opens the résumé tailored for this role."></picture></a>
<a href="https://adityabidappa.netlify.app/?role=machine-learning-engineer"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/roles/machine-learning-engineer-dark.svg"><img src="assets/roles/machine-learning-engineer-light.svg" width="288" alt="ML Engineer. Calibrated models and held-out numbers I am willing to defend. Opens the résumé tailored for this role."></picture></a>
<a href="https://adityabidappa.netlify.app/?role=back-end-developer"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/roles/back-end-developer-dark.svg"><img src="assets/roles/back-end-developer-light.svg" width="288" alt="Back-End Developer. FastAPI, Express, PostgreSQL, JWT auth and typed validation. Opens the résumé tailored for this role."></picture></a>
<a href="https://adityabidappa.netlify.app/?role=ai-application-engineer"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/roles/ai-application-engineer-dark.svg"><img src="assets/roles/ai-application-engineer-light.svg" width="288" alt="AI Application Engineer. LLM apps, local model stacks, and agents that get evaluated. Opens the résumé tailored for this role."></picture></a>
</p>
<!--SWITCH:END-->

---

## Case files

Six builds. Each card has the number I'd put on the box and the caveat I'd put under it.

<!--CASES:START-->
<p align="center">
<a href="https://github.com/BrownJesus69/rustral-network"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/cases/rustral-dark.svg"><img src="assets/cases/rustral-light.svg" width="436" alt="Rustral Network: MiniMind rewritten in pure Rust: train a small LLM from scratch on CPU or CUDA. 24.5k tok/s, was 15.0k, 5e-6 vs PyTorch logits, 71 CPU tests passing. Caveat: No real-scale training run yet; the speed comparison upstream is an estimate."></picture></a>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/cases/promptguard-dark.svg"><img src="assets/cases/promptguard-light.svg" width="436" alt="PromptGuard: Prompt-injection risk scorer. FastAPI and XGBoost behind a React review dashboard. 87.08% accuracy, 95% precision, 85% injection recall. Caveat: TF-IDF baseline; synthetic training prompts come from a local 1.5B model."></picture>
<picture><source media="(prefers-color-scheme: dark)" srcset="assets/cases/pki-dark.svg"><img src="assets/cases/pki-light.svg" width="436" alt="Risk-Aware PKI: Zero Trust access decisions from certificate evidence plus behaviour: allow, step up, deny. 0.873 held-out macro F1, 441k test sessions, 9 public datasets. Caveat: PKI results are simulated, and a data source it has never seen is almost invisible to it."></picture>
<a href="https://github.com/BrownJesus69/zt-maturity-sme"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/cases/sme-zt-dark.svg"><img src="assets/cases/sme-zt-light.svg" width="436" alt="SME-ZT: Zero Trust maturity scoring for small companies, shipped as a CLI and a paper. 5x5 pillars by levels, 3 breach studies, L1 cap no over-scoring. Caveat: Validated on documented breach studies, not on live organisations."></picture></a>
<a href="https://github.com/BrownJesus69/Agent-Fed-IDS"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/cases/agentfed-dark.svg"><img src="assets/cases/agentfed-light.svg" width="436" alt="AgentFed-IDS++: Federated intrusion detection with Byzantine-robust aggregation and trust scoring. 6 IDS datasets, 4x4 attacks x methods, 5 seeds per result. Caveat: Collusion-attack detection is still an open problem here, and the write-up says so."></picture></a>
<a href="https://github.com/BrownJesus69/integrity-verification-medical-imaging"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/cases/medimg-dark.svg"><img src="assets/cases/medimg-light.svg" width="436" alt="Imaging Integrity: Tamper localisation for CT and MRI that keeps four questions apart instead of one bit. 4 separate verdicts, Ed25519 signed manifests, 0 pixels changed. Caveat: Research prototype. Not for clinical use."></picture></a>
</p>
<!--CASES:END-->

<details>
<summary><b>What each one actually does</b></summary>

<br>

- **Rustral Network.** A port of [MiniMind](https://github.com/jingyaogong/minimind) with no PyTorch at runtime. Golden fixtures from the original code match logits to 1e-4, and a full 63.9M-parameter checkpoint converts and agrees to about 5e-6. Fused CUDA kernels took a 64M model from 15.0k to 24.5k tok/s at batch 8 on a laptop RTX 4080 (the chart further down). What's missing: a real-scale training run, so there are no quality numbers yet.
- **PromptGuard.** TF-IDF features into XGBoost, behind a FastAPI service and a React dashboard. Trained on Hugging Face injection data plus adversarial prompts I generated locally with a 1.5B model. A bag of words reads vocabulary, not intent, so paraphrase is the obvious way past it. Fine for a review dashboard. Not a gatekeeper.
- **Risk-Aware PKI.** A policy decision point for Zero Trust. It takes certificate-validation evidence plus what this user or host did before, and returns P(low), P(medium) and P(high), mapped to allow, step up and deny. Nine public datasets, 441,112 held-out test sessions. Answering "low" every time already scores about 94% accuracy on this data, so the number I report is macro F1.
- **SME-ZT.** Five pillars, five maturity levels, weighting tuned for small companies, and a Level-1 cap to stop over-scoring. Aligned to CISA ZTMM v2, NIST SP 800-207 and CSA SMB guidance, validated against three documented breaches, and folded into a co-authored manuscript.
- **AgentFed-IDS++.** Federated learning for IoT intrusion detection. Four Byzantine attacks against four aggregators (FedAvg, Krum, Trimmed Mean, FLTrust) on six public datasets, five seeds each, with a behavioural trust classifier on top. Collusion detection is not solved, and the README says so.
- **Imaging Integrity.** CT and MRI tamper localisation that won't squash four questions into one bit: does a signed manifest verify, is the signer trusted, where does the pixel content look edited, and is the model sure enough to say so. A missing manifest is its own state, neither authentic nor tampered. It never modifies image content.

</details>

---

## Things that didn't hold up

Results are cheap when you only publish the good ones. The receipts:

| I expected | What happened | Verdict |
|:--|:--|:--|
| A detector that flags deepfakes in video calls (FrameGuard) | On 1,200 labelled videos it scored AUC 0.439 on Celeb-DF-v2 and 0.476 on FaceForensics++. A coin flip is 0.500. | **Failed.** I switched the verdict off. The project is now evidence capture with a chain of custody. |
| Near-perfect DDoS detection on an IoMT dataset | The perfect scores came from one-dimensional separability in the SYN ratio, not from the model learning anything. | **Artefact.** Published as a baseline, with that stated. |
| An edge in crypto-perp trading strategies | Twelve preregistered phases, net-of-cost walk-forward and event-driven tests. The edge disappeared once costs went in. | **No edge.** Nothing promoted. The harness exists to say that cleanly. |
| A Zero Trust risk model that generalises | 0.873 macro F1 held out. But a data source it has never seen gets 0 to 13% high-risk recall, and account takeover sits at chance (AUC 0.53 to 0.60) once whole IPs are withheld. | **Holds, with limits.** |
| Rustral Network as fast as the original | Probably 0.5 to 0.8 times upstream's throughput after adjusting for hardware. That is a back-of-envelope estimate; I haven't run a PyTorch baseline on this machine. | **Unknown.** Labelled as an estimate. |
| A detector for colluding federated clients | Several independent attempts, no reliable one. | **Open problem.** |

---

## A game, if you've got a minute

I can't leave a board alone. You play White. Stockfish plays Black, kept on a short leash: skill 4 out of 20, a third of a second a move. Click a move, press *Create* on the issue it opens, and a workflow plays it. Win and you're on the board.

<!--CHESS:START-->
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/chess/board-dark.svg?v=1">
  <img src="assets/chess/board-light.svg?v=1" width="420" alt="Chess board. Move 2. White to move.">
</picture>

<sub>Game 1 · 2 half-moves played · you play White, Stockfish (skill 4/20) plays Black</sub>

</div>

**Your move.** Click one; GitHub opens a pre-filled issue; press *Create*. A workflow plays it and Stockfish answers, usually inside a minute.

<details>
<summary>All 30 legal moves</summary>

| Piece | Moves |
|:--|:--|
| ♙ Pawn | [e5](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Ce4e5&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [a3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Ca2a3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [a4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Ca2a4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [b3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cb2b3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [b4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cb2b4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [c3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cc2c3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [c4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cc2c4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [d3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cd2d3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [d4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cd2d4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [f3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf2f3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [f4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf2f4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [g3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cg2g3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [g4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cg2g4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [h3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Ch2h3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [h4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Ch2h4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) |
| ♘ Knight | [Na3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cb1a3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Nc3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cb1c3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Ne2](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cg1e2&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Nf3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cg1f3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Nh3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cg1h3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) |
| ♗ Bishop | [Be2](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf1e2&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Bd3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf1d3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Bc4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf1c4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Bb5](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf1b5&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Ba6](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cf1a6&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) |
| ♕ Queen | [Qe2](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cd1e2&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Qf3](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cd1f3&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Qg4](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cd1g4&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) · [Qh5](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Cd1h5&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) |
| ♔ King | [Ke2](https://github.com/BrownJesus69/BrownJesus69/issues/new?title=chess%7Cmove%7Ce1e2&body=Just%20press%20Create.%20The%20bot%20reads%20the%20title%2C%20not%20this%20text.) |

</details>

**Record** — visitors 0 · Stockfish 0 · draws 0

**Game so far** — 1. e4 c6

**Regulars** — [@BrownJesus69](https://github.com/BrownJesus69) 1 moves
<!--CHESS:END-->

---

## Telemetry

Rebuilt every morning by an Action from public GitHub data. If a number here can't be re-checked, it doesn't go in.

<!--FEED:START-->
<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/heartbeat-dark.svg?v=20261213">
  <img src="assets/feed/heartbeat-light.svg?v=20261213" width="880" alt="Public commit activity over the last 12 weeks: 136 commits across 5 repos.">
</picture>

<sub>Public commits only, last 12 weeks. Most of the interesting work lives in private repos, so this strip undercounts.</sub>

</div>

| Repo | Latest commit | Latest change |
|:--|:--|:--|
| [Resume](https://github.com/BrownJesus69/Resume) | today | Add DSU AI Factory internship, TabNet phase detail and missing skills |
| [rustral-network](https://github.com/BrownJesus69/rustral-network) | yesterday | Record independent GPU re-run and upstream comparison estimate |
| [integrity-verification-medical-imaging](https://github.com/BrownJesus69/integrity-verification-medical-imaging) | 5 days ago | Record v2 matrix and trust test tables |
| [WhisprPersonal](https://github.com/BrownJesus69/WhisprPersonal) | 3 weeks ago | start-native: never let a locked log file stop the server |
| [telegram-food-agent](https://github.com/BrownJesus69/telegram-food-agent) | Oct 7 | docs: refresh stale test counts and CI description in README |

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/feed/bench-dark.svg?v=20261213">
  <img src="assets/feed/bench-light.svg?v=20261213" width="880" alt="Rustral Network: training throughput, fused CUDA ops off vs on. batch 8 15.0k to 24.5k, batch 16 17.6k to 30.3k, batch 24 2.4k to 33.0k, batch 24 + grad checkpoint 14.1k to 26.2k.">
</picture>

<sub>Numbers re-checked against the upstream README on 2026-12-13.</sub>

</div>

<sub>Refreshed 2026-12-13 20:38 UTC by a scheduled workflow. Source for every number on this page: public GitHub data and the repos linked above.</sub>
<!--FEED:END-->

---

## Wire me

Email is fastest: [adityabidappa@gmail.com](mailto:adityabidappa@gmail.com). Research collaboration, a security build, or a problem worth arguing about. All fine.

<sub>No badge wall and no visitor counter on this page. The SVGs are drawn by [`scripts/build-assets.mjs`](scripts/build-assets.mjs), and two workflows keep the board and the telemetry current. The source for all of it is in this repo.</sub>
