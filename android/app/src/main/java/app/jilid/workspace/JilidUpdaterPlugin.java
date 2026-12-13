package app.jilid.workspace;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "JilidUpdater")
public class JilidUpdaterPlugin extends Plugin {
    private static final String ALLOWED_URL_PREFIX = "https://github.com/Andrenzz/jilid-workspace/";

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        Context ctx = getContext();
        try {
            PackageManager pm = ctx.getPackageManager();
            PackageInfo info = pm.getPackageInfo(ctx.getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            boolean canInstall = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || pm.canRequestPackageInstalls();

            JSObject ret = new JSObject();
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            ret.put("versionCode", versionCode);
            ret.put("canRequestPackageInstalls", canInstall);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Gagal membaca info APK terpasang: " + e.getMessage());
        }
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        final String downloadUrl = call.getString("url", "");
        if (downloadUrl == null || !downloadUrl.startsWith(ALLOWED_URL_PREFIX)) {
            call.reject("URL pembaruan APK tidak diizinkan.");
            return;
        }

        final Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !ctx.getPackageManager().canRequestPackageInstalls()) {
            Intent settingsIntent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + ctx.getPackageName())
            );
            settingsIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(settingsIntent);

            JSObject ret = new JSObject();
            ret.put("status", "permission_required");
            ret.put(
                "message",
                "Aktifkan izin Pasang Aplikasi Tak Dikenal untuk Jilid di pengaturan, lalu ketuk Perbarui lagi."
            );
            call.resolve(ret);
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = downloadUrl;
                int redirects = 0;
                while (redirects < 6) {
                    URL urlObj = new URL(currentUrl);
                    conn = (HttpURLConnection) urlObj.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "Jilid-Android-Updater");
                    int code = conn.getResponseCode();
                    if (
                        code == HttpURLConnection.HTTP_MOVED_TEMP
                            || code == HttpURLConnection.HTTP_MOVED_PERM
                            || code == HttpURLConnection.HTTP_SEE_OTHER
                            || code == 307
                            || code == 308
                    ) {
                        String nextLoc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (nextLoc == null || nextLoc.trim().isEmpty()) {
                            throw new IllegalStateException("Redirect APK kosong.");
                        }
                        currentUrl = new URL(urlObj, nextLoc).toString();
                        redirects++;
                        continue;
                    }
                    break;
                }

                if (conn == null) {
                    throw new IllegalStateException("Koneksi unduhan APK gagal.");
                }
                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    throw new IllegalStateException("Server mengembalikan status HTTP " + status);
                }

                long totalBytes = conn.getContentLengthLong();
                File apkFile = new File(ctx.getCacheDir(), "jilid-update.apk");
                if (apkFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    apkFile.delete();
                }

                try (
                    InputStream in = new BufferedInputStream(conn.getInputStream());
                    FileOutputStream out = new FileOutputStream(apkFile)
                ) {
                    byte[] buffer = new byte[16384];
                    long downloadedBytes = 0;
                    int lastEmittedPercent = -5;
                    int read;
                    while ((read = in.read(buffer)) != -1) {
                        out.write(buffer, 0, read);
                        downloadedBytes += read;
                        int percent = totalBytes > 0
                            ? (int) Math.min(100, (downloadedBytes * 100L) / totalBytes)
                            : 0;
                        if (percent - lastEmittedPercent >= 2 || (totalBytes <= 0 && downloadedBytes % 131072 < 16384)) {
                            lastEmittedPercent = percent;
                            JSObject progress = new JSObject();
                            progress.put("percent", percent);
                            progress.put("downloadedBytes", downloadedBytes);
                            progress.put("totalBytes", Math.max(0L, totalBytes));
                            notifyListeners("downloadProgress", progress);
                        }
                    }
                    out.flush();

                    JSObject doneProgress = new JSObject();
                    doneProgress.put("percent", 100);
                    doneProgress.put("downloadedBytes", downloadedBytes);
                    doneProgress.put("totalBytes", totalBytes > 0 ? totalBytes : downloadedBytes);
                    notifyListeners("downloadProgress", doneProgress);
                } finally {
                    conn.disconnect();
                }

                Uri apkUri = FileProvider.getUriForFile(
                    ctx,
                    ctx.getPackageName() + ".fileprovider",
                    apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.setFlags(
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK
                );
                ctx.startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("status", "installing");
                call.resolve(ret);
            } catch (Exception e) {
                if (conn != null) {
                    conn.disconnect();
                }
                call.reject("Gagal mengunduh pembaruan APK: " + e.getMessage());
            }
        }).start();
    }
}
