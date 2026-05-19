#!/bin/bash
rm -rf build_opt_fresh
mkdir build_opt_fresh
cd build_opt_fresh
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_SIGN=ON -DENABLE_TESTS=ON -DENABLE_PARALLEL_SIGNATURE=ON -DCMAKE_C_FLAGS='-DBSD'
make sqisign_bench_verif_kat_lvl1_p248_smart_compressed sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed sqisign_bench_verif_kat_lvl1_p248_parallel_compressed sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed -j4
cd test
echo "=== OPT: Compressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 20
echo "=== OPT: Uncompressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed.exe 20
echo "=== OPT: Compressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_compressed.exe 20
echo "=== OPT: Uncompressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed.exe 20
