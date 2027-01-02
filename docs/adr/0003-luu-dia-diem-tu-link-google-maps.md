# 0003 - Lưu địa điểm từ link Google Maps

- Ngày: 02/01/2027
- Trạng thái: Đã chốt. Đã làm phần dán link đầy đủ, link rút gọn trong app Android. Đã làm nhận chia sẻ trong app Android. Chưa làm link rút gọn và nhận chia sẻ trên web

## Bối cảnh

Tự chạm lên bản đồ rồi đặt tên thì có khi sai toạ độ. Cần cách tiện hơn: tìm trên Google Maps, đưa sang app, rồi chỉ việc bấm Lưu. Điện thoại đang dùng là Android.

## Kết quả thử với 3 link thật

Thử ngày 02/01/2027, link chép từ nút Chia sẻ. Link rút gọn chuyển hướng tới link có tên, địa chỉ và mã địa điểm, **không có toạ độ**.

| Link | Địa điểm | Toạ độ từ trang nhúng | Plus code lệch | Mã địa điểm lệch |
|---|---|---|---|---|
| [1](https://maps.app.goo.gl/BVE1TqNPAQUWqmxj8) | Cửa hàng Xăng dầu Petrolimex, QL1A, Hàm Kiệm | 10.9173946, 107.9860548 | 6 m | 15 m |
| [2](https://maps.app.goo.gl/f5dbj7jQFzuRCsVY6) | Tiệm Lẩu Hẻm, Vĩnh Hy | 11.7246121, 109.1938592 | không có | 2,8 km |
| [3](https://maps.app.goo.gl/raQ1MEPs5NqWWkz8A) | Chill in Vĩnh Hy | 11.7293757, 109.2012645 | 1 m | 3,7 km |

"Lệch" là khoảng cách so với toạ độ từ trang nhúng.

- **Plus code** (ví dụ `P6H2+QG2` ở đầu tên) cho vị trí đúng, nhưng không phải link nào cũng có. Nó bị rút ngắn nên cần một điểm gần đó để giải mã.
- **Trang nhúng** (`google.com/maps?cid=...&output=embed`) có toạ độ cho cả 3 link, kèm loại địa điểm.
- **Mã địa điểm** giải mã ra vị trí có thể sai vài km. Chỉ đủ làm điểm tham chiếu cho plus code.
- **Trang Google Maps thường** có chứa một toạ độ, nhưng cả 3 link đều ra cùng một điểm ở TP.HCM. Đó không phải vị trí quán.

## Quyết định

Nhận link Google Maps, đọc tên và toạ độ, mở form điền sẵn. Toạ độ lấy theo thứ tự:

1. Cặp `!3d...!4d...` trong link đầy đủ. Không dùng `@lat,lng`, vì đó là tâm màn hình.
2. Plus code trong tên, dùng mã địa điểm làm điểm tham chiếu.
3. Trang nhúng của Google.
4. Không có cách nào được thì báo rõ và mời dán toạ độ. Không tự đoán.

Hai đường đưa link vào app: dán vào ô tìm kiếm, và nút Chia sẻ của Google Maps trên Android khi bản web đã được cài vào máy.

## Hệ quả

- Cần một hàm nhỏ trên máy chủ, vì trình duyệt không đọc được link rút gọn và trang nhúng. Hàm chỉ nhận tên miền `maps.app.goo.gl` và các trang Google Maps cần thiết, không nhận địa chỉ tuỳ ý.
- Bản đồ phải hiện điểm vừa đọc được để kiểm tra trước khi lưu.
- Tên trong link gồm cả plus code và địa chỉ, nên phải tách lấy tên quán và vẫn cho sửa.

## Rủi ro đã biết

- **Trang nhúng không phải API chính thức.** Google có thể đổi hoặc chặn bất cứ lúc nào, và `robots.txt` của Google không cho truy cập tự động vào đường dẫn này. Vì vậy chỉ dùng khi không có plus code, và chỉ gọi khi người dùng đưa link vào.
- Mới thử từ máy cá nhân. Máy chủ trên đám mây có thể bị Google chặn, phải thử lại sau khi đặt lên.
- Điều khoản Google Maps cấm chép nội dung khi chưa được phép và cấm tải hàng loạt, không nói rõ về việc tự lưu vài địa điểm cho cá nhân. App chỉ lấy tên, vị trí và loại địa điểm, không lấy đánh giá hay ảnh.

## Bổ sung ngày 02/01/2027

Thêm sau khi làm xong phần dán link đầy đủ.

- **App Android có thể không cần máy chủ.** Nhận định "cần một hàm nhỏ trên máy chủ" ở trên chỉ đúng với bản web. App Android gọi mạng qua HTTP của hệ điều hành nên không bị trình duyệt chặn. Chưa thử trên máy thật.
- **Link rút gọn trả lời khác nhau tuỳ User-Agent.** Với Chrome trên máy tính, Google trả mã 200 và không chuyển hướng. Với Chrome trên Android, `ViHanh/0.1` và `node` thì trả mã 302, link đích nằm trong header `Location`. Chỉ cần đọc header này, không cần tải trang đích.
- **Cách gọi trang nhúng:** mã địa điểm có dạng `0x3170bfbfb1f3e279:0xe2bc89757b2cce9d`. Nửa sau đổi sang hệ thập phân là `cid`, dùng cho `google.com/maps?cid=<cid>&output=embed`. Truyền nguyên mã qua `ftid` thì không ra toạ độ.
- **Nửa đầu của mã** là mã ô S2, giải mã ra vị trí gần đúng. Đây là "mã địa điểm" trong bảng trên, chỉ dùng làm điểm tham chiếu cho plus code.
- **Đối chiếu lại toạ độ:** mở 3 link trên bằng trình duyệt máy tính, cặp `!3d...!4d...` trên thanh địa chỉ trùng với trang nhúng ở cả 3 link, kể cả Tiệm Lẩu Hẻm.
- **Đã thử app Android trên máy thật, không cần máy chủ.** Trên Realme RMX3930, app đọc được link đích của cả 3 link rút gọn và tải được trang nhúng của cả 3. Toạ độ trùng với bảng trên.
- **Đổi thứ tự lấy toạ độ:** dùng trang nhúng trước, tạm bỏ plus code. Trang nhúng cho đúng cả 3 link, còn plus code chỉ có ở 2 link và cần thêm code giải mã. Nếu Google chặn trang nhúng thì app mời dán toạ độ, lúc đó mới làm plus code.
- **Đọc trang nhúng:** chỉ nhận cặp toạ độ đứng ngay trước `cid` của đúng quán. Trang còn chứa toạ độ khác, ví dụ tâm bản đồ.
- **App Android nhận chia sẻ bằng một plugin nhỏ tự viết** (`SharedTextPlugin.java`), không thêm thư viện. Nhận được link thì app mở địa điểm trên bản đồ để kiểm tra, rồi mới bấm Lưu địa điểm. Nếu đang chấm điểm cho chuyến đi thì quán thành điểm của chuyến.

## Nguồn

- [Nhận chia sẻ trong web app](https://developer.chrome.com/docs/capabilities/web-apis/web-share-target). Trên Android, link thường nằm trong trường `text`.
- [Điều khoản Google Maps](https://www.google.com/help/terms_maps/)
- [robots.txt của Google](https://www.google.com/robots.txt)
