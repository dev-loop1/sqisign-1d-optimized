#include <protocols.h>
#include <inttypes.h>
#include <assert.h>
#if defined(PARALLEL_SIGNATURES_ENABLED)
#include <omp.h>

#define PARALLEL_SIGNATURE_NUM_THREADS    5
#endif

static inline void copy_point(ec_point_t* A, const ec_point_t* B){
    fp2_copy(&A->x, &B->x);
    fp2_copy(&A->z, &B->z);
}

//XXX FIXME stolen from src/ec/opt/generic/test/isog-test.c
static void fp2_print(char *name, fp2_t const a){
    fp2_t b;
    fp2_set(&b, 1);
    fp2_mul(&b, &b, &a);
    printf("%s = 0x", name);
    for(int i = NWORDS_FIELD - 1; i >=0; i--)
        printf(HEX_FS, b.re[i]);
    printf(" + i*0x");
    for(int i = NWORDS_FIELD - 1; i >=0; i--)
        printf(HEX_FS, b.im[i]);
    printf("\n");
}

static inline void A24_to_AC(ec_curve_t *E, ec_point_t const *A24)
{
    // (A:C) = ((A+2C)*2-4C : 4C)
    fp2_add(&E->A, &A24->x, &A24->x);
    fp2_sub(&E->A, &E->A, &A24->z);
    fp2_add(&E->A, &E->A, &E->A);
    fp2_copy(&E->C, &A24->z);
}

static void curve_print(char *name, ec_curve_t E){
    fp2_t a;
    fp2_copy(&a, &E.C);
    fp2_inv(&a);
    fp2_mul(&a, &a, &E.A);
    fp2_print(name, a);
}
//XXX

static void point_print(char *name, ec_point_t P){
    fp2_t a;
    if(fp2_is_zero(&P.z)){
        printf("%s = INF\n", name);
    }
    else{
    fp2_copy(&a, &P.z);
    fp2_inv(&a);
    fp2_mul(&a, &a, &P.x);
    fp2_print(name, a);
    }
}


void protocols_verif_unpack_chall(ec_curve_t *E2, ec_point_t *dual, const signature_t *sig, const public_key_t *pk)
{
    // Generate 2^f-basis
    ec_basis_t B2;
    ec_curve_to_basis_2(&B2, &pk->E);
    if(sig->zip.bit_first_step){
        // Swap P and Q
        ec_point_t tmp;
        copy_point(&tmp, &B2.P);
        copy_point(&B2.P, &B2.Q);
        copy_point(&B2.Q, &tmp);
    }

    // 2^f-isogeny chains
    ec_point_t K;
    ec_curve_t E;
    ec_isog_even_t isog2;
    fp2_copy(&E.A, &pk->E.A);
    fp2_copy(&E.C, &pk->E.C);
    isog2.length = POWER_OF_2;
    for(size_t i = 0; i < sig->zip.length-1; i++){        
        ec_ladder3pt(&K, sig->zip.zip_chain[i], &B2.Q, &B2.P, &B2.PmQ, &E);
        copy_point(&isog2.kernel, &K);
        fp2_copy(&isog2.curve.A, &E.A);
        fp2_copy(&isog2.curve.C, &E.C);
        ec_eval_even(&E, &isog2, &B2.P, 1);
        ec_complete_basis_2_singularP(&B2, &E, &B2.P);
    }   
    ec_ladder3pt(&K, sig->zip.zip_chain[sig->zip.length-1], &B2.Q, &B2.P, &B2.PmQ, &E);
    copy_point(&isog2.kernel, &K);
    fp2_copy(&isog2.curve.A, &E.A);
    fp2_copy(&isog2.curve.C, &E.C);
    ec_eval_even(&E, &isog2, &B2.P, 1);

    copy_point(dual,&B2.P);
    // Normalize curve
    ec_isom_t isom;
    ec_curve_normalize(E2, &isom, &E);
    ec_iso_eval(dual,&isom);

}

