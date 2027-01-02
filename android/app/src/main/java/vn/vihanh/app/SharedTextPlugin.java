package vn.vihanh.app;

import android.content.Intent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Chuyển đoạn chữ được chia sẻ từ app khác, ví dụ Google Maps, sang phần web. */
@CapacitorPlugin(name = "SharedText")
public class SharedTextPlugin extends Plugin {

    /** Capacitor gọi hàm này cả khi app vừa được mở bằng nút Chia sẻ, lúc phần web chưa kịp nghe, nên phải giữ lại sự kiện. */
    @Override
    protected void handleOnNewIntent(Intent intent) {
        if (!Intent.ACTION_SEND.equals(intent.getAction())) return;
        CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (text == null) return;
        JSObject data = new JSObject();
        data.put("text", text.toString());
        notifyListeners("sharedText", data, true);
    }
}
