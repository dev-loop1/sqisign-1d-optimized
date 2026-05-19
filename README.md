# SQISign-1D Verification Optimization — BTP Project

> **Highly-optimized x86_64 assembly and algorithmic improvements for SQISign-1D post-quantum signature verification, achieving a 3.28× speedup (25.4M → 7.7M cycles) over the reference implementation.**

---

# Table of Contents

* [Overview](#overview)
* [What is SQISign?](#what-is-sqisign)
* [Project Structure](#project-structure)
* [Reference vs Optimized Implementation](#reference-vs-optimized-implementation)
* [Project Objectives](#project-objectives)
* [Key Results](#key-results)
* [Optimization Techniques](#optimization-techniques)
* [Repository Structure](#repository-structure)
* [Build Instructions](#build-instructions)
* [Running Benchmarks](#running-benchmarks)
* [QuantumGuard Web Portal](#quantumguard-web-portal)

---

# Overview

This repository contains both the original SQISign-1D reference implementation and our optimized implementation developed as part of a B.Tech Project (BTP) focused on post-quantum cryptographic acceleration.

The optimization work primarily resides inside the `sqisign-1d/` directory, while `sqi-sign-1d-ref/` is preserved as the upstream reference baseline for correctness validation and performance comparison.

This project focuses on optimization of the verification pipeline of **SQISign-1D**, a post-quantum digital signature scheme based on supersingular isogenies.

The work builds upon the official SQISign-1D reference implementation and introduces:

* Hand-written x86_64 assembly optimizations
* Fused finite-field arithmetic routines
* Verification-level algorithmic optimizations
* Benchmarking infrastructure
* Interactive visualization tools through QuantumGuard

The optimized implementation reduces verification cost from:

| Version   | Verification Cost |
| --------- | ----------------- |
| Reference | ~25.4M cycles     |
| Optimized | ~7.7M cycles      |

This results in an overall:

# **3.28× speedup**

while preserving full correctness against Known Answer Tests (KATs).

---

# What is SQISign?

**SQISign** (Short Quaternion and Isogeny Signature) is a post-quantum digital signature scheme whose security relies on the hardness of computing isogenies between supersingular elliptic curves.

It is notable for having one of the smallest cryptographic footprints among post-quantum signature candidates.

| Component  | Size      |
| ---------- | --------- |
| Public Key | 64 bytes  |
| Signature  | 177 bytes |
| Total      | 241 bytes |

The verification process heavily relies on:

* Finite-field arithmetic over 𝔽ₚ²
* Isogeny evaluations
* Montgomery ladder operations
* Quaternion algebra
* Field inversions

Since verification dominates execution cost, it becomes the primary optimization target.

---

# Project Structure

This README is placed at the root of the project repository.

The repository contains two major directories:

```text
.
├── sqi-sign-1d-ref/     # Original upstream reference implementation
├── sqisign-1d/          # Optimized implementation and project work
└── README.md    # Project overview and optimization details
```

## sqi-sign-1d-ref

This directory contains the original reference implementation from the upstream SQISign-1D repository.

It serves as:

* Baseline implementation
* Correctness reference
* Benchmark comparison target

The reference version remains mostly unchanged.

---

## sqisign-1d

This directory contains all optimization work and additional tooling developed during the project.

It includes:

* Optimized finite-field arithmetic
* Custom assembly routines
* Verification pipeline optimizations
* Benchmark scripts
* QuantumGuard web dashboard
* Extended testing infrastructure

This is the primary working directory for the project.

---

# Reference vs Optimized Implementation

## Reference Implementation

The reference implementation primarily uses:

* Fiat-Crypto generated C arithmetic
* Portable field operations
* Standard verification pipeline
* Generic function-call-heavy execution

Advantages:

* Portable
* Easy to verify
* Clean reference behavior

Limitations:

* High verification latency
* Minimal architecture-specific optimization
* Heavy arithmetic overhead

---

## Optimized Implementation

The optimized implementation introduces:

### Assembly-Level Optimizations

* `fp_mul_asm`
* `fp_sqr_asm`
* `fp2_mul_asm`
* `fp2_sqr_asm`

using:

* `MULX`
* `ADCX`
* `ADOX`

for dual carry-chain execution.

### Verification-Level Optimizations

* Batched Montgomery inversion
* Reduced ladder operations
* Precomputed constants
* Reduced memory traffic
* Lower function-call overhead

### Additional Tooling

* Benchmark automation scripts
* Performance comparison utilities
* QuantumGuard visualization dashboard

---

# Project Objectives

1. Replace portable arithmetic with optimized x86_64 assembly.
2. Reduce verification latency of SQISign-1D.
3. Fuse extension-field arithmetic into single optimized routines.
4. Preserve constant-time security guarantees.
5. Validate all optimizations against KAT vectors.
6. Build visualization and benchmarking tools for PQC education.

---

# Key Results

## Performance Summary

| Metric               | Reference     | Optimized    | Improvement |
| -------------------- | ------------- | ------------ | ----------- |
| `fp_mul` latency     | ~95 cycles    | ~25 cycles   | 3.8×        |
| `fp_sqr` latency     | ~85 cycles    | ~22 cycles   | 3.9×        |
| Verification latency | ~25.4M cycles | ~7.7M cycles | 3.28×       |

---

## Optimization Contribution Breakdown

| Optimization            | Savings       |
| ----------------------- | ------------- |
| Fused 𝔽ₚ² Assembly     | −2.70M cycles |
| Short Montgomery Ladder | −2.54M cycles |
| Precomputed Constants   | −0.45M cycles |
| Batched Inversion       | −0.16M cycles |

---

## Correctness

All verification variants pass Known Answer Tests:

* ✅ smart_compressed
* ✅ smart_uncompressed
* ✅ parallel_compressed
* ✅ parallel_uncompressed

---

# Optimization Techniques

# 1. Hand-Written x86_64 Assembly

Custom assembly routines were implemented for critical finite-field arithmetic operations.

Optimized routines:

```text
fp_mul_asm
fp_sqr_asm
fp2_mul_asm
fp2_sqr_asm
```

The implementation uses:

* `MULX`
* `ADCX`
* `ADOX`

These instructions enable dual carry-chain arithmetic and significantly reduce multiplication latency.

Benefits:

* Lower critical path length
* Better instruction-level parallelism
* Reduced register spilling
* Improved throughput

---

# 2. Fused 𝔽ₚ² Arithmetic

Instead of repeatedly calling lower-level field routines, entire extension-field operations are fused into single optimized assembly routines.

Advantages:

* Eliminates repeated function-call overhead
* Improves cache locality
* Reduces stack operations
* Reduces temporary allocations

---

# 3. Batched Montgomery Inversion

The original verification process performs multiple expensive inversions.

Using Montgomery's trick:

```text
3 inversions → 1 inversion + multiplications
```

This substantially reduces overall verification cost.

---

# 4. Constant-Time Security

All assembly routines preserve constant-time behavior.

Security guarantees maintained:

* No data-dependent branches
* No lookup tables
* No variable-time memory access
* Branchless conditional operations

Techniques used:

* `cmov`
* Mask-based arithmetic
* Fixed memory access patterns

---

# Repository Structure

The following structure corresponds to the optimized implementation directory:

```text
sqisign-1d/
│
├── src/
│   ├── gf/                         # Finite-field arithmetic backends
│   │   ├── broadwell/             # Intel Broadwell backend
│   │   ├── generic/               # Generic arithmetic helpers
│   │   ├── mike/                  # Mike Scott portable backend
│   │   └── ref/                   # Reference backend + optimized p248 work
│   │       └── lvl1_p248/
│   │           ├── fp_p248_64.c
│   │           ├── fp2.c
│   │           ├── fp_sqr_folded_asm.S
│   │           ├── fp2_asm.S
│   │           └── test/
│   │
│   ├── protocols/                 # Verification and signing protocols
│   ├── ec/                        # Elliptic-curve operations
│   ├── quaternion/                # Quaternion algebra
│   ├── intbig/                    # Big integer arithmetic
│   ├── id2iso/                    # Ideal-to-isogeny conversion
│   ├── klpt/                      # KLPT implementation
│   ├── precomp/                   # Precomputed constants
│   ├── common/                    # Shared utilities
│   ├── mini-gmp/                  # Embedded GMP subset
│   └── nistapi/                   # NIST API wrappers
│
├── webApp/                        # QuantumGuard dashboard
│   ├── src/                       # React frontend
│   └── server/                    # Express backend
│
├── build/                         # Generated build artifacts
├── apps/                          # Example applications
├── benchmark_optimized.sh
├── benchmark_reference.sh
├── run_opt_50.sh
├── run_ref_50.sh
└── CMakeLists.txt
```

---

# Build Instructions

# Prerequisites

Required tools:

* CMake 3.5+
* GCC or Clang
* GMP 6.1.2+
* OpenMP
* Node.js 18+

---

# Building the Optimized Version

```bash
mkdir -p build_opt
cd build_opt

cmake -DSQISIGN_BUILD_TYPE=ref \
      -DCMAKE_BUILD_TYPE=Release \
      -DENABLE_SIGN=OFF ..

make -j$(nproc)
```

---

# Building the Reference Version

```bash
mkdir -p build_ref
cd build_ref

cmake -DSQISIGN_BUILD_TYPE=ref \
      -DCMAKE_BUILD_TYPE=Release \
      -DENABLE_SIGN=OFF ..

make -j$(nproc)
```

---

# Running Benchmarks

## Optimized Build

```bash
./run_opt_50.sh
```

## Reference Build

```bash
./run_ref_50.sh
```

---

# Manual Benchmarking

```bash
cd build/test

./sqisign_bench_verif_kat_lvl1_p248_smart_compressed 50
./sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed 50
./sqisign_bench_verif_kat_lvl1_p248_parallel_compressed 50
./sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed 50
```

---

# KAT Validation

```bash
cd build/test

./sqisign_test_kat_lvl1_p248_smart_compressed
./sqisign_test_kat_lvl1_p248_smart_uncompressed
./sqisign_test_kat_lvl1_p248_parallel_compressed
./sqisign_test_kat_lvl1_p248_parallel_uncompressed
```

All tests must output:

```text
PASS
```

---

# QuantumGuard Web Portal

QuantumGuard is an interactive benchmarking and visualization dashboard for comparing post-quantum and classical signature schemes.

## Features

* Real-time authentication demos
* Live benchmarking
* Optimization toggles
* Signature tampering simulation
* Scheme comparison charts
* Network latency simulation
* Benchmark export tools

---

## Supported Schemes

| Scheme      | Type          | PQ Safe |
| ----------- | ------------- | ------- |
| SQISign-1D  | Isogeny-based | ✅       |
| ML-DSA      | Lattice-based | ✅       |
| SPHINCS+    | Hash-based    | ✅       |
| ECDSA P-256 | ECC           | ❌       |
| Ed25519     | ECC           | ❌       |

---

# Building QuantumGuard

```bash
cd webApp
npm install
```

Start backend:

```bash
npm run dev:server
```

Start frontend:

```bash
npm run dev
```

Frontend:

```text
http://localhost:5173
```

Backend:

```text
http://localhost:3001
```

---
