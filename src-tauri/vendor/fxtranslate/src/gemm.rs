//! Exact int8 matrix multiply for the shifted int8 affine, in plain Rust with the
//! processor's fast instructions picked at run time.
//!
//! Every backend computes the same integers as [`crate::ops::intgemm_affine`], so a
//! sentence translates to the same text on every device.

const COLS: usize = 8;
const BLOCK: usize = 32;
const SHIFT: i32 = 127;

type GroupDot = unsafe fn(*const i8, *const i8, usize) -> [i32; COLS];

#[derive(Clone, Copy)]
struct Backend {
    name: &'static str,
    group_dot: GroupDot,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kernel {
    Scalar,
    #[cfg(target_arch = "x86_64")]
    Ssse3,
    #[cfg(target_arch = "x86_64")]
    Avx2,
    #[cfg(target_arch = "aarch64")]
    Neon,
    #[cfg(target_arch = "aarch64")]
    DotProd,
}

impl Kernel {
    pub fn available() -> Vec<Kernel> {
        #[allow(unused_mut)]
        let mut kernels = vec![Kernel::Scalar];
        #[cfg(target_arch = "x86_64")]
        {
            if std::arch::is_x86_feature_detected!("ssse3") {
                kernels.push(Kernel::Ssse3);
            }
            if std::arch::is_x86_feature_detected!("avx2") {
                kernels.push(Kernel::Avx2);
            }
        }
        #[cfg(target_arch = "aarch64")]
        {
            kernels.push(Kernel::Neon);
            if std::arch::is_aarch64_feature_detected!("dotprod") {
                kernels.push(Kernel::DotProd);
            }
        }
        kernels
    }

    pub fn best() -> Kernel {
        *Kernel::available().last().expect("scalar is always available")
    }

    fn backend(self) -> Backend {
        match self {
            Kernel::Scalar => Backend { name: "scalar", group_dot: scalar::group_dot },
            #[cfg(target_arch = "x86_64")]
            Kernel::Ssse3 => Backend { name: "ssse3", group_dot: x86::group_dot_ssse3 },
            #[cfg(target_arch = "x86_64")]
            Kernel::Avx2 => Backend { name: "avx2", group_dot: x86::group_dot_avx2 },
            #[cfg(target_arch = "aarch64")]
            Kernel::Neon => Backend { name: "neon", group_dot: arm::group_dot_neon },
            #[cfg(target_arch = "aarch64")]
            Kernel::DotProd => Backend { name: "dotprod", group_dot: arm::group_dot_dotprod },
        }
    }
}

pub fn backend() -> &'static str {
    Kernel::best().backend().name
}

/// An int8 weight packed eight columns at a time, 32 bytes per column per step.
pub struct PreparedB {
    packed: Vec<i8>,
    shift: Vec<i32>,
    n: usize,
    k: usize,
    backend: Backend,
}

impl PreparedB {
    /// Packs a row-major transposed weight `[n, k]`. Returns `None` when `k` is not a
    /// multiple of 32 or a weight is -128, where the scalar affine must be used.
    pub fn new(b_transposed: &[i8], n: usize, k: usize) -> Option<PreparedB> {
        PreparedB::with_kernel(b_transposed, n, k, Kernel::best())
    }

    pub fn with_kernel(b: &[i8], n: usize, k: usize, kernel: Kernel) -> Option<PreparedB> {
        assert_eq!(b.len(), n * k, "B length must be n * k");
        if k == 0 || k % BLOCK != 0 || b.contains(&i8::MIN) {
            return None;
        }
        let groups = n.div_ceil(COLS);
        let mut packed = vec![0i8; groups * COLS * k];
        let mut shift = Vec::with_capacity(n);
        for (col, row) in b.chunks_exact(k).enumerate() {
            for (block, bytes) in row.chunks_exact(BLOCK).enumerate() {
                let at = Self::offset(k, col, block);
                packed[at..at + BLOCK].copy_from_slice(bytes);
            }
            shift.push(SHIFT * row.iter().map(|&w| w as i32).sum::<i32>());
        }
        Some(PreparedB { packed, shift, n, k, backend: kernel.backend() })
    }

