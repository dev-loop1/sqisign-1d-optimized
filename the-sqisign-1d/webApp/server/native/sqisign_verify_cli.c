#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#ifdef _WIN32
#include <intrin.h>
#else
#include <x86intrin.h>
#endif

#include "api.h"

static inline uint64_t rdtsc(void) {
    return __rdtsc();
}

void hex2bin(const char *hex, unsigned char *bin, size_t bin_len) {
    for (size_t i = 0; i < bin_len; i++) {
        unsigned int val;
        sscanf(hex + 2 * i, "%02x", &val);
        bin[i] = (unsigned char)val;
    }
}

int main(int argc, char **argv) {
    if (argc < 3) {
        printf("{\"error\": \"Usage: %s <pk_hex> <sm_hex>\"}\n", argv[0]);
        return 1;
    }

    const char *pk_hex = argv[1];
    const char *sm_hex = argv[2];

    size_t pk_len = strlen(pk_hex) / 2;
    size_t sm_len = strlen(sm_hex) / 2;

    unsigned char *pk = malloc(pk_len);
    unsigned char *sm = malloc(sm_len);
    unsigned char *m = malloc(sm_len); 
    size_t mlen = 0;

    hex2bin(pk_hex, pk, pk_len);
    hex2bin(sm_hex, sm, sm_len);

    uint64_t start = rdtsc();
    int ret = crypto_sign_open(m, &mlen, sm, sm_len, pk);
    uint64_t end = rdtsc();

    if (ret == 0) {
        printf("{\"valid\": true, \"cycles\": %llu}\n", (unsigned long long)(end - start));
    } else {
        printf("{\"valid\": false, \"cycles\": %llu}\n", (unsigned long long)(end - start));
    }

    free(pk);
    free(sm);
    free(m);
    return 0;
}
