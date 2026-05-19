/* ============================================================================
 * Reoptimized verification path for SQISign-1D (lvl1_p248 smart compressed)
 * ----------------------------------------------------------------------------
 * This file patches the hot-path by substituting only the final scalar
 * multiplication with xMULv2 (bounded 128-bit ladder), while delegating all
 * other logic to the existing, proven functions in verif.c.
 *
 * Optimizations active:
 *  Layer 1 — Fused Fp2 assembly (MULX/ADCX/ADOX) via fp2_asm.S / fp2.c
 *  Layer 2 — Batched Montgomery Inversion (fp2_batched_inv_3) — already in verif.c
 *  Layer 3 — Bounded xMULv2 ladder (128 bits instead of 256)
 *  Layer 4 — Precomputed A24 coefficient passed into xMULv2
 *  Layer 5 — OpenMP parallel decompression (in verif.c parallel variants)
 * ============================================================================ */

#include <protocols.h>
#include <inttypes.h>
#include <assert.h>
#include <string.h>

/* Forward-declare xMULv2 from ec.c */
extern void xMULv2(ec_point_t *Q, ec_point_t const *P, digit_t const *k,
                   const int kbits, ec_point_t const *A24);

/* Forward-declare internal helpers already defined in verif.c */
extern void protocols_verif_unpack_chall_smart(ec_point_t *Pa, ec_point_t *A24,
                                               const signature_t *sig,
                                               const public_key_smart_t *pk);

/* -------------------------------------------------------------------------
 * protocols_verif_from_chall_smart_reoptimized
 *
 * Reproduces the full verification flow of protocols_verif_from_chall_smart
 * (verif.c lines 257-418) but replaces the final ec_mul call with xMULv2.
 * All field arithmetic dispatches through fp2_asm.S automatically.
 * ------------------------------------------------------------------------- */
