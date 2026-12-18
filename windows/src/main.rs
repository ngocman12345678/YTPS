#![windows_subsystem = "windows"]
mod browser;
use browser::Browser;
use std::{cell::RefCell, env, fs::OpenOptions, io::Write, path::PathBuf};
use tao::{
    dpi::{LogicalSize, PhysicalSize},
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder, EventLoopProxy, EventLoopWindowTarget},
    window::{Window, WindowBuilder},
};
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2_19, ICoreWebView2_2, ICoreWebView2_3,
    COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
};
use windows::{
    core::{w, Interface, HSTRING},
    Win32::UI::{
        Shell::{SetCurrentProcessExplicitAppUserModelID, ShellExecuteW},
        WindowsAndMessaging::{MessageBoxW, MB_ICONERROR, SW_SHOW},
    },
};
use wry::{
    NewWindowResponse, WebContext, WebView, WebViewBuilder, WebViewBuilderExtWindows,
    WebViewExtWindows,
};

const HOME_PAGE: &str = "https://app.feather.tube/index.html";
const LOGIN_URL: &str = "https://accounts.google.com/ServiceLogin?service=youtube&continue=https%3A%2F%2Fwww.youtube.com%2F";

fn signed_hd() -> bool {
    ["--probe", "--retained", "--signed-hd"].iter().all(|flag| env::args().any(|arg| arg == *flag))
}

fn external(url: &str) {
    if [
        "https://www.youtube.com/",
        "https://youtube.com/",
        "https://youtu.be/",
        "https://m.youtube.com/",
    ]
    .iter()
    .any(|p| url.starts_with(p))
    {
        unsafe {
            ShellExecuteW(None, w!("open"), &HSTRING::from(url), None, None, SW_SHOW);
        }
    }
}

fn url_host(url: &str) -> Option<&str> {
    let rest = url.strip_prefix("https://")?;
    let host_port = rest.split('/').next()?;
    let host = host_port.split(':').next()?;
    if host.is_empty() {
        None
    } else {
        Some(host)
    }
}

fn is_auth_url(url: &str) -> bool {
    if url == "about:blank" {
        return true;
    }
    let Some(host) = url_host(url) else {
        return false;
    };
    let h = host.to_ascii_lowercase();
    h == "youtube.com"
        || h.ends_with(".youtube.com")
        || h == "google.com"
        || h.ends_with(".google.com")
        || h.ends_with(".gstatic.com")
        || h == "youtu.be"
}

fn is_worker_url(url: &str) -> bool {
    url == "about:blank"
        || url.starts_with("https://www.youtube.com/")
        || url.starts_with("https://consent.youtube.com/")
}

fn is_video_id(id: &str) -> bool {
    id.len() == 11
        && id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
}

fn parse_batch(body: &str) -> Option<(bool, &str)> {
    let (signed_in, data) = if let Some(d) = body.strip_prefix("list:1:") {
        (true, d)
    } else if let Some(d) = body.strip_prefix("list:0:") {
        (false, d)
    } else if let Some(d) = body.strip_prefix("list:") {
        (false, d)
    } else {
        return None;
    };
    if data.len() <= 131072
        && data
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"+/=".contains(&c))
    {
        Some((signed_in, data))
    } else {
        None
    }
}

