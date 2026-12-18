package com.minthitsaraung.goldcalc;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.minthitsaraung.goldcalc.ai.RingDetectionPlugin;
import com.minthitsaraung.goldcalc.ai.ArCoreDiagnosticsPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RingDetectionPlugin.class);
        registerPlugin(ArCoreDiagnosticsPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
