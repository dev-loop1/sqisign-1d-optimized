#!/bin/bash
export PATH="/c/msys64/ucrt64/bin:/usr/bin"
rm -rf build_opt_clean
mkdir build_opt_clean
cd build_opt_clean
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_SIGN=ON -DENABLE_TESTS=ON -DENABLE_PARALLEL_SIGNATURE=ON -DCMAKE_C_FLAGS='-DBSD' -G "Unix Makefiles"
make sqisign_bench_verif_kat_lvl1_p248_smart_compressed sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed sqisign_bench_verif_kat_lvl1_p248_parallel_compressed sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed -j4
cd test
echo "=== OPT: Compressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 50
echo "=== OPT: Uncompressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed.exe 50
echo "=== OPT: Compressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_compressed.exe 50
echo "=== OPT: Uncompressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed.exe 50
