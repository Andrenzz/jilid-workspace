package app.jilid.workspace;

import android.Manifest;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "JilidNotify",
    permissions = {
        @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS })
    }
)
public class JilidNotifyPlugin extends Plugin {
    private static int toRequestCode(String id) {
        if (id == null || id.isEmpty()) {
            return (int) (System.currentTimeMillis() & 0x7fffffff);
        }
        return id.hashCode() & 0x7fffffff;
    }

    private String resolvePermissionStatus(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            boolean enabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
            return enabled ? "granted" : "denied";
        }
        int status = ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS);
        return status == PackageManager.PERMISSION_GRANTED ? "granted" : "default";
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("permission", resolvePermissionStatus(getContext()));
        call.resolve(ret);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            boolean enabled = NotificationManagerCompat.from(ctx).areNotificationsEnabled();
            JSObject ret = new JSObject();
            ret.put("permission", enabled ? "granted" : "denied");
            call.resolve(ret);
            return;
        }
        if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED) {
            JSObject ret = new JSObject();
            ret.put("permission", "granted");
            call.resolve(ret);
            return;
        }
        requestPermissionForAlias("notifications", call, "notificationsPermsCallback");
    }

    @PermissionCallback
    private void notificationsPermsCallback(PluginCall call) {
        boolean granted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
            || ContextCompat.checkSelfPermission(getContext(), Manifest.permission.POST_NOTIFICATIONS)
                == PackageManager.PERMISSION_GRANTED;
        JSObject ret = new JSObject();
        ret.put("permission", granted ? "granted" : "denied");
        call.resolve(ret);
    }

    @PluginMethod
    public void showNotification(PluginCall call) {
        Context ctx = getContext();
        String title = call.getString("title", "Pengingat Jilid");
        String body = call.getString("body", "Waktunya tugas ini.");
        String id = call.getString("id", "");
        String sound = call.getString("sound", "signature");
        int notifId = id != null && !id.isEmpty()
            ? toRequestCode(id)
            : (int) (System.currentTimeMillis() & 0x7fffffff);

        JilidReminderReceiver.showNotificationNow(ctx, notifId, title, body, sound);
        JSObject ret = new JSObject();
        ret.put("shown", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleReminder(PluginCall call) {
        Context ctx = getContext();
        String id = call.getString("id", "");
        String title = call.getString("title", "Pengingat Jilid");
        String body = call.getString("body", "Waktunya tugas ini.");
        String sound = call.getString("sound", "signature");
        long triggerAt = call.getData().optLong("triggerAt", 0L);

        int reqCode = toRequestCode(id);
        long now = System.currentTimeMillis();
        if (triggerAt <= now) {
            JilidReminderReceiver.showNotificationNow(ctx, reqCode, title, body, sound);
            JSObject ret = new JSObject();
            ret.put("scheduled", true);
            call.resolve(ret);
            return;
        }

        JilidReminderReceiver.ensureChannel(ctx, sound);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager tidak tersedia pada perangkat.");
            return;
        }

        Intent intent = new Intent(ctx, JilidReminderReceiver.class);
        intent.putExtra(JilidReminderReceiver.EXTRA_TITLE, title);
        intent.putExtra(JilidReminderReceiver.EXTRA_BODY, body);
        intent.putExtra(JilidReminderReceiver.EXTRA_SOUND, JilidReminderReceiver.resolveSoundId(sound));
        intent.putExtra(JilidReminderReceiver.EXTRA_NOTIFICATION_ID, reqCode);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, reqCode, intent, flags);

        Intent showIntent = new Intent(ctx, MainActivity.class);
        showIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showPi = PendingIntent.getActivity(ctx, reqCode + 100000, showIntent, flags);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(triggerAt, showPi);
                am.setAlarmClock(info, pi);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
                am.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            }
        } catch (SecurityException secEx) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi);
            }
        }

        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelReminder(PluginCall call) {
        Context ctx = getContext();
        String id = call.getString("id", "");
        if (id != null && !id.isEmpty()) {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am != null) {
                Intent intent = new Intent(ctx, JilidReminderReceiver.class);
                int flags = PendingIntent.FLAG_NO_CREATE;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    flags |= PendingIntent.FLAG_IMMUTABLE;
                }
                PendingIntent pi = PendingIntent.getBroadcast(ctx, toRequestCode(id), intent, flags);
                if (pi != null) {
                    am.cancel(pi);
                    pi.cancel();
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }
}
