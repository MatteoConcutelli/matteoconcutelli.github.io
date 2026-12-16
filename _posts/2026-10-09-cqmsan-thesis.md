---
layout: distill
title: "Compatibility and Efficiency Trade-offs in Detecting UUM Bugs: A Compiler-assisted Approach"
description: "Extended abstract of my master's thesis in Cybersecurity (Sapienza University of Rome, 2026): CQMSan, a compiler-level opportunistic detector of uses of uninitialised memory for fuzzing. Advisor Prof. Daniele Cono D'Elia, co-advisor Dr. Matteo Marini."
date: 2026-10-09 10:00:00+0200
tags: [thesis, fuzzing, sanitizers, llvm]
categories: research
featured: true
giscus_comments: false
related_posts: false

mermaid:
  enabled: true
  zoomable: false

authors:
  - name: Matteo Concutelli
    url: "https://matteoconcutelli.github.io"
    affiliations:
      name: Sapienza University of Rome
      url: "https://www.uniroma1.it"

bibliography: cqmsan-thesis.bib

toc:
  - name: At a glance
  - name: The problem
  - name: The idea
  - name: What it detects, and what it does not
  - name: Evaluation
  - name: Limits and future work
  - name: Thesis and code
---

<div class="thesis-links">
  <a class="btn btn-sm z-depth-0" href="{{ '/assets/pdf/Concutelli-2026-CQMSan-thesis.pdf' | relative_url }}" target="_blank" rel="noopener"><i class="fa-solid fa-file-pdf"></i> Full thesis (PDF)</a>
  <a class="btn btn-sm z-depth-0" href="https://github.com/MatteoConcutelli/CQMSan" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i> Code: CQMSan</a>
  <a class="btn btn-sm z-depth-0" href="#thesis-and-code"><i class="fa-solid fa-quote-right"></i> Cite</a>
</div>

## At a glance

**CQMSan** is a detector of *uses of uninitialised memory* (UUM) for programs under fuzzing. It takes the two-tier, opportunistic design that QMSan<d-cite key="marini2025qmsan"></d-cite> introduced at the binary level and builds it into the compiler, as an LLVM 19 pass derived from MemorySanitizer<d-cite key="stepanov2015msan"></d-cite>. In 24-hour fuzzing campaigns on eight real-world targets, run against MSan with the same compiler, flags, harness and fuzzer:

- **Detection at parity with MSan**, except on one target where the novelty filter hides a read MSan reports; plus a class of control-flow bugs that MSan does not check.
- **No false positive reaches the user**: the accurate tier is invoked once every thousands to millions of executions and confirms every report.
- **Throughput equal to MSan's** (geometric mean of the ratio 0.98, between 0.85 and 1.12 depending on the target), with 16% fewer shadow loads and 29% fewer check sites emitted on the fuzzing builds.
- **No instrumented libraries required**: the program is rebuilt with CQMSan, its dependencies need not be.

## The problem

Memory-unsafe languages such as C and C++ remain the foundation of systems software, and uses of uninitialised memory are among the most insidious bugs they allow. The faulty read does not fault: the program carries on with a plausible value, and the stale bytes it operates on can leak secrets or steer control flow. In the Linux kernel, uninitialised reads are the main cause of information leaks that defeat mitigations such as kASLR and stack canaries<d-cite key="lu2016unisan"></d-cite>. Because such a read rarely crashes, a fuzzer cannot notice it without a sanitizer<d-cite key="song2019sok"></d-cite>.

The reference detector, **MemorySanitizer (MSan)**, propagates a *shadow* that records which bits are initialised through every computation and checks it at *sinks* such as branches and system calls. It is precise, but only if every piece of code the program executes, libraries and libc included, is rebuilt with its instrumentation; otherwise memory written by uninstrumented code keeps a stale shadow and MSan reports false positives. That all-or-nothing requirement keeps a large share of real programs out of its reach: at the time of the QMSan study, only 210 of the 528 C and C++ projects fuzzed by OSS-Fuzz had MSan support.

**QMSan** removed the requirement by detecting at the binary level, with an *opportunistic* design: a cheap first tier records every read of uninitialised bytes, and an accurate second tier confirms a recorded read the first time it is seen. Binary instrumentation is expensive, though, and QMSan runs at 1.55× the slowdown of MSan.

**This thesis asks what happens when the same opportunistic method is adopted inside the compiler instead**: what changes when the first tier is compiled into the program, what it can afford to leave out once its consumer is a fuzzer rather than a developer, and what trade-off results.

