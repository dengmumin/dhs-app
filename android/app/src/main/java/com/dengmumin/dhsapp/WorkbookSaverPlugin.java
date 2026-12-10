package com.dengmumin.dhsapp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "DhsWorkbookSaver")
public class WorkbookSaverPlugin extends Plugin {
    private static final String XLSX_MIME =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    @PluginMethod
    public void openUpdate(PluginCall call) {
        Uri uri = Uri.parse("https://github.com/dengmumin/dhs-app/releases/latest/download/DHS-Android.apk");
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        intent.addCategory(Intent.CATEGORY_BROWSABLE);
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException exception) {
            call.reject("No browser is available", exception);
        }
    }

    @PluginMethod
    public void save(PluginCall call) {
        String name = call.getString("name");
        if (name == null || call.getString("content") == null) {
            call.reject("Workbook name and content are required");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(XLSX_MIME);
        intent.putExtra(Intent.EXTRA_TITLE, name);
        try {
            startActivityForResult(call, intent, "saveResult");
        } catch (ActivityNotFoundException exception) {
            call.reject("The file picker is unavailable", exception);
        }
    }

    @ActivityCallback
    private void saveResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve(new JSObject().put("cancelled", true));
            return;
        }
        Intent data = result.getData();
        Uri destination = data == null ? null : data.getData();
        if (destination == null) {
            call.reject("The file picker did not return a destination");
            return;
        }
        execute(() -> writeWorkbook(call, destination));
    }

    private void writeWorkbook(PluginCall call, Uri destination) {
        try {
            byte[] content = Base64.decode(call.getString("content"), Base64.DEFAULT);
            try (OutputStream stream = getContext().getContentResolver().openOutputStream(destination, "wt")) {
                if (stream == null) throw new IOException("The destination could not be opened");
                stream.write(content);
            }
            call.resolve(new JSObject().put("cancelled", false));
        } catch (IOException | IllegalArgumentException | SecurityException exception) {
            call.reject("Could not save the workbook", exception);
        }
    }
}
