# Recording the verses and timing them

The app plays **one recording per மலர்** and highlights each verse as it is sung, scrolling along. For that it needs two
files per மலர், both in `site/audio/`:

| File | What it is |
|---|---|
| `malar02.m4a` (or `.mp3`, `.wav` …) | The recording of the whole மலர் |
| `malar02.json` | The timing file: the second at which each verse starts. Made with the tap tool |

The file names follow the section: `payiram`, `malar01` … `malar31`, and `malar15a` for மலர் 15ஆ.
The verse ranges of each மலர் are in the app's contents (☰) and in [STATUS.md](STATUS.md).

## 1. Record

- Any phone voice recorder is fine. A quiet room, phone about 30 cm from the mouth, flight mode on.
- **One recording = one மலர்**, from its first line to its last, in book order. Include the unnumbered lines
  (துணை lines, அருணகிரியார் துதி, headings you choose to read) where they come in the book.
- A short pause (1–2 seconds) between verses makes tapping easy.
- A mistake? Pause, and sing that whole verse again. Then note the time; it can be trimmed later, or simply tap at the
  good take.
- Start with a short மலர் as the pilot: **மலர் 1 (பா. 17–28, 12 verses)**.
- Size: phone recordings (m4a) are about 1 MB a minute, which is fine. Keep each file under 100 MB (GitHub's limit),
  so avoid uncompressed `.wav` for long மலர்கள்.

## 2. Make the timing file (tap tool)

1. On a computer, open **https://aishugithub.github.io/Kamalaalayam_test/tools/tap.html**
2. Choose the **பகுதி** (e.g. மலர் 1) and the **பதிவுக் கோப்பு** (your recording, from the computer).
3. Press play. Each time a verse (or a group of unnumbered lines) **begins**, tap the big button or press **Space**.
   The next verse to tap is shown on the button.
   - **Backspace** removes the last tap. **← / →** moves the last tap by 0.2 s.
   - Tap a row in the list to go back and re-mark from there.
4. When done, press **கோப்பாகச் சேமி**. It saves `malar01.json`.

Tip: you can play the recording at a slower speed in the player while tapping.

## 3. Upload

On GitHub: open the folder `site/audio/` → **Add file → Upload files** → drop **both** files (`malar01.m4a` and
`malar01.json`) → **Commit changes**.

About two minutes later the site has rebuilt itself (see the **Actions** tab: a green tick means done). The recording is
turned into `malar01.mp3` (mono, 48 kbps, small) automatically. Open the மலர் on the site and press play.

Or give the files to Claude and say “upload மலர் 1”.

## 4. Correcting the timing

Open the tap tool again and choose the same மலர்: it loads the timing file that is on the site, so you can re-mark from
any verse and save again. Upload the new `.json` (same name) to replace the old one.

The test tone on மலர் 1 (“சோதனை ஒலி”) disappears once the real `malar01.json` is uploaded.