    fn offset(k: usize, col: usize, block: usize) -> usize {
        (col / COLS) * COLS * k + (block * COLS + col % COLS) * BLOCK
    }

    /// `out[m, n] = unquant * (A[m, k] . W[k, n]) + bias[n]` for shifted uint8 `a`.
    pub fn matmul_into(&self, a: &[u8], m: usize, unquant: f32, bias: &[f32], out: &mut Vec<f32>) {
        assert_eq!(a.len(), m * self.k, "A length must be m * k");
        assert_eq!(bias.len(), self.n, "bias length must be n");
        out.clear();
        out.resize(m * self.n, 0.0);
        let signed: Vec<i8> = a.iter().map(|&x| (x as i32 - SHIFT) as i8).collect();
        debug_assert!(a.iter().all(|&x| x != u8::MAX));
        let blocks = self.k / BLOCK;
        for (group, b) in self.packed.chunks_exact(COLS * self.k).enumerate() {
            let first = group * COLS;
            let cols = COLS.min(self.n - first);
            for (row, a_row) in signed.chunks_exact(self.k).enumerate() {
                // SAFETY: `a_row` holds `blocks * 32` bytes and `b` holds eight times that;
                // the backend was chosen only after its instructions were detected.
                let acc = unsafe { (self.backend.group_dot)(a_row.as_ptr(), b.as_ptr(), blocks) };
                let target = &mut out[row * self.n + first..][..cols];
                for (i, slot) in target.iter_mut().enumerate() {
                    let col = first + i;
                    *slot = unquant * (acc[i] + self.shift[col]) as f32 + bias[col];
                }
            }
        }
    }

    /// Copies logical row `id` of the weight back out of the packed layout.
    pub fn read_row(&self, id: usize, out: &mut [i8]) {
        assert_eq!(out.len(), self.k, "out length must be k");
        assert!(id < self.n, "row id {id} out of range (n = {})", self.n);
        for (block, bytes) in out.chunks_exact_mut(BLOCK).enumerate() {
            let at = Self::offset(self.k, id, block);
            bytes.copy_from_slice(&self.packed[at..at + BLOCK]);
        }
    }
}

mod scalar {
    use super::{BLOCK, COLS};

    /// # Safety
    /// `a` must hold `blocks * 32` bytes and `b` eight times that.
    pub unsafe fn group_dot(a: *const i8, b: *const i8, blocks: usize) -> [i32; COLS] {
        let a = std::slice::from_raw_parts(a, blocks * BLOCK);
        let b = std::slice::from_raw_parts(b, blocks * BLOCK * COLS);
        let mut acc = [0i32; COLS];
        for (a_block, b_block) in a.chunks_exact(BLOCK).zip(b.chunks_exact(BLOCK * COLS)) {
            for (slot, col) in acc.iter_mut().zip(b_block.chunks_exact(BLOCK)) {
                *slot += a_block.iter().zip(col).map(|(&x, &w)| x as i32 * w as i32).sum::<i32>();
            }
        }
        acc
    }
}

#[cfg(target_arch = "x86_64")]
mod x86 {
    use super::{BLOCK, COLS};
    use std::arch::x86_64::*;

