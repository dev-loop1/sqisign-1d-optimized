# Phase 1 Sign-off (Verification Optimization)

## Scope finalized

- In scope: smart verification path (`protocols_verif_smart*`, `sqisign_verify_smart`, `sqisign_open_smart`)
- Out of scope: Phase 2 (2D signing), global PK format migration

## Correctness conclusion

- The Phase 1 candidate optimization (`protocols_verif_smart_reoptimized`) is **not correctness-preserving**.
- Root cause: signer normalizes challenge curve `E2` before hashing in `sign.c`, while reoptimized verifier hashes on unnormalized `(A:C)`.
- `hash_to_challenge_smart` is representation-sensitive because candidate points are accepted/rejected via `ec_is_on_curve(curve, output)` in a retry loop.
- Therefore skipping `ec_curve_normalize` changes the hashed challenge point and breaks verification.

## Production routing decision

- `sqisign_open_smart` and `sqisign_verify_smart` are restored to use `protocols_verif_smart` (correct path).
- `protocols_verif_smart_reoptimized` is kept only as a research/benchmark path.
- `verif_reoptimized.c` now documents this status and warning explicitly.

## Regression status

- `ctest -R sqisign_test_kat_lvl1_p248 --output-on-failure` (debug build): **PASS**
- `ctest -R sqisign_test_protocols_lvl1 --output-on-failure` (debug build): **PASS**
- Protocol unit test driver restored to run legacy tests; reoptimized benchmark is additive/informational.

## Performance campaign (controlled non-debug build)

- Build dir: `build_phase1_perf` (`CMAKE_BUILD_TYPE=Release`, `ENABLE_MINI_GMP=ON`)
- KAT benchmark command:
  - `build_phase1_perf/test/sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 50`
  - Result: median `14,617,439` cycles, average `18,762,550` cycles

### Orig vs reopt comparison on real KAT tuples

- Tool: `experiments/phase1_speed/bench_phase1_kat_compare.c`
- Binary: `build_phase1_perf/experiments/phase1_speed/bench_phase1_kat_compare_release.exe`
- Dataset: first 32 tuples from `PQCsignKAT_802_lvl1_p248_smart.rsp`
- Result summary:
  - `orig` (`protocols_verif_smart`): **32/32 pass**
  - `reopt` (`protocols_verif_smart_reoptimized`): **0/32 pass**
  - Median cycles:
    - orig: `19,925,106`
    - reopt: `19,584,716`
    - theoretical ceiling: `340,390` cycles (`1.71%`)
  - Average cycles:
    - orig: `19,882,066`
    - reopt: `19,728,384`

## Final decision

- Phase 1 is complete as a **negative optimization result with recovered correctness**:
  - The optimization idea is measured and documented.
  - Production and KAT correctness are restored.
  - Remaining measurable gain is a small theoretical ceiling unless a mathematically valid redesign is introduced.
