# 0002 - Tìm quán ngon trên Google Maps, hoãn Places UI Kit

- Ngày: 02/01/2027
- Trạng thái: Đã chốt

## Bối cảnh

Dữ liệu mở không có điểm đánh giá, nên radar không biết quán nào ngon. Google Maps có.

## Các phương án

- **Nút mở Google Maps** đúng vùng đang xem. Không cần API key, không tốn phí, nhưng phải chuyển app.
- **Nhúng Places UI Kit.** Danh sách quán hiện ngay trong app, lọc được theo điểm đánh giá (`minRating`), được phép dùng cạnh bản đồ không phải của Google. Cần API key.
- **Places API thường.** Ngoài châu Âu không được dùng cùng bản đồ không phải của Google. Với địa chỉ thanh toán ở châu Âu thì không được hiện trên bất kỳ bản đồ nào.

## Quyết định

Làm nút "Quán ngon quanh đây" mở Google Maps. Hoãn Places UI Kit.

Lý do hoãn: đã tìm quán trên Google Maps rồi đưa link về app ([0003](0003-luu-dia-diem-tu-link-google-maps.md)) thì Places UI Kit gần như trùng chức năng, lại thêm API key phải quản lý.

## Hệ quả

- Radar trong app giữ nguyên, vẫn không có điểm đánh giá.
- Xem lại Places UI Kit nếu việc chuyển qua lại giữa hai app gây bất tiện.

## Nguồn

- [Places UI Kit](https://developers.google.com/maps/documentation/javascript/places-ui-kit/overview)
- [Thay đổi của Places ở châu Âu](https://developers.google.com/maps/comms/eea/places)
