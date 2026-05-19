#!/bin/bash
cd build_opt_fresh/test
echo "=== OPT: Compressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 50
echo "=== OPT: Uncompressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed.exe 50
echo "=== OPT: Compressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_compressed.exe 50
echo "=== OPT: Uncompressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed.exe 50
