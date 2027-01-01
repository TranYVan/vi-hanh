# Checklist Vi Hành

Cập nhật: 01/01/2027. Làm từ trên xuống. Mục nào có "Xong khi" thì chỉ đánh dấu khi đạt đúng điều đó.

## Hiện trạng so với yêu cầu ban đầu

Đã chạy thử bản web trên trình duyệt tự động, cả bản Hà Giang lẫn bản gọi máy chủ thật. Chưa có gì được thử trên điện thoại thật.

| Yêu cầu | Hiện trạng | Còn thiếu |
|---|---|---|
| Web, Android, iOS | Web chạy được | Android và iOS mới có khung dự án, chưa đóng gói trên máy này |
| Tìm địa điểm | Được | |
| Bản đồ đường bộ, địa hình, vệ tinh | Được, có cả 3D | |
| Radar quán ngon, điểm đẹp | Một phần | Không biết quán nào ngon, chỉ xếp theo mức đầy đủ thông tin |
| Báo khu dân cư, tốc độ tối đa | Chạy được khi giả lập | Chưa thử ngoài đường |
| Vẽ, lập bản đồ, nối chặng | Một phần | Chưa kéo được điểm, chưa chèn điểm vào giữa, chưa vẽ tự do |
| Địa điểm 7 loại, đã đi và dự định | Được | |
| Recap ra video | Được, MP4 24 giây | Chưa đo trên điện thoại |
| Chia sẻ qua Google Maps | Được | Chuyến trên 11 điểm bị cắt thành nhiều link |
| Chia sẻ qua Google Earth | Một phần | Link chỉ mở đúng vùng, đường đi phải gửi bằng file KML |

## Cần quyết định trước

- [ ] **App dành cho ai?** Chỉ mình và vài người bạn, hay phát hành công khai. Nếu chỉ dùng riêng thì bỏ được phần lớn giai đoạn 3 và 5.
- [ ] **"Quán ngon" lấy từ đâu?** Xem mục 4.1.
- [ ] **Có cần tài khoản và đồng bộ giữa web với điện thoại không?** Hiện dữ liệu trên web và trên điện thoại tách rời nhau.

## Giai đoạn 0 - Nền móng

- [x] Tạo git repo và commit bản hiện tại.
- [ ] Cài Android Studio (SDK 37) và Xcode. Máy này chưa có cả hai.
- [x] `test/e2e.mjs` và `test/live.mjs` chạy được trên Mac.
- [x] Hai file đó báo thất bại khi kết quả sai.
- [x] Có lệnh `npm run test:e2e`.
- [ ] Cài trình duyệt để chạy kiểm tra giao diện: `npx playwright-core install chromium`.

## Giai đoạn 1 - Sửa lỗi và chống mất dữ liệu

Làm trước khi đi thử, để chuyến đi thử không bị mất dữ liệu.

- [x] **Kết thúc hành trình:** lưu xong mới xoá bản nháp. Lưu lỗi thì hành trình chuyển sang tạm dừng và vẫn còn.
- [x] **Xoá nhầm:** xoá địa điểm và hành trình đều hỏi lại.
- [x] **Sao lưu:** xuất và nhập toàn bộ dữ liệu, gồm cả ảnh, trong Cài đặt. Khi nhập chỉ thêm mục chưa có, không ghi đè.
- [x] **Nơi lưu trên web:** xin trình duyệt không tự xoá dữ liệu.
- [ ] **Nơi lưu trên điện thoại:** dữ liệu đang nằm trong IndexedDB, hệ điều hành có thể tự xoá khi máy đầy. Chuyển sang SQLite. Làm khi đã đóng gói được app, vì cần thử trên máy thật. Trước lúc đó hãy xuất bản sao lưu sau mỗi chuyến.
- [x] **Báo khi không lưu được:** hiện thông báo khi máy đầy hoặc trình duyệt chặn lưu trữ.
- [x] **Recap sai số liệu:** "Chạy thử" không còn tính vào thống kê và video.
- [x] **Giọng đọc đè nhau:** cảnh báo tốc độ được ưu tiên, radar phải chờ.
- [x] **Tạm dừng rồi tiếp tục:** quãng di chuyển lúc tạm dừng không được cộng km và không được nối đường.
- [x] **Radar báo quá xa và trùng:** chỉ tự báo điểm trong 700 m phía trước, gộp quán trùng tên.
- [x] **Tìm kiếm:** địa danh đứng trước tên đường. Gõ "dong van" lúc vừa mở app ra Đồng Văn, Tuyên Quang (Hà Giang cũ) ở vị trí thứ 2.