    /// # Safety
    /// Needs AVX2. `a` must hold `blocks * 32` bytes and `b` eight times that.
    #[target_feature(enable = "avx2")]
    pub unsafe fn group_dot_avx2(a: *const i8, b: *const i8, blocks: usize) -> [i32; COLS] {
        let ones = _mm256_set1_epi16(1);
        let mut acc = [_mm256_setzero_si256(); COLS];
        for block in 0..blocks {
            let a_signed = _mm256_loadu_si256(a.add(block * BLOCK).cast());
            let a_abs = _mm256_abs_epi8(a_signed);
            let b_block = b.add(block * BLOCK * COLS);
            for (col, slot) in acc.iter_mut().enumerate() {
                let w = _mm256_loadu_si256(b_block.add(col * BLOCK).cast());
                let pairs = _mm256_maddubs_epi16(a_abs, _mm256_sign_epi8(w, a_signed));
                *slot = _mm256_add_epi32(*slot, _mm256_madd_epi16(pairs, ones));
            }
        }
        let quad = |i: usize| {
            _mm256_hadd_epi32(
                _mm256_hadd_epi32(acc[i], acc[i + 1]),
                _mm256_hadd_epi32(acc[i + 2], acc[i + 3]),
            )
        };
        let (low, high) = (quad(0), quad(4));
        let sums = _mm256_add_epi32(
            _mm256_permute2x128_si256::<0x20>(low, high),
            _mm256_permute2x128_si256::<0x31>(low, high),
        );
        let mut out = [0i32; COLS];
        _mm256_storeu_si256(out.as_mut_ptr().cast(), sums);
        out
    }

    /// # Safety
    /// Needs SSSE3. `a` must hold `blocks * 32` bytes and `b` eight times that.
    #[target_feature(enable = "ssse3")]
    pub unsafe fn group_dot_ssse3(a: *const i8, b: *const i8, blocks: usize) -> [i32; COLS] {
        const HALF: usize = BLOCK / 2;
        let ones = _mm_set1_epi16(1);
        let mut acc = [_mm_setzero_si128(); COLS];
        for block in 0..blocks {
            let b_block = b.add(block * BLOCK * COLS);
            for half in 0..2 {
                let a_signed = _mm_loadu_si128(a.add(block * BLOCK + half * HALF).cast());
                let a_abs = _mm_abs_epi8(a_signed);
                for (col, slot) in acc.iter_mut().enumerate() {
                    let w = _mm_loadu_si128(b_block.add(col * BLOCK + half * HALF).cast());
                    let pairs = _mm_maddubs_epi16(a_abs, _mm_sign_epi8(w, a_signed));
                    *slot = _mm_add_epi32(*slot, _mm_madd_epi16(pairs, ones));
                }
            }
        }
        let mut out = [0i32; COLS];
        for (i, quad) in acc.chunks_exact(4).enumerate() {
            let sums = _mm_hadd_epi32(_mm_hadd_epi32(quad[0], quad[1]), _mm_hadd_epi32(quad[2], quad[3]));
            _mm_storeu_si128(out.as_mut_ptr().add(i * 4).cast(), sums);
        }
        out
    }
}

#[cfg(target_arch = "aarch64")]
mod arm {
    use super::{BLOCK, COLS};
    use std::arch::aarch64::*;
    use std::arch::asm;

    const HALF: usize = BLOCK / 2;

    /// # Safety
    /// Needs the dot product extension. `a` must hold `blocks * 32` bytes and `b` eight
    /// times that.
    #[target_feature(enable = "neon,dotprod")]
    pub unsafe fn group_dot_dotprod(a: *const i8, b: *const i8, blocks: usize) -> [i32; COLS] {
        let mut acc = [vdupq_n_s32(0); COLS];
        for block in 0..blocks {
            let b_block = b.add(block * BLOCK * COLS);
            for half in 0..2 {
                let x = vld1q_s8(a.add(block * BLOCK + half * HALF));
                for (col, slot) in acc.iter_mut().enumerate() {
                    let w = vld1q_s8(b_block.add(col * BLOCK + half * HALF));
                    asm!(
                        "sdot {acc:v}.4s, {x:v}.16b, {w:v}.16b",
                        acc = inout(vreg) *slot,
                        x = in(vreg) x,
                        w = in(vreg) w,
                        options(pure, nomem, nostack, preserves_flags),
                    );
                }
            }
        }
        acc.map(|v| vaddvq_s32(v))
    }

