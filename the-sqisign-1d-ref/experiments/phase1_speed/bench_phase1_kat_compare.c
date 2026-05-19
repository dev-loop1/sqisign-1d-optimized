/* =============================================================================
 * Phase 1 KAT-driven benchmark
 *
 * Loads real lvl1_p248 smart KAT vectors and times two verifiers on the
 * exact same (pk, sig, msg) tuple:
 *
 *   - protocols_verif_smart (correct, production path)
 *   - protocols_verif_smart_reoptimized (Phase 1 candidate; currently
 *     mathematically incorrect, see verif_reoptimized.c header)
 *
 * Output is a per-tuple table of orig cycles, reopt cycles, and the speedup
 * ceiling -- i.e. the maximum cycles a future, mathematically valid version
 * of the optimization could save. Includes median + average across the KAT.
 *
 * NOTE: the absolute cycle counts are still measured against the asserts-on
 * library build; for a perf-oriented number rebuild lvl1_p248 with NDEBUG.
 * =============================================================================
 */

#include <ctype.h>
#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include <api.h>
#include <bench.h>
#include <encoded_sizes.h>
#include <protocols.h>

#define MAX_MARKER_LEN 64
#define MAX_TUPLES 32
#define WARMUP_RUNS 2
#define MEASURE_RUNS 5

static int find_marker(FILE *infile, const char *marker) {
    char line[MAX_MARKER_LEN];
    int len = (int)strlen(marker);
    if (len > MAX_MARKER_LEN - 1) len = MAX_MARKER_LEN - 1;
    for (int i = 0; i < len; i++) {
        int c = fgetc(infile);
        if (c == EOF) return 0;
        line[i] = (char)c;
    }
    line[len] = '\0';
    while (1) {
        if (!strncmp(line, marker, len)) return 1;
        for (int i = 0; i < len - 1; i++) line[i] = line[i + 1];
        int c = fgetc(infile);
        if (c == EOF) return 0;
        line[len - 1] = (char)c;
        line[len] = '\0';
    }
}

static int read_hex(FILE *infile, unsigned char *A, int length, const char *str) {
    if (length == 0) return 1;
    memset(A, 0, (size_t)length);
    int started = 0;
    if (!find_marker(infile, str)) return 0;
    while (1) {
        int ch = fgetc(infile);
        if (ch == EOF) break;
        if (!isxdigit(ch)) {
            if (!started) {
                if (ch == '\n') break;
                continue;
            }
            break;
        }
        started = 1;
        unsigned char ich;
        if (ch >= '0' && ch <= '9') ich = (unsigned char)(ch - '0');
        else if (ch >= 'A' && ch <= 'F') ich = (unsigned char)(ch - 'A' + 10);
        else ich = (unsigned char)(ch - 'a' + 10);
        for (int i = 0; i < length - 1; i++) {
            A[i] = (unsigned char)((A[i] << 4) | (A[i + 1] >> 4));
        }
        A[length - 1] = (unsigned char)((A[length - 1] << 4) | ich);
    }
    return 1;
}

static uint64_t ticks(void) { return (uint64_t)cpucycles(); }

static int cmp_u64(const void *a, const void *b) {
    uint64_t aa = *(const uint64_t *)a;
    uint64_t bb = *(const uint64_t *)b;
    return (aa > bb) - (aa < bb);
}

