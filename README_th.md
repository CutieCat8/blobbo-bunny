# blobbo-bunny 🐰

**ใส่ไอเดียเดียว ได้คลิปการ์ตูนสั้นทั้งคลิป** สกิล Claude ที่คิดเรื่อง เขียนบท พากย์เสียง ขยับปาก ทำภาพ ใส่เสียง และเรนเดอร์เป็น mp4

![ภาพจากคลิปตัวอย่าง](docs/demo.jpg)

- **หนึ่งเรื่อง หนึ่งไฟล์** ฉาก ตัวละคร บท ท่าทาง กล้อง และเสียง อยู่ใน `film.json`
- **ภาพ soft 3D** ตัวละครดินปั้นมน ๆ แสงสตูดิโอ สีพาสเทล หรือสลับเป็นการ์ตูนตัดเส้นได้ในบรรทัดเดียว
- **ลิปซิงก์จากเสียงจริง** รองรับสระไทย
- **ผูกกับคำพูด** เขียน `"at": "word:ระเบิด"` เปลี่ยนเสียงพากย์แล้วจังหวะยังตรง
- **ใช้ฟรีได้** เสียงพากย์ไทยในเครื่อง (Paradee ใช้หารายได้ได้) เสียงเอฟเฟกต์ 48 เสียง และเพลง 5 อารมณ์ จะใช้ ElevenLabs หรืออัดเองก็ได้
- **ตรวจคำอ่าน** `bb.py listen` ฟังเสียงพากย์แล้วบอกว่าบรรทัดไหนอ่านเพี้ยน
- **โครงเรื่อง 10 แบบ** พร้อมตัวเช็กฮุกภาษาไทย ไฟล์ซับ SRT และบทถอดเสียง

## ติดตั้ง
ต้องมี Node 20+, Python 3.10+ และ ffmpeg

```bash
git clone https://github.com/CutieCat8/blobbo-bunny ~/.claude/skills/blobbo-bunny
cd ~/.claude/skills/blobbo-bunny
python3 -m venv .venv && . .venv/bin/activate    # Windows: .venv\Scripts\activate
pip install -r requirements.txt
npm install --prefix engine
python tools/bb.py doctor
```
แล้วบอก Claude ว่า *"ทำคลิป 20 วินาที เรื่องทำไมแมวชอบเข้ากล่อง"*

## ลองเองโดยไม่ใช้ Claude
```bash
python tools/bb.py new my-film
python tools/bb.py build my-film
python tools/bb.py listen my-film       # ต้อง pip install sherpa-onnx
python tools/bb.py stills my-film
python tools/bb.py render my-film --draft
```

## สถานะ: 0.2
ทดสอบบน Linux เท่านั้น ยังไม่ได้ลอง VoxCPM2 กับ ElevenLabs ของจริง และการเรนเดอร์ควรมีการ์ดจอ อ่านข้อจำกัดทั้งหมดใน [README.md](README.md)

## สัญญาอนุญาต
MIT ที่มาของโค้ดและไลเซนส์ของเครื่องมืออื่นอยู่ใน [CREDITS.md](CREDITS.md)
