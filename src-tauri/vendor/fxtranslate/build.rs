fn main() {
    println!("cargo::rustc-cfg=fast_gemm");
    println!("cargo::rerun-if-changed=build.rs");
}
