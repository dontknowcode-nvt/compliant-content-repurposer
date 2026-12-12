import { writerSystem, writerUser, CHECKER_SYSTEM, checkerUser } from "../src/worker/prompts.ts";
import { DEFAULT_SETTINGS } from "../src/worker/rules.ts";
console.log("=====WRITER_SYSTEM\n" + writerSystem(DEFAULT_SETTINGS, "Example Brand"));
console.log("=====WRITER_USER\n" + writerUser("<tiêu đề bài>", "<đường dẫn>", "<nội dung bài đã bỏ HTML>"));
console.log("=====CHECKER_SYSTEM\n" + CHECKER_SYSTEM);
console.log("=====CHECKER_USER\n" + checkerUser({ title: "<tiêu đề>", content: "<nội dung>" }, [{ id: 1, fb_text: "<bài Facebook>", pin_title: "<tiêu đề Pinterest>", pin_desc: "<mô tả Pinterest>", image_alt: "<mô tả ảnh>" }]));
