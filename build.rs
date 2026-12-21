use std::{path::PathBuf, process::Command};
fn main() {
    println!("cargo:rerun-if-changed=assets/icon.ico");
    if !cfg!(windows) {
        return;
    }
    let root = PathBuf::from(std::env::var_os("ProgramFiles(x86)").unwrap_or_default())
        .join("Windows Kits/10/bin");
    let rc = std::fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .map(|d| d.path().join("x64/rc.exe"))
        .filter(|p| p.exists())
        .max()
        .unwrap_or_else(|| PathBuf::from("rc.exe"));
    let out = PathBuf::from(std::env::var_os("OUT_DIR").unwrap());
    std::fs::write(out.join("icon.rc"), "1 ICON \"assets/icon.ico\"").unwrap();
    let res = out.join("luma.res");
    if Command::new(rc)
        .arg("/nologo")
        .arg("/fo")
        .arg(&res)
        .arg(out.join("icon.rc"))
        .status()
        .is_ok_and(|s| s.success())
    {
        println!("cargo:rustc-link-arg={}", res.display())
    }
}