    /// # Safety
    /// `a` must hold `blocks * 32` bytes and `b` eight times that.
    #[target_feature(enable = "neon")]
    pub unsafe fn group_dot_neon(a: *const i8, b: *const i8, blocks: usize) -> [i32; COLS] {
        let mut acc = [vdupq_n_s32(0); COLS];
        for block in 0..blocks {
            let b_block = b.add(block * BLOCK * COLS);
            for half in 0..2 {
                let x = vld1q_s8(a.add(block * BLOCK + half * HALF));
                for (col, slot) in acc.iter_mut().enumerate() {
                    let w = vld1q_s8(b_block.add(col * BLOCK + half * HALF));
                    let low = vmull_s8(vget_low_s8(x), vget_low_s8(w));
                    let pairs = vmlal_high_s8(low, x, w);
                    *slot = vpadalq_s16(*slot, pairs);
                }
            }
        }
        acc.map(|v| vaddvq_s32(v))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct Lcg(u64);

    impl Lcg {
        fn next(&mut self) -> u64 {
            self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            self.0 >> 33
        }
        fn weight(&mut self) -> i8 {
            (self.next() % 255) as i32 as i8 as i32 as i8
        }
    }

    fn case(m: usize, n: usize, k: usize, extreme: bool) -> (Vec<u8>, Vec<i8>, Vec<f32>) {
        let mut rng = Lcg((m * 31 + n * 7 + k) as u64);
        let a = (0..m * k)
            .map(|_| if extreme { if rng.next() % 2 == 0 { 254 } else { 0 } } else { (rng.next() % 255) as u8 })
            .collect();
        let b = (0..n * k)
            .map(|_| {
                let w = if extreme { if rng.next() % 2 == 0 { 127 } else { -127 } } else { rng.weight() };
                w.max(-127)
            })
            .collect();
        let bias = (0..n).map(|_| rng.next() as f32 / 1e9 - 2.0).collect();
        (a, b, bias)
    }

    #[test]
    fn every_kernel_matches_the_scalar_reference_bit_for_bit() {
        for kernel in Kernel::available() {
            for (m, n, k) in [(1, 1, 32), (3, 8, 64), (5, 9, 384), (2, 31, 512), (7, 100, 1536), (1, 320, 2048)] {
                for extreme in [false, true] {
                    let (a, b, bias) = case(m, n, k, extreme);
                    let packed = PreparedB::with_kernel(&b, n, k, kernel).expect("packs");
                    let mut out = Vec::new();
                    packed.matmul_into(&a, m, 0.0137, &bias, &mut out);
                    let reference = crate::ops::intgemm_affine(&a, m, k, &b, n, 0.0137, &bias);
                    assert_eq!(out, reference, "{kernel:?} m={m} n={n} k={k} extreme={extreme}");
                }
            }
        }
    }

    #[test]
    fn saturating_pairs_stay_exact() {
        let (n, k) = (8, 32);
        let a = vec![254u8; k];
        let b = vec![127i8; n * k];
        for kernel in Kernel::available() {
            let mut out = Vec::new();
            PreparedB::with_kernel(&b, n, k, kernel).unwrap().matmul_into(&a, 1, 1.0, &[0.0; 8], &mut out);
            assert_eq!(out, vec![(254 * 127 * k) as f32; n], "{kernel:?}");
        }
    }

    #[test]
    fn rows_read_back_unchanged() {
        let (_, b, _) = case(1, 21, 96, false);
        let packed = PreparedB::new(&b, 21, 96).unwrap();
        let mut row = vec![0i8; 96];
        for id in 0..21 {
            packed.read_row(id, &mut row);
            assert_eq!(row, b[id * 96..(id + 1) * 96]);
        }
    }

    #[test]
    fn unsupported_weights_fall_back() {
        assert!(PreparedB::new(&[1; 40], 1, 40).is_none());
        let mut b = vec![1i8; 32];
        b[7] = i8::MIN;
        assert!(PreparedB::new(&b, 1, 32).is_none());
    }
}
