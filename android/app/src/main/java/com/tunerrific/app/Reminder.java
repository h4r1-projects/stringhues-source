package com.tunerrific.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import java.time.LocalDate;
import java.util.Calendar;

// The optional daily reminder: one alarm a day, and a notification only on days the page has not seen you play
public class Reminder {
    static final String PREFS = "reminder", CHANNEL = "reminders";

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static PendingIntent alarmIntent(Context c) {
        return PendingIntent.getBroadcast(c, 1, new Intent(c, Alarm.class), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    // Sets the alarm from the saved time, or cancels it when the reminder is off
    static void schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences p = prefs(c);
        am.cancel(alarmIntent(c));
        if (!p.getBoolean("on", false)) return;
        Calendar at = Calendar.getInstance();
        at.set(Calendar.HOUR_OF_DAY, p.getInt("hour", 19)); at.set(Calendar.MINUTE, p.getInt("minute", 0)); at.set(Calendar.SECOND, 0); at.set(Calendar.MILLISECOND, 0);
        if (at.getTimeInMillis() <= System.currentTimeMillis()) at.add(Calendar.DAY_OF_MONTH, 1);
        // a ten-minute window instead of an exact alarm (no extra permission); each firing sets the next day's
        am.setWindow(AlarmManager.RTC_WAKEUP, at.getTimeInMillis(), 10 * 60 * 1000, alarmIntent(c));
    }

    public static class Alarm extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            schedule(c);
            SharedPreferences p = prefs(c);
            if (!p.getBoolean("on", false) || LocalDate.now().toString().equals(p.getString("last", ""))) return;   // already played today
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(c, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Daily reminder", NotificationManager.IMPORTANCE_DEFAULT));
            Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
            PendingIntent tap = PendingIntent.getActivity(c, 2, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            NotificationManagerCompat.from(c).notify(1, new NotificationCompat.Builder(c, CHANNEL).setSmallIcon(R.drawable.ic_stat_bands)
                .setContentTitle("Time to play").setContentText("A few minutes today keeps your week on track.").setContentIntent(tap).setAutoCancel(true).build());
        }
    }

    // Alarms are forgotten when the phone restarts or the app is updated
    public static class Boot extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent i) {
            // exported for the system's broadcasts only: anything else sent to it is ignored
            String a = i == null ? null : i.getAction();
            if (Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) schedule(c);
        }
    }
}