enum Action {
    Web(String),
    FollowLink(u64, String),
    OpenLinkTab(u64, String),
    PlaybackTime(u64, u32, i32),
    Offset(u64, i32, bool),
    ProbeDocument(u64, [u64; 9]),
    WebState(u64, Option<&'static str>),
    Float(bool),
    Compact(bool),
    Drag,
    Minimize,
    Search(String),
    Home,
    Related(String),
    Login,
    Logout,
    Batch(String, u64),
    LoginDone(String),
    Cancel,
}

fn worker_window(
    target: &EventLoopWindowTarget<Action>,
    proxy: EventLoopProxy<Action>,
    serial: u64,
    player: &WebView,
    url: &str,
) -> Result<(WebView, Window), Box<dyn std::error::Error>> {
    let window = WindowBuilder::new()
        .with_visible(false)
        .with_title("Feather Tube · Đang đồng bộ")
        .with_inner_size(LogicalSize::new(1280, 800))
        .build(target)?;
    let view = WebViewBuilder::new()
        .with_environment(player.environment())
        .with_autoplay(false)
        .with_initialization_script(include_str!("../../ui/search.js"))
        .with_ipc_handler(move |request| {
            if request.uri().scheme_str() == Some("https")
                && request.uri().host() == Some("www.youtube.com")
            {
                if let Some((_, data)) = parse_batch(request.body()) {
                    let _ = proxy.send_event(Action::Batch(data.to_owned(), serial));
                }
            }
        })
        .with_navigation_handler(|url| is_worker_url(&url))
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_download_started_handler(|_, _| false)
        .with_url(url)
        .build(&window)?;
    Ok((view, window))
}

fn login_window(
    target: &EventLoopWindowTarget<Action>,
    proxy: EventLoopProxy<Action>,
    player: &WebView,
) -> Result<(WebView, Window), Box<dyn std::error::Error>> {
    let window = WindowBuilder::new()
        .with_visible(true)
        .with_title("Đăng nhập YouTube · Feather Tube")
        .with_inner_size(LogicalSize::new(920, 680))
        .build(target)?;
    let view = WebViewBuilder::new()
        .with_environment(player.environment())
        .with_autoplay(false)
        .with_initialization_script(include_str!("../../ui/search.js"))
        .with_ipc_handler(move |request| {
            if request.uri().scheme_str() == Some("https")
                && request.uri().host() == Some("www.youtube.com")
            {
                if let Some((true, data)) = parse_batch(request.body()) {
                    let _ = proxy.send_event(Action::LoginDone(data.to_owned()));
                }
            }
        })
        .with_navigation_handler(|url| is_auth_url(&url))
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_download_started_handler(|_, _| false)
        .with_url(LOGIN_URL)
        .build(&window)?;
    Ok((view, window))
}

fn clear_cookies(view: &WebView) {
    unsafe {
        if let Ok(core2) = view.webview().cast::<ICoreWebView2_2>() {
            if let Ok(mgr) = core2.CookieManager() {
                let _ = mgr.DeleteAllCookies();
            }
        }
    }
}

fn run() -> Result<(), Box<dyn std::error::Error>> {
    unsafe {
        SetCurrentProcessExplicitAppUserModelID(w!("app.feather.tube"))?;
    }
    let folder = env::current_exe()?
        .parent()
        .ok_or("Missing app directory")?
        .join("ui");
    if !folder.join("index.html").is_file() {
        return Err("Cần giải nén cả thư mục ui bên cạnh FeatherTube.exe.".into());
    }
    let event_loop = EventLoopBuilder::<Action>::with_user_event().build();
    let sender = event_loop.create_proxy();
    let worker_sender = sender.clone();
    let window = WindowBuilder::new()
        .with_title(if signed_hd() { "Feather Tube · Đo RAM · Facebook Cá nhân" } else { "Feather Tube 1.0.1" })
        .with_inner_size(if env::args().any(|a| a == "--compact") {
            LogicalSize::new(720, 480)
        } else {
            LogicalSize::new(960, 620)
        })
        .with_min_inner_size(LogicalSize::new(550, 410))
        .build(&event_loop)?;
    let mut context = WebContext::new(Some(
        PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("Missing LOCALAPPDATA")?)
            .join("FeatherTube")
            .join("Profile"),
    ));
    let probe = env::args().any(|a| a == "--probe");
    let mut browser_args = String::from("--autoplay-policy=no-user-gesture-required");
    if env::args().any(|a| a == "--jitless") {
        browser_args.push_str(" --js-flags=--jitless");
    } else if !env::args().any(|a| a == "--standard") {
        browser_args.push_str(" --js-flags=--optimize-for-size");
    }
    let mut builder = WebViewBuilder::new_with_web_context(&mut context)
        .with_additional_browser_args(browser_args)
        .with_initialization_script_for_main_only(include_str!("../../ui/embed.js"), false)
        .with_initialization_script_for_main_only(include_str!("../../ui/embed-bridge.js"), false);
    let retained_probe = probe && env::args().any(|a| a == "--retained");
    let mut log = None;
    if probe {
        let path = env::temp_dir().join(format!("FeatherTube-{}.jsonl", std::process::id()));
        log = Some(RefCell::new(
            OpenOptions::new().write(true).create_new(true).open(path)?,
        ));
        let metrics = include_str!("../../mac/probe.js").replace(
            "window.webkit.messageHandlers.stats.postMessage(JSON.stringify(stats))",
            "window.parent.postMessage({ftSample:stats},'https://app.feather.tube')",
        );
        let navigation = env::args().any(|a| matches!(a.as_str(), "--navigate-normal" | "--navigate-ultra"));
        let driver = if retained_probe {
            let quick = env::args().any(|a| a == "--quick");
            let full = env::args().any(|a| a == "--full-web");
            let twenty = env::args().any(|a| a == "--twenty");
            let scenario = if signed_hd() { include_str!("../../bench/signed.js") } else { include_str!("../../bench/retained.js") };
            format!("if(window===top && location.href==='{}')window.addEventListener('DOMContentLoaded',()=>{{window.ftQuick={};window.ftFullWeb={};window.ftTwenty={}; {} }},{{once:true}})",HOME_PAGE,quick,full,twenty,scenario)
        } else if env::args().any(|a| matches!(a.as_str(), "--keep" | "--discard")) {
            let keep = env::args().any(|a| a == "--keep");
            format!("if(window===top && location.href==='{}')window.addEventListener('DOMContentLoaded',()=>{{window.ftLiveTabs={}; {} }},{{once:true}})",HOME_PAGE,keep,include_str!("../../bench/live_tabs.js"))
        } else if navigation || env::args().any(|a| a == "--ultra" || a == "--normal") {
            let enabled = env::args().any(|a| a == "--ultra" || a == "--navigate-ultra");
            format!("if(window===top && location.href==='{}')window.addEventListener('DOMContentLoaded',()=>{{window.ftMeasureUltra={};window.ftMeasureNavigation={}; {} }},{{once:true}})",HOME_PAGE,enabled,navigation,include_str!("../../bench/ultra.js"))
        } else if env::args().any(|a| a == "--endurance") {
            format!("if(window===top && location.href==='{}')window.addEventListener('DOMContentLoaded',()=>{{ {} }},{{once:true}})",HOME_PAGE,include_str!("../../bench/endurance.js"))
        } else if env::args().any(|a| a == "--web") {
            format!("if(window===top && location.href==='{}')window.addEventListener('DOMContentLoaded',()=>{{ {} }},{{once:true}})",HOME_PAGE,include_str!("../../bench/web.js"))
        } else if env::args().any(|a| a == "--switch") {
            format!("if(window===top && location.href==='{}')window.addEventListener('DOMContentLoaded',()=>{{ {} }},{{once:true}})",HOME_PAGE,include_str!("../../ui/switch.js"))
        } else {
            include_str!("../probe.js").replace(
                "/* floating */",
                if env::args().any(|a| a == "--floating") {
                    "setFloat(true)"
                } else {
                    ""
                },
            )
        };
        builder = builder
            .with_incognito(true)
            .with_initialization_script_for_main_only("window.featherTemporaryWeb=true", true)
            .with_initialization_script(&driver)
            .with_initialization_script_for_main_only(metrics, false);
    }
    let navigation_log = if retained_probe {
        Some(log.as_ref().unwrap().borrow().try_clone()?)
    } else {
        None
    };
    let view = builder
        .with_ipc_handler(move |request| {
            if request.uri().to_string() != HOME_PAGE {
                return;
            }
            if let (Some(log), Some(row)) = (&log, request.body().strip_prefix("stats:")) {
                if row.len() < 640 && !row.contains(['\n', '\r']) {
                    let _ = writeln!(log.borrow_mut(), "{row}");
                }
                return;
            }
            let action = match request.body().as_str() {
                msg if msg.starts_with("web:") && msg.len() < 8320 => {
                    Action::Web(msg[4..].to_owned())
                }
                "sizeCompact" => Action::Compact(true),
                "sizeNormal" => Action::Compact(false),
                "cancelSearch" => Action::Cancel,
                "float" => Action::Float(true),
                "restore" => Action::Float(false),
                "drag" => Action::Drag,
                "minimize" => Action::Minimize,
                "home" => Action::Home,
                "login" => Action::Login,
                "logout" => Action::Logout,
                msg if msg.starts_with("search:") => {
                    let text = &msg[7..];
                    if text.is_empty()
                        || text.len() > 2200
                        || !text
                            .bytes()
                            .all(|b| b.is_ascii_alphanumeric() || b"%-_.!~*'()".contains(&b))
                    {
                        return;
                    }
                    Action::Search(text.to_owned())
                }
                msg if msg.starts_with("related:") => {
                    let id = &msg[8..];
                    if !is_video_id(id) {
                        return;
                    }
                    Action::Related(id.to_owned())
                }
                _ => return,
            };
            let _ = sender.send_event(action);
        })
        .with_background_color((16, 17, 25, 255))
        .with_autoplay(true)
        .with_navigation_handler(|url| {
            if url == HOME_PAGE || url == "about:blank" {
                return true;
            }
            external(&url);
            false
        })
        .with_new_window_req_handler(|url, _| {
            external(&url);
            NewWindowResponse::Deny
        })
        .with_download_started_handler(|_, _| false)
        .with_hotkeys_zoom(false)
        .with_bounds(browser::rect(&window, true))
        .build_as_child(&window)?;
    unsafe {
        let core: ICoreWebView2_3 = view.webview().cast()?;
        core.SetVirtualHostNameToFolderMapping(
            w!("app.feather.tube"),
            &HSTRING::from(folder.as_os_str()),
            COREWEBVIEW2_HOST_RESOURCE_ACCESS_KIND_DENY,
        )?;
    }
    view.load_url(HOME_PAGE)?;
    let mut web: Option<Browser> = None;
    let mut hidden_tabs = std::collections::HashMap::new();
    let mut worker: Option<(WebView, Window)> = None;
    let mut login: Option<(WebView, Window)> = None;
    let mut original = None;
    let mut minimized = false;
    let memory_api = view.webview().cast::<ICoreWebView2_19>().ok();
    let mut serial = 0u64;
    event_loop.run(move |event, target, flow| {
        let _keep = &context;
        *flow = ControlFlow::Wait;
        match event {
            Event::WindowEvent {
                window_id,
                event: WindowEvent::CloseRequested,
                ..
            } => {
                if window_id == window.id() {
                    worker = None;
                    login = None;
                    web = None;
                    hidden_tabs.clear();
                    *flow = ControlFlow::Exit;
                } else if worker.as_ref().is_some_and(|r| r.1.id() == window_id) {
                    worker = None;
                } else if login.as_ref().is_some_and(|r| r.1.id() == window_id) {
                    login = None;
                }
            }
            Event::UserEvent(Action::Web(cmd)) => {
                // Closing a background tab on YouTube must not cancel a login or search.
                if !cmd.ends_with(":forget") && !(web.is_none() && cmd.ends_with(":close")) {
                    serial += 1;
                    worker = None;
                    login = None;
                }
                Browser::command(&mut web, &mut hidden_tabs, &window, &view, worker_sender.clone(), &cmd, probe);
                if let Some(core) = &memory_api {
                    let low = minimized || web.as_ref().is_some_and(|b| b.idle_shell);
                    unsafe {
                        let _ = core.SetMemoryUsageTargetLevel(if low {
                            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                        } else {
                            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                        });
                    }
                }
            }
            Event::UserEvent(Action::ProbeDocument(id, values)) => {
                if probe && web.as_ref().is_some_and(|b| b.id == id) {
                    let _ = view.evaluate_script(&format!("benchDocument({id},{values:?})"));
                }
            }
            Event::UserEvent(Action::Offset(id, y, test)) => {
                if web.as_ref().is_some_and(|b| b.id == id) && (!test || probe) {
                    let callback = if test { "benchOffset" } else { "finishPark" };
                    let _ = view.evaluate_script(&format!("{callback}({id},{y})"));
                }
            }
            Event::UserEvent(Action::PlaybackTime(id, serial, seconds)) => {
                if web.as_ref().is_some_and(|b| b.id == id) {
                    let _ = view.evaluate_script(&format!("finishLite({id},{serial},{seconds})"));
                }
            }
            Event::UserEvent(Action::OpenLinkTab(id, url)) => {
                if let Some(b) = web.as_ref().filter(|b| b.id == id) {
                    b.open_link_tab(&view, &url);
                }
            }
            Event::UserEvent(Action::FollowLink(id, url)) => {
                if let Some(b) = web.as_mut().filter(|b| b.id == id) {
                    if b.page.load_url(&url).is_err() {
                        b.update(&view, Some("error"));
                    }
                }
            }
            Event::UserEvent(Action::WebState(id, status)) => {
                if let (Some(mut file), Some("ready")) = (navigation_log.as_ref(), status) {
                    let _ = writeln!(file, "{{\"finished\":{id}}}");
                }
                if let Some(b) = web.as_mut().filter(|b| b.id == id) {
                    b.update(&view, status);
                } else if let Some(b) = hidden_tabs.get_mut(&id) {
                    b.record_status(status);
                    if status == Some("ready") {
                        b.suspend_if_idle();
                    }
                }
            }
            Event::UserEvent(Action::Search(q)) => {
                serial += 1;
                worker.take();
                let url = format!("https://www.youtube.com/results?search_query={q}");
                match worker_window(target, worker_sender.clone(), serial, &view, &url) {
                    Ok(pair) => worker = Some(pair),
                    Err(_) => {
                        let _ = view.evaluate_script("receiveBatch('e30=')");
                    }
                }
            }
            Event::UserEvent(Action::Home) => {
                serial += 1;
                worker.take();
                match worker_window(
                    target,
                    worker_sender.clone(),
                    serial,
                    &view,
                    "https://www.youtube.com/",
                ) {
                    Ok(pair) => worker = Some(pair),
                    Err(_) => {
                        let _ = view.evaluate_script("receiveBatch('e30=')");
                    }
                }
            }
            Event::UserEvent(Action::Related(id)) => {
                serial += 1;
                worker.take();
                let url = format!("https://www.youtube.com/watch?v={id}");
                match worker_window(target, worker_sender.clone(), serial, &view, &url) {
                    Ok(pair) => worker = Some(pair),
                    Err(_) => {
                        let _ = view.evaluate_script("receiveBatch('e30=')");
                    }
                }
            }
            Event::UserEvent(Action::Login) => {
                serial += 1;
                worker.take();
                if let Some((_, ref win)) = login {
                    win.set_focus();
                } else if let Ok(pair) = login_window(target, worker_sender.clone(), &view) {
                    login = Some(pair);
                }
            }
            Event::UserEvent(Action::Logout) => {
                serial += 1;
                worker = None;
                login = None;
                clear_cookies(&view);
                let _ = view.evaluate_script("onAuthChanged(false)");
            }
            Event::UserEvent(Action::Batch(data, ticket))
                if worker.is_some() && ticket == serial =>
            {
                worker = None;
                let _ = view.evaluate_script(&format!("receiveBatch('{data}')"));
            }
            Event::UserEvent(Action::LoginDone(data)) if login.is_some() => {
                login = None;
                window.set_focus();
                let _ = view.evaluate_script(&format!("receiveBatch('{data}')"));
            }
            Event::UserEvent(Action::Cancel) => {
                serial += 1;
                worker = None;
            }
            Event::WindowEvent {
                window_id,
                event: WindowEvent::Resized(size),
                ..
            } if window_id == window.id() => {
                // Never suspend the player. Keep an idle shell at low memory while browsing.
                let hidden = window.is_minimized() || size.width == 0 || size.height == 0;
                if !hidden {
                    let _ = view.set_bounds(browser::rect(&window, true));
                    if let Some(b) = &web {
                        let _ = b
                            .page
                            .set_bounds(browser::rect(&window, false));
                    }
                }
                if hidden != minimized {
                    if let Some(b) = &web {
                        b.memory(hidden);
                    }
                    minimized = hidden;
                    if let Some(core) = &memory_api {
                        let level = if hidden || web.as_ref().is_some_and(|b| b.idle_shell) {
                            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                        } else {
                            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                        };
                        unsafe {
                            let _ = core.SetMemoryUsageTargetLevel(level);
                        }
                    }
                }
                if original.is_some() && !hidden {
                    let target_h = ((size.width as f64) * 9.0 / 16.0).round() as u32;
                    if (size.height as i64 - target_h as i64).abs() > 2 {
                        window.set_inner_size(PhysicalSize::new(size.width, target_h.max(180)));
                    }
                }
            }
            Event::UserEvent(Action::Drag) if original.is_some() => {
                let _ = window.drag_window();
            }
            Event::UserEvent(Action::Minimize) => {
                window.set_minimized(true);
            }
            Event::UserEvent(Action::Compact(on)) if original.is_none() => {
                window.set_maximized(false);
                window.set_inner_size(if on {
                    LogicalSize::new(720, 480)
                } else {
                    LogicalSize::new(960, 620)
                });
            }
            Event::UserEvent(Action::Float(on)) => {
                if on && original.is_none() {
                    original = Some((
                        window.inner_size(),
                        window.outer_position().ok(),
                        window.is_maximized(),
                    ));
                    window.set_maximized(false);
                    window.set_decorations(false);
                    window.set_min_inner_size(Some(LogicalSize::new(320, 180)));
                    window.set_inner_size(LogicalSize::new(480, 270));
                    window.set_always_on_top(true);
                } else if !on {
                    if let Some((size, pos, maximized)) = original.take() {
                        window.set_always_on_top(false);
                        window.set_decorations(true);
                        window.set_min_inner_size(Some(LogicalSize::new(550, 410)));
                        window.set_inner_size(size);
                        if let Some(p) = pos {
                            window.set_outer_position(p)
                        }
                        window.set_maximized(maximized);
                    }
                }
            }
            _ => {}
        }
    })
}
fn main() {
    if let Err(e) = run() {
        let text = HSTRING::from(format!(
            "Không mở được ứng dụng. Kiểm tra Microsoft Edge WebView2 Runtime.\n{e}"
        ));
        unsafe {
            MessageBoxW(None, &text, w!("Feather Tube"), MB_ICONERROR);
        }
    }
}
