package com.tunerrific.app;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PermissionState;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

public class MainActivity extends BridgeActivity {
    // The launcher's "Tune" shortcut: the page asks for it once it is ready (cold start), or is told at once (already open)
    static boolean tuneRequested = false;

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (askedToTune(intent)) getBridge().getWebView().evaluateJavascript("window.shortcutTune && shortcutTune()", null);
    }

    private static boolean askedToTune(Intent intent) {
        if (intent == null || !"com.stringhues.app.TUNE".equals(intent.getAction())) return false;
        tuneRequested = true;
        return true;
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(MicSettings.class); // before super.onCreate, which builds the bridge
        registerPlugin(Look.class);
        super.onCreate(savedInstanceState);
        // Ask for the screen's fastest refresh rate (90/120 Hz) at the current resolution; many phones default apps to 60 Hz
        Display display = getWindowManager().getDefaultDisplay();
        Display.Mode best = display.getMode();
        for (Display.Mode m : display.getSupportedModes()) {
            if (m.getPhysicalWidth() == best.getPhysicalWidth() && m.getPhysicalHeight() == best.getPhysicalHeight()
                    && m.getRefreshRate() > best.getRefreshRate()) best = m;
        }
        WindowManager.LayoutParams params = getWindow().getAttributes();
        params.preferredDisplayModeId = best.getModeId();
        params.preferredRefreshRate = best.getRefreshRate();
        getWindow().setAttributes(params);
        // Phones with adaptive refresh (ColorOS "auto") drop a WebView to 60 Hz, since it only asks for normal motion.
        // Android 15+ lets a view ask for high: the dial, river and carousel then run at 90/120 Hz
        if (Build.VERSION.SDK_INT >= 35) getBridge().getWebView().setRequestedFrameRate(View.REQUESTED_FRAME_RATE_CATEGORY_HIGH);

        askedToTune(getIntent());
        paintBehindSystemBars(getResources().getConfiguration());

        // Back asks the page first (close a sheet, leave the tuner); only when it has nothing to undo does Android take over
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript("window.tunerBack ? tunerBack() : false", handled -> {
                    if (!"true".equals(handled)) {
                        setEnabled(false);
                        getOnBackPressedDispatcher().onBackPressed();
                        setEnabled(true);
                    }
                });
            }
        });
    }

    // Older WebViews sit inset from the status and navigation bars; paint that strip in the theme's background
    // (the enclosure colour, dark or light) instead of the default white. Theme changes arrive here, not as a restart.
    @Override
    public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        paintBehindSystemBars(config);
    }

    // After a second "Don't allow", Android never shows the microphone prompt again. The page asks `status` when
    // the mic fails, and if the denial is permanent it offers `open`: this app's page in Android Settings.
    @CapacitorPlugin(name = "MicSettings")
    public static class MicSettings extends Plugin {
        @PluginMethod
        public void status(PluginCall call) {
            boolean granted = ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            // Denied and no rationale to show means "don't ask again": only called after a request was refused
            boolean permanent = !granted && !ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), Manifest.permission.RECORD_AUDIO);
            JSObject result = new JSObject();
            result.put("permanentlyDenied", permanent);
            call.resolve(result);
        }

        @PluginMethod
        public void open(PluginCall call) {
            getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
            call.resolve();
        }
    }

    // The page's theme (it follows the phone's light or dark setting); null until the page says
    static Boolean pageDark = null;

    // Lets the page tell Android whether it is dark, so the status and navigation bars match it
    @CapacitorPlugin(name = "Look", permissions = @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notify"))
    public static class Look extends Plugin {
        @PluginMethod
        public void bars(PluginCall call) {
            pageDark = call.getBoolean("dark", true);
            MainActivity activity = (MainActivity) getActivity();
            activity.runOnUiThread(() -> activity.paintBehindSystemBars(activity.getResources().getConfiguration()));
            call.resolve();
        }

        // Whether the app was opened by the launcher's Tune shortcut; asking clears it
        @PluginMethod
        public void launch(PluginCall call) {
            JSObject result = new JSObject();
            result.put("tune", tuneRequested);
            tuneRequested = false;
            call.resolve(result);
        }

        // The daily reminder: on or off, its time, and the last day the page saw you play. `ask` may show the notification prompt.
        @PluginMethod
        public void remind(PluginCall call) {
            if (call.getBoolean("on", false) && call.getBoolean("ask", false) && !allowed()) { requestPermissionForAlias("notify", call, "remindAnswer"); return; }
            apply(call);
        }

        @PermissionCallback
        private void remindAnswer(PluginCall call) { apply(call); }

        private boolean allowed() { return Build.VERSION.SDK_INT < 33 || getPermissionState("notify") == PermissionState.GRANTED; }

        private void apply(PluginCall call) {
            boolean on = call.getBoolean("on", false), ok = allowed();
            getContext().getSharedPreferences(Reminder.PREFS, android.content.Context.MODE_PRIVATE).edit().putBoolean("on", on && ok)
                .putInt("hour", call.getInt("hour", 19)).putInt("minute", call.getInt("minute", 0)).putString("last", call.getString("last", "")).apply();
            Reminder.schedule(getContext());
            JSObject result = new JSObject();
            result.put("granted", ok);
            call.resolve(result);
        }

        // Hands a backup file to the share sheet, so the user can keep it in Drive, email or a chat
        @PluginMethod
        public void share(PluginCall call) {
            String name = call.getString("name", "stringhues-backup.json"), text = call.getString("text", "");
            try {
                File dir = new File(getContext().getCacheDir(), "backups");
                dir.mkdirs();
                File[] older = dir.listFiles();   // earlier backups are not kept in the cache
                if (older != null) for (File f : older) f.delete();
                File file = new File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
                try (FileOutputStream out = new FileOutputStream(file)) { out.write(text.getBytes(StandardCharsets.UTF_8)); }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
                Intent send = new Intent(Intent.ACTION_SEND).setType("application/json").putExtra(Intent.EXTRA_STREAM, uri)
                    .putExtra(Intent.EXTRA_SUBJECT, name).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                getActivity().startActivity(Intent.createChooser(send, "Save your StringHues backup"));
                call.resolve();
            } catch (Exception e) {
                call.reject("Could not create the backup file", e);
            }
        }
    }

    private void paintBehindSystemBars(Configuration config) {
        boolean night = pageDark != null ? pageDark : (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        int color = night ? 0xFF1D1C1A : 0xFFD8DDE0; // the enclosure colour, dark or light, so the bars match the page
        getWindow().getDecorView().setBackgroundColor(color);
        View web = getBridge().getWebView();
        if (web.getParent() instanceof View) ((View) web.getParent()).setBackgroundColor(color);
        web.setBackgroundColor(color);
        // Dark status/navigation icons on the light theme, light icons on the dark one
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setAppearanceLightStatusBars(!night);
        bars.setAppearanceLightNavigationBars(!night);
    }
}
