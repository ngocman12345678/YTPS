use super::{
    Action, EventLoopProxy, Interface, WebView, WebViewBuilder, WebViewBuilderExtWindows,
    WebViewExtWindows, Window,
};
use std::collections::HashMap;
use url::Url;
use webview2_com::{
    Microsoft::Web::WebView2::Win32::{ICoreWebView2_3, ICoreWebView2_8},
    TrySuspendCompletedHandler,
};
use webview2_com::{
    take_pwstr,
    Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_22, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE,
        COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT,
        COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
    },
    WebResourceRequestedEventHandler,
};
use webview2_com::{
    ContextMenuRequestedEventHandler, CustomItemSelectedEventHandler,
    Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Environment9, ICoreWebView2_11, COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND_COMMAND,
    },
};
use webview2_com::{
    HistoryChangedEventHandler,
    Microsoft::Web::WebView2::Win32::COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED,
    Microsoft::Web::WebView2::Win32::{
        ICoreWebView2Environment10, ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
    },
    NavigationCompletedEventHandler, NavigationStartingEventHandler,
    NewWindowRequestedEventHandler, SourceChangedEventHandler,
};
use windows::core::{w, BOOL, HSTRING, PWSTR};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetKeyState, VK_CONTROL};

const DOMAINS: &str = include_str!("../../ui/filters.txt");
fn blocked(uri: &str) -> bool {
    let Ok(url) = Url::parse(uri) else {
        return false;
    };
    let Some(host) = url.host_str() else {
        return false;
    };
    let host = host.trim_end_matches('.');
    DOMAINS.split_ascii_whitespace().any(|d| {
        host == d
            || host
                .strip_suffix(d)
                .is_some_and(|prefix| prefix.ends_with('.'))
    })
}

fn install_filter(page: &WebView, ads: bool, saver: bool, github: bool) -> Result<(), Box<dyn std::error::Error>> {
    let core = page.webview();
    let env = page.environment();
    unsafe {
        let modern = core.cast::<ICoreWebView2_22>().ok();
        if github {
            core.AddWebResourceRequestedFilter(w!("https://github.githubassets.com/assets/*"), COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT)?;
        }
        if saver {
            for context in [COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE] {
                core.AddWebResourceRequestedFilter(w!("*"), context)?;
            }
        }
        for domain in DOMAINS.split_ascii_whitespace().filter(|_| ads) {
            let filter = HSTRING::from(format!("*://*{domain}*"));
            if let Some(api) = &modern {
                api.AddWebResourceRequestedFilterWithRequestSourceKinds(
                    &filter,
                    COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL,
                    COREWEBVIEW2_WEB_RESOURCE_REQUEST_SOURCE_KINDS_ALL,
                )?;
            } else {
                core.AddWebResourceRequestedFilter(&filter, COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL)?;
            }
        }
        let mut token = 0;
        core.add_WebResourceRequested(
            &WebResourceRequestedEventHandler::create(Box::new(move |_, args| {
                if let Some(args) = args {
                    let mut raw = PWSTR::null();
                    args.Request()?.Uri(&mut raw)?;
                    let uri = take_pwstr(raw);
                    let mut context = COREWEBVIEW2_WEB_RESOURCE_CONTEXT_ALL;
                    if saver || github { args.ResourceContext(&mut context)?; }
                    let github_script = github && context == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_SCRIPT
                        && uri.starts_with("https://github.githubassets.com/assets/");
                    let heavy = context == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_FONT
                        || context == COREWEBVIEW2_WEB_RESOURCE_CONTEXT_IMAGE;
                    if github_script || (ads && blocked(&uri)) || (saver && heavy && (uri.starts_with("https://") || uri.starts_with("http://"))) {
                        let response = env.CreateWebResourceResponse(
                            None,
                            403,
                            w!("Filtered"),
                            w!("Cache-Control: no-store"),
                        )?;
                        args.SetResponse(&response)?;
                    }
                }
                Ok(())
            })),
            &mut token,
        )?;
    }
    Ok(())
}
use wry::{
    dpi::{PhysicalPosition, PhysicalSize},
    Rect,
};

fn allowed(raw: &str) -> bool {
    raw.len() <= 8192
        && Url::parse(raw).is_ok_and(|url| {
            url.scheme() == "https"
                && url.username().is_empty()
                && url.password().is_none()
                && url
                    .host_str()
                    .is_some_and(|host| host.trim_end_matches('.') != "app.feather.tube")
        })
}
fn secure_link(raw: &str) -> Option<String> {
    let mut url = Url::parse(raw).ok()?;
    // URL parsing already normalizes the default HTTP port.
    if url.scheme() != "http" || url.port().is_some() {
        return None;
    }
    url.set_scheme("https").ok()?;
    allowed(url.as_str()).then(|| url.into())
}

