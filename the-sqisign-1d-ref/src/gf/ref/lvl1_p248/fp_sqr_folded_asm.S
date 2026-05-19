.intel_syntax noprefix

.global p_plus_1
p_plus_1: .quad 0x0000000000000000, 0x0000000000000000, 0x0000000000000000, 0x0500000000000000

.macro MULADD64x256 M1, Z0, Z1, Z2, Z3, Z4, T0, T1, C
    mulx   \T0, \T1, \M1     // A0*B0
    xor    \C, \C
    adox   \Z0, \T1
    adox   \Z1, \T0  
    mulx   \T0, \T1, 8\M1    // A0*B1
    adcx   \Z1, \T1
    adox   \Z2, \T0    
    mulx   \T0, \T1, 16\M1   // A0*B2
    adcx   \Z2, \T1
    adox   \Z3, \T0
    mulx   \T0, \T1, 24\M1   // A0*B3          
    adcx   \Z3, \T1
    adox   \Z4, \T0
    adc    \Z4, 0   
.endm

.macro MULADD64x192 M1, Z0, Z1, Z2, Z3, T0, T1
    mulx   \T0, \T1, \M1     // A0*B0
    xor    rax, rax
    adox   \Z0, \T1
    adox   \Z1, \T0  
    mulx   \T0, \T1, 8\M1    // A0*B1
    adcx   \Z1, \T1
    adox   \Z2, \T0    
    mulx   \T0, \T1, 16\M1   // A0*B2
    adcx   \Z2, \T1
    adox   \Z3, \T0
    adc    \Z3, 0   
.endm

.macro FPMUL256x256 M0, M1, Z0, Z1, Z2, Z3, Z4, T0, T1           
    // [Z1:Z4] <- z = (z0 x p_plus_1 + z)/2^64
    mov    rdx, \Z0                 // rdx <- z0
    MULADD64x192 [rip+p_plus_1+8], \Z1, \Z2, \Z3, \Z4, \T0, \T1
    
    // [Z1:Z4, Z0] <- z = a01 x a1 + z 
    mov    rdx, 8\M0
    MULADD64x256 \M1, \Z1, \Z2, \Z3, \Z4, \Z0, \T0, \T1, \Z0
    // [Z2:Z4, Z0] <- z = (z0 x p_plus_1 + z)/2^64
    mov    rdx, \Z1                 // rdx <- z0
    MULADD64x192 [rip+p_plus_1+8], \Z2, \Z3, \Z4, \Z0, \T0, \T1
    
    // [Z2:Z4, Z0:Z1] <- z = a02 x a1 + z  
    mov    rdx, 16\M0
    MULADD64x256 \M1, \Z2, \Z3, \Z4, \Z0, \Z1, \T0, \T1, \Z1
    // [Z3:Z4, Z0:Z1] <- z = (z0 x p_plus_1 + z)/2^64
    mov    rdx, \Z2                // rdx <- z0
    MULADD64x192 [rip+p_plus_1+8], \Z3, \Z4, \Z0, \Z1, \T0, \T1
    
    // [Z3:Z4, Z0:Z2] <- z = a03 x a1 + z
    mov    rdx, 24\M0
    MULADD64x256 \M1, \Z3, \Z4, \Z0, \Z1, \Z2, \T0, \T1, \Z2
    // [Z4, Z0:Z2] <- z = (z0 x p_plus_1 + z)/2^64
    mov    rdx, \Z3                // rdx <- z0
    MULADD64x192 [rip+p_plus_1+8], \Z4, \Z0, \Z1, \Z2, \T0, \T1
.endm

.text
.p2align 4,,15

.global fp_sqr_asm
fp_sqr_asm: 
    push   r12
    push   r13 
    push   r14 
    push   rdi
    push   rsi

    // Windows ABI: rcx=out, rdx=a
    mov    rdi, rcx  // out
    mov    rsi, rdx  // a
    mov    rcx, rdx  // rcx points to a (b=a)

    // [r8:r12] <- z = a x b0
    mov    rdx, [rcx]
    mulx   r9, r8, [rsi]
    xor    rax, rax 
    mulx   r10, r11, [rsi+8]
    adox   r9, r11        
    mulx   r11, r12, [rsi+16]
    adox   r10, r12        
    mulx   r12, r13, [rsi+24] 
    adox   r11, r13
    adox   r12, rax 

	FPMUL256x256 [rcx], [rsi], r8, r9, r10, r11, r12, r13, r14

	// Final correction (full Montgomery reduction)
	mov    rsi, [rip+p]
	mov    rcx, [rip+p+8]
	mov    rdx, [rip+p+16]
	mov    r11, [rip+p+24]
	sub    r12, rsi
	sbb    r8, rcx
	sbb    r9, rdx
	sbb    r10, r11
	sbb    rax, 0
	and    rsi, rax
	and    rcx, rax
	and    rdx, rax
	and    r11, rax
	add    r12, rsi
	adc    r8, rcx
	adc    r9, rdx
	adc    r10, r11

    mov    [rdi], r12          
    mov    [rdi+8], r8         
    mov    [rdi+16], r9         
    mov    [rdi+24], r10  
    
    pop    rsi
    pop    rdi
    pop    r14
    pop    r13
    pop    r12
    ret

//***********************************************************************
//  Field multiplication in GF(p) - native MULX/ADCX/ADOX
//  Operation: c = a x b mod p
//  Windows x64 ABI: rcx=out, rdx=a, r8=b
//***********************************************************************
.global fp_mul_asm
fp_mul_asm:
    push   r12
    push   r13
    push   r14
    push   rdi
    push   rsi

    // Windows x64 ABI: rcx=out, rdx=a, r8=b
    mov    rdi, rcx   // rdi = out
    mov    rsi, rdx   // rsi = a
    mov    rcx, r8    // rcx = b

    // [r8:r12] <- z = a x b0
    mov    rdx, [rcx]
    mulx   r9, r8, [rsi]
    xor    rax, rax
    mulx   r10, r11, [rsi+8]
    adox   r9, r11
    mulx   r11, r12, [rsi+16]
    adox   r10, r12
    mulx   r12, r13, [rsi+24]
    adox   r11, r13
    adox   r12, rax

	FPMUL256x256 [rcx], [rsi], r8, r9, r10, r11, r12, r13, r14

	// Final correction (full Montgomery reduction)
	mov    rsi, [rip+p]
	mov    rcx, [rip+p+8]
	mov    rdx, [rip+p+16]
	mov    r11, [rip+p+24]
	sub    r12, rsi
	sbb    r8, rcx
	sbb    r9, rdx
	sbb    r10, r11
	sbb    rax, 0
	and    rsi, rax
	and    rcx, rax
	and    rdx, rax
	and    r11, rax
	add    r12, rsi
	adc    r8, rcx
	adc    r9, rdx
	adc    r10, r11

    mov    [rdi], r12
    mov    [rdi+8], r8
    mov    [rdi+16], r9
    mov    [rdi+24], r10

    pop    rsi
    pop    rdi
    pop    r14
    pop    r13
    pop    r12
    ret
