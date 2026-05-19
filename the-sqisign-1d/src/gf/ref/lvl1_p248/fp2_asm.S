.intel_syntax noprefix

// =============================================================================
// Fused fp2_mul_asm and fp2_sqr_asm for p248 = 2^248 * 5 - 1
//
// fp2_t layout: { fp_t re[4], fp_t im[4] } = 64 bytes
//   re at offset 0, im at offset 32
//
// Windows x64 ABI: rcx=arg1, rdx=arg2, r8=arg3, r9=arg4
// Callee-saved: rbx, rbp, rdi, rsi, r12, r13, r14, r15
// =============================================================================

.extern p
.extern fp_mul_asm

.text
.p2align 4,,15

// =============================================================================
// fp2_sqr_asm: x = y^2 in GF(p^2)
//
// (a + b*i)^2 = (a+b)(a-b) + 2*a*b*i
//
// We compute:
//   sum  = a + b (mod p)
//   diff = a - b (mod p)  
//   re = sum * diff       (fp_mul)
//   im = a * b            (fp_mul), then double
//
// Windows x64 ABI: rcx = out (fp2_t*), rdx = y (const fp2_t*)
// =============================================================================
.global fp2_sqr_asm
fp2_sqr_asm:
    push   r12
    push   r13
    push   r14
    push   r15
    push   rsi
    push   rdi
    // 6 pushes = 48 bytes. Stack = 16n + 8 - 48 = 16m + 8.
    // We need 64 bytes for sum and diff. 
    // sub 72 (16*4+8) gives 16k alignment.
    sub    rsp, 72

    mov    r12, rcx  // r12 = out
    mov    r13, rdx  // r13 = y

    // ===== Compute sum = a + b (mod p) =====
    mov    rax, [r13]
    mov    rdx, [r13+8]
    mov    r8,  [r13+16]
    mov    r9,  [r13+24]
    add    rax, [r13+32]
    adc    rdx, [r13+40]
    adc    r8,  [r13+48]
    adc    r9,  [r13+56]
    // Conditional subtract p
    mov    r10, rax
    mov    r11, rdx
    mov    rcx, r8
    mov    r15, r9
    sub    r10, [rip+p]
    sbb    r11, [rip+p+8]
    sbb    rcx, [rip+p+16]
    sbb    r15, [rip+p+24]
    sbb    rsi, rsi         // borrow mask
    test   rsi, rsi
    cmovz  rax, r10
    cmovz  rdx, r11
    cmovz  r8,  rcx
    cmovz  r9,  r15
    mov    [rsp],    rax
    mov    [rsp+8],  rdx
    mov    [rsp+16], r8
    mov    [rsp+24], r9

    // ===== Compute diff = a - b (mod p) =====
    mov    rax, [r13]
    mov    rdx, [r13+8]
    mov    r8,  [r13+16]
    mov    r9,  [r13+24]
    sub    rax, [r13+32]
    sbb    rdx, [r13+40]
    sbb    r8,  [r13+48]
    sbb    r9,  [r13+56]
    sbb    rsi, rsi         // borrow mask
    mov    r10, [rip+p]
    mov    r11, [rip+p+8]
    mov    rcx, [rip+p+16]
    mov    r15, [rip+p+24]
    and    r10, rsi
    and    r11, rsi
    and    rcx, rsi
    and    r15, rsi
    add    rax, r10
    adc    rdx, r11
    adc    r8,  rcx
    adc    r9,  r15
    mov    [rsp+32], rax
    mov    [rsp+40], rdx
    mov    [rsp+48], r8
    mov    [rsp+56], r9

    // ===== im = a * b via fp_mul_asm =====
    lea    rcx, [r12+32]    // out.im
    mov    rdx, r13         // y.re
    lea    r8,  [r13+32]    // y.im
    call   fp_mul_asm

    // ===== re = sum * diff via fp_mul_asm =====
    mov    rcx, r12         // out.re
    lea    rdx, [rsp]       // sum
    lea    r8,  [rsp+32]    // diff
    call   fp_mul_asm

    // ===== Double im: out.im = 2 * out.im (mod p) =====
    mov    rax, [r12+32]
    mov    rdx, [r12+40]
    mov    r8,  [r12+48]
    mov    r9,  [r12+56]
    add    rax, rax
    adc    rdx, rdx
    adc    r8,  r8
    adc    r9,  r9
    // Conditional subtract p
    mov    r10, rax
    mov    r11, rdx
    mov    rcx, r8
    mov    r15, r9
    sub    r10, [rip+p]
    sbb    r11, [rip+p+8]
    sbb    rcx, [rip+p+16]
    sbb    r15, [rip+p+24]
    sbb    rsi, rsi
    test   rsi, rsi
    cmovz  rax, r10
    cmovz  rdx, r11
    cmovz  r8,  rcx
    cmovz  r9,  r15
    mov    [r12+32], rax
    mov    [r12+40], rdx
    mov    [r12+48], r8
    mov    [r12+56], r9

    add    rsp, 72
    pop    rdi
    pop    rsi
    pop    r15
    pop    r14
    pop    r13
    pop    r12
    ret


