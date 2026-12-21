#![windows_subsystem = "windows"]
use winit::platform::windows::{
    Color, CornerPreference, WindowAttributesExtWindows, WindowExtWindows,
};
mod discord;
mod network;
mod promotions;
use std::path::PathBuf;
use winit::{
    application::ApplicationHandler as AH,
    dpi::LogicalSize,
    event::WindowEvent,
    event_loop::{ActiveEventLoop, EventLoop},
    window::{Icon, Theme, Window, WindowId},
};
use wry::{WebView, WebViewBuilder, WebViewBuilderExtWindows};

enum Event {
    Exit,
    RetryHome,
    Discord(&'static str),
}
struct App {
    proxy: winit::event_loop::EventLoopProxy<Event>,
    view: Option<WebView>,
    w: Option<std::rc::Rc<Window>>,
}
fn style() -> String {
    let css = include_str!("style.css");
    format!(
        r#"(()=>{{
 if(window.top!==window||!['soundcloud.com','www.soundcloud.com'].includes(location.hostname))return;
 function install(){{
 if(!document.documentElement)return false;
 const s=document.createElement('style');s.id="luma-glass";s.textContent={css:?};
 (document.head||document.documentElement).appendChild(s);
 return true;
 }}
 if(!install())document.addEventListener('DOMContentLoaded',install,{{once:true}});
 }})();"#
    )
}
impl AH<Event> for App {
    fn resumed(&mut self, el: &ActiveEventLoop) {
        if self.w.is_some() {
            return;
        }
        let im = image::load_from_memory(include_bytes!("../assets/icon.png"))
            .unwrap()
            .to_rgba8();
        let icon = Icon::from_rgba(im.into_raw(), 256, 256).ok();
        let spec = Window::default_attributes()
            .with_title("Luma")
            .with_window_icon(icon)
            .with_theme(Some(Theme::Dark))
            .with_inner_size(LogicalSize::new(1300., 800.))
            .with_min_inner_size(LogicalSize::new(1020., 610.))
            .with_corner_preference(CornerPreference::Round)
            .with_title_background_color(Some(Color::from_rgb(34, 30, 54)));
        let w = std::rc::Rc::new(el.create_window(spec).unwrap());
        let bar = w.clone();
        let app = self.proxy.clone();
        let dc = discord::start(move |state| {
            let _ = app.send_event(Event::Discord(state));
        });
        let nav = w.clone();
        let dir = std::env::var_os("LOCALAPPDATA")
            .map(PathBuf::from)
            .unwrap_or_else(std::env::temp_dir)
            .join("Luma/WebView");
        let mut profile = wry::WebContext::new(Some(dir));
        let proxy = self.proxy.clone();
        let b = WebViewBuilder::with_web_context(&mut profile)
            .with_theme(wry::Theme::Dark)
            // Applies only to this WebView2 process. No system proxy, tunnel or helper.
            .with_additional_browser_args(network::DIRECT)
            .with_background_color((18, 17, 28, 255))
            .with_initialization_script(&style())
            .with_initialization_script(include_str!("desktop.js"))
            .with_initialization_script(include_str!("glass.js"))
            .with_initialization_script(include_str!("presence.js"))
            .with_navigation_handler(move |_| {
                nav.set_decorations(true);
                true
            })
            .with_initialization_script(include_str!("motion.js"))
            .with_initialization_script(include_str!("frame.js"))
            .with_ipc_handler(move |req| {
                if req.uri().host() != Some("soundcloud.com")
                    && req.uri().host() != Some("www.soundcloud.com")
                {
                    return;
                }
                if let Some(data) = req.body().strip_prefix("presence:") {
                    if data.len() < 4096 {
                        let _ = dc.send(data.into());
                    }
                    return;
                }
                use winit::window::ResizeDirection::*;
                match req.body().as_str() {
                    "ready" => bar.set_decorations(false),
                    "min" => bar.set_minimized(true),
                    "max" => bar.set_maximized(!bar.is_maximized()),
                    "drag" => {
                        let _ = bar.drag_window();
                    }
                    "close" => {
                        let _ = proxy.send_event(Event::Exit);
                    }
                    s => {
                        if let Some(d) = match s {
                            "n" => Some(North),
                            "s" => Some(South),
                            "e" => Some(East),
                            "w" => Some(West),
                            "ne" => Some(NorthEast),
                            "nw" => Some(NorthWest),
                            "se" => Some(SouthEast),
                            "sw" => Some(SouthWest),
                            _ => None,
                        } {
                            let _ = bar.drag_resize_window(d);
                        }
                    }
                }
                let colors = [
                    (39, 34, 65),
                    (14, 39, 58),
                    (60, 30, 44),
                    (18, 44, 37),
                    (16, 25, 55),
                    (30, 30, 37),
                ];
                if let Some(&(r, g, b)) = req
                    .body()
                    .strip_prefix("theme:")
                    .and_then(|n| n.parse::<usize>().ok())
                    .and_then(|i| colors.get(i))
                {
                    bar.set_title_background_color(Some(Color::from_rgb(r, g, b)));
                }
            });
        let v = b.build(&*w).unwrap();
        let _ = promotions::install(&v);
        let _ = network::watch_startup(&v, self.proxy.clone());
        let _ = v.load_url(network::HOME);
        self.view = Some(v);
        self.w = Some(w);
    }
    fn user_event(&mut self, el: &ActiveEventLoop, event: Event) {
        match event {
            Event::Exit => el.exit(),
            Event::RetryHome => {
                if let Some(v) = &self.view {
                    let _ = v.load_url(network::HOME);
                }
            }
            Event::Discord(state) => {
                if let Some(view) = &self.view {
                    let _ = view.evaluate_script(&format!("window.dispatchEvent(new CustomEvent('luma-presence',{{detail:{state:?}}}))"));
                }
            }
        }
    }
    fn window_event(&mut self, e: &ActiveEventLoop, _: WindowId, ev: WindowEvent) {
        match ev {
            WindowEvent::CloseRequested => e.exit(),
            WindowEvent::Focused(f) => {
                if let Some(view) = &self.view {
                    promotions::low_memory(view, !f)
                }
            }
            _ => {}
        }
    }
}
fn main() {
    let el = EventLoop::<Event>::with_user_event().build().unwrap();
    let proxy = el.create_proxy();
    el.run_app(&mut App {
        proxy,
        w: None,
        view: None,
    })
    .unwrap();
}
