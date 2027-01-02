# Checklist Vi Hành

Cập nhật: 02/01/2027. Làm từ trên xuống. Mục nào có "Xong khi" thì chỉ đánh dấu khi đạt đúng điều đó.

**Hướng đi: làm bản web trước.** Android và iOS để sau, ở giai đoạn 6. Lý do của các quyết định nằm trong [docs/adr](adr/README.md).

## Hiện trạng so với yêu cầu ban đầu

Đã chạy thử bản web trên trình duyệt tự động, cả bản Hà Giang lẫn bản gọi máy chủ thật. Bản Android đã cài và mở được trên Realme RMX3930 (Android 16), chưa đi thử ngoài đường.

| Yêu cầu | Hiện trạng | Còn thiếu |
|---|---|---|
| Web, Android, iOS | Web chạy được. Android cài được lên máy thật | iOS mới có khung dự án, để sau |
| Tìm địa điểm | Được | |
| Bản đồ đường bộ, địa hình, vệ tinh | Được, có cả 3D | |
| Radar quán ngon, điểm đẹp | Một phần | Không biết quán nào ngon. Sẽ tìm trên Google Maps rồi đưa link về app, xem giai đoạn 3 |
| Báo khu dân cư, tốc độ tối đa | Chạy được khi giả lập | Chưa thử ngoài đường. Trên web chỉ báo khi trang đang mở và màn hình sáng. Tạm hoãn |
| Vẽ, lập bản đồ, nối chặng | Một phần | Chưa kéo được điểm, chưa chèn điểm vào giữa, chưa vẽ tự do |
| Địa điểm 7 loại, đã đi và dự định | Được | |
| Recap ra video | Được, MP4 24 giây | Mới thử trên Chromium. Tạm hoãn |
| Chia sẻ qua Google Maps | Được | Chuyến trên 11 điểm bị cắt thành nhiều link |
| Chia sẻ qua Google Earth | Một phần | Link chỉ mở đúng vùng, đường đi phải gửi bằng file KML |

## Bản web làm được gì và không làm được gì

- **Làm tốt:** tìm địa điểm, lập chuyến, lưu địa điểm, recap, chia sẻ.
- **Không làm được:** ghi hành trình và báo tốc độ khi tắt màn hình hoặc chuyển sang app khác. Đây là giới hạn của trình duyệt.
- Vì vậy khi chưa có app điện thoại, hành trình cho recap chủ yếu đến từ file GPX do app khác ghi (Strava, Garmin...).

## Cần quyết định trước

- [x] **Bản web dành cho ai?** Cho cá nhân. Giai đoạn 5 và các việc ghi "cần khi mở công khai" chưa phải làm.
- [x] **"Quán ngon" lấy từ đâu?** Tìm trên Google Maps, xem [ADR 0002](adr/0002-tim-quan-ngon-tren-google-maps.md).
- [x] **Bản đồ chính có đổi sang Google Maps không?** Không, giữ MapLibre cho cả app. Xem [ADR 0001](adr/0001-giu-maplibre-lam-ban-do-chinh.md).
- [ ] **Đặt bản web ở đâu?** Ví dụ Cloudflare Pages, Vercel hoặc Netlify. Phải có HTTPS và chạy được hàm nhỏ trên máy chủ.
- [ ] **Có cần tài khoản và đồng bộ không?** Hiện dữ liệu nằm riêng trên từng trình duyệt, muốn chuyển máy phải dùng bản sao lưu. Nên quyết định trước giai đoạn 6.

## Giai đoạn 0 - Nền móng

- [x] Tạo git repo và commit bản hiện tại.
- [x] `test/e2e.mjs` và `test/live.mjs` chạy được trên Mac.
- [x] Hai file đó báo thất bại khi kết quả sai.
- [x] Có lệnh `npm run test:e2e`.
- [x] Có trình duyệt để chạy kiểm tra giao diện. Trên máy này dùng Brave qua `CHROME_PATH`, xem README.

## Giai đoạn 1 - Sửa lỗi và chống mất dữ liệu

