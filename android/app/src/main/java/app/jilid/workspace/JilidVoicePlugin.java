package app.jilid.workspace;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.speech.RecognizerIntent;

import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;

@CapacitorPlugin(
    name = "JilidVoice",
    permissions = {
        @Permission(
            alias = "audio",
            strings = { Manifest.permission.RECORD_AUDIO }
        )
    }
)
public class JilidVoicePlugin extends Plugin {

    @PluginMethod
    public void isAvailable(PluginCall call) {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        PackageManager pm = getContext().getPackageManager();
        boolean available = intent.resolveActivity(pm) != null;
        boolean audioGranted = ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED;

        JSObject ret = new JSObject();
        ret.put("available", available);
        ret.put("permissionGranted", audioGranted);
        call.resolve(ret);
    }

    @PluginMethod
    public void startDictation(PluginCall call) {
        if (ContextCompat.checkSelfPermission(
            getContext(),
            Manifest.permission.RECORD_AUDIO
        ) != PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("audio", call, "audioPermissionCallback");
            return;
        }
        launchRecognizer(call);
    }

    @PermissionCallback
    private void audioPermissionCallback(PluginCall call) {
        if (getPermissionState("audio") == PermissionState.GRANTED ||
            ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.RECORD_AUDIO
            ) == PackageManager.PERMISSION_GRANTED) {
            launchRecognizer(call);
        } else {
            call.reject("Izin mikrofon ditolak oleh pengguna.", "PERMISSION_DENIED");
        }
    }

    private void launchRecognizer(PluginCall call) {
        String lang = call.getString("language", "id-ID");
        String prompt = call.getString("prompt", "Silakan berbicara untuk mencatat...");

        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
        intent.putExtra(RecognizerIntent.EXTRA_PROMPT, prompt);

        PackageManager pm = getContext().getPackageManager();
        if (intent.resolveActivity(pm) == null) {
            call.reject("Layanan dikte suara Android tidak ditemukan di perangkat ini.", "UNAVAILABLE");
            return;
        }

        startActivityForResult(call, intent, "onVoiceResult");
    }

    @ActivityCallback
    private void onVoiceResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.reject("Dikte suara dibatalkan.", "CANCELED");
            return;
        }
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("Tidak ada suara yang terdeteksi.", "NO_MATCH");
            return;
        }
        ArrayList<String> matches = result.getData().getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (matches == null || matches.isEmpty()) {
            call.reject("Tidak ada suara yang terdeteksi.", "NO_MATCH");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("text", matches.get(0));
        call.resolve(ret);
    }
}
