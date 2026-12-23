package io.github.dougbr.alte;

import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.splashscreen.SplashScreen;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.util.Locale;

public class MainActivity extends BridgeActivity {
    private Insets bars = Insets.NONE;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        EdgeToEdge.enable(this);
        super.onCreate(savedInstanceState);

        ViewCompat.setOnApplyWindowInsetsListener(bridge.getWebView(), (view, insets) -> {
            bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            sendInsets((WebView) view);
            return insets;
        });
        bridge.addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView webView) {
                sendInsets(webView);
            }
        });
    }

    /** Older WebViews leave the navigation bar out of CSS's env(safe-area-inset-*). */
    private void sendInsets(WebView webView) {
        float density = getResources().getDisplayMetrics().density;
        String script = String.format(
            Locale.ROOT,
            "document.documentElement.style.setProperty('--bar-top', '%.1fpx');" +
            "document.documentElement.style.setProperty('--bar-bottom', '%.1fpx');",
            bars.top / density,
            bars.bottom / density
        );
        webView.evaluateJavascript(script, null);
    }
}