fn tab_link(raw: &str) -> Option<String> {
    if allowed(raw) {
        Some(raw.to_owned())
    } else {
        secure_link(raw)
    }
}

// Keep the normal copy/share entries. Capture the link in this menu only.
fn install_tab_menu(
    page: &WebView,
    events: EventLoopProxy<Action>,
    id: u64,
) -> windows::core::Result<()> {
    let api = page.webview().cast::<ICoreWebView2_11>()?;
    let env = page.environment().cast::<ICoreWebView2Environment9>()?;
    unsafe {
        let mut token = 0;
        api.add_ContextMenuRequested(
            &ContextMenuRequestedEventHandler::create(Box::new(move |_, args| {
                let Some(args) = args else { return Ok(()) };
                let target = args.ContextMenuTarget()?;
                let mut has_link = BOOL::default();
                target.HasLinkUri(&mut has_link)?;
                if !has_link.as_bool() {
                    return Ok(());
                }
                let mut raw = PWSTR::null();
                target.LinkUri(&mut raw)?;
                let Some(url) = tab_link(&take_pwstr(raw)) else {
                    return Ok(());
                };
                let item = env.CreateContextMenuItem(
                    w!("Mở liên kết trong tab mới"),
                    None,
                    COREWEBVIEW2_CONTEXT_MENU_ITEM_KIND_COMMAND,
                )?;
                let events = events.clone();
                let mut selected = 0;
                item.add_CustomItemSelected(
                    &CustomItemSelectedEventHandler::create(Box::new(move |_, _| {
                        let _ = events.send_event(Action::OpenLinkTab(id, url.clone()));
                        Ok(())
                    })),
                    &mut selected,
                )?;
                args.MenuItems()?.InsertValueAtIndex(0, &item)
            })),
            &mut token,
        )
    }
}

// The player shell always covers the window. A web tab covers only the
// client area below the shared tab strip and address bar.
pub fn rect(win: &Window, shell: bool) -> Rect {
    let size = win.inner_size();
    let top = if shell { 0 } else { (112.0 * win.scale_factor()).round() as u32 };
    Rect {
        position: PhysicalPosition::new(0, top as i32).into(),
        size: PhysicalSize::new(size.width, size.height.saturating_sub(top)).into(),
    }
}

// These names are scoped to the application's WebView2 user data folder.
// Neither a URL nor an editable label may choose a storage directory.
fn profile_name(id: &str, probe: bool) -> Option<String> {
    if id != "main" && !(id.len() == 13 && id.bytes().all(|b| b.is_ascii_digit())) {
        return None;
    }
    let prefix = if probe { "FeatherProbe" } else { "FeatherWeb" };
    Some(format!("{prefix}-{id}"))
}

pub struct Browser {
    profile: String,
    ultra: bool,
    pub idle_shell: bool,
    pub id: u64,
    pub page: WebView,
    status: &'static str,
}
impl Browser {
    pub fn open_link_tab(&self, shell: &WebView, url: &str) {
        if !allowed(url) {
            return;
        }
        let encoded: String = url::form_urlencoded::byte_serialize(url.as_bytes()).collect();
        let _ = shell.evaluate_script(&format!(
            "openLinkTab({},decodeURIComponent('{}'))",
            self.id, encoded
        ));
    }