int main(void) {
    char fn_rsp[64];
    snprintf(fn_rsp, sizeof(fn_rsp), "../../KAT/PQCsignKAT_%d_%s_smart.rsp",
             CRYPTO_SECRETKEYBYTES, CRYPTO_ALGNAME);
    FILE *fp = fopen(fn_rsp, "r");
    if (!fp) {
        printf("Failed to open KAT file: %s\n", fn_rsp);
        return 1;
    }

    typedef struct {
        unsigned char pk[CRYPTO_PUBLICKEYBYTES];
        unsigned char sm[SMART_SIGNATURE_LEN + 4096];
        size_t smlen;
    } tuple_t;

    tuple_t *tuples = (tuple_t *)calloc(MAX_TUPLES, sizeof(tuple_t));
    if (!tuples) { fclose(fp); return 1; }

    int n_tuples = 0;
    while (n_tuples < MAX_TUPLES) {
        if (!find_marker(fp, "count = ")) break;
        if (!read_hex(fp, tuples[n_tuples].pk, CRYPTO_PUBLICKEYBYTES, "pk = ")) break;
        if (!find_marker(fp, "smlen = ") || fscanf(fp, "%zu", &tuples[n_tuples].smlen) != 1) break;
        if (tuples[n_tuples].smlen > sizeof(tuples[n_tuples].sm)) break;
        if (!read_hex(fp, tuples[n_tuples].sm, (int)tuples[n_tuples].smlen, "sm = ")) break;
        n_tuples++;
    }
    fclose(fp);

    if (n_tuples == 0) {
        printf("No KAT tuples parsed from %s\n", fn_rsp);
        free(tuples);
        return 1;
    }

    printf("Phase 1 KAT-driven verifier comparison (%s)\n", CRYPTO_ALGNAME);
    printf("KAT file: %s, tuples loaded: %d\n", fn_rsp, n_tuples);
    printf("Per-tuple: orig=protocols_verif_smart, reopt=protocols_verif_smart_reoptimized\n");
    printf("         | orig (cyc) | reopt (cyc) | ceiling (cyc) | ceiling%% | orig | reopt\n");
    printf("---------+------------+-------------+---------------+----------+------+------\n");

    uint64_t *orig_cycles = (uint64_t *)calloc(n_tuples, sizeof(uint64_t));
    uint64_t *reopt_cycles = (uint64_t *)calloc(n_tuples, sizeof(uint64_t));
    int orig_pass_total = 0, reopt_pass_total = 0;

    for (int i = 0; i < n_tuples; i++) {
        public_key_smart_t pk = {0};
        signature_t sig;
        signature_init(&sig);
        public_key_decode_smart(&pk, tuples[i].pk);
        signature_decode_smart(&sig, tuples[i].sm);
        const unsigned char *msg = tuples[i].sm + SMART_SIGNATURE_LEN;
        const size_t mlen = tuples[i].smlen - SMART_SIGNATURE_LEN;

        for (int w = 0; w < WARMUP_RUNS; w++) {
            (void)protocols_verif_smart(&sig, &pk, msg, mlen);
            (void)protocols_verif_smart_reoptimized(&sig, &pk, msg, mlen);
        }

        uint64_t best_orig = (uint64_t)-1, best_reopt = (uint64_t)-1;
        int orig_pass = 0, reopt_pass = 0;
        for (int r = 0; r < MEASURE_RUNS; r++) {
            uint64_t t0 = ticks();
            int o = protocols_verif_smart(&sig, &pk, msg, mlen);
            uint64_t t1 = ticks();
            uint64_t t2 = ticks();
            int e = protocols_verif_smart_reoptimized(&sig, &pk, msg, mlen);
            uint64_t t3 = ticks();
            uint64_t do_ = t1 - t0;
            uint64_t de_ = t3 - t2;
            if (do_ < best_orig) best_orig = do_;
            if (de_ < best_reopt) best_reopt = de_;
            orig_pass = o;
            reopt_pass = e;
        }
        orig_cycles[i] = best_orig;
        reopt_cycles[i] = best_reopt;
        if (orig_pass) orig_pass_total++;
        if (reopt_pass) reopt_pass_total++;

        uint64_t ceiling = (best_orig > best_reopt) ? best_orig - best_reopt : 0;
        double pct = best_orig > 0 ? 100.0 * (double)ceiling / (double)best_orig : 0.0;
        printf(" %5d   | %10" PRIu64 " | %11" PRIu64 " | %13" PRIu64 " | %7.2f%% | %s | %s\n",
               i, best_orig, best_reopt, ceiling, pct,
               orig_pass ? "PASS" : "FAIL",
               reopt_pass ? "pass" : "fail");

        signature_finalize(&sig);
    }

    qsort(orig_cycles, (size_t)n_tuples, sizeof(uint64_t), cmp_u64);
    qsort(reopt_cycles, (size_t)n_tuples, sizeof(uint64_t), cmp_u64);
    uint64_t med_orig = orig_cycles[n_tuples / 2];
    uint64_t med_reopt = reopt_cycles[n_tuples / 2];
    uint64_t sum_orig = 0, sum_reopt = 0;
    for (int i = 0; i < n_tuples; i++) { sum_orig += orig_cycles[i]; sum_reopt += reopt_cycles[i]; }
    uint64_t avg_orig = sum_orig / (uint64_t)n_tuples;
    uint64_t avg_reopt = sum_reopt / (uint64_t)n_tuples;
    uint64_t med_ceil = (med_orig > med_reopt) ? med_orig - med_reopt : 0;
    double med_pct = med_orig > 0 ? 100.0 * (double)med_ceil / (double)med_orig : 0.0;

    printf("\nSummary across %d tuples:\n", n_tuples);
    printf("  median  : orig=%" PRIu64 ", reopt=%" PRIu64 ", ceiling=%" PRIu64 " (%.2f%%)\n",
           med_orig, med_reopt, med_ceil, med_pct);
    printf("  average : orig=%" PRIu64 ", reopt=%" PRIu64 "\n", avg_orig, avg_reopt);
    printf("  correct : orig %d/%d pass, reopt %d/%d pass\n",
           orig_pass_total, n_tuples, reopt_pass_total, n_tuples);
    if (reopt_pass_total != n_tuples) {
        printf("  reopt has KAT failures -- see verif_reoptimized.c header for why.\n");
        printf("  Reported speedups represent the theoretical ceiling for a future\n");
        printf("  mathematically valid optimization, not currently usable savings.\n");
    }

    free(orig_cycles);
    free(reopt_cycles);
    free(tuples);
    return 0;
}
