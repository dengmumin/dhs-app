package com.dengmumin.dhsapp;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Process;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Locale;
import java.util.UUID;

@CapacitorPlugin(name = "DhsWorkbookSaver")
public class WorkbookSaverPlugin extends Plugin {
    private static final String XLSX_MIME =
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    private static final int MAX_WORKBOOK_BYTES = 25 * 1024 * 1024;
    private static final String INVALID_WORKBOOK = "请一次分享一个 25 MB 以内的 .xlsx 文件。";
    private Intent pendingWorkbook;

    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (!Intent.ACTION_SEND.equals(intent.getAction()) && !Intent.ACTION_VIEW.equals(intent.getAction())) return;
        execute(() -> {
            pendingWorkbook = intent;
            notifyListeners("sharedWorkbookAvailable", new JSObject(), true);
        });
    }

    @PluginMethod
    public void takeSharedWorkbook(PluginCall call) {
        Intent intent = pendingWorkbook;
        pendingWorkbook = null;
        if (intent == null) {
            call.resolve();
            return;
        }

        JSObject workbook;
        try {
            workbook = readSharedWorkbook(intent);
        } catch (IOException | RuntimeException exception) {
            workbook = new JSObject().put("error", "无法读取分享的 Excel，请重新分享文件。");
        }
        call.resolve(new JSObject().put("workbook", workbook));
    }

    private JSObject readSharedWorkbook(Intent intent) throws IOException {
        Uri uri = sharedUri(intent);
        if (uri == null || !ContentResolver.SCHEME_CONTENT.equals(uri.getScheme())) {
            return new JSObject().put("error", INVALID_WORKBOOK);
        }
        // The exported activity may only read a URI for which Android granted access.
        if (getContext().checkUriPermission(uri, Process.myPid(), Process.myUid(), Intent.FLAG_GRANT_READ_URI_PERMISSION)
                != PackageManager.PERMISSION_GRANTED) {
            throw new IOException("Missing read grant for shared workbook");
        }

        ContentResolver resolver = getContext().getContentResolver();
        String name = workbookName(resolver, uri, intent.getType());
        if (name == null) return new JSObject().put("error", INVALID_WORKBOOK);

        try (InputStream input = resolver.openInputStream(uri); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (input == null) throw new IOException("The shared workbook could not be opened");
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) {
                if (count > MAX_WORKBOOK_BYTES - output.size()) return new JSObject().put("error", INVALID_WORKBOOK);
                output.write(buffer, 0, count);
            }
            if (output.size() == 0) return new JSObject().put("error", INVALID_WORKBOOK);
            String content = Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP);
            return new JSObject().put("name", name).put("content", content);
        }
    }

    private static Uri sharedUri(Intent intent) {
        if (Intent.ACTION_VIEW.equals(intent.getAction())) return intent.getData();
        ClipData clip = intent.getClipData();
        if (clip != null && clip.getItemCount() != 1) return null;
        Uri stream = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri.class);
        return stream != null || clip == null ? stream : clip.getItemAt(0).getUri();
    }

    private static String workbookName(ContentResolver resolver, Uri uri, String sharedType) {
        try (Cursor cursor = resolver.query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int displayName = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (displayName != -1) {
                    String name = cursor.getString(displayName);
                    if (name != null && !name.isEmpty()) return isWorkbook(name) ? name : null;
                }
            }
        } catch (UnsupportedOperationException | IllegalArgumentException ignored) {
            // Some providers expose a stream without display-name metadata.
        }
        String name = uri.getLastPathSegment();
        if (name != null && isWorkbook(name)) return name;
        return XLSX_MIME.equals(sharedType) ? "聊天附件.xlsx" : null;
    }

    private static boolean isWorkbook(String name) {
        return name.toLowerCase(Locale.ROOT).endsWith(".xlsx") && !name.contains("/") && !name.contains("\\");
    }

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
