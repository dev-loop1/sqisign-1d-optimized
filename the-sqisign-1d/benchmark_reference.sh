#!/bin/bash
# Script to run REFERENCE (Unoptimized) benchmarks
# This script temporarily modifies source files to disable optimizations,
# builds the reference version, and then restores the files.

set -e

# Files to modify
GF_CMAKE="src/gf/ref/lvl1_p248/CMakeLists.txt"
PROTO_CMAKE="src/protocols/ref/lvl1_p248/CMakeLists.txt"
SQISIGN_C="src/sqisign.c"
FP2_C="src/gf/ref/gfx/fp2.c"

# Backups
echo "Backing up optimized files..."
cp "$GF_CMAKE" "${GF_CMAKE}.bak"
cp "$PROTO_CMAKE" "${PROTO_CMAKE}.bak"
cp "$SQISIGN_C" "${SQISIGN_C}.bak"
cp "$FP2_C" "${FP2_C}.bak"

# Restore function
cleanup() {
    echo "Restoring optimized files from backups..."
    [ -f "${GF_CMAKE}.bak" ] && mv "${GF_CMAKE}.bak" "$GF_CMAKE"
    [ -f "${PROTO_CMAKE}.bak" ] && mv "${PROTO_CMAKE}.bak" "$PROTO_CMAKE"
    [ -f "${SQISIGN_C}.bak" ] && mv "${SQISIGN_C}.bak" "$SQISIGN_C"
    [ -f "${FP2_C}.bak" ] && mv "${FP2_C}.bak" "$FP2_C"
}

# Ensure cleanup on exit or error
trap cleanup EXIT ERR INT TERM

echo "Applying reference patches..."

# 1. gf CMakeLists: Remove REOPTIMIZED and ASM
sed -i 's/fp_p248_64_REOPTIMIZED.c/fp_p248_64.c/g' "$GF_CMAKE"
sed -i 's/fp2_asm.S//g' "$GF_CMAKE"
sed -i 's/fp_sqr_folded_asm.S//g' "$GF_CMAKE"

# 2. protocols CMakeLists: Remove verif_reoptimized.c
sed -i '/verif_reoptimized.c/d' "$PROTO_CMAKE"

# 3. sqisign.c: Call protocols_verif_smart
sed -i 's/protocols_verif_smart_reoptimized/protocols_verif_smart/g' "$SQISIGN_C"

# 4. fp2.c: Enable C fallbacks (#if 0 -> #if 1)
# Be specific to avoid breaking other #if 0 blocks
sed -i '/#if 0/,/void fp2_mul/s/#if 0/#if 1/' "$FP2_C"

echo "Building reference binaries in build_ref..."
mkdir -p build_ref
cd build_ref
cmake .. -DCMAKE_BUILD_TYPE=Release -DENABLE_SIGN=ON -DENABLE_TESTS=ON -DENABLE_PARALLEL_SIGNATURE=ON -DCMAKE_C_FLAGS='-DBSD'
make sqisign_bench_verif_kat_lvl1_p248_smart_compressed sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed sqisign_bench_verif_kat_lvl1_p248_parallel_compressed sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed -j4

echo "Running reference benchmarks..."
cd test
echo "=== REF: Compressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 50
echo "=== REF: Uncompressed Sequential ==="
./sqisign_bench_verif_kat_lvl1_p248_smart_uncompressed.exe 50
echo "=== REF: Compressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_compressed.exe 50
echo "=== REF: Uncompressed Parallel ==="
./sqisign_bench_verif_kat_lvl1_p248_parallel_uncompressed.exe 50

echo ""
echo "Reference Benchmarks Complete."
# cleanup() will run automatically via trap
