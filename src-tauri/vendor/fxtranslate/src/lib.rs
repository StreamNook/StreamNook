//! Firefox's translation engine: loads a marian int8 model and its vocabularies
//! from memory and translates text on one thread. See STREAMNOOK-VENDOR.md for
//! what differs from upstream.

#[cfg(test)]
mod compare;
pub mod engine;
pub mod gemm;
pub mod model;
pub mod ops;
pub mod segment;
pub mod shortlist;
pub mod spm;
pub mod trace;
pub mod weights;
