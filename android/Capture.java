package dev.project5k.lab;

import android.app.Activity;
import android.media.*;
import android.widget.*;
import android.os.Bundle;
import android.Manifest;
import java.util.Arrays;

public class Capture extends Activity {
    private volatile boolean running;
    private Thread worker;
    private TextView results;
    private CheckBox fx, small;

    public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setPadding(36,120,36,80);
        results = new TextView(this);
        results.setTextSize(18);
        results.setText("AudioRecord • 5 seconds, local only. No recordings saved.\nRead timing excludes network and playback.");
        fx = new CheckBox(this);
        fx.setText("Voice communication instead of unprocessed");
        small = new CheckBox(this);
        small.setText("5 ms reads instead of 10 ms");
        Button start = new Button(this);
        start.setText("Start mic test");
        start.setOnClickListener(v->{
            if(checkSelfPermission(Manifest.permission.RECORD_AUDIO)!=0){
                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO},2);
                results.setText("After granting permission tap Start again.");
                return;
            }
            if(worker!=null && worker.isAlive()) return;
            running=true;
            results.setText("MIC ACTIVE • testing…");
            int source = fx.isChecked()? MediaRecorder.AudioSource.VOICE_COMMUNICATION:MediaRecorder.AudioSource.UNPROCESSED;
            int frames = small.isChecked()?240:480;
            worker = new Thread(()->measure(source,frames));
            worker.start();
        });
        Button stop = new Button(this);
        stop.setText("Stop microphone");
        stop.setOnClickListener(v->running=false);
        box.addView(fx);
        box.addView(small);
        box.addView(start);
        box.addView(stop);
        box.addView(results);
        setContentView(box);
    }

    private void measure(int source,int frames) {
        AudioRecord mic=null;
        String output;
        try {
            android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_AUDIO);
            int mono=AudioFormat.CHANNEL_IN_MONO, pcm=AudioFormat.ENCODING_PCM_16BIT;
            int min=AudioRecord.getMinBufferSize(48000,mono,pcm);
            if(min<=0) throw new IllegalStateException("48 kHz unavailable");
            mic=new AudioRecord(source,48000,mono,pcm,Math.max(min,frames*4));
            short[] buffer=new short[frames];
            long[] intervals=new long[1200];
            int count=0, partial=0;
            if(!running) return;
            mic.startRecording();
            long previous=System.nanoTime(), end=previous+5000000000L;
            while(running && previous<end && count<intervals.length) {
                int n=mic.read(buffer,0,frames);
                long now=System.nanoTime();
                if(n<=0) throw new IllegalStateException("read failed "+n);
                if(n<frames) partial++;
                intervals[count++]=now-previous;
                previous=now;
            }
            AudioDeviceInfo route=mic.getRoutedDevice();
            mic.stop();
            Arrays.sort(intervals,0,count);
            output=count==0?"Stopped":"Source "+source+" • "+mic.getSampleRate()+" Hz\n"+
                "Route "+(route==null?"unknown":route.getProductName()+" type "+route.getType())+
                "\nBuffer "+mic.getBufferSizeInFrames()+" frames, reads "+frames+
                "\nRead interval median "+intervals[count/2]/1e6+
                " ms, p95 "+intervals[(count*95-1)/100]/1e6+" ms\n"+
                count+" reads, "+partial+" partial";
        } catch(Exception e) {
            output=e.toString();
        } finally {
            if(mic!=null) mic.release();
            running=false;
        }
        String message="Mic off\n"+output;
        runOnUiThread(()->results.setText(message));
    }
    protected void onPause(){ running=false; super.onPause(); }
}
