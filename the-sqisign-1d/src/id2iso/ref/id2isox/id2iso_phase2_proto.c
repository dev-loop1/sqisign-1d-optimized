#include <id2iso.h>
#include <string.h>

#if defined(ENABLE_SIGN)
static inline uint32_t popcount_u64(uint64_t x) {
#if defined(__GNUC__) || defined(__clang__)
    return (uint32_t)__builtin_popcountll((unsigned long long)x);
#else
    /* Portable fallback */
    uint32_t c = 0;
    while (x) {
        x &= (x - 1);
        c++;
    }
    return c;
#endif
}

int id2iso_ideal_to_isogeny_two_long_power_of_2_phase2_proto(
    id2iso_compressed_long_two_isog_t *isog_zip,
    ec_curve_t *domain,
    ec_basis_t *basis_minus,
    ec_basis_t *basis_plus,
    ec_point_t *kernel_dual,
    const quat_alg_elem_t *gen_input,
    const int length,
    const quat_left_ideal_t *lideal_start_small,
    const quat_left_ideal_t *lideal_start_two,
    const quat_alg_elem_t *gen_two,
    const quat_alg_t *Bpoo,
    id2iso_phase2_proto_stats_t *stats)
{
    int ok = id2iso_ideal_to_isogeny_two_long_power_of_2(
        isog_zip,
        domain,
        basis_minus,
        basis_plus,
        kernel_dual,
        gen_input,
        length,
        lideal_start_small,
        lideal_start_two,
        gen_two,
        Bpoo);

    if (!stats) {
        return ok;
    }

    memset(stats, 0, sizeof(*stats));
    if (!ok || isog_zip->length == 0) {
        return ok;
    }

    /* Prototype 2D telemetry:
     * - paired_steps: how many 2-step chunks a future 2D kernel could absorb
     * - odd_tail: whether a scalar tail step remains
     * - lsb_transition_cnt / lsb_popcount_sum: tiny bit-level shape metrics
     *   for future tuning of paired processing heuristics.
     */
    stats->paired_steps = (uint32_t)(isog_zip->length / 2);
    stats->odd_tail = (uint32_t)(isog_zip->length & 1);

    uint64_t prev_lsb = (uint64_t)(isog_zip->zip_chain[0][0] & 1);
    for (unsigned i = 0; i < isog_zip->length; i++) {
        uint64_t limb0 = isog_zip->zip_chain[i][0];
        uint64_t cur_lsb = limb0 & 1;
        stats->lsb_popcount_sum += popcount_u64(limb0 & 1);
        if (i > 0 && cur_lsb != prev_lsb) {
            stats->lsb_transition_cnt++;
        }
        prev_lsb = cur_lsb;
    }

    return ok;
}
#endif
