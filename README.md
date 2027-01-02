# Vi Hành

Bản đồ và nhật ký cho phượt thủ. Một mã nguồn chạy trên web, Android và iOS (React, MapLibre, Capacitor). Dữ liệu người dùng nằm trên máy của họ, chưa có tài khoản hay đồng bộ.

Việc cần làm nằm ở [docs/checklist.md](docs/checklist.md), lý do của các quyết định nằm ở [docs/adr](docs/adr/README.md).

## Chạy

Cần Node 24 trở lên.

| Việc | Lệnh |
|---|---|
| Chạy web để phát triển | `npm install && npm run dev` |
| Đóng gói web (cài được như app) | `npm run build`, kết quả ở `dist/` |
| Đóng gói phần web cho app điện thoại | `npm run build:app`, kết quả ở `dist-app/`. `npm run sync` đã gồm bước này |
| Một file HTML, mở là chạy | `npm run build:single` |
| Bản dùng thử Hà Giang, không cần mạng | `npm run build:demo` |
| Kiểm tra logic | `npm test` |
| Kiểm tra giao diện | `npx playwright-core install chromium` (một lần), rồi `npm run test:e2e`. Muốn dùng Chrome có sẵn thì đặt biến `CHROME_PATH` |
| Kiểm tra xuất video | `npm run build:demo && node test/e2e.mjs dist-demo test-results video` (mất vài phút) |
| Android | `npm run sync`, rồi `cd android && ./gradlew assembleDebug` (cần Android SDK 37, JDK 21) |
| iOS | `npm run sync`, rồi mở `ios/App/App.xcodeproj` bằng Xcode trên máy Mac |

### Chạy trên điện thoại

Qua Wi-Fi, nhanh nhưng không có định vị, ghi hành trình và xuất video vì không phải HTTPS. Tắt server đang chạy trước, rồi mở địa chỉ ở dòng `Network` trên điện thoại:

```bash
npm run dev -- --host
```

Cài app Android qua cáp USB, có định vị. Điện thoại phải bật Gỡ lỗi USB. Đường dẫn SDK dưới đây là của bản cài bằng Homebrew:

```bash
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
npm run sync
(cd android && ./gradlew assembleDebug)
$ANDROID_HOME/platform-tools/adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Kiểm tra giao diện bằng Brave có sẵn trên máy Mac:

```bash
CHROME_PATH="/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" npm run test:e2e
```

## Các phần

- `src/lib/roads.ts`: nhận biết khu dân cư và tốc độ tối đa. Một thay đổi phải được xác nhận qua 3 lần định vị trước khi báo.
- `src/lib/live.ts`: máy chủ trực tuyến. `src/lib/pack.ts`: gói dữ liệu ngoại tuyến, tự tìm đường trên máy.
- `src/lib/share.ts`: link Google Maps, Google Earth, file KML và GPX.
- `src/lib/googleLink.ts`: đọc tên và vị trí từ link Google Maps được dán. `src/lib/googlePlace.ts`: hỏi Google đích đến của link rút gọn và vị trí của quán, chỉ chạy trong app điện thoại.
- `src/lib/recording.ts`: thêm vị trí vào hành trình, tách đoạn khi xe di chuyển lúc tạm dừng.
- `src/lib/radar.ts`: gộp quán trùng, chọn điểm để tự báo. `src/lib/search.ts`: xếp thứ tự kết quả tìm kiếm.
- `src/lib/speech.ts`: hàng đợi giọng đọc, cảnh báo tốc độ được ưu tiên.
- `src/lib/backup.ts`: xuất và nhập bản sao lưu.
- `src/lib/recap.ts`: dựng video ngay trên máy người dùng.
- `src/lib/native.ts`: định vị nền, thông báo, giọng đọc, lưu file, nhận nút Chia sẻ của app khác (phần Android ở `SharedTextPlugin.java`).
- `src/map/style.ts`: ba kiểu bản đồ và các lớp của app.

## Nguồn dữ liệu

| Dùng cho | Nguồn | Cần biết trước khi phát hành |
|---|---|---|
| Bản đồ đường | OpenFreeMap (OpenStreetMap) | Miễn phí, không cam kết hoạt động liên tục |
| Địa hình, 3D | Mapzen Terrain Tiles trên AWS | Mở |
| Ảnh vệ tinh | Esri World Imagery | Cần đăng ký tài khoản ArcGIS khi phát hành |
| Tìm địa điểm | Photon | Máy chủ công cộng, chỉ hợp để thử |
| Địa điểm, đường, khu dân cư | Overpass (OpenStreetMap) | Máy chủ công cộng, chỉ hợp để thử |
| Tìm đường xe máy | Valhalla của FOSSGIS, dự phòng OSRM | Máy chủ công cộng, chỉ hợp để thử |
| Bản Hà Giang | Overture Maps 2026-12-16, Copernicus Sentinel-2 | Mở, phải ghi nguồn |

## Giới hạn đã biết

- Khu dân cư lấy từ vùng dân cư trên OpenStreetMap, không phải từ biển R.420/R.421. Nơi thiếu biển tốc độ thì dùng mức của Thông tư 38/2024/TT-BGTVT.
- Dữ liệu mở không có điểm đánh giá quán ăn.
- Bản web chỉ ghi và báo khi trang đang mở. Bản Android/iOS dùng định vị nền.
- Google Earth không nhận lộ trình qua link, nên lộ trình đi theo file KML.
