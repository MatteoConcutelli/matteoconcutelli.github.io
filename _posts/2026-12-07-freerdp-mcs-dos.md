---
layout: post
title: "FreeRDP: pre-authentication remote DoS of libfreerdp-server (GHSA-h5xg-w9g6-4r2j)"
description: One crafted MCS Connect-Initial PDU, sent before any authentication, aborts every server built on libfreerdp-server. Found by fuzzing, fixed in FreeRDP 3.34.0.
date: 2026-12-07 19:00:00+0100
tags: [advisory, fuzzing, freerdp, rdp]
categories: advisories
featured: true
giscus_comments: false
related_posts: false
toc:
  beginning: true
---

<div class="thesis-links">
  <a class="btn btn-sm z-depth-0" href="https://github.com/FreeRDP/FreeRDP/security/advisories/GHSA-h5xg-w9g6-4r2j" target="_blank" rel="noopener"><i class="fa-brands fa-github"></i> Advisory on GitHub</a>
  <a class="btn btn-sm z-depth-0" href="https://github.com/FreeRDP/FreeRDP/releases/tag/3.34.0" target="_blank" rel="noopener"><i class="fa-solid fa-tag"></i> Fixed release 3.34.0</a>
</div>

## At a glance

| | |
|---|---|
| **Product** | [FreeRDP](https://github.com/FreeRDP/FreeRDP), server side (`libfreerdp-server`) |
| **Affected** | `freerdp-proxy`, `freerdp-shadow-cli`, `sfreerdp-server` and any third-party server built on `freerdp_peer` |
| **Versions** | 3.11.0 through 3.33.1 |
| **Fixed in** | 3.34.0 |
| **Impact** | Remote, pre-authentication denial of service of the whole server process |
| **Severity** | High, CVSS 3.1 7.5 (`AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H`) |
| **Weakness** | CWE-617, reachable assertion |
| **Advisory** | [GHSA-h5xg-w9g6-4r2j](https://github.com/FreeRDP/FreeRDP/security/advisories/GHSA-h5xg-w9g6-4r2j), published 2026-12-07 |
| **CVE** | requested by the maintainers, assignment pending |
| **Credit** | Matteo Concutelli (reporter) |

## Summary

An unauthenticated RDP client can kill any server process built on `libfreerdp-server` with a single crafted **MCS Connect-Initial** PDU sent right after the X.224 handshake. The server copies some of the client-chosen MCS domain parameters into its Connect-Response. When one of them falls in the range `0x10000`–`0x7FFFFF`, the BER encoder fails an internal assertion and the process calls `abort()`, taking down every active session with it. The attack is deterministic, needs no credentials and no user interaction, and can be repeated after every restart.

Only availability is affected: clients are not involved, and with assertions disabled the value is encoded correctly into a buffer with ample headroom. Sanitizer builds report nothing, which is part of why the bug is interesting from a fuzzing point of view.

## Root cause

The bug lives in `ber_write_integer()` in `libfreerdp/crypto/ber.c`, in the branch that encodes a 3-byte integer (`0x8000 <= value < 0x800000`):

```c
Stream_Write_UINT8(s, WINPR_ASSERTING_INT_CAST(UINT8, value >> 16));
Stream_Write_UINT16_BE(s, WINPR_ASSERTING_INT_CAST(UINT16, value));
```

The second asserting cast is applied to the whole 32-bit value instead of its low 16 bits, so every value at or above `0x10000` in this branch trips the assertion. Up to 3.10.3 the line was `Stream_Write_UINT16_BE(s, (value & 0xFFFF))`; the regression came in with a warnings cleanup in December 2024 and shipped first in 3.11.0. The 4-byte branch is correct, which is why the crashing window is exactly `[0x10000, 0x7FFFFF]`.

What makes it reachable from the network is `mcs_merge_domain_parameters()` in `libfreerdp/core/mcs.c`: five fields of the client's domain parameters (`maxChannelIds`, `maxUserIds`, `maxTokenIds`, `minThroughput`, `maxMCSPDUsize`) are copied into the server's response with no upper bound, and each of them goes through `ber_write_integer()` when the Connect-Response is written.

```text
winpr_int_assert
  <- ber_write_integer            (libfreerdp/crypto/ber.c)
  <- mcs_write_domain_parameters  (libfreerdp/core/mcs.c)
  <- mcs_write_connect_response
  <- mcs_send_connect_response
  <- rdp_server_accept_mcs_connect_initial
  <- peer_recv_callback
```

### Preconditions

- The Connect-Initial is processed **before any authentication** whenever the server allows Standard RDP Security or TLS security. That is the library default and the `freerdp-proxy` default. Only a server configured for NLA exclusively requires credentials first.
- `WINPR_ASSERT` must be compiled in, which is the upstream CMake default (`WITH_VERBOSE_WINPR_ASSERT=ON`). Distribution packages built with assertions off and `NDEBUG` (Debian, Ubuntu, Fedora, Arch, Gentoo at the time of the survey) encode the value correctly and are **not affected**. Builds from source with default options, and products that embed the library with those defaults, are.

## Verification

The proof of concept in the advisory is a single TCP exchange: an X.224 Connection Request, then a Connect-Initial with valid GCC user data and `maxMCSPDUsize` set to `0x10000` in the maximum parameters. Against `sfreerdp-server` 3.33.1 built with default options it produces:

```text
[FATAL][com.freerdp.winpr.assert] - [winpr_int_assert]: ... [libfreerdp/crypto/ber.c:ber_write_integer:679]
Aborted (exit code 134)
```

I also confirmed that the same PDU sent inside a TLS session aborts the server in the same way, that the boundary values `0xFFFF` and `0x800000` do not crash, and that a default `freerdp-proxy` 3.33.0 with two active `xfreerdp` sessions is killed by a third, unauthenticated connection, disconnecting both users.

## How it was found

The bug came out of a fuzzing campaign on FreeRDP with AFL++ and sanitizer-instrumented builds, using the project's own fuzz targets as a starting point. FreeRDP is an attractive target: it is fuzzed continuously on OSS-Fuzz, but only with AddressSanitizer and UBSan, and the server side had received far less attention than the client and the codecs.

The bug itself is not a memory error. No sanitizer flags it; AFL++ simply sees a `SIGABRT` from a failed assertion. It is a reminder that reachable assertions deserve the same triage as sanitizer reports, especially on code paths that run before authentication, where a plain abort is a remote denial of service.

Triage was the usual loop: minimise the input to one PDU, read the code path from the parser to the encoder, build the affected releases from source and reproduce against a real server over plain TCP and TLS, then check what the distributions ship to scope the impact honestly.

## Disclosure

The issue was reported privately to the FreeRDP maintainers through a GitHub security advisory, following the project's `SECURITY.md`. It was fixed in release 3.34.0 and the advisory was published on 2026-12-07. The maintainers have requested a CVE identifier; it has not been assigned yet and this page will be updated when it is. The advisory includes the full proof of concept and build instructions for anyone who wants to reproduce it.

If you run an RDP server, proxy or shadow service built on FreeRDP 3.x from source or embedded in a product, update to 3.34.0 or later. If you cannot update, restricting the server to NLA-only security removes the pre-authentication exposure.