    fn new(
        win: &Window,
        shell: &WebView,
        proxy: EventLoopProxy<Action>,
        id: u64,
        profile: String,
        probe: bool,
        filter: bool,
        mobile: bool,
        saver: bool,
        github: bool,
        ultra: bool,
        idle_shell: bool,
    ) -> Result<Self, Box<dyn std::error::Error>> {
        // Refuse runtimes that could silently fall back to the player profile.
        let env = shell.environment();
        env.cast::<ICoreWebView2Environment10>()?;
        let events = proxy.clone();
        let mut builder = WebViewBuilder::new()
            .with_environment(env)
            .with_profile_name(profile.clone())
            .with_incognito(probe)
            .with_bounds(rect(win, false))
            .with_autoplay(false)
            .with_download_started_handler(|_, _| false);
        if ultra {
            builder = builder.with_initialization_script_for_main_only(include_str!("../../ui/ultra.js"), true);
        }
        if mobile {
            builder = builder.with_user_agent("Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36");
        }
        let page = builder.build_as_child(win)?;
        install_tab_menu(&page, proxy.clone(), id)?;
        if filter || saver || github {
            install_filter(&page, filter, saver, github)?;
        }
        let core = page.webview();
        unsafe {
            let settings = core.Settings()?;
            settings.SetIsWebMessageEnabled(false)?;
            settings.SetAreHostObjectsAllowed(false)?;
            let mut token = 0;
            // Follow redirects for a user navigation only. A retry gets a new
            // navigation id and cannot repeat if the server insists on HTTP.
            let mut clicked = None;
            core.add_NavigationStarting(
                &NavigationStartingEventHandler::create(Box::new(move |_, args| {
                    let Some(args) = args else { return Ok(()) };
                    args.SetCancel(true)?;
                    let mut raw = PWSTR::null();
                    args.Uri(&mut raw)?;
                    let address = take_pwstr(raw);
                    let mut redirect = BOOL::default();
                    let mut user = BOOL::default();
                    let mut nav = 0;
                    args.IsRedirected(&mut redirect)?;
                    args.IsUserInitiated(&mut user)?;
                    args.NavigationId(&mut nav)?;
                    if !redirect.as_bool() {
                        clicked = user.as_bool().then_some(nav);
                        // Some WebView2 runtimes route Ctrl+click through NavigationStarting.
                        if user.as_bool() && GetKeyState(VK_CONTROL.0 as i32) < 0 {
                            if let Some(url) = tab_link(&address) {
                                let _ = events.send_event(Action::OpenLinkTab(id, url));
                                return Ok(());
                            }
                        }
                    }
                    if allowed(&address) {
                        args.SetCancel(false)?;
                        let _ = events.send_event(Action::WebState(id, Some("loading")));
                    } else if let Some(url) = secure_link(&address).filter(|_| clicked == Some(nav))
                    {
                        clicked = None;
                        let _ = events.send_event(Action::FollowLink(id, url));
                    } else {
                        let status = if address.starts_with("http:") {
                            "insecure"
                        } else {
                            "blocked"
                        };
                        let _ = events.send_event(Action::WebState(id, Some(status)));
                    }
                    Ok(())
                })),
                &mut token,
            )?;
            let events = proxy.clone();
            core.add_NewWindowRequested(
                &NewWindowRequestedEventHandler::create(Box::new(move |_, args| {
                    let Some(args) = args else { return Ok(()) };
                    args.SetHandled(true)?;
                    let mut user = BOOL::default();
                    args.IsUserInitiated(&mut user)?;
                    if user.as_bool() {
                        let mut raw = PWSTR::null();
                        args.Uri(&mut raw)?;
                        let address = take_pwstr(raw);
                        if let Some(url) = tab_link(&address) {
                            let action = if GetKeyState(VK_CONTROL.0 as i32) < 0 {
                                Action::OpenLinkTab(id, url)
                            } else {
                                Action::FollowLink(id, url)
                            };
                            let _ = events.send_event(action);
                        } else {
                            let _ = events.send_event(Action::WebState(id, Some("blocked")));
                        }
                    }
                    Ok(())
                })),
                &mut token,
            )?;
            let events = proxy.clone();
            core.add_HistoryChanged(
                &HistoryChangedEventHandler::create(Box::new(move |_, _| {
                    let _ = events.send_event(Action::WebState(id, None));
                    Ok(())
                })),
                &mut token,
            )?;
            let events = proxy.clone();
            core.add_SourceChanged(
                &SourceChangedEventHandler::create(Box::new(move |_, _| {
                    let _ = events.send_event(Action::WebState(id, None));
                    Ok(())
                })),
                &mut token,
            )?;
            core.add_NavigationCompleted(
                &NavigationCompletedEventHandler::create(Box::new(move |_, args| {
                    if let Some(args) = args {
                        let mut success = BOOL::default();
                        args.IsSuccess(&mut success)?;
                        if !success.as_bool() {
                            let mut status = Default::default();
                            args.WebErrorStatus(&mut status)?;
                            if status == COREWEBVIEW2_WEB_ERROR_STATUS_OPERATION_CANCELED {
                                return Ok(());
                            }
                        }
                        let _ = proxy.send_event(Action::WebState(
                            id,
                            Some(if success.as_bool() { "ready" } else { "error" }),
                        ));
                    }
                    Ok(())
                })),
                &mut token,
            )?;
        }
        Ok(Self {
            profile,
            ultra,
            idle_shell,
            id,
            page,
            status: "loading",
        })
    }