// =============================================================================
// fp2_mul_asm: x = y * z in GF(p^2)
//
// (a0 + a1*i) * (b0 + b1*i) = (a0*b0 - a1*b1) + ((a0+a1)*(b0+b1) - a0*b0 - a1*b1)*i
//
// We compute:
//   t0 = a0 * b0           (fp_mul)
//   t1 = a1 * b1           (fp_mul)
//   t2 = (a0+a1) * (b0+b1) (fp_mul)
//   re = t0 - t1
//   im = t2 - t0 - t1
//
// Windows x64 ABI: rcx = out (fp2_t*), rdx = y (const fp2_t*), r8 = z (const fp2_t*)
// =============================================================================
.global fp2_mul_asm
fp2_mul_asm:
    push   r12
    push   r13
    push   r14
    push   r15
    push   rsi
    push   rdi
    // 6 pushes = 48 bytes. Stack = 16n + 8 - 48 = 16m + 8.
    // Need 128 bytes for: t0 (32), t1 (32), sum_y (32), sum_z (32).
    // sub 136 (16*8+8) gives 16k alignment.
    sub    rsp, 136

    mov    r12, rcx  // r12 = out
    mov    r13, rdx  // r13 = y
    mov    r14, r8   // r14 = z

    // ===== Sub-mul 1: t0 = y.re * z.re =====
    lea    rcx, [rsp]       // t0 on stack
    mov    rdx, r13         // y.re
    mov    r8,  r14         // z.re
    call   fp_mul_asm

    // ===== Sub-mul 2: t1 = y.im * z.im =====
    lea    rcx, [rsp+32]    // t1 on stack
    lea    rdx, [r13+32]    // y.im
    lea    r8,  [r14+32]    // z.im
    call   fp_mul_asm

    // ===== Compute sum_y = y.re + y.im (mod p) =====
    mov    rax, [r13]
    mov    rdx, [r13+8]
    mov    r8,  [r13+16]
    mov    r9,  [r13+24]
    add    rax, [r13+32]
    adc    rdx, [r13+40]
    adc    r8,  [r13+48]
    adc    r9,  [r13+56]
    // Conditional subtract p
    mov    r10, rax
    mov    r11, rdx
    mov    rcx, r8
    mov    r15, r9
    sub    r10, [rip+p]
    sbb    r11, [rip+p+8]
    sbb    rcx, [rip+p+16]
    sbb    r15, [rip+p+24]
    sbb    rsi, rsi         // borrow mask
    test   rsi, rsi
    cmovz  rax, r10
    cmovz  rdx, r11
    cmovz  r8,  rcx
    cmovz  r9,  r15
    mov    [rsp+64], rax
    mov    [rsp+72], rdx
    mov    [rsp+80], r8
    mov    [rsp+88], r9

    // ===== Compute sum_z = z.re + z.im (mod p) =====
    mov    rax, [r14]
    mov    rdx, [r14+8]
    mov    r8,  [r14+16]
    mov    r9,  [r14+24]
    add    rax, [r14+32]
    adc    rdx, [r14+40]
    adc    r8,  [r14+48]
    adc    r9,  [r14+56]
    // Conditional subtract p
    mov    r10, rax
    mov    r11, rdx
    mov    rcx, r8
    mov    r15, r9
    sub    r10, [rip+p]
    sbb    r11, [rip+p+8]
    sbb    rcx, [rip+p+16]
    sbb    r15, [rip+p+24]
    sbb    rsi, rsi         // borrow mask
    test   rsi, rsi
    cmovz  rax, r10
    cmovz  rdx, r11
    cmovz  r8,  rcx
    cmovz  r9,  r15
    mov    [rsp+96],  rax
    mov    [rsp+104], rdx
    mov    [rsp+112], r8
    mov    [rsp+120], r9

    // ===== t2 = sum_y * sum_z via fp_mul_asm =====
    // Compute directly into out.im
    lea    rcx, [r12+32]    // out.im
    lea    rdx, [rsp+64]    // sum_y
    lea    r8,  [rsp+96]    // sum_z
    call   fp_mul_asm

    // ===== out.re = t0 - t1 (mod p) =====
    mov    rax, [rsp]
    mov    rdx, [rsp+8]
    mov    r8,  [rsp+16]
    mov    r9,  [rsp+24]
    sub    rax, [rsp+32]
    sbb    rdx, [rsp+40]
    sbb    r8,  [rsp+48]
    sbb    r9,  [rsp+56]
    sbb    rsi, rsi         // borrow mask
    mov    r10, [rip+p]
    mov    r11, [rip+p+8]
    mov    rcx, [rip+p+16]
    mov    r15, [rip+p+24]
    and    r10, rsi
    and    r11, rsi
    and    rcx, rsi
    and    r15, rsi
    add    rax, r10
    adc    rdx, r11
    adc    r8,  rcx
    adc    r9,  r15
    mov    [r12],    rax
    mov    [r12+8],  rdx
    mov    [r12+16], r8
    mov    [r12+24], r9

    // ===== out.im = t2 - t0 - t1 =====
    // t2 is currently at out.im [r12+32]
    mov    rax, [r12+32]
    mov    rdx, [r12+40]
    mov    r8,  [r12+48]
    mov    r9,  [r12+56]

    // subtract t0
    sub    rax, [rsp]
    sbb    rdx, [rsp+8]
    sbb    r8,  [rsp+16]
    sbb    r9,  [rsp+24]
    sbb    rsi, rsi
    mov    r10, [rip+p]
    mov    r11, [rip+p+8]
    mov    rcx, [rip+p+16]
    mov    r15, [rip+p+24]
    and    r10, rsi
    and    r11, rsi
    and    rcx, rsi
    and    r15, rsi
    add    rax, r10
    adc    rdx, r11
    adc    r8,  rcx
    adc    r9,  r15

    // subtract t1
    sub    rax, [rsp+32]
    sbb    rdx, [rsp+40]
    sbb    r8,  [rsp+48]
    sbb    r9,  [rsp+56]
    sbb    rsi, rsi
    mov    r10, [rip+p]
    mov    r11, [rip+p+8]
    mov    rcx, [rip+p+16]
    mov    r15, [rip+p+24]
    and    r10, rsi
    and    r11, rsi
    and    rcx, rsi
    and    r15, rsi
    add    rax, r10
    adc    rdx, r11
    adc    r8,  rcx
    adc    r9,  r15

    // Store out.im
    mov    [r12+32], rax
    mov    [r12+40], rdx
    mov    [r12+48], r8
    mov    [r12+56], r9

    add    rsp, 136
    pop    rdi
    pop    rsi
    pop    r15
    pop    r14
    pop    r13
    pop    r12
    ret
