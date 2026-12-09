// Cây chương trình Toán 10–11–12 GDPT 2018 (KNTT) & Yêu cầu cần đạt
const CURRICULUM_TREE = {
    "10": {
        "name": "TOÁN 10",
        "chapters": [
            {
                "id": "T10_C1",
                "title": "Chương 1. Mệnh đề và Tập hợp",
                "lessons": [
                    {
                        "id": "T10_C1_B1",
                        "title": "Bài 1. Mệnh đề"
                    },
                    {
                        "id": "T10_C1_B2",
                        "title": "Bài 2. Tập hợp và các phép toán trên tập hợp"
                    },
                    {
                        "id": "T10_C1_BT",
                        "title": "Bài tập cuối chương I"
                    }
                ]
            },
            {
                "id": "T10_C2",
                "title": "Chương 2. Bất phương trình và hệ BPT bậc nhất 2 ẩn",
                "lessons": [
                    {
                        "id": "T10_C2_B3",
                        "title": "Bài 3. Bất phương trình bậc nhất hai ẩn"
                    },
                    {
                        "id": "T10_C2_B4",
                        "title": "Bài 4. Hệ bất phương trình bậc nhất hai ẩn"
                    },
                    {
                        "id": "T10_C2_BT",
                        "title": "Bài tập cuối chương II"
                    }
                ]
            },
            {
                "id": "T10_C3",
                "title": "Chương 3. Hệ thức lượng trong tam giác",
                "lessons": [
                    {
                        "id": "T10_C3_B5",
                        "title": "Bài 5. Giá trị lượng giác của một góc từ 0° đến 180°"
                    },
                    {
                        "id": "T10_C3_B6",
                        "title": "Bài 6. Hệ thức lượng trong tam giác"
                    }
                ]
            },
            {
                "id": "T10_C4",
                "title": "Chương 4. Vectơ",
                "lessons": [
                    {
                        "id": "T10_C4_B7",
                        "title": "Bài 7. Các khái niệm mở đầu"
                    },
                    {
                        "id": "T10_C4_B8",
                        "title": "Bài 8. Tổng và hiệu của hai vectơ"
                    },
                    {
                        "id": "T10_C4_B9",
                        "title": "Bài 9. Tích của một vectơ với một số"
                    },
                    {
                        "id": "T10_C4_B10",
                        "title": "Bài 10. Vectơ trong mặt phẳng tọa độ"
                    },
                    {
                        "id": "T10_C4_B11",
                        "title": "Bài 11. Tích vô hướng của hai vectơ"
                    },
                    {
                        "id": "T10_C4_BT",
                        "title": "Bài tập cuối chương IV"
                    }
                ]
            },
            {
                "id": "T10_C5",
                "title": "Chương 5. Các số đặc trưng của mẫu số liệu không ghép nhóm",
                "lessons": [
                    {
                        "id": "T10_C5_B12",
                        "title": "Bài 12. Số gần đúng và sai số"
                    },
                    {
                        "id": "T10_C5_B13",
                        "title": "Bài 13. Các số đặc trưng đo xu thế trung tâm"
                    },
                    {
                        "id": "T10_C5_B14",
                        "title": "Bài 14. Các số đặc trưng đo độ phân tán"
                    },
                    {
                        "id": "T10_C5_BT",
                        "title": "Bài tập cuối chương V"
                    }
                ]
            },
            {
                "id": "T10_C6",
                "title": "Chương 6. Hàm số, đồ thị và ứng dụng",
                "lessons": [
                    {
                        "id": "T10_C6_B15",
                        "title": "Bài 15. Hàm số"
                    },
                    {
                        "id": "T10_C6_B16",
                        "title": "Bài 16. Hàm số bậc hai"
                    },
                    {
                        "id": "T10_C6_B17",
                        "title": "Bài 17. Dấu của tam thức bậc hai"
                    },
                    {
                        "id": "T10_C6_B18",
                        "title": "Bài 18. Phương trình quy về phương trình bậc hai"
                    },
                    {
                        "id": "T10_C6_BT",
                        "title": "Bài tập cuối chương VI"
                    }
                ]
            },
            {
                "id": "T10_C7",
                "title": "Chương 7. Phương pháp tọa độ trong mặt phẳng",
                "lessons": [
                    {
                        "id": "T10_C7_B19",
                        "title": "Bài 19. Phương trình đường thẳng"
                    },
                    {
                        "id": "T10_C7_B20",
                        "title": "Bài 20. Vị trí tương đối giữa hai đường thẳng. Góc và khoảng cách"
                    },
                    {
                        "id": "T10_C7_B21",
                        "title": "Bài 21. Đường tròn trong mặt phẳng tọa độ"
                    },
                    {
                        "id": "T10_C7_B22",
                        "title": "Bài 22. Ba đường conic"
                    }
                ]
            },
            {
                "id": "T10_C8",
                "title": "Chương 8. Đại số tổ hợp",
                "lessons": [
                    {
                        "id": "T10_C8_B23",
                        "title": "Bài 23. Quy tắc đếm"
                    },
                    {
                        "id": "T10_C8_B24",
                        "title": "Bài 24. Hoán vị, chỉnh hợp và tổ hợp"
                    },
                    {
                        "id": "T10_C8_B25",
                        "title": "Bài 25. Nhị thức Newton"
                    }
                ]
            },
            {
                "id": "T10_C9",
                "title": "Chương 9. Tính xác suất theo định nghĩa cổ điển",
                "lessons": [
                    {
                        "id": "T10_C9_B26",
                        "title": "Bài 26. Biến cố và định nghĩa cổ điển của xác suất"
                    },
                    {
                        "id": "T10_C9_B27",
                        "title": "Bài 27. Thực hành tính xác suất theo định nghĩa cổ điển"
                    },
                    {
                        "id": "T10_C9_BT",
                        "title": "Bài tập cuối chương IX"
                    }
                ]
            },
            {
                "id": "T10_CD",
                "title": "Chuyên đề học tập Toán 10",
                "lessons": [
                    {
                        "id": "T10_CD1_B1",
                        "title": "CĐ 1 – Bài 1. Hệ phương trình bậc nhất ba ẩn"
                    },
                    {
                        "id": "T10_CD1_B2",
                        "title": "CĐ 1 – Bài 2. Ứng dụng của hệ phương trình bậc nhất ba ẩn"
                    },
                    {
                        "id": "T10_CD2_B3",
                        "title": "CĐ 2 – Bài 3. Phương pháp quy nạp toán học"
                    },
                    {
                        "id": "T10_CD2_B4",
                        "title": "CĐ 2 – Bài 4. Nhị thức Newton"
                    },
                    {
                        "id": "T10_CD3_B5",
                        "title": "CĐ 3 – Bài 5–8. Elip, Hypebol, Parabol & Sự thống nhất ba đường conic"
                    }
                ]
            }
        ]
    },
    "11": {
        "name": "TOÁN 11",
        "chapters": [
            {
                "id": "T11_C1",
                "title": "Chương 1. Hàm số lượng giác và phương trình lượng giác",
                "lessons": [
                    {
                        "id": "T11_C1_B1",
                        "title": "Bài 1. Giá trị lượng giác của góc lượng giác"
                    },
                    {
                        "id": "T11_C1_B2",
                        "title": "Bài 2. Công thức lượng giác"
                    },
                    {
                        "id": "T11_C1_B3",
                        "title": "Bài 3. Hàm số lượng giác"
                    },
                    {
                        "id": "T11_C1_B4",
                        "title": "Bài 4. Phương trình lượng giác cơ bản"
                    },
                    {
                        "id": "T11_C1_BT",
                        "title": "Bài tập cuối chương I"
                    }
                ]
            },
            {
                "id": "T11_C2",
                "title": "Chương 2. Dãy số. Cấp số cộng. Cấp số nhân",
                "lessons": [
                    {
                        "id": "T11_C2_B5",
                        "title": "Bài 5. Dãy số"
                    },
                    {
                        "id": "T11_C2_B6",
                        "title": "Bài 6. Cấp số cộng"
                    },
                    {
                        "id": "T11_C2_B7",
                        "title": "Bài 7. Cấp số nhân"
                    },
                    {
                        "id": "T11_C2_BT",
                        "title": "Bài tập cuối chương II"
                    }
                ]
            },
            {
                "id": "T11_C3",
                "title": "Chương 3. Các số đặc trưng đo xu thế trung tâm cho mẫu số liệu ghép nhóm",
                "lessons": [
                    {
                        "id": "T11_C3_B8",
                        "title": "Bài 8. Mẫu số liệu ghép nhóm"
                    },
                    {
                        "id": "T11_C3_B9",
                        "title": "Bài 9. Các số đặc trưng đo xu thế trung tâm"
                    },
                    {
                        "id": "T11_C3_BT",
                        "title": "Bài tập cuối chương III"
                    }
                ]
            },
            {
                "id": "T11_C4",
                "title": "Chương 4. Quan hệ song song trong không gian",
                "lessons": [
                    {
                        "id": "T11_C4_B10",
                        "title": "Bài 10. Đường thẳng và mặt phẳng trong không gian"
                    },
                    {
                        "id": "T11_C4_B11",
                        "title": "Bài 11. Hai đường thẳng song song"
                    },
                    {
                        "id": "T11_C4_B12",
                        "title": "Bài 12. Đường thẳng và mặt phẳng song song"
                    },
                    {
                        "id": "T11_C4_B13",
                        "title": "Bài 13. Hai mặt phẳng song song"
                    },
                    {
                        "id": "T11_C4_B14",
                        "title": "Bài 14. Phép chiếu song song"
                    },
                    {
                        "id": "T11_C4_BT",
                        "title": "Bài tập cuối chương IV"
                    }
                ]
            },
            {
                "id": "T11_C5",
                "title": "Chương 5. Giới hạn. Hàm số liên tục",
                "lessons": [
                    {
                        "id": "T11_C5_B15",
                        "title": "Bài 15. Giới hạn của dãy số"
                    },
                    {
                        "id": "T11_C5_B16",
                        "title": "Bài 16. Giới hạn của hàm số"
                    },
                    {
                        "id": "T11_C5_B17",
                        "title": "Bài 17. Hàm số liên tục"
                    },
                    {
                        "id": "T11_C5_BT",
                        "title": "Bài tập cuối chương V"
                    }
                ]
            },
            {
                "id": "T11_C6",
                "title": "Chương 6. Hàm số mũ và hàm số lôgarit",
                "lessons": [
                    {
                        "id": "T11_C6_B18",
                        "title": "Bài 18. Lũy thừa với số mũ thực"
                    },
                    {
                        "id": "T11_C6_B19",
                        "title": "Bài 19. Lôgarit"
                    },
                    {
                        "id": "T11_C6_B20",
                        "title": "Bài 20. Hàm số mũ và hàm số lôgarit"
                    },
                    {
                        "id": "T11_C6_B21",
                        "title": "Bài 21. Phương trình, bất phương trình mũ và lôgarit"
                    },
                    {
                        "id": "T11_C6_BT",
                        "title": "Bài tập cuối chương VI"
                    }
                ]
            },
            {
                "id": "T11_C7",
                "title": "Chương 7. Quan hệ vuông góc trong không gian",
                "lessons": [
                    {
                        "id": "T11_C7_B22",
                        "title": "Bài 22. Hai đường thẳng vuông góc"
                    },
                    {
                        "id": "T11_C7_B23",
                        "title": "Bài 23. Đường thẳng vuông góc với mặt phẳng"
                    },
                    {
                        "id": "T11_C7_B24",
                        "title": "Bài 24. Phép chiếu vuông góc. Góc giữa đường và mặt"
                    },
                    {
                        "id": "T11_C7_B25",
                        "title": "Bài 25. Hai mặt phẳng vuông góc"
                    },
                    {
                        "id": "T11_C7_B26",
                        "title": "Bài 26. Khoảng cách"
                    },
                    {
                        "id": "T11_C7_B27",
                        "title": "Bài 27. Thể tích"
                    },
                    {
                        "id": "T11_C7_BT",
                        "title": "Bài tập cuối chương VII"
                    }
                ]
            },
            {
                "id": "T11_C8",
                "title": "Chương 8. Các quy tắc tính xác suất",
                "lessons": [
                    {
                        "id": "T11_C8_B28",
                        "title": "Bài 28. Biến cố hợp, biến cố giao, biến cố độc lập"
                    },
                    {
                        "id": "T11_C8_B29",
                        "title": "Bài 29. Công thức cộng"
                    },
                    {
                        "id": "T11_C8_B30",
                        "title": "Bài 30. Công thức nhân cho hai biến cố độc lập"
                    },
                    {
                        "id": "T11_C8_BT",
                        "title": "Bài tập cuối chương VIII"
                    }
                ]
            },
            {
                "id": "T11_C9",
                "title": "Chương 9. Đạo hàm",
                "lessons": [
                    {
                        "id": "T11_C9_B31",
                        "title": "Bài 31. Định nghĩa và ý nghĩa của đạo hàm"
                    },
                    {
                        "id": "T11_C9_B32",
                        "title": "Bài 32. Các quy tắc tính đạo hàm"
                    },
                    {
                        "id": "T11_C9_B33",
                        "title": "Bài 33. Đạo hàm cấp hai"
                    },
                    {
                        "id": "T11_C9_BT",
                        "title": "Bài tập cuối chương IX"
                    }
                ]
            },
            {
                "id": "T11_CD",
                "title": "Chuyên đề học tập Toán 11",
                "lessons": [
                    {
                        "id": "T11_CD1_B1_7",
                        "title": "CĐ 1 – Bài 1–7. Phép biến hình, tịnh tiến, đối xứng, quay, dời hình, vị tự, đồng dạng"
                    },
                    {
                        "id": "T11_CD2_B8_10",
                        "title": "CĐ 2 – Bài 8–10. Khái niệm lý thuyết đồ thị, Euler, Hamilton, đường đi tối ưu"
                    },
                    {
                        "id": "T11_CD3_B11_12",
                        "title": "CĐ 3 – Bài 11–12. Hình chiếu vuông góc, trục đo & Bản vẽ kĩ thuật"
                    }
                ]
            }
        ]
    },
    "12": {
        "name": "TOÁN 12",
        "chapters": [
            {
                "id": "T12_C1",
                "title": "Chương 1. Ứng dụng đạo hàm để khảo sát hàm số",
                "lessons": [
                    {
                        "id": "T12_C1_B1",
                        "title": "Bài 1. Tính đơn điệu và cực trị của hàm số"
                    },
                    {
                        "id": "T12_C1_B2",
                        "title": "Bài 2. Giá trị lớn nhất, giá trị nhỏ nhất của hàm số"
                    },
                    {
                        "id": "T12_C1_B3",
                        "title": "Bài 3. Đường tiệm cận của đồ thị hàm số"
                    },
                    {
                        "id": "T12_C1_B4",
                        "title": "Bài 4. Khảo sát và vẽ đồ thị một số hàm số"
                    },
                    {
                        "id": "T12_C1_B5",
                        "title": "Bài 5. Ứng dụng đạo hàm giải quyết bài toán thực tiễn"
                    },
                    {
                        "id": "T12_C1_BT",
                        "title": "Bài tập cuối chương I"
                    }
                ]
            },
            {
                "id": "T12_C2",
                "title": "Chương 2. Vectơ và hệ tọa độ trong không gian",
                "lessons": [
                    {
                        "id": "T12_C2_B6",
                        "title": "Bài 6. Vectơ trong không gian"
                    },
                    {
                        "id": "T12_C2_B7",
                        "title": "Bài 7. Hệ trục tọa độ trong không gian"
                    },
                    {
                        "id": "T12_C2_B8",
                        "title": "Bài 8. Biểu thức tọa độ các phép toán vectơ"
                    },
                    {
                        "id": "T12_C2_BT",
                        "title": "Bài tập cuối chương II"
                    }
                ]
            },
            {
                "id": "T12_C3",
                "title": "Chương 3. Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm",
                "lessons": [
                    {
                        "id": "T12_C3_B9",
                        "title": "Bài 9. Khoảng biến thiên, khoảng tứ phân vị"
                    },
                    {
                        "id": "T12_C3_B10",
                        "title": "Bài 10. Phương sai và độ lệch chuẩn"
                    },
                    {
                        "id": "T12_C3_BT",
                        "title": "Bài tập cuối chương III"
                    }
                ]
            },
            {
                "id": "T12_C4",
                "title": "Chương 4. Nguyên hàm và tích phân",
                "lessons": [
                    {
                        "id": "T12_C4_B11",
                        "title": "Bài 11. Nguyên hàm"
                    },
                    {
                        "id": "T12_C4_B12",
                        "title": "Bài 12. Tích phân"
                    },
                    {
                        "id": "T12_C4_B13",
                        "title": "Bài 13. Ứng dụng hình học của tích phân"
                    },
                    {
                        "id": "T12_C4_BT",
                        "title": "Bài tập cuối chương IV"
                    }
                ]
            },
            {
                "id": "T12_C5",
                "title": "Chương 5. Phương trình mặt phẳng, đường thẳng, mặt cầu",
                "lessons": [
                    {
                        "id": "T12_C5_B14",
                        "title": "Bài 14. Phương trình mặt phẳng"
                    },
                    {
                        "id": "T12_C5_B15",
                        "title": "Bài 15. Phương trình đường thẳng trong không gian"
                    },
                    {
                        "id": "T12_C5_B16",
                        "title": "Bài 16. Công thức góc trong không gian"
                    },
                    {
                        "id": "T12_C5_B17",
                        "title": "Bài 17. Phương trình mặt cầu"
                    },
                    {
                        "id": "T12_C5_BT",
                        "title": "Bài tập cuối chương V"
                    }
                ]
            },
            {
                "id": "T12_C6",
                "title": "Chương 6. Xác suất có điều kiện",
                "lessons": [
                    {
                        "id": "T12_C6_B18",
                        "title": "Bài 18. Xác suất có điều kiện"
                    },
                    {
                        "id": "T12_C6_B19",
                        "title": "Bài 19. Công thức xác suất toàn phần và công thức Bayes"
                    },
                    {
                        "id": "T12_C6_BT",
                        "title": "Bài tập cuối chương VI"
                    }
                ]
            },
            {
                "id": "T12_CD",
                "title": "Chuyên đề học tập Toán 12",
                "lessons": [
                    {
                        "id": "T12_CD1_B1_2",
                        "title": "CĐ 1 – Bài 1–2. Biến ngẫu nhiên rời rạc, Bernoulli & Phân bố nhị thức"
                    },
                    {
                        "id": "T12_CD2_B3_4",
                        "title": "CĐ 2 – Bài 3–4. Quy hoạch tuyến tính & Vận dụng đạo hàm giải bài toán tối ưu"
                    },
                    {
                        "id": "T12_CD3_B1_3",
                        "title": "CĐ 3 – Bài 1–3. Tiền tệ lãi suất, Tín dụng vay nợ & Đầu tư tài chính"
                    }
                ]
            }
        ]
    }
};