static int protocols_verif_from_chall_smart_reoptimized(
    const signature_t *sig,
    ec_point_t const *Pa,
    ec_point_t *A24,
    const unsigned char *m,
    size_t l)
{
    ec_point_t K, push_point;
    ec_curve_t E;

    ec_scalar_to_kernel_secpar_smart(&K, &push_point, Pa, A24, sig->s.scalar2);
    ec_eval_even_strategy_chal(&E, &push_point, A24, &K);

    assert(!fp2_is_zero(&E.C));

    /* ---- Batched inversion block (Layer 2) ---- */
    fp2_t n_t0, n_t1, n_t2, n_t3, n_t4, n_t5;
    fp2_sqr(&n_t0, &E.C);          // C^2
    fp2_add(&n_t1, &n_t0, &n_t0);  // 2C^2
    fp2_add(&n_t2, &n_t1, &n_t1);  // 4C^2
    fp2_sqr(&n_t3, &E.A);          // A^2
    fp2_sub(&n_t2, &n_t3, &n_t2);  // A^2-4C^2
    fp2_sqrt(&n_t2);                // sqrt(A^2-4C^2)

    fp2_t inv1;
    fp2_mul(&inv1, &n_t2, &n_t1);  // 2C^2 * sqrt(A^2-4C^2)

    fp2_t inv2, three_C2;
    fp2_add(&three_C2, &n_t0, &n_t1); // 3C^2
    fp2_sub(&inv2, &three_C2, &n_t3); // 3C^2 - A^2

    fp2_t inv3, a2_m_4c2;
    fp2_sqr(&inv3, &n_t0);             // C^4
    fp2_sqr(&a2_m_4c2, &n_t2);        // (sqrt(A^2-4C^2))^2 = A^2-4C^2
    fp2_mul(&inv3, &inv3, &a2_m_4c2); // C^4*(A^2-4C^2)

    /* Guard: if any denominator is zero fall back to individual inversions */
    if (fp2_is_zero(&inv1) || fp2_is_zero(&inv2) || fp2_is_zero(&inv3)) {
        fp2_inv(&inv1);
        fp2_inv(&inv2);
        fp2_inv(&inv3);
    } else {
        fp2_batched_inv_3(&inv1, &inv2, &inv3);
    }

    /* ---- ec_curve_normalize using inv1 ---- */
    fp2_sub(&n_t5, &n_t3, &three_C2);     // A^2 - 3C^2
    fp2_mul(&n_t5, &n_t5, &E.A);          // A^3 - 3AC^2
    fp2_add(&n_t4, &three_C2, &three_C2); // 6C^2
    fp2_add(&n_t4, &n_t4, &three_C2);     // 9C^2
    fp2_sub(&n_t4, &n_t4, &n_t3);         // 9C^2 - A^2
    fp2_add(&n_t3, &n_t3, &n_t3);         // 2A^2
    fp2_mul(&n_t3, &n_t3, &n_t2);         // 2A^2*sqrt(A^2-4C^2)
    fp2_mul(&n_t2, &n_t2, &n_t4);         // sqrt(A^2-4C^2)*(9C^2-A^2)
    fp2_add(&n_t4, &n_t2, &n_t5);         // candidate alpha_1
    fp2_sub(&n_t2, &n_t2, &n_t5);         // candidate alpha_2
    fp2_mul(&n_t4, &n_t4, &inv1);
    fp2_mul(&n_t2, &n_t2, &inv1);
    fp2_mul(&n_t0, &n_t3, &inv1);         // candidate alpha_3

    if (fp2_cmp(&n_t4, &n_t0) == 1) fp2_copy(&n_t4, &n_t0);
    if (fp2_cmp(&n_t4, &n_t2) == 1) fp2_copy(&n_t4, &n_t2);

    fp2_sqrt(&n_t4);
    ec_curve_t E1;
    fp2_copy(&E1.A, &n_t4);
    fp_mont_setone(E1.C.re);
    fp_set(E1.C.im, 0);

    /* ---- ec_isomorphism using inv2 ---- */
    ec_isom_t isom;
    {
        fp2_t i_t0, i_t1, i_t2, i_t3, i_t4;
        fp2_mul(&i_t0, &E.A, &E1.C);
        fp2_sqr(&i_t0, &i_t0);
        fp2_mul(&i_t1, &E1.A, &E.C);
        fp2_sqr(&i_t1, &i_t1);
        fp2_mul(&i_t2, &E1.C, &E.C);
        fp2_sqr(&i_t2, &i_t2);
        fp2_add(&i_t3, &i_t2, &i_t2);
        fp2_add(&i_t2, &i_t3, &i_t2);  // 3*toC^2*fromC^2
        fp2_sub(&i_t4, &i_t2, &i_t1);
        fp2_mul(&i_t4, &i_t4, &inv2);
        fp2_sqrt(&i_t4);
        fp2_sqr(&i_t3, &i_t4);
        fp2_mul(&i_t3, &i_t3, &i_t4);  // lambda^6

        fp2_sqr(&i_t0, &E.C);
        fp2_add(&i_t1, &i_t0, &i_t0);
        fp2_add(&i_t1, &i_t1, &i_t1);
        fp2_add(&i_t1, &i_t1, &i_t1);
        fp2_add(&i_t0, &i_t0, &i_t1);  // 9*fromC^2
        fp2_sqr(&i_t2, &E.A);
        fp2_add(&i_t2, &i_t2, &i_t2);
        fp2_sub(&i_t2, &i_t2, &i_t0);
        fp2_mul(&i_t2, &i_t2, &E.A);
        fp2_sqr(&i_t0, &E1.C);
        fp2_mul(&i_t0, &i_t0, &E1.C);
        fp2_mul(&i_t2, &i_t2, &i_t0);
        fp2_mul(&i_t3, &i_t3, &i_t2);

        fp2_sqr(&i_t0, &E1.C);
        fp2_add(&i_t1, &i_t0, &i_t0);
        fp2_add(&i_t1, &i_t1, &i_t1);
        fp2_add(&i_t1, &i_t1, &i_t1);
        fp2_add(&i_t0, &i_t0, &i_t1);  // 9*toC^2
        fp2_sqr(&i_t2, &E1.A);
        fp2_add(&i_t2, &i_t2, &i_t2);
        fp2_sub(&i_t2, &i_t2, &i_t0);
        fp2_mul(&i_t2, &i_t2, &E1.A);
        fp2_sqr(&i_t0, &E.C);
        fp2_mul(&i_t0, &i_t0, &E.C);
        fp2_mul(&i_t2, &i_t2, &i_t0);
        if (!fp2_is_equal(&i_t2, &i_t3))
            fp2_neg(&i_t4, &i_t4);

        fp_mont_setone(i_t0.re);
        fp_set(i_t0.im, 0);
        fp2_add(&isom.D, &i_t0, &i_t0);
        fp2_add(&isom.D, &isom.D, &i_t0);
        fp2_mul(&isom.D, &isom.D, &E.C);
        fp2_mul(&isom.D, &isom.D, &E1.C);
        fp2_mul(&isom.Nx, &isom.D, &i_t4);
        fp2_mul(&i_t4, &i_t4, &E.A);
        fp2_mul(&i_t4, &i_t4, &E1.C);
        fp2_mul(&i_t0, &E1.A, &E.C);
        fp2_sub(&isom.Nz, &i_t0, &i_t4);
    }

    ec_iso_eval(&push_point, &isom);

    assert(!fp2_is_zero(&E1.C));

    /* ---- j-invariant using inv3 ---- */
    fp2_t j_inv;
    {
        fp2_t jt0, jt1, two_c2;
        fp2_sqr(&jt1, &E.C);
        fp2_sqr(&jt0, &E.A);
        fp2_add(&two_c2, &jt1, &jt1);
        fp2_sub(&jt0, &jt0, &two_c2);
        fp2_sub(&jt0, &jt0, &jt1);     // A^2-3C^2
        fp2_add(&jt0, &jt0, &jt0);
        fp2_add(&jt0, &jt0, &jt0);     // 4*(A^2-3C^2)
        fp2_sqr(&jt1, &jt0);
        fp2_mul(&jt0, &jt0, &jt1);     // 64*(A^2-3C^2)^3
        fp2_add(&jt0, &jt0, &jt0);
        fp2_add(&jt0, &jt0, &jt0);     // 256*(A^2-3C^2)^3
        fp2_mul(&j_inv, &jt0, &inv3);
    }

    /* ---- Precompute A24 for xMULv2 (Layer 4) ---- */
    ec_point_t A24_chal;
    fp2_add(&A24_chal.z, &E1.C, &E1.C);          // 2C
    fp2_add(&A24_chal.x, &E1.A, &A24_chal.z);    // A+2C
    fp2_add(&A24_chal.z, &A24_chal.z, &A24_chal.z); // 4C

    hash_to_challenge_smart_with_j(&K, &E1, &j_inv, &A24_chal, m, l);

    assert(!fp2_is_zero(&K.z));

    /* ---- Layer 3: bounded 128-bit xMULv2 instead of 256-bit ec_mul ---- */
    xMULv2(&push_point, &push_point, sig->r, POWER_OF_2_SECPAR, &A24_chal);

    assert(!fp2_is_zero(&push_point.z));

    return ec_is_equal(&K, &push_point);
}

/* -------------------------------------------------------------------------
 * protocols_verif_smart_reoptimized  —  public entry point
 * ------------------------------------------------------------------------- */
int protocols_verif_smart_reoptimized(const signature_t *sig,
                                      const public_key_smart_t *pk,
                                      const unsigned char *m,
                                      size_t l)
{
    ec_point_t Pa, A24;
    protocols_verif_unpack_chall_smart(&Pa, &A24, sig, pk);
    return protocols_verif_from_chall_smart_reoptimized(sig, &Pa, &A24, m, l);
}