## The idea

A fuzzer shapes the design in four ways. It executes constantly, so whatever the instrumentation does on one execution is paid millions of times. It cannot read a report, only a signal in a map. It cannot afford to stop, because an execution halted at its first violation yields less coverage than one that runs to completion. And it re-executes the same code over and over, so work paid once *per site* costs almost nothing, while work paid once *per execution* dominates.

```mermaid
flowchart TB
    F[Fuzzer<br/>AFL++, patched] -- test case --> T[Instrumented target<br/><b>first tier</b>: CQMSan pass + runtime]
    T -- coverage map --> F
    T -- violation-site map --> F
    F -- "new identity?<br/>(site, calling context)" --> D{seen before?}
    D -- yes --> F
    D -- "no: re-execute<br/>the same test case" --> A[Accurate detector<br/><b>second tier</b>: Valgrind Memcheck<br/>on the uninstrumented build]
    A -- confirmed / spurious --> F
```

**First tier, compiled in.** The pass keeps a byte-granular shadow of memory: the allocator and the stack instrumentation mark new memory *uninitialised*, every store marks its destination *initialised*, and every load checks the shadow of the bytes it reads. Nothing is propagated through computation: every value a non-memory instruction produces is assumed initialised, so the cost is a fixed amount of work per memory access, independent of the program's dataflow. On a violation the run-time library records the site and its calling context in a map shared with the fuzzer, separate from the coverage map, and returns: the program keeps running.

**Second tier, on the binary.** After each execution the fuzzer reads the violation map. Only an identity it has not seen before triggers the accurate detector, which re-runs the same test case under Valgrind Memcheck<d-cite key="nethercote2007valgrind"></d-cite> on an *uninstrumented* build of the target. The identity is then remembered as inspected, whatever the verdict. Precision is recovered exactly where it matters, at a cost paid once per identity rather than once per execution. Because Memcheck sees the whole process, libraries that were not recompiled are covered by the confirmation, and only confirmed violations are reported.

**What the compiler buys.** Working at the compiler level, the pass chooses where its checks go, coalesces them per basic block, and recognises code that is not the program's, such as the coverage instrumentation of AFL++<d-cite key="fioraldi2020aflpp"></d-cite>, leaving it alone: that alone removes 30% of the shadow loads it would otherwise emit. What it cannot do is make the checks disappear: a check placed at the load consumes the shadow it reads, so the optimiser can neither delete nor merge that shadow load, whereas MSan's deferred checks turn the shadow into a dataflow the compiler optimises.

## What it detects, and what it does not

Within instrumented code, detection is complete between two ends: it begins when memory is allocated and ends at the first computation on a loaded value. Uninitialised heap memory, stack variables that live in memory, partially initialised objects and the padding inside them are all observed at the first load that reads them.

By checking at the load, CQMSan also catches **an uninitialised function pointer used as the target of a call**, which MSan does not check: the destination of a call is not among MSan's sinks, so the shadow it loaded for the pointer has no consumer and the optimiser removes it. In libxml2 the allocator and the error handlers are called through global function pointers, so the case is not academic.

The opportunistic bargain has a price, the same one QMSan pays. The first tier does not see values that never reach memory (arguments and locals the optimiser keeps in registers), reads performed entirely inside uninstrumented libraries, or uninitialised bytes moved by a block copy such as `memcpy`. It reports a *read*, not a *use*, so a legitimate copy of uninitialised bytes and a branch taken on them look alike until the second tier separates them. And it remembers an *identity*, not a violation: a genuine bug that shares its identity with a false positive met earlier is not confirmed.

## Evaluation

**Setup.** Eight subjects from Google's fuzzer test suite, at the revisions QMSan uses: c-ares, guetzli, json, libxml2, openssl, pcre2, re2 and woff2. Both setups are built by AFL++'s `afl-clang-fast` with clang/LLVM 19, the same `-O1 -g` flags, the same coverage instrumentation and the same harness; MSan is given an instrumented libc++ for the C++ subjects, CQMSan runs against the system's uninstrumented standard library. Three 24-hour campaigns (standard, first tier only, glibc allocator), five independent trials per subject and setup, 240 trials in all, each fuzzer pinned to its own physical core on a dual AMD EPYC 9654 server.

**Bugs found.** Distinct UUM sites in the standard campaign, deduplicated with the same key for both tools (first non-harness stack frame), over five trials of 24 h:

| Subject | CQMSan | MSan |
|:--|--:|--:|
| libxml2 | 16 | 12 |
| pcre2 | 31 | 38 |
| openssl | 3 | 3 |
| re2 | 2 | 2 |
| guetzli | 0 | 2 |
| c-ares, json, woff2 | 0 | 0 |

The two tools report different lines of the same bug by construction, since one reports the load and the other the use. The guetzli miss is the identity problem above: the site had first been marked by an input Memcheck judged clean, so the later genuine read was never re-confirmed. The inputs still reach the user as crashes, but the violation is not counted.

**Coverage.** Replaying every final queue on a third, uninstrumented build of each subject, the two setups reach essentially the same edges: a Jaccard index between the edge sets of 0.94 to 1.00 on six subjects, and 0.85 and 0.69 on libxml2 and openssl, where CQMSan explores more because MSan halts at its first report and discards the rest of the execution.

**Cost of the second tier.** The accurate detector is invoked on a vanishing fraction of executions: once every ~40 000 on libxml2 (QMSan reports once every 39 075 on the same subject), once every ~14 500 on json, once in millions on openssl, guetzli and woff2, never on c-ares. The exceptions are pcre2 and re2, once every ~3 800 and ~8 400 executions, where the first tier flags many reads that Memcheck judges legitimate. Each negative costs about half a second of Memcheck and never reaches the user.

**Throughput.** Executions per second over 24 hours, mean of five trials, with both tiers active:

| Subject | CQMSan (exec/s) | MSan (exec/s) | ratio |
|:--|--:|--:|--:|
| c-ares | 800 | 766 | 1.05 |
| guetzli | 533 | 543 | 0.98 |
| json | 595 | 631 | 0.94 |
| libxml2 | 388 | 348 | 1.12 |
| openssl | 154 | 174 | 0.88 |
| pcre2 | 663 | 695 | 0.96 |
| re2 | 513 | 604 | 0.85 |
| woff2 | 746 | 694 | 1.07 |
| **geometric mean** | | | **0.98** |

With the first tier alone the ratio is 1.01: the gap on pcre2 and re2 is the cost of recording and confirming, not of the instrumentation. Replacing the sanitizer allocator with a thin layer over glibc's speeds up both tools alike.

**Where the cost goes.** A static census over the 932 translation units built for fuzzing counts 117 145 shadow loads and 84 028 check sites for CQMSan against 139 635 and 117 536 for MSan (ratios 0.84 and 0.71). When a fixed corpus is replayed outside the fuzzer, CQMSan's binaries execute fewer instructions and take fewer cycles than MSan's on every subject that could be replayed. Yet none of the changes tried on the pass lowers its run-time cost appreciably: the check at the load keeps its shadow load alive by construction.

## Limits and future work

The evaluation covers eight subjects, one fuzzer and one machine, on dated revisions used as a benchmark rather than to find new bugs. The accurate tier is synchronous, so its cost is paid inline by the fuzzer on the subjects where the first tier is least precise.

Three directions follow from the measurements: feeding the verdict of the accurate detector back to the first tier, to suppress a spurious site at the source; re-confirming an identity when the execution that marks it ends in a crash, which would recover the guetzli case, and running the accurate tier asynchronously; and a static analysis that elides provably initialised loads, which is within reach of a compiler-level detector but would have to run earlier in the pipeline than the pass does today. The design's compatibility with uninstrumented libraries deserves a broader measurement on subjects whose dependencies cannot be rebuilt.

## Thesis and code

The full text is available as a <a href="{{ '/assets/pdf/Concutelli-2026-CQMSan-thesis.pdf' | relative_url }}" target="_blank" rel="noopener">PDF</a> (53 pages). The implementation, the LLVM pass, the run-time library and the AFL++ patches, is released under the Apache 2.0 license with LLVM exception at <a href="https://github.com/MatteoConcutelli/CQMSan" target="_blank" rel="noopener">github.com/MatteoConcutelli/CQMSan</a>.

```bibtex
@mastersthesis{concutelli2026cqmsan,
  author = {Matteo Concutelli},
  title  = {Compatibility and Efficiency Trade-offs in Detecting {UUM} Bugs: A Compiler-assisted Approach},
  school = {Sapienza University of Rome},
  year   = {2026},
  note   = {Advisor: Prof. Daniele Cono D'Elia; co-advisor: Dr. Matteo Marini}
}
```
