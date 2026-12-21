use std::sync::{
    atomic::{AtomicBool, Ordering},
    Arc,
};
use webview2_com::{Microsoft::Web::WebView2::Win32::*, NavigationCompletedEventHandler};
use wry::{WebView, WebViewExtWindows};

pub const HOME: &str = "https://soundcloud.com/discover";
pub const DIRECT:&str="--no-proxy-server --disable-quic --enable-features=RemoveRedirectionBitmap --autoplay-policy=no-user-gesture-required";
fn retryable(status: COREWEBVIEW2_WEB_ERROR_STATUS) -> bool {
    matches!(
        status,
        COREWEBVIEW2_WEB_ERROR_STATUS_CANNOT_CONNECT
            | COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_ABORTED
            | COREWEBVIEW2_WEB_ERROR_STATUS_CONNECTION_RESET
            | COREWEBVIEW2_WEB_ERROR_STATUS_DISCONNECTED
            | COREWEBVIEW2_WEB_ERROR_STATUS_HOST_NAME_NOT_RESOLVED
            | COREWEBVIEW2_WEB_ERROR_STATUS_SERVER_UNREACHABLE
            | COREWEBVIEW2_WEB_ERROR_STATUS_TIMEOUT
    )
}

// Retry the initial GET only. Never replay a form, sign-in or playback request.
pub fn watch_startup(
    view: &WebView,
    proxy: winit::event_loop::EventLoopProxy<super::Event>,
) -> windows::core::Result<()> {
    let done = Arc::new(AtomicBool::new(false));
    let mut retries = 0u32;
    unsafe {
        let core = view.controller().CoreWebView2()?;
        let mut token = 0;
        core.add_NavigationCompleted(
            &NavigationCompletedEventHandler::create(Box::new(move |_, args| {
                if done.load(Ordering::Acquire) {
                    return Ok(());
                }
                if let Some(args) = args {
                    let mut status = COREWEBVIEW2_WEB_ERROR_STATUS_UNKNOWN;
                    args.WebErrorStatus(&mut status)?;
                    if !retryable(status) || retries >= 2 {
                        done.store(true, Ordering::Release);
                    } else {
                        retries += 1;
                        let count = retries;
                        let proxy = proxy.clone();
                        let guard = done.clone();
                        std::thread::spawn(move || {
                            std::thread::sleep(std::time::Duration::from_secs(count as u64 * 2));
                            if !guard.load(Ordering::Acquire) {
                                let _ = proxy.send_event(super::Event::RetryHome);
                            }
                        });
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn safe_retry() {
        assert!(retryable(COREWEBVIEW2_WEB_ERROR_STATUS_TIMEOUT));
        assert!(!retryable(
            COREWEBVIEW2_WEB_ERROR_STATUS_CERTIFICATE_IS_INVALID
        ));
        assert!(!retryable(COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED));
        assert!(DIRECT
            .split_whitespace()
            .any(|arg| arg == "--no-proxy-server"));
    }
}
