package com.minthitsaraung.goldcalc;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ArCoreDepthPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
