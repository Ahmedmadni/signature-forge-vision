package com.getcapacitor.myapp;

import static org.junit.Assert.*;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import com.ahmedelmadni.waqqi.MainActivity;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;
import org.junit.runner.RunWith;

/** Device-level smoke for the installed Waqqi APK. No production account or documents. */
@RunWith(AndroidJUnit4.class)
public class ExampleInstrumentedTest {
    private static final String PACKAGE = "com.ahmedelmadni.waqqi";

    private Context appContext() {
        return InstrumentationRegistry.getInstrumentation().getTargetContext();
    }

    @Test
    public void installedIdentityPermissionsAndAuthRoute() throws Exception {
        Context context = appContext();
        assertEquals(PACKAGE, context.getPackageName());
        PackageInfo info = context.getPackageManager().getPackageInfo(
            PACKAGE, PackageManager.GET_PERMISSIONS);
        assertNotNull(info.versionName);
        assertTrue(info.applicationInfo.targetSdkVersion >= 36);
        assertEquals(0, info.applicationInfo.flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        List<String> permissions = Arrays.asList(info.requestedPermissions);
        assertTrue(permissions.contains("android.permission.INTERNET"));
        assertTrue(permissions.contains("android.permission.CAMERA"));
        assertFalse(permissions.contains("com.google.android.gms.permission.AD_ID"));

        // Resolve only: never launch OAuth or send any credentials.
        Intent intent = new Intent(Intent.ACTION_VIEW,
            Uri.parse(PACKAGE + "://auth/callback"));
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.setPackage(PACKAGE);
        ResolveInfo resolved = context.getPackageManager().resolveActivity(
            intent, PackageManager.MATCH_DEFAULT_ONLY);
        assertNotNull("Native authentication callback must resolve", resolved);
        assertEquals(MainActivity.class.getName(), resolved.activityInfo.name);
    }

    @Test
    public void activityStartsAndRegistersNativePlugins() {
        // CI is offline for this check: it verifies the installed native shell,
        // not the mutable hosted website or a real Google Scanner camera session.
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            scenario.onActivity(activity -> {
                assertNotNull("Capacitor bridge", activity.getBridge());
                WebView webView = activity.getBridge().getWebView();
                assertNotNull("Android WebView", webView);
                for (String plugin : new String[] {
                    "App", "Browser", "DocumentScanner", "Filesystem", "Share"
                }) {
                    assertNotNull("Registered plugin " + plugin,
                        activity.getBridge().getPlugin(plugin));
                }
            });
        }
    }

    @Test
    public void fileProviderSharesSyntheticCacheFile() throws Exception {
        Context context = appContext();
        File fixture = File.createTempFile("waqqi-smoke-", ".pdf", context.getCacheDir());
        byte[] expected = "%PDF-1.4\n% Waqqi synthetic smoke fixture\n"
            .getBytes(StandardCharsets.UTF_8);
        try {
            try (FileOutputStream output = new FileOutputStream(fixture)) {
                output.write(expected);
            }
            Uri uri = FileProvider.getUriForFile(context, PACKAGE + ".fileprovider", fixture);
            assertEquals("content", uri.getScheme());
            assertEquals(PACKAGE + ".fileprovider", uri.getAuthority());
            try (InputStream input = context.getContentResolver().openInputStream(uri);
                 ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                assertNotNull("Readable synthetic file URI", input);
                byte[] buffer = new byte[256];
                int read;
                while ((read = input.read(buffer)) != -1) bytes.write(buffer, 0, read);
                assertArrayEquals(expected, bytes.toByteArray());
            }
        } finally {
            fixture.delete();
        }
    }
}