const CURRICULUM_YCCD = {
    // TOÁN 10
    "T10_C1": "Nhận biết mệnh đề, mệnh đề phủ định, kéo theo, tương đương, ký hiệu ∀, ∃; thực hiện các phép toán tập hợp (giao, hợp, hiệu, phần bù) và vận dụng giải bài toán thực tiễn.",
    "T10_C2": "Nhận biết và biểu diễn miền nghiệm của bất phương trình, hệ bất phương trình bậc nhất hai ẩn; vận dụng giải bài toán tối ưu tuyến tính đơn giản.",
    "T10_C3": "Tính giá trị lượng giác góc từ 0° đến 180°; vận dụng định lí côsin, định lí sin, công thức diện tích để giải tam giác và đo đạc thực tế.",
    "T10_C4": "Nhận biết khái niệm vectơ; thực hiện tổng, hiệu, tích vectơ với một số, tọa độ vectơ và tích vô hướng trong mặt phẳng Oxy.",
    "T10_C5": "Tính số gần đúng, sai số; tính và giải thích ý nghĩa các số đặc trưng đo xu thế trung tâm và độ phân tán của mẫu số liệu không ghép nhóm.",
    "T10_C6": "Tìm tập xác định, xét tính đồng biến/nghịch biến của hàm số; khảo sát hàm bậc hai; xét dấu tam thức bậc hai và giải phương trình quy về bậc hai.",
    "T10_C7": "Viết phương trình đường thẳng, xét vị trí tương đối, tính góc và khoảng cách; lập phương trình đường tròn và nhận diện ba đường conic.",
    "T10_C8": "Vận dụng quy tắc cộng, quy tắc nhân, hoán vị, chỉnh hợp, tổ hợp và khai triển nhị thức Newton (n ≤ 5).",
    "T10_C9": "Xác định không gian mẫu, biến cố và tính xác suất theo định nghĩa cổ điển.",
    // TOÁN 11
    "T11_C1": "Tính giá trị lượng giác góc lượng giác, vận dụng công thức lượng giác, nhận biết tính chất hàm số lượng giác và giải phương trình lượng giác cơ bản.",
    "T11_C2": "Nhận biết dãy số tăng/giảm/bị chặn; tính số hạng tổng quát và tổng n số hạng đầu của cấp số cộng, cấp số nhân.",
    "T11_C3": "Đọc bảng tần số ghép nhóm; tính số trung bình, trung vị, tứ phân vị và mốt của mẫu số liệu ghép nhóm.",
    "T11_C4": "Xác định giao tuyến, giao điểm; chứng minh quan hệ song song giữa đường thẳng và mặt phẳng, hai mặt phẳng song song và phép chiếu song song.",
    "T11_C5": "Tính giới hạn dãy số, giới hạn hàm số và xét tính liên tục của hàm số tại một điểm/trên khoảng.",
    "T11_C6": "Tính giá trị lũy thừa số mũ thực, lôgarit; nhận biết đồ thị hàm mũ/lôgarit; giải phương trình và bất phương trình mũ, lôgarit cơ bản.",
    "T11_C7": "Chứng minh quan hệ vuông góc trong không gian; tính góc giữa đường và mặt, góc nhị diện, khoảng cách và thể tích khối chóp/lăng trụ.",
    "T11_C8": "Nhận biết biến cố hợp, giao, độc lập; vận dụng công thức cộng và công thức nhân xác suất.",
    "T11_C9": "Tính đạo hàm bằng quy tắc và bảng đạo hàm cơ bản; viết phương trình tiếp tuyến và tính đạo hàm cấp hai.",
    // TOÁN 12
    "T12_C1": "Tìm khoảng đơn điệu, điểm cực trị, GTLN-GTNN, đường tiệm cận (đứng, ngang, xiên), khảo sát vẽ đồ thị hàm số và giải bài toán tối ưu thực tiễn.",
    "T12_C2": "Thực hiện các phép toán vectơ trong không gian; xác định tọa độ điểm, tọa độ vectơ và biểu thức tọa độ các phép toán trong Oxyz.",
    "T12_C3": "Tính và giải thích khoảng biến thiên, khoảng tứ phân vị, phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm.",
    "T12_C4": "Tìm nguyên hàm, tính tích phân các hàm cơ bản; ứng dụng tích phân tính diện tích hình phẳng và thể tích khối tròn xoay.",
    "T12_C5": "Viết phương trình mặt phẳng, đường thẳng, mặt cầu trong Oxyz; tính khoảng cách và góc giữa đường thẳng, mặt phẳng.",
    "T12_C6": "Tính xác suất có điều kiện; vận dụng công thức xác suất toàn phần và công thức Bayes giải bài toán thực tế."
};