Đã xong cho bản web. Phần lưu trữ trên điện thoại chuyển sang giai đoạn 6.

- [x] **Kết thúc hành trình:** lưu xong mới xoá bản nháp. Lưu lỗi thì hành trình chuyển sang tạm dừng và vẫn còn.
- [x] **Xoá nhầm:** xoá địa điểm và hành trình đều hỏi lại.
- [x] **Sao lưu:** xuất và nhập toàn bộ dữ liệu, gồm cả ảnh, trong Cài đặt. Khi nhập chỉ thêm mục chưa có, không ghi đè.
- [x] **Nơi lưu trên web:** xin trình duyệt không tự xoá dữ liệu.
- [x] **Báo khi không lưu được:** hiện thông báo khi máy đầy hoặc trình duyệt chặn lưu trữ.
- [x] **Recap sai số liệu:** "Chạy thử" không còn tính vào thống kê và video.
- [x] **Giọng đọc đè nhau:** cảnh báo tốc độ được ưu tiên, radar phải chờ.
- [x] **Tạm dừng rồi tiếp tục:** quãng di chuyển lúc tạm dừng không được cộng km và không được nối đường.
- [x] **Radar báo quá xa và trùng:** chỉ tự báo điểm trong 700 m phía trước, gộp quán trùng tên.
- [x] **Tìm kiếm:** địa danh đứng trước tên đường. Gõ "dong van" lúc vừa mở app ra Đồng Văn, Tuyên Quang (Hà Giang cũ) ở vị trí thứ 2.

## Giai đoạn 2 - Lập chuyến trên web

- [ ] Đưa bản thử lên một địa chỉ HTTPS, để mở được trên trình duyệt điện thoại. Không có HTTPS thì trình duyệt không cho dùng định vị. Chọn nơi chạy được hàm nhỏ trên máy chủ, vì mục 3.1 cần.
- [ ] Trên máy tính, dòng hướng dẫn ở cột trái của tab Bản đồ bị bản đồ che mất mép phải (`.app:before` trong `src/ui/app.css`).
- [ ] Tách `src/ui/App.tsx` thành từng màn hình trước khi thêm tính năng. File có 22 dòng dài hơn 300 ký tự, và nhiều tên biến một chữ cái trên toàn dự án.
- [ ] Xếp danh sách chuyến đi theo ngày tạo. Hiện thứ tự thay đổi ngẫu nhiên sau khi mở lại app.
- [ ] Chèn điểm vào giữa chặng. Hiện chỉ thêm được ở cuối rồi bấm mũi tên đưa lên.
- [ ] Kéo điểm dừng ngay trên bản đồ.
- [ ] Vẽ đường tự do, cho đoạn không có trên bản đồ.
- [ ] Nhập KML từ Google My Maps và Google Earth. Hiện chỉ nhập được GPX.
- [ ] Gắn địa điểm đã lưu và hành trình đã chạy vào chuyến đi, để so kế hoạch với thực tế.
- [ ] Kiểm tra các thao tác trên với cả chuột (màn hình lớn) và ngón tay (màn hình điện thoại).

Xong khi: lập được trọn một chuyến nhiều ngày trên máy tính, rồi mở lại đúng như vậy sau khi tải lại trang.

## Giai đoạn 3 - Quán ngon và dữ liệu ổn định

### 3.1 Tìm trên Google Maps, lưu về app

Phần còn lại chia thành hai nhánh Android và web, làm song song được sau khi xong phần đọc link dùng chung. Nhánh Android không cần máy chủ, nhánh web cần bản HTTPS ở giai đoạn 2. Đọc phần bổ sung của [ADR 0003](adr/0003-luu-dia-diem-tu-link-google-maps.md) trước khi làm.

