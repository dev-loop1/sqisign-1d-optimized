/* =============================================================================
 * Phase 1 speed sanity benchmark (no KAT dependency)
 *
 * Generates one (sk, pk_full, sig) tuple in process, derives a smart pk via
 * ec_mont_root, and times protocols_verif_smart vs
 * protocols_verif_smart_reoptimized on that tuple. This is the same kind of
 * comparison test_full_verif_reoptimized() does inside the protocol unit
 * test, but isolated so we don't perturb the upstream test harness.
 *
 * Intended target: lvl1_p248 build (POWER_OF_3 == 0). For POWER_OF_3 > 0
 * variants the smart verifier is incompatible with full-protocol signatures
 * and cycles reported here are not meaningful.
 * =============================================================================
 */

#include <inttypes.h>
#include <stdbool.h>
#include <stdio.h>
#include <string.h>

#include <bench.h>
#include <ec.h>
#include <ec_params.h>
#include <protocols.h>
#include <rng.h>

void ec_mont_root(ec_point_t *P2, const ec_curve_t *curve);

static uint64_t ticks(void) { return (uint64_t)cpucycles(); }

int main(void) {
    const unsigned char msg[] = "phase1_speed_bench";
    const size_t mlen = sizeof(msg) - 1;
    const int rounds = 20;
    int setup_ok = 0;
    int orig_pass = 0, reopt_pass = 0;
    uint64_t total_orig = 0, total_reopt = 0;
    uint64_t best_orig = (uint64_t)-1, best_reopt = (uint64_t)-1;

    randombytes_init((unsigned char *)"some", (unsigned char *)"string", 128);

#if POWER_OF_3 != 0
    printf("This binary was built for a variant with POWER_OF_3 > 0.\n");
    printf("The smart-verifier path is not designed for that variant; the cycle\n");
    printf("numbers below would not represent the Phase 1 measurement target.\n");
#endif

    public_key_t pk_full = {0};
    public_key_smart_t pk_smart = {0};
    secret_key_t sk;
    signature_t sig;
    secret_key_init(&sk);
    signature_init(&sig);

    if (!protocols_keygen(&pk_full, &sk)) {
        printf("keygen failed\n");
        signature_finalize(&sig);
        secret_key_finalize(&sk);
        return 1;
    }
    if (!protocols_sign(&sig, &pk_full, &sk, msg, mlen)) {
        printf("sign failed\n");
        signature_finalize(&sig);
        secret_key_finalize(&sk);
        return 1;
    }

    ec_mont_root(&pk_smart.Pa, &pk_full.E);

    /* Warmup */
    for (int i = 0; i < 2; i++) {
        (void)protocols_verif_smart(&sig, &pk_smart, msg, mlen);
        (void)protocols_verif_smart_reoptimized(&sig, &pk_smart, msg, mlen);
    }

    setup_ok = 1;
    for (int i = 0; i < rounds; i++) {
        uint64_t t0 = ticks();
        int o = protocols_verif_smart(&sig, &pk_smart, msg, mlen);
        uint64_t t1 = ticks();

        uint64_t t2 = ticks();
        int e = protocols_verif_smart_reoptimized(&sig, &pk_smart, msg, mlen);
        uint64_t t3 = ticks();

        uint64_t d_o = t1 - t0;
        uint64_t d_e = t3 - t2;
        total_orig += d_o;
        total_reopt += d_e;
        if (d_o < best_orig) best_orig = d_o;
        if (d_e < best_reopt) best_reopt = d_e;
        if (o) orig_pass++;
        if (e) reopt_pass++;
    }

    signature_finalize(&sig);
    secret_key_finalize(&sk);

    printf("\nPhase 1 in-process speed benchmark\n");
    printf("rounds: %d, setup_ok: %d\n", rounds, setup_ok);

    const uint64_t avg_orig = total_orig / (uint64_t)rounds;
    const uint64_t avg_reopt = total_reopt / (uint64_t)rounds;
    printf("orig  (verif_smart)             : best=%" PRIu64 ", avg=%" PRIu64 ", pass=%d/%d\n",
           best_orig, avg_orig, orig_pass, rounds);
    printf("reopt (verif_smart_reoptimized) : best=%" PRIu64 ", avg=%" PRIu64 ", pass=%d/%d\n",
           best_reopt, avg_reopt, reopt_pass, rounds);

    if (best_orig > best_reopt) {
        const uint64_t saved = best_orig - best_reopt;
        const double pct = 100.0 * (double)saved / (double)best_orig;
        printf("ceiling speedup (best-of)       : %" PRIu64 " cycles (%.2f%%)\n", saved, pct);
    } else {
        printf("ceiling speedup (best-of)       : 0 cycles (reopt was not faster on best run)\n");
    }

    if (reopt_pass < rounds) {
        printf("\nNote: reopt path failed verification %d/%d times. This is expected:\n",
               rounds - reopt_pass, rounds);
        printf("the Phase 1 reoptimization (skip ec_curve_normalize) breaks correctness\n");
        printf("because hash_to_challenge_smart is curve-representation-dependent.\n");
        printf("Reported cycles are an upper bound on what a correct rework could save.\n");
    }
    return 0;
}
