// SPDX-License-Identifier: Apache-2.0
//
// sqisign_cli.c — Command-line interface for the QuantumGuard web app
// Links against the optimized sqisign_lvl1_p248 library (with Fp2 ASM)
//
// Commands:
//   sqisign_cli keygen
//   sqisign_cli sign   <sk_hex> <msg_hex>
//   sqisign_cli verify <pk_hex> <sm_hex>
//
// Output: JSON to stdout, errors to stderr
//

#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>
#include <rng.h>
#include <api.h>
#include <sig.h>

// ── RDTSC cycle counter ──────────────────────────────────────────────
#if defined(_WIN32) || defined(__MINGW32__) || defined(__MINGW64__)
#include <intrin.h>
static inline int64_t cpucycles(void) {
    return (int64_t)__rdtsc();
}
#else
static inline int64_t cpucycles(void) {
    unsigned int hi, lo;
    __asm__ volatile("rdtsc" : "=a"(lo), "=d"(hi));
    return ((int64_t)lo) | (((int64_t)hi) << 32);
}
#endif

// ── Hex helpers ──────────────────────────────────────────────────────
static void bytes_to_hex(const unsigned char *b, size_t len, char *out) {
    for (size_t i = 0; i < len; i++)
        sprintf(out + 2 * i, "%02x", b[i]);
    out[2 * len] = '\0';
}

static int hex_to_bytes(const char *hex, unsigned char *out, size_t expected_len) {
    size_t hex_len = strlen(hex);
    if (hex_len != expected_len * 2) return -1;
    for (size_t i = 0; i < expected_len; i++) {
        unsigned int byte;
        if (sscanf(hex + 2 * i, "%02x", &byte) != 1) return -1;
        out[i] = (unsigned char)byte;
    }
    return 0;
}

// ── keygen ────────────────────────────────────────────────────────────
static int cmd_keygen(void) {
    unsigned char *pk = calloc(CRYPTO_PUBLICKEYBYTES, 1);
    unsigned char *sk = calloc(CRYPTO_SECRETKEYBYTES, 1);

    // Seed RNG
    unsigned char seed[48] = {0};
    randombytes_init(seed, NULL, 256);

    int ret = crypto_sign_keypair(pk, sk);
    if (ret != 0) {
        fprintf(stderr, "{\"error\": \"keygen failed: %d\"}\n", ret);
        free(pk); free(sk);
        return 1;
    }

    char *pk_hex = calloc(CRYPTO_PUBLICKEYBYTES * 2 + 1, 1);
    char *sk_hex = calloc(CRYPTO_SECRETKEYBYTES * 2 + 1, 1);
    bytes_to_hex(pk, CRYPTO_PUBLICKEYBYTES, pk_hex);
    bytes_to_hex(sk, CRYPTO_SECRETKEYBYTES, sk_hex);

    printf("{\"publicKey\":\"%s\",\"secretKey\":\"%s\",\"pkBytes\":%d,\"skBytes\":%d,\"algo\":\"%s\"}\n",
           pk_hex, sk_hex, CRYPTO_PUBLICKEYBYTES, CRYPTO_SECRETKEYBYTES, CRYPTO_ALGNAME);

    free(pk); free(sk); free(pk_hex); free(sk_hex);
    return 0;
}