- [x] Thử đọc toạ độ từ 3 link chia sẻ thật. Cả 3 ra đúng, xem [ADR 0003](adr/0003-luu-dia-diem-tu-link-google-maps.md).
- [x] **Nút "Quán ngon quanh đây":** chọn Quán ăn hoặc Cafe, mở Google Maps đúng vùng đang xem.
- [x] **Dán link đầy đủ vào ô tìm kiếm:** đọc tên và toạ độ, hiện điểm trên bản đồ, bấm Lưu địa điểm thì form đã điền sẵn. Đã thử với 4 link thật lấy từ thanh địa chỉ.
- [x] **Dùng chung: đọc toạ độ từ link đích** qua trang nhúng (`src/lib/googlePlace.ts`). Không đọc được thì mời dán toạ độ, không tự đoán. Chưa đọc plus code, chỉ làm nếu Google chặn trang nhúng.
- [x] **Android: đọc link rút gọn `maps.app.goo.gl` ngay trong app,** không cần máy chủ. Đã thử với 3 link thật trên Realme RMX3930. Cả 3 ra đúng tên và vị trí quán, form lưu điền sẵn.
- [x] **Android: nhận chia sẻ từ Google Maps** (`SharedTextPlugin.java`). Đã thử từ chính app Google Maps trên Realme RMX3930.
- [ ] **Web: đọc link rút gọn** qua một hàm nhỏ trên máy chủ. Thử lại 3 link trên sau khi đặt lên, vì Google có thể chặn máy chủ đám mây.
- [ ] **Web: nhận chia sẻ trên Android,** khi bản web đã được cài vào máy.
- [x] Sửa lời hướng dẫn khi dán link không đọc được. Trên điện thoại giờ bảo "chạm giữ" thay vì "bấm chuột phải".
- [x] Form lưu từ link chọn sẵn loại theo trang nhúng của Google. Loại không nằm trong bảng ở `src/lib/googlePlace.ts` thì vẫn để "Ngắm cảnh". Link đầy đủ có sẵn toạ độ thì không tải trang nhúng, nên cũng vẫn để "Ngắm cảnh".
- [x] Tìm hoặc chia sẻ lại một quán đã lưu thì mở quán đó, không tạo bản trùng. Hai điểm được coi là một khi cùng tên và cách nhau không quá 100 m, nên quán đã đổi tên sau khi lưu thì không nhận ra.
- [ ] Ở danh sách Chuyến đi và tab Recap, chọn kết quả tìm kiếm chỉ đánh dấu trên bản đồ, không hiện nút lưu.
- [ ] Thử trên điện thoại thật: nút ★ có mở app Google Maps đúng vùng không.

Xong khi: trên điện thoại Android, bấm Chia sẻ một quán trong Google Maps, chọn Vi Hành, bấm Lưu, và quán nằm đúng vị trí mà không phải gõ gì.

### 3.2 Dữ liệu ổn định

- [ ] **Thay Overpass.** Đang dùng cho cả radar lẫn cảnh báo tốc độ. Quy định sử dụng gần như cấm app thương mại và không khuyến khích app nói chung. Chỉ một lần chạy thử đã bị chặn (lỗi 429), máy dự phòng thì trả lỗi 504. Hướng đề xuất: cắt sẵn dữ liệu Việt Nam từ OpenStreetMap thành từng ô và tự đặt trên máy chủ file tĩnh. Bản điện thoại sau này dùng lại được.
- [ ] **Thay máy chủ tìm đường và tìm kiếm.** Valhalla và Photon công cộng chỉ hợp để thử. Tự dựng hoặc dùng dịch vụ trả phí. Cần khi mở công khai.

Xong khi: quét radar liên tục ở nhiều nơi trong 10 phút mà không gặp lỗi máy chủ.

## Giai đoạn 4 - Chia sẻ trên web

- [ ] Thử link Google Maps và Google Earth trên máy tính, Android và iPhone, cả máy có và không cài app.
- [ ] Quyết định cách chia sẻ cả cung đường: chấp nhận gửi KML cho Google Earth, hay làm một trang xem chuyến đi riêng với một link duy nhất. Cách sau cần máy chủ.

Xong khi: gửi link một chuyến có thật cho một người khác xem được.

