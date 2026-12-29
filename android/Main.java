package dev.project5k.lab;

import android.app.Activity;
import android.os.Bundle;
import android.net.Uri;
import android.webkit.*;
import android.widget.*;
import android.Manifest;

public class Main extends Activity {
    private WebView web;
    private PermissionRequest pending;
    private String host;
    private boolean active;

    public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(40,120,40,80);
        TextView label = new TextView(this);
        label.setText("PROJECT5K   /   LAN lab\n\nEnter your trusted server IP or hostname only. Use the same Wi-Fi.\n");
        label.setTextSize(20);
        EditText address = new EditText(this);
        address.setSingleLine();
        address.setHint("192.168.1.10");
        address.setText(getPreferences(0).getString("host",""));
        box.addView(label);
        box.addView(address);
        CheckBox fixture = new CheckBox(this);
        fixture.setText("TV test video with clicks");
        box.addView(fixture);
        for (boolean tv : new boolean[]{false,true}) {
            Button button = new Button(this);
            button.setText(tv ? "TV receiver" : "Phone microphone");
            button.setOnClickListener(v -> {
                host = address.getText().toString().trim();
                if (!host.matches("[a-zA-Z0-9.-]+")) {
                    address.setError("Hostname only");
                    return;
                }
                getPreferences(0).edit().putString("host",host).apply();
                open(tv,fixture.isChecked());
            });
            box.addView(button);
        }
        Button lab = new Button(this);
        lab.setText("Local capture benchmark");
        lab.setOnClickListener(v -> startActivity(new android.content.Intent(this,Capture.class)));
        box.addView(lab);
        setContentView(box);
    }
    private boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && host.equalsIgnoreCase(uri.getHost()) && uri.getPort()==3000;
    }
    private void open(boolean tv,boolean fixture) {
        web = new WebView(this);
        web.setFitsSystemWindows(true);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient(){
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return req.isForMainFrame() && !trusted(req.getUrl());
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            public void onPermissionRequest(PermissionRequest r) {
                if (!active || tv || pending!=null || !trusted(r.getOrigin()) ||
                    !java.util.Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                    r.deny();
                    return;
                }
                pending = r;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO)==0) resolve(true);
                else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},1);
            }
            public void onPermissionRequestCanceled(PermissionRequest r) {
                if (pending==r) pending=null;
            }
        });
        web.setDownloadListener((url,ua,disposition,type,size)->{
            if (url.startsWith("data:application/json,")) {
                startActivity(android.content.Intent.createChooser(new android.content.Intent(android.content.Intent.ACTION_SEND)
                  .setType("text/plain").putExtra(android.content.Intent.EXTRA_TEXT,Uri.decode(url.substring(url.indexOf(',')+1))),"Share diagnostics"));
            }
        });
        setContentView(web);
        web.loadUrl("https://"+host+":3000/"+(tv?(fixture?"?tv&fixture":"?tv"):""));
    }
    private void resolve(boolean allow) {
        if (pending==null) return;
        if (allow) pending.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        else pending.deny();
        pending=null;
    }
    public void onRequestPermissionsResult(int id,String[] names,int[] grants) {
        resolve(grants.length>0 && grants[0]==0);
    }
    protected void onResume(){ super.onResume(); active=true; }
    protected void onPause(){
        active=false;
        if(web!=null && pending==null) web.evaluateJavascript("window.stopMic?.()",null);
        super.onPause();
    }
    protected void onStop(){
        resolve(false);
        if(web!=null) web.loadUrl("about:blank");
        super.onStop();
    }
    protected void onRestart(){ super.onRestart(); if(web!=null) recreate(); }
    protected void onDestroy(){ if(web!=null) web.destroy(); super.onDestroy(); }
}
