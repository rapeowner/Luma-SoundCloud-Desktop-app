//! Discord desktop Rich Presence. Only the public application identifier is needed.
use serde_json::{json, Value};
use std::{
    fs::{File, OpenOptions},
    io::{self, Read, Write},
    os::windows::io::AsRawHandle,
    sync::mpsc::{channel, RecvTimeoutError, Sender},
    time::{Duration, Instant},
};

const APP_ID: &str = "1584663552952766626";

#[link(name = "kernel32")]
extern "system" {
    fn PeekNamedPipe(
        pipe: *mut std::ffi::c_void,
        buf: *mut u8,
        len: u32,
        read: *mut u32,
        available: *mut u32,
        remaining: *mut u32,
    ) -> i32;
}

// Bound read time even if Discord is being restarted in the middle of a request.
fn read_until(file: &mut File, mut buf: &mut [u8], end: Instant) -> io::Result<()> {
    use std::ptr::null_mut;
    while !buf.is_empty() {
        if Instant::now() >= end {
            return Err(io::ErrorKind::TimedOut.into());
        }
        let mut available = 0;
        // SAFETY: the File owns the open pipe and the out parameter lives across the call.
        if unsafe {
            PeekNamedPipe(
                file.as_raw_handle(),
                null_mut(),
                0,
                null_mut(),
                &mut available,
                null_mut(),
            )
        } == 0
        {
            return Err(io::Error::last_os_error());
        }
        if available == 0 {
            std::thread::sleep(Duration::from_millis(12));
            continue;
        }
        let n = buf.len().min(available as usize);
        file.read_exact(&mut buf[..n])?;
        buf = &mut buf[n..];
    }
    Ok(())
}
fn write_frame(file: &mut File, op: u32, body: &[u8]) -> io::Result<()> {
    let mut frame = Vec::with_capacity(body.len() + 8);
    frame.extend_from_slice(&op.to_le_bytes());
    frame.extend_from_slice(&(body.len() as u32).to_le_bytes());
    frame.extend_from_slice(body);
    file.write_all(&frame)
}
fn rpc(file: &mut File, op: u32, msg: Value) -> io::Result<()> {
    write_frame(file, op, &serde_json::to_vec(&msg)?)?;
    let end = Instant::now() + Duration::from_secs(3);
    loop {
        let mut h = [0; 8];
        read_until(file, &mut h, end)?;
        let received = u32::from_le_bytes(h[..4].try_into().unwrap());
        let n = u32::from_le_bytes(h[4..].try_into().unwrap()) as usize;
        if n > 262144 {
            return Err(io::ErrorKind::InvalidData.into());
        }
        let mut data = vec![0; n];
        read_until(file, &mut data, end)?;
        match received {
            3 => {
                write_frame(file, 4, &data)?;
                continue;
            }
            4 => continue,
            1 => {}
            _ => return Err(io::ErrorKind::ConnectionAborted.into()),
        }
        let reply: Value = serde_json::from_slice(&data)?;
        if reply["evt"] == "ERROR" {
            return Err(io::Error::other("Rejected by Discord"));
        }
        if (op == 0 && reply["evt"] == "READY")
            || (op == 1 && reply["cmd"] == "SET_ACTIVITY" && reply["nonce"] == msg["nonce"])
        {
            return Ok(());
        }
    }
}
fn connect() -> io::Result<File> {
    for i in 0..10 {
        if let Ok(mut f) = OpenOptions::new()
            .read(true)
            .write(true)
            .open(format!(r"\\.\pipe\discord-ipc-{i}"))
        {
            rpc(&mut f, 0, json!({"v":1,"client_id":APP_ID}))?;
            return Ok(f);
        }
    }
    Err(io::ErrorKind::NotFound.into())
}
fn label(raw: &str) -> String {
    let mut s = raw.split_whitespace().collect::<Vec<_>>().join(" ");
    while s.len() > 126 {
        s.pop();
    }
    s
}
fn valid_cover(url: &str) -> bool {
    let Some((host, path)) = url.strip_prefix("https://").and_then(|u| u.split_once('/')) else {
        return false;
    };
    url.len() <= 256
        && matches!(
            host,
            "i1.sndcdn.com" | "i2.sndcdn.com" | "i3.sndcdn.com" | "i4.sndcdn.com"
        )
        && ["artworks-", "avatars-", "visuals-"]
            .iter()
            .any(|prefix| path.starts_with(prefix))
        && path
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_' | b'.'))
        && [".jpg", ".jpeg", ".png", ".webp"]
            .iter()
            .any(|ext| path.ends_with(ext))
}
fn activity(msg: &str) -> Value {
    let Ok(mut fields) = serde_json::from_str::<Vec<Value>>(msg) else {
        return Value::Null;
    };
    let meta = if fields.len() == 6 {
        fields.pop().unwrap()
    } else {
        Value::Null
    };
    let english = meta["english"] == true;
    let paused = meta["paused"] == true;
    let Ok((title, artist, cover, start, end)) =
        serde_json::from_value::<(String, String, String, u64, u64)>(Value::Array(fields))
    else {
        return Value::Null;
    };
    let mut title = label(&title);
    let artist = label(&artist);
    if title.is_empty() {
        return Value::Null;
    }
    if title.chars().count() == 1 {
        title = format!("♪ {title}")
    }
    let mut a = json!({"type":2,"details":title,"status_display_type":1});
    if !artist.is_empty() {
        a["state"] = json!(if artist.chars().count() == 1 {
            format!("♫ {artist}")
        } else {
            artist
        })
    }
    if paused {
        let tag = if english { "Paused" } else { "Пауза" };
        let at = meta["at"].as_str().unwrap_or_default();
        let mut line = format!("⏸ {tag}");
        if !at.is_empty() {
            line.push_str(&format!("  {at}"))
        }
        if let Some(name) = a["state"].as_str() {
            line.push_str(&format!("  ·  {name}"))
        }
        a["state"] = json!(label(&line));
        // A non-timed activity avoids Discord's empty Listening progress bar.
        a["type"] = json!(0);
    }
    let download = if english {
        "Download Luma"
    } else {
        "Скачать Luma"
    };
    a["buttons"] = json!([{"label":download,"url":"https://github.com/rapeowner/Luma-SoundCloud-Desktop-app/releases/latest"}]);
    if valid_cover(&cover) {
        a["assets"] = json!({"large_image":cover});
    }
    if let Some(path) = meta["path"].as_str().and_then(|s| s.strip_prefix('/')) {
        let parts: Vec<_> = path.trim_end_matches('/').split('/').collect();
        if path.len() < 220
            && parts.len() == 2
            && parts.iter().all(|v| {
                !v.is_empty()
                    && v.bytes()
                        .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'-' | b'_'))
            })
        {
            let url = format!("https://soundcloud.com/{}", parts.join("/"));
            a["details_url"] = json!(url);
            if a.get("assets").is_some() {
                a["assets"]["large_url"] = json!(url);
            }
        }
    }
    if !paused
        && start >= 1_000_000_000_000
        && end > start
        && end - start <= 604_800_000
        && end < 10_000_000_000_000
    {
        a["timestamps"] = json!({"start":start,"end":end});
    }
    a
}
fn publish(f: &mut File, value: &Value, nonce: u64) -> io::Result<()> {
    rpc(
        f,
        1,
        json!({"cmd":"SET_ACTIVITY","args":{"pid":std::process::id(),"activity":value},"nonce":nonce.to_string()}),
    )
}