## Giai đoạn 5 - Mở bản web cho người khác dùng

Chỉ cần khi mở công khai.

- [ ] Tên miền chính thức.
- [ ] Trang chính sách quyền riêng tư: app gửi toạ độ cho máy chủ bản đồ.
- [ ] Giải thích lý do trước khi trình duyệt hỏi quyền vị trí.
- [ ] Safari có thể xoá dữ liệu của trang sau 7 ngày không dùng, trừ khi trang được thêm vào màn hình chính. Nhắc người dùng thêm vào màn hình chính hoặc xuất bản sao lưu.
- [ ] Thu thập báo lỗi từ máy người dùng.

## Giai đoạn 6 - Android và iOS, làm sau

Rủi ro lớn nhất của cả dự án nằm ở đây: nếu định vị nền không ổn định khi chạy qua WebView thì phải viết phần ghi hành trình bằng mã native. Khi bắt đầu giai đoạn này, hãy thử việc đó trước tiên.

### 6.1 Đóng gói

- [x] Cài Android SDK dạng dòng lệnh (không cần Android Studio) và đưa bản Android lên máy thật. Lệnh ở README.
- [x] **Sau khi cài bản mới, lần mở đầu tiên vẫn chạy code cũ.** App điện thoại giờ đóng gói riêng (`npm run build:app`). Service worker trong app chỉ lưu nền bản đồ, không lưu code. Không gỡ hẳn, vì nó giữ cả kiểu bản đồ và các ô đã xem để dùng khi mất sóng. Đã thử trên Realme RMX3930, và có `test/appUpdate.mjs` kiểm tra lại. Máy còn bản cũ thì lần mở đầu sau khi cài bản sửa vẫn là code cũ, từ lần sau thì hết.
- [ ] Cài Xcode và đưa bản iOS lên máy thật.
- [ ] Chuyển nơi lưu dữ liệu sang SQLite. Dữ liệu đang nằm trong IndexedDB, hệ điều hành có thể tự xoá khi máy đầy.
- [ ] iOS 16.0 đến 16.3 không xuất được video. Nâng mức iOS tối thiểu lên 16.4.
- [ ] Nút Back trên Android: đóng bảng đang mở chứ không thoát app.
- [x] **Thanh điều hướng Android che phần dưới của hộp thoại.** Khung hộp thoại giờ chừa lề dưới theo `--sb`. Đã kiểm tra hộp thoại Lưu địa điểm, Cài đặt và Chia sẻ trên Realme RMX3930. Chưa mở Video recap, nhưng nó dùng chung khung này.

### 6.2 Đi thử trên đường thật

- [ ] Đi thử ít nhất 1 giờ, tắt màn hình, mở Google Maps chỉ đường song song. Kiểm tra hành trình không bị đứt.
- [ ] So quãng đường app ghi với đồng hồ xe hoặc Google Maps.
- [ ] Dừng đèn đỏ: tốc độ trên màn hình phải về 0. App chỉ nhận vị trí mới sau mỗi 5 m nên có thể đứng ở số cũ.
- [ ] Nghe được giọng đọc tiếng Việt qua tai nghe khi tắt màn hình và khi đang mở nhạc.
- [ ] Đo pin tiêu thụ mỗi giờ.
- [ ] Thử hành trình dài khoảng 30.000 điểm. Mỗi lần có vị trí mới app chép lại cả mảng điểm và vẽ lại cả đường, nên có thể càng đi càng chậm.
- [ ] Tắt app đột ngột giữa chừng rồi mở lại: phải khôi phục được hành trình.

Xong khi: đi trọn một ngày mà không mất đoạn nào.

### 6.3 Chạy khi mất sóng

- [ ] **Bản đồ ngoại tuyến.** Nút "Tải cảnh báo ngoại tuyến" hiện chỉ tải dữ liệu đường, không tải nền bản đồ. Cho tải cả nền bản đồ, địa điểm và cảnh báo theo tỉnh hoặc theo chuyến.

Xong khi: bật chế độ máy bay, chạy hết một chuyến đã tải mà bản đồ vẫn hoạt động.

