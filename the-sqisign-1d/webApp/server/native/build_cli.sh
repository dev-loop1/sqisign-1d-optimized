#!/usr/bin/env bash
# build_sqisign_cli_standalone.sh
# Standalone build of sqisign_cli using the exact flags from the working
# sqisign_test_scheme_lvl1 link.txt + adding the p248 protocols for smart verify

set -e

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
BUILD="$ROOT/build"
SRC="$ROOT/src"
CLI_SRC="$ROOT/webApp/server/native"
OUT="$BUILD/test/sqisign_cli.exe"

echo "=== Building sqisign_cli (standalone GCC) ==="
echo "Root: $ROOT"

# Compile the two source files to object files
GCC_FLAGS="-DBSD -O3 -std=c99 -DNDEBUG -DENABLE_SIGN -Wno-error=strict-prototypes \
  -fvisibility=hidden -funroll-loops -Wno-error=implicit-function-declaration \
  -Wno-error=attributes"

GCC_INCLUDES="-I$SRC/common -I$ROOT/include -I$SRC/nistapi/lvl1"

echo "Compiling sqisign_cli.c..."
/usr/bin/gcc.exe $GCC_FLAGS $GCC_INCLUDES -c \
  "$CLI_SRC/sqisign_cli.c" -o "$BUILD/test/sqisign_cli.o"

echo "Compiling nistapi/lvl1/api.c..."
/usr/bin/gcc.exe $GCC_FLAGS $GCC_INCLUDES -c \
  "$SRC/nistapi/lvl1/api.c" -o "$BUILD/test/sqisign_nistapi_lvl1.o"

echo "Linking sqisign_cli.exe..."
/usr/bin/gcc.exe -DBSD -O3 -DNDEBUG -Wl,--enable-auto-import -O3 \
  "$BUILD/test/sqisign_cli.o" \
  "$BUILD/test/sqisign_nistapi_lvl1.o" \
  -o "$OUT" \
  -Wl,--out-implib,"$BUILD/test/libsqisign_cli.dll.a" \
  -Wl,--major-image-version,0,--minor-image-version,0 \
  "$BUILD/src/libsqisign_lvl1.a" \
  "$BUILD/src/protocols/ref/lvl1/libsqisign_protocols_lvl1.a" \
  "$BUILD/src/id2iso/ref/lvl1/libsqisign_id2iso_lvl1.a" \
  "$BUILD/src/klpt/ref/lvl1/libsqisign_klpt_lvl1.a" \
  "$BUILD/src/quaternion/ref/generic/libsqisign_quaternion_generic.a" \
  "$BUILD/src/intbig/ref/generic/libsqisign_intbig_generic.a" \
  "$BUILD/src/gf/ref/lvl1/libsqisign_gf_lvl1.a" \
  "$BUILD/src/ec/ref/lvl1/libsqisign_ec_lvl1.a" \
  "$BUILD/src/precomp/ref/lvl1/libsqisign_precomp_lvl1.a" \
  /usr/lib/libgmp.dll.a \
  "$BUILD/src/common/generic/libsqisign_common_sys.a"

echo "=== Done: $OUT ==="
