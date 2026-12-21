use webview2_com::{Microsoft::Web::WebView2::Win32::*, WebResourceRequestedEventHandler};
use windows::core::{Interface, HSTRING};
use wry::{WebView, WebViewExtWindows};
const AD_SERVERS: &[&str] = &[
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "adnxs.com",
    "adsrvr.org",
    "adswizz.com",
    "pubmatic.com",
    "rubiconproject.com",
    "openx.net",
    "adservice.google.com",
    "securepubads.g.doubleclick.net",
    "googletagservices.com",
];
pub fn install(view: &WebView) -> windows::core::Result<()> {
    // Register filters only for dedicated third-party ad origins. Leave SoundCloud streams intact.
    unsafe {
        let core = view.controller().CoreWebView2()?;
        let env = core.cast::<ICoreWebView2_2>()?.Environment()?;
        for domain in AD_SERVERS {
            for pattern in [
                format!("https://{domain}/*"),
                format!("https://*.{domain}/*"),
            ] {
                core.AddWebResourceRequestedFilter(
                    &HSTRING::from(pattern),
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                )?;
            }
        }
        let mut token = 0;
        core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |_, evt| {
                if let Some(args) = evt {
                    let response = env.CreateWebResourceResponse(
                        None,
                        204,
                        &HSTRING::from("No Content"),
                        &HSTRING::from("Cache-Control: no-store\r\n"),
                    )?;
                    args.SetResponse(&response)?;
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}
pub fn low_memory(view: &WebView, low: bool) {
    unsafe {
        if let Ok(core) = view
            .controller()
            .CoreWebView2()
            .and_then(|c| c.cast::<ICoreWebView2_19>())
        {
            let _ = core.SetMemoryUsageTargetLevel(if low {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
            } else {
                COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
            });
        }
    }
}