### 6.4 Đưa lên kho ứng dụng

- [ ] Bổ sung chính sách quyền riêng tư cho định vị nền.
- [ ] Android: khoá ký bản phát hành. `build.gradle` chưa có.
- [ ] Android: khai báo dịch vụ định vị nền trên Play Console, kèm video minh hoạ.
- [ ] Android: tài khoản cá nhân tạo sau 13/11/2023 phải thử kín với ít nhất 12 người trong 14 ngày liên tục.
- [ ] iOS: tài khoản Apple Developer, và file `PrivacyInfo.xcprivacy` (chưa có, plugin Filesystem bắt buộc).

## Tạm hoãn

Code hiện có giữ nguyên. Lý do ở [ADR 0002](adr/0002-tim-quan-ngon-tren-google-maps.md) và [ADR 0004](adr/0004-hoan-recap-va-bao-toc-do.md).

**Places UI Kit**

- [ ] Nhúng danh sách quán của Google vào app. Xem lại nếu việc chuyển qua lại giữa hai app gây bất tiện.

**Recap ra video**

- [ ] Thử xuất video trên Chrome, Edge, Safari và Firefox. Trình duyệt nào không hỗ trợ thì phải báo rõ trước khi bấm dựng.
- [ ] Đo thời gian dựng trên trình duyệt bình thường rồi rút ngắn. Bản không giao diện trên máy Mac mất hơn 6 phút cho 24 giây video.
- [ ] Hiện nhiều ảnh cho mỗi địa điểm. Hiện chỉ lấy ảnh đầu tiên.
- [ ] Thử nhập file GPX thật từ Strava, Garmin và các app ghi hành trình khác.
- [ ] Xuất video recap trên điện thoại, ghi lại thời gian.
- [ ] **Ảnh vệ tinh Esri:** đăng ký tài khoản, và kiểm tra điều khoản có cho dùng ảnh trong video xuất ra không.

**Báo tốc độ và khu dân cư**

- [ ] Ghi lại mọi lần báo sai hoặc báo thiếu biển khu dân cư (R.420, R.421) và biển tốc độ.
- [ ] Tải trước ô dữ liệu phía trước theo hướng chạy, để không báo trễ khi qua ranh giới ô.
- [ ] Nút "Báo sai" ngay lúc chạy, để tự sửa vị trí biển khu dân cư và tốc độ. App đang suy ra khu dân cư từ vùng nhà ở trên bản đồ, không phải từ biển báo.
- [ ] Đọc lại mức tốc độ trong Văn bản hợp nhất 74/2026/VBHN-TT-BXD. Các nguồn tìm được vẫn ghi mức 60/50 và 40 km/h như trong code, nhưng chưa đọc được bản gốc, và đang có dự thảo sửa Thông tư 38/2024.

## Đề xuất thêm, chưa có trong yêu cầu

Chưa nên làm trước khi xong giai đoạn 4. Hai mục cuối cần app điện thoại.

- [ ] Nhạc nền cho video recap.
- [ ] Đi theo nhóm, thấy vị trí của nhau.
- [ ] Nhắc đổ xăng khi sắp vào đoạn dài không có cây xăng.

## Nguồn tham khảo

- [Quy định sử dụng Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API)
- [Điều khoản Google Maps Platform](https://cloud.google.com/maps-platform/terms/maps-service-terms), mục 15 và 16
- [Trình duyệt lưu dữ liệu thế nào và khi nào xoá](https://web.dev/articles/storage-for-the-web)
- [Lưu trữ dữ liệu trong Capacitor](https://capacitorjs.com/docs/guides/storage)
- [Khai báo dịch vụ nền trên Google Play](https://support.google.com/googleplay/android-developer/answer/13392821)
- [Yêu cầu thử kín của Google Play](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Văn bản hợp nhất 74/2026/VBHN-TT-BXD](https://lawplayer.com/vn/act/vn-congbao-470578), bản đăng lại, cần đối chiếu bản gốc
