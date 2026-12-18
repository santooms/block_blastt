package com.santoodev.burstgrid;

import android.app.Activity;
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
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(name = "ScorePoster")
public class ScorePoster extends Plugin {
    private File directory() {
        return new File(getContext().getCacheDir(), "scores");
    }

    @Override
    public void load() {
        File[] files = directory().listFiles();
        long cutoff = System.currentTimeMillis() - TimeUnit.DAYS.toMillis(1);
        if (files != null) {
            for (File file : files) {
                if (file.lastModified() < cutoff) file.delete();
            }
        }
    }

    private void finish(PluginCall call, String status) {
        JSObject result = new JSObject();
        result.put("status", status);
        call.resolve(result);
    }

    // Capacitor persists pending calls in activity state. Keep the PNG out of that parcel.
    private File cache(PluginCall call) throws IOException {
        String encoded = call.getString("data");
        call.getData().remove("data");
        if (encoded == null || !encoded.startsWith("iVBORw0KGgo")) throw new IOException("Invalid PNG");
        File dir = directory();
        if (!dir.mkdirs() && !dir.isDirectory()) throw new IOException("Cache unavailable");
        File file = File.createTempFile("burst-grid-", ".png", dir);
        try (FileOutputStream out = new FileOutputStream(file)) {
            out.write(Base64.decode(encoded, Base64.DEFAULT));
        }
        return file;
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            Intent send = new Intent(Intent.ACTION_SEND).setType("image/png");
            if (send.resolveActivity(getContext().getPackageManager()) == null) {
                finish(call, "unavailable");
                return;
            }
            Uri uri = FileProvider.getUriForFile(getContext(),
                getContext().getPackageName() + ".fileprovider", cache(call));
            send.putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri("Burst Grid", uri));
            startActivityForResult(call, Intent.createChooser(send, "Share score"), "shared");
        } catch (IOException | RuntimeException error) {
            finish(call, "unavailable");
        }
    }

    @ActivityCallback
    private void shared(PluginCall call, ActivityResult result) {
        if (call != null) finish(call, result.getResultCode() == Activity.RESULT_CANCELED ? "canceled" : "shared");
    }

    @PluginMethod
    public void save(PluginCall call) {
        try {
            call.getData().put("filename", cache(call).getName());
            Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType("image/png").putExtra(Intent.EXTRA_TITLE, "burst-grid.png");
            startActivityForResult(call, create, "saved");
        } catch (IOException | RuntimeException error) {
            finish(call, "unavailable");
        }
    }

    @ActivityCallback
    private void saved(PluginCall call, ActivityResult result) {
        if (call == null) return;
        File file = new File(directory(), call.getString("filename"));
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            file.delete();
            finish(call, "canceled");
            return;
        }
        getBridge().execute(() -> {
            try (FileInputStream in = new FileInputStream(file);
                 OutputStream out = getContext().getContentResolver().openOutputStream(data.getData())) {
                if (out == null) throw new IOException("Destination unavailable");
                byte[] buffer = new byte[8192];
                int count;
                while ((count = in.read(buffer)) > 0) out.write(buffer, 0, count);
            } catch (IOException | RuntimeException error) {
                finish(call, "unavailable");
                return;
            } finally {
                file.delete();
            }
            finish(call, "saved");
        });
    }
}
