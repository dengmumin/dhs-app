package com.dengmumin.dhsapp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.UUID;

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
    public void share(PluginCall call) {
        String name = call.getString("name");
        String content = call.getString("content");
        if (name == null || !name.endsWith(".xlsx") || name.contains("/") || name.contains("\\") || content == null) {
            call.reject("A valid Excel filename and content are required");
            return;
        }

        try {
            byte[] bytes = Base64.decode(content, Base64.DEFAULT);
            File root = new File(getContext().getCacheDir(), "shared-workbooks");
            File folder = new File(root, UUID.randomUUID().toString());
            if (!folder.mkdirs()) throw new IOException("Could not create a sharing folder");
            File workbook = new File(folder, name);
            try (OutputStream stream = new FileOutputStream(workbook)) {
                stream.write(bytes);
            }

            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", workbook);
            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType(XLSX_MIME);
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            intent.setClipData(ClipData.newUri(getContext().getContentResolver(), name, uri));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().runOnUiThread(() -> {
                try {
                    getActivity().startActivity(Intent.createChooser(intent, "分享 Excel"));
                    call.resolve();
                } catch (ActivityNotFoundException | SecurityException exception) {
                    call.reject("The share panel could not be opened", exception);
                }
            });
        } catch (IOException | IllegalArgumentException | SecurityException exception) {
            call.reject("Could not prepare the workbook for sharing", exception);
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
