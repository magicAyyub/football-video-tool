// Empêcher la fenêtre console sous Windows en release
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    football_video_tool_lib::run();
}