## Giai đoạn 2 - Đi thử trên đường thật

Đây là rủi ro lớn nhất: nếu định vị nền không ổn định khi chạy qua WebView thì phải viết phần ghi hành trình bằng mã native. Cần biết sớm, trước khi làm thêm tính năng.

- [ ] Cài được bản Android lên máy thật.
- [ ] Cài được bản iOS lên máy thật.
- [ ] Đi thử ít nhất 1 giờ, tắt màn hình, mở Google Maps chỉ đường song song. Kiểm tra hành trình không bị đứt.
- [ ] So quãng đường app ghi với đồng hồ xe hoặc Google Maps.
- [ ] Dừng đèn đỏ: tốc độ trên màn hình phải về 0. App chỉ nhận vị trí mới sau mỗi 5 m nên có thể đứng ở số cũ.
- [ ] Nghe được giọng đọc tiếng Việt qua tai nghe khi tắt màn hình và khi đang mở nhạc.
- [ ] Ghi lại mọi lần báo sai hoặc báo thiếu biển khu dân cư (R.420, R.421) và biển tốc độ.
- [ ] Đo pin tiêu thụ mỗi giờ.
- [ ] Thử hành trình dài khoảng 30.000 điểm. Mỗi lần có vị trí mới app chép lại cả mảng điểm và vẽ lại cả đường, nên có thể càng đi càng chậm.
- [ ] Tắt app đột ngột giữa chừng rồi mở lại: phải khôi phục được hành trình.
- [ ] Xuất video recap trên điện thoại, ghi lại thời gian. Trên máy Mac với trình duyệt không giao diện mất hơn 6 phút cho 24 giây video.
- [ ] Nút Back trên Android: đóng bảng đang mở chứ không thoát app.

Xong khi: đi trọn một ngày mà không mất đoạn nào, và có danh sách lỗi cảnh báo để sửa ở giai đoạn 3.

## Giai đoạn 3 - Dữ liệu ổn định và chạy khi mất sóng

- [ ] **Thay Overpass.** Đang dùng cho cả radar lẫn cảnh báo tốc độ. Quy định sử dụng gần như cấm app thương mại và không khuyến khích app nói chung. Chỉ một lần chạy thử đã bị chặn (lỗi 429), máy dự phòng thì trả lỗi 504. Hướng đề xuất: cắt sẵn dữ liệu Việt Nam từ OpenStreetMap thành từng ô và tự đặt trên máy chủ file tĩnh.
- [ ] **Thay máy chủ tìm đường và tìm kiếm.** Valhalla và Photon công cộng chỉ hợp để thử. Tự dựng hoặc dùng dịch vụ trả phí.
- [ ] **Ảnh vệ tinh Esri:** đăng ký tài khoản, và kiểm tra điều khoản có cho dùng ảnh trong video xuất ra không.
- [ ] **Bản đồ ngoại tuyến.** Nút "Tải cảnh báo ngoại tuyến" hiện chỉ tải dữ liệu đường, không tải nền bản đồ. Cho tải cả nền bản đồ, địa điểm và cảnh báo theo tỉnh hoặc theo chuyến.
- [ ] Tải trước ô dữ liệu phía trước theo hướng chạy, để không báo trễ khi qua ranh giới ô.
- [ ] Nút "Báo sai" ngay lúc chạy, để tự sửa vị trí biển khu dân cư và tốc độ. App đang suy ra khu dân cư từ vùng nhà ở trên bản đồ, không phải từ biển báo.
- [ ] Đọc lại mức tốc độ trong Văn bản hợp nhất 74/2026/VBHN-TT-BXD. Các nguồn tìm được vẫn ghi mức 60/50 và 40 km/h như trong code, nhưng chưa đọc được bản gốc, và đang có dự thảo sửa Thông tư 38/2024.

Xong khi: bật chế độ máy bay, chạy hết một chuyến đã tải mà bản đồ và cảnh báo vẫn hoạt động.