// ── sign ──────────────────────────────────────────────────────────────
static int cmd_sign(const char *sk_hex, const char *msg_hex) {
    size_t msg_len = strlen(msg_hex) / 2;

    unsigned char *sk  = calloc(CRYPTO_SECRETKEYBYTES, 1);
    unsigned char *msg = calloc(msg_len + 1, 1);
    // sm = sig + msg, max CRYPTO_BYTES + msg_len
    size_t sm_max = CRYPTO_BYTES + msg_len + 64;
    unsigned char *sm  = calloc(sm_max, 1);
    size_t smlen = 0;

    if (hex_to_bytes(sk_hex, sk, CRYPTO_SECRETKEYBYTES) != 0) {
        fprintf(stderr, "{\"error\": \"invalid sk_hex length (expected %d bytes = %d hex chars)\"}\n",
                CRYPTO_SECRETKEYBYTES, CRYPTO_SECRETKEYBYTES * 2);
        free(sk); free(msg); free(sm);
        return 1;
    }
    if (hex_to_bytes(msg_hex, msg, msg_len) != 0) {
        fprintf(stderr, "{\"error\": \"invalid msg_hex\"}\n");
        free(sk); free(msg); free(sm);
        return 1;
    }

    int ret = crypto_sign(sm, &smlen, msg, msg_len, sk);
    if (ret != 0) {
        fprintf(stderr, "{\"error\": \"sign failed: %d\"}\n", ret);
        free(sk); free(msg); free(sm);
        return 1;
    }

    // Extract just the signature (first smlen - msg_len bytes)
    size_t sig_len = smlen - msg_len;
    char *sm_hex  = calloc(smlen * 2 + 1, 1);
    char *sig_hex = calloc(sig_len * 2 + 1, 1);
    bytes_to_hex(sm, smlen, sm_hex);
    bytes_to_hex(sm, sig_len, sig_hex);

    printf("{\"signedMessage\":\"%s\",\"signature\":\"%s\",\"smlen\":%zu,\"sigBytes\":%zu}\n",
           sm_hex, sig_hex, smlen, sig_len);

    free(sk); free(msg); free(sm); free(sm_hex); free(sig_hex);
    return 0;
}

// ── verify ────────────────────────────────────────────────────────────
static int cmd_verify(const char *pk_hex, const char *sm_hex) {
    size_t smlen = strlen(sm_hex) / 2;

    unsigned char *pk = calloc(CRYPTO_PUBLICKEYBYTES, 1);
    unsigned char *sm = calloc(smlen, 1);
    unsigned char *m  = calloc(smlen, 1);
    size_t mlen = 0;

    if (hex_to_bytes(pk_hex, pk, CRYPTO_PUBLICKEYBYTES) != 0) {
        fprintf(stderr, "{\"error\": \"invalid pk_hex\"}\n");
        free(pk); free(sm); free(m);
        return 1;
    }
    if (hex_to_bytes(sm_hex, sm, smlen) != 0) {
        fprintf(stderr, "{\"error\": \"invalid sm_hex\"}\n");
        free(pk); free(sm); free(m);
        return 1;
    }

    // Timed verification
    int64_t c1 = cpucycles();
    int ret = crypto_sign_open(m, &mlen, sm, smlen, pk);
    int64_t c2 = cpucycles();
    int64_t cycles = c2 - c1;

    const char *valid_str = (ret == 0) ? "true" : "false";
    printf("{\"valid\":%s,\"cycles\":%" PRId64 ",\"algo\":\"%s\"}\n",
           valid_str, cycles, CRYPTO_ALGNAME);

    free(pk); free(sm); free(m);
    return 0;
}

// ── main ─────────────────────────────────────────────────────────────
int main(int argc, char *argv[]) {
    if (argc < 2) {
        fprintf(stderr, "{\"error\": \"usage: sqisign_cli <keygen|sign|verify> [args]\"}\n");
        return 1;
    }

    if (strcmp(argv[1], "keygen") == 0) {
        return cmd_keygen();
    } else if (strcmp(argv[1], "sign") == 0) {
        if (argc < 4) {
            fprintf(stderr, "{\"error\": \"sign requires <sk_hex> <msg_hex>\"}\n");
            return 1;
        }
        return cmd_sign(argv[2], argv[3]);
    } else if (strcmp(argv[1], "verify") == 0) {
        if (argc < 4) {
            fprintf(stderr, "{\"error\": \"verify requires <pk_hex> <sm_hex>\"}\n");
            return 1;
        }
        return cmd_verify(argv[2], argv[3]);
    } else {
        fprintf(stderr, "{\"error\": \"unknown command: %s\"}\n", argv[1]);
        return 1;
    }
}
