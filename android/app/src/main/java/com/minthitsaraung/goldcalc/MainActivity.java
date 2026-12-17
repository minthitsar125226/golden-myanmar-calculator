package com.minthitsaraung.goldcalc;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.minthitsaraung.goldcalc.ai.RingDetectionPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RingDetectionPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
