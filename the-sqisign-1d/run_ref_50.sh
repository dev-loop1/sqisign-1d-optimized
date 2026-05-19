#!/bin/bash
# Kill any lingering processes that might lock files
sleep 1
rm -rf build_ref_fresh 2>/dev/null || true
sleep 1
mkdir -p build_ref_fresh
cd build_ref_fresh
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_SIGN=ON -DENABLE_TESTS=ON -DENABLE_PARALLEL_SIGNATURE=ON -DCMAKE_C_FLAGS='-DBSD'
make sqisign_bench_verif_kat_lvl1_p248_smart_compressed sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed sqisign_bench_verif_kat_lvl1_p248_parallel_compressed sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed -j4
cd test
echo "=== REF: Compressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 50
echo "=== REF: Uncompressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed.exe 50
echo "=== REF: Compressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_compressed.exe 50
echo "=== REF: Uncompressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed.exe 50
