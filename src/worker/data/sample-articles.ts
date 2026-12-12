// Bài nguồn mẫu cho chế độ SOURCE_MODE=sample: 8 bài kiến thức sức khỏe và tin tức của một thương hiệu mẫu.
// Nội dung tự soạn để minh họa; thay bằng website của bạn qua SOURCE_MODE=wordpress.
import type { Source } from "../sources";

export const SAMPLE_SITE = "https://example.com";

const ARTICLES: { id: number; slug: string; title: string; published_at: string; category: string; text: string[] }[] = [
  {
    "id": 1,
    "slug": "omega-3-va-suc-khoe-tim-mach",
    "title": "Omega-3 là gì và vì sao nên có trong bữa ăn hằng tuần",
    "published_at": "2026-12-08T02:00:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Omega-3 là nhóm axit béo không no mà cơ thể không tự tạo đủ, vì vậy chúng ta phải lấy từ thức ăn. Hai dạng được nhắc đến nhiều nhất là EPA và DHA, có nhiều trong cá biển béo như cá hồi, cá thu, cá trích; dạng ALA có trong hạt lanh, hạt chia và quả óc chó.",
      "Các hướng dẫn dinh dưỡng thường khuyến nghị người trưởng thành ăn cá béo khoảng hai bữa mỗi tuần. Một bữa tương đương khoảng 100 đến 150 gam cá đã chế biến. Cách nấu cũng quan trọng: hấp, nướng hoặc kho nhạt giữ được chất béo tốt hơn so với chiên ngập dầu.",
      "Với nhiều gia đình, việc ăn cá đều đặn không phải lúc nào cũng dễ. Lịch làm việc bận rộn, khẩu vị của trẻ nhỏ hoặc giá cá biển theo mùa đều có thể khiến bữa ăn thiếu nguồn omega-3. Khi đó, một số người chọn bổ sung thêm từ thực phẩm chức năng sau khi tham khảo ý kiến nhân viên y tế.",
      "Viên uống Omega-3 1000 mg là thực phẩm bảo vệ sức khỏe, được thiết kế để bổ sung axit béo omega-3 cho người chưa ăn đủ cá trong chế độ ăn hằng ngày. Mỗi viên chứa 1000 mg dầu cá tinh chế. Sản phẩm không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh.",
      "Dù chọn nguồn nào, bạn nên nhớ vài điều nhỏ sau đây. Thứ nhất, omega-3 là một phần của chế độ ăn cân đối chứ không thay thế rau xanh, trái cây và ngũ cốc nguyên hạt. Thứ hai, người đang dùng thuốc, phụ nữ mang thai hoặc cho con bú nên hỏi bác sĩ trước khi bắt đầu bổ sung. Thứ ba, nên uống cùng bữa ăn có chất béo để cơ thể hấp thu thuận lợi hơn.",
      "Một thói quen dễ áp dụng là lên thực đơn cả tuần vào cuối tuần trước, dành sẵn hai ngày cho món cá. Bạn cũng có thể rắc một thìa hạt chia lên sữa chua hoặc yến mạch vào bữa sáng để tăng thêm chất béo có lợi từ thực vật.",
      "Cuối cùng, hãy đọc kỹ nhãn sản phẩm, chú ý hàm lượng, hạn sử dụng và hướng dẫn sử dụng. Chế độ ăn đa dạng, vận động đều đặn và ngủ đủ giấc vẫn là nền tảng quan trọng nhất cho sức khỏe lâu dài."
    ]
  },
  {
    "id": 2,
    "slug": "vitamin-d3-cho-tre-nho",
    "title": "Vitamin D3 cho trẻ nhỏ: cần biết gì để bổ sung đúng cách",
    "published_at": "2026-12-03T03:00:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Vitamin D giúp cơ thể hấp thu canxi và phospho, hai khoáng chất cần cho xương và răng chắc khỏe. Ở trẻ nhỏ đang lớn nhanh, nhu cầu này càng được quan tâm. Cơ thể có thể tự tạo vitamin D khi da tiếp xúc với ánh nắng, nhưng lượng tạo ra phụ thuộc vào thời gian, khung giờ và mức độ che chắn của quần áo, kem chống nắng.",
      "Nhiều gia đình sống ở thành phố ít có cơ hội cho trẻ ra nắng buổi sáng sớm. Trẻ bú mẹ hoàn toàn cũng thường được bác sĩ nhi khoa tư vấn về việc bổ sung vitamin D vì sữa mẹ chứa lượng vitamin D tương đối thấp. Vì vậy, câu hỏi bổ sung thế nào cho đúng là điều nhiều bố mẹ thắc mắc.",
      "Thực phẩm tự nhiên chứa vitamin D gồm cá béo, lòng đỏ trứng và một số loại nấm. Một số loại sữa và ngũ cốc ăn sáng cũng được bổ sung vitamin D. Tuy nhiên, với trẻ ăn ít đa dạng, lượng này có thể chưa đáp ứng đủ.",
      "Siro Vitamin D3 cho trẻ là thực phẩm bảo vệ sức khỏe dạng siro, dễ uống, bổ sung vitamin D3 cho trẻ em. Sản phẩm không phải là thuốc, không có tác dụng thay thế thuốc chữa bệnh. Liều dùng cụ thể cần theo hướng dẫn trên nhãn và tư vấn của bác sĩ nhi khoa, đặc biệt với trẻ dưới một tuổi.",
      "Một số lưu ý cho bố mẹ: không tự ý tăng liều vì cho rằng càng nhiều càng tốt, vì vitamin D là vitamin tan trong dầu và dư thừa kéo dài không có lợi. Hãy cho trẻ uống vào cùng bữa ăn, dùng dụng cụ đong đi kèm và bảo quản nơi khô mát, tránh ánh nắng trực tiếp. Nếu trẻ đang dùng nhiều sản phẩm bổ sung, hãy cộng tổng lượng vitamin D từ tất cả các nguồn.",
      "Bên cạnh bổ sung, hãy duy trì thói quen cho trẻ chơi ngoài trời vào buổi sáng, khoảng 10 đến 15 phút mỗi ngày khi thời tiết cho phép, kèm các biện pháp bảo vệ da phù hợp. Bữa ăn đa dạng với sữa, trứng, cá và rau xanh vẫn là nền tảng cho sự phát triển của trẻ.",
      "Nếu bạn lo lắng về chiều cao, răng hoặc giấc ngủ của con, hãy đưa trẻ đi khám định kỳ để được đánh giá đầy đủ thay vì chỉ dựa vào một loại vitamin."
    ]
  },
  {
    "id": 3,
    "slug": "ngu-du-giac-thoi-quen-buoi-toi",
    "title": "Năm thói quen buổi tối giúp bạn ngủ ngon hơn",
    "published_at": "2026-11-27T01:30:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Giấc ngủ chất lượng không chỉ đến từ số giờ nằm trên giường. Cách chúng ta kết thúc một ngày cũng ảnh hưởng đến việc dễ vào giấc và ngủ sâu hay không. Dưới đây là năm thói quen đơn giản bạn có thể thử trong hai tuần để xem cơ thể phản ứng ra sao.",
      "Thứ nhất, đi ngủ và thức dậy vào giờ cố định, kể cả cuối tuần. Cơ thể có đồng hồ sinh học và sẽ hoạt động ổn định hơn khi lịch sinh hoạt đều đặn. Chênh lệch quá lớn giữa ngày thường và ngày nghỉ dễ khiến bạn mệt vào sáng thứ Hai.",
      "Thứ hai, giảm ánh sáng mạnh trong một giờ trước khi ngủ. Hãy hạ độ sáng đèn, chuyển sang đèn vàng và đặt điện thoại ra xa giường. Màn hình sáng khiến não tiếp tục tỉnh táo, nên nếu bạn có thói quen lướt mạng trước khi ngủ, hãy thử thay bằng đọc vài trang sách giấy.",
      "Thứ ba, hạn chế cà phê, trà đặc và nước tăng lực từ đầu giờ chiều. Caffeine có thể còn tác động trong cơ thể nhiều giờ sau khi uống. Nếu bạn nhạy cảm, hãy thử chuyển sang trà thảo mộc không caffeine vào buổi tối.",
      "Thứ tư, ăn tối nhẹ nhàng và cách giờ ngủ ít nhất hai đến ba giờ. Bữa ăn quá no hoặc quá nhiều dầu mỡ có thể gây khó chịu khi nằm. Nếu đói trước khi ngủ, một quả chuối nhỏ hoặc cốc sữa ấm là lựa chọn nhẹ nhàng.",
      "Thứ năm, dành mười phút thư giãn: hít thở chậm, giãn cơ cổ vai, viết ra những việc cần làm ngày mai để đầu óc nhẹ hơn. Phòng ngủ nên mát, tối và yên tĩnh.",
      "Những thay đổi này nhỏ nhưng cần thời gian để thành thói quen. Hãy ghi lại giờ ngủ và cảm nhận mỗi sáng trong hai tuần. Nếu tình trạng khó ngủ kéo dài nhiều tuần hoặc ảnh hưởng đến công việc, bạn nên gặp bác sĩ để được tư vấn phù hợp."
    ]
  },
  {
    "id": 4,
    "slug": "mat-moi-khi-lam-viec-voi-man-hinh",
    "title": "Làm việc với màn hình cả ngày: cách giữ đôi mắt thoải mái",
    "published_at": "2026-11-20T02:30:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Nhiều người làm văn phòng dành tám giờ hoặc hơn mỗi ngày trước máy tính, chưa kể thời gian dùng điện thoại. Khi nhìn màn hình lâu, chúng ta chớp mắt ít hơn, bề mặt mắt dễ khô và cảm giác mỏi, cay, nhìn mờ thoáng qua là điều khá thường gặp.",
      "Một quy tắc dễ nhớ là 20-20-20: cứ sau 20 phút làm việc, hãy nhìn vào một vật cách xa khoảng 6 mét (20 feet) trong ít nhất 20 giây. Thói quen này giúp cơ mắt được thả lỏng và nhắc bạn chớp mắt thường xuyên hơn.",
      "Tư thế ngồi và vị trí màn hình cũng quan trọng. Mép trên màn hình nên ngang hoặc thấp hơn tầm mắt một chút, cách mắt khoảng một sải tay. Hãy điều chỉnh độ sáng màn hình gần với độ sáng của căn phòng, tránh để ánh sáng cửa sổ hoặc đèn chiếu thẳng vào màn hình gây chói.",
      "Độ ẩm không khí trong phòng điều hòa thường thấp. Bạn có thể đặt một cốc nước hoặc chậu cây nhỏ trên bàn, uống nước đều đặn và dùng nước nhỏ mắt nhân tạo khi cần, theo tư vấn của dược sĩ. Tránh để quạt hoặc gió điều hòa thổi thẳng vào mặt.",
      "Về dinh dưỡng, chế độ ăn nhiều rau lá xanh đậm, trái cây nhiều màu sắc, trứng và cá giúp cung cấp các vitamin và khoáng chất cần cho cơ thể nói chung. Không có một món ăn hay một loại thực phẩm nào có thể thay thế việc nghỉ mắt đúng cách.",
      "Ngủ đủ giấc cũng là cách nghỉ ngơi tốt cho mắt. Hãy tạo thói quen tắt màn hình ít nhất 30 phút trước khi ngủ.",
      "Nếu bạn thấy mắt đau, nhìn đôi, thị lực giảm rõ rệt hoặc đỏ kéo dài, hãy đi khám chuyên khoa mắt. Việc khám mắt định kỳ mỗi năm một lần cũng là thói quen nên có với người thường xuyên làm việc với màn hình."
    ]
  },
  {
    "id": 5,
    "slug": "ngay-hoi-song-khoe-2026",
    "title": "Ngày hội Sống khỏe 2026: đi bộ cùng cộng đồng tại Công viên Thống Nhất",
    "published_at": "2026-12-10T04:00:00.000Z",
    "category": "Tin tức & sự kiện",
    "text": [
      "Example Brand tổ chức Ngày hội Sống khỏe 2026 vào Chủ nhật, ngày 20 tháng 12, tại Công viên Thống Nhất, Hà Nội. Chương trình mở cửa miễn phí cho mọi lứa tuổi, từ 6 giờ 30 đến 11 giờ sáng.",
      "Hoạt động chính của buổi sáng là chặng đi bộ cộng đồng dài 3 km quanh hồ, xuất phát lúc 7 giờ. Bạn có thể đi cùng gia đình, bạn bè hoặc đồng nghiệp. Ban tổ chức bố trí điểm phát nước, khu vực khởi động và đội ngũ hỗ trợ dọc đường đi.",
      "Bên cạnh đi bộ, chương trình có các gian hàng trải nghiệm gồm: góc khởi động và giãn cơ cùng huấn luyện viên, góc đo huyết áp và chỉ số cơ thể cơ bản do nhân viên y tế tình nguyện thực hiện, góc dinh dưỡng với các gợi ý thực đơn cân bằng cho gia đình, và khu vui chơi vận động dành cho trẻ nhỏ.",
      "Lúc 9 giờ 30 là buổi chia sẻ ngắn với chủ đề thói quen sống khỏe mỗi ngày, do một chuyên gia dinh dưỡng trình bày, kèm phần hỏi đáp để người tham dự đặt câu hỏi trực tiếp. Buổi chia sẻ mang tính tham khảo chung, không thay thế việc thăm khám của bác sĩ.",
      "Để đăng ký, bạn truy cập trang sự kiện trên website của Example Brand và điền họ tên, số người đi cùng. Mỗi người đăng ký sẽ nhận một túi quà nhỏ gồm khăn thể thao và sổ tay theo dõi thói quen. Số lượng túi quà có hạn, ưu tiên theo thứ tự đăng ký.",
      "Một vài lưu ý để buổi sáng thuận lợi: hãy mang giày thoải mái, mũ nón và chai nước cá nhân; ăn nhẹ trước khi đi; và đến sớm khoảng 20 phút để làm thủ tục. Người có bệnh nền hoặc đang mang thai nên cân nhắc cường độ vận động phù hợp với sức khỏe của mình.",
      "Ban tổ chức khuyến khích mọi người cùng hạn chế rác thải bằng cách dùng bình nước cá nhân. Đội tình nguyện viên sẽ thu gom và phân loại rác sau chương trình.",
      "Hẹn gặp bạn vào sáng Chủ nhật tại công viên. Thông tin cập nhật về chương trình sẽ được đăng trên website và fanpage chính thức."
    ]
  },
  {
    "id": 6,
    "slug": "khao-sat-thoi-quen-uong-nuoc-van-phong",
    "title": "Khảo sát nhỏ về thói quen uống nước của người làm văn phòng",
    "published_at": "2026-11-12T03:00:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Cuối tháng 10, nhóm biên tập của Example Brand thực hiện một khảo sát trực tuyến ngắn với 200 người đang làm việc văn phòng tại Hà Nội và Thành phố Hồ Chí Minh. Đây là khảo sát nhỏ, người tham gia tự nguyện trả lời, nên kết quả chỉ phản ánh nhóm người đã trả lời, không đại diện cho toàn bộ dân số.",
      "Kết quả cho thấy 64% người tham gia (128 người) cho biết họ uống dưới 1,5 lít nước mỗi ngày. Có 23% (46 người) uống từ 1,5 đến 2 lít, và 13% (26 người) uống trên 2 lít. Khi được hỏi lý do, câu trả lời phổ biến nhất là quên uống khi mải làm việc, tiếp theo là ngại đi vệ sinh nhiều lần.",
      "Về loại đồ uống, 71% người tham gia cho biết họ uống cà phê hoặc trà ít nhất một lần mỗi ngày, và 18% cho biết họ thường chỉ uống nước khi cảm thấy khát. Chỉ có 9% người tham gia dùng ứng dụng hoặc đồng hồ nhắc uống nước.",
      "Cần nhắc rằng nhu cầu nước của mỗi người khác nhau tùy cân nặng, mức vận động, thời tiết và tình trạng sức khỏe. Con số 2 lít thường được nhắc đến chỉ là mức tham khảo chung, bao gồm cả nước có trong thức ăn như canh, trái cây. Người có bệnh tim, thận hoặc đang theo chế độ riêng nên hỏi ý kiến bác sĩ.",
      "Từ kết quả, nhóm biên tập tổng hợp vài gợi ý nhỏ: đặt một bình nước có vạch chia trên bàn làm việc; uống một cốc nước sau khi thức dậy và trước mỗi bữa ăn; gắn việc uống nước với những thói quen có sẵn như pha cà phê hoặc họp đầu giờ; và mang theo bình nước cá nhân khi đi làm.",
      "Khảo sát này không đo lường tác động lên sức khỏe và không kết luận rằng uống nhiều nước hơn sẽ mang lại một lợi ích cụ thể nào. Mục đích của nhóm chỉ là hiểu thói quen thực tế để viết những nội dung gần gũi hơn.",
      "Chúng tôi sẽ lặp lại khảo sát vào năm sau với số người tham gia lớn hơn. Nếu bạn muốn góp ý về chủ đề cho những lần sau, hãy để lại bình luận dưới bài viết."
    ]
  },
  {
    "id": 7,
    "slug": "an-uong-mua-lanh-du-chat",
    "title": "Ăn uống mùa lạnh: giữ bữa cơm đủ chất cho cả nhà",
    "published_at": "2026-11-05T02:00:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Khi thời tiết chuyển lạnh, nhiều gia đình có xu hướng ăn nhiều món nóng, nhiều dầu mỡ hơn và ít rau xanh hơn. Trời lạnh cũng khiến chúng ta ít uống nước và ít vận động hơn. Một vài điều chỉnh nhỏ trong bữa ăn có thể giúp cả nhà duy trì chế độ ăn cân đối trong mùa này.",
      "Hãy bắt đầu bằng rau củ theo mùa. Cải xanh, bắp cải, súp lơ, cà rốt, bí đỏ và củ cải đều dễ mua và dễ chế biến thành canh, món hấp hoặc xào nhanh. Đặt mục tiêu mỗi bữa có ít nhất một nửa đĩa là rau củ, giống nguyên tắc của nhiều hướng dẫn dinh dưỡng.",
      "Trái cây có nhiều vitamin C như cam, quýt, bưởi, ổi và kiwi là lựa chọn tốt cho bữa phụ. Ăn trái cây nguyên quả thường tốt hơn uống nước ép vì giữ được chất xơ. Nếu cả nhà thích đồ ngọt, hãy thử trái cây hấp hoặc sữa chua kèm trái cây tươi thay vì bánh kẹo.",
      "Các món súp, cháo và canh hầm là cách hay để ăn ấm và bổ sung nước. Hãy ưu tiên nấu nhạt, dùng xương, thịt nạc, cá hoặc đậu phụ làm nguồn đạm, và thêm hành, gừng, tỏi để tăng hương vị mà không cần nêm quá mặn.",
      "Đừng quên uống nước. Trời lạnh dễ khiến chúng ta quên cảm giác khát. Bạn có thể uống nước ấm, trà gừng nhạt hoặc nước chanh ấm xen kẽ trong ngày.",
      "Về lối sống, hãy giữ ấm cổ, ngực và chân, ngủ đủ giấc và duy trì vận động nhẹ như đi bộ hoặc yoga trong nhà. Rửa tay thường xuyên và đeo khẩu trang nơi đông người cũng là thói quen hữu ích khi nhiều bệnh hô hấp lưu hành.",
      "Nếu có người trong nhà bị bệnh mạn tính, mang thai, cao tuổi hoặc trẻ nhỏ, hãy trao đổi với bác sĩ hoặc chuyên gia dinh dưỡng về chế độ ăn phù hợp thay vì áp dụng chung một thực đơn cho tất cả."
    ]
  },
  {
    "id": 8,
    "slug": "van-dong-nhe-cho-nguoi-ngoi-nhieu",
    "title": "Mười phút vận động nhẹ mỗi ngày cho người ngồi nhiều",
    "published_at": "2026-10-29T03:00:00.000Z",
    "category": "Kiến thức sức khỏe",
    "text": [
      "Ngồi nhiều giờ liên tục là thực tế của rất nhiều người làm việc văn phòng, lái xe hoặc học tập. Các tổ chức y tế thường khuyên nên hạn chế ngồi liên tục quá lâu và chen các quãng vận động ngắn vào trong ngày. Điều quan trọng là bắt đầu từ những việc rất nhỏ và duy trì được.",
      "Bạn có thể thử chuỗi mười phút sau đây, thực hiện một lần vào giờ nghỉ trưa hoặc chia nhỏ thành các quãng hai đến ba phút trong ngày. Hãy làm chậm, thở đều và dừng lại nếu thấy đau.",
      "Khởi động vai và cổ: ngồi thẳng, xoay vai về phía sau mười lần, sau đó nghiêng đầu nhẹ sang từng bên, giữ mỗi bên khoảng mười giây. Tránh xoay cổ quá nhanh hoặc quá mạnh.",
      "Giãn lưng và hông: đứng dậy, hai tay chống eo, ngả nhẹ người ra sau rồi cúi nhẹ về trước, lặp lại tám lần. Sau đó đưa một chân lên ghế, giữ lưng thẳng và hơi đẩy hông về trước để giãn phần trước đùi, mỗi bên mười lăm giây.",
      "Đứng lên ngồi xuống: từ ghế vững chắc, đứng lên rồi ngồi xuống chậm, lặp lại mười đến mười hai lần. Bài tập này giúp huy động nhóm cơ đùi và mông vốn ít hoạt động khi ngồi lâu.",
      "Đi bộ tại chỗ hoặc đi quanh văn phòng trong hai phút, kết hợp nâng gối nhẹ. Nếu có cầu thang, hãy ưu tiên đi bộ thay vì thang máy khi tầng thấp.",
      "Hãy đặt nhắc nhở mỗi 45 đến 60 phút để đứng dậy, đi lấy nước hoặc đứng nghe điện thoại. Bắt đầu với mục tiêu vừa sức và tăng dần theo thể trạng.",
      "Người có bệnh về xương khớp, tim mạch, đang mang thai hoặc mới phẫu thuật nên hỏi ý kiến bác sĩ trước khi bắt đầu bất kỳ chương trình vận động mới nào."
    ]
  }
];

export const SAMPLE_SOURCES: Source[] = ARTICLES.map((a) => ({
  id: a.id,
  url: `${SAMPLE_SITE}/bai-viet/${a.slug}/`,
  title: a.title,
  published_at: a.published_at,
  category: a.category,
  origin: "rss",
  image_url: null,
  content_text: a.text.join("\n"),
}));
