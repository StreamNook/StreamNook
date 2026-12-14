//! Seconds since boot on a clock that counts the time the machine slept and
//! never steps with the wall clock, so a batch's age is true across a suspend
//! and unmoved by a changed system time. Linux and Android read
//! CLOCK_BOOTTIME; macOS and iPhone read CLOCK_MONOTONIC, which counts sleep
//! on Darwin; Windows reads `Instant`, which counts standby and hibernate.

#[cfg(any(target_os = "linux", target_os = "android"))]
fn nanos() -> u64 {
    monotonic(libc::CLOCK_BOOTTIME)
}

#[cfg(any(target_os = "macos", target_os = "ios"))]
fn nanos() -> u64 {
    monotonic(libc::CLOCK_MONOTONIC)
}

#[cfg(unix)]
fn monotonic(clock: libc::clockid_t) -> u64 {
    let mut ts: libc::timespec = unsafe { std::mem::zeroed() };
    if unsafe { libc::clock_gettime(clock, &mut ts) } != 0 {
        return 0;
    }
    (ts.tv_sec as u64)
        .saturating_mul(1_000_000_000)
        .saturating_add(ts.tv_nsec as u64)
}

#[cfg(windows)]
fn nanos() -> u64 {
    static START: std::sync::OnceLock<std::time::Instant> = std::sync::OnceLock::new();
    START
        .get_or_init(std::time::Instant::now)
        .elapsed()
        .as_nanos() as u64
}

pub fn millis() -> u64 {
    nanos() / 1_000_000
}

pub fn seconds() -> u64 {
    nanos() / 1_000_000_000
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_clock_moves_forward_and_seconds_follow_millis() {
        let first = millis();
        std::thread::sleep(std::time::Duration::from_millis(40));
        let second = millis();
        assert!(second >= first + 30, "{first} then {second}");
        assert!(seconds() <= millis() / 1000 + 1);
    }
}
