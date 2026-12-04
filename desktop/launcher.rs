// The API service needs a regular Node executable for its own child workers.
#![cfg_attr(windows, windows_subsystem = "windows")]
use std::{env, io, path::PathBuf, process::Command};

fn launch() -> io::Result<i32> {
    let executable = env::current_exe()?;
    let base = executable.parent().ok_or_else(|| io::Error::other("Missing executable directory"))?;
    let resources: PathBuf = if cfg!(target_os = "macos") {
        base.join("../Resources")
    } else {
        base.join("resources")
    };
    let node = if cfg!(windows) { "node.exe" } else { "node" };
    let mut command = Command::new(resources.join(node));
    command.arg(resources.join("app/desktop/main.mjs")).args(env::args_os().skip(1));
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        Err(command.exec())
    }
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        Ok(command.creation_flags(0x08000000).status()?.code().unwrap_or(1))
    }
}

fn main() {
    match launch() {
        Ok(code) => std::process::exit(code),
        Err(error) => { eprintln!("Local API: {error}"); std::process::exit(1); }
    }
}
