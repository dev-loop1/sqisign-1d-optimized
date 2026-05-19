cmake -B build -G "Unix Makefiles" -DCMAKE_C_COMPILER=gcc -DCMAKE_BUILD_TYPE=Release -DCMAKE_DEPENDS_USE_COMPILER=FALSE -DCMAKE_C_FLAGS="-DBSD"
cmake --build build --target sqisign_bench_verif_kat_lvl1_p248_smart_compressed
C:\msys64\usr\bin\bash.exe -c "cd build/test && ./sqisign_bench_verif_kat_lvl1_p248_smart_compressed.exe 100"
