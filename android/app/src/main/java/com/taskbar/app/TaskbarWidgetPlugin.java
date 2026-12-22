package com.taskbar.app;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Lets the web app send a small "today" summary to the home-screen widget.
 * Only short text is stored (no money numbers, no card details).
 */
@CapacitorPlugin(name = "TaskbarWidget")
public class TaskbarWidgetPlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        Context context = getContext();
        SharedPreferences.Editor editor = context
                .getSharedPreferences(TaskbarWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .edit();

        editor.putString("headline", call.getString("headline", ""));
        editor.putString("tasks", call.getString("tasks", ""));
        editor.putString("water", call.getString("water", ""));
        editor.putString("challenge", call.getString("challenge", ""));
        editor.putString("updated", call.getString("updated", ""));
        editor.apply();

        TaskbarWidgetProvider.refreshAll(context);
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context context = getContext();
        context.getSharedPreferences(TaskbarWidgetProvider.PREFS, Context.MODE_PRIVATE)
                .edit()
                .clear()
                .apply();
        TaskbarWidgetProvider.refreshAll(context);
        call.resolve();
    }
}