pub fn start(notify: impl Fn(&'static str) + Send + 'static) -> Sender<String> {
    let (tx, rx) = channel::<String>();
    std::thread::spawn(move || {
        let mut pipe: Option<File> = None;
        let mut previous = String::new();
        let mut nonce = 0u64;
        let mut refreshed = Instant::now();
        loop {
            let mut msg = match rx.recv_timeout(Duration::from_secs(24)) {
                Ok(m) => m,
                Err(RecvTimeoutError::Disconnected) => break,
                Err(RecvTimeoutError::Timeout) => String::new(),
            };
            while let Ok(next) = rx.try_recv() {
                msg = next
            }
            if msg == previous && pipe.is_some() && refreshed.elapsed() < Duration::from_secs(18) {
                continue;
            }
            let mut value = activity(&msg);
            nonce += 1;
            if value.is_null() {
                if let Some(mut f) = pipe.take() {
                    let _ = publish(&mut f, &Value::Null, nonce);
                }
                previous.clear();
                continue;
            }
            if pipe.is_none() {
                match connect() {
                    Ok(f) => pipe = Some(f),
                    Err(e) => {
                        notify(if e.kind() == io::ErrorKind::NotFound {
                            "offline"
                        } else {
                            "error"
                        });
                        continue;
                    }
                }
            }
            let f = pipe.as_mut().unwrap();
            let mut result = publish(f, &value, nonce);
            let mut state = "sent";
            if result
                .as_ref()
                .is_err_and(|e| e.kind() == io::ErrorKind::Other)
                && value.get("assets").is_some()
            {
                value.as_object_mut().unwrap().remove("assets");
                nonce += 1;
                result = publish(f, &value, nonce);
                state = "basic";
            }
            if result.is_ok() {
                previous = msg;
                refreshed = Instant::now();
                notify(state);
            } else {
                pipe = None;
                notify("error");
            }
        }
    });
    tx
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn listening() {
        let a = activity(r#"["Музыка","Исполнитель","",0,0]"#);
        assert_eq!(a["details"], "Музыка");
        assert_eq!(a["state"], "Исполнитель");
        assert_eq!(a["type"], 2);
    }
    #[test]
    fn progress_and_cover() {
        let url = "https://i1.sndcdn.com/artworks-123-foo-t500x500.jpg";
        let a = activity(
            &json!(["Track", "Artist", url, 1800000000000u64, 1800000200000u64]).to_string(),
        );
        assert_eq!(a["assets"]["large_image"], url);
        assert_eq!(
            a["timestamps"]["end"].as_u64().unwrap() - a["timestamps"]["start"].as_u64().unwrap(),
            200000
        );
        let invalid = activity(
            r#"["Track","Artist","https://i1.sndcdn.com.evil.example/artworks-foo.jpg",1800000000000,1]"#,
        );
        assert!(invalid.get("assets").is_none() && invalid.get("timestamps").is_none());
        assert!(!valid_cover(&format!("{url}?private=1")));
    }
    #[test]
    fn links_and_pause() {
        let mut v = json!(["Title","Artist","https://i1.sndcdn.com/artworks-123.jpg",1800000000000u64,1800000100000u64,{"paused":true,"at":"1:00 / 2:30","path":"/artist/song"}]);
        let a = activity(&v.to_string());
        assert_eq!(
            a["assets"]["large_url"],
            "https://soundcloud.com/artist/song"
        );
        assert_eq!(a["details"], "Title");
        assert!(a["state"].as_str().unwrap().contains("Пауза"));
        assert!(a.get("timestamps").is_none() && a["assets"].get("large_text").is_none());
        assert_eq!(a["buttons"][0]["label"], "Скачать Luma");
        v[5] = json!({"path":"/artist/song/s-private","english":true});
        let a = activity(&v.to_string());
        assert!(a["assets"].get("large_url").is_none());
        assert_eq!(a["type"], 2);
        assert!(a.get("timestamps").is_some());
    }
    #[test]
    fn clears() {
        for msg in ["", "[]", r#"["  ","Artist","",0,0]"#, "invalid"] {
            assert!(activity(msg).is_null())
        }
    }
    #[test]
    fn unicode() {
        assert_eq!(label(&"я".repeat(90)).len(), 126);
        assert_eq!(label("a  \n b"), "a b");
    }
    #[test]
    #[ignore = "uses the local Discord client, clears only this test process"]
    fn desktop() {
        let mut f = connect().unwrap();
        publish(&mut f, &Value::Null, 1).unwrap()
    }
}
