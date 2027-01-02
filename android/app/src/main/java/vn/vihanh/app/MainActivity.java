package vn.vihanh.app;

import android.content.Intent;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Android đưa lại nội dung chia sẻ cũ khi dựng lại app hoặc mở lại từ danh sách app gần đây.
        boolean isReopened = savedInstanceState != null || (getIntent().getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0;
        if (isReopened) setIntent(new Intent(Intent.ACTION_MAIN));
        registerPlugin(SharedTextPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
