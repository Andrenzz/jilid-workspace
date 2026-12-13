package app.jilid.workspace;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(JilidUpdaterPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
