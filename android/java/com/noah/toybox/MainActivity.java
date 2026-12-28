package com.noah.toybox;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.res.Configuration;
import android.view.KeyEvent;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    private WebView web;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true); // games save progress
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
        web.setWebViewClient(new WebViewClient()); // keep launcher/game links inside the app
        web.loadUrl("file:///android_asset/index.html?tv=" + (isTv() ? "1" : "0"));
        setContentView(web);
        web.requestFocus(); // remote d-pad keys go to the page
    }

    @Override
    public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override protected void onPause() { super.onPause(); web.onPause(); web.pauseTimers(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); web.resumeTimers(); }

    private boolean isTv() {
        UiModeManager u = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        return u.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION
            || getPackageManager().hasSystemFeature("android.software.leanback");
    }

    // Back is handed to the page as an Escape key. The games leave only after a one-second hold.
    private void sendKey(String type, String key) {
        web.evaluateJavascript("window.dispatchEvent(new KeyboardEvent('" + type + "',{key:'" + key + "'}))", null);
    }
    // Spare remote keys change the weather in Ship Ahoy (the page sees them as the letter w).
    private static boolean isWeatherKey(int c) {
        return c == KeyEvent.KEYCODE_MENU || c == KeyEvent.KEYCODE_CHANNEL_UP || c == KeyEvent.KEYCODE_CHANNEL_DOWN
            || c == KeyEvent.KEYCODE_PROG_RED || c == KeyEvent.KEYCODE_INFO || c == KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE;
    }
    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) { if (e.getRepeatCount() == 0) sendKey("keydown", "Escape"); return true; }
        if (isWeatherKey(code)) { if (e.getRepeatCount() == 0) sendKey("keydown", "w"); return true; }
        return super.onKeyDown(code, e);
    }
    @Override public boolean onKeyUp(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) { sendKey("keyup", "Escape"); return true; }
        if (isWeatherKey(code)) { sendKey("keyup", "w"); return true; }
        return super.onKeyUp(code, e);
    }

    // Back does nothing, so a small child can't leave by accident.
    @Override public void onBackPressed() { }
}