    pub fn memory(&self, hidden: bool) {
        if let Ok(core) = self.page.webview().cast::<ICoreWebView2_19>() {
            unsafe {
                let _ = core.SetMemoryUsageTargetLevel(if hidden {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                } else {
                    COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                });
            }
        }
    }
    // Only called on a hidden web tab, never on the player or a loading page.
    // Older runtimes still retain the live document with the low memory target.
    pub fn suspend_if_idle(&self) {
        if !self.ultra || self.status != "ready" {
            return;
        }
        let core = self.page.webview();
        let (Ok(scheduler), Ok(audio)) = (core.cast::<ICoreWebView2_3>(), core.cast::<ICoreWebView2_8>()) else {
            return;
        };
        unsafe {
            let mut playing = BOOL::default();
            if audio.IsDocumentPlayingAudio(&mut playing).is_err() || playing.as_bool() {
                return;
            }
            // WebView2 can decline, for example for an active capture. Never
            // evict on failure or hold a reference to the page in a callback.
            let handler = TrySuspendCompletedHandler::create(Box::new(|_, _| Ok(())));
            let _ = scheduler.TrySuspend(&handler);
        }
    }

    pub fn record_status(&mut self, status: Option<&'static str>) {
        if let Some(value) = status {
            self.status = value;
        }
    }

    pub fn update(&mut self, shell: &WebView, status: Option<&'static str>) {
        self.record_status(status);
        let mut back = BOOL::default();
        let mut next = BOOL::default();
        let core = self.page.webview();
        unsafe {
            let _ = core.CanGoBack(&mut back);
            let _ = core.CanGoForward(&mut next);
        }
        let address = self
            .page
            .url()
            .ok()
            .filter(|u| allowed(u))
            .unwrap_or_default();
        // Encode every remote character before inserting into the local script.
        let encoded: String = url::form_urlencoded::byte_serialize(address.as_bytes()).collect();
        let _ = shell.evaluate_script(&format!(
            "webState({},decodeURIComponent('{}'),{},{},'{}')",
            self.id,
            encoded,
            back.as_bool(),
            next.as_bool(),
            self.status
        ));
    }