const const LESSON_REALWORLD_MODEL_MAP = {
        // Chương 1: Ứng dụng đạo hàm
        "T12_C1_B1": "Mô hình tốc độ thay đổi (dân số, sinh vật, nồng độ, nhiệt độ, vận tốc/gia tốc) gắn với đạo hàm, dấu y' và bảng biến thiên.",
        "T12_C1_B2": "Mô hình tối ưu chi phí, lợi nhuận, doanh thu, giá bán/sản lượng hoặc GTLN - GTNN trên đoạn/khoảng thực tế.",
        "T12_C1_B3": "Mô hình tiệm cận đứng/ngang/xiên (chi phí trung bình khi sản lượng lớn, nồng độ tồn dư dài hạn, đường tiệm cận đồ thị).",
        "T12_C1_B4": "Mô hình đường cong khảo sát hàm số trong Oxy (cầu đi bộ, đường trượt, quỹ đạo chuyển động, lát cắt địa hình theo hàm bậc ba/phân thức).",
        "T12_C1_B5": "Mô hình hình học thực tế tối ưu (rào vườn sát tường, cắt bìa/tôn gấp hộp/chóp cụt, bể/chậu nước, bồn chứa, góc nhìn/đường đi ngắn nhất).",
        // Chương 2: Vectơ & Hệ tọa độ Oxyz
        "T12_C2_B6": "Mô hình lực căng dây/cáp, hợp lực, công của lực hoặc quy tắc vectơ trong không gian (đèn chùm, vật treo, mặt phẳng nghiêng).",
        "T12_C2_B7": "Mô hình hệ trục Oxyz (Ox, Oy, Oz) mô phỏng flycam/drone, máy bay, khinh khí cầu, radar hoặc công trình/khối lập phương/hộp chữ nhật.",
        "T12_C2_B8": "Mô hình biểu thức tọa độ vectơ, độ dài, góc, tích vô hướng, trung điểm/trọng tâm trong không gian Oxyz.",
        // Chương 3: Thống kê ghép nhóm
        "T12_C3_B9": "Bảng tần số ghép nhóm về thời gian, điểm số, kích thước, thu nhập (khoảng biến thiên, khoảng tứ phân vị).",
        "T12_C3_B10": "Bảng tần số ghép nhóm đánh giá độ phân tán / đồng đều (phương sai, độ lệch chuẩn).",
        // Chương 4: Nguyên hàm và tích phân
        "T12_C4_B11": "Mô hình tốc độ biến thiên / vận tốc / lưu lượng / tốc độ tăng trưởng suy ra hàm nguyên hàm vị trí, quãng đường hoặc tổng lượng tích lũy.",
        "T12_C4_B12": "Mô hình tính tổng quãng đường di chuyển, lượng nước/dầu chảy qua vòi hoặc tổng chi phí/sản lượng tích lũy theo công thức tích phân.",
        "T12_C4_B13": "Mô hình ứng dụng tích phân tính diện tích hình phẳng (miền giới hạn bởi parabol/đường cong, hoa văn trang trí, mặt cắt hồ/cổng) hoặc thể tích khối tròn xoay (bình, lọ hoa, thùng/bồn chứa).",
        // Chương 5: Phương trình mặt phẳng, đường thẳng, mặt cầu
        "T12_C5_B14": "Mô hình mặt phẳng trong Oxyz: mái nhà, mặt dốc, mặt sân/bảng treo, mặt cắt công trình, khoảng cách từ điểm/vật thể tới mặt phẳng.",
        "T12_C5_B15": "Mô hình đường thẳng trong Oxyz: quỹ đạo bay thẳng của drone/máy bay/tên lửa, tia sáng, đường ống/cáp nối, giao điểm/khoảng cách.",
        "T12_C5_B16": "Mô hình góc trong không gian: góc giữa đường bay/tia sáng/mái dốc với mặt đất/mặt phẳng hoặc góc giữa hai hướng chuyển động/mặt phẳng.",
        "T12_C5_B17": "Mô hình mặt cầu trong Oxyz: vùng phủ sóng radar/trạm phát/wifi, vùng an toàn/bán kính tác dụng, vị trí tương đối giữa điểm/đường/mặt phẳng với mặt cầu."
    };

window.CURRICULUM_TREE = CURRICULUM_TREE;
window.CURRICULUM_YCCD = CURRICULUM_YCCD;
window.LESSON_REALWORLD_MODEL_MAP = LESSON_REALWORLD_MODEL_MAP;
