# Vi Hành

Bản đồ và nhật ký cho phượt thủ. Một mã nguồn chạy trên web, Android và iOS (React, MapLibre, Capacitor). Dữ liệu người dùng nằm trên máy của họ, chưa có tài khoản hay đồng bộ.

## Chạy

Cần Node 24 trở lên.

| Việc | Lệnh |
|---|---|
| Chạy web để phát triển | `npm install && npm run dev` |
| Đóng gói web (cài được như app) | `npm run build`, kết quả ở `dist/` |
| Một file HTML, mở là chạy | `npm run build:single` |
| Bản dùng thử Hà Giang, không cần mạng | `npm run build:demo` |
| Kiểm tra tự động | `npm test`, `node test/e2e.mjs`, `node test/live.mjs` (hai lệnh sau cần Chrome và bản đã đóng gói) |
| Android | `npm run sync`, rồi `cd android && ./gradlew assembleDebug` (cần Android SDK 37, JDK 21) |
| iOS | `npm run sync`, rồi mở `ios/App/App.xcodeproj` bằng Xcode trên máy Mac |

## Các phần

- `src/lib/roads.ts`: nhận biết khu dân cư và tốc độ tối đa. Một thay đổi phải được xác nhận qua 3 lần định vị trước khi báo.
- `src/lib/live.ts`: máy chủ trực tuyến. `src/lib/pack.ts`: gói dữ liệu ngoại tuyến, tự tìm đường trên máy.
- `src/lib/share.ts`: link Google Maps, Google Earth, file KML và GPX.
- `src/lib/recap.ts`: dựng video ngay trên máy người dùng.
- `src/lib/native.ts`: định vị nền, thông báo, giọng đọc, lưu file.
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