    pub fn command(
        slot: &mut Option<Self>,
        hidden: &mut HashMap<u64, Self>,
        win: &Window,
        shell: &WebView,
        proxy: EventLoopProxy<Action>,
        cmd: &str,
        probe: bool,
    ) {
        let Some((ticket, action)) = cmd.split_once(':') else {
            return;
        };
        let Ok(id) = ticket.parse::<u64>() else {
            return;
        };
        let facebook = probe && id == 1 && super::signed_hd();
        let private = probe && !facebook;
        if action == "forget" {
            hidden.remove(&id);
            return;
        }
        if action == "hold" {
            if slot.as_ref().is_some_and(|b| b.id == id) {
                let b = slot.take().unwrap();
                let hidden_ok = b.page.set_visible(false).is_ok();
                b.memory(true);
                if hidden_ok {
                    b.suspend_if_idle();
                }
                hidden.insert(id, b);
                let _ = shell.focus();
            }
            return;
        }
        if let Some(flags) = action.strip_prefix("resume+") {
            let mut fields = flags.split('+');
            let profile = fields.next().and_then(|p| profile_name(p, private));
            if slot.is_none() && hidden.get(&id).is_some_and(|b| Some(&b.profile) == profile.as_ref()) {
                let mut b = hidden.remove(&id).unwrap();
                b.idle_shell = b.ultra && fields.any(|v| v == "idle");
                if b.ultra {
                    if let Ok(core) = b.page.webview().cast::<ICoreWebView2_3>() {
                        unsafe { let _ = core.Resume(); }
                    }
                }
                let _ = b.page.set_bounds(rect(win, false));
                b.memory(win.is_minimized());
                let _ = b.page.set_visible(true);
                b.update(shell, None);
                *slot = Some(b);
            } else {
                let _ = shell.evaluate_script(&format!("webState({id},'',false,false,'error')"));
            }
            return;
        }
        if action == "close" {
            hidden.clear();
            slot.take();
            let _ = shell.set_bounds(rect(win, true));
            let _ = shell.focus();
            return;
        }
        if let Some(b) = slot.as_ref().filter(|b| b.id == id) {
            if probe && action == "document" {
                let _ = b.page.evaluate_script_with_callback(
                    include_str!("../../bench/document.js"),
                    move |raw| {
                        // Only typed numbers may cross from a public page to the local shell.
                        let Some(inner) = raw.trim().strip_prefix('[').and_then(|s| s.strip_suffix(']')) else { return };
                        let values: Result<Vec<u64>, _> = inner.split(',').map(|n| n.trim().parse()).collect();
                        if let Ok(numbers) = values {
                            if let Ok(array) = numbers.try_into() {
                                let _ = proxy.send_event(Action::ProbeDocument(id, array));
                            }
                        }
                    },
                );
                return;
            }
            if action == "fbCheck" {
                let _ = b.page.evaluate_script_with_callback(
                    "!!document.querySelector('video')",
                    move |raw| {
                        if raw == "false" {
                            let _ = proxy.send_event(Action::WebState(id, Some("fbMissing")));
                        }
                    },
                );
                return;
            }
            if matches!(action, "capture" | "measure") {
                let test = action == "measure";
                let _ = b.page.evaluate_script_with_callback(
                    "Math.round(Math.max(0,window.scrollY))",
                    move |raw| {
                        let y = raw
                            .parse::<i32>()
                            .ok()
                            .filter(|v| (0..=50000000).contains(v))
                            .unwrap_or(-1);
                        let _ = proxy.send_event(Action::Offset(id, y, test));
                    },
                );
                return;
            }
            if let Some(raw) = action.strip_prefix("restore:") {
                if let Ok(y @ 0..=50000000) = raw.parse::<i32>() {
                    let script =
                        include_str!("../../ui/scroll.js").replace("__OFFSET__", &y.to_string());
                    let _ = b.page.evaluate_script(&script);
                }
                return;
            }
        }
        if let Some(raw) = action.strip_prefix("lite:") {
            if let (Some(b), Ok(serial)) =
                (slot.as_ref().filter(|b| b.id == id), raw.parse::<u32>())
            {
                let _ = b.page.evaluate_script_with_callback(
                    r##"(()=>{
  if(document.querySelector('#movie_player.ad-showing'))return -1
  const v=document.querySelector('#movie_player video.html5-main-video, #movie_player video')
  return v && v.readyState>0 && Number.isFinite(v.duration) && !v.ended ? Math.floor(v.currentTime) : -1
})()"##,
                    move |raw| {
                        let seconds = raw.parse::<i32>().ok().filter(|s| (0..=604800).contains(s)).unwrap_or(-1);
                        let _ = proxy.send_event(Action::PlaybackTime(id, serial, seconds));
                    },
                );
            }
            return;
        }
        if let Some((mode, url)) = action.split_once(':') {
            let ultra = mode.split('+').any(|v| v == "ultra");
            let idle_shell = ultra && mode.split('+').any(|v| v == "idle");
            let mobile = mode.split('+').any(|v| v == "mobile");
            let saver = mode.split('+').any(|v| v == "save");
            let github = mode.split('+').any(|v| v == "github")
                && url.starts_with("https://github.com/");
            let mut fields = mode.split('+');
            let mode = fields.next().unwrap_or_default();
            let Some(profile) = fields.next().and_then(|key| profile_name(key, private)) else {
                return;
            };
            if facebook && (url != "https://www.facebook.com/" || profile != "FeatherWeb-main") {
                return;
            }
            if !matches!(mode, "go" | "goRaw") {
                return;
            }
            let filter = !mode.ends_with("Raw");
            if !allowed(url) {
                return;
            }
            if !slot.as_ref().is_some_and(|b| b.id == id && b.profile == profile) {
                slot.take();
                match Self::new(win, shell, proxy, id, profile, private, filter, mobile, saver, github, ultra, idle_shell) {
                    Ok(b) => {
                        *slot = Some(b);
                        let _ = shell.set_bounds(rect(win, true));
                    }
                    Err(_) => {
                        let _ = shell
                            .evaluate_script(&format!("webState({id},'',false,false,'error')"));
                        return;
                    }
                }
            }
            if let Some(b) = slot {
                if b.page.load_url(url).is_err() {
                    b.update(shell, Some("error"));
                }
            }
            return;
        }
        if let Some(b) = slot.as_mut().filter(|b| b.id == id) {
            unsafe {
                match action {
                    "back" => {
                        let _ = b.page.webview().GoBack();
                    }
                    "forward" => {
                        let _ = b.page.webview().GoForward();
                    }
                    "reload" => {
                        let _ = b.page.webview().Reload();
                    }
                    "sleep" => {
                        slot.take();
                        let _ = shell.set_bounds(rect(win, true));
                        let _ = shell.focus();
                    }
                    _ => {}
                }
            }
        }
    }
}