## Giai đoạn 4 - Hoàn thiện đúng yêu cầu ban đầu

- [ ] Tách `src/ui/App.tsx` thành từng màn hình trước khi thêm tính năng. File có 22 dòng dài hơn 300 ký tự, và nhiều tên biến một chữ cái trên toàn dự án.

### 4.1 Radar quán ngon

- [ ] Chọn một nguồn đánh giá:
  - Điểm do chính mình và bạn bè chấm. Rẻ nhất, dữ liệu ít lúc đầu, cần đồng bộ nếu muốn dùng chung.
  - Google Places UI Kit. Được phép đặt cạnh bản đồ không phải của Google. Cần tính chi phí trước.
  - Places API thường thì **không dùng được**: Google cấm hiện nội dung này cùng bản đồ không phải của Google, và cấm lưu lại điểm đánh giá.

### 4.2 Lập bản đồ chuyến đi

- [ ] Kéo điểm dừng ngay trên bản đồ.
- [ ] Xếp danh sách chuyến đi theo ngày tạo. Hiện thứ tự thay đổi ngẫu nhiên sau khi mở lại app.
- [ ] Chèn điểm vào giữa chặng. Hiện chỉ thêm được ở cuối rồi bấm mũi tên đưa lên.
- [ ] Vẽ đường tự do, cho đoạn không có trên bản đồ.
- [ ] Nhập KML từ Google My Maps và Google Earth. Hiện chỉ nhập được GPX.
- [ ] Gắn địa điểm đã lưu và hành trình đã chạy vào chuyến đi, để so kế hoạch với thực tế.

### 4.3 Recap

- [ ] Rút ngắn thời gian dựng theo kết quả đo ở giai đoạn 2.
- [ ] iOS 16.0 đến 16.3 không xuất được video. Nâng mức iOS tối thiểu lên 16.4.
- [ ] Hiện nhiều ảnh cho mỗi địa điểm. Hiện chỉ lấy ảnh đầu tiên.

### 4.4 Chia sẻ

- [ ] Thử link Google Maps và Google Earth trên Android và iPhone thật, cả máy có và không cài app.
- [ ] Quyết định cách chia sẻ cả cung đường: chấp nhận gửi KML cho Google Earth, hay làm một trang xem chuyến đi riêng với một link duy nhất. Cách sau cần máy chủ.

## Giai đoạn 5 - Phát hành

Chỉ cần khi phát hành công khai.

- [ ] Trang chính sách quyền riêng tư: app dùng vị trí nền và gửi toạ độ cho máy chủ bản đồ.
- [ ] Màn hình giải thích trước khi xin quyền vị trí.
- [ ] Android: khoá ký bản phát hành. `build.gradle` chưa có.
- [ ] Android: khai báo dịch vụ định vị nền trên Play Console, kèm video minh hoạ.
- [ ] Android: tài khoản cá nhân tạo sau 13/11/2023 phải thử kín với ít nhất 12 người trong 14 ngày liên tục.
- [ ] iOS: tài khoản Apple Developer, và file `PrivacyInfo.xcprivacy` (chưa có, plugin Filesystem bắt buộc).
- [ ] Thu thập báo lỗi từ máy người dùng.
- [ ] Đưa bản web lên một tên miền HTTPS. Định vị trên trình duyệt cần HTTPS.

## Đề xuất thêm, chưa có trong yêu cầu

Chưa nên làm trước khi xong giai đoạn 4.

- [ ] Nhạc nền cho video recap.
- [ ] Đi theo nhóm, thấy vị trí của nhau.
- [ ] Nhắc đổ xăng khi sắp vào đoạn dài không có cây xăng.

## Nguồn tham khảo

- [Quy định sử dụng Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API)
- [Điều khoản Google Maps Platform](https://cloud.google.com/maps-platform/terms/maps-service-terms), mục 15 và 16
- [Lưu trữ dữ liệu trong Capacitor](https://capacitorjs.com/docs/guides/storage)
- [Khai báo dịch vụ nền trên Google Play](https://support.google.com/googleplay/android-developer/answer/13392821)
- [Yêu cầu thử kín của Google Play](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Văn bản hợp nhất 74/2026/VBHN-TT-BXD](https://lawplayer.com/vn/act/vn-congbao-470578), bản đăng lại, cần đối chiếu bản gốc