void protocols_verif_unpack_chall_smart(ec_point_t *Pa, ec_point_t *A24, const signature_t *sig, const public_key_smart_t *pk)
{
    ec_point_t K;

    copy_point(Pa, &pk->Pa);
    ec_A24_from_mont_root(A24, Pa);

    for(size_t i = 0; i < sig->zip.length; i++){
        ec_scalar_to_kernel_smart(&K, Pa, sig->zip.zip_chain[i], (i == 0) & (1 - sig->zip.bit_first_step));
        ec_eval_even_strategy_smart(Pa, A24, A24, &K);
    }
}

void protocols_verif_unpack_chall_uncompressed(ec_point_t *jinv, ec_point_t *jprev, const signature_uncompressed_t *sig, const public_key_t *pk)
{
    // Import the public key curve in (A+2C:4C) form
    ec_point_t A24;
    fp2_add(&A24.z, &pk->E.C, &pk->E.C);
    fp2_add(&A24.x, &pk->E.A, &A24.z);
    fp2_add(&A24.z, &A24.z, &A24.z);

    for (int i = 0; i < ZIP_CHAIN_LEN; i++){
        ec_eval_even_strategy_uncompressed(&A24, jprev, &A24, &sig->kernel_points[i]);
    }

    // Challenge curve in (A:C) form
    ec_curve_t E;
    fp2_add(&E.A, &A24.x, &A24.x);
    fp2_sub(&E.A, &E.A, &A24.z);
    fp2_add(&E.A, &E.A, &E.A);
    fp2_copy(&E.C, &A24.z);

    // j invariant
    ec_j_inv_proj(jinv, &E);
}

int protocols_verif_from_chall(const signature_t *sig, ec_curve_t const *E2, const ec_point_t *dual, const unsigned char* m, size_t l)
{   

    // Generate 2^f and 3^g bases
    ec_basis_t B2, B3, B6;
    ec_curve_to_basis_6(&B6, E2);
    copy_point(&B3.P, &B6.P);
    copy_point(&B3.Q, &B6.Q);
    copy_point(&B3.PmQ, &B6.PmQ);
    for(size_t i = 0; i < POWER_OF_2; i++){
        ec_dbl(&B3.P, E2, &B3.P);
        ec_dbl(&B3.Q, E2, &B3.Q);
        ec_dbl(&B3.PmQ, E2, &B3.PmQ);
    }
    copy_point(&B2.P, &B6.P);
    copy_point(&B2.Q, &B6.Q);
    copy_point(&B2.PmQ, &B6.PmQ);
    for(size_t i = 0; i < POWER_OF_3; i++){
        ec_point_t tmp;
        ec_dbl(&tmp, E2, &B2.P);
        ec_add(&B2.P, &tmp, &B2.P, &B2.P);
        ec_dbl(&tmp, E2, &B2.Q);
        ec_add(&B2.Q, &tmp, &B2.Q, &B2.Q);
        ec_dbl(&tmp, E2, &B2.PmQ);
        ec_add(&B2.PmQ, &tmp, &B2.PmQ, &B2.PmQ);
    }

    bool const bit2 = sig->s.select23 & 1;
    bool const bit3 = sig->s.select23 & 2;

    if(!bit2){
        // Swap P2 and Q2
        ec_point_t tmp;
        copy_point(&tmp, &B2.P);
        copy_point(&B2.P, &B2.Q);
        copy_point(&B2.Q, &tmp);
    }
    if(!bit3){
        // Swap P3 and Q3
        ec_point_t tmp;
        copy_point(&tmp, &B3.P);
        copy_point(&B3.P, &B3.Q);
        copy_point(&B3.Q, &tmp);
    }

    // Kernels for the dual of the challenge isogeny
    ec_point_t K2, K3;
    ec_ladder3pt(&K2, sig->s.scalar2, &B2.P, &B2.Q, &B2.PmQ, E2);
    ec_ladder3pt(&K3, sig->s.scalar3, &B3.P, &B3.Q, &B3.PmQ, E2);

    // Evaluating the dual isogeny
    ec_isog_odd_t isog3={0};
    ec_point_t push_points[2];
    if (bit2 == bit3) {
        push_points[0] = bit2 ? B6.Q : B6.P;
    }
    else {
        const digit_t *scalars[2];
        scalars[bit3] = TORSION_PLUS_2POWER_DIGITS;
        scalars[bit2] = TORSION_PLUS_3POWER_DIGITS;
        ec_biscalar_mul(&push_points[0], E2, scalars[0], scalars[1], &B6);
    }
    copy_point(&push_points[1], &K3);
    ec_isog_even_t isog2;
    isog2.length = POWER_OF_2;
    copy_point(&isog2.kernel, &K2);


    // entering the cyclicity test zone
    ec_point_t test1,test2;
    test1 = *dual;
    test2 = K2;
    for (int i =0 ; i < TORSION_PLUS_EVEN_POWER-1; i++) {
        ec_dbl(&test1,E2,&test1);
        ec_dbl(&test2,E2,&test2);
    }
    assert(!fp2_is_zero(&test1.z));
    assert(!fp2_is_zero(&test2.z));
    if (ec_is_equal(&test1,&test2)) {
        return 0;
    }      

    fp2_copy(&isog2.curve.A, &E2->A);
    fp2_copy(&isog2.curve.C, &E2->C);
    ec_curve_t E;
    ec_eval_even(&E, &isog2, push_points, 2);
    isog3.degree[0] = POWER_OF_3;
    copy_point(&isog3.ker_plus, &push_points[1]);
    fp2_copy(&isog3.curve.A, &E.A);
    fp2_copy(&isog3.curve.C, &E.C);
    ec_eval_odd(&E, &isog3, push_points, 1);
assert(!fp2_is_zero(&E.C));

    // Normalize curve
    ec_curve_t E1;
    ec_isom_t isom;
    ec_curve_normalize(&E1, &isom, &E);
    ec_iso_eval(&push_points[0], &isom);
assert(!fp2_is_zero(&E1.C));

    // Generate 2^f*3^g basis
    ec_curve_to_basis_6(&B6, &E1);

    // Recover original challenge kernel point from the hash
    ec_point_t K;
    digit_vec_2_t scalars;
    hash_to_challenge(&scalars, &E1, m, l);
    ec_biscalar_mul(&K, &E1, scalars[0], scalars[1], &B6);
assert(!fp2_is_zero(&K.z));

    // Multiply Q by r
    ec_mul(&push_points[0], &E1, sig->r, &push_points[0]);
assert(!fp2_is_zero(&push_points[0].z));

    return ec_is_equal(&K, &push_points[0]);
}


