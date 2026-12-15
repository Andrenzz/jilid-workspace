package app.jilid.workspace;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class JilidReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_PREFIX = "jilid_reminders_";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_NOTIFICATION_ID = "notificationId";
    public static final String EXTRA_SOUND = "sound";

    private static final Set<String> VALID_SOUNDS = new HashSet<>(
        Arrays.asList("signature", "kalimba", "crystal", "marimba", "aurora", "silent")
    );

    public static String resolveSoundId(String raw) {
        if (raw == null) return "signature";
        String clean = raw.trim().toLowerCase();
        return VALID_SOUNDS.contains(clean) ? clean : "signature";
    }

    private static Uri resolveSoundUri(Context ctx, String soundId) {
        if ("silent".equals(soundId)) return null;
        return Uri.parse("android.resource://" + ctx.getPackageName() + "/raw/jilid_" + soundId);
    }

    private static String getChannelName(String soundId) {
        switch (soundId) {
            case "kalimba":
                return "Pengingat Jilid (Kalimba)";
            case "crystal":
                return "Pengingat Jilid (Kristal)";
            case "marimba":
                return "Pengingat Jilid (Kayu)";
            case "aurora":
                return "Pengingat Jilid (Lembut)";
            case "silent":
                return "Pengingat Jilid (Senyap)";
            default:
                return "Pengingat Jilid (Ciri Khas)";
        }
    }

    public static String ensureChannel(Context ctx, String rawSound) {
        String soundId = resolveSoundId(rawSound);
        String channelId = CHANNEL_PREFIX + soundId;
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            return channelId;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return channelId;
        }
        NotificationChannel existing = nm.getNotificationChannel(channelId);
        if (existing != null) {
            return channelId;
        }

        boolean isSilent = "silent".equals(soundId);
        NotificationChannel channel = new NotificationChannel(
            channelId,
            getChannelName(soundId),
            isSilent ? NotificationManager.IMPORTANCE_LOW : NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Notifikasi pengingat tugas dan jadwal catatan Jilid");
        channel.enableVibration(!isSilent);
        if (isSilent) {
            channel.setSound(null, null);
        } else {
            Uri soundUri = resolveSoundUri(ctx, soundId);
            if (soundUri != null) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build();
                channel.setSound(soundUri, attrs);
            }
        }
        nm.createNotificationChannel(channel);
        return channelId;
    }

    public static void showNotificationNow(
        Context ctx,
        int notifId,
        String title,
        String body,
        String rawSound
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }

        String soundId = resolveSoundId(rawSound);
        String channelId = ensureChannel(ctx, soundId);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) {
            return;
        }

        String safeTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : "Pengingat Jilid";
        String safeBody = (body != null && !body.trim().isEmpty()) ? body.trim() : "Waktunya menjalankan tugas ini.";

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(ctx, notifId, openIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, channelId)
            .setSmallIcon(R.drawable.ic_stat_jilid)
            .setContentTitle(safeTitle)
            .setContentText(safeBody)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(safeBody))
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(contentIntent);

        if ("silent".equals(soundId)) {
            builder.setSilent(true);
            builder.setPriority(NotificationCompat.PRIORITY_LOW);
        } else {
            builder.setPriority(NotificationCompat.PRIORITY_HIGH);
            builder.setDefaults(NotificationCompat.DEFAULT_VIBRATE | NotificationCompat.DEFAULT_LIGHTS);
            Uri soundUri = resolveSoundUri(ctx, soundId);
            if (soundUri != null) {
                builder.setSound(soundUri);
            }
        }

        nm.notify(notifId, builder.build());
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) {
            return;
        }
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        String sound = intent.getStringExtra(EXTRA_SOUND);
        int notifId = intent.getIntExtra(
            EXTRA_NOTIFICATION_ID,
            (int) (System.currentTimeMillis() & 0x7fffffff)
        );
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wl = pm != null
            ? pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Jilid:ReminderWakeLock")
            : null;
        if (wl != null) {
            try {
                wl.acquire(5000L);
            } catch (Exception ignored) {
            }
        }
        try {
            showNotificationNow(context, notifId, title, body, sound);
        } finally {
            if (wl != null && wl.isHeld()) {
                try {
                    wl.release();
                } catch (Exception ignored) {
                }
            }
        }
    }
}
