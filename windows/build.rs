fn main() {
    println!("cargo:rerun-if-env-changed=FEATHERTUBE_SKIP_WINRES");
    if std::env::var_os("FEATHERTUBE_SKIP_WINRES").is_some() {
        return;
    }
    tauri_winres::WindowsResource::new()
        .set_icon("Icon.ico")
        .set("FileDescription", "Feather Tube")
        .set("ProductName", "Feather Tube")
        .compile()
        .expect("Windows resource compiler");
}