int protocols_verif_from_chall_smart(const signature_t *sig, ec_point_t const *Pa, ec_point_t *A24, const unsigned char* m, size_t l)
{   
    ec_point_t K, push_point;
    ec_curve_t E;

    ec_scalar_to_kernel_secpar_smart(&K, &push_point, Pa, A24, sig->s.scalar2);

    ec_eval_even_strategy_chal(&E, &push_point, A24, &K);

assert(!fp2_is_zero(&E.C));

    // ===== BEGIN BATCHED INVERSION =====
    // Inline ec_curve_normalize + ec_isomorphism + ec_j_inv to batch
    // all three fp2_inv calls into a single fp2_batched_inv_3.
    //
    // Denominator 1 (ec_curve_normalize): inv1 = 2*C^2*sqrt(A^2-4C^2)
    // Denominator 2 (ec_isomorphism, toC=1): inv2 = 3*fromC^2 - fromA^2
    // Denominator 3 (ec_j_inv_proj): inv3 = C^4*(A^2-4C^2)

    fp2_t n_t0, n_t1, n_t2, n_t3, n_t4, n_t5;
    fp2_sqr(&n_t0, &E.C);          // C^2
    fp2_add(&n_t1, &n_t0, &n_t0);  // 2C^2
    fp2_add(&n_t2, &n_t1, &n_t1);  // 4C^2
    fp2_sqr(&n_t3, &E.A);          // A^2
    fp2_sub(&n_t2, &n_t3, &n_t2);  // A^2-4C^2
    fp2_sqrt(&n_t2);                // sqrt(A^2-4C^2)

    fp2_t inv1;
    fp2_mul(&inv1, &n_t2, &n_t1);  // inv1 = 2C^2*sqrt(A^2-4C^2)

    fp2_t inv2, three_C2;
    fp2_add(&three_C2, &n_t0, &n_t1); // 3C^2
    fp2_sub(&inv2, &three_C2, &n_t3); // 3C^2 - A^2

    fp2_t inv3, a2_m_4c2;
    fp2_sqr(&inv3, &n_t0);             // C^4
    fp2_sqr(&a2_m_4c2, &n_t2);        // A^2-4C^2 (= sqrt(...)^2)
    fp2_mul(&inv3, &inv3, &a2_m_4c2); // C^4*(A^2-4C^2)

    fp2_batched_inv_3(&inv1, &inv2, &inv3);
    // Now: inv1=1/(2C^2*sqrt(A^2-4C^2)), inv2=1/(3C^2-A^2), inv3=1/(C^4*(A^2-4C^2))

    // --- Complete ec_curve_normalize using inv1 ---
    fp2_sub(&n_t5, &n_t3, &three_C2);  // A^2 - 3C^2
    fp2_mul(&n_t5, &n_t5, &E.A);       // A^3 - 3AC^2
    fp2_add(&n_t4, &three_C2, &three_C2); // 6C^2
    fp2_add(&n_t4, &n_t4, &three_C2);  // 9C^2
    fp2_sub(&n_t4, &n_t4, &n_t3);      // 9C^2 - A^2
    fp2_add(&n_t3, &n_t3, &n_t3);      // 2A^2
    fp2_mul(&n_t3, &n_t3, &n_t2);      // 2A^2*sqrt(A^2-4C^2)
    fp2_mul(&n_t2, &n_t2, &n_t4);      // sqrt(A^2-4C^2)*(9C^2-A^2)
    fp2_add(&n_t4, &n_t2, &n_t5);      // sqrt(A^2-4C^2)*(9C^2-A^2) + (A^3-3AC^2)
    fp2_sub(&n_t2, &n_t2, &n_t5);      // sqrt(A^2-4C^2)*(9C^2-A^2) - (A^3-3AC^2)
    fp2_mul(&n_t4, &n_t4, &inv1);
    fp2_mul(&n_t2, &n_t2, &inv1);
    fp2_mul(&n_t0, &n_t3, &inv1);

    if(fp2_cmp(&n_t4, &n_t0)==1) fp2_copy(&n_t4, &n_t0);
    if(fp2_cmp(&n_t4, &n_t2)==1) fp2_copy(&n_t4, &n_t2);

    fp2_sqrt(&n_t4);
    ec_curve_t E1;
    fp2_copy(&E1.A, &n_t4);
    fp_mont_setone(E1.C.re);
    fp_set(E1.C.im, 0);

    // --- Complete ec_isomorphism using inv2 ---
    ec_isom_t isom;
    {
        fp2_t i_t0, i_t1, i_t2, i_t3, i_t4;
        fp2_mul(&i_t0, &E.A, &E1.C);
        fp2_sqr(&i_t0, &i_t0);                  // fromA^2*toC^2
        fp2_mul(&i_t1, &E1.A, &E.C);
        fp2_sqr(&i_t1, &i_t1);                  // toA^2*fromC^2
        fp2_mul(&i_t2, &E1.C, &E.C);
        fp2_sqr(&i_t2, &i_t2);                  // toC^2*fromC^2
        fp2_add(&i_t3, &i_t2, &i_t2);
        fp2_add(&i_t2, &i_t3, &i_t2);           // 3*toC^2*fromC^2
        fp2_sub(&i_t4, &i_t2, &i_t1);           // 3*toC^2*fromC^2 - toA^2*fromC^2
        fp2_mul(&i_t4, &i_t4, &inv2);           // lambda^2 (unnormalized)
        fp2_sqrt(&i_t4);
        fp2_sqr(&i_t3, &i_t4);
        fp2_mul(&i_t3, &i_t3, &i_t4);           // lambda^6

        fp2_sqr(&i_t0, &E.C);
        fp2_add(&i_t1, &i_t0, &i_t0);
        fp2_add(&i_t1, &i_t1, &i_t1);
        fp2_add(&i_t1, &i_t1, &i_t1);
        fp2_add(&i_t0, &i_t0, &i_t1);           // 9*fromC^2
        fp2_sqr(&i_t2, &E.A);
        fp2_add(&i_t2, &i_t2, &i_t2);           // 2*fromA^2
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
        fp2_add(&i_t0, &i_t0, &i_t1);           // 9*toC^2
        fp2_sqr(&i_t2, &E1.A);
        fp2_add(&i_t2, &i_t2, &i_t2);
        fp2_sub(&i_t2, &i_t2, &i_t0);
        fp2_mul(&i_t2, &i_t2, &E1.A);
        fp2_sqr(&i_t0, &E.C);
        fp2_mul(&i_t0, &i_t0, &E.C);
        fp2_mul(&i_t2, &i_t2, &i_t0);
        if(!fp2_is_equal(&i_t2, &i_t3))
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

    // --- Complete j-invariant using inv3 ---
    fp2_t j_inv;
    {
        fp2_t jt0, jt1, two_c2;
        fp2_sqr(&jt1, &E.C);                    // C^2
        fp2_sqr(&jt0, &E.A);                    // A^2
        fp2_add(&two_c2, &jt1, &jt1);           // 2C^2
        fp2_sub(&jt0, &jt0, &two_c2);           // A^2-2C^2
        fp2_sub(&jt0, &jt0, &jt1);              // A^2-3C^2
        fp2_add(&jt0, &jt0, &jt0);
        fp2_add(&jt0, &jt0, &jt0);              // 4*(A^2-3C^2)
        fp2_sqr(&jt1, &jt0);                    // 16*(A^2-3C^2)^2
        fp2_mul(&jt0, &jt0, &jt1);              // 64*(A^2-3C^2)^3
        fp2_add(&jt0, &jt0, &jt0);
        fp2_add(&jt0, &jt0, &jt0);              // 256*(A^2-3C^2)^3
        fp2_mul(&j_inv, &jt0, &inv3);           // j = 256*(A^2-3C^2)^3 / (C^4*(A^2-4C^2))
    }

    ec_point_t A24_chal;
    fp2_add(&A24_chal.z, &E1.C, &E1.C);
    fp2_add(&A24_chal.x, &E1.A, &A24_chal.z);
    fp2_add(&A24_chal.z, &A24_chal.z, &A24_chal.z);

    hash_to_challenge_smart_with_j(&K, &E1, &j_inv, &A24_chal, m, l);

assert(!fp2_is_zero(&K.z));

    ec_mul(&push_point, &E1, sig->r, &push_point);
assert(!fp2_is_zero(&push_point.z));

    return ec_is_equal(&K, &push_point);
}



int protocols_verif_from_chall_uncompressed(const signature_uncompressed_t *sig, ec_point_t const *jinv, ec_point_t const *jprev, const unsigned char* m, size_t l)
{   
    // Compute the challenge isogeny
    ec_point_t Kchal, B24, j2, j2prev;
    ec_curve_t B;
    hash_to_challenge_smart(&Kchal, &sig->E_COM, m, l);
    fp2_add(&B24.z, &sig->E_COM.C, &sig->E_COM.C);
    fp2_add(&B24.x, &sig->E_COM.A, &B24.z);
    fp2_add(&B24.z, &B24.z, &B24.z);
    ec_eval_even_strategy_chal_uncompressed(&B, &j2prev, &B24, &Kchal);
    ec_j_inv_proj(&j2, &B);

    // Check that second-to-last j-invariants are different (cyclicity check) but last j-invariants are the same
    return(!ec_is_equal(jprev, &j2prev) && ec_is_equal(jinv, &j2));
}

/** @defgroup verification The verification protocol
 * @{
*/

/**
 * @brief Verifying a signature
 *
 * @param sig: the signature
 * @param pk the public key 
 * @param m the message
 * @returns a bit indicating if the verification succeeded  
    */
int protocols_verif(const signature_t *sig, const public_key_t *pk, const unsigned char* m, size_t l)
{
    //TODO general input checks?

    ec_curve_t E2;
    ec_point_t dual;
    protocols_verif_unpack_chall(&E2, &dual, sig, pk);

    return protocols_verif_from_chall(sig, &E2, &dual, m, l);
}

/**
 * @brief Verifying a signature with smart sampling and hashing
 *
 * @param sig: the signature
 * @param pk the public key 
 * @param m the message
 * @returns a bit indicating if the verification succeeded  
    */
int protocols_verif_smart(const signature_t *sig, const public_key_smart_t *pk, const unsigned char* m, size_t l)
{
    ec_point_t Pa, A24;
    protocols_verif_unpack_chall_smart(&Pa, &A24, sig, pk);
    return protocols_verif_from_chall_smart(sig, &Pa, &A24, m, l);
}

int protocols_verif_uncompressed(const signature_uncompressed_t *sig, const public_key_t *pk, const unsigned char* m, size_t l)
{
    ec_point_t jinv, jprev;
    protocols_verif_unpack_chall_uncompressed(&jinv, &jprev, sig, pk);
    return protocols_verif_from_chall_uncompressed(sig, &jinv, &jprev, m, l);
}

int protocols_verif_parallel(const signature_parallel_t *sig, const public_key_t *pk, const unsigned char* m, size_t l)
{
    ec_point_t A24out[5][2], A24in[5], jinv[5], K[5], K2[5], jA;
    ec_curve_t Ein[5], Eout[5];
    int thr_id;

    // Load kernel points
    hash_to_challenge_parallel(&K[0], &sig->E_COM, m, l);
    copy_point(&K[1], &sig->kernel_points[0]);
    copy_point(&K[2], &sig->kernel_points[1]);
    copy_point(&K[3], &sig->kernel_points[2]);
    copy_point(&K[4], &sig->kernel_points[3]);

    // Load domain curves
    fp2_copy(&Ein[0].A, &sig->E_COM.A);
    fp2_copy(&Ein[0].C, &sig->E_COM.C);
    fp2_copy(&Ein[1].A, &sig->E_1.A);
    fp2_copy(&Ein[1].C, &sig->E_1.C);
    fp2_copy(&Ein[2].A, &sig->E_1.A);
    fp2_copy(&Ein[2].C, &sig->E_1.C);
    fp2_copy(&Ein[3].A, &sig->E_3.A);
    fp2_copy(&Ein[3].C, &sig->E_3.C);
    fp2_copy(&Ein[4].A, &sig->E_3.A);
    fp2_copy(&Ein[4].C, &sig->E_3.C);

    // Evaluate isogenies
#if defined(PARALLEL_SIGNATURES_ENABLED)
    #pragma omp parallel private(thr_id) num_threads(PARALLEL_SIGNATURE_NUM_THREADS)
    {
        thr_id = omp_get_thread_num();
#else
    for (thr_id = 0; thr_id < 5; thr_id++) {
#endif

        // Get coefficient in (A+2C:4C) form
        fp2_add(&A24in[thr_id].z, &Ein[thr_id].C, &Ein[thr_id].C);
        fp2_add(&A24in[thr_id].x, &Ein[thr_id].A, &A24in[thr_id].z);
        fp2_add(&A24in[thr_id].z, &A24in[thr_id].z, &A24in[thr_id].z);

        // Evaluate isogeny
        ec_eval_even_strategy_parallel(&A24out[thr_id][1 - (1 & (thr_id!=0))], &A24out[thr_id][1 & (thr_id!=0)], &K2[thr_id], &A24in[thr_id], &K[thr_id]);

        // Get coefficient in (A:C) form
        fp2_add(&Eout[thr_id].A, &A24out[thr_id][0].x, &A24out[thr_id][0].x);
        fp2_sub(&Eout[thr_id].A, &Eout[thr_id].A, &A24out[thr_id][0].z);
        fp2_add(&Eout[thr_id].A, &Eout[thr_id].A, &Eout[thr_id].A);
        fp2_copy(&Eout[thr_id].C, &A24out[thr_id][0].z);

        // Get j-invariant
        ec_j_inv_proj(&jinv[thr_id], &Eout[thr_id]);
    }

    bool pass = true;

    // Ciclicity test
    if(ec_is_equal(&K2[1], &K2[2])) pass = false;
    if(ec_is_equal(&K2[3], &K2[4])) pass = false;

    // Check that (0,0) wasn't in the kernels
    for(int i = 0; i < 5; i++){
        if(fp2_is_zero(&K2[0].x)) pass = false;
    }

    // Check that the codomain curves connect
    ec_j_inv_proj(&jA, &pk->E);
    if(!ec_is_equal(&jA, &jinv[1])) pass = false;
    if(!ec_is_equal(&jinv[2], &jinv[3])) pass = false;
    if(!ec_is_equal(&jinv[4], &jinv[0])) pass = false;

    return pass;
}


int protocols_verif_cparallel(const signature_cparallel_t *sig, const public_key_smart_t *pk, const unsigned char* m, size_t l)
{
    ec_point_t A24out[5], alpha[5], jinv[5], K[5], P[5], Q[5], PQ[5], A24[5], push_point;
    ec_curve_t E[5];
    ec_isom_t isom;
    int thr_id;

    // Load domain curves
    copy_point(&alpha[0], &pk->Pa);
    copy_point(&alpha[1], &sig->alphas[0]);
    copy_point(&alpha[2], &sig->alphas[0]);
    copy_point(&alpha[3], &sig->alphas[1]);
    copy_point(&alpha[4], &sig->alphas[1]);

    // Generate bases
#if defined(PARALLEL_SIGNATURES_ENABLED)
    #pragma omp parallel private(thr_id) num_threads(PARALLEL_SIGNATURE_NUM_THREADS)
    {
        thr_id = omp_get_thread_num();

        if (thr_id == 0) {
            ec_curve_to_implicit_basis_2_smart(&P[0], &Q[0], &pk->Pa);
            if(sig->zip.bit_first_step == 0){
                // Swap P and Q
                copy_point(&PQ[0], &P[0]);
                copy_point(&P[0], &Q[0]);
                copy_point(&Q[0], &PQ[0]);
            }
        } else if (thr_id == 2) {
            ec_curve_to_implicit_basis_2_smart(&P[2], &Q[2], &sig->alphas[0]);
        } else if (thr_id == 4) {
            ec_curve_to_implicit_basis_2_smart(&P[4], &Q[4], &sig->alphas[1]);
        }

        if (thr_id == 0 || thr_id == 2 || thr_id == 4) {
            ec_A24_from_mont_root(&A24[thr_id], &alpha[thr_id]);
            for(int i = 0; i < P_LEN; i++){
                for(int j = 0; j < TORSION_PLUS_ODD_POWERS[i]; j++){
                    xMULdac(&P[thr_id], &P[thr_id], DACS[i], DAC_LEN[i], &A24[thr_id]);
                    xMULdac(&Q[thr_id], &Q[thr_id], DACS[i], DAC_LEN[i], &A24[thr_id]);
                }
            }
            fp2_add(&E[thr_id].A, &A24[thr_id].x, &A24[thr_id].x);
            fp2_sub(&E[thr_id].A, &E[thr_id].A, &A24[thr_id].z);
            fp2_add(&E[thr_id].A, &E[thr_id].A, &E[thr_id].A);
            fp2_copy(&E[thr_id].C, &A24[thr_id].z);
            difference_point(&PQ[thr_id], &P[thr_id], &Q[thr_id], &E[thr_id]);
        }

        #pragma omp barrier

        if (thr_id == 1 || thr_id == 3) {
            copy_point(&P[thr_id], &P[thr_id + 1]);
            copy_point(&Q[thr_id], &Q[thr_id + 1]);
            copy_point(&PQ[thr_id], &PQ[thr_id + 1]);
            copy_point(&A24[thr_id], &A24[thr_id + 1]);
        }

        #pragma omp barrier
#else
    ec_curve_to_implicit_basis_2_smart(&P[0], &Q[0], &pk->Pa);
    if(sig->zip.bit_first_step == 0){
        // Swap P and Q
        copy_point(&PQ[0], &P[0]);
        copy_point(&P[0], &Q[0]);
        copy_point(&Q[0], &PQ[0]);
    }
    ec_curve_to_implicit_basis_2_smart(&P[2], &Q[2], &sig->alphas[0]);
    ec_curve_to_implicit_basis_2_smart(&P[4], &Q[4], &sig->alphas[1]);
    for(int k = 0; k < 3; k++){
        ec_A24_from_mont_root(&A24[2*k], &alpha[2*k]);
        for(int i = 0; i < P_LEN; i++){
            for(int j = 0; j < TORSION_PLUS_ODD_POWERS[i]; j++){
                xMULdac(&P[2*k], &P[2*k], DACS[i], DAC_LEN[i], &A24[2*k]);
                xMULdac(&Q[2*k], &Q[2*k], DACS[i], DAC_LEN[i], &A24[2*k]);
            }
        }
        fp2_add(&E[2*k].A, &A24[2*k].x, &A24[2*k].x);
        fp2_sub(&E[2*k].A, &E[2*k].A, &A24[2*k].z);
        fp2_add(&E[2*k].A, &E[2*k].A, &E[2*k].A);
        fp2_copy(&E[2*k].C, &A24[2*k].z);
        difference_point(&PQ[2*k], &P[2*k], &Q[2*k], &E[2*k]);
    }
    copy_point(&P[1], &P[2]);
    copy_point(&Q[1], &Q[2]);
    copy_point(&PQ[1], &PQ[2]);
    copy_point(&A24[1], &A24[2]);
    copy_point(&P[3], &P[4]);
    copy_point(&Q[3], &Q[4]);
    copy_point(&PQ[3], &PQ[4]);
    copy_point(&A24[3], &A24[4]);

    // Evaluate isogenies
    for (thr_id = 0; thr_id < 5; thr_id++) {
#endif
        if(thr_id == 4){
            ec_ladder3ptv2(&K[thr_id], sig->s, POWER_OF_2_SECPAR, &P[thr_id], &Q[thr_id], &PQ[thr_id], &A24[thr_id]);
            copy_point(&push_point, &Q[thr_id]);
            for(int i = 0; i < POWER_OF_2 - POWER_OF_2_SECPAR; i++){
                xDBLv2(&K[thr_id], &K[thr_id], &A24[thr_id]);
                xDBLv2(&push_point, &push_point, &A24[thr_id]);
            }
            ec_eval_even_strategy_chal(&E[thr_id], &push_point, &A24[thr_id], &K[thr_id]);
            fp2_add(&A24[thr_id].z, &E[thr_id].C, &E[thr_id].C);
            fp2_add(&A24[thr_id].x, &E[thr_id].A, &A24[thr_id].z);
            fp2_add(&A24[thr_id].z, &A24[thr_id].z, &A24[thr_id].z);
            xMULv2(&push_point, &push_point, sig->r, POWER_OF_2_SECPAR, &A24[thr_id]);
            ec_curve_normalize(&E[thr_id], &isom, &E[thr_id]);
            ec_iso_eval(&push_point, &isom);
        }
        else{
            ec_ladder3ptv2(&K[thr_id], sig->zip.zip_chain[thr_id], POWER_OF_2, &P[thr_id], &Q[thr_id], &PQ[thr_id], &A24[thr_id]);
            ec_eval_even_strategy_smart(&alpha[thr_id], &A24[thr_id], &A24[thr_id], &K[thr_id]);
            fp2_add(&E[thr_id].A, &A24[thr_id].x, &A24[thr_id].x);
            fp2_sub(&E[thr_id].A, &E[thr_id].A, &A24[thr_id].z);
            fp2_add(&E[thr_id].A, &E[thr_id].A, &E[thr_id].A);
            fp2_copy(&E[thr_id].C, &A24[thr_id].z);
            ec_j_inv_proj(&jinv[thr_id], &E[thr_id]);
        }
    }

    bool pass = true;

    // Check that the codomain curves connect
    if(!ec_is_equal(&jinv[0], &jinv[1])) pass = false;
    if(!ec_is_equal(&jinv[2], &jinv[3])) pass = false;

    // Recompute hash
    hash_to_challenge_smart(&K[4], &E[4], m, l);

    // Check hash
    if(!ec_is_equal(&K[4], &push_point)) pass = false;

    return pass;
}
